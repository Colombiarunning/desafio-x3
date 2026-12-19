-- =========================================================
-- Colombia Running — varios eventos en la misma página
-- Se ejecuta DESPUÉS de schema.sql y 003_gamificacion.sql. Se puede ejecutar más de una vez.
--
--  * Cada evento (Desafío X3, Navirunner 5K…) tiene sus etapas, su color y su medalla.
--  * Un corredor se inscribe una sola vez (nombre, correo, cédula) y se une a los eventos que quiera.
--  * Los ids de etapa son únicos entre todos los eventos, así runs no cambia.
--  * El pasaporte de puntos (003) sigue atado a los eventos marcados con "pasaporte" (Desafío X3).
--  * La tabla config queda como estaba, pero la página ya no la usa.
-- =========================================================

create table if not exists public.events (
  id         text primary key check (id ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  name       text not null check (char_length(name) between 2 and 80),
  tagline    text not null default '',
  modalidad  text not null default 'presencial' check (modalidad in ('presencial','virtual')),
  color      text not null default '#d7301f' check (color ~ '^#[0-9a-fA-F]{6}$'),
  medal_url  text check (medal_url is null or medal_url ~ '^(https://|/)'),
  stages     jsonb not null default '[]'::jsonb check (jsonb_typeof(stages) = 'array'),
  visible    boolean not null default true,
  pasaporte  boolean not null default false,
  orden      int not null default 0,
  created_at timestamptz not null default now()
);

-- Una etapa no puede repetir id dentro del evento ni con otro evento
create or replace function public.events_check_stages() returns trigger
language plpgsql set search_path = public as $$
declare v_dup text;
begin
  if exists (select 1 from jsonb_array_elements(new.stages) s where coalesce(s->>'id','') !~ '^[A-Za-z0-9_-]{1,60}$') then
    raise exception 'etapa_sin_id';
  end if;
  select s->>'id' into v_dup from jsonb_array_elements(new.stages) s group by 1 having count(*) > 1 limit 1;
  if v_dup is null then
    select s->>'id' into v_dup
    from public.events e, jsonb_array_elements(e.stages) s
    where e.id <> new.id and s->>'id' in (select x->>'id' from jsonb_array_elements(new.stages) x)
    limit 1;
  end if;
  if v_dup is not null then raise exception 'etapa_repetida: %', v_dup; end if;
  return new;
end $$;
drop trigger if exists events_stages on public.events;
create trigger events_stages before insert or update of stages, id on public.events
  for each row execute function public.events_check_stages();

-- El Desafío X3 actual pasa a ser el primer evento (con sus etapas y tiempos tal cual)
insert into public.events (id, name, tagline, modalidad, color, stages, pasaporte, orden)
select 'x3', coalesce(c.name, 'Desafío X3'), 'Tres etapas presenciales, a tu ritmo.', 'presencial', '#d7301f', c.stages, true, 2
from public.config c where c.id = 1
on conflict (id) do nothing;

insert into public.events (id, name, tagline, modalidad, color, medal_url, stages, orden)
values ('navirunner', 'Navirunner 5K', 'Carrera navideña virtual: corre 5 km donde quieras.', 'virtual', '#1f7a3a',
        '/medallas/navirunner-2026.webp',
        '[{"id":"navi26-5k","name":"Navirunner 5K","desc":"Corre en la calle, el parque o la caminadora. Si no tienes GPS, sube una foto del reloj o la caminadora al terminar.","km":5,"open":true,"date":""}]'::jsonb,
        1)
on conflict (id) do nothing;

-- Quién se unió a cada evento
create table if not exists public.inscripciones (
  participant_id uuid not null references public.participants on delete cascade,
  event_id       text not null references public.events on delete cascade on update cascade,
  created_at     timestamptz not null default now(),
  primary key (participant_id, event_id)
);

-- Los inscritos de antes eran del Desafío X3
insert into public.inscripciones (participant_id, event_id, created_at)
select p.id, 'x3', p.created_at from public.participants p
where exists (select 1 from public.events where id = 'x3')
on conflict do nothing;

-- ---------- Funciones ----------

-- ¿A qué evento pertenece una etapa?
create or replace function public.stage_event(p_stage text) returns text
language sql stable security definer set search_path = public as $$
  select e.id from public.events e, jsonb_array_elements(e.stages) s where s->>'id' = p_stage limit 1;
$$;

-- Etapa habilitada: el evento está visible y la etapa está abierta o ya llegó su fecha (hora de Colombia)
create or replace function public.stage_open(p_stage text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.events e, jsonb_array_elements(e.stages) s
    where e.visible and s->>'id' = p_stage
      and ( coalesce((s->>'open')::boolean, false)
            or (coalesce(s->>'date','') <> '' and (s->>'date')::date <= (now() at time zone 'America/Bogota')::date) )
  );
$$;

-- Unirse a un evento (ya inscrito con cédula y correo)
create or replace function public.join_event(p_id uuid, p_secret uuid, p_event text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.check_secret(p_id, p_secret);
  if not exists (select 1 from public.events where id = p_event and visible) then raise exception 'evento_no_existe'; end if;
  insert into public.inscripciones (participant_id, event_id) values (p_id, p_event) on conflict do nothing;
end $$;

-- Iniciar etapa: igual que antes, y une al corredor al evento si no lo estaba
create or replace function public.start_stage(p_id uuid, p_secret uuid, p_stage text)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare v_start timestamptz; v_ev text;
begin
  perform public.check_secret(p_id, p_secret);
  if not public.stage_open(p_stage) then raise exception 'etapa_bloqueada'; end if;
  if exists (select 1 from public.runs where participant_id = p_id and stage = p_stage and ended_at is not null) then
    raise exception 'etapa_ya_cumplida'; end if;
  if exists (select 1 from public.runs where participant_id = p_id and stage <> p_stage and ended_at is null) then
    raise exception 'otra_etapa_en_curso'; end if;
  v_ev := public.stage_event(p_stage);
  insert into public.inscripciones (participant_id, event_id) values (p_id, v_ev) on conflict do nothing;
  insert into public.runs (participant_id, stage) values (p_id, p_stage)
    on conflict (participant_id, stage) do nothing;
  select started_at into v_start from public.runs where participant_id = p_id and stage = p_stage;
  return v_start;
end $$;

-- Pasaporte: la medalla por piezas y el bono se calculan con las etapas de los eventos con pasaporte
create or replace function public.gam_sync(p_pid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  t public.temporadas := public.temporada_activa();
  v_stages text[]; v_ok text[]; v_ms bigint; v_m int; v_full boolean;
begin
  if t.id is null or t.cerrada_at is not null then return; end if;
  if not exists (select 1 from public.participants where id = p_pid) then return; end if;

  select coalesce(array_agg(s->>'id' order by e.orden, e.id, o), '{}') into v_stages
  from public.events e, jsonb_array_elements(e.stages) with ordinality as x(s, o) where e.pasaporte;

  select coalesce(array_agg(r.stage order by array_position(v_stages, r.stage)), '{}'),
         coalesce(sum(extract(epoch from (r.ended_at - r.started_at)) * 1000), 0)::bigint,
         coalesce(sum(r.dist_m), 0)::int
    into v_ok, v_ms, v_m
  from public.runs r
  where r.participant_id = p_pid and r.ok and r.ended_at is not null and r.stage = any (v_stages);

  v_full := cardinality(v_stages) > 0 and cardinality(v_ok) = cardinality(v_stages);

  insert into public.movimientos_puntos (temporada_id, participant_id, puntos, tipo, ref, nota)
  select t.id, p_pid, t.pts_etapa, 'etapa', s, 'Etapa validada'
  from unnest(v_ok) s
  on conflict (temporada_id, participant_id, tipo, ref) where not anulado and tipo in ('etapa','trilogia','salida_grupal','evidencia','expiracion') do nothing;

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

-- ---------- Permisos ----------
alter table public.events        enable row level security;
alter table public.inscripciones enable row level security;

drop policy if exists ev_read  on public.events;
drop policy if exists ev_admin on public.events;
create policy ev_read  on public.events for select using (visible or public.is_admin());
create policy ev_admin on public.events for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists in_read  on public.inscripciones;
drop policy if exists in_admin on public.inscripciones;
create policy in_read  on public.inscripciones for select using (true);
create policy in_admin on public.inscripciones for delete using (public.is_admin());

revoke all on public.events, public.inscripciones from anon, authenticated;
grant select on public.events, public.inscripciones to anon, authenticated;
grant insert, update, delete on public.events to authenticated;
grant delete on public.inscripciones to authenticated;

revoke execute on function public.events_check_stages(), public.stage_event(text), public.join_event(uuid,uuid,text) from public, anon;
grant execute on function public.join_event(uuid,uuid,text), public.start_stage(uuid,uuid,text) to anon, authenticated;
grant execute on function public.stage_open(text) to authenticated;

select public.gam_sync(id) from public.participants;

notify pgrst, 'reload schema';
