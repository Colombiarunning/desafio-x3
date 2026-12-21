-- =========================================================
-- Colombia Running — códigos de descuento y envío de la medalla
-- Se ejecuta DESPUÉS de 008_precio_obligatorio.sql. Se puede ejecutar más de una vez.
-- =========================================================

-- ---------- Códigos de descuento ----------
create table if not exists public.descuentos (
  codigo     text primary key check (codigo ~ '^[A-Z0-9-]{3,30}$'),
  event_id   text references public.events on delete cascade on update cascade,  -- null = sirve para todos los eventos
  tipo       text not null default 'pct' check (tipo in ('pct','monto')),          -- porcentaje o pesos
  valor      int  not null check (valor > 0),
  usos_max   int  check (usos_max is null or usos_max > 0),                       -- null = sin límite
  usos       int  not null default 0,
  activo     boolean not null default true,
  vence      date,
  created_at timestamptz not null default now(),
  check (tipo <> 'pct' or valor <= 100)
);

alter table public.pagos add column if not exists codigo        text;
alter table public.pagos add column if not exists precio_lista  int;
alter table public.pagos add column if not exists descuento_cop int not null default 0;
alter table public.pagos add column if not exists uso_contado   boolean not null default false;

-- Precio con el código aplicado. Devuelve {precio, descuento, final, codigo} o lanza codigo_invalido.
create or replace function public.precio_con_codigo(p_event text, p_codigo text)
returns json language plpgsql stable security definer set search_path = public as $$
declare v_precio int := public.evento_precio(p_event); d public.descuentos; v_desc int := 0;
        v_cod text := upper(regexp_replace(coalesce(p_codigo,''), '\s', '', 'g'));
begin
  if v_cod <> '' then
    select * into d from public.descuentos
     where codigo = v_cod and activo and (event_id is null or event_id = p_event)
       and (vence is null or vence >= (now() at time zone 'America/Bogota')::date)
       and (usos_max is null or usos < usos_max);
    if not found then perform pg_sleep(0.3); raise exception 'codigo_invalido'; end if;
    v_desc := case when d.tipo = 'pct' then round(v_precio * d.valor / 100.0)::int else least(d.valor, v_precio) end;
  end if;
  return json_build_object('precio', v_precio, 'descuento', v_desc, 'final', greatest(0, v_precio - v_desc),
                           'codigo', nullif(v_cod, ''));
end $$;

-- Para la página: ver cuánto queda con el código antes de pagar
create or replace function public.probar_codigo(p_event text, p_codigo text)
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if public.evento_precio(p_event) <= 0 then raise exception 'evento_gratis'; end if;
  return public.precio_con_codigo(p_event, p_codigo);
end $$;

-- Crear pago, ahora con código. Si el código deja el valor en 0, inscribe sin pasar por Wompi.
drop function if exists public.pago_crear(uuid, uuid, text);
create or replace function public.pago_crear(p_id uuid, p_secret uuid, p_event text, p_codigo text default null)
returns json language plpgsql security definer set search_path = public as $$
declare v_ref text; v record; pc json; v_final int;
begin
  perform public.check_secret(p_id, p_secret);
  if not exists (select 1 from public.events where id = p_event and visible) then raise exception 'evento_no_existe'; end if;
  if public.evento_precio(p_event) <= 0 then raise exception 'evento_gratis'; end if;
  insert into public.inscripciones (participant_id, event_id, pagada) values (p_id, p_event, false) on conflict do nothing;
  if public.inscrito_pagado(p_id, p_event) then raise exception 'ya_pagado'; end if;
  pc := public.precio_con_codigo(p_event, p_codigo);
  v_final := (pc->>'final')::int;
  if v_final <= 0 then
    update public.descuentos set usos = usos + 1 where codigo = pc->>'codigo';
    update public.inscripciones set pagada = true, pagada_at = now() where participant_id = p_id and event_id = p_event;
    return json_build_object('gratis', true, 'codigo', pc->>'codigo');
  end if;
  v_ref := 'CR-' || left(p_event, 20) || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 10));
  insert into public.pagos (reference, participant_id, event_id, amount_in_cents, codigo, precio_lista, descuento_cop)
  values (v_ref, p_id, p_event, v_final::bigint * 100, pc->>'codigo', (pc->>'precio')::int, (pc->>'descuento')::int);
  select p.name, x.email, x.ced, x.cel into v
  from public.participants p join public.private_data x on x.participant_id = p.id where p.id = p_id;
  return json_build_object('reference', v_ref, 'amount_in_cents', v_final::bigint * 100, 'currency', 'COP',
                           'precio', (pc->>'precio')::int, 'descuento', (pc->>'descuento')::int,
                           'name', v.name, 'email', v.email, 'ced', v.ced, 'cel', v.cel);
end $$;

-- Un código se cuenta como usado cuando su pago queda aprobado (una sola vez por pago)
create or replace function public.pagos_uso_codigo_trg() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.estado = 'APPROVED' and new.codigo is not null and not new.uso_contado then
    update public.descuentos set usos = usos + 1 where codigo = new.codigo;
    update public.pagos set uso_contado = true where reference = new.reference;
  end if;
  return null;
end $$;
drop trigger if exists pagos_uso_codigo on public.pagos;
create trigger pagos_uso_codigo after update of estado on public.pagos
  for each row execute function public.pagos_uso_codigo_trg();

alter table public.descuentos enable row level security;
drop policy if exists ds_admin on public.descuentos;
create policy ds_admin on public.descuentos for all using (public.is_admin()) with check (public.is_admin());
revoke all on public.descuentos from anon, authenticated;
grant select, insert, update, delete on public.descuentos to authenticated;

-- ---------- Envío de la medalla ----------
alter table public.events add column if not exists pide_envio  boolean not null default false;
alter table public.events add column if not exists envio_texto text not null default '';

update public.events set pide_envio = true, envio_texto = 'tu medalla y tu gorro de Navidad'
 where id = 'navirunner' and not pide_envio and envio_texto = '';

create table if not exists public.envios (
  participant_id uuid not null references public.participants on delete cascade,
  event_id       text not null references public.events on delete cascade on update cascade,
  nombre         text not null check (char_length(nombre) between 2 and 80),
  direccion      text not null check (char_length(direccion) between 5 and 160),
  barrio         text not null default '' check (char_length(barrio) <= 80),
  ciudad         text not null check (char_length(ciudad) between 2 and 60),
  departamento   text not null default '' check (char_length(departamento) <= 60),
  telefono       text not null check (telefono ~ '^\+?[0-9]{7,15}$'),
  notas          text not null default '' check (char_length(notas) <= 200),
  estado         text not null default 'pendiente' check (estado in ('pendiente','enviado','entregado')),
  guia           text not null default '',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  primary key (participant_id, event_id)
);

-- ¿Ya terminó todas las etapas del evento?
create or replace function public.evento_completo(p_pid uuid, p_event text) returns boolean
language sql stable security definer set search_path = public as $$
  select jsonb_array_length(e.stages) > 0 and not exists (
           select 1 from jsonb_array_elements(e.stages) s
           where not exists (select 1 from public.runs r where r.participant_id = p_pid and r.stage = s->>'id' and r.ended_at is not null))
  from public.events e where e.id = p_event;
$$;

create or replace function public.guardar_envio(p_id uuid, p_secret uuid, p_event text, p_nombre text, p_direccion text,
                                                p_barrio text, p_ciudad text, p_departamento text, p_telefono text, p_notas text)
returns void language plpgsql security definer set search_path = public as $$
declare v_tel text := regexp_replace(coalesce(p_telefono,''), '[^0-9+]', '', 'g');
begin
  perform public.check_secret(p_id, p_secret);
  if not exists (select 1 from public.events where id = p_event and pide_envio) then raise exception 'evento_sin_envio'; end if;
  if not coalesce(public.evento_completo(p_id, p_event), false) then raise exception 'evento_no_completado'; end if;
  if v_tel !~ '^\+?[0-9]{7,15}$' then raise exception 'celular_invalido'; end if;
  if char_length(trim(coalesce(p_direccion,''))) < 5 or char_length(trim(coalesce(p_ciudad,''))) < 2 then raise exception 'direccion_incompleta'; end if;
  if exists (select 1 from public.envios where participant_id = p_id and event_id = p_event and estado <> 'pendiente') then
    raise exception 'envio_ya_despachado'; end if;
  insert into public.envios (participant_id, event_id, nombre, direccion, barrio, ciudad, departamento, telefono, notas)
  values (p_id, p_event, left(trim(p_nombre),80), left(trim(p_direccion),160), left(trim(coalesce(p_barrio,'')),80),
          left(trim(p_ciudad),60), left(trim(coalesce(p_departamento,'')),60), v_tel, left(trim(coalesce(p_notas,'')),200))
  on conflict (participant_id, event_id) do update
    set nombre = excluded.nombre, direccion = excluded.direccion, barrio = excluded.barrio, ciudad = excluded.ciudad,
        departamento = excluded.departamento, telefono = excluded.telefono, notas = excluded.notas, updated_at = now();
end $$;

create or replace function public.mi_envio(p_id uuid, p_secret uuid, p_event text)
returns json language plpgsql stable security definer set search_path = public as $$
begin
  perform public.check_secret(p_id, p_secret);
  return (select row_to_json(e) from public.envios e where participant_id = p_id and event_id = p_event);
end $$;

alter table public.envios enable row level security;
drop policy if exists ev_envios_admin on public.envios;
create policy ev_envios_admin on public.envios for all using (public.is_admin()) with check (public.is_admin());
revoke all on public.envios from anon, authenticated;
grant select, update on public.envios to authenticated;

-- ---------- Permisos de funciones ----------
revoke execute on function public.precio_con_codigo(text,text), public.probar_codigo(text,text),
  public.pago_crear(uuid,uuid,text,text), public.pagos_uso_codigo_trg(), public.evento_completo(uuid,text),
  public.guardar_envio(uuid,uuid,text,text,text,text,text,text,text,text), public.mi_envio(uuid,uuid,text)
  from public, anon, authenticated;
grant execute on function public.probar_codigo(text,text), public.mi_envio(uuid,uuid,text),
  public.guardar_envio(uuid,uuid,text,text,text,text,text,text,text,text) to anon, authenticated;
grant execute on function public.pago_crear(uuid,uuid,text,text) to service_role;

notify pgrst, 'reload schema';
