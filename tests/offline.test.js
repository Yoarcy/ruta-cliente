const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const crypto = require('node:crypto');
const code = fs.readFileSync('app.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
const KEY = 'messpro.jamazon.pendingCloud.v1';
const TOWN = 'messpro.jamazon.townFilter.v1';
const DATASETS = 'messpro.jamazon.datasets.v2';
const REPORT = 'rutaCliente.reportOrders.v1';
const SMS_QUEUE = 'messpro.jamazon.smsQueue.v1';
const OWNER = 'rutaCliente.ownerSession.v1';
const androidMain = fs.readFileSync('android/app/src/main/java/com/drex/rutacliente/MainActivity.java', 'utf8');
const androidManifest = fs.readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8');

function boot(store = new Map()) {
  const elements = new Map([...html.matchAll(/id="([^"]+)"/g)].map(([, id]) => [id, {
    value: '', textContent: '', innerHTML: '', dataset: {}, hidden: false, listeners: {},
    addEventListener(n, f) { this.listeners[n] = f; }, classList: { toggle() {} },
    reset() {}, focus() {}, close() {}, showModal() {}, play: async () => {},
  }]));
  const events = {};
  const context = vm.createContext({
    document: { getElementById: id => elements.get(id) || null, querySelectorAll: () => [], querySelector: () => null, hidden: false, visibilityState: 'visible', addEventListener(n, f) { events[`doc:${n}`] = f; } },
    localStorage: { getItem: k => store.get(k) ?? null, setItem(k, v) { store.set(k, v); }, removeItem: k => store.delete(k) },
    navigator: { onLine: false }, window: { addEventListener(n, f) { events[n] = f; } },
    crypto, AbortController, console: { error() {}, info() {} }, setTimeout: () => 1, clearTimeout() {}, setInterval() {},
    requestAnimationFrame: () => 1, cancelAnimationFrame() {}, confirm: () => true,
    fetch: async () => { throw Error('offline'); },
  });
  vm.runInContext(code, context);
  return { c: context, store, elements, events, run: source => vm.runInContext(source, context) };
}
const sample = (id = 'a') => ({ id, fullName: 'Cliente Playa', phone: '555', identity: '555', latitude: 23.1, longitude: -82.4, description: 'Portal azul' });

test('municipios manuales, múltiples y vacíos sobreviven reapertura', () => {
  const b = boot();
  b.elements.get('jamazonTownFilter').value = 'Playa'; b.run("handleJamazonTownInput({target:$('jamazonTownFilter')})");
  assert.equal(boot(b.store).elements.get('jamazonTownFilter').value, 'Playa; ');
  b.elements.get('jamazonTownSelect').value = 'Bauta'; b.run("handleJamazonTownSelect({target:$('jamazonTownSelect')})");
  assert.equal(boot(b.store).elements.get('jamazonTownFilter').value, 'Playa; Bauta; ');
  b.elements.get('jamazonTownFilter').value = ''; b.run("handleJamazonTownInput({target:$('jamazonTownFilter')})");
  assert.equal(b.store.get(TOWN), ''); assert.equal(boot(b.store).elements.get('jamazonTownFilter').value, '');
});

test('nuevo cliente queda pendiente offline, se busca y desaparece del teléfono al subir', async () => {
  const b = boot();
  for (const [id, value] of Object.entries({ fullName: 'Cliente Playa', identity: '555', latitude: '23.1', longitude: '-82.4', description: 'Portal azul' })) b.elements.get(id).value = value;
  await b.run('saveClient({preventDefault(){}})'); assert.equal(JSON.parse(b.store.get(KEY)).length, 1);
  const reopened = boot(b.store); reopened.elements.get('searchInput').value = 'Playa'; await reopened.run('searchClients()'); assert.match(reopened.elements.get('results').innerHTML, /Portal azul/);
  let calls = 0; reopened.c.navigator.onLine = true;
  reopened.c.fetch = async (url, options = {}) => {
    if (options.method !== 'POST') return { ok: true, json: async () => [] };
    calls++; assert.doesNotMatch(url, /on_conflict/); assert.equal(JSON.parse(options.body).telefono, '555'); return { ok: true, status: 201 };
  };
  await reopened.run('flushJamazonPendingCloud()'); assert.equal(calls, 1); assert.equal(JSON.parse(b.store.get(KEY)).length, 0); assert.equal(reopened.run('loadClients().length'), 0);
});

test('caché histórica completa se elimina y nunca se restaura', () => {
  const store = new Map([['rutaCliente.clients.v1', JSON.stringify([sample('old')])], [KEY, JSON.stringify([sample('pending')])]]);
  const b = boot(store); assert.equal(store.has('rutaCliente.clients.v1'), false); assert.equal(b.run('loadClients().length'), 1); assert.equal(b.run('loadClients()[0].id'), 'pending');
});

test('búsqueda usa Supabase en línea sin guardar copia completa para offline', async () => {
  const b = boot(); b.c.navigator.onLine = true;
  b.c.fetch = async url => { assert.match(url, /telefono\.ilike/); return { ok: true, json: async () => [{ id: 'cloud', nombre_completo: 'Cliente Nube', telefono: '222', latitud: 1, longitud: 2 }] }; };
  b.elements.get('searchInput').value = '222'; await b.run('searchClients()'); assert.match(b.elements.get('results').innerHTML, /Cliente Nube/);
  const reopened = boot(b.store); reopened.elements.get('searchInput').value = '222'; await reopened.run('searchClients()'); assert.doesNotMatch(reopened.elements.get('results').innerHTML, /Cliente Nube/);
});

test('fallos conservan UUID y un conflicto duplicado se informa sin reinsertar', async () => {
  const b = boot(); b.c.item = sample(); b.run('queueClient(item)'); b.c.navigator.onLine = true; const ids = [];
  b.c.fetch = async (u, o = {}) => { if (o.method !== 'POST') return { ok: true, json: async () => [] }; ids.push(JSON.parse(o.body).id); throw Error('response lost'); };
  await b.run('flushJamazonPendingCloud()'); assert.equal(JSON.parse(b.store.get(KEY)).length, 1);
  b.c.fetch = async (u, o = {}) => { if (o.method !== 'POST') return { ok: true, json: async () => [] }; ids.push(JSON.parse(o.body).id); return { ok: false, status: 409, text: async () => 'duplicate key' }; };
  const result = await b.run('flushJamazonPendingCloud()');
  assert.deepEqual(ids, ['a', 'a']); assert.equal(JSON.parse(b.store.get(KEY)).length, 0); assert.equal(result.duplicates.length, 1);
});

test('edición durante un envío pendiente no pierde la versión nueva', async () => {
  const b = boot(); b.c.item = sample(); b.run('queueClient(item)'); b.c.navigator.onLine = true; let release;
  b.c.fetch = (u, o = {}) => o.method === 'POST' ? new Promise(resolve => { release = resolve; }) : Promise.resolve({ ok: true, json: async () => [] });
  const first = b.run('flushJamazonPendingCloud()');
  await new Promise((resolve) => setImmediate(resolve));
  b.c.item = { ...sample(), latitude: 24 }; b.run('queueClient(item)'); release({ ok: true, status: 201 }); await first;
  assert.equal(JSON.parse(b.store.get(KEY))[0].latitude, 24);
});

test('subida inmediata bloquea cliente repetido y explica el motivo', async () => {
  const b = boot(); b.c.navigator.onLine = true; let posts = 0;
  for (const [id, value] of Object.entries({ fullName: 'Ana Pérez', identity: '555', latitude: '23.1', longitude: '-82.4' })) b.elements.get(id).value = value;
  b.c.fetch = async (url, options = {}) => {
    if (options.method === 'HEAD') return { ok: true, headers: { get: () => '0/1' } };
    if (options.method === 'POST') { posts++; return { ok: true, status: 201 }; }
    return { ok: true, json: async () => [{ id: 'cloud', nombre_completo: 'Ana Pérez', telefono: '555' }] };
  };
  await b.run('saveClient({preventDefault(){}})');
  assert.equal(posts, 0); assert.equal(JSON.parse(b.store.get(KEY)).length, 0);
  assert.equal(b.elements.get('dialogTitle').textContent, 'Clientes repetidos no subidos');
  assert.match(b.elements.get('dialogText').textContent, /Ana Pérez: ya existe en Supabase con el mismo nombre y teléfono/);
});

test('menú rápido agrupa nombres repetidos y no los sube', async () => {
  const b = boot(); b.c.navigator.onLine = true; let posts = 0;
  b.run("queueClient({id:'a',fullName:'Ana',phone:'111'});queueClient({id:'b',fullName:'Luis',phone:'222'})");
  b.c.fetch = async (url, options = {}) => {
    if (options.method === 'HEAD') return { ok: true, headers: { get: () => '0/2' } };
    if (options.method === 'POST') { posts++; return { ok: true, status: 201 }; }
    return { ok: true, json: async () => [{ id: 'x', nombre_completo: 'Ana', telefono: '111' }, { id: 'y', nombre_completo: 'Luis', telefono: '222' }] };
  };
  await b.elements.get('syncPendingBtn').listeners.click();
  assert.equal(posts, 0); assert.equal(JSON.parse(b.store.get(KEY)).length, 0);
  assert.equal(b.elements.get('dialogTitle').textContent, 'Clientes repetidos no subidos');
  assert.match(b.elements.get('dialogText').textContent, /Ana:/); assert.match(b.elements.get('dialogText').textContent, /Luis:/);
});

test('borrar requiere propietario y usa su token autenticado', async () => {
  const b = boot(); b.c.item = sample(); b.run('clients=[item]'); await b.run("deleteClient('a')"); assert.equal(b.run('clients.length'), 1);
  const session = { access_token: 'owner-token', refresh_token: 'r', expires_at: 9999999999, user: { email: 'owner@test' } };
  const secured = boot(new Map([[OWNER, JSON.stringify(session)]])); secured.c.navigator.onLine = true; secured.c.item = sample(); secured.run('clients=[item]');
  secured.c.fetch = async (url, options) => { assert.equal(options.method, 'DELETE'); assert.equal(options.headers.Authorization, 'Bearer owner-token'); return { ok: true }; };
  await secured.run("deleteClient('a')"); assert.equal(secured.run('clients.length'), 0);
});

test('varias tablas Jamazon persisten y quitar una conserva las demás', () => {
  const b = boot();
  b.run("jamazonDatasets=[{id:'habana',name:'Habana.xlsx',rows:[{nombre:'A'}]},{id:'combos',name:'Combos.xlsx',rows:[{nombre:'B'},{nombre:'C'}]}];jamazonRows=flattenJamazonDatasets();persistJamazonRows()");
  const reopened = boot(b.store); assert.equal(reopened.run('jamazonDatasets.length'), 2); assert.equal(reopened.run('jamazonRows.length'), 3);
  reopened.run("jamazonDatasets=jamazonDatasets.filter(x=>x.id!=='habana');jamazonRows=flattenJamazonDatasets();persistJamazonRows()");
  assert.equal(JSON.parse(b.store.get(DATASETS)).length, 1); assert.equal(JSON.parse(b.store.get(DATASETS))[0].name, 'Combos.xlsx');
});

test('Jamazon separa la gestión de tablas y conserva selector manual múltiple', () => {
  assert.match(html, /id="tables"/);
  assert.match(html, /data-go="tables"/);
  assert.match(html, /id="jamazonExcel"[^>]*multiple/);
  assert.match(html, />Seleccionar uno o varios archivos<\/label>/);
  assert.doesNotMatch(html, /Actualizar lista|Buscar archivos en otra ubicación/);
  assert.doesNotMatch(html, /Elegir Excel descargado/);
  assert.equal((html.match(/for="jamazonExcel"/g) || []).length, 1);
});

test('orden fuera de los municipios seleccionados no se muestra y avisa dónde está', () => {
  const b = boot();
  b.run("jamazonRows=[{numero:'2',id_excel:'TAB-2',municipio:'Caimito',nombre:'Eva'},{numero:'3',id_excel:'TAB-3',municipio:'Caimito',nombre:'Hilda'}]");
  b.elements.get('jamazonTownFilter').value = 'Mariel; Bahía Honda; ';
  b.elements.get('jamazonSearch').value = '2';
  b.run('renderJamazonMatches()');
  assert.doesNotMatch(b.elements.get('jamazonMatches').innerHTML, /TAB-2/);
  assert.match(b.elements.get('jamazonMatches').innerHTML, /no está comprendida/);
  assert.equal(b.elements.get('dialogTitle').textContent, 'Municipio no seleccionado');
  assert.match(b.elements.get('dialogText').textContent, /Caimito/);
  b.elements.get('jamazonTownFilter').value = 'Caimito; ';
  b.run('renderJamazonMatches()');
  assert.match(b.elements.get('jamazonMatches').innerHTML, /TAB-2/);
});

test('limpiar municipios pide confirmación y conserva la búsqueda', () => {
  const b = boot();
  b.elements.get('jamazonTownFilter').value = 'Mariel; Caimito; ';
  b.elements.get('jamazonSearch').value = '2';
  b.run('requestClearJamazonTowns()');
  assert.equal(b.elements.get('dialogTitle').textContent, 'Limpiar municipios');
  assert.equal(b.elements.get('dialogAction').dataset.action, 'clear-jamazon-towns');
  b.elements.get('dialogAction').listeners.click();
  assert.equal(b.elements.get('jamazonTownFilter').value, '');
  assert.equal(b.store.get(TOWN), '');
  assert.equal(b.elements.get('jamazonSearch').value, '2');
});

test('Android recibe Excel compartidos desde WhatsApp', () => {
  assert.match(androidManifest, /android\.intent\.action\.SEND/);
  assert.doesNotMatch(androidManifest, /android\.intent\.action\.VIEW/);
  assert.match(androidManifest, /spreadsheetml\.sheet/);
  assert.match(androidManifest, /application\/octet-stream/);
  assert.match(androidMain, /consumeSharedExcel/);
  assert.match(androidMain, /EXTRA_STREAM/);
  assert.match(androidMain, /ACTION_SEND_MULTIPLE\.equals/);
  assert.doesNotMatch(androidMain, /Intent\.ACTION_VIEW/);
  assert.match(code, /importSharedExcelFromAndroid/);
});

test('Android recuerda carpeta, ordena por fecha y carga selección múltiple', () => {
  assert.match(androidMain, /ACTION_OPEN_DOCUMENT_TREE/);
  assert.match(androidMain, /takePersistableUriPermission/);
  assert.match(androidMain, /EXCEL_FOLDER_KEY/);
  assert.match(androidMain, /found\.sort\(\(a, b\) -> Long\.compare\(b\.optLong\("modified"\)/);
  assert.match(androidMain, /readExcelFiles/);
  assert.match(code, /selectedExcelFolderFiles/);
  assert.match(code, /loadSelectedExcelFiles/);
  assert.match(html, /Seleccionar todos/);
});

test('Jamazon guarda ficha y GPS antes de intentar la red', async () => {
  const b = boot(); b.run("jamazonDatasets=[{id:'x',name:'X.xlsx',rows:[]}];jamazonSelected={_datasetId:'x',nombre:'Excel Playa',telefono:'123',latitud:23,longitud:-82};jamazonRows=[jamazonSelected]");
  b.elements.get('cloudDescriptionText').value = 'Esquina'; await b.run('uploadJamazonToCloudAfterDescription()'); const first = JSON.parse(b.store.get(KEY))[0];
  assert.equal(first.description, 'Esquina'); assert.equal(first.phone, '123'); assert.equal(first.latitude, 23);
});

test('reporte extrae code del QR JSON, cruza Factura exacta y conserva orden', () => {
  const b = boot();
  b.run("jamazonRows=[{id_excel:'TAB1712261048-0',municipio:'Playa',nombre:'Ana',direccion:'Calle 1',telefono:'051234',peso:'10.5'},{id_excel:'TAB999-1',municipio:'Bauta',nombre:'Luis',direccion:'Calle 2',telefono:'055555',peso:'8'}]");
  b.run(`addReportCode('${JSON.stringify({ code: 'TAB1712261048-0', _id: 'ignorado' }).replace(/'/g, "\\'")}');addReportCode('TAB999-1')`);
  const saved = JSON.parse(b.store.get(REPORT)); assert.equal(saved.length, 2); assert.equal(saved[0].factura, 'TAB1712261048-0'); assert.equal(saved[0].telefono, '051234');
  const reopened = boot(b.store); reopened.elements.get('reportDriver').value = 'Entregas Yoa'; const text = reopened.run('buildWhatsAppReportText()');
  assert.match(text, /^Entregas Yoa\nTAB1712261048-0 \| Playa/); assert.ok(text.indexOf('TAB1712261048-0 | Playa') < text.indexOf('TAB999-1 | Bauta'));
  assert.doesNotMatch(text, /REPORTE DE ENTREGAS|Factura \| Ciudad|#|Ana|Calle|051234|Total entregadas/);
});

test('reporte permite encabezado multilínea y separa pendientes al final', () => {
  assert.match(html, /<textarea id="reportDriver"[^>]*rows="7"/);
  assert.match(html, /Nombre:&#10;Fecha:&#10;Chapa:/);
  const b = boot();
  b.run("reportOrders=[{code:'TAB-1',factura:'TAB-1',ciudad:'Playa',pending:true},{code:'TAB-2',factura:'TAB-2',ciudad:'Bauta',pending:false}]");
  b.elements.get('reportDriver').value = 'Nombre: Yoa\nFecha: 20/12\nChapa: A123';
  const text = b.run('buildWhatsAppReportText()');
  assert.equal(text, 'Nombre: Yoa\nFecha: 20/12\nChapa: A123\nTAB-2 | Bauta\n\nPENDIENTE\nTAB-1 | Playa');
  b.run('renderReportOrders()');
  assert.match(b.elements.get('reportOrders').innerHTML, /report-row-pending/);
  assert.match(b.elements.get('reportOrders').innerHTML, /PENDIENTE/);
  assert.ok(b.elements.get('reportOrders').innerHTML.indexOf('TAB-2') < b.elements.get('reportOrders').innerHTML.indexOf('TAB-1'));
  b.run('toggleReportPending(0)');
  assert.equal(JSON.parse(b.store.get(REPORT))[0].pending, false);
});

test('reporte elimina copia completa y prepara Excel reutilizable por Jamazon', () => {
  assert.doesNotMatch(html, /id="copyReportBtn"/);
  assert.match(html, /Compartir por WhatsApp/);
  assert.match(code, /Encabezado obligatorio/);
  assert.match(code, /RutaClienteAndroid\.shareToWhatsApp\(text\)/);
  assert.doesNotMatch(code, /writeReportClipboard|navigator\.clipboard/);
  assert.match(androidMain, /public void shareToWhatsApp\(String text\)/);
  assert.match(androidMain, /share\.setPackage\("com\.whatsapp"\)/);
  assert.match(androidMain, /Intent\.EXTRA_TEXT/);
  assert.match(html, /Crear Excel y cargar en Jamazon/);
  assert.match(androidMain, /ACTION_CREATE_DOCUMENT/);
  assert.match(androidMain, /saveExcelFile/);
  const b = boot();
  b.run("reportOrders=[{code:'TAB-1',factura:'TAB-1',ciudad:'Playa',nombre:'Ana',direccion:'Calle 1',telefono:'051234',peso:'10.5'},{code:'TAB-2',factura:'TAB-2',ciudad:'Bauta',nombre:'Luis'}]");
  b.run("shareReport()");
  assert.equal(b.elements.get('dialogTitle').textContent, 'Encabezado obligatorio');
  assert.equal(b.elements.get('messageDialog').dataset.focusTarget, 'reportDriver');
  let sharedText = '';
  b.c.window.RutaClienteAndroid = { shareToWhatsApp: (text) => { sharedText = text; } };
  b.elements.get('reportDriver').value = 'Ruta de Yoa';
  b.run("shareReport()");
  assert.equal(sharedText, 'Ruta de Yoa\nTAB-1 | Playa\nTAB-2 | Bauta');
  const parsed = b.run("JSON.stringify(parseJamazonRows(buildReportExcelRows(),'Reporte.xlsx'))");
  const row = JSON.parse(parsed)[0];
  assert.equal(row.id_excel, 'TAB-1'); assert.equal(row.municipio, 'Playa'); assert.equal(row.nombre, 'Ana');
  assert.equal(row.direccion, 'Calle 1'); assert.equal(row.telefono, '051234'); assert.equal(row.peso, '10.5');
  b.run("addExportedReportToJamazon('Reporte.xlsx')");
  assert.equal(b.run('jamazonDatasets.length'), 1);
  assert.equal(b.run('jamazonRows[0].id_excel'), 'TAB-1');
  assert.equal(b.run('jamazonRows[0].numero'), '1');
  assert.equal(b.run('jamazonRows[1].numero'), '2');
});

test('crear Excel bloquea duplicados, confirma cambios y limpia tablas generales', () => {
  const b = boot();
  b.c.XLSX = {};
  b.run("reportOrders=[{code:'TAB-1',factura:'TAB-1',ciudad:'Playa',nombre:'Ana',pending:false}]");
  b.run('requestReportExport()');
  assert.equal(b.elements.get('dialogTitle').textContent, 'Preparar tabla de entregas');
  assert.equal(b.elements.get('dialogAction').textContent, 'OK');
  assert.equal(b.elements.get('dialogClose').textContent, 'Atrás');
  const signature = b.run('reportExportSignature()');
  b.store.set('rutaCliente.reportExport.v1', JSON.stringify({ fileName: 'reporte-entregas-1.xlsx', signature }));
  b.run('requestReportExport()');
  assert.equal(b.elements.get('dialogTitle').textContent, 'Tabla ya creada');
  b.run("reportOrders.push({code:'TAB-2',factura:'TAB-2',ciudad:'Bauta',pending:true})");
  b.run('requestReportExport()');
  assert.equal(b.elements.get('dialogTitle').textContent, 'La tabla tiene cambios');
  assert.equal(b.elements.get('dialogAction').textContent, 'Sí');
  assert.equal(b.elements.get('dialogClose').textContent, 'No');
  b.run("jamazonDatasets=[{id:'general',hasConsecutiveField:false,rows:[{numero:''}]},{id:'personal',hasConsecutiveField:true,rows:[{numero:'1'}]}];removeGeneralJamazonDatasets()");
  assert.equal(b.run('jamazonDatasets.length'), 1);
  assert.equal(b.run('jamazonDatasets[0].id'), 'personal');
});

test('tabla importada ya manipulada conserva el consecutivo escrito por el usuario', () => {
  const b = boot();
  const parsed = JSON.parse(b.run("JSON.stringify(parseJamazonRows([['#','Factura','Ciudad','Nombre del destinatario'],['37','TAB-37','Caimito','Ana']], 'Manual.xlsx'))"));
  assert.equal(parsed[0].numero, '37');
  assert.equal(parsed[0].id_excel, 'TAB-37');
});

test('mensaje global exige tablas personales con campo consecutivo', () => {
  const b = boot();
  b.run("jamazonDatasets=[{id:'general',name:'Todos.xlsx',hasConsecutiveField:false,rows:[{numero:'',telefono:'555'}]}];jamazonRows=flattenJamazonDatasets()");
  const checkbox = b.elements.get('jzMessageAll');
  checkbox.checked = true;
  b.run("handleJamazonGlobalMessageToggle({target:$('jzMessageAll')})");
  assert.equal(checkbox.checked, false);
  assert.equal(b.elements.get('dialogTitle').textContent, 'Mensaje global no disponible');
  assert.equal(b.elements.get('dialogText').textContent, 'esta opción es solo para tablas que solo contengan tus entregas, no las de todos los choferes');
  b.run("jamazonDatasets=[{id:'mias',name:'Mis entregas.xlsx',hasConsecutiveField:true,rows:[{numero:'1',telefono:'555'}]}];jamazonRows=flattenJamazonDatasets()");
  checkbox.checked = true;
  b.run("handleJamazonGlobalMessageToggle({target:$('jzMessageAll')})");
  assert.equal(checkbox.checked, true);
});

test('cancelar los mensajes globales pendientes elimina la cola y el aviso no reaparece', () => {
  const store = new Map([[SMS_QUEUE, JSON.stringify({ phones: ['111', '222'], text: 'Hola', index: 1, active: true })]]);
  const b = boot(store);
  let prompts = 0;
  b.c.confirm = () => { prompts += 1; return false; };
  b.run('continueJamazonSmsQueue()');
  assert.equal(store.has(SMS_QUEUE), false);
  assert.equal(b.elements.get('dialogTitle').textContent, 'Envío masivo cancelado');
  b.run('continueJamazonSmsQueue()');
  assert.equal(prompts, 1);
});

test('reporte sustituye todo con la tabla consecutiva elegida y respeta su orden', () => {
  assert.match(html, /id="reportDatasetSelect"/);
  assert.match(html, /id="replaceReportDatasetBtn"/);
  assert.ok(html.indexOf('id="clearReportBtn"') < html.indexOf('id="reportDatasetSelect"'));
  const b = boot();
  b.run("jamazonDatasets=[{id:'general',name:'General.xlsx',hasConsecutiveField:false,rows:[{id_excel:'TODOS'}]},{id:'personal',name:'Mis entregas.xlsx',hasConsecutiveField:true,rows:[{numero:'2',id_excel:'TAB-2',municipio:'Bauta',nombre:'Luis',estado:'Pendiente'},{numero:'1',id_excel:'TAB-1',municipio:'Playa',nombre:'Ana',estado:'Entregada'}]}];jamazonRows=flattenJamazonDatasets();reportOrders=[{code:'VIEJA',factura:'VIEJA'}];refreshReportDatasetOptions()");
  b.elements.get('reportDatasetSelect').value = 'personal';
  b.run('requestReplaceReportFromDataset()');
  assert.equal(b.elements.get('dialogTitle').textContent, 'Sustituir reporte');
  assert.equal(b.elements.get('dialogAction').dataset.action, 'replace-report-orders');
  b.elements.get('dialogAction').listeners.click();
  const report = JSON.parse(b.store.get(REPORT));
  assert.equal(report.length, 2);
  assert.equal(report[0].factura, 'TAB-1');
  assert.equal(report[1].factura, 'TAB-2');
  assert.equal(report[1].pending, true);
  assert.equal(b.run('jamazonDatasets.length'), 2);
});

test('tabla del reporte permanece contraída y el encabezado alterna su estado', () => {
  assert.match(html, /<details id="reportDataDetails" class="report-data-details">/);
  assert.match(html, /<summary id="reportDataSummary">Ver datos<\/summary>/);
  assert.doesNotMatch(html, /<details id="reportDataDetails"[^>]*\sopen/);
  assert.match(code, /event\.target\.open \? 'Ocultar datos' : 'Ver datos'/);
});

test('reporte no incrementa por duplicado, inexistente o datos contradictorios', () => {
  const b = boot();
  b.run("jamazonRows=[{id_excel:'OK-0',municipio:'Playa',nombre:'Ana'},{id_excel:'CONTRA-0',municipio:'Playa',nombre:'Uno'},{id_excel:'CONTRA-0',municipio:'Bauta',nombre:'Dos'}]");
  assert.equal(b.run("addReportCode('OK-0')"), true);
  assert.equal(b.run("addReportCode('OK-0')"), false);
  assert.equal(b.run("addReportCode('NO-0')"), false);
  assert.equal(b.run("addReportCode('CONTRA-0')"), false);
  assert.equal(JSON.parse(b.store.get(REPORT)).length, 1);
  assert.match(b.elements.get('qrStatus').textContent, /contradictorios/);
});

test('almacenamiento lleno no anuncia éxito ni limpia formulario', async () => {
  const b = boot(); for (const [id, value] of Object.entries({ fullName: 'Cliente Playa', latitude: '23', longitude: '-82' })) b.elements.get(id).value = value;
  b.c.localStorage.setItem = () => { throw Error('quota'); }; await b.run('saveClient({preventDefault(){}})'); assert.equal(b.elements.get('dialogTitle').textContent, 'No se pudo guardar'); assert.equal(b.elements.get('fullName').value, 'Cliente Playa');
});
