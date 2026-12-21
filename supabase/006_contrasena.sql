-- =========================================================
-- Colombia Running — cuenta con usuario (cédula) y contraseña
-- Se ejecuta DESPUÉS de 005_celular.sql. Se puede ejecutar más de una vez.
--  * La contraseña se guarda cifrada (bcrypt). Nadie, ni el organizador, puede leerla.
--  * Usuario = número de cédula.
--  * Tras 5 intentos fallidos la cuenta se bloquea 15 minutos.
--  * Quien se inscribió antes (sin contraseña) entra una vez con cédula y correo y crea su contraseña.
--  * Si alguien olvida la contraseña, el organizador la restablece y la persona vuelve a entrar con cédula y correo.
-- =========================================================

create extension if not exists pgcrypto;

alter table public.private_data add column if not exists pass_hash    text;
alter table public.private_data add column if not exists login_fails  int not null default 0;
alter table public.private_data add column if not exists locked_until timestamptz;

-- Inscripción con contraseña
create or replace function public.register(p_name text, p_email text, p_ced text, p_consent boolean, p_cel text, p_pass text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare r json;
begin
  if char_length(coalesce(p_pass,'')) < 6 or char_length(p_pass) > 72 then raise exception 'contrasena_corta'; end if;
  r := public.register(p_name, p_email, p_ced, p_consent, p_cel);
  update public.private_data set pass_hash = crypt(p_pass, gen_salt('bf', 10)) where participant_id = (r->>'id')::uuid;
  return r;
end $$;

-- Entrar con cédula y contraseña
create or replace function public.login(p_ced text, p_pass text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare d public.private_data; v_name text;
begin
  select * into d from public.private_data where ced = regexp_replace(coalesce(p_ced,''), '[^0-9A-Za-z]', '', 'g') for update;
  if not found then perform pg_sleep(0.7); raise exception 'credenciales_invalidas'; end if;
  if d.locked_until is not null and d.locked_until > now() then raise exception 'cuenta_bloqueada'; end if;
  if d.pass_hash is null then raise exception 'sin_contrasena'; end if;
  if d.pass_hash <> crypt(coalesce(p_pass,''), d.pass_hash) then
    update public.private_data set login_fails = login_fails + 1,
           locked_until = case when login_fails + 1 >= 5 then now() + interval '15 minutes' end
     where participant_id = d.participant_id;
    perform pg_sleep(0.7);
    return json_build_object('error', 'credenciales_invalidas');  -- se devuelve (no se lanza) para que el contador quede guardado
  end if;
  update public.private_data set login_fails = 0, locked_until = null where participant_id = d.participant_id;
  select name into v_name from public.participants where id = d.participant_id;
  return json_build_object('id', d.participant_id, 'secret', d.secret, 'name', v_name, 'has_pass', true);
end $$;

-- Entrar con cédula y correo: solo para cuentas que aún no tienen contraseña
create or replace function public.recover(p_ced text, p_email text)
returns json language plpgsql security definer set search_path = public as $$
declare r record;
begin
  select d.participant_id, d.secret, d.pass_hash, p.name into r
  from public.private_data d join public.participants p on p.id = d.participant_id
  where d.ced = regexp_replace(coalesce(p_ced,''), '[^0-9A-Za-z]', '', 'g') and d.email = lower(trim(p_email));
  if not found then perform pg_sleep(0.7); raise exception 'no_encontrado'; end if;
  if r.pass_hash is not null then raise exception 'usa_contrasena'; end if;
  return json_build_object('id', r.participant_id, 'secret', r.secret, 'name', r.name, 'has_pass', false);
end $$;

-- Crear o cambiar la contraseña (desde un dispositivo donde ya se entró)
create or replace function public.set_password(p_id uuid, p_secret uuid, p_pass text)
returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  perform public.check_secret(p_id, p_secret);
  if char_length(coalesce(p_pass,'')) < 6 or char_length(p_pass) > 72 then raise exception 'contrasena_corta'; end if;
  update public.private_data set pass_hash = crypt(p_pass, gen_salt('bf', 10)), login_fails = 0, locked_until = null
   where participant_id = p_id;
end $$;

-- ¿Mi cuenta ya tiene contraseña?
create or replace function public.mi_cuenta(p_id uuid, p_secret uuid)
returns json language plpgsql stable security definer set search_path = public as $$
begin
  perform public.check_secret(p_id, p_secret);
  return (select json_build_object('has_pass', pass_hash is not null) from public.private_data where participant_id = p_id);
end $$;

-- Organizador: borrar la contraseña para que la persona entre con cédula y correo y cree otra
create or replace function public.admin_reset_password(p_pid uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'no_autorizado'; end if;
  update public.private_data set pass_hash = null, login_fails = 0, locked_until = null where participant_id = p_pid;
end $$;

-- El organizador ve si cada inscrito ya tiene contraseña (nunca la contraseña)
create or replace function public.admin_list()
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'no_autorizado'; end if;
  return json_build_object(
    'participants', (select coalesce(json_agg(json_build_object('id',p.id,'name',p.name,'created_at',p.created_at,'email',d.email,'ced',d.ced,'cel',d.cel,'has_pass',d.pass_hash is not null) order by p.created_at), '[]'::json)
                     from public.participants p left join public.private_data d on d.participant_id = p.id),
    'runs', (select coalesce(json_agg(r), '[]'::json) from public.runs r));
end $$;

-- La contraseña cifrada no sale por la API ni para el organizador
revoke select on public.private_data from authenticated;
grant select (participant_id, email, ced, cel, consent_at) on public.private_data to authenticated;

revoke execute on function public.register(text,text,text,boolean,text,text), public.login(text,text),
  public.set_password(uuid,uuid,text), public.mi_cuenta(uuid,uuid), public.admin_reset_password(uuid) from public;
grant execute on function public.register(text,text,text,boolean,text,text), public.login(text,text),
  public.set_password(uuid,uuid,text), public.mi_cuenta(uuid,uuid), public.recover(text,text) to anon, authenticated;
grant execute on function public.admin_reset_password(uuid) to authenticated;

notify pgrst, 'reload schema';
