-- =========================================================
-- Colombia Running — evento activo / inactivo
-- Se ejecuta DESPUÉS de 011_eliminar_evento.sql. Se puede ejecutar más de una vez.
--
--  events.visible = true  -> Activo: sale en la página y recibe inscripciones y pagos.
--  events.visible = false -> Inactivo: no sale en la página ni recibe inscripciones o pagos
--                            nuevos (join_event, pago_crear y registro_rapido ya lo exigen),
--                            pero quien ya está inscrito puede entrar y terminar sus etapas.
-- =========================================================

-- Eventos inactivos en los que el corredor ya está inscrito (la página no los recibe de otra forma)
create or replace function public.mis_eventos(p_id uuid, p_secret uuid)
returns setof public.events language plpgsql stable security definer set search_path = public as $$
begin
  perform public.check_secret(p_id, p_secret);
  return query select e.* from public.events e
    join public.inscripciones i on i.event_id = e.id and i.participant_id = p_id and i.pagada
   where not e.visible;
end $$;
revoke execute on function public.mis_eventos(uuid,uuid) from public;
grant execute on function public.mis_eventos(uuid,uuid) to anon, authenticated;

-- Etapa habilitada: está abierta o ya llegó su fecha (hora de Colombia). Si el evento está activo lo mira start_stage.
create or replace function public.stage_open(p_stage text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.events e, jsonb_array_elements(e.stages) s
    where s->>'id' = p_stage
      and ( coalesce((s->>'open')::boolean, false)
            or (coalesce(s->>'date','') <> '' and (s->>'date')::date <= (now() at time zone 'America/Bogota')::date) )
  );
$$;

create or replace function public.start_stage(p_id uuid, p_secret uuid, p_stage text)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare v_start timestamptz; v_ev text;
begin
  perform public.check_secret(p_id, p_secret);
  if not public.stage_open(p_stage) then raise exception 'etapa_bloqueada'; end if;
  v_ev := public.stage_event(p_stage);
  -- Evento inactivo: solo para quienes ya estaban inscritos
  if not exists (select 1 from public.events where id = v_ev and visible)
     and not exists (select 1 from public.inscripciones where participant_id = p_id and event_id = v_ev and pagada) then
    raise exception 'evento_no_existe'; end if;
  if not public.inscrito_pagado(p_id, v_ev) then raise exception 'pago_pendiente'; end if;
  if exists (select 1 from public.runs where participant_id = p_id and stage = p_stage and ended_at is not null) then
    raise exception 'etapa_ya_cumplida'; end if;
  if exists (select 1 from public.runs where participant_id = p_id and stage <> p_stage and ended_at is null) then
    raise exception 'otra_etapa_en_curso'; end if;
  insert into public.inscripciones (participant_id, event_id) values (p_id, v_ev) on conflict do nothing;
  insert into public.runs (participant_id, stage) values (p_id, p_stage)
    on conflict (participant_id, stage) do nothing;
  select started_at into v_start from public.runs where participant_id = p_id and stage = p_stage;
  return v_start;
end $$;

notify pgrst, 'reload schema';
