-- =========================================================
-- Desafío X3 — Pasaporte de puntos, medalla virtual, premios y publicidad
-- Se ejecuta DESPUÉS de schema.sql. Se puede ejecutar más de una vez.
--
-- Reglas:
--  * Los puntos son de la temporada (edición) activa. Al cerrarla, o al pasar
--    su fecha límite de canje, el saldo sin usar expira.
--  * Etapa validada por el organizador (runs.ok = true): +100 y una pieza de la medalla.
--  * Todas las etapas validadas: bono Trilogía +200 y medalla dorada.
--  * Bonos extra: salida grupal +30, evidencia/checkpoint +20 (panel o código de check-in).
--  * Canje 100% puntos o copago (puntos como descuento + COP). Stock atómico.
-- =========================================================

-- ---------- Temporadas (ediciones) ----------
create table if not exists public.temporadas (
  id               serial primary key,
  nombre           text not null,
  activa           boolean not null default true,
  canje_hasta      timestamptz,                 -- fecha límite para redimir; luego los puntos expiran
  cerrada_at       timestamptz,                 -- cuándo se cerró y expiraron los puntos
  valor_punto_cop  int not null default 100 check (valor_punto_cop > 0), -- 1 punto = X pesos en copago
  pts_etapa        int not null default 100 check (pts_etapa >= 0),
  pts_trilogia     int not null default 200 check (pts_trilogia >= 0),
  pts_salida       int not null default 30  check (pts_salida >= 0),
  pts_evidencia    int not null default 20  check (pts_evidencia >= 0),
  horas_pago       int not null default 48  check (horas_pago between 1 and 720), -- plazo para pagar un copago
  marca            text not null default 'COLOMBIA RUNNING',
  logo_url         text check (logo_url is null or logo_url ~ '^https://'),
  created_at       timestamptz not null default now()
);
create unique index if not exists temporadas_una_activa on public.temporadas ((true)) where activa;

insert into public.temporadas (nombre)
select coalesce((select name from public.config where id = 1), 'Desafío X3')
where not exists (select 1 from public.temporadas);

-- Temporada activa (o null)
create or replace function public.temporada_activa() returns public.temporadas
language sql stable security definer set search_path = public as $$
  select * from public.temporadas where activa limit 1;
$$;

create or replace function public.temporada_activa_id() returns int
language sql stable security definer set search_path = public as $$
  select id from public.temporadas where activa limit 1;
$$;

-- ¿Se puede redimir hoy?
create or replace function public.canje_abierto(t public.temporadas) returns boolean
language sql stable as $$
  select t.id is not null and t.cerrada_at is null and (t.canje_hasta is null or now() <= t.canje_hasta);
$$;

-- ---------- Billetera y movimientos ----------
create table if not exists public.billeteras (
  temporada_id   int  not null references public.temporadas on delete cascade,
  participant_id uuid not null references public.participants on delete cascade,
  saldo          int  not null default 0,
  ganados        int  not null default 0,
  usados         int  not null default 0,
  updated_at     timestamptz not null default now(),
  primary key (temporada_id, participant_id)
);

create table if not exists public.movimientos_puntos (
  id             bigserial primary key,
  temporada_id   int  not null references public.temporadas on delete cascade,
  participant_id uuid not null references public.participants on delete cascade,
  puntos         int  not null,
  tipo           text not null check (tipo in ('etapa','trilogia','salida_grupal','evidencia','ajuste','canje','reembolso','expiracion')),
  ref            text not null default '',     -- etapa, id de canje, etc.
  nota           text,
  anulado        boolean not null default false,
  created_by     uuid,                          -- organizador que lo asignó (si aplica)
  created_at     timestamptz not null default now()
);
create index if not exists mov_part on public.movimientos_puntos (participant_id, temporada_id);
-- Cada logro se gana una sola vez por temporada (y por etapa)
create unique index if not exists mov_unico on public.movimientos_puntos (temporada_id, participant_id, tipo, ref)
  where not anulado and tipo in ('etapa','trilogia','salida_grupal','evidencia','expiracion');

-- La billetera siempre es la suma de los movimientos vigentes
create or replace function public.gam_recalcular_billetera(p_t int, p_pid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into public.billeteras (temporada_id, participant_id, saldo, ganados, usados, updated_at)
  select p_t, p_pid,
         coalesce(sum(puntos), 0),
         coalesce(sum(puntos) filter (where puntos > 0 and tipo not in ('reembolso')), 0),
         coalesce(-sum(puntos) filter (where tipo in ('canje','reembolso')), 0),
         now()
  from public.movimientos_puntos where temporada_id = p_t and participant_id = p_pid and not anulado
  on conflict (temporada_id, participant_id) do update
    set saldo = excluded.saldo, ganados = excluded.ganados, usados = excluded.usados, updated_at = now();
end $$;

create or replace function public.gam_mov_trg() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.gam_recalcular_billetera(coalesce(new.temporada_id, old.temporada_id), coalesce(new.participant_id, old.participant_id));
  return null;
end $$;
drop trigger if exists mov_billetera on public.movimientos_puntos;
create trigger mov_billetera after insert or update or delete on public.movimientos_puntos
  for each row execute function public.gam_mov_trg();

-- ---------- Medalla virtual ----------
create table if not exists public.medallas_virtuales (
  temporada_id    int  not null references public.temporadas on delete cascade,
  participant_id  uuid not null references public.participants on delete cascade,
  piezas          text[] not null default '{}',   -- ids de etapas validadas (s1, s2, s3)
  completa        boolean not null default false,
  completada_at   timestamptz,
  tiempo_total_ms bigint not null default 0,
  metros_total    int not null default 0,
  updated_at      timestamptz not null default now(),
  primary key (temporada_id, participant_id)
);

-- Sincroniza puntos de etapa, bono trilogía y medalla a partir de las etapas validadas.
-- Es idempotente: se puede llamar las veces que sea.
create or replace function public.gam_sync(p_pid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  t public.temporadas := public.temporada_activa();
  v_stages text[]; v_ok text[]; v_ms bigint; v_m int; v_full boolean;
begin
  if t.id is null or t.cerrada_at is not null then return; end if;
  if not exists (select 1 from public.participants where id = p_pid) then return; end if;

  select coalesce(array_agg(s->>'id' order by o), '{}') into v_stages
  from public.config c, jsonb_array_elements(c.stages) with ordinality as e(s, o) where c.id = 1;

  select coalesce(array_agg(r.stage order by array_position(v_stages, r.stage)), '{}'),
         coalesce(sum(extract(epoch from (r.ended_at - r.started_at)) * 1000), 0)::bigint,
         coalesce(sum(r.dist_m), 0)::int
    into v_ok, v_ms, v_m
  from public.runs r
  where r.participant_id = p_pid and r.ok and r.ended_at is not null and r.stage = any (v_stages);

  v_full := cardinality(v_stages) > 0 and cardinality(v_ok) = cardinality(v_stages);

  -- Etapas validadas: +pts
  insert into public.movimientos_puntos (temporada_id, participant_id, puntos, tipo, ref, nota)
  select t.id, p_pid, t.pts_etapa, 'etapa', s, 'Etapa validada'
  from unnest(v_ok) s
  on conflict (temporada_id, participant_id, tipo, ref) where not anulado and tipo in ('etapa','trilogia','salida_grupal','evidencia','expiracion') do nothing;

  -- Si el organizador quita una validación, se anulan esos puntos
  update public.movimientos_puntos set anulado = true
   where temporada_id = t.id and participant_id = p_pid and not anulado
     and ((tipo = 'etapa' and not (ref = any (v_ok))) or (tipo = 'trilogia' and not v_full));

  if v_full then
    insert into public.movimientos_puntos (temporada_id, participant_id, puntos, tipo, ref, nota)
    values (t.id, p_pid, t.pts_trilogia, 'trilogia', '', 'Trilogía X3 completada')
    on conflict (temporada_id, participant_id, tipo, ref) where not anulado and tipo in ('etapa','trilogia','salida_grupal','evidencia','expiracion') do nothing;
  end if;

  insert into public.medallas_virtuales as m (temporada_id, participant_id, piezas, completa, completada_at, tiempo_total_ms, metros_total, updated_at)
  values (t.id, p_pid, v_ok, v_full, case when v_full then now() end, v_ms, v_m, now())
  on conflict (temporada_id, participant_id) do update
    set piezas = excluded.piezas, completa = excluded.completa,
        completada_at = case when excluded.completa then coalesce(m.completada_at, now()) end,
        tiempo_total_ms = excluded.tiempo_total_ms, metros_total = excluded.metros_total, updated_at = now();

  perform public.gam_recalcular_billetera(t.id, p_pid);
end $$;

-- Escucha la validación de etapas que ya existe (runs.ok)
create or replace function public.gam_runs_trg() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then perform public.gam_sync(old.participant_id); return null; end if;
  if tg_op = 'INSERT' or new.ok is distinct from old.ok or new.ended_at is distinct from old.ended_at or new.dist_m is distinct from old.dist_m then
    perform public.gam_sync(new.participant_id);
  end if;
  return null;
end $$;
drop trigger if exists runs_gamificacion on public.runs;
create trigger runs_gamificacion after insert or update or delete on public.runs
  for each row execute function public.gam_runs_trg();

-- ---------- Premios y canjes ----------
create table if not exists public.premios (
  id              serial primary key,
  temporada_id    int  not null references public.temporadas on delete cascade,
  nombre          text not null check (char_length(nombre) between 2 and 80),
  descripcion     text not null default '',
  imagen_url      text check (imagen_url is null or imagen_url ~ '^https://'),
  patrocinador    text,
  puntos          int check (puntos is null or puntos > 0),       -- canje 100% con puntos (null = no aplica)
  precio_cop      int check (precio_cop is null or precio_cop > 0), -- precio para copago (null = no aplica)
  stock           int  not null default 0 check (stock >= 0),
  stock_inicial   int  not null default 0,
  max_por_persona int  not null default 1 check (max_por_persona > 0),
  activo          boolean not null default true,
  orden           int  not null default 0,
  created_at      timestamptz not null default now(),
  check (puntos is not null or precio_cop is not null)
);

create table if not exists public.redenciones (
  id             bigserial primary key,
  codigo         text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 6)),
  temporada_id   int  not null references public.temporadas on delete cascade,
  participant_id uuid not null references public.participants on delete cascade,
  premio_id      int  not null references public.premios on delete restrict,
  modalidad      text not null check (modalidad in ('puntos','copago')),
  puntos         int  not null check (puntos >= 0),
  cop            int  not null default 0 check (cop >= 0),
  estado         text not null check (estado in ('pendiente_pago','confirmado','entregado','cancelado')),
  vence_pago_at  timestamptz,
  pago_ref       text,          -- referencia de la pasarela (Wompi, Mercado Pago…) cuando se conecte
  created_at     timestamptz not null default now(),
  pagado_at      timestamptz,
  entregado_at   timestamptz,
  cancelado_at   timestamptz
);
create index if not exists red_part on public.redenciones (participant_id);

-- Devuelve el stock y los puntos de un canje (si la temporada sigue abierta)
create or replace function public.gam_cancelar_canje(p_id bigint, p_motivo text) returns void
language plpgsql security definer set search_path = public as $$
declare r public.redenciones; t public.temporadas;
begin
  update public.redenciones set estado = 'cancelado', cancelado_at = now()
   where id = p_id and estado in ('pendiente_pago','confirmado') returning * into r;
  if not found then return; end if;
  update public.premios set stock = stock + 1 where id = r.premio_id;
  select * into t from public.temporadas where id = r.temporada_id;
  if r.puntos > 0 and t.cerrada_at is null then
    insert into public.movimientos_puntos (temporada_id, participant_id, puntos, tipo, ref, nota)
    values (r.temporada_id, r.participant_id, r.puntos, 'reembolso', r.id::text, p_motivo);
  end if;
end $$;

-- Mantenimiento: libera copagos no pagados a tiempo y hace expirar temporadas vencidas
create or replace function public.gam_mantenimiento() returns void
language plpgsql security definer set search_path = public as $$
declare x record;
begin
  for x in select id from public.redenciones where estado = 'pendiente_pago' and vence_pago_at < now() for update skip locked loop
    perform public.gam_cancelar_canje(x.id, 'Copago no pagado a tiempo');
  end loop;
  for x in select id from public.temporadas where cerrada_at is null and canje_hasta is not null and canje_hasta < now() loop
    perform public.gam_expirar(x.id);
  end loop;
end $$;

-- Expiración estricta: deja en 0 los saldos sin usar y cierra la temporada
create or replace function public.gam_expirar(p_t int) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.temporadas set cerrada_at = now() where id = p_t and cerrada_at is null;
  if not found then return; end if;
  insert into public.movimientos_puntos (temporada_id, participant_id, puntos, tipo, ref, nota)
  select b.temporada_id, b.participant_id, -b.saldo, 'expiracion', '', 'Puntos no redimidos expiraron al cierre'
  from public.billeteras b where b.temporada_id = p_t and b.saldo > 0
  on conflict (temporada_id, participant_id, tipo, ref) where not anulado and tipo in ('etapa','trilogia','salida_grupal','evidencia','expiracion') do nothing;
end $$;

-- Canje (participante). Todo en una transacción: bloquea premio y billetera,
-- descuenta stock solo si hay, y descuenta los puntos.
create or replace function public.canjear(p_id uuid, p_secret uuid, p_premio int, p_modalidad text, p_puntos int default null)
returns json language plpgsql security definer set search_path = public as $$
declare
  t public.temporadas; pr public.premios; b public.billeteras; r public.redenciones;
  v_pts int; v_cop int; v_estado text; v_usados int;
begin
  perform public.check_secret(p_id, p_secret);
  perform public.gam_mantenimiento();
  t := public.temporada_activa();
  if not public.canje_abierto(t) then raise exception 'canje_cerrado'; end if;

  select * into pr from public.premios where id = p_premio and temporada_id = t.id and activo for update;
  if not found then raise exception 'premio_no_existe'; end if;
  if pr.stock <= 0 then raise exception 'agotado'; end if;

  select count(*) into v_usados from public.redenciones
   where participant_id = p_id and premio_id = pr.id and estado <> 'cancelado';
  if v_usados >= pr.max_por_persona then raise exception 'limite_por_persona'; end if;

  insert into public.billeteras (temporada_id, participant_id) values (t.id, p_id) on conflict do nothing;
  select * into b from public.billeteras where temporada_id = t.id and participant_id = p_id for update;

  if p_modalidad = 'puntos' then
    if pr.puntos is null then raise exception 'modalidad_invalida'; end if;
    v_pts := pr.puntos; v_cop := 0; v_estado := 'confirmado';
  elsif p_modalidad = 'copago' then
    if pr.precio_cop is null then raise exception 'modalidad_invalida'; end if;
    v_pts := greatest(0, coalesce(p_puntos, 0));
    v_pts := least(v_pts, b.saldo, pr.precio_cop / t.valor_punto_cop);  -- no más que el saldo ni que el precio
    v_cop := pr.precio_cop - v_pts * t.valor_punto_cop;
    v_estado := case when v_cop > 0 then 'pendiente_pago' else 'confirmado' end;
  else
    raise exception 'modalidad_invalida';
  end if;

  if b.saldo < v_pts then raise exception 'saldo_insuficiente'; end if;

  update public.premios set stock = stock - 1 where id = pr.id and stock > 0;
  if not found then raise exception 'agotado'; end if;

  insert into public.redenciones (temporada_id, participant_id, premio_id, modalidad, puntos, cop, estado, vence_pago_at)
  values (t.id, p_id, pr.id, p_modalidad, v_pts, v_cop, v_estado,
          case when v_estado = 'pendiente_pago' then now() + make_interval(hours => t.horas_pago) end)
  returning * into r;

  if v_pts > 0 then
    insert into public.movimientos_puntos (temporada_id, participant_id, puntos, tipo, ref, nota)
    values (t.id, p_id, -v_pts, 'canje', r.id::text, pr.nombre);
  end if;

  return json_build_object('codigo', r.codigo, 'estado', r.estado, 'puntos', r.puntos, 'cop', r.cop, 'vence_pago_at', r.vence_pago_at);
end $$;

-- ---------- Códigos de check-in (salida grupal / checkpoint) ----------
create table if not exists public.codigos_checkin (
  codigo       text primary key check (codigo ~ '^[A-Z0-9]{4,16}$'),
  temporada_id int  not null references public.temporadas on delete cascade,
  tipo         text not null check (tipo in ('salida_grupal','evidencia')),
  etapa        text not null default '',
  activo       boolean not null default true,
  vence_at     timestamptz,
  usos         int not null default 0,
  created_at   timestamptz not null default now()
);

create or replace function public.usar_codigo(p_id uuid, p_secret uuid, p_codigo text)
returns json language plpgsql security definer set search_path = public as $$
declare t public.temporadas := public.temporada_activa(); c public.codigos_checkin; v_pts int;
begin
  perform public.check_secret(p_id, p_secret);
  if t.id is null or t.cerrada_at is not null then raise exception 'canje_cerrado'; end if;
  select * into c from public.codigos_checkin
   where codigo = upper(regexp_replace(coalesce(p_codigo,''), '\s', '', 'g')) and temporada_id = t.id and activo
     and (vence_at is null or vence_at > now());
  if not found then perform pg_sleep(0.5); raise exception 'codigo_invalido'; end if;
  v_pts := case c.tipo when 'salida_grupal' then t.pts_salida else t.pts_evidencia end;
  insert into public.movimientos_puntos (temporada_id, participant_id, puntos, tipo, ref, nota)
  values (t.id, p_id, v_pts, c.tipo, c.etapa, 'Código ' || c.codigo)
  on conflict (temporada_id, participant_id, tipo, ref) where not anulado and tipo in ('etapa','trilogia','salida_grupal','evidencia','expiracion') do nothing;
  if not found then raise exception 'codigo_ya_usado'; end if;
  update public.codigos_checkin set usos = usos + 1 where codigo = c.codigo;
  return json_build_object('puntos', v_pts, 'tipo', c.tipo, 'etapa', c.etapa);
end $$;

-- ---------- Publicidad ----------
create table if not exists public.anuncios (
  id          serial primary key,
  ubicacion   text not null default 'inicio' check (ubicacion in ('inicio','clasificacion','pasaporte','historia')),
  anunciante  text not null,
  texto       text not null default '',
  imagen_url  text check (imagen_url is null or imagen_url ~ '^https://'),
  enlace      text check (enlace is null or enlace ~ '^https://'),
  activo      boolean not null default true,
  desde       date,
  hasta       date,
  orden       int not null default 0,
  impresiones int not null default 0,
  clics       int not null default 0,
  created_at  timestamptz not null default now()
);

create or replace function public.anuncio_evento(p_ids int[], p_clic boolean)
returns void language sql security definer set search_path = public as $$
  update public.anuncios set impresiones = impresiones + case when p_clic then 0 else 1 end,
                             clics = clics + case when p_clic then 1 else 0 end
  where id = any (p_ids[1:10]) and activo;
$$;

-- ---------- Lecturas para la app ----------

-- Pasaporte del participante: saldo, movimientos, medalla, canjes
create or replace function public.mi_pasaporte(p_id uuid, p_secret uuid)
returns json language plpgsql security definer set search_path = public as $$
declare t public.temporadas;
begin
  perform public.check_secret(p_id, p_secret);
  perform public.gam_mantenimiento();
  perform public.gam_sync(p_id);
  t := public.temporada_activa();
  if t.id is null then return json_build_object('temporada', null); end if;
  return json_build_object(
    'temporada', json_build_object('id', t.id, 'nombre', t.nombre, 'canje_hasta', t.canje_hasta, 'cerrada', t.cerrada_at is not null,
                   'canje_abierto', public.canje_abierto(t), 'valor_punto_cop', t.valor_punto_cop, 'marca', t.marca, 'logo_url', t.logo_url,
                   'pts', json_build_object('etapa', t.pts_etapa, 'trilogia', t.pts_trilogia, 'salida', t.pts_salida, 'evidencia', t.pts_evidencia)),
    'billetera', (select row_to_json(b) from public.billeteras b where b.temporada_id = t.id and b.participant_id = p_id),
    'medalla', (select row_to_json(m) from public.medallas_virtuales m where m.temporada_id = t.id and m.participant_id = p_id),
    'movimientos', (select coalesce(json_agg(x order by x.created_at desc), '[]'::json) from (
                      select id, puntos, tipo, ref, nota, created_at from public.movimientos_puntos
                      where temporada_id = t.id and participant_id = p_id and not anulado order by created_at desc limit 50) x),
    'canjes', (select coalesce(json_agg(x order by x.created_at desc), '[]'::json) from (
                 select r.codigo, r.modalidad, r.puntos, r.cop, r.estado, r.vence_pago_at, r.created_at, p.nombre
                 from public.redenciones r join public.premios p on p.id = r.premio_id
                 where r.temporada_id = t.id and r.participant_id = p_id) x));
end $$;

-- Panel del organizador
create or replace function public.admin_gam()
returns json language plpgsql security definer set search_path = public as $$
declare t public.temporadas;
begin
  if not public.is_admin() then raise exception 'no_autorizado'; end if;
  perform public.gam_mantenimiento();
  t := public.temporada_activa();
  return json_build_object(
    'temporada', row_to_json(t),
    'billeteras', (select coalesce(json_agg(b), '[]'::json) from public.billeteras b where b.temporada_id = t.id),
    'medallas', (select coalesce(json_agg(m), '[]'::json) from public.medallas_virtuales m where m.temporada_id = t.id),
    'movimientos', (select coalesce(json_agg(x order by x.created_at desc), '[]'::json) from (
                      select * from public.movimientos_puntos where temporada_id = t.id and tipo in ('salida_grupal','evidencia','ajuste')
                      order by created_at desc limit 300) x),
    'premios', (select coalesce(json_agg(p order by p.orden, p.id), '[]'::json) from public.premios p where p.temporada_id = t.id),
    'canjes', (select coalesce(json_agg(r order by r.created_at desc), '[]'::json) from public.redenciones r where r.temporada_id = t.id),
    'codigos', (select coalesce(json_agg(c order by c.created_at desc), '[]'::json) from public.codigos_checkin c where c.temporada_id = t.id),
    'anuncios', (select coalesce(json_agg(a order by a.orden, a.id), '[]'::json) from public.anuncios a));
end $$;

-- Bono extra asignado por el organizador (+30 salida grupal, +20 evidencia, o ajuste libre)
create or replace function public.admin_bono(p_pid uuid, p_tipo text, p_etapa text, p_puntos int default null, p_nota text default null)
returns json language plpgsql security definer set search_path = public as $$
declare t public.temporadas := public.temporada_activa(); v_pts int;
begin
  if not public.is_admin() then raise exception 'no_autorizado'; end if;
  if t.id is null or t.cerrada_at is not null then raise exception 'canje_cerrado'; end if;
  v_pts := case p_tipo when 'salida_grupal' then t.pts_salida when 'evidencia' then t.pts_evidencia when 'ajuste' then p_puntos end;
  if v_pts is null or p_tipo not in ('salida_grupal','evidencia','ajuste') then raise exception 'bono_invalido'; end if;
  insert into public.movimientos_puntos (temporada_id, participant_id, puntos, tipo, ref, nota, created_by)
  values (t.id, p_pid, v_pts, p_tipo, case when p_tipo = 'ajuste' then '' else coalesce(p_etapa, '') end, p_nota, auth.uid())
  on conflict (temporada_id, participant_id, tipo, ref) where not anulado and tipo in ('etapa','trilogia','salida_grupal','evidencia','expiracion') do nothing;
  if not found then raise exception 'bono_ya_asignado'; end if;
  return json_build_object('puntos', v_pts);
end $$;

create or replace function public.admin_anular_mov(p_mov bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'no_autorizado'; end if;
  update public.movimientos_puntos set anulado = true where id = p_mov and tipo in ('salida_grupal','evidencia','ajuste');
end $$;

create or replace function public.admin_canje(p_id bigint, p_accion text, p_pago_ref text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'no_autorizado'; end if;
  if p_accion = 'pagado' then
    update public.redenciones set estado = 'confirmado', pagado_at = now(), pago_ref = coalesce(p_pago_ref, pago_ref)
     where id = p_id and estado = 'pendiente_pago';
  elsif p_accion = 'entregado' then
    update public.redenciones set estado = 'entregado', entregado_at = now() where id = p_id and estado = 'confirmado';
  elsif p_accion = 'cancelar' then
    perform public.gam_cancelar_canje(p_id, 'Cancelado por el organizador');
  else raise exception 'accion_invalida'; end if;
end $$;

-- Ajuste de stock relativo (no pisa canjes que ocurran al mismo tiempo)
create or replace function public.admin_stock(p_premio int, p_delta int)
returns int language plpgsql security definer set search_path = public as $$
declare v int;
begin
  if not public.is_admin() then raise exception 'no_autorizado'; end if;
  update public.premios set stock = greatest(0, stock + p_delta),
         stock_inicial = stock_inicial + greatest(0, p_delta)
   where id = p_premio returning stock into v;
  return v;
end $$;

-- Cerrar la temporada a mano (al entregar las medallas): expiran los puntos sin usar
create or replace function public.admin_cerrar_temporada()
returns void language plpgsql security definer set search_path = public as $$
declare t public.temporadas := public.temporada_activa();
begin
  if not public.is_admin() then raise exception 'no_autorizado'; end if;
  if t.id is null then return; end if;
  perform public.gam_expirar(t.id);
end $$;

-- Abrir una nueva edición (la anterior queda archivada; sus puntos ya expiraron)
create or replace function public.admin_nueva_temporada(p_nombre text)
returns void language plpgsql security definer set search_path = public as $$
declare t public.temporadas := public.temporada_activa();
begin
  if not public.is_admin() then raise exception 'no_autorizado'; end if;
  if t.id is not null then
    perform public.gam_expirar(t.id);
    update public.temporadas set activa = false where id = t.id;
  end if;
  insert into public.temporadas (nombre, valor_punto_cop, pts_etapa, pts_trilogia, pts_salida, pts_evidencia, horas_pago, marca, logo_url)
  values (coalesce(nullif(trim(p_nombre), ''), 'Nueva edición'),
          coalesce(t.valor_punto_cop, 100), coalesce(t.pts_etapa, 100), coalesce(t.pts_trilogia, 200),
          coalesce(t.pts_salida, 30), coalesce(t.pts_evidencia, 20), coalesce(t.horas_pago, 48),
          coalesce(t.marca, 'COLOMBIA RUNNING'), t.logo_url);
end $$;

-- ---------- Permisos (RLS) ----------
alter table public.temporadas          enable row level security;
alter table public.billeteras          enable row level security;
alter table public.movimientos_puntos  enable row level security;
alter table public.medallas_virtuales  enable row level security;
alter table public.premios             enable row level security;
alter table public.redenciones         enable row level security;
alter table public.codigos_checkin     enable row level security;
alter table public.anuncios            enable row level security;

drop policy if exists t_admin on public.temporadas;
create policy t_admin on public.temporadas for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists pr_read on public.premios;
drop policy if exists pr_admin on public.premios;
create policy pr_read  on public.premios for select using (activo and temporada_id = public.temporada_activa_id());
create policy pr_admin on public.premios for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists cc_admin on public.codigos_checkin;
create policy cc_admin on public.codigos_checkin for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists an_read on public.anuncios;
drop policy if exists an_admin on public.anuncios;
create policy an_read  on public.anuncios for select using (
  activo and (desde is null or desde <= (now() at time zone 'America/Bogota')::date)
         and (hasta is null or hasta >= (now() at time zone 'America/Bogota')::date));
create policy an_admin on public.anuncios for all using (public.is_admin()) with check (public.is_admin());

-- Medallas: públicas (para mostrar en la clasificación quién ya es finisher)
drop policy if exists mv_read on public.medallas_virtuales;
create policy mv_read on public.medallas_virtuales for select using (true);

-- Billeteras, movimientos y canjes: solo por las funciones de arriba (y el organizador)
drop policy if exists b_admin on public.billeteras;
create policy b_admin on public.billeteras for select using (public.is_admin());
drop policy if exists m_admin on public.movimientos_puntos;
create policy m_admin on public.movimientos_puntos for select using (public.is_admin());
drop policy if exists rd_admin on public.redenciones;
create policy rd_admin on public.redenciones for select using (public.is_admin());

revoke all on public.temporadas, public.billeteras, public.movimientos_puntos, public.medallas_virtuales,
              public.premios, public.redenciones, public.codigos_checkin, public.anuncios from anon, authenticated;
grant select on public.premios, public.anuncios to anon, authenticated;
grant select (temporada_id, participant_id, piezas, completa, completada_at) on public.medallas_virtuales to anon, authenticated;
grant select, insert, update, delete on public.temporadas, public.premios, public.codigos_checkin, public.anuncios to authenticated;
grant select on public.billeteras, public.movimientos_puntos, public.redenciones to authenticated;
grant usage on all sequences in schema public to authenticated;

revoke execute on all functions in schema public from public, anon;
-- funciones que ya existían (se repiten porque el revoke de arriba las toca)
grant execute on function public.register(text,text,text,boolean), public.recover(text,text),
  public.my_runs(uuid,uuid), public.start_stage(uuid,uuid,text), public.finish_stage(uuid,uuid,text,int,jsonb),
  public.cancel_stage(uuid,uuid,text), public.set_photo(uuid,uuid,text,text),
  public.ping(uuid,uuid,text,double precision,double precision,int,int), public.live_km(), public.is_admin()
  to anon, authenticated;
grant execute on function public.admin_list(), public.stage_open(text) to authenticated;
-- nuevas
grant execute on function public.mi_pasaporte(uuid,uuid), public.canjear(uuid,uuid,int,text,int),
  public.usar_codigo(uuid,uuid,text), public.anuncio_evento(int[],boolean), public.temporada_activa_id() to anon, authenticated;
grant execute on function public.admin_gam(), public.admin_bono(uuid,text,text,int,text), public.admin_anular_mov(bigint),
  public.admin_canje(bigint,text,text), public.admin_stock(int,int), public.admin_cerrar_temporada(), public.admin_nueva_temporada(text) to authenticated;

-- ---------- Imágenes públicas (premios, patrocinadores, logo) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('publico', 'publico', true, 3145728, array['image/jpeg','image/png','image/webp','image/svg+xml'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "publico admin subir" on storage.objects;
drop policy if exists "publico admin cambiar" on storage.objects;
drop policy if exists "publico admin borrar" on storage.objects;
create policy "publico admin subir"   on storage.objects for insert to authenticated with check (bucket_id = 'publico' and public.is_admin());
create policy "publico admin cambiar" on storage.objects for update to authenticated using (bucket_id = 'publico' and public.is_admin());
create policy "publico admin borrar"  on storage.objects for delete to authenticated using (bucket_id = 'publico' and public.is_admin());

-- ---------- Puntos por lo que ya se validó antes de esta migración ----------
select public.gam_sync(id) from public.participants;

notify pgrst, 'reload schema';
