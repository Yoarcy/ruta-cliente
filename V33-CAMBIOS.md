# Ruta Cliente v33 — recuperación de pendientes de Supabase

## Causa confirmada

La tabla real `public.clientes` conserva la columna `identidad`, pero la v32 enviaba `telefono`. Supabase rechazaba cada escritura antes de modificar la tabla y la app conservaba correctamente la operación en la cola local.

La pausa del proyecto pudo causar la acumulación inicial mientras la nube no estaba disponible. Tras reactivarlo, la diferencia de columnas impedía que los pendientes se enviaran.

## Cambios

- Usa `identidad`, que coincide con la tabla desplegada actualmente.
- Si una instalación futura usa `telefono`, detecta el rechazo de esquema y reintenta con esa columna.
- El botón muestra el progreso del envío y una causa comprensible si falla.
- La instalación sobre v32 mantiene los clientes y la cola local. No se debe desinstalar ni borrar los datos de la app.

## Verificación

- 9 pruebas automatizadas aprobadas, incluida la cola local y ambos nombres de columna.
- APK compilada como `versionCode 33`, `versionName 33.0`.
- Firma APK válida y mismo certificado SHA-256 que v32: `8c64a98ee499b611ee5bbe9496f71485cf46cd3b1919ca5ad5f4df9b9f6bf5fa`.
- `app.js` e `index.html` dentro de la APK coinciden byte por byte con las fuentes.
- SHA-256 de la APK: `f94f34927853d2804a5b0f9cf8bb803fe868e1b334ecf30ab2ac27dc966545a5`.

## Prueba final en el teléfono

Instalar sobre v32 sin desinstalar y pulsar «Enviar pendientes ahora» con Internet y Supabase activo. La prueba real no se ejecuta desde el entorno de compilación para no crear ni modificar clientes sin autorización.
