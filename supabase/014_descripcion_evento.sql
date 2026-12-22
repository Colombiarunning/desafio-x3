-- =========================================================
-- Colombia Running — descripción breve por evento
-- Se ejecuta DESPUÉS de 013_portada_evento.sql. Se puede ejecutar más de una vez.
--
--  * El organizador la escribe en Organizar; se lee en la página del evento.
--  * Vacía, la página del evento se ve como antes.
-- =========================================================

alter table public.events add column if not exists descripcion text not null default ''
  constraint events_descripcion_check check (char_length(descripcion) <= 1000);

notify pgrst, 'reload schema';
