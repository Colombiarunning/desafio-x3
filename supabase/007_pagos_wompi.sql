-- =========================================================
-- Colombia Running — inscripción con pago (Wompi)
-- Se ejecuta DESPUÉS de 006_contrasena.sql. Se puede ejecutar más de una vez.
--
--  * Cada evento puede tener precio (precio_cop). Vacío o 0 = gratis, como hasta ahora.
--  * En un evento con precio, la inscripción queda "pendiente de pago" y no deja iniciar
--    etapas hasta que Wompi confirme el pago.
--  * Las llaves secretas de Wompi NO van en la base de datos: viven en los secretos de la
--    función supabase/functions/wompi, que es la única que puede crear y confirmar pagos.
-- =========================================================

alter table public.events add column if not exists precio_cop int check (precio_cop is null or precio_cop >= 0);

alter table public.inscripciones add column if not exists pagada    boolean not null default true;
alter table public.inscripciones add column if not exists pagada_at timestamptz;

create table if not exists public.pagos (
  reference       text primary key,
  participant_id  uuid not null references public.participants on delete cascade,
  event_id        text not null references public.events on delete cascade on update cascade,
  amount_in_cents bigint not null check (amount_in_cents > 0),
  currency        text not null default 'COP',
  estado          text not null default 'CREADO'
                  check (estado in ('CREADO','PENDING','APPROVED','DECLINED','VOIDED','ERROR','MONTO_INVALIDO')),
  tx_id           text,
  metodo          text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists pagos_part on public.pagos (participant_id, event_id);

-- ---------- Helpers ----------
create or replace function public.evento_precio(p_event text) returns int
language sql stable security definer set search_path = public as $$
  select coalesce(precio_cop, 0) from public.events where id = p_event;
$$;

create or replace function public.inscrito_pagado(p_pid uuid, p_event text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.evento_precio(p_event) = 0
      or exists (select 1 from public.inscripciones where participant_id = p_pid and event_id = p_event and pagada);
$$;

-- ---------- Unirse / iniciar (con la regla de pago) ----------
create or replace function public.join_event(p_id uuid, p_secret uuid, p_event text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.check_secret(p_id, p_secret);
  if not exists (select 1 from public.events where id = p_event and visible) then raise exception 'evento_no_existe'; end if;
  insert into public.inscripciones (participant_id, event_id, pagada)
  values (p_id, p_event, public.evento_precio(p_event) = 0)
  on conflict do nothing;
end $$;

create or replace function public.start_stage(p_id uuid, p_secret uuid, p_stage text)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare v_start timestamptz; v_ev text;
begin
  perform public.check_secret(p_id, p_secret);
  if not public.stage_open(p_stage) then raise exception 'etapa_bloqueada'; end if;
  v_ev := public.stage_event(p_stage);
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

-- ---------- Pagos (solo la función de Wompi, con la llave de servicio) ----------

-- Crea una referencia de pago para el corredor y devuelve lo que necesita el widget
create or replace function public.pago_crear(p_id uuid, p_secret uuid, p_event text)
returns json language plpgsql security definer set search_path = public as $$
declare v_precio int; v_ref text; v record;
begin
  perform public.check_secret(p_id, p_secret);
  if not exists (select 1 from public.events where id = p_event and visible) then raise exception 'evento_no_existe'; end if;
  v_precio := public.evento_precio(p_event);
  if v_precio <= 0 then raise exception 'evento_gratis'; end if;
  insert into public.inscripciones (participant_id, event_id, pagada) values (p_id, p_event, false) on conflict do nothing;
  if public.inscrito_pagado(p_id, p_event) then raise exception 'ya_pagado'; end if;
  v_ref := 'CR-' || left(p_event, 20) || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 10));
  insert into public.pagos (reference, participant_id, event_id, amount_in_cents)
  values (v_ref, p_id, p_event, v_precio::bigint * 100);
  select p.name, x.email, x.ced, x.cel into v
  from public.participants p join public.private_data x on x.participant_id = p.id where p.id = p_id;
  return json_build_object('reference', v_ref, 'amount_in_cents', v_precio::bigint * 100, 'currency', 'COP',
                           'name', v.name, 'email', v.email, 'ced', v.ced, 'cel', v.cel);
end $$;

-- Registra lo que dice Wompi de una transacción (evento firmado o consulta a su API)
create or replace function public.pago_registrar(p_tx jsonb)
returns json language plpgsql security definer set search_path = public as $$
declare pg public.pagos; v_estado text := upper(coalesce(p_tx->>'status', ''));
begin
  select * into pg from public.pagos where reference = p_tx->>'reference' for update;
  if not found then return json_build_object('ok', false, 'motivo', 'referencia_desconocida'); end if;
  if v_estado not in ('PENDING','APPROVED','DECLINED','VOIDED','ERROR') then
    return json_build_object('ok', false, 'motivo', 'estado_desconocido');
  end if;
  if (p_tx->>'amount_in_cents')::bigint is distinct from pg.amount_in_cents or coalesce(p_tx->>'currency','COP') <> pg.currency then
    v_estado := 'MONTO_INVALIDO';
  end if;
  -- un pago aprobado no vuelve atrás, salvo anulación (VOIDED)
  if pg.estado = 'APPROVED' and v_estado not in ('APPROVED','VOIDED') then
    return json_build_object('ok', true, 'estado', pg.estado);
  end if;
  update public.pagos set estado = v_estado, tx_id = coalesce(p_tx->>'id', tx_id),
         metodo = coalesce(p_tx->>'payment_method_type', metodo), updated_at = now()
   where reference = pg.reference;
  if v_estado = 'APPROVED' then
    insert into public.inscripciones (participant_id, event_id, pagada, pagada_at)
    values (pg.participant_id, pg.event_id, true, now())
    on conflict (participant_id, event_id) do update set pagada = true, pagada_at = coalesce(inscripciones.pagada_at, now());
  elsif v_estado = 'VOIDED' and pg.estado = 'APPROVED'
        and not exists (select 1 from public.pagos where participant_id = pg.participant_id and event_id = pg.event_id
                        and estado = 'APPROVED' and reference <> pg.reference) then
    update public.inscripciones set pagada = false, pagada_at = null
     where participant_id = pg.participant_id and event_id = pg.event_id;
  end if;
  return json_build_object('ok', true, 'estado', v_estado);
end $$;

-- ¿Ya pagué? (la página lo consulta mientras espera la confirmación de Wompi)
create or replace function public.pago_estado(p_id uuid, p_secret uuid, p_event text)
returns json language plpgsql stable security definer set search_path = public as $$
begin
  perform public.check_secret(p_id, p_secret);
  return json_build_object(
    'pagada', public.inscrito_pagado(p_id, p_event),
    'ultimo', (select json_build_object('reference', reference, 'estado', estado, 'updated_at', updated_at)
               from public.pagos where participant_id = p_id and event_id = p_event order by created_at desc limit 1));
end $$;

-- Organizador: marcar pagado a mano (efectivo, transferencia) o quitarlo
create or replace function public.admin_marcar_pago(p_pid uuid, p_event text, p_pagada boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'no_autorizado'; end if;
  insert into public.inscripciones (participant_id, event_id, pagada, pagada_at)
  values (p_pid, p_event, p_pagada, case when p_pagada then now() end)
  on conflict (participant_id, event_id) do update set pagada = p_pagada, pagada_at = case when p_pagada then now() end;
end $$;

-- ---------- Permisos ----------
alter table public.pagos enable row level security;
drop policy if exists pg_admin on public.pagos;
create policy pg_admin on public.pagos for select using (public.is_admin());
revoke all on public.pagos from anon, authenticated;
grant select on public.pagos to authenticated;

-- inscripciones: el público ve quién está inscrito y si ya pagó (no montos)
revoke select on public.inscripciones from anon, authenticated;
grant select (participant_id, event_id, created_at, pagada) on public.inscripciones to anon, authenticated;

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
end $$;

revoke execute on function public.evento_precio(text), public.inscrito_pagado(uuid,text),
  public.pago_crear(uuid,uuid,text), public.pago_registrar(jsonb), public.pago_estado(uuid,uuid,text),
  public.admin_marcar_pago(uuid,text,boolean) from public, anon, authenticated;
grant execute on function public.pago_crear(uuid,uuid,text), public.pago_registrar(jsonb), public.pago_estado(uuid,uuid,text) to service_role;
grant execute on function public.pago_estado(uuid,uuid,text), public.join_event(uuid,uuid,text), public.start_stage(uuid,uuid,text) to anon, authenticated;
grant execute on function public.admin_marcar_pago(uuid,text,boolean) to authenticated;

notify pgrst, 'reload schema';
