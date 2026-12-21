-- =========================================================
-- Colombia Running — celular en la inscripción
-- Se ejecuta DESPUÉS de 004_multievento.sql. Se puede ejecutar más de una vez.
-- Los inscritos de antes quedan sin celular (null); los nuevos deben darlo.
-- =========================================================

alter table public.private_data add column if not exists cel text
  check (cel is null or cel ~ '^\+?[0-9]{7,15}$');

-- Nueva inscripción con celular. La versión de 4 datos se deja para que la página anterior siga funcionando.
create or replace function public.register(p_name text, p_email text, p_ced text, p_consent boolean, p_cel text)
returns json language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_secret uuid;
        v_ced text := regexp_replace(coalesce(p_ced,''), '[^0-9A-Za-z]', '', 'g');
        v_cel text := regexp_replace(coalesce(p_cel,''), '[^0-9+]', '', 'g');
begin
  if not coalesce(p_consent,false) then raise exception 'falta_autorizacion'; end if;
  if char_length(trim(coalesce(p_name,''))) < 2 then raise exception 'nombre_invalido'; end if;
  if coalesce(p_email,'') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'correo_invalido'; end if;
  if v_cel !~ '^\+?[0-9]{7,15}$' then raise exception 'celular_invalido'; end if;
  if exists (select 1 from public.private_data where ced = v_ced) then raise exception 'cedula_ya_inscrita'; end if;
  insert into public.participants (name) values (trim(p_name)) returning id into v_id;
  insert into public.private_data (participant_id, email, ced, cel, consent_at)
    values (v_id, lower(trim(p_email)), v_ced, v_cel, now()) returning secret into v_secret;
  return json_build_object('id', v_id, 'secret', v_secret, 'name', trim(p_name));
end $$;

-- El organizador ve el celular
create or replace function public.admin_list()
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'no_autorizado'; end if;
  return json_build_object(
    'participants', (select coalesce(json_agg(json_build_object('id',p.id,'name',p.name,'created_at',p.created_at,'email',d.email,'ced',d.ced,'cel',d.cel) order by p.created_at), '[]'::json)
                     from public.participants p left join public.private_data d on d.participant_id = p.id),
    'runs', (select coalesce(json_agg(r), '[]'::json) from public.runs r));
end $$;

revoke execute on function public.register(text,text,text,boolean,text) from public;
grant execute on function public.register(text,text,text,boolean,text) to anon, authenticated;

notify pgrst, 'reload schema';
