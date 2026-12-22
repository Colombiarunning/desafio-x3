-- =========================================================
-- Colombia Running — imagen de portada por evento
-- Se ejecuta DESPUÉS de 012_activo_inactivo.sql. Se puede ejecutar más de una vez.
--
--  * La imagen se sube desde Organizar al bucket "publico" (carpeta portadas/).
--  * Sin portada, el evento se ve como antes: su color y su medalla.
-- =========================================================

alter table public.events add column if not exists cover_url text
  constraint events_cover_url_check check (cover_url is null or cover_url ~ '^(https://|/)');

notify pgrst, 'reload schema';
