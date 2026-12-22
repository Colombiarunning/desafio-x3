-- =========================================================
-- Colombia Running — eliminar un evento desde el panel Organizar
-- Se ejecuta DESPUÉS de 010_inscripcion_rapida.sql. Se puede ejecutar más de una vez.
--
--  * Borra el evento con sus inscripciones, pagos, envíos, códigos propios y tiempos.
--  * Antes guarda una copia de todo en eventos_eliminados (solo la ve el organizador).
--  * Las cuentas de los corredores y las fotos no se tocan. No devuelve dinero: los
--    reembolsos se hacen en Wompi.
-- =========================================================

create table if not exists public.eventos_eliminados (
  id            bigserial primary key,
  event_id      text not null,
  name          text not null,
  datos         jsonb not null,
  eliminado_por uuid,
  eliminado_at  timestamptz not null default now()
);
alter table public.eventos_eliminados enable row level security;
drop policy if exists ee_admin on public.eventos_eliminados;
create policy ee_admin on public.eventos_eliminados for select using (public.is_admin());
revoke all on public.eventos_eliminados from anon, authenticated;
grant select on public.eventos_eliminados to authenticated;

-- p_nombre: el nombre del evento, escrito por el organizador para confirmar
create or replace function public.admin_eliminar_evento(p_event text, p_nombre text)
returns json language plpgsql security definer set search_path = public as $$
declare e public.events; v_st text[]; v_pids uuid[]; v_pid uuid; v_datos jsonb;
begin
  if not public.is_admin() then raise exception 'no_autorizado'; end if;
  select * into e from public.events where id = p_event for update;  -- frena inscripciones y pagos nuevos mientras se borra
  if not found then raise exception 'evento_no_existe'; end if;
  if lower(regexp_replace(trim(coalesce(p_nombre,'')), '\s+', ' ', 'g')) <> lower(regexp_replace(trim(e.name), '\s+', ' ', 'g')) then
    raise exception 'nombre_no_coincide'; end if;
  -- Si alguien está pagando ahora, Wompi cobraría sin que quede a qué evento corresponde
  if exists (select 1 from public.pagos where event_id = p_event
              and (estado = 'PENDING' and updated_at > now() - interval '24 hours'
                   or estado = 'CREADO' and created_at > now() - interval '30 minutes')) then
    raise exception 'pagos_en_curso'; end if;

  select coalesce(array_agg(s->>'id'), '{}') into v_st from jsonb_array_elements(e.stages) s;
  select coalesce(array_agg(distinct participant_id), '{}') into v_pids from public.runs where stage = any (v_st);

  v_datos := jsonb_build_object(
    'evento',        to_jsonb(e),
    'inscripciones', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.inscripciones x where event_id = p_event),
    'pagos',         (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.pagos x where event_id = p_event),
    'envios',        (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.envios x where event_id = p_event),
    'descuentos',    (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.descuentos x where event_id = p_event),
    'runs',          (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.runs x where stage = any (v_st)));
  insert into public.eventos_eliminados (event_id, name, datos, eliminado_por) values (e.id, e.name, v_datos, auth.uid());

  delete from public.events where id = p_event;                       -- inscripciones, pagos, envíos y códigos caen en cascada
  delete from public.live_positions where stage = any (v_st);
  delete from public.runs where stage = any (v_st);                   -- también libera a quien tuviera una etapa en curso
  if e.pasaporte then
    foreach v_pid in array v_pids loop perform public.gam_sync(v_pid); end loop;
  end if;
  return json_build_object('inscripciones', jsonb_array_length(v_datos->'inscripciones'), 'tiempos', jsonb_array_length(v_datos->'runs'));
end $$;

revoke execute on function public.admin_eliminar_evento(text,text) from public, anon;
grant execute on function public.admin_eliminar_evento(text,text) to authenticated;

notify pgrst, 'reload schema';
