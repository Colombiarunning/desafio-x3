-- =========================================================
-- Colombia Running — en un evento con precio, todos pagan
-- Se ejecuta DESPUÉS de 007_pagos_wompi.sql. Se puede ejecutar más de una vez.
-- Cuando un evento pasa a tener precio (o cambia de precio), las inscripciones sin pago
-- aprobado ni marcado a mano quedan como "pago pendiente". pagada_at solo lo ponen
-- un pago aprobado de Wompi o el organizador al marcar pagado.
-- =========================================================

create or replace function public.events_precio_trg() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.precio_cop, 0) > 0 and coalesce(new.precio_cop, 0) is distinct from coalesce(old.precio_cop, 0) then
    update public.inscripciones set pagada = false
     where event_id = new.id and pagada and pagada_at is null;
  elsif coalesce(new.precio_cop, 0) = 0 and coalesce(old.precio_cop, 0) > 0 then
    update public.inscripciones set pagada = true where event_id = new.id and not pagada;  -- vuelve a ser gratis
  end if;
  return null;
end $$;
drop trigger if exists events_precio on public.events;
create trigger events_precio after update of precio_cop on public.events
  for each row execute function public.events_precio_trg();
revoke execute on function public.events_precio_trg() from public, anon, authenticated;

-- Aplicar la regla a lo que ya existe
update public.inscripciones i set pagada = false
  from public.events e
 where e.id = i.event_id and coalesce(e.precio_cop, 0) > 0 and i.pagada and i.pagada_at is null;
update public.inscripciones i set pagada = true
  from public.events e
 where e.id = i.event_id and coalesce(e.precio_cop, 0) = 0 and not i.pagada;
