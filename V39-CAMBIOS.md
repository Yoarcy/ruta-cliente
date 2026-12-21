# Ruta Cliente v39

## Tablas de trabajo sin ruido visual

- Jamazon Call ahora tiene un acceso separado a `Tablas de trabajo`.
- La carga, la lista de archivos y las tablas ya importadas están en esa pantalla independiente.
- La primera vez se elige `Android/media/com.whatsapp/WhatsApp/Media/WhatsApp Documents`; Android conserva el permiso para las próximas aperturas.
- Los Excel de esa carpeta aparecen ordenados por fecha, con los más recientes primero.
- Permite marcar varios archivos o `Seleccionar todos` y cargarlos de una sola vez.
- El selector manual múltiple sigue disponible dentro de `Buscar archivos en otra ubicación`.

## Recepción desde otras aplicaciones

- Ruta Cliente conserva `ACTION_SEND` y `ACTION_SEND_MULTIPLE` para importar archivos compartidos, también sin conexión.
- Se eliminó completamente `ACTION_VIEW`, por lo que Ruta Cliente ya no puede quedar como aplicación predeterminada para abrir Excel.
- Las demás funciones de la app permanecen intactas.
