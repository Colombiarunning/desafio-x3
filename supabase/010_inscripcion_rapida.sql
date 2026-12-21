-- =========================================================
-- Colombia Running — inscripción rápida (sin contraseña) y correo de confirmación
-- Se ejecuta DESPUÉS de 009_descuentos_envios.sql. Se puede ejecutar más de una vez.
-- Para eventos con registro_simple (Navirunner): un solo formulario con nombre, correo,
-- celular, cédula, ciudad y dirección; luego se paga. La dirección de envío queda guardada
-- desde la inscripción, así que ya no se pide al terminar.
-- =========================================================

alter table public.events add column if not exists registro_simple boolean not null default false;
update public.events set registro_simple = true where id = 'navirunner';

-- Cuándo se envió el correo de confirmación de la inscripción
alter table public.inscripciones add column if not exists correo_at timestamptz;
-- Las inscripciones ya pagadas antes de este cambio no reciben correo
update public.inscripciones set correo_at = coalesce(pagada_at, now()) where pagada and correo_at is null;

create or replace function public.registro_rapido(p_event text, p_name text, p_email text, p_ced text, p_cel text,
                                                  p_ciudad text, p_direccion text, p_consent boolean)
returns json language plpgsql security definer set search_path = public as $$
declare e public.events; d public.private_data; v_id uuid; v_secret uuid; v_name text := left(trim(coalesce(p_name,'')), 80);
        v_ced  text := regexp_replace(coalesce(p_ced,''), '[^0-9A-Za-z]', '', 'g');
        v_cel  text := regexp_replace(coalesce(p_cel,''), '[^0-9+]', '', 'g');
        v_mail text := lower(trim(coalesce(p_email,'')));
        v_ciu  text := left(trim(coalesce(p_ciudad,'')), 60);
        v_dir  text := left(trim(coalesce(p_direccion,'')), 160);
begin
  select * into e from public.events where id = p_event and visible and registro_simple;
  if not found then raise exception 'evento_no_existe'; end if;
  if not coalesce(p_consent, false) then raise exception 'falta_autorizacion'; end if;
  if char_length(v_name) < 2 then raise exception 'nombre_invalido'; end if;
  if v_mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'correo_invalido'; end if;
  if v_cel !~ '^\+?[0-9]{7,15}$' then raise exception 'celular_invalido'; end if;
  if char_length(v_ced) < 5 or char_length(v_ced) > 20 then raise exception 'cedula_invalida'; end if;
  if char_length(v_ciu) < 2 or char_length(v_dir) < 5 then raise exception 'direccion_incompleta'; end if;

  select * into d from public.private_data where ced = v_ced for update;
  if found then
    -- Ya existe: entra solo si el correo coincide (igual que "entrar con cédula y correo")
    if d.email <> v_mail then perform pg_sleep(0.7); raise exception 'cedula_otro_correo'; end if;
    if d.pass_hash is not null then raise exception 'usa_contrasena'; end if;
    v_id := d.participant_id; v_secret := d.secret;
    update public.private_data set cel = v_cel where participant_id = v_id;
    select name into v_name from public.participants where id = v_id;
  else
    insert into public.participants (name) values (v_name) returning id into v_id;
    insert into public.private_data (participant_id, email, ced, cel, consent_at)
      values (v_id, v_mail, v_ced, v_cel, now()) returning secret into v_secret;
  end if;

  insert into public.inscripciones (participant_id, event_id, pagada)
  values (v_id, p_event, public.evento_precio(p_event) <= 0) on conflict do nothing;

  if e.pide_envio and not exists (select 1 from public.envios where participant_id = v_id and event_id = p_event and estado <> 'pendiente') then
    insert into public.envios (participant_id, event_id, nombre, direccion, ciudad, telefono)
    values (v_id, p_event, v_name, v_dir, v_ciu, v_cel)
    on conflict (participant_id, event_id) do update
      set direccion = excluded.direccion, ciudad = excluded.ciudad, telefono = excluded.telefono, updated_at = now();
  end if;

  return json_build_object('id', v_id, 'secret', v_secret, 'name', v_name);
end $$;

-- La función de pagos toma (una sola vez) los datos para el correo de confirmación.
-- Por referencia de pago, o por participante + evento.
create or replace function public.correo_reclamar(p_ref text default null, p_pid uuid default null, p_event text default null)
returns json language plpgsql security definer set search_path = public as $$
declare v_pid uuid := p_pid; v_ev text := p_event; r json;
begin
  if p_ref is not null then select participant_id, event_id into v_pid, v_ev from public.pagos where reference = p_ref; end if;
  if v_pid is null or v_ev is null then return null; end if;
  update public.inscripciones set correo_at = now()
   where participant_id = v_pid and event_id = v_ev and pagada and correo_at is null;
  if not found then return null; end if;
  select json_build_object('id', p.id, 'secret', d.secret, 'name', p.name, 'email', d.email, 'ced', d.ced,
           'event_id', e.id, 'event_name', e.name, 'modalidad', e.modalidad, 'medal_url', e.medal_url,
           'envio_texto', e.envio_texto, 'direccion', en.direccion, 'ciudad', en.ciudad,
           'monto', (select amount_in_cents / 100 from public.pagos where participant_id = v_pid and event_id = v_ev
                      and estado = 'APPROVED' order by updated_at desc limit 1),
           'referencia', (select reference from public.pagos where participant_id = v_pid and event_id = v_ev
                      and estado = 'APPROVED' order by updated_at desc limit 1))
    into r
    from public.participants p join public.private_data d on d.participant_id = p.id
    join public.events e on e.id = v_ev
    left join public.envios en on en.participant_id = p.id and en.event_id = v_ev
   where p.id = v_pid;
  return r;
end $$;

-- Si el correo no se pudo enviar, se libera para intentarlo otra vez
create or replace function public.correo_liberar(p_pid uuid, p_event text) returns void
language sql security definer set search_path = public as $$
  update public.inscripciones set correo_at = null where participant_id = p_pid and event_id = p_event;
$$;

revoke execute on function public.registro_rapido(text,text,text,text,text,text,text,boolean),
  public.correo_reclamar(text,uuid,text), public.correo_liberar(uuid,text) from public, anon, authenticated;
grant execute on function public.registro_rapido(text,text,text,text,text,text,text,boolean) to anon, authenticated;
grant execute on function public.correo_reclamar(text,uuid,text), public.correo_liberar(uuid,text) to service_role;

notify pgrst, 'reload schema';
