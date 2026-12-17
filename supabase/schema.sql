-- =========================================================
-- Desafío X3 — base de datos para Supabase
-- Pégalo completo en Supabase > SQL Editor > New query > Run.
-- Se puede ejecutar más de una vez sin romper nada.
-- =========================================================

create extension if not exists pgcrypto;

-- ---------- Tablas ----------

-- Configuración del desafío (una sola fila)
create table if not exists public.config (
  id     int primary key default 1 check (id = 1),
  name   text  not null default 'Desafío X3',
  stages jsonb not null default '[]'::jsonb
);

insert into public.config (id, name, stages) values (1, 'Desafío X3',
 '[{"id":"s1","name":"Calera","desc":"","km":5,"open":true,"date":""},
   {"id":"s2","name":"Guadalupe","desc":"","km":5,"open":false,"date":""},
   {"id":"s3","name":"El Vino","desc":"","km":5,"open":false,"date":""}]'::jsonb)
on conflict (id) do nothing;

-- Participantes: solo el nombre es público
create table if not exists public.participants (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 2 and 80),
  created_at timestamptz not null default now()
);

-- Datos privados: solo los ve el organizador
create table if not exists public.private_data (
  participant_id uuid primary key references public.participants on delete cascade,
  email      text not null check (char_length(email) between 5 and 120),
  ced        text not null unique check (char_length(ced) between 4 and 20),
  consent_at timestamptz not null,
  secret     uuid not null default gen_random_uuid()
);

-- Tiempos por etapa. Las horas las pone el servidor, no el celular.
create table if not exists public.runs (
  participant_id uuid not null references public.participants on delete cascade,
  stage      text not null,
  started_at timestamptz not null default now(),
  ended_at   timestamptz,
  dist_m     int,
  track      jsonb,
  photo      text,
  ok         boolean not null default false,
  primary key (participant_id, stage)
);

-- Organizadores (usuarios de Supabase Auth con permiso de administrar)
create table if not exists public.admins (
  user_id uuid primary key references auth.users on delete cascade
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- ---------- Permisos (RLS) ----------

alter table public.config       enable row level security;
alter table public.participants enable row level security;
alter table public.private_data enable row level security;
alter table public.runs         enable row level security;
alter table public.admins       enable row level security;

drop policy if exists cfg_read  on public.config;
drop policy if exists cfg_admin on public.config;
create policy cfg_read  on public.config for select using (true);
create policy cfg_admin on public.config for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists p_read  on public.participants;
drop policy if exists p_admin on public.participants;
create policy p_read  on public.participants for select using (true);
create policy p_admin on public.participants for delete using (public.is_admin());

drop policy if exists pd_admin on public.private_data;
create policy pd_admin on public.private_data for select using (public.is_admin());

drop policy if exists r_read  on public.runs;
drop policy if exists r_admin on public.runs;
drop policy if exists r_admin_del on public.runs;
create policy r_read  on public.runs for select using (true);
create policy r_admin on public.runs for update using (public.is_admin()) with check (public.is_admin());
create policy r_admin_del on public.runs for delete using (public.is_admin());

drop policy if exists a_self on public.admins;
create policy a_self on public.admins for select using (user_id = auth.uid());

-- Permisos de acceso por la API (los proyectos nuevos de Supabase no los dan por defecto)
grant usage on schema public to anon, authenticated;
grant select on public.config, public.participants to anon, authenticated;
grant update on public.config to authenticated;
grant delete on public.participants to authenticated;
grant select on public.admins, public.private_data to authenticated;
grant select, update, delete on public.runs to authenticated;

-- El público ve tiempos y distancia, pero no la ruta GPS ni la foto
revoke all on public.runs from anon;
grant select (participant_id, stage, started_at, ended_at, dist_m, ok) on public.runs to anon;
revoke all on public.private_data from anon;
revoke insert, update, delete on public.participants, public.config from anon;

-- ---------- Funciones que usa la app ----------

-- ¿La etapa está habilitada? (marcada como abierta, o ya llegó su fecha en hora de Colombia)
create or replace function public.stage_open(p_stage text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.config c, jsonb_array_elements(c.stages) s
    where c.id = 1 and s->>'id' = p_stage
      and ( coalesce((s->>'open')::boolean, false)
            or (coalesce(s->>'date','') <> '' and (s->>'date')::date <= (now() at time zone 'America/Bogota')::date) )
  );
$$;

create or replace function public.check_secret(p_id uuid, p_secret uuid) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from public.private_data where participant_id = p_id and secret = p_secret) then
    raise exception 'no_autorizado';
  end if;
end $$;

-- Inscripción
create or replace function public.register(p_name text, p_email text, p_ced text, p_consent boolean)
returns json language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_secret uuid; v_ced text := regexp_replace(coalesce(p_ced,''), '[^0-9A-Za-z]', '', 'g');
begin
  if not coalesce(p_consent,false) then raise exception 'falta_autorizacion'; end if;
  if char_length(trim(coalesce(p_name,''))) < 2 then raise exception 'nombre_invalido'; end if;
  if coalesce(p_email,'') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'correo_invalido'; end if;
  if exists (select 1 from public.private_data where ced = v_ced) then raise exception 'cedula_ya_inscrita'; end if;
  insert into public.participants (name) values (trim(p_name)) returning id into v_id;
  insert into public.private_data (participant_id, email, ced, consent_at)
    values (v_id, lower(trim(p_email)), v_ced, now()) returning secret into v_secret;
  return json_build_object('id', v_id, 'secret', v_secret, 'name', trim(p_name));
end $$;

-- Recuperar la inscripción en otro celular (cédula + correo)
create or replace function public.recover(p_ced text, p_email text)
returns json language plpgsql security definer set search_path = public as $$
declare r record;
begin
  select d.participant_id, d.secret, p.name into r
  from public.private_data d join public.participants p on p.id = d.participant_id
  where d.ced = regexp_replace(coalesce(p_ced,''), '[^0-9A-Za-z]', '', 'g') and d.email = lower(trim(p_email));
  if not found then raise exception 'no_encontrado'; end if;
  return json_build_object('id', r.participant_id, 'secret', r.secret, 'name', r.name);
end $$;

-- Mis etapas (incluye mi ruta y mi foto)
create or replace function public.my_runs(p_id uuid, p_secret uuid)
returns setof public.runs language plpgsql stable security definer set search_path = public as $$
begin
  perform public.check_secret(p_id, p_secret);
  return query select * from public.runs where participant_id = p_id;
end $$;

create or replace function public.start_stage(p_id uuid, p_secret uuid, p_stage text)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare v_start timestamptz;
begin
  perform public.check_secret(p_id, p_secret);
  if not public.stage_open(p_stage) then raise exception 'etapa_bloqueada'; end if;
  if exists (select 1 from public.runs where participant_id = p_id and stage = p_stage and ended_at is not null) then
    raise exception 'etapa_ya_cumplida'; end if;
  if exists (select 1 from public.runs where participant_id = p_id and stage <> p_stage and ended_at is null) then
    raise exception 'otra_etapa_en_curso'; end if;
  insert into public.runs (participant_id, stage) values (p_id, p_stage)
    on conflict (participant_id, stage) do nothing;
  select started_at into v_start from public.runs where participant_id = p_id and stage = p_stage;
  return v_start;
end $$;

create or replace function public.finish_stage(p_id uuid, p_secret uuid, p_stage text, p_dist int, p_track jsonb)
returns json language plpgsql security definer set search_path = public as $$
declare r public.runs;
begin
  perform public.check_secret(p_id, p_secret);
  update public.runs set ended_at = now(),
         dist_m = greatest(0, least(coalesce(p_dist,0), 500000)),
         track  = case when jsonb_typeof(p_track) = 'array' and jsonb_array_length(p_track) <= 2000 then p_track else null end
   where participant_id = p_id and stage = p_stage and ended_at is null
   returning * into r;
  if not found then raise exception 'etapa_no_iniciada'; end if;
  return json_build_object('started_at', r.started_at, 'ended_at', r.ended_at);
end $$;

create or replace function public.cancel_stage(p_id uuid, p_secret uuid, p_stage text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.check_secret(p_id, p_secret);
  delete from public.runs where participant_id = p_id and stage = p_stage and ended_at is null;
end $$;

create or replace function public.set_photo(p_id uuid, p_secret uuid, p_stage text, p_path text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.check_secret(p_id, p_secret);
  if p_path !~ ('^' || p_id::text || '/') then raise exception 'ruta_invalida'; end if;
  update public.runs set photo = p_path, ok = false
   where participant_id = p_id and stage = p_stage and ended_at is not null;
end $$;

-- Panel del organizador: todo junto (solo administradores)
create or replace function public.admin_list()
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'no_autorizado'; end if;
  return json_build_object(
    'participants', (select coalesce(json_agg(json_build_object('id',p.id,'name',p.name,'created_at',p.created_at,'email',d.email,'ced',d.ced) order by p.created_at), '[]'::json)
                     from public.participants p left join public.private_data d on d.participant_id = p.id),
    'runs', (select coalesce(json_agg(r), '[]'::json) from public.runs r));
end $$;

revoke execute on all functions in schema public from public, anon;
grant execute on function public.register(text,text,text,boolean), public.recover(text,text),
  public.my_runs(uuid,uuid), public.start_stage(uuid,uuid,text), public.finish_stage(uuid,uuid,text,int,jsonb),
  public.cancel_stage(uuid,uuid,text), public.set_photo(uuid,uuid,text,text)
  to anon, authenticated;
grant execute on function public.is_admin(), public.admin_list(), public.stage_open(text) to authenticated;
grant execute on function public.is_admin() to anon;

-- ---------- Fotos ----------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 6291456, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "fotos subir" on storage.objects;
drop policy if exists "fotos ver admin" on storage.objects;
create policy "fotos subir" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'fotos');
create policy "fotos ver admin" on storage.objects for select to authenticated
  using (bucket_id = 'fotos' and public.is_admin());


-- ---------- Mapa en vivo (igual que 002_mapa_en_vivo.sql) ----------
create table if not exists public.live_positions (
  participant_id uuid primary key references public.participants on delete cascade,
  stage      text not null,
  lat        double precision not null check (lat between -90 and 90),
  lng        double precision not null check (lng between -180 and 180),
  acc        int,
  dist_m     int not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.live_positions enable row level security;
drop policy if exists lp_admin on public.live_positions;
create policy lp_admin on public.live_positions for select using (public.is_admin());
revoke all on public.live_positions from anon;
grant select on public.live_positions to authenticated;

-- El celular envía su posición mientras la etapa está en curso
create or replace function public.ping(p_id uuid, p_secret uuid, p_stage text, p_lat double precision, p_lng double precision, p_acc int, p_dist int)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.check_secret(p_id, p_secret);
  if not exists (select 1 from public.runs where participant_id = p_id and stage = p_stage and ended_at is null) then
    delete from public.live_positions where participant_id = p_id;
    return;
  end if;
  insert into public.live_positions (participant_id, stage, lat, lng, acc, dist_m, updated_at)
  values (p_id, p_stage, p_lat, p_lng, p_acc, greatest(0, least(coalesce(p_dist,0), 500000)), now())
  on conflict (participant_id) do update
    set stage = excluded.stage, lat = excluded.lat, lng = excluded.lng, acc = excluded.acc,
        dist_m = excluded.dist_m, updated_at = excluded.updated_at;
end $$;

-- Km en vivo para la clasificación pública (sin ubicación)
create or replace function public.live_km()
returns table (participant_id uuid, stage text, dist_m int, updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select l.participant_id, l.stage, l.dist_m, l.updated_at
  from public.live_positions l
  join public.runs r on r.participant_id = l.participant_id and r.stage = l.stage and r.ended_at is null;
$$;

-- Al terminar o cancelar, se borra la posición en vivo
create or replace function public.finish_stage(p_id uuid, p_secret uuid, p_stage text, p_dist int, p_track jsonb)
returns json language plpgsql security definer set search_path = public as $$
declare r public.runs;
begin
  perform public.check_secret(p_id, p_secret);
  update public.runs set ended_at = now(),
         dist_m = greatest(0, least(coalesce(p_dist,0), 500000)),
         track  = case when jsonb_typeof(p_track) = 'array' and jsonb_array_length(p_track) <= 2000 then p_track else null end
   where participant_id = p_id and stage = p_stage and ended_at is null
   returning * into r;
  if not found then raise exception 'etapa_no_iniciada'; end if;
  delete from public.live_positions where participant_id = p_id;
  return json_build_object('started_at', r.started_at, 'ended_at', r.ended_at);
end $$;

create or replace function public.cancel_stage(p_id uuid, p_secret uuid, p_stage text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.check_secret(p_id, p_secret);
  delete from public.runs where participant_id = p_id and stage = p_stage and ended_at is null;
  delete from public.live_positions where participant_id = p_id;
end $$;

revoke execute on function public.ping(uuid,uuid,text,double precision,double precision,int,int), public.live_km() from public;
grant execute on function public.ping(uuid,uuid,text,double precision,double precision,int,int), public.live_km() to anon, authenticated;
