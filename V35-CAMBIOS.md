# Ruta Cliente v35

## Pantalla principal

- `Jamazon Call` aparece primero.
- `Buscar cliente` aparece segundo.
- Nuevo apartado `Reporte` para escanear QR y compartir el informe por WhatsApp.

## Clientes y Supabase

- Supabase pasa a ser la única base completa de clientes.
- El teléfono conserva únicamente altas pendientes de subir.
- Las altas funcionan sin conexión y se reintentan con un UUID estable.
- Modificar y borrar requieren sesión autenticada del propietario y conexión.
- La migración `supabase_seguridad_propietario_v35.sql` configura las políticas RLS.

## Jamazon Call

- Biblioteca persistente de varios Excel simultáneos.
- Importar otra vez el mismo nombre reemplaza solo esa tabla.
- Cada tabla se puede quitar manualmente sin afectar las demás.
- Los últimos municipios elegidos se restauran al reabrir.
- GPS y ficha del cliente se guardan antes del intento de subida.
- El botón GPS usa un nuevo icono de pin parcialmente introducido en una carpeta.

## Reporte

- Escáner QR nativo oficial de Capacitor.
- Entrada manual de respaldo.
- Lee el JSON del QR y utiliza únicamente su campo `code`.
- Cruza el código completo y de forma exacta con la columna `Factura` de todos los Excel cargados.
- Construye la tabla en orden de escaneo con `#`, `Factura`, `Ciudad`, `Nombre del destinatario`, `Dirección`, `Teléfono` y `Peso`.
- No duplica órdenes ya escaneadas y avisa si la factura no existe o tiene datos contradictorios.
- Los errores y duplicados no incrementan el consecutivo.
- Emite avisos sonoros diferenciados para éxito, duplicado y error.
- Lista persistente, eliminación individual y vaciado completo.
- Copiar reporte, compartirlo mediante WhatsApp/menú nativo o exportarlo a XLSX.

## Android

- `versionCode 35`, `versionName 35.0`.
- Android mínimo 8.0 (API 26), requerido por el lector QR.
- Permiso de cámara incluido.
- APK: `dist-apk/ruta-cliente-release-v35-secure-qr.apk`.
