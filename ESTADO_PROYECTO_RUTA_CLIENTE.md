# Estado completo del proyecto — Ruta Cliente

Fecha de cierre de sesión: 2026-09-13, madrugada.
Usuario: Yoa / Yoarcy.
Asistente: DREX.

## 1. Objetivo de la app

Crear una app para mejorar el trabajo de mensajería/entregas de Yoa y su equipo.

La app debe permitir:

1. Guardar clientes visitados/entregados con ubicación GPS.
2. Crear una base de datos de clientes con coordenadas.
3. Buscar un cliente por nombre incompleto.
4. Ver posibles coincidencias mostrando:
   - nombre completo,
   - número de identidad.
5. Seleccionar el cliente correcto por identidad.
6. Abrir su ubicación directamente en MAPS.ME en Android.
7. Editar o borrar clientes.
8. Usarse en Android y también en PC, sobre todo para planificar trabajo.
9. En el futuro, funcionar en varios teléfonos del equipo con la misma base de datos.

## 2. Campos requeridos del cliente

Campos confirmados por Yoa:

- Nombre completo.
- Número de identidad.
- Coordenadas GPS:
  - latitud,
  - longitud.
- Descripción.

No necesita dirección escrita obligatoria.

La descripción es importante porque puede guardar referencias como:

- color de casa,
- punto de referencia,
- cómo llamar,
- detalle útil de entrega.

## 3. Flujo de la app

### Pantalla principal

Debe tener dos apartados principales:

1. **Recopilar información**
   - capturar/guardar datos del cliente,
   - tomar GPS actual,
   - permitir ajustar coordenadas manualmente.

2. **Buscar cliente**
   - escribir nombre completo o incompleto,
   - mostrar coincidencias,
   - verificar identidad,
   - abrir ubicación en MAPS.ME.

### Si no existe cliente

Si no aparece ningún cliente al buscar, debe mostrar mensaje/emergente indicando:

- “Ese cliente no existe aún”
- y permitir regresar al inicio.

### Si aparecen opciones pero no coinciden

Debe existir opción para regresar al principio.

## 4. Plataforma y arquitectura elegida

Se decidió construir como **PWA / app web instalable** porque:

- funciona en Android,
- funciona en PC,
- se puede subir a GitHub público,
- se puede usar desde navegador,
- después puede convertirse en APK si hace falta,
- facilita conectar con Supabase.

Tecnología actual:

- HTML estático.
- CSS.
- JavaScript puro.
- `localStorage` como base local temporal.
- Service Worker para PWA/caché.

Carpeta base en workspace:

```text
/root/.openclaw/workspace/projects/ruta-cliente-pwa
```

Copia de trabajo en Windows:

```text
D:\SOFTWARES_DREX_YOA\ruta-cliente-pwa
```

Desde WSL:

```text
/mnt/d/SOFTWARES_DREX_YOA/ruta-cliente-pwa
```

## 5. Cómo ejecutar la app

En Windows hay un lanzador:

```text
D:\SOFTWARES_DREX_YOA\ruta-cliente-pwa\INICIAR_RUTA_CLIENTE.bat
```

Ese `.bat`:

- entra a la carpeta correcta,
- abre servidor local en puerto `4173`,
- abre el navegador.

Mientras se usa la app, la ventana negra del servidor debe quedar abierta.

URL actual recomendada:

```text
http://localhost:4173/index.html?v=12
```

Si cambia versión, se usa `?v=N` para evitar caché.

## 6. Estado técnico actual

Versión actual activa: **v12-mapfix**.

Archivos principales:

- `index.html`
- `styles.css`
- `app.js`
- `manifest.webmanifest`
- `sw.js`
- `README.md`
- `tipografias.html`
- `icons/icon.svg`
- `INICIAR_RUTA_CLIENTE.bat` en la copia de Windows.

La app actualmente permite:

- guardar cliente localmente,
- capturar GPS con `navigator.geolocation`,
- editar datos,
- borrar cliente,
- buscar por nombre incompleto ignorando tildes/mayúsculas,
- mostrar nombre + identidad,
- abrir ubicación con URI `geo:`.

## 7. MAPS.ME / apertura de mapa

Yoa usa MAPS.ME en el móvil.

La app usa actualmente enlace tipo:

```text
geo:LAT,LON?q=LAT,LON(NOMBRE)
```

En Android esto debería abrir la app de mapas asociada al protocolo `geo:`. Si MAPS.ME está instalado y asociado, debe abrir MAPS.ME.

Importante:

- En PC puede no funcionar porque Windows normalmente no sabe abrir `geo:` con MAPS.ME.
- La prueba real debe hacerse en Android.

El botón MAPS.ME en resultados:

- actualmente usa solo icono,
- se corrigió en v12 porque no funcionaba bien al tocar el SVG,
- ahora usa `data-client-id` y evento delegado para detectar clic aunque se toque el icono.

## 8. Diseño elegido y preferencias de Yoa

Yoa eligió el **mockup oscuro premium** generado inicialmente.

Imagen de referencia original:

```text
/root/.openclaw/media/tool-image-generation/app_mensajeria_estilo_oscuro---fa41d6a6-dc9d-46c2-a078-6b1702182cb9.png
```

Yoa se “enamoró” de esa apariencia y quiere que la app real se acerque mucho a ella.

Características visuales que Yoa quiere:

- estilo oscuro premium,
- colores modernos,
- fondo mágico con azul/violeta/rosa,
- look profesional, no mediocre,
- botones con brillo interno difuminado hacia dentro,
- bordes brillantes pero finos,
- iconos pro, no improvisados,
- nombre de la app con estilo apetitoso/elegante,
- fondo de app llamativo fuera de la caja del título,
- cajas transparentes donde aplique,
- apariencia de app móvil, no página web metida en caja.

Yoa dejó claro:

> No quiere una app mediocre. Quiere algo que se vea realmente pro para trabajo y portafolio.

## 9. Diseño: críticas y correcciones ya hechas

### Problemas señalados por Yoa

1. La primera app no se parecía al mockup.
2. Iconos feos y mal alineados.
3. Letras/tipografía horrorosas/cavernícolas.
4. Botones sin el brillo mágico del mockup.
5. Fondo feo o dentro de una caja incorrecta.
6. Título “Ruta Cliente” parecía metido en caja de cartón.
7. Tres punticos estaban horizontales y no verticales.
8. Tres punticos tenían caja visible, deben ser transparentes.
9. Tres punticos deben ser más pequeños, como la mitad.
10. En “Recopilar información”, el título ocupaba demasiado espacio.
11. Botón volver al inicio debe estar contrario a los tres punticos, mismo formato transparente.
12. “Guardar ubicación actual” debía decir “Capturar ubicación actual”.
13. Icono de ese botón parecía un fósforo; debía ser más pro y acorde a colores.
14. A todos los botones debía aplicarse el formato de los botones de pantalla principal.
15. Botón MAPS.ME debía ser solo icono.
16. El icono de MAPS.ME no debía ser genérico; si no se usa el oficial, crear uno parecido.
17. Luego reportó que el botón MAPS.ME no funcionaba.

### Correcciones realizadas

- Se restauró y se siguió desde v7 cuando el modo calco no convenció.
- Se creó v9 con:
  - tres puntos verticales,
  - transparentes,
  - más pequeños,
  - barra superior en pantallas internas,
  - botón volver tipo icono transparente,
  - título interno compacto,
  - botón “Capturar ubicación actual”,
  - icono SVG GPS mejorado,
  - botones internos con estilo similar a principal.

- Se creó v10/v11:
  - botón MAPS.ME solo icono,
  - icono estilo app de mapas parecido, no copia exacta de marca.

- Se creó v12:
  - fix del botón MAPS.ME para que funcione al tocar el SVG,
  - evento delegado `.mapsme-btn`,
  - `data-client-id`,
  - apertura robusta con `openMapsMe(id)`.

## 10. Tipografía

Yoa no quedó satisfecho con las fuentes probadas.

Fuentes probadas/consideradas:

- Manrope.
- Outfit.
- Urbanist.
- Plus Jakarta Sans.
- Inter.
- Sora.
- Avenir Next aproximada.
- Circular Std aproximada.
- Gilroy aproximada.
- Roboto.
- Montserrat.
- Nunito Sans.
- Poppins.
- Geist.
- DM Sans.
- Rubik.
- Space Grotesk.

Se creó página para comparar:

```text
http://localhost:4173/tipografias.html
```

Yoa dijo que:

- **Plus Jakarta Sans** es la que más se acerca,
- pero todavía no llega al estilo de la imagen.

Actualmente la app usa:

```css
Plus Jakarta Sans
```

Pendiente:

- Seguir buscando una fuente más cercana al mockup.
- Candidatas importantes: Gilroy real, Avenir Next real, Circular Std real, Sora, Plus Jakarta Sans ajustada con pesos/letter-spacing.
- Tener en cuenta que el mockup fue generado como imagen y puede no corresponder a una fuente real exacta.

## 11. Versiones importantes y backups

### Backup de versión 7

Antes del intento de modo calco se guardó backup v7 en:

```text
D:\SOFTWARES_DREX_YOA\backups_ruta_cliente\
```

Backups creados:

```text
/mnt/d/SOFTWARES_DREX_YOA/backups_ruta_cliente/ruta-cliente-pwa_workspace_v7_20260913_020450
/mnt/d/SOFTWARES_DREX_YOA/backups_ruta_cliente/ruta-cliente-pwa_D_v7_20260913_020450
```

Se probó un “modo calco” con la imagen de referencia detrás, pero Yoa dijo que así no iba a funcionar. Se restauró v7 y se continuó desde ahí.

### Versión actual

Actual al cerrar: v12-mapfix.

URL:

```text
http://localhost:4173/index.html?v=12
```

## 12. Supabase / base compartida para varios teléfonos

Yoa preguntó cómo hacer que funcione en varios teléfonos con la misma base de datos.

Se explicó:

- Actualmente `localStorage` guarda por dispositivo.
- Para varios teléfonos hace falta base en nube.
- Recomendación: **Supabase**.

Motivos de Supabase:

- plan gratis para empezar,
- base PostgreSQL,
- API fácil desde frontend,
- funciona bien con PWA,
- permite que todos los teléfonos vean/actualicen la misma base,
- luego permite auth/usuarios,
- compatible con GitHub público si se cuidan reglas y claves.

## 13. Tabla Supabase propuesta

SQL propuesto para crear tabla:

```sql
create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  nombre_completo text not null,
  identidad text not null,
  descripcion text,
  latitud double precision not null,
  longitud double precision not null,
  creado_por text,
  creado_en timestamptz default now(),
  actualizado_en timestamptz default now()
);

create index clientes_nombre_idx
on public.clientes using gin (to_tsvector('spanish', nombre_completo));

alter table public.clientes enable row level security;

create policy "clientes lectura publica"
on public.clientes
for select
using (true);

create policy "clientes insertar publico"
on public.clientes
for insert
with check (true);

create policy "clientes actualizar publico"
on public.clientes
for update
using (true)
with check (true);

create policy "clientes borrar publico"
on public.clientes
for delete
using (true);
```

Importante:

- Esto abre lectura/escritura a cualquiera con el enlace/API.
- Sirve para prueba inicial.
- Para uso real se debe proteger antes de publicar ampliamente.

## 14. Seguridad recomendada para Supabase

Yoa preguntó si cualquier teléfono del equipo puede actualizar la BD.

Respuesta:

- Sí, con Supabase todos los teléfonos pueden actualizar la misma base.
- Pero si está abierto, cualquiera con la app/enlace podría hacerlo.

Opciones recomendadas:

### Opción simple

Clave de equipo dentro de la app:

- La app pide una clave.
- Solo quien tenga la clave puede guardar/modificar/borrar.
- Fácil de implementar.
- Mejor que base abierta.

### Opción profesional

Supabase Auth:

- cada mensajero tiene usuario/contraseña,
- se sabe quién creó/modificó,
- más seguro,
- más trabajo.

Recomendación actual:

1. Primero conectar Supabase para prueba.
2. Luego agregar mínimo clave de equipo.
3. Antes de subir a GitHub público, no dejar base editable por cualquiera.

## 15. Supabase registro / estado al parar

Yoa empezó a registrarse en Supabase.

Se le indicó:

- entrar a `https://supabase.com`,
- botón “Comienza tu proyecto”,
- usar GitHub si puede.

Yoa no recordaba su GitHub.

Memoria indica que su usuario GitHub es probablemente:

```text
Yoarcy
```

Perfil:

```text
https://github.com/Yoarcy
```

Luego apareció pantalla de GitHub pidiendo autenticación de dos factores.

Se explicó que era código 2FA de:

- Google Authenticator,
- Microsoft Authenticator,
- Authy,
- 2FAS,
- Aegis,
- GitHub Mobile,
- o códigos de recuperación.

Yoa decidió parar para descansar antes de resolver esto.

Pendiente mañana:

- continuar login de Supabase/GitHub,
- si no recuerda 2FA, usar “Más opciones” en GitHub,
- ver si tiene app autenticadora o recovery codes,
- si no se puede con GitHub, registrarse en Supabase por email.

## 16. GitHub / portafolio

Regla fija de Yoa:

Todos los proyectos se subirán a GitHub público como portafolio.

Importante antes de publicar:

- No dejar referencias locales:
  - `localhost`,
  - `127.0.0.1`,
  - IP LAN tipo `192.168.x.x`,
  - rutas `file://`,
  - rutas Windows `D:\...`,
  - rutas WSL `/root/...`.
- Usar rutas relativas o configuración pública segura.
- No subir claves secretas.
- `anon public key` de Supabase puede ser pública si RLS está bien configurado, pero hay que revisar.
- Nunca subir `service_role key`.

## 17. Próximos pasos recomendados

Al retomar mañana:

1. Confirmar que la versión actual v12 se ve/funciona bien:
   - abrir `http://localhost:4173/index.html?v=12`,
   - probar búsqueda,
   - probar botón MAPS.ME,
   - probar desde Android si es posible.

2. Revisar diseño:
   - tres puntos,
   - botón volver,
   - título compacto,
   - botón GPS,
   - botones internos,
   - icono MAPS.ME.

3. Continuar Supabase:
   - resolver registro/login,
   - crear proyecto `ruta-cliente`,
   - crear tabla,
   - obtener Project URL y anon public key.

4. Conectar app a Supabase:
   - cargar clientes desde Supabase,
   - insertar cliente,
   - actualizar cliente,
   - borrar cliente,
   - búsqueda en cliente.

5. Después agregar seguridad:
   - clave de equipo o auth.

6. Luego preparar GitHub:
   - README profesional,
   - limpieza de referencias locales,
   - configuración segura,
   - repo público.

## 18. Notas de estilo para DREX al continuar

Yoa está cansado de repetir detalles. Al retomar:

- No pedirle que repita el objetivo.
- Leer este documento primero.
- Mantener tono directo y práctico.
- No proponer teoría larga.
- Seguir paso a paso.
- Priorizar resultados visuales/profesionales.
- Si el diseño se ve mediocre, asumirlo y corregirlo.
- Yoa valora que la app sea atractiva, no solo funcional.


## 19. Orden profesional acordado - 2026-09-13

Yoa quiere que Ruta Cliente evolucione de forma profesional, no quedarse como una página abierta en navegador.

Orden acordado:

1. **Estabilizar la app actual con Supabase**
   - Confirmar guardar, buscar, modificar y borrar clientes en la nube.
   - Mantener respaldo local solo como emergencia.
   - Corregir errores de caché, conexión y diseño antes de empaquetar.

2. **Crear app Android propia tipo APK**
   - No hace falta pagar para empezar.
   - No se usará Play Store al inicio.
   - La APK se instalará manualmente en los teléfonos del equipo.
   - Se recomienda envolver la app actual con Capacitor para no rehacer todo desde cero.

3. **Publicación/instalación interna**
   - Entregar APK instalable.
   - Probar en el teléfono de Yoa: GPS, MAPS.ME, Supabase, edición y borrado.
   - Luego probar en otro teléfono del equipo.

4. **Seguridad antes de uso amplio**
   - Agregar mínimo una clave de equipo o autenticación simple.
   - No dejar escritura pública abierta si la app se comparte fuera del equipo.
   - No subir claves secretas a GitHub.

5. **Integración futura con la app de Fidel**
   - Yoa mencionó otra app creada por Fidel con su agente, usada para llamar clientes y ver datos desde el plan de órdenes del día.
   - Ruta Cliente debe pensarse como módulo compatible para integrarse después.
   - Posibles vías de integración:
     - Supabase compartido,
     - importación/exportación Excel,
     - API entre apps,
     - tabla futura `ordenes_del_dia`,
     - tabla futura `llamadas`,
     - relación entre órdenes, cliente, llamada, GPS y ruta.

Decisión actual: seguir ahora con la ruta práctica y profesional: primero estabilizar Supabase, luego preparar APK Android sin pagar Play Store.

## 20. Corrección GPS Android - v14-gps-permission - 2026-09-13

Yoa instaló el APK en el móvil y reportó que la app se ve muy profesional/comerciable, pero al tocar **Capturar ubicación actual** solo mostraba un aviso de permiso sin llevarlo a dónde activarlo.

Corrección realizada:

- Se agregaron permisos nativos Android en `AndroidManifest.xml`:
  - `ACCESS_FINE_LOCATION`
  - `ACCESS_COARSE_LOCATION`
- Se agregó puente nativo en `MainActivity.java` para abrir directamente:
  - ajustes de la app (`Ruta Cliente > Permisos > Ubicación`),
  - ajustes generales de ubicación/GPS.
- Se actualizó el diálogo de la app para mostrar botón de acción:
  - **Abrir ajustes** cuando Android niega permiso de ubicación,
  - **Abrir ubicación** cuando el GPS del teléfono parece apagado/no disponible.
- Se cambió cache/versionado a `v14-gps-permission`.
- Se recompiló APK debug nuevo:

```text
D:\SOFTWARES_DREX_YOA\ruta-cliente-pwa\dist-apk\ruta-cliente-debug-v14-gps-permission.apk
```

SHA256:

```text
ef7076ad1b0f717c555ba9390c081c8784a60eef5590597fe1ae33f156f6e918
```

Commit Git:

```text
6e50a05 Improve Android location permission flow
```

Pendiente: instalar esta nueva APK en el móvil, conceder permiso de ubicación y probar captura GPS real + guardar cliente en Supabase + abrir MAPS.ME.

## 21. APK optimizado/release ligero - 2026-09-13

Yoa pidió reducir el peso de la app porque el APK debug pesaba demasiado.

Medición inicial:

- APK debug v14: ~4.0 MB.
- La mayor parte del peso venía de `classes.dex` de Android/Capacitor, no del HTML/CSS/JS.

Optimización realizada:

- Se activó build `release` con:
  - `minifyEnabled true`,
  - `shrinkResources true`,
  - ProGuard/R8 optimizado.
- Se firmó la release con `signingConfigs.debug` para poder instalarla manualmente durante pruebas internas.
- Se quitó del paquete web lo innecesario para APK (`README.md`, `sw.js`) desde `scripts/prepare-www.js`.
- Se quitó registro de service worker en `app.js` para esta etapa.

Resultado:

```text
D:\SOFTWARES_DREX_YOA\ruta-cliente-pwa\dist-apk\ruta-cliente-release-v14-gps-permission.apk
```

Tamaño aproximado:

```text
1005 KB (~1.0 MB)
```

SHA256:

```text
199ed1cbc06b8d2348c12e71ec02430821705a804b1f77e42e799ddfb2f30b1e
```

Commit Git:

```text
Build optimized release APK
```

Nota: sigue siendo release de prueba interna firmada con llave debug. Para distribución seria/comercial más adelante crear firma propia release y subir esa llave a resguardo.


## 22. Integración futura Jamazon Call + búsqueda inteligente - 2026-09-13

Yoa explicó que la app de Fidel se llama **Jamazon Call** y trabaja con una tabla diaria/de órdenes donde ya aparecen datos útiles del cliente. La idea correcta no es duplicar trabajo: Ruta Cliente debe aprovechar esos datos y agregar solamente lo que falta para ruta real: ubicación GPS y descripción/referencia de entrega.

Datos detectados en tablas Jamazon locales, por ejemplo en `D:\!!turboneta\z Jamazon\0909.xlsx`:

- `Factura`
- `Ciudad`
- `Dirección`
- `Teléfono`
- `Nombre del destinatario`
- `Peso`

Decisión de diseño:

- El teléfono puede ser identificador más práctico que el carnet, porque a veces el comprador no pone bien el carnet del beneficiario.
- Para integración futura, Ruta Cliente debe manejar campos como:
  - nombre/destinatario,
  - teléfono,
  - dirección,
  - factura/orden,
  - ciudad/municipio,
  - peso u otros datos de orden,
  - latitud/longitud,
  - descripción/referencia añadida por el mensajero.
- Ruta Cliente debe convertirse en complemento de Jamazon Call: buscar cliente/orden desde esa base, capturar ubicación y guardar coordenadas en Supabase.

Pendiente para integración real:

1. Conseguir acceso a la app/base de Jamazon Call:
   - link de la app,
   - carpeta/código fuente,
   - base de datos,
   - exportación Excel,
   - o explicación técnica de Fidel.
2. Definir si la unión será por:
   - teléfono,
   - nombre + dirección,
   - factura/orden,
   - o combinación.
3. Ampliar Supabase con columnas nuevas para teléfono/dirección/factura/ciudad.
4. Crear importador de Excel/tabla Jamazon o conexión directa si existe API/base.

Corrección inmediata realizada en Ruta Cliente:

- En Buscar Cliente ya no se muestran clientes al abrir la pantalla.
- La app espera a que Yoa empiece a escribir.
- La búsqueda consulta por nombre y limita resultados a 20.
- Esto evita renderizar/cargar una lista grande cuando la base crezca.

Versión lógica: `v15-smart-search`.

## 23. Ubicación real de Jamazon Call + sistema de cobro/licencia - 2026-09-13

Yoa reclamó correctamente que DREX debía saber dónde estaba la app de Fidel porque fue construida por un subagente/programador previo.

Ubicación encontrada:

```text
C:\Users\Administrador\Documents\mawa\android\jamazonCall
```

APK existente:

```text
C:\Users\Administrador\Documents\mawa\android\jamazonCall\jamazonCall-debug.apk
```

Estructura técnica encontrada:

- App Android nativa Java.
- Paquete: `com.mawa.jamazoncall`.
- Archivo principal:

```text
C:\Users\Administrador\Documents\mawa\android\jamazonCall\app\src\main\java\com\mawa\jamazoncall\MainActivity.java
```

- Usa SQLite local (`SQLiteOpenHelper`).
- Importa Excel (`Importar Excel`).
- Tabla local `clientes` con columnas útiles:
  - `id_excel`,
  - `numero`,
  - `municipio`,
  - `direccion`,
  - `telefono`,
  - `nombre`,
  - `peso`,
  - `fecha`,
  - `descripcion`.
- Tiene búsqueda por teléfono y por número/ID.
- Tiene funciones para llamar y enviar mensajes.
- Lee datos desde Excel Jamazon, no desde Supabase.

Conclusión de integración:

- Ruta Cliente puede integrarse con Jamazon Call por dos caminos:
  1. **Importador Excel común**: Ruta Cliente lee el mismo Excel/tabla y sube a Supabase solo los datos necesarios + GPS. Es el camino más rápido.
  2. **Unificación Android/local**: modificar Jamazon Call para exportar/compartir cliente seleccionado con Ruta Cliente o guardar directamente coordenadas. Es más profundo.
  3. **Base común Supabase**: migrar Jamazon Call poco a poco para que también use Supabase, y Ruta Cliente comparta tabla `clientes/ordenes`. Es el camino profesional final.

Sistema de negocio/licencia acordado desde ahora:

Yoa quiere entregar la app gratis al equipo al inicio para que la usen y validen valor, pero necesita que técnicamente exista forma de activar cobro después sin perder control.

Enfoque recomendado y ético/comercial:

- No hacer trampa ni bloqueo oculto.
- Manejarlo como **prueba gratis / licencia de equipo**.
- Desde la primera versión distribuida debe existir control de activación.
- Permitir prueba gratis por tiempo o por período de campaña.
- Mostrar estado claro: `Prueba gratis`, `Activa`, `Vencida`.
- Cuando venza, bloquear funciones clave, no borrar datos.
- Permitir que paguen y se reactive desde Supabase.

Diseño técnico propuesto:

Tabla Supabase futura `licencias`:

- `id`
- `device_id`
- `usuario_nombre`
- `telefono`
- `equipo`
- `estado` (`trial`, `activa`, `vencida`, `bloqueada`)
- `trial_inicio`
- `trial_fin`
- `pagado_hasta`
- `ultimo_check`
- `notas`

Flujo:

1. Al instalar, la app genera un `device_id` local.
2. La app consulta Supabase por licencia.
3. Si no existe, crea licencia `trial` con fecha de vencimiento.
4. Mientras esté en trial/activa, funciona.
5. Si vence, muestra pantalla de pago/contacto y bloquea funciones comerciales:
   - guardar cliente,
   - capturar GPS,
   - búsqueda avanzada.
6. Mantener lectura/exportación básica por respeto a los datos del usuario.
7. Yoa puede activar/desactivar manualmente desde un panel admin o desde Supabase.

Pendiente inmediato recomendado:

1. Agregar a Ruta Cliente sistema mínimo de `device_id` + consulta de licencia en Supabase.
2. Crear tabla `licencias`.
3. Agregar pantalla pequeña de estado de licencia.
4. Luego continuar integración Jamazon con importador Excel o puente entre apps.

## 24. Copia de trabajo de Jamazon Call - no tocar original - 2026-09-13

Yoa ordenó explícitamente no modificar el proyecto original de Fidel.

Original intocable:

```text
C:\Users\Administrador\Documents\mawa\android\jamazonCall
```

Copia/laboratorio creada para estudiar, adaptar y unir con Ruta Cliente:

```text
D:\SOFTWARES_DREX_YOA\jamazonCall-rutaCliente-lab
```

Reglas:

- No modificar el proyecto original de Fidel salvo autorización explícita.
- Trabajar primero en la copia/lab.
- Usar Git dentro del lab para todo cambio.
- Mantener Ruta Cliente y Jamazon Call separados hasta definir integración segura.
- Objetivo del lab: analizar código, flujo de datos, SQLite/Excel, y preparar puente o integración con Supabase/Ruta Cliente.

Git lab:

```text
71128a5 Copy Jamazon Call for Ruta Cliente integration lab
```

## 25. Nombre comercial MessPro y punto de partida - 2026-09-13

Yoa eligió el nombre **MessPro** para la unión de Ruta Cliente + Jamazon Call.

Objetivo de MessPro:

- usar nube para guardar datos,
- nutrirse de tabla Excel/Jamazon,
- mantener apariencia/tipografía/colores premium de Ruta Cliente,
- aprovechar llamadas/datos de Jamazon Call,
- permitir GPS/ruta/MAPS.ME,
- preparar desde temprano sistema de licencias/prueba gratis para distribución comercial.

Decisión técnica:

- MessPro debe partir de Ruta Cliente como base visual y técnica, porque ya tiene UI aprobada, APK liviana, Supabase, GPS y Git.
- Jamazon Call queda como fuente de lógica/datos: importación Excel, llamadas, columnas reales de clientes/órdenes.
- No tocar original de Fidel; trabajar en el lab:

```text
D:\SOFTWARES_DREX_YOA\jamazonCall-rutaCliente-lab
```

Archivos creados en el lab:

```text
messpro-docs/ROADMAP_MESSPRO.md
sql/messpro_supabase_migration.sql
```

Primer paso práctico recomendado:

1. Ejecutar `sql/messpro_supabase_migration.sql` en Supabase.
2. Adaptar Ruta Cliente/MessPro para guardar teléfono, dirección, municipio, factura, peso y fecha_plan.
3. Luego agregar importador Excel.

## 26. Ajuste de dirección MessPro: sin licencias/fecha_plan, conservar lógica de Fidel - 2026-09-13

Yoa corrigió la dirección: por ahora **despreciar fecha_plan y licencias**. No se necesitan en esta etapa.

Prioridad real:

- No perder el trabajo útil de Fidel en Jamazon Call.
- MessPro debe mantener la apariencia premium de Ruta Cliente.
- La lógica de reparto de Jamazon Call debe migrarse/adaptarse.

Funciones de Jamazon Call que conviene conservar:

- importar Excel `.xlsx`/`.xls`,
- reconocer encabezados variables,
- guardar/leer clientes importados,
- resumen total de clientes y peso,
- clientes/peso por municipio,
- búsqueda por orden/número, factura/ID, nombre y últimos dígitos,
- selector cuando hay varias coincidencias,
- teléfono como dato central,
- botón llamar,
- mensaje a cliente o todos los clientes,
- descripción/referencia reutilizable por teléfono/nombre,
- ventana flotante de llamada como fase posterior.

Archivos actualizados en lab:

```text
D:\SOFTWARES_DREX_YOA\jamazonCall-rutaCliente-lab\messpro-docs\FUNCIONES_JAMAZON_A_CONSERVAR.md
D:\SOFTWARES_DREX_YOA\jamazonCall-rutaCliente-lab\sql\messpro_supabase_migration.sql
```

SQL actualizado: solo amplía `clientes` con teléfono/dirección/municipio/factura/numero_orden/peso/fuente. Sin `fecha_plan`, sin tabla `licencias`.

## 27. MessPro como hub: Ruta Mensaje + Jamazon Call - 2026-09-13

Yoa propuso una arquitectura más prudente: MessPro debe iniciar como una app/hub con dos botones principales:

1. **Ruta Mensaje**
   - flujo basado en Ruta Cliente,
   - guardar clientes con GPS,
   - descripción/referencia,
   - abrir MAPS.ME,
   - nube Supabase.

2. **Jamazon Call**
   - flujo basado en la app de Fidel,
   - importar Excel,
   - buscar orden/cliente,
   - llamar/mensaje,
   - resumen por municipio/peso.

Decisión:

- No fusionar todo de golpe.
- Crear MessPro como contenedor comercial con ambos módulos.
- Mantener primero cada módulo funcional e independiente.
- Luego estudiar cómo enlazar datos entre ellos.

Idea de enlace futuro:

- teléfono como identificador principal,
- nombre + dirección como respaldo,
- factura/orden como identificador operativo,
- coordenadas capturadas en Ruta Mensaje reutilizables desde Jamazon Call.

## 28. Jamazon Call con estilo Ruta Mensaje - 2026-09-13

Yoa cambió el enfoque: en vez de crear MessPro como hub inicial, se hará una primera integración de la idea Ruta Mensaje dentro de Jamazon Call.

Regla respetada:

- No se tocó el original de Fidel.
- Se trabajó solo en la copia lab:

```text
D:\SOFTWARES_DREX_YOA\jamazonCall-rutaCliente-lab
```

Resultado:

- Título visual: `MessPro · Jamazon Call`.
- Fondo oscuro premium.
- Botones con degradado azul/violeta/rosa.
- Tarjetas oscuras para datos del cliente.
- Inputs oscuros con borde cyan.
- Tipografía sans moderna Android.
- Lógica interna de Jamazon Call se mantiene.

APK generado:

```text
D:\SOFTWARES_DREX_YOA\jamazonCall-rutaCliente-lab\dist-apk\messpro-jamazoncall-style-debug.apk
```

SHA256:

```text
ea801f105b4165de475bfcd62f1cfa9d99cbf1fea4a76396900fa814d890eef5
```

Commit lab:

```text
b13bd34 Restyle Jamazon Call with Ruta Mensaje look
```

Este APK es punto de partida visual. Próximo paso: probarlo en móvil y, si Yoa aprueba la base visual, agregar GPS/ubicación/nube paso a paso.

## 29. MessPro/Jamazon con pantalla principal, fondo mapa, GPS y exportar nube - 2026-09-13

Yoa pidió mejorar la versión Jamazon estilizada:

- botones con brillo espectacular en borde y degradado hacia adentro,
- fondo simulando mapa/ruta,
- dos botones al final del bloque:
  - `Capturar ubicación actual`,
  - `Exportar a la nube`,
- guardar en Supabase como en Ruta Cliente,
- este bloque debe ir después de una página principal con dos botones:
  - entrar a este bloque,
  - usuarios guardados en nube.

Implementado en lab Jamazon, sin tocar original de Fidel:

```text
D:\SOFTWARES_DREX_YOA\jamazonCall-rutaCliente-lab
```

APK generado:

```text
D:\SOFTWARES_DREX_YOA\jamazonCall-rutaCliente-lab\dist-apk\messpro-jamazoncall-map-cloud-debug.apk
```

SHA256:

```text
26312f5356f9d2c464c867539d36e59c7d9512b2925a74f45854963d176d9925
```

Commit lab:

```text
7cc52ab Add MessPro home GPS and cloud export
```

Notas:

- La pantalla `Usuarios guardados en nube` quedó como placeholder para siguiente fase.
- El exportador actual guarda el cliente seleccionado con ubicación capturada usando columnas compatibles actuales de Ruta Cliente: `nombre_completo`, `identidad`, `descripcion`, `latitud`, `longitud`.
- Pendiente mejorar GPS para pedir ubicación fresca si Android no tiene última ubicación guardada.

## 30. Corrección visual botones acción MessPro/Jamazon v2 - 2026-09-13

Yoa rechazó la primera versión de botones:

- colores no gustaron,
- borde debía ser más fino y más iluminado,
- interior con degradado luminoso hacia el centro,
- botones GPS/Nube estaban encima de datos,
- debían ir al final del bloque después de todo,
- estaban desalineados,
- texto debía cambiar por iconos.

Corrección aplicada en lab:

- Botones movidos al final real del bloque, después de datos y resumen.
- Dos botones alineados con mismo tamaño/altura.
- Texto reemplazado por iconos:
  - `⌖` para ubicación/MAPS.ME,
  - `☁` para nube.
- Fondo de botones refinado con:
  - borde fino luminoso,
  - glow azul/violeta/rosa,
  - interior oscuro con degradado,
  - brillo central hacia adentro.

APK:

```text
D:\SOFTWARES_DREX_YOA\jamazonCall-rutaCliente-lab\dist-apk\messpro-jamazoncall-map-cloud-v2-debug.apk
```

SHA256:

```text
502927cbfef022a8f218d4e5880bd052350dc36c5dd9664aec4edf28748ff5b5
```

Commit lab:

```text
9a70965 Refine action buttons placement and glow
```

## 31. Cierre de sesión para retomar sin olvidar - 2026-09-13 18:06

Yoa pidió guardar todo para seguir más tarde incluso si cambia de sesión.

Resumen rápido:

- Dirección actual: integrar Ruta Mensaje dentro de Jamazon Call.
- No tocar proyecto original de Fidel.
- Trabajar en copia lab:

```text
D:\SOFTWARES_DREX_YOA\jamazonCall-rutaCliente-lab
```

- Documento de estado completo creado:

```text
D:\SOFTWARES_DREX_YOA\jamazonCall-rutaCliente-lab\messpro-docs\ESTADO_ACTUAL_MESSPRO.md
```

Última APK a probar:

```text
D:\SOFTWARES_DREX_YOA\jamazonCall-rutaCliente-lab\dist-apk\messpro-jamazoncall-map-cloud-v2-debug.apk
```

SHA256:

```text
502927cbfef022a8f218d4e5880bd052350dc36c5dd9664aec4edf28748ff5b5
```

Últimos cambios:

- Botones GPS/Nube al final del bloque.
- Iconos `⌖` y `☁`.
- Borde más fino e iluminado.
- Degradado interno luminoso.
- Exportación a Supabase compatible con tabla `clientes` actual.

Al retomar:

1. Preguntar si Yoa probó esa APK.
2. Si no aprueba visual, seguir corrigiendo botones/fondo/iconos.
3. Si aprueba, probar flujo real Excel → seleccionar cliente → capturar GPS → exportar nube → verificar Supabase.
4. Luego implementar pantalla `Usuarios guardados en nube`.

## 32. MessPro/Jamazon acciones en menú de tres puntos - 2026-09-13

Yoa preguntó por qué los botones no se parecían a Ruta Cliente. Explicación: Ruta Cliente usa HTML/CSS/PWA, mientras Jamazon Call usa Android Java nativo; los botones nativos no logran igual el estilo CSS/SVG/glow de Ruta Cliente sin componentes personalizados.

Nueva decisión:

- Quitar botones inferiores de GPS/Nube.
- Agregar tres puntos arriba a la izquierda.
- Poner ahí las acciones:
  - capturar ubicación,
  - exportar a la nube.

APK generado:

```text
D:\SOFTWARES_DREX_YOA\jamazonCall-rutaCliente-lab\dist-apk\messpro-jamazoncall-menu-actions-debug.apk
```

SHA256:

```text
ce0c3c9256c33faaa124d49ad2d70b99ef49666569076cd9738ca07579871347
```

Commit lab:

```text
Move GPS cloud actions to top menu
```

## 33. Jamazon Call reconstruido dentro de Ruta Cliente web - 2026-09-13

Yoa decidió el camino correcto: revisar las funciones de Jamazon Call y replicarlas dentro de Ruta Cliente usando HTML/CSS/JavaScript, en vez de seguir peleando con Android Java nativo.

Razón:

- Ruta Cliente usa HTML/CSS/PWA y permite apariencia premium real.
- Jamazon Call Java nativo tiene lógica útil pero visualmente es rígida.
- Se conserva el trabajo funcional de Fidel como referencia, pero la nueva implementación vive dentro de Ruta Cliente/MessPro.

Implementado:

- Botón nuevo en página principal: `Jamazon Call`.
- Bloque/pantalla nueva `Jamazon Call` dentro de Ruta Cliente.
- Importar Excel `.xlsx`, `.xls`, `.csv` usando librería local SheetJS (`vendor/xlsx.full.min.js`).
- Normalización de columnas estilo Jamazon:
  - factura/id → `id_excel`,
  - número/orden → `numero`,
  - teléfono/celular → `telefono`,
  - dirección,
  - municipio/ciudad,
  - nombre/destinatario/cliente,
  - peso,
  - descripción/referencia.
- Resumen total:
  - clientes,
  - peso total,
  - clientes y peso por municipio.
- Búsqueda inteligente por:
  - orden/número,
  - factura/ID,
  - nombre,
  - teléfono,
  - dirección/municipio,
  - últimos dígitos.
- Selección de cliente/orden.
- Acciones:
  - llamar (`tel:`),
  - mensaje (`sms:`),
  - capturar GPS,
  - guardar en Supabase/nube con estructura actual `clientes`.

APK generado:

```text
D:\SOFTWARES_DREX_YOA\ruta-cliente-pwa\dist-apk\ruta-cliente-release-v16-jamazon-web.apk
```

SHA256:

```text
91661afac44749f7161c330f4c086166b0c0de56b32bb3e1bc0553c37c6b98a2
```

Notas:

- Este APK crece porque incluye lector Excel completo local.
- El original de Fidel no se toca.
- El lab Jamazon queda como referencia técnica, pero el trabajo principal vuelve a Ruta Cliente/MessPro web.

## 34. Correcciones Jamazon web completas v17 - 2026-09-13

Yoa revisó la versión web de Jamazon dentro de Ruta Cliente y pidió correcciones importantes.

Cambios realizados:

- Se eliminó el botón y bloque `Recopilar información` de la página principal. Ese flujo ahora se hará desde Jamazon Call.
- La búsqueda Jamazon ya NO busca por factura/ID para evitar conflicto con la primera columna del Excel.
- La búsqueda queda por:
  - número/primera columna,
  - nombre,
  - teléfono,
  - dirección/municipio,
  - últimos dígitos.
- Se corrigió el menú de tres puntos para que quede centrado y no cortado por la izquierda.
- En la información de cada cliente se agregaron botones de acción con solo iconos:
  - icono MAPS.ME/ubicación para capturar coordenadas,
  - icono nube para subir a Supabase.
- El botón nube queda desactivado hasta que se capture ubicación.
- Al capturar GPS, las coordenadas se agregan al cliente importado.
- Si no hay conexión o Supabase falla, la operación se guarda en cola pendiente local.
- Cuando vuelve la conexión, la app intenta exportar pendientes.
- Se amplió el módulo de mensajes:
  - mensaje al cliente seleccionado,
  - mensaje masivo a todos los teléfonos cargados,
  - cola de SMS que abre el próximo mensaje al volver a la app.

APK generado:

```text
D:\SOFTWARES_DREX_YOA\ruta-cliente-pwa\dist-apk\ruta-cliente-release-v17-jamazon-complete.apk
```

SHA256:

```text
e6027793d6fe8c1e44b19a0b68fbf67e9771a6d4cb73b416b9f0418d17859792
```

## 35. Jamazon búsqueda solo por número y nombre - 2026-09-13

Yoa corrigió que la búsqueda del bloque Jamazon debe ser únicamente por:

- número / primera columna,
- nombre.

Se eliminaron como criterios de búsqueda:

- factura/ID,
- teléfono,
- dirección,
- municipio,
- últimos dígitos.

APK generado:

```text
D:\SOFTWARES_DREX_YOA\ruta-cliente-pwa\dist-apk\ruta-cliente-release-v18-jamazon-search-number-name.apk
```

SHA256:

```text
b7c69e0d73deafaba7fe590928679bc28382e580b41d2b1fe836812c16741b80
```


## 36. Campos mínimos nube y descripción opcional v19 - 2026-09-13

Yoa definió que en la nube solo se necesitan estos campos:

- id
- nombre_completo
- telefono
- descripcion
- latitud
- longitud

Cambios realizados:

- La app ahora envía a Supabase `telefono` en lugar de `identidad`.
- Ya no envía `actualizado_en` desde la app.
- Para Jamazon, la nube guarda únicamente:
  - nombre del cliente,
  - teléfono,
  - descripción opcional,
  - latitud,
  - longitud.
- El botón nube dentro del cliente abre primero un popup para escribir descripción opcional.
- Si la descripción queda vacía, se sube igual.
- Se creó SQL de apoyo para Supabase:

```text
D:\SOFTWARES_DREX_YOA\ruta-cliente-pwa\supabase_clientes_campos_minimos_v19.sql
```

APK generado:

```text
D:\SOFTWARES_DREX_YOA\ruta-cliente-pwa\dist-apk\ruta-cliente-release-v19-cloud-phone-description.apk
```

SHA256:

```text
c5712339f769942a4129b1399cfd9286ab5b1ee2bde858b48348585f779361d5
```

## 37. Jamazon búsqueda por primera columna y mensajes visibles v20 - 2026-09-13

Correcciones por prueba de Yoa:

- El importador ahora fuerza la regla real del Excel Jamazon:
  - columna 1 = número,
  - columna 2 = factura.
- La búsqueda sigue siendo solo por número y nombre.
- Buscar un número corto como 3 debe encontrar coincidencias si existe en la primera columna.
- El bloque de mensajes ahora queda visible dentro del panel Jamazon, no solo dentro del cliente seleccionado.
- Se mantiene mensaje individual y mensaje masivo.

APK generado:

```text
D:\SOFTWARES_DREX_YOA\ruta-cliente-pwa\dist-apk\ruta-cliente-release-v20-jamazon-number-message.apk
```

SHA256:

```text
c2308666a5c2075e0ae1dbdb8f334ec0e870b542311e4ca049653231a07268ac
```


## 38. Jamazon UI limpia sin duplicar cliente v21 - 2026-09-13

Correcciones solicitadas por Yoa:

- Se quitó el cuadro de datos/resumen del Excel del área principal de trabajo.
- El resumen del Excel actual se movió al menú de tres puntos bajo “Datos del Excel actual”.
- El Excel cargado sigue persistiendo en localStorage y no se pierde al cerrar la app; solo cambia si Yoa importa otro Excel.
- “Mensajes” pasó a llamarse “Mensaje global”.
- Mensaje global ahora es contraíble/desplegable tocando el título.
- Se eliminó la tarjeta duplicada inferior del cliente seleccionado.
- La tarjeta de resultado debajo de Mensaje global ahora es la única tarjeta operativa.
- Los botones Llamar, Mensaje, Capturar ubicación y Nube están en esa misma tarjeta.
- Al cambiar el número/nombre buscado se limpia el cliente seleccionado anterior para que no quede pegado.
- Al seleccionar uno entre varios nombres, se ocultan los demás y queda solo el elegido.

APK generado:

```text
D:\SOFTWARES_DREX_YOA\ruta-cliente-pwa\dist-apk\ruta-cliente-release-v21-jamazon-clean-workspace.apk
```

SHA256:

```text
8004b5e5b0c1ef96c79cd16bd108166e53b52225ffa0e4b7ecdfaeb3521dce97
```


## 39. Restaurar flujo seleccionado Jamazon v22 - 2026-09-13

Yoa reportó que v21 rompió la búsqueda y aclaró el flujo correcto:

- La lista superior muestra coincidencias por número/nombre.
- Al tocar un cliente, la lista de coincidencias debe limpiarse completa.
- Debe quedar solo el segundo cuadro con los datos del cliente y los botones operativos.
- Ese segundo cuadro tiene Llamar, Mensaje, Capturar ubicación y Subir a nube.
- Al escribir otra búsqueda, se oculta el segundo cuadro anterior para evitar cliente pegado.

Se restauró ese flujo y se mantuvieron los cambios útiles previos:

- resumen del Excel en menú de tres puntos,
- Mensaje global contraíble,
- Excel persistente hasta importar otro,
- búsqueda solo por número de primera columna y nombre.

APK generado:

```text
D:\SOFTWARES_DREX_YOA\ruta-cliente-pwa\dist-apk\ruta-cliente-release-v22-jamazon-selected-flow.apk
```

SHA256:

```text
9f556a932de5b1012a24671cc620a0562fa9eef32181387c5e6479b3c2d4ab4e
```


## 40. Jamazon base v21 con selección limpia v23 - 2026-09-14

Yoa reportó que la v22 rompió la búsqueda. Se regresó la base de `app.js`, `index.html`, `styles.css` y `sw.js` a la versión v21 (`b7551f8 Clean Jamazon workspace and unify client actions`), que sí buscaba bien.

Corrección aplicada encima de v21:

- Al escribir una nueva búsqueda se muestra otra vez el cuadro superior de resultados.
- Al tocar/seleccionar un cliente de la lista:
  - se oculta completamente el cuadro superior de resultados,
  - queda visible solo el cuadro inferior del cliente seleccionado,
  - ese cuadro inferior contiene Llamar, Mensaje, Capturar ubicación y Subir a nube.
- Se mantiene la búsqueda de v21, sin usar la lógica problemática de v22.

APK generado:

```text
D:\SOFTWARES_DREX_YOA\ruta-cliente-pwa\dist-apk\ruta-cliente-release-v23-jamazon-v21-select-hide.apk
```

SHA256:

```text
33b8f2e814c9c9c86d9606a8643811e6f5685939792c0722ef11c1ce3044ed07
```

Verificación técnica:

- `node --check app.js` correcto.
- `assembleRelease` correcto desde `gradlew.bat` de Windows.
- APK contiene `index.html` apuntando a `v=23-jamazon-v21-select-hide`.
- APK contiene la corrección `box.hidden = true` al seleccionar cliente.


## 41. Corrección real búsqueda Jamazon v24 - 2026-09-14

Yoa probó v23 y reportó que seguía sin hacer la búsqueda. Revisión real encontró el fallo: al volver a base v21, `renderJamazonMatches()` llamaba a `searchJamazonRows(query)`, pero esa función no existía en `app.js`, causando error JavaScript al escribir en el buscador.

Corrección v24:

- Se agregó `searchJamazonRows(query)` buscando por número/primera columna y nombre.
- `renderJamazonMatches()` fuerza `jamazonMatches.hidden = false` al renderizar resultados, para que después de seleccionar un cliente el cuadro superior pueda volver a aparecer cuando se haga una nueva búsqueda.
- Se mantiene la corrección anterior: al seleccionar cliente, el cuadro superior se oculta y queda el cuadro inferior operativo.
- Cache/version actualizado a `v24-jamazon-search-fixed`.

Prueba automática con Excel real `/mnt/d/!!turboneta/z Jamazon/0909.xlsx`:

- `TAB0709261001-0` encontró 1 resultado.
- `1001` encontró 1 resultado.
- `yanays` encontró 1 resultado.
- `3` encontró 5 resultados.
- Al seleccionar cliente: resultados ocultos y cuadro seleccionado visible.
- Al buscar de nuevo: resultados vuelven a mostrarse.

APK generado:

```text
D:\SOFTWARES_DREX_YOA\ruta-cliente-pwa\dist-apk\ruta-cliente-release-v24-jamazon-search-fixed.apk
```

SHA256:

```text
adea56257f2f5f2574fc6c33180585203197c472fe08066840217a936d132666
```

## Ruta Cliente/MessPro - búsqueda factura y header fijo v25 - 2026-09-15
Yoa probó v24: la búsqueda ya funcionaba, pero al escribir `01` todavía podía traer coincidencias demasiado amplias tipo `11`. Se corrigió la regla de búsqueda Jamazon: consultas numéricas ya no hacen `includes` general; ahora buscan por coincidencia exacta, por prefijo del número y por los últimos 4 dígitos de la factura antes de `-0`/`-1`. Si varias facturas comparten esos 4 dígitos/prefijo, se muestran todas para seleccionar. También se corrigió el parseo del Excel para respetar encabezados reales (`Factura`, `Ciudad`, etc.) en vez de forzar primera/segunda columna, evitando que `Bauta` apareciera como factura. El título superior se redujo aproximadamente a la mitad y queda fijo arriba junto con los tres puntos al hacer scroll; la barra de pantalla queda fija debajo. El Excel importado queda guardado en localStorage con metadatos de archivo para reabrir la app sin volver a cargarlo; si el teléfono no permite guardarlo, la app muestra aviso. APK: `D:\SOFTWARES_DREX_YOA\ruta-cliente-pwa\dist-apk\ruta-cliente-release-v25-search-sticky-persist.apk`, SHA256 `76f5128420059203522ea42a80daed83fe3a1230f76419eaa7a811157c1883bd`.

## Ruta Cliente/MessPro - ajuste header, municipio y número flexible v26 - 2026-09-15
Yoa probó v25 y reportó: el título quedó demasiado pegado a la barra de hora/batería; al seleccionar cliente se reemplazaba el municipio azul por “Jamazon”; y la búsqueda por número no funcionaba cuando la columna A llevaba encabezado `#`, aunque también puede venir como `No`, `No.` o `numero`. Cambios v26: se bajó ligeramente el header sin recuperar demasiado espacio; al seleccionar cliente el badge azul mantiene el municipio (`jzTownBadge`) y se elimina “Jamazon”; `normalizeJamazonHeader()` reconoce `#`, `No`, `No.`, `numero`, etc. como columna `numero`. Si la columna de número no existe, la app sigue pudiendo buscar por nombre o factura. APK: `D:\SOFTWARES_DREX_YOA\ruta-cliente-pwa\dist-apk\ruta-cliente-release-v26-header-number-town.apk`.

## Ruta Cliente/MessPro - prioridad real columna # y header fixed v27 - 2026-09-15
Yoa probó v26 y reportó que seguía sin buscar correctamente por la columna `#`: al poner `1` salía una orden no correspondiente y otros números no daban coincidencias. También el título dejó de quedarse fijo al hacer scroll. Cambios v27: la búsqueda numérica ahora da prioridad real a la columna `numero/#`; si existe coincidencia exacta de número, devuelve esa antes que prefijos/facturas. La factura ya no se busca por prefijo corto: solo entra por factura exacta o por sus 4 últimos dígitos completos antes de `-0/-1`. El header principal pasó de `sticky` a `fixed`, con padding superior del contenido para que permanezca visible al hacer scroll. Nota técnica: los Excel que fueron cargados y guardados con v26 pudieron perder la columna `#` en localStorage porque esa versión no la reconocía; para reparar ese Excel concreto en v27 hay que importarlo una vez nuevamente. APK: `D:\SOFTWARES_DREX_YOA\ruta-cliente-pwa\dist-apk\ruta-cliente-release-v27-fixed-header-number-priority.apk`.

## Ruta Cliente - múltiples Excel y filtro por municipio v28 - 2026-09-15
Yoa aclaró que todo lo implementado dentro de Ruta Cliente v27+ pertenece a Ruta Cliente y no debe separarse; las apps separadas MessPro/JamazonCall son las que se desconectan de nube. Se desconectó Supabase en el lab separado `D:\SOFTWARES_DREX_YOA\jamazonCall-rutaCliente-lab` y se generó APK debug desconectada `dist-apk\messpro-jamazoncall-cloud-disconnected-debug.apk` en ese lab.

Para Ruta Cliente se agregó flujo para compañeros que no organizan la tabla: el selector de Excel ahora permite cargar varios archivos a la vez (`multiple`) y combina las hojas/archivos en una sola base local. En la pantalla Jamazon/Ruta Cliente se agregó un campo `Municipio` al lado del campo `Buscar`; el filtro acepta varios municipios separados por coma o punto y coma. La búsqueda se ejecuta dentro de las filas filtradas por municipio y sigue soportando nombre/factura/número. APK: `D:\SOFTWARES_DREX_YOA\ruta-cliente-pwa\dist-apk\ruta-cliente-release-v28-multi-excel-town-filter.apk`.

## Ruta Cliente - selector de municipios v29 - 2026-09-15
Yoa observó que escribir municipios manualmente podía enredar a sus compañeros. Se agregó selector/autocompletado de municipios para Habana, Artemisa y Mayabeque en el filtro Municipio. El campo Municipio sigue editable, pero ahora incluye desplegable `Agregar municipio...`; al seleccionar uno, se agrega automáticamente al campo separado con `;`, evitando errores de escritura y permitiendo filtrar por varios municipios. Se mantuvo el datalist/autocompletado como apoyo adicional. APK: `D:\SOFTWARES_DREX_YOA\ruta-cliente-pwa\dist-apk\ruta-cliente-release-v29-town-autocomplete.apk`.

## Ruta Cliente v29 - cierre automático de mensaje global y handoff - 2026-09-15
Yoa pidió mantener el cambio dentro de la misma versión v29: el cuadro `Mensaje global` se abre/cierra tocando el nombre, pero ahora también se contrae automáticamente al tocar fuera del cuadro. Se agregó listener `pointerdown` que cierra `.jamazon-message-box[open]` si el toque ocurre fuera. Se recompiló y se sobrescribió la APK v29: `D:\SOFTWARES_DREX_YOA\ruta-cliente-pwa\dist-apk\ruta-cliente-release-v29-town-autocomplete.apk`.

Estado para retomar: Ruta Cliente v29 contiene carga múltiple de Excel, filtro Municipio con selector/desplegable Habana-Artemisa-Mayabeque, búsqueda dentro del municipio por nombre/factura/número, header fixed, Excel persistente, nube activa solo en Ruta Cliente con campos mínimos (`id`, `nombre_completo`, `telefono`, `descripcion`, `latitud`, `longitud`). El lab separado MessPro/JamazonCall quedó con nube desconectada. No cambiar nada ya aceptado dentro de Ruta Cliente sin indicación de Yoa.

## Ruta Cliente v29 - persistencia de municipios seleccionados - 2026-09-15 noche
Yoa pidió que los municipios seleccionados se mantengan igual que la tabla aunque se cierre la app. Se agregó persistencia en `localStorage` con clave `messpro.jamazon.townFilter.v1`: al abrir Ruta Cliente se restaura el campo Municipio; al escribir o seleccionar municipio se guarda automáticamente. Se recompiló y sobrescribió la misma APK v29: `D:\SOFTWARES_DREX_YOA\ruta-cliente-pwa\dist-apk\ruta-cliente-release-v29-town-autocomplete.apk`.

## Ruta Cliente v29 - contador SMS y ajuste tres puntos - 2026-09-15 noche
Yoa pidió un número encima del texto del mensaje global indicando cuántos mensajes consume el texto para no pasarse del límite de un mensaje, y bajar un poco los tres puntos porque chocaban con el porcentaje de batería. Se agregó `jzSmsCounter` sobre el textarea de Mensaje global. Calcula segmentos SMS con límite GSM-7 160/153 y Unicode 70/67, mostrando por ejemplo `1 mensaje · 120/160 caracteres` o `2 mensajes · ...`; se marca en amarillo si pasa de 1 mensaje. También se bajó `.top-menu-btn` de `12px` a `calc(20px + safe-area)` para separarlo de la batería. Se recompiló y sobrescribió la misma APK v29: `D:\SOFTWARES_DREX_YOA\ruta-cliente-pwa\dist-apk\ruta-cliente-release-v29-town-autocomplete.apk`.

## Ruta Cliente v30 - icono nuevo - 2026-09-15 noche
Yoa pidió un icono más acorde a Ruta Cliente, sencillo como el anterior, con colores de la app y forma alineada al objetivo. Se creó icono nuevo vectorial/PNG con fondo oscuro premium, ruta curva azul-violeta-rosa, punto de salida/cliente y pin central. Se actualizaron `icons/icon.svg`, `icons/icon-192.png`, `icons/icon-512.png` y los recursos Android `mipmap-*` del launcher. Desde este cambio se retomó el consecutivo de versiones: v30. Se actualizó cache busting a `v30-icon-refresh` y se generó APK: `D:\SOFTWARES_DREX_YOA\ruta-cliente-pwa\dist-apk\ruta-cliente-release-v30-new-icon.apk`.

## Ruta Cliente v31 - icono propuesta 4 elegida - 2026-09-15 noche
Yoa revisó las 5 propuestas de icono y eligió la número 4. Se aplicó como icono final: lupa/ruta con pin pequeño, sin la raya inferior que no gustaba, manteniendo colores azul/violeta/rosa y fondo oscuro. Se actualizaron `icons/icon.svg`, `icons/icon-192.png`, `icons/icon-512.png` y todos los launcher PNG Android. Cache busting actualizado a `v31-icon-proposal-4`. APK: `D:\SOFTWARES_DREX_YOA\ruta-cliente-pwa\dist-apk\ruta-cliente-release-v31-icon-4.apk`.
