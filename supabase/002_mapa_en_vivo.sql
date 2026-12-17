-- =========================================================
-- Desafío X3 — mapa en vivo
-- Guarda la última posición de quien tiene una etapa en curso.
-- Solo el organizador ve la ubicación; el público ve solo los km.
-- Se puede ejecutar más de una vez.
-- =========================================================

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

notify pgrst, 'reload schema';
