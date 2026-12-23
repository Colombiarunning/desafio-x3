# Colombia Running

Página web de eventos deportivos de Colombia Running, presenciales y virtuales. Cada evento tiene sus etapas, su color y su medalla: hoy están el **Desafío X3** (Calera, Guadalupe y El Vino) y **Navirunner 5K** (virtual).

- La portada lista los eventos visibles. Cada evento tiene su enlace: `/#navirunner`, `/#x3`, y su clasificación en `/#navirunner/clasificacion`.
- El corredor crea una sola cuenta (nombre, correo, cédula, celular y contraseña; su usuario es la cédula) e inicia sesión desde cualquier dispositivo y se une a cada evento con un toque.
- En `/#organizar` se elige el evento, se crean eventos nuevos (quedan inactivos hasta tocar "Activo"), se activan, desactivan o eliminan, se escribe su descripción, se suben la imagen de portada y la de la medalla, y se configuran las etapas.
- El pasaporte de puntos funciona con los eventos marcados con `pasaporte` (el Desafío X3).

- Los participantes se inscriben con nombre, correo y cédula, y autorizan el tratamiento de sus datos.
- Cada etapa está **bloqueada** hasta que el organizador la habilita o llega su fecha de apertura.
- **Iniciar etapa** pone en marcha el cronómetro. Las horas de inicio y fin las registra el servidor, así que nadie puede alterar su tiempo desde el celular.
- El GPS muestra en vivo los km recorridos y los que faltan.
- **Detener y guardar** muestra "¡FELICITACIONES! CUMPLISTE LA ETAPA", con la opción de agregar una foto.
- Hay clasificación general y por etapa. Públicamente solo se ven el nombre, el tiempo y los km en vivo de quien está corriendo.
- **Mapa en vivo** en el panel del organizador: posición y km de todos los que tienen una etapa en curso. Se actualiza cada 10 segundos. Solo el organizador ve las ubicaciones.
- **Pasaporte X3** (`/#pasaporte`): puntos por temporada, medalla virtual por piezas, catálogo de premios con stock, canje 100% puntos o puntos + dinero, códigos de check-in e historias para Instagram/WhatsApp con la foto del corredor.
- **Publicidad**: banners de patrocinadores en Mi desafío, Clasificación y Pasaporte, y logo de patrocinador en las historias, con conteo de vistas y clics.
- El panel del organizador está en `/#organizar`. Ahí se configuran las etapas, se ven correo, cédula, fotos y rutas, se validan etapas y se descarga un CSV.

## Marca

Colores: noche `#0B1433`, azul `#16309A` / `#0F2377`, amarillo sol `#FFC800` (botones principales, con texto noche), rojo meta `#E3122D`, oro `#F7DC92` / `#DDA63A`. Letra: Archivo, ancha y gruesa en los títulos, con el corte horizontal del logo. Todo sale de las variables al inicio de `index.html`; el color de cada evento se elige en `/#organizar`.

## Archivos

| Archivo | Qué es |
|---|---|
| `index.html` | La página |
| `app.js` | La lógica de la app |
| `config.js` | La URL y la clave pública de Supabase, y el ID de Google Analytics (`medicionId`) |
| `medir.js` | Aviso de cookies y estadísticas de visitas. Solo mide a quien acepta, y nunca envía datos personales ni la dirección real de la página |
| `supabase/schema.sql` | Tablas, permisos, funciones y almacenamiento de fotos (todo junto) |
| `supabase/002_mapa_en_vivo.sql` | Solo el cambio del mapa en vivo, para proyectos ya creados |
| `supabase/004_multievento.sql` | Varios eventos, inscripción por evento y medalla por evento. Ejecútalo después de `003` |
| `supabase/005_celular.sql` | Celular obligatorio en la inscripción. Ejecútalo después de `004` |
| `supabase/006_contrasena.sql` | Cuenta con usuario (cédula) y contraseña cifrada, bloqueo tras 5 intentos y restablecer desde el panel. Ejecútalo después de `005` |
| `supabase/007_pagos_wompi.sql` | Precio por evento, pagos y confirmación de Wompi. Ejecútalo después de `006` |
| `supabase/008_precio_obligatorio.sql` | Al poner precio a un evento, todos los inscritos sin pago quedan con pago pendiente |
| `supabase/009_descuentos_envios.sql` | Códigos de descuento (porcentaje o pesos, límite de usos y vencimiento) y dirección de envío del premio al terminar un evento |
| `supabase/functions/wompi/` | Función de Supabase que firma los pagos y recibe los eventos de Wompi |
| `marca/` | Logo del cóndor, íconos, octágono y la imagen que sale al compartir el enlace. `logo-correo.png` es el del correo de confirmación |
| `medallas/` | Imágenes de medallas que vienen con la página |
| `supabase/011_eliminar_evento.sql` | Eliminar un evento desde el panel, con copia de respaldo en `eventos_eliminados`. Ejecútalo después de `010` |
| `supabase/012_activo_inactivo.sql` | Evento inactivo: sin inscripciones nuevas, pero los inscritos pueden entrar y terminar. Ejecútalo después de `011` |
| `supabase/013_portada_evento.sql` | Imagen de portada por evento. Ejecútalo después de `012` |
| `supabase/014_descripcion_evento.sql` | Descripción breve por evento. Ejecútalo después de `013` |
| `supabase/003_gamificacion.sql` | Puntos, medalla virtual, premios, canjes, check-in y publicidad. Ejecútalo después de `schema.sql` |
| `gam.js`, `gam.css` | Pantallas del pasaporte, la medalla, el catálogo, las historias y el panel de premios |

## Puntos y medalla virtual

- Los puntos se suman solos cuando el organizador **valida** una etapa: +100 y una pieza de la medalla. Con todas las etapas validadas: +200 de bono y la medalla dorada Finisher.
- Bonos extra desde el panel o con un código de check-in: salida grupal +30, evidencia/checkpoint +20. Cada bono se gana una sola vez por etapa.
- Los puntos son de la temporada activa. Al pasar la fecha "Redimir hasta", o al tocar "Cerrar temporada", el saldo sin usar expira.
- Cada premio tiene stock; el descuento es atómico en la base de datos y el botón se bloquea en 0.
- Copago: el corredor usa puntos como descuento (1 punto = $100 por defecto) y queda "pendiente de pago". El organizador lo marca como pagado. Si no paga en 48 h, se cancela solo y devuelve stock y puntos. Aún no hay pasarela de pago conectada.

## Puesta en marcha

### 1. Supabase: base de datos
1. Entra a tu proyecto en supabase.com y abre **SQL Editor**, luego **New query**.
2. Pega todo el contenido de `supabase/schema.sql` y pulsa **Run**. Debe decir "Success".

### 2. Supabase: tu usuario de organizador
1. Ve a **Authentication**, luego **Users**, luego **Add user** y **Create new user**. Pon tu correo y una contraseña, y marca **Auto Confirm User**.
2. Vuelve a **SQL Editor** y ejecuta esto, cambiando el correo por el tuyo:
   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'TU_CORREO@ejemplo.com';
   ```
3. Ve a **Authentication**, luego **Sign In / Providers**, y apaga **Allow new users to sign up**. Así nadie más puede crear cuentas de organizador.

### 3. Conectar la página con Supabase
1. En Supabase abre **Project Settings** y luego **API Keys** (o **Data API**). Copia:
   - la **Project URL** (algo como `https://abcd.supabase.co`)
   - la clave **anon / public** (o **publishable**)
2. Pon esos dos valores en `config.js`.
   La clave pública está hecha para ir en la página. **Nunca** uses la `service_role` o `secret`.

### 4. Vercel: publicar
1. En vercel.com pulsa **Add New**, luego **Project**, e importa el repositorio `desafio-x3`.
2. En **Framework Preset** elige **Other**. No hace falta configurar nada más. Pulsa **Deploy**.
3. Vercel te da el enlace, por ejemplo `desafio-x3.vercel.app`. Ese es el enlace para los participantes.
4. Tu panel queda en `desafio-x3.vercel.app/#organizar`.

Cada cambio que se suba a GitHub se publica solo en Vercel.

## Notas
- El GPS del navegador necesita que la pantalla siga encendida y la página abierta. La app pide al celular que no apague la pantalla mientras corre una etapa. Si el participante bloquea el teléfono, la ruta puede quedar cortada, pero el tiempo sí queda bien.
- Si alguien cambia de celular, entra con **Ya me inscribí**, usando su cédula y su correo.
- Para borrar un participante, hazlo en Supabase: **Table Editor**, tabla `participants`, borrar la fila. Sus tiempos y datos se borran con él.

## Pagos con Wompi

1. En el panel de Organizar pon el **Precio** del evento (vacío = gratis). En un evento con precio, el corredor paga dentro de la página con el widget de Wompi y queda inscrito cuando Wompi aprueba el pago. Sin pago aprobado no puede iniciar etapas. Si pones precio a un evento que ya tiene inscritos, todos quedan con pago pendiente hasta que paguen (o los marques a mano). Desde el panel también puedes marcar un pago a mano (efectivo o transferencia).
2. En Supabase, publica la función `supabase/functions/wompi` con **Verify JWT apagado** (Wompi la llama sin sesión).
3. En Supabase > Edge Functions > Secrets crea:
   - `WOMPI_PUBLIC_KEY`: la llave pública (`pub_test_...` para pruebas, `pub_prod_...` para cobros reales).
   - `WOMPI_INTEGRITY_SECRET`: el secreto de **Integridad** (panel de Wompi > Desarrolladores).
   - `WOMPI_EVENTS_SECRET`: el secreto de **Eventos** (mismo lugar).
   - `WOMPI_PRIVATE_KEY` (opcional): la llave privada, para confirmar el pago apenas el corredor cierra el widget.
   Las llaves secretas nunca van en la página ni en la base de datos.
4. En el panel de Wompi > Desarrolladores, en **URL de eventos**, pon `https://<tu-proyecto>.supabase.co/functions/v1/wompi` (una para pruebas y otra para producción).
5. Para cobrar de verdad, cambia los cuatro secretos por los de producción. La página detecta sola si está en modo de pruebas.

## Inscripción rápida y correo de confirmación (010_inscripcion_rapida.sql)

- En eventos con `registro_simple` (Navirunner) el formulario pide nombre, correo, celular, cédula, ciudad y dirección, y lleva directo al pago. La cédula queda como usuario; la contraseña se crea después de pagar o desde el enlace del correo. La dirección queda guardada como dirección de envío, así que no se pide al terminar.
- Quien ya se inscribió vuelve a entrar escribiendo la misma cédula y el mismo correo, o con el enlace "Entrar a mi reto" del correo.
- La página del evento muestra la lista pública de inscritos (solo nombres).
- Correo de confirmación: lo envía la función `wompi` con [Resend](https://resend.com) cuando el pago queda aprobado (o con un código del 100 %), una sola vez por inscripción. Secretos en Supabase → Edge Functions → Secrets: `RESEND_API_KEY`, `CORREO_REMITENTE` (ej. `Colombia Running <inscripciones@colombiarunning.com>`, dominio verificado en Resend) y opcional `SITE_URL` (por defecto https://colombiarunning.com). Sin `RESEND_API_KEY` no se envía correo y todo lo demás funciona igual.
- Orden: correr 010 en Supabase, desplegar la función `wompi`, luego publicar la página.
