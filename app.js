const STORAGE_KEY = 'rutaCliente.clients.v1';
const JAMAZON_PENDING_KEY = 'messpro.jamazon.pendingCloud.v1';
const SUPABASE_URL = 'https://tlhtudtxygfagpenghbo.supabase.co';
const SUPABASE_KEY = 'sb_publishable_YucTepmrIvv3UcJUOZ5yOg_o5ijeQjZ';
const SUPABASE_TABLE = 'clientes';
const OWNER_SESSION_KEY = 'rutaCliente.ownerSession.v1';
const REPORT_KEY = 'rutaCliente.reportOrders.v1';
const REPORT_DRIVER_KEY = 'rutaCliente.reportDriver.v1';
const REPORT_EXPORT_KEY = 'rutaCliente.reportExport.v1';
const JAMAZON_SMS_QUEUE_KEY = 'messpro.jamazon.smsQueue.v1';
const $ = (id) => document.getElementById(id);
let clients = loadClients();
let cloudClientCount = 0;
let ownerSession = loadOwnerSession();
let cloudReady = Boolean(SUPABASE_URL && SUPABASE_KEY);
let searchTimer = null;
let lastCloudSyncError = '';

const screens = document.querySelectorAll('.screen');
document.querySelectorAll('[data-go]').forEach((btn) => btn.addEventListener('click', () => showScreen(btn.dataset.go)));
$('gpsBtn')?.addEventListener('click', captureGps);
$('clientForm')?.addEventListener('submit', saveClient);
$('clearFormBtn')?.addEventListener('click', clearForm);
$('searchInput').addEventListener('input', scheduleSearch);
document.addEventListener('click', (event) => {
  const btn = event.target.closest('.mapsme-btn');
  if (!btn) return;
  event.preventDefault();
  openMapsMe(btn.dataset.clientId);
});
$('dialogClose').addEventListener('click', () => $('messageDialog').close());
$('messageDialog')?.addEventListener('close', (event) => {
  const focusTarget = event.target.dataset.focusTarget;
  delete event.target.dataset.focusTarget;
  if (focusTarget) setTimeout(() => $(focusTarget)?.focus(), 80);
});
$('dialogAction')?.addEventListener('click', () => {
  const action = $('dialogAction').dataset.action;
  $('messageDialog').close();
  if (action === 'app-settings') openAppSettings();
  if (action === 'location-settings') openLocationSettings();
  if (action === 'clear-jamazon-towns') clearJamazonTowns();
  if (action === 'create-report-table') exportReportXlsx();
  if (action === 'overwrite-report-table') requestReportTableCleanup(true);
  if (action === 'replace-report-orders') replaceReportFromSelectedDataset();
});
$('topMenuBtn')?.addEventListener('click', () => $('topMenuDialog').showModal());
$('topMenuClose')?.addEventListener('click', () => $('topMenuDialog').close());
$('cloudDescriptionCancel')?.addEventListener('click', () => $('cloudDescriptionDialog').close());
$('cloudDescriptionSave')?.addEventListener('click', uploadJamazonToCloudAfterDescription);
$('ownerAccessBtn')?.addEventListener('click', handleOwnerAccess);
$('ownerLoginCancel')?.addEventListener('click', () => $('ownerLoginDialog').close());
$('ownerLoginForm')?.addEventListener('submit', ownerLogin);

refreshStats();
renderResults();
loadCloudSummary();

function showScreen(id) {
  screens.forEach((screen) => screen.classList.toggle('active', screen.id === id));
  if (id === 'search') setTimeout(() => $('searchInput').focus(), 80);
  if (id === 'tables') void renderExcelFolder();
  if (id !== 'report') stopQrScanner();
}

function loadClients() {
  // Supabase is the database. The phone only retains unsent new clients.
  try { localStorage.removeItem(STORAGE_KEY); } catch {}
  return loadJamazonPendingCloud().filter((item) => !item._deleted);
}
function mergeClientCache(base, updates) {
  const map = new Map(base.map(client => [client.id, client]));
  for (const client of updates) {
    if (client._deleted) map.delete(client.id);
    else map.set(client.id, client);
  }
  return [...map.values()];
}
// Write the outbox BEFORE any network request. It is also a recovery copy.
function queueClient(client) {
  const entry = { ...client, _queueRevision: crypto.randomUUID() };
  const next = jamazonPendingCloud.filter(item => item.id !== entry.id).concat(entry);
  localStorage.setItem(JAMAZON_PENDING_KEY, JSON.stringify(next));
  if (typeof jamazonPendingCloud !== 'undefined') jamazonPendingCloud = next;
  clients = mergeClientCache(clients, next);
  refreshStats();
  return entry;
}
async function cloudFetch(url, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try { return await fetch(url, { ...options, signal: controller.signal }); }
  finally { clearTimeout(timeout); }
}
function persist(options = {}) {
  refreshStats(options.statusText);
  if (!options.skipRender) renderResults();
}
function refreshStats(statusText) {
  const visibleTotal = cloudClientCount || clients.length;
  $('totalClients').textContent = visibleTotal;
  if ($('menuTotalClients')) $('menuTotalClients').textContent = visibleTotal;
  const pending = loadJamazonPendingCloud().length;
  const label = pending ? `${pending} pendiente(s)` : (statusText || (cloudReady && navigator.onLine ? 'Nube' : 'Local'));
  if ($('syncPendingStatus')) $('syncPendingStatus').textContent = pending ? `${pending} operación(es) guardada(s) en este teléfono, pendiente(s) de enviar.` : 'Sin envíos pendientes.';
  if ($('lastSync')) $('lastSync').textContent = label;
  if ($('menuDbStatus')) $('menuDbStatus').textContent = label;
}
function normalize(text) {
  return String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}
function showMessage(title, text, action) {
  $('dialogTitle').textContent = title;
  $('dialogText').textContent = text;
  const actionBtn = $('dialogAction');
  if (actionBtn) {
    if (action) {
      actionBtn.textContent = action.label;
      actionBtn.dataset.action = action.id;
      actionBtn.hidden = false;
    } else {
      actionBtn.textContent = '';
      actionBtn.dataset.action = '';
      actionBtn.hidden = true;
    }
  }
  if ($('dialogClose')) $('dialogClose').textContent = action ? (action.cancelLabel || 'Cancelar') : 'Entendido';
  if (!$('messageDialog').open) $('messageDialog').showModal();
}
function captureGps() {
  if (!navigator.geolocation) return showMessage('GPS no disponible', 'Este equipo no permite capturar ubicación GPS.', { id: 'location-settings', label: 'Abrir ubicación' });
  $('gpsStatus').textContent = 'Buscando ubicación actual...';
  $('gpsBtn').disabled = true;
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      $('latitude').value = pos.coords.latitude.toFixed(7);
      $('longitude').value = pos.coords.longitude.toFixed(7);
      $('gpsStatus').textContent = `Ubicación capturada. Precisión aproximada: ${Math.round(pos.coords.accuracy)} m.`;
      $('gpsBtn').disabled = false;
    },
    (error) => {
      $('gpsBtn').disabled = false;
      $('gpsStatus').textContent = 'No se pudo capturar el GPS. Revisa permisos o escribe las coordenadas manualmente.';
      const denied = error && error.code === 1;
      showMessage(
        denied ? 'Permiso de ubicación' : 'GPS no disponible',
        denied
          ? 'Activa la ubicación para Ruta Cliente. Toca “Abrir ajustes”, entra en Permisos > Ubicación y marca “Permitir solo mientras se usa la app”.'
          : 'Activa el GPS del teléfono y vuelve a intentar. Si estás dentro de una casa, acércate a una ventana.',
        { id: denied ? 'app-settings' : 'location-settings', label: denied ? 'Abrir ajustes' : 'Abrir ubicación' }
      );
    },
    { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
  );
}
function openAppSettings() {
  try {
    if (window.RutaClienteAndroid?.openAppSettings) return window.RutaClienteAndroid.openAppSettings();
    window.location.href = 'intent:#Intent;action=android.settings.APPLICATION_DETAILS_SETTINGS;data=package:com.drex.rutacliente;end';
  } catch (error) {
    showMessage('Ajustes de la app', 'Abre Ajustes de Android > Apps > Ruta Cliente > Permisos > Ubicación y marca permitir.');
  }
}
function openLocationSettings() {
  try {
    if (window.RutaClienteAndroid?.openLocationSettings) return window.RutaClienteAndroid.openLocationSettings();
    window.location.href = 'intent:#Intent;action=android.settings.LOCATION_SOURCE_SETTINGS;end';
  } catch (error) {
    showMessage('Ubicación del teléfono', 'Activa la ubicación/GPS desde los ajustes rápidos del teléfono y vuelve a intentar.');
  }
}
async function saveClient(event) {
  event.preventDefault();
  const isEditing = Boolean($('clientId').value);
  const lat = Number($('latitude').value.replace(',', '.'));
  const lon = Number($('longitude').value.replace(',', '.'));
  if (!$('latitude').value.trim() || !$('longitude').value.trim() || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return showMessage('Coordenadas inválidas', 'Revisa latitud y longitud antes de guardar.');

  const id = $('clientId').value || crypto.randomUUID();
  const client = {
    id,
    fullName: $('fullName').value.trim(),
    identity: $('identity').value.trim(),
    phone: $('identity').value.trim(),
    description: $('description').value.trim(),
    latitude: lat,
    longitude: lon,
    updatedAt: new Date().toISOString(),
  };
  if (isEditing) {
    if (!ownerSession) return requireOwnerLogin('Inicia sesión como propietario para modificar clientes.');
    if (!navigator.onLine) return showMessage('Necesitas conexión', 'Las modificaciones protegidas se guardan directamente en Supabase y requieren conexión.');
    const saved = await updateCloudClient(client);
    if (!saved) return showMessage('No se pudo modificar', lastCloudSyncError || 'Supabase rechazó el cambio.');
    clients = mergeClientCache(clients.filter((item) => item.id !== client.id), [client]);
  } else {
    try { queueClient(client); }
    catch (error) { return showMessage('No se pudo guardar', 'No hay espacio o el almacenamiento no está disponible. No cierres el formulario; libera espacio y vuelve a guardar.'); }
  }
  clearForm();
  showMessage(isEditing ? 'Cliente modificado' : 'Cliente guardado en el teléfono', isEditing ? 'El cambio quedó guardado en Supabase.' : 'Sus coordenadas están guardadas. El envío se reintentará al recuperar conexión con la app abierta o al volver a abrirla.');
  if (!isEditing) await syncPendingAndCloud();
  showScreen('home');
}
function clearForm() {
  $('clientForm').reset();
  $('clientId').value = '';
  $('gpsStatus').textContent = 'Puedes capturar por GPS o escribir/ajustar las coordenadas manualmente.';
}
function editClient(id) {
  if (!ownerSession) return requireOwnerLogin('Inicia sesión como propietario para modificar clientes.');
  const client = clients.find((item) => item.id === id);
  if (!client) return;
  $('clientId').value = client.id;
  $('fullName').value = client.fullName;
  $('identity').value = client.identity;
  $('description').value = client.description || '';
  $('latitude').value = client.latitude;
  $('longitude').value = client.longitude;
  showScreen('capture');
}
async function deleteClient(id) {
  if (!ownerSession) return requireOwnerLogin('Inicia sesión como propietario para borrar clientes.');
  if (!navigator.onLine) return showMessage('Necesitas conexión', 'El borrado protegido se realiza directamente en Supabase.');
  const client = clients.find((item) => item.id === id);
  if (!client) return;
  if (!confirm(`¿Borrar a ${client.fullName}?`)) return;
  if (!await deleteCloudClient(id)) return showMessage('No se pudo borrar', lastCloudSyncError || 'Supabase rechazó el borrado.');
  clients = clients.filter((item) => item.id !== id);
  renderResults();
}
function scheduleSearch() {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(searchClients, 230);
}
async function searchClients() {
  const query = normalize($('searchInput').value);
  if (!query) {
    clients = loadClients();
    renderResults();
    return;
  }
  clients = loadClients();
  renderResults();
  if (cloudReady && navigator.onLine) {
    const cloudResults = await searchCloudClients(query);
    if (query !== normalize($('searchInput').value)) return;
    if (cloudResults) {
      clients = mergeClientCache(cloudResults, loadJamazonPendingCloud());
    }
  }
  renderResults();
}
function renderResults() {
  const query = normalize($('searchInput').value);
  const results = $('results');
  if (!query) {
    results.innerHTML = emptyState('Escribe parte del nombre o del teléfono para buscar clientes.');
    return;
  }
  const list = clients
    .filter((client) => normalize(client.fullName).includes(query) || normalize(client.phone || client.identity).includes(query))
    .slice(0, 20);
  if (!list.length) {
    results.innerHTML = emptyState('Ese cliente no existe aún en la base de datos.');
    return;
  }
  results.innerHTML = list.map((client) => `
    <article class="result-card">
      <div class="result-top">
        <div>
          <h3>${escapeHtml(client.fullName)}</h3>
          <small>Teléfono: ${escapeHtml(client.phone || client.identity || '-')}</small>
        </div>
        <span class="badge">GPS</span>
      </div>
      ${client.description ? `<p class="hint">${escapeHtml(client.description)}</p>` : ''}
      <div class="result-actions">
        <button type="button" class="primary-btn mapsme-btn" data-client-id="${client.id}" aria-label="Abrir en MAPS.ME" title="Abrir en MAPS.ME">
          <span class="mapsme-like-icon" aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="none">
              <rect x="3" y="3" width="26" height="26" rx="8" fill="url(#mwmBg)"/>
              <path d="M16 25s7-6.15 7-12.1A7 7 0 0 0 9 12.9C9 18.85 16 25 16 25Z" fill="white" fill-opacity=".96"/>
              <circle cx="16" cy="12.8" r="2.65" fill="#1c8cff"/>
              <path d="M10.5 22.3c1.55 1.15 3.35 1.72 5.5 1.72s3.95-.57 5.5-1.72" stroke="#dff7ff" stroke-width="1.45" stroke-linecap="round" opacity=".95"/>
              <defs>
                <linearGradient id="mwmBg" x1="5" y1="4" x2="28" y2="29" gradientUnits="userSpaceOnUse">
                  <stop stop-color="#27E0FF"/>
                  <stop offset=".52" stop-color="#168BFF"/>
                  <stop offset="1" stop-color="#2457E8"/>
                </linearGradient>
              </defs>
            </svg>
          </span>
        </button>
        ${ownerSession ? `<button class="ghost" onclick="editClient('${client.id}')">Modificar</button><button class="danger-btn" onclick="deleteClient('${client.id}')">Borrar</button>` : ''}
      </div>
    </article>`).join('');
}
function emptyState(text) {
  return `<article class="result-card"><h3>Sin resultados</h3><p class="hint">${text}</p><button class="ghost" onclick="showScreen('home')">Regresar al principio</button></article>`;
}
function openMapsMe(id) {
  const client = clients.find((item) => item.id === id);
  if (!client) return showMessage('Cliente no encontrado', 'No pude encontrar ese cliente en la base local.');
  const label = encodeURIComponent(client.fullName);
  const lat = String(client.latitude).replace(',', '.');
  const lon = String(client.longitude).replace(',', '.');
  const geoUrl = `geo:${lat},${lon}?q=${lat},${lon}(${label})`;
  const fallbackUrl = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=18/${lat}/${lon}`;

  window.location.href = geoUrl;

  setTimeout(() => {
    if (document.visibilityState === 'visible') {
      showMessage('Abrir mapa', 'Si estás en PC puede que MAPS.ME no abra enlaces geo:. En Android debe abrir con MAPS.ME si está instalado.');
      console.info('Fallback mapa:', fallbackUrl);
    }
  }, 900);
}
function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#039;', '"': '&quot;' }[char]));
}

function supabaseHeaders(extra = {}) {
  return {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    'Content-Type': 'application/json',
    ...extra,
  };
}
function ownerHeaders(extra = {}) {
  return supabaseHeaders({ Authorization: `Bearer ${ownerSession?.access_token || SUPABASE_KEY}`, ...extra });
}
function loadOwnerSession() {
  try { return JSON.parse(localStorage.getItem(OWNER_SESSION_KEY) || 'null'); } catch { return null; }
}
function saveOwnerSession(session) {
  if (session?.expires_in && !session.expires_at) session.expires_at = Math.floor(Date.now() / 1000) + Number(session.expires_in);
  ownerSession = session;
  if (session) localStorage.setItem(OWNER_SESSION_KEY, JSON.stringify(session));
  else localStorage.removeItem(OWNER_SESSION_KEY);
  renderOwnerState();
  renderResults();
}
async function ensureOwnerSession() {
  if (!ownerSession) return false;
  if (!ownerSession.expires_at || ownerSession.expires_at > Math.floor(Date.now() / 1000) + 60) return true;
  if (!ownerSession.refresh_token) { saveOwnerSession(null); return false; }
  try {
    const response = await cloudFetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST', headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: ownerSession.refresh_token })
    });
    const body = await response.json();
    if (!response.ok || !body.access_token) throw new Error('Sesión vencida');
    saveOwnerSession(body);
    return true;
  } catch { saveOwnerSession(null); return false; }
}
function renderOwnerState() {
  if (!$('ownerAccessBtn')) return;
  $('ownerAccessBtn').textContent = ownerSession ? '🔓 Cerrar acceso del propietario' : '🔒 Acceso del propietario';
  $('ownerAccessStatus').textContent = ownerSession ? `Propietario conectado: ${ownerSession.user?.email || 'sesión activa'}` : 'Solo el propietario puede modificar o borrar.';
}
function requireOwnerLogin(message) {
  if ($('ownerLoginError')) $('ownerLoginError').textContent = message || '';
  $('ownerLoginDialog')?.showModal();
}
function handleOwnerAccess() {
  if (ownerSession) {
    saveOwnerSession(null);
    showMessage('Acceso cerrado', 'Modificar y borrar vuelven a estar bloqueados.');
  } else requireOwnerLogin('');
}
async function ownerLogin(event) {
  event.preventDefault();
  const email = $('ownerEmail').value.trim();
  const password = $('ownerPassword').value;
  $('ownerLoginError').textContent = 'Comprobando…';
  try {
    const response = await cloudFetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: 'POST', headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password })
    });
    const body = await response.json();
    if (!response.ok || !body.access_token) throw new Error(body.error_description || body.msg || 'Credenciales incorrectas.');
    saveOwnerSession(body);
    $('ownerPassword').value = '';
    $('ownerLoginDialog').close();
    showMessage('Acceso habilitado', 'Ya puedes modificar y borrar clientes mientras esta sesión esté activa.');
  } catch (error) { $('ownerLoginError').textContent = error.message || 'No se pudo iniciar sesión.'; }
}
function toDbClient(client) {
  return {
    id: client.id,
    nombre_completo: client.fullName,
    telefono: client.phone || client.identity || '',
    descripcion: client.description || '',
    latitud: client.latitude,
    longitud: client.longitude,
  };
}
function fromDbClient(row) {
  return {
    id: row.id,
    fullName: row.nombre_completo,
    identity: row.telefono || row.identidad || '',
    phone: row.telefono || row.identidad || '',
    description: row.descripcion || '',
    latitude: row.latitud,
    longitude: row.longitud,
    updatedAt: row.actualizado_en || row.creado_en || new Date().toISOString(),
  };
}
async function loadCloudSummary() {
  if (!cloudReady) {
    refreshStats('Local');
    return;
  }
  refreshStats('Nube');
  try {
    const response = await cloudFetch(`${SUPABASE_URL}/rest/v1/${SUPABASE_TABLE}?select=id`, {
      method: 'HEAD',
      headers: supabaseHeaders({ Prefer: 'count=exact' }),
    });
    const total = response.headers.get('content-range')?.split('/')?.[1];
    if (total && total !== '*') {
      cloudClientCount = Number(total) || 0;
      $('totalClients').textContent = total;
      if ($('menuTotalClients')) $('menuTotalClients').textContent = total;
    }
  } catch (error) {
    console.error('Error leyendo resumen Supabase:', error);
    refreshStats('Local');
  }
}
async function searchCloudClients(query) {
  if (!cloudReady) return null;
  try {
    const safeQuery = query.replace(/[,*()]/g, ' ').trim();
    const cloudFilter = encodeURIComponent(`(nombre_completo.ilike.*${safeQuery}*,telefono.ilike.*${safeQuery}*)`);
    const url = `${SUPABASE_URL}/rest/v1/${SUPABASE_TABLE}?select=*&or=${cloudFilter}&order=nombre_completo.asc&limit=20`;
    const response = await cloudFetch(url, { headers: supabaseHeaders() });
    if (!response.ok) throw new Error(await response.text());
    refreshStats('Nube');
    return (await response.json()).map(fromDbClient);
  } catch (error) {
    console.error('Error buscando en Supabase:', error);
    refreshStats('Local');
    return null;
  }
}
async function saveCloudClient(client) {
  if (!cloudReady || !navigator.onLine) return { status: 'error' };
  try {
    const duplicate = await findCloudClientDuplicate(client);
    if (duplicate) return { status: 'duplicate', client, reason: duplicate.reason };
    const response = await cloudFetch(`${SUPABASE_URL}/rest/v1/${SUPABASE_TABLE}`, {
      method: 'POST',
      headers: supabaseHeaders({ Prefer: 'return=minimal' }),
      body: JSON.stringify(toDbClient(client)),
    });
    const details = response.ok ? '' : await readCloudError(response);
    if (response.status === 409 || /duplicate key|23505/i.test(details)) {
      return { status: 'duplicate', client, reason: 'Supabase informó que ese cliente ya existe' };
    }
    if (!response.ok) throw new Error(`HTTP ${response.status}${details ? `: ${details}` : ''}`);
    lastCloudSyncError = '';
    return { status: 'saved' };
  } catch (error) {
    console.error('Error guardando en Supabase:', error);
    lastCloudSyncError = describeCloudSyncError(error);
    return { status: 'error' };
  }
}

async function findCloudClientDuplicate(client) {
  const name = String(client.fullName || '').trim();
  const phone = String(client.phone || client.identity || '').trim();
  const filters = [];
  const safeName = name.replace(/[,*()]/g, ' ').trim();
  const safePhone = phone.replace(/[,*()]/g, '').trim();
  if (safeName) filters.push(`nombre_completo.ilike.*${safeName}*`);
  if (safePhone) filters.push(`telefono.ilike.*${safePhone}*`);
  if (!filters.length) return null;
  const cloudFilter = encodeURIComponent(`(${filters.join(',')})`);
  const url = `${SUPABASE_URL}/rest/v1/${SUPABASE_TABLE}?select=id,nombre_completo,telefono&or=${cloudFilter}&limit=50`;
  const response = await cloudFetch(url, { headers: supabaseHeaders() });
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${await readCloudError(response)}`);
  const rows = await response.json();
  const wantedName = normalize(name);
  const wantedPhone = onlyDigits(phone);
  for (const row of rows) {
    if (row.id === client.id) continue;
    const sameName = Boolean(wantedName) && normalize(row.nombre_completo) === wantedName;
    const samePhone = Boolean(wantedPhone) && onlyDigits(row.telefono) === wantedPhone;
    if (!sameName && !samePhone) continue;
    const reason = sameName && samePhone
      ? 'ya existe en Supabase con el mismo nombre y teléfono'
      : samePhone
        ? `ya existe en Supabase con el mismo teléfono (${phone})`
        : 'ya existe en Supabase con el mismo nombre';
    return { row, reason };
  }
  return null;
}

function showCloudDuplicateNotice(duplicates) {
  if (!duplicates?.length) return;
  const lines = [...new Set(duplicates.map(({ client, reason }) => `• ${client.fullName || 'Cliente sin nombre'}: ${reason}.`))];
  showMessage('Clientes repetidos no subidos', lines.join('\n'));
}

async function updateCloudClient(client) {
  if (!navigator.onLine || !await ensureOwnerSession()) return false;
  try {
    const response = await cloudFetch(`${SUPABASE_URL}/rest/v1/${SUPABASE_TABLE}?id=eq.${encodeURIComponent(client.id)}`, {
      method: 'PATCH', headers: ownerHeaders({ Prefer: 'return=minimal' }), body: JSON.stringify(toDbClient(client)),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}: ${await readCloudError(response)}`);
    return true;
  } catch (error) { lastCloudSyncError = describeCloudSyncError(error); return false; }
}

async function readCloudError(response) {
  try { return typeof response.text === 'function' ? (await response.text()).slice(0, 500) : ''; }
  catch { return ''; }
}

function describeCloudSyncError(error) {
  const text = String(error?.message || error || '');
  if (/AbortError|aborted/i.test(text)) return 'La conexión tardó demasiado.';
  if (/Failed to fetch|NetworkError|offline/i.test(text)) return 'No se pudo conectar con la nube.';
  if (/HTTP 401|HTTP 403/.test(text)) return 'Supabase rechazó los permisos de escritura.';
  if (/HTTP 400/.test(text)) return 'La tabla de Supabase no acepta uno de los campos enviados.';
  if (/HTTP 5\d\d/.test(text)) return 'Supabase está temporalmente no disponible.';
  return 'No se pudo completar el envío a Supabase.';
}

async function deleteCloudClient(id) {
  if (!cloudReady || !await ensureOwnerSession()) return false;
  try {
    const response = await cloudFetch(`${SUPABASE_URL}/rest/v1/${SUPABASE_TABLE}?id=eq.${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: ownerHeaders({ Prefer: 'return=minimal' }),
    });
    if (!response.ok) throw new Error(await response.text());
    refreshStats('Nube');
    return true;
  } catch (error) {
    console.error('Error borrando en Supabase:', error);
    refreshStats('Local');
    return false;
  }
}

// --- Jamazon Call web module inside Ruta Cliente / MessPro ---
const JAMAZON_STORAGE_KEY = 'messpro.jamazon.rows.v1';
const JAMAZON_META_KEY = 'messpro.jamazon.meta.v1';
const JAMAZON_DATASETS_KEY = 'messpro.jamazon.datasets.v2';
const JAMAZON_TOWN_FILTER_KEY = 'messpro.jamazon.townFilter.v1';
let jamazonDatasets = loadJamazonDatasets();
let jamazonRows = flattenJamazonDatasets();
let jamazonMeta = loadJamazonMeta();
let jamazonSelected = null;
let jamazonGps = null;
let jamazonPendingCloud = loadJamazonPendingCloud();
let jamazonSearchTimer = null;
let cloudSyncPromise = null;
let cloudRefreshPromise = null;
let excelFolderFiles = [];
let lastJamazonTownMismatchNotice = '';
let jamazonSmsQueuePromptActive = false;
let lastJamazonSmsQueuePromptAt = 0;

initJamazonModule();

function initJamazonModule() {
  if (!$('jamazonExcel')) return;
  $('jamazonExcel').addEventListener('change', importJamazonExcel);
  window.addEventListener('rutaClienteSharedExcel', () => { void importSharedExcelFromAndroid(); });
  window.addEventListener('rutaClienteExcelFolderChanged', () => { void renderExcelFolder(); });
  $('chooseExcelFolderBtn')?.addEventListener('click', chooseExcelFolder);
  $('selectAllExcelFiles')?.addEventListener('change', toggleAllExcelFiles);
  $('excelFolderList')?.addEventListener('change', updateExcelSelectionState);
  $('loadSelectedExcelsBtn')?.addEventListener('click', loadSelectedExcelFiles);
  const savedTownFilter = loadJamazonTownFilter();
  if ($('jamazonTownFilter') && savedTownFilter !== null) $('jamazonTownFilter').value = savedTownFilter;
  $('jamazonSearch').addEventListener('input', scheduleJamazonSearch);
  $('jamazonTownFilter')?.addEventListener('input', handleJamazonTownInput);
  $('jamazonTownFilter')?.addEventListener('change', handleJamazonTownInput);
  $('jamazonTownSelect')?.addEventListener('change', handleJamazonTownSelect);
  $('clearJamazonTownsBtn')?.addEventListener('click', requestClearJamazonTowns);
  $('jamazonMatches')?.addEventListener('click', handleJamazonCardClick);
  $('jamazonDatasetList')?.addEventListener('click', handleJamazonDatasetClick);
  $('jzCallBtn')?.addEventListener('click', callJamazonClient);
  $('jzSmsBtn')?.addEventListener('click', smsJamazonClient);
  $('jzGpsBtn')?.addEventListener('click', captureJamazonGps);
  $('jzCloudBtn')?.addEventListener('click', saveJamazonToCloud);
  $('jzSendMessageBtn')?.addEventListener('click', prepareJamazonMessage);
  $('jzMessageAll')?.addEventListener('change', handleJamazonGlobalMessageToggle);
  $('jzMessageText')?.addEventListener('input', updateJamazonSmsCounter);
  updateJamazonSmsCounter();
  renderOwnerState();
  renderJamazonFileState();
  void renderExcelFolder();
  renderJamazonSummary();
  renderJamazonMatches();
  window.addEventListener('online', syncPendingAndCloud);
  window.addEventListener('focus', syncPendingAndCloud);
  document.addEventListener('visibilitychange', () => {
    persistJamazonTownFilter();
    if (!document.hidden) void syncPendingAndCloud();
  });
  window.addEventListener('pagehide', persistJamazonTownFilter);
  setInterval(() => {
    if (!document.hidden) void flushJamazonPendingCloud().then((result) => showCloudDuplicateNotice(result.duplicates));
  }, 30000);
  $('syncPendingBtn')?.addEventListener('click', async () => {
    const pendingBefore = jamazonPendingCloud.length;
    $('syncPendingBtn').disabled = true;
    $('syncPendingBtn').textContent = pendingBefore ? `Enviando ${pendingBefore} pendiente(s)…` : 'Enviar pendientes ahora';
    if ($('syncPendingStatus')) $('syncPendingStatus').textContent = 'Enviando pendientes y actualizando desde Supabase…';
    let cloudUpdated = false;
    let duplicates = [];
    try {
      const result = await syncPendingAndCloud({ notifyDuplicates: false });
      cloudUpdated = result.cloudUpdated;
      duplicates = result.duplicates;
    }
    finally {
      $('syncPendingBtn').disabled = false;
      $('syncPendingBtn').textContent = 'Enviar pendientes ahora';
    }
    refreshStats();
    if (duplicates.length) showCloudDuplicateNotice(duplicates);
    else showMessage('Envíos pendientes', jamazonPendingCloud.length
      ? `Los datos siguen guardados en el teléfono y no se borraron. ${lastCloudSyncError || 'Comprueba la conexión e inténtalo otra vez.'}`
      : cloudUpdated ? `${pendingBefore ? `Se enviaron ${pendingBefore} pendiente(s). ` : ''}La base del teléfono quedó actualizada con la nube.` : (lastCloudSyncError || 'No se pudo actualizar desde la nube.'));
  });
  window.addEventListener('focus', continueJamazonSmsQueue);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) continueJamazonSmsQueue(); });
  document.addEventListener('pointerdown', closeJamazonMessageBoxOnOutsideTap);
  void syncPendingAndCloud();
  setTimeout(() => { void importSharedExcelFromAndroid(); }, 0);
}

const JAMAZON_MUNICIPIOS = [
  'Arroyo Naranjo', 'Boyeros', 'Centro Habana', 'Cerro', 'Cotorro', 'Diez de Octubre', 'Guanabacoa', 'Habana del Este', 'Habana Vieja', 'La Lisa', 'Marianao', 'Playa', 'Plaza de la Revolución', 'Regla', 'San Miguel del Padrón',
  'Alquízar', 'Artemisa', 'Bahía Honda', 'Bauta', 'Caimito', 'Candelaria', 'Guanajay', 'Güira de Melena', 'Mariel', 'San Antonio de los Baños', 'San Cristóbal',
  'Batabanó', 'Bejucal', 'Güines', 'Jaruco', 'Madruga', 'Melena del Sur', 'Nueva Paz', 'Quivicán', 'San José de las Lajas', 'San Nicolás', 'Santa Cruz del Norte'
];
function loadJamazonTownFilter() {
  try { return localStorage.getItem(JAMAZON_TOWN_FILTER_KEY); }
  catch { return null; }
}
function persistJamazonTownFilter() {
  try { localStorage.setItem(JAMAZON_TOWN_FILTER_KEY, $('jamazonTownFilter')?.value || ''); }
  catch (error) { console.error('No se pudo guardar filtro de municipios:', error); }
}
function handleJamazonTownSelect(event) {
  const town = event.target.value;
  if (!town) return;
  const input = $('jamazonTownFilter');
  const current = input.value.split(/[;,]/).map((item) => item.trim()).filter(Boolean);
  if (!current.some((item) => normalize(item) === normalize(town))) current.push(town);
  input.value = current.join('; ') + '; ';
  event.target.value = '';
  persistJamazonTownFilter();
  scheduleJamazonSearch();
}
function handleJamazonTownInput(event) {
  const input = event.target;
  const value = input.value;
  const parts = value.split(/[;,]/);
  const last = (parts.pop() || '').trim();
  const exact = JAMAZON_MUNICIPIOS.find((town) => normalize(town) === normalize(last));
  if (exact && !/[;,]\s*$/.test(value)) {
    const previous = parts.map((item) => item.trim()).filter(Boolean);
    const next = previous.concat(exact).join('; ') + '; ';
    input.value = next;
  }
  persistJamazonTownFilter();
  scheduleJamazonSearch();
}
function requestClearJamazonTowns() {
  const current = $('jamazonTownFilter')?.value.trim();
  if (!current) return showMessage('Municipios', 'No hay municipios seleccionados para limpiar.');
  showMessage('Limpiar municipios', '¿Está seguro de limpiar todos los municipios seleccionados?', { id: 'clear-jamazon-towns', label: 'Sí, limpiar' });
}
function clearJamazonTowns() {
  if ($('jamazonTownFilter')) $('jamazonTownFilter').value = '';
  if ($('jamazonTownSelect')) $('jamazonTownSelect').value = '';
  lastJamazonTownMismatchNotice = '';
  persistJamazonTownFilter();
  scheduleJamazonSearch();
}
function closeJamazonMessageBoxOnOutsideTap(event) {
  const box = document.querySelector('.jamazon-message-box[open]');
  if (!box) return;
  if (box.contains(event.target)) return;
  box.open = false;
}
function scheduleJamazonSearch() {
  jamazonSelected = null;
  jamazonGps = null;
  if ($('jamazonSelected')) $('jamazonSelected').hidden = true;
  if ($('jamazonMatches')) $('jamazonMatches').hidden = false;
  if ($('jzGpsStatus')) $('jzGpsStatus').textContent = 'Selecciona cliente y captura GPS antes de guardar en nube.';
  clearTimeout(jamazonSearchTimer);
  jamazonSearchTimer = setTimeout(renderJamazonMatches, 180);
}
function loadJamazonRows() {
  try { return flattenJamazonDatasets(); }
  catch { return []; }
}
function loadJamazonDatasets() {
  try {
    const saved = JSON.parse(localStorage.getItem(JAMAZON_DATASETS_KEY) || 'null');
    if (Array.isArray(saved)) return saved;
    const legacyRows = JSON.parse(localStorage.getItem(JAMAZON_STORAGE_KEY) || '[]');
    if (!Array.isArray(legacyRows) || !legacyRows.length) return [];
    return [{ id: 'legacy', name: loadJamazonMeta()?.fileName || 'Excel anterior', importedAt: new Date().toISOString(), rows: legacyRows }];
  } catch { return []; }
}
function flattenJamazonDatasets() {
  return (jamazonDatasets || []).flatMap((dataset) => (dataset.rows || []).map((row) => ({ ...row, _datasetId: dataset.id })));
}
function loadJamazonMeta() {
  try { return JSON.parse(localStorage.getItem(JAMAZON_META_KEY)) || {}; }
  catch { return {}; }
}
function loadJamazonPendingCloud() {
  try { const rows = JSON.parse(localStorage.getItem(JAMAZON_PENDING_KEY)); return Array.isArray(rows) ? rows : []; }
  catch { return []; }
}
function renderJamazonFileState() {
  const label = $('jamazonFileName');
  if (!label) return;
  if (jamazonRows.length) {
    label.textContent = `${jamazonDatasets.length} tabla(s) · ${jamazonRows.length} órdenes cargadas`;
  } else {
    label.textContent = 'Ningún Excel cargado';
  }
  renderJamazonDatasetList();
  refreshReportDatasetOptions();
}
function renderJamazonDatasetList() {
  const box = $('jamazonDatasetList');
  if (!box) return;
  box.innerHTML = jamazonDatasets.map((dataset) => `<div class="dataset-chip"><span><strong>${escapeHtml(dataset.name)}</strong><small>${(dataset.rows || []).length} órdenes</small></span><button class="danger-btn dataset-remove" data-dataset-id="${escapeHtml(dataset.id)}" type="button" aria-label="Quitar ${escapeHtml(dataset.name)}">×</button></div>`).join('');
}
function handleJamazonDatasetClick(event) {
  const button = event.target.closest('.dataset-remove');
  if (!button) return;
  const dataset = jamazonDatasets.find((item) => item.id === button.dataset.datasetId);
  if (!dataset || !confirm(`¿Quitar la tabla ${dataset.name}?`)) return;
  jamazonDatasets = jamazonDatasets.filter((item) => item.id !== dataset.id);
  jamazonRows = flattenJamazonDatasets();
  persistJamazonRows();
  scheduleJamazonSearch();
  renderJamazonFileState();
  renderJamazonSummary();
}
function persistJamazonMeta() {
  localStorage.setItem(JAMAZON_META_KEY, JSON.stringify(jamazonMeta || {}));
}
function persistJamazonPendingCloud() {
  localStorage.setItem(JAMAZON_PENDING_KEY, JSON.stringify(jamazonPendingCloud));
}
function persistJamazonRows() {
  try {
    // Push GPS/description changes from the flattened rows back into their table.
    for (const dataset of jamazonDatasets) dataset.rows = jamazonRows.filter((row) => row._datasetId === dataset.id).map(({ _datasetId, ...row }) => row);
    localStorage.setItem(JAMAZON_DATASETS_KEY, JSON.stringify(jamazonDatasets));
    localStorage.removeItem(JAMAZON_STORAGE_KEY);
    persistJamazonMeta();
  } catch (error) {
    console.error('No se pudo guardar el Excel localmente:', error);
    showMessage('Excel cargado solo temporalmente', 'El teléfono no dejó guardar este Excel para reabrirlo después. Si pasa de nuevo, avísame para dividir/optimizar la base.');
  }
}
async function importJamazonExcel(event) {
  const files = Array.from(event.target.files || []);
  try { await importJamazonFiles(files); }
  finally { event.target.value = ''; }
}

async function importSharedExcelFromAndroid() {
  const android = window.RutaClienteAndroid;
  if (!android?.consumeSharedExcel) return;
  try {
    const result = JSON.parse(android.consumeSharedExcel() || '{}');
    if (result.error) throw new Error(result.error);
    if (!Array.isArray(result.files) || !result.files.length) return;
    const files = result.files.map(androidSharedFileToFile);
    await importJamazonFiles(files);
    showScreen('jamazon');
  } catch (error) {
    console.error('No se pudo importar el Excel compartido:', error);
    showMessage('No pude importar el Excel compartido', error.message || 'Usa Elegir Excel descargado como alternativa.');
  }
}

function chooseExcelFolder() {
  const android = window.RutaClienteAndroid;
  if (android?.chooseExcelFolder) return android.chooseExcelFolder();
  showMessage('Disponible en Android', 'En esta versión web usa “Buscar archivos en otra ubicación”. La carpeta recordada funciona en la aplicación Android.');
}

async function renderExcelFolder() {
  const status = $('excelFolderStatus');
  const tools = $('excelFolderTools');
  const list = $('excelFolderList');
  const android = window.RutaClienteAndroid;
  if (!status || !tools || !list) return;
  excelFolderFiles = [];
  tools.hidden = true;
  list.innerHTML = '';
  if (!android?.listExcelFolder) {
    status.textContent = 'En Android podrás elegir y recordar WhatsApp Documents. En el navegador usa la búsqueda manual de abajo.';
    return;
  }
  try {
    const result = JSON.parse(android.listExcelFolder() || '{}');
    if (result.error) throw new Error(result.error);
    if (!result.configured) {
      status.textContent = 'Primera vez: entra en Android › media › com.whatsapp › WhatsApp › Media › WhatsApp Documents y pulsa “Usar esta carpeta”. Solo tendrás que hacerlo una vez.';
      $('chooseExcelFolderBtn').textContent = 'Elegir carpeta de WhatsApp';
      return;
    }
    excelFolderFiles = Array.isArray(result.files) ? result.files : [];
    $('chooseExcelFolderBtn').textContent = 'Cambiar carpeta';
    status.textContent = `${result.folderName || 'Carpeta guardada'} · ${excelFolderFiles.length} archivo(s) compatible(s), más recientes primero.`;
    tools.hidden = false;
    if (!excelFolderFiles.length) {
      list.innerHTML = '<p class="empty-excel-folder">No hay archivos XLSX, XLS o CSV en esta carpeta. Si acabas de descargarlos, sal y vuelve a entrar en Tablas de trabajo.</p>';
    } else {
      list.innerHTML = excelFolderFiles.map((file, index) => `<label class="excel-file-row">
        <input class="excel-file-check" type="checkbox" data-file-index="${index}" />
        <span><strong>${escapeHtml(file.name)}</strong><small>${formatExcelModified(file.modified)} · ${formatExcelSize(file.size)}</small></span>
      </label>`).join('');
    }
    $('selectAllExcelFiles').checked = false;
    updateExcelSelectionState();
  } catch (error) {
    console.error('No se pudo abrir la carpeta de Excel:', error);
    status.textContent = error.message || 'No se pudo abrir la carpeta guardada.';
    $('chooseExcelFolderBtn').textContent = 'Cambiar carpeta';
  }
}

function formatExcelModified(value) {
  const date = new Date(Number(value) || 0);
  if (!Number(value) || Number.isNaN(date.getTime())) return 'Fecha desconocida';
  return date.toLocaleString('es', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function formatExcelSize(value) {
  const bytes = Number(value) || 0;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function toggleAllExcelFiles(event) {
  document.querySelectorAll('.excel-file-check').forEach((checkbox) => { checkbox.checked = event.target.checked; });
  updateExcelSelectionState();
}

function selectedExcelFolderFiles() {
  return Array.from(document.querySelectorAll('.excel-file-check:checked'))
    .map((checkbox) => excelFolderFiles[Number(checkbox.dataset.fileIndex)])
    .filter(Boolean);
}

function updateExcelSelectionState() {
  const selected = selectedExcelFolderFiles();
  const all = document.querySelectorAll('.excel-file-check');
  if ($('selectedExcelCount')) $('selectedExcelCount').textContent = `${selected.length} seleccionado(s)`;
  if ($('loadSelectedExcelsBtn')) $('loadSelectedExcelsBtn').disabled = !selected.length;
  if ($('selectAllExcelFiles')) $('selectAllExcelFiles').checked = Boolean(all.length) && selected.length === all.length;
}

async function loadSelectedExcelFiles() {
  const selected = selectedExcelFolderFiles();
  const android = window.RutaClienteAndroid;
  if (!selected.length || !android?.readExcelFiles) return;
  const button = $('loadSelectedExcelsBtn');
  button.disabled = true;
  button.textContent = `Cargando ${selected.length} tabla(s)…`;
  try {
    const result = JSON.parse(android.readExcelFiles(JSON.stringify(selected.map((file) => file.uri))) || '{}');
    if (result.error) throw new Error(result.error);
    const files = (result.files || []).map(androidSharedFileToFile);
    await importJamazonFiles(files);
  } catch (error) {
    console.error('No se pudieron cargar las tablas elegidas:', error);
    showMessage('No pude cargar las tablas', error.message || 'Vuelve a elegir la carpeta e inténtalo otra vez.');
  } finally {
    button.textContent = 'Cargar tablas seleccionadas';
    updateExcelSelectionState();
  }
}

function androidSharedFileToFile(item) {
  const binary = atob(item.base64 || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new File([bytes], item.name || 'tabla.xlsx', { type: item.mimeType || 'application/octet-stream' });
}

async function importJamazonFiles(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length) return;
  $('jamazonFileName').textContent = files.length === 1 ? files[0].name : `${files.length} archivos seleccionados`;
  try {
    const importedFiles = [];
    for (const file of files) {
      const fileRows = [];
      let hasConsecutiveField = true;
      let parsedSheets = 0;
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });
      for (const sheetName of workbook.SheetNames) {
        const sheet = workbook.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
        const parsed = parseJamazonRows(rows, files.length > 1 ? `${file.name} / ${sheetName}` : file.name);
        hasConsecutiveField = hasConsecutiveField && parsed.hasConsecutiveField;
        parsedSheets += 1;
        fileRows.push(...parsed);
      }
      const id = normalize(file.name).replace(/[^a-z0-9]+/g, '-') || crypto.randomUUID();
      const dataset = { id, name: file.name, importedAt: new Date().toISOString(), hasConsecutiveField: parsedSheets > 0 && hasConsecutiveField, rows: fileRows };
      jamazonDatasets = jamazonDatasets.filter((item) => item.id !== id).concat(dataset);
      importedFiles.push({ name: file.name, rows: fileRows.length, importedAt: dataset.importedAt });
    }
    jamazonRows = flattenJamazonDatasets();
    jamazonMeta = { files: jamazonDatasets.map((item) => ({ name: item.name, importedAt: item.importedAt })), importedAt: new Date().toISOString(), rows: jamazonRows.length };
    persistJamazonRows();
    jamazonSelected = null;
    jamazonGps = null;
    if ($('jamazonSelected')) $('jamazonSelected').hidden = true;
    if ($('jamazonMatches')) $('jamazonMatches').hidden = false;
    renderJamazonFileState();
    renderJamazonSummary();
    renderJamazonMatches();
    showMessage('Tablas actualizadas', `Se agregaron o reemplazaron ${files.length} tabla(s). En total quedan ${jamazonDatasets.length} tablas y ${jamazonRows.length} órdenes.`);
  } catch (error) {
    console.error(error);
    showMessage('Error importando Excel', error.message || 'No pude leer ese archivo.');
  }
}
function parseJamazonRows(rows, sourceName) {
  let headerIndex = -1;
  let headers = [];
  for (let i = 0; i < Math.min(rows.length, 25); i++) {
    const normalized = rows[i].map(normalizeJamazonHeader);
    if (normalized.includes('numero') || normalized.includes('telefono') || normalized.includes('nombre') || normalized.includes('id_excel')) {
      headerIndex = i;
      headers = normalized;
      break;
    }
  }
  if (headerIndex < 0) throw new Error('No encontré encabezados útiles en el Excel.');
  const out = [];
  out.hasConsecutiveField = headers.includes('numero');
  for (const row of rows.slice(headerIndex + 1)) {
    const item = { fuente: sourceName };
    row.forEach((value, index) => {
      const key = headers[index];
      if (!key) return;
      item[key] = cleanJamazonCell(value);
    });
    if (!item.numero && !item.telefono && !item.nombre && !item.id_excel) continue;
    item.numero = item.numero || '';
    item.id_excel = item.id_excel || '';
    item.municipio = item.municipio || '';
    item.direccion = item.direccion || '';
    item.telefono = item.telefono || '';
    item.nombre = item.nombre || '';
    item.peso = item.peso || '';
    item.descripcion = item.descripcion || '';
    out.push(item);
  }
  return out;
}
function normalizeJamazonHeader(value) {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === '#') return 'numero';
  const s = normalize(value).replace(/[\s_\-.:#]/g, '');
  if (['id', 'identificador', 'factura'].includes(s)) return 'id_excel';
  if (['numero', 'no', 'nro', 'orden', 'num', 'numeroorden'].includes(s)) return 'numero';
  if (['telefono', 'telef', 'celular', 'phone'].includes(s)) return 'telefono';
  if (['direccion', 'dir'].includes(s)) return 'direccion';
  if (['municipio', 'ciudad'].includes(s)) return 'municipio';
  if (['nombre', 'nombredeldestinatario', 'cliente', 'destinatario'].includes(s)) return 'nombre';
  if (['peso', 'pesolb', 'pesolbs', 'libras'].includes(s)) return 'peso';
  if (['descripcion', 'referencia', 'nota', 'notas'].includes(s)) return 'descripcion';
  return s;
}
function cleanJamazonCell(value) {
  let text = String(value ?? '').trim();
  if (text.endsWith('.0')) text = text.slice(0, -2);
  return text;
}
function renderJamazonSummary() {
  if (!$('jamazonSummary')) return;
  const totalWeight = jamazonRows.reduce((sum, row) => sum + parseJamazonWeight(row.peso), 0);
  const byTown = new Map();
  for (const row of jamazonRows) {
    const town = row.municipio || 'Sin municipio';
    const current = byTown.get(town) || { count: 0, weight: 0 };
    current.count += 1;
    current.weight += parseJamazonWeight(row.peso);
    byTown.set(town, current);
  }
  let text = `Clientes: ${jamazonRows.length} | Peso total: ${formatJamazonWeight(totalWeight)}`;
  if (jamazonPendingCloud.length) text += `\nPendientes de nube: ${jamazonPendingCloud.length}`;
  if (byTown.size) {
    text += '\nClientes y peso por municipio:';
    for (const [town, data] of byTown) text += `\n- ${town}: ${data.count} clientes | Peso: ${formatJamazonWeight(data.weight)}`;
  }
  $('jamazonSummary').textContent = text;
}
function parseJamazonWeight(value) {
  const n = Number(String(value || '').replace(',', '.').replace(/[^0-9.\-]/g, ''));
  return Number.isFinite(n) ? n : 0;
}
function formatJamazonWeight(value) {
  return Number(value || 0).toLocaleString('es', { maximumFractionDigits: 2 });
}
function renderJamazonMatches() {
  const box = $('jamazonMatches');
  if (!box) return;
  box.hidden = false;
  const query = $('jamazonSearch').value.trim();
  if (!jamazonRows.length) {
    box.innerHTML = emptyState('Importa primero el Excel del día.');
    return;
  }
  if (!query) {
    box.innerHTML = emptyState('Escribe número o nombre para buscar.');
    return;
  }
  const scopedRows = getJamazonRowsForTownFilter();
  const matches = searchJamazonRows(query, scopedRows).slice(0, 50);
  if (!matches.length) {
    const outsideMatches = getExactJamazonLookupMatches(query, jamazonRows)
      .filter((row) => !scopedRows.includes(row));
    const selectedTowns = getSelectedJamazonTowns();
    if (selectedTowns.length && outsideMatches.length) {
      const outsideTowns = [...new Set(outsideMatches.map((row) => row.municipio || 'Sin municipio'))];
      const noticeKey = `${normalize(query)}|${selectedTowns.join('|')}|${outsideTowns.join('|')}`;
      box.innerHTML = emptyState('La orden existe, pero no está comprendida en los municipios seleccionados.');
      if (lastJamazonTownMismatchNotice !== noticeKey) {
        lastJamazonTownMismatchNotice = noticeKey;
        showMessage('Municipio no seleccionado', `La orden pertenece a ${outsideTowns.join(', ')}. Agrega ese municipio para poder trabajarla.`);
      }
      return;
    }
    lastJamazonTownMismatchNotice = '';
    box.innerHTML = emptyState('No encontré coincidencias en el municipio/Excel cargado.');
    return;
  }
  lastJamazonTownMismatchNotice = '';
  box.innerHTML = matches.map((row) => renderJamazonCard(row, false)).join('');
}
function getExactJamazonLookupMatches(query, rows = jamazonRows) {
  const raw = String(query || '').trim();
  const qNorm = normalize(raw);
  const qCompact = qNorm.replace(/\s+/g, '');
  const qDigits = raw.replace(/\D/g, '');
  const isNumericQuery = !!qDigits && qDigits.length === raw.replace(/\s+/g, '').length;
  return rows.filter((row) => {
    const numeroDigits = String(row.numero || '').replace(/\D/g, '');
    const facturaCompact = normalize(row.id_excel || '').replace(/\s+/g, '');
    const nombreNorm = normalize(row.nombre || '');
    return (isNumericQuery && numeroDigits && numeroDigits === qDigits)
      || (facturaCompact && facturaCompact === qCompact)
      || (isNumericQuery && qDigits.length === 4 && getJamazonFacturaLast4(row.id_excel) === qDigits)
      || (nombreNorm && nombreNorm === qNorm);
  });
}
function getSelectedJamazonTowns() {
  const raw = $('jamazonTownFilter')?.value || '';
  return raw.split(/[;,]/).map((item) => normalize(item)).filter(Boolean);
}
function getJamazonRowsForTownFilter() {
  const towns = getSelectedJamazonTowns();
  if (!towns.length) return jamazonRows;
  return jamazonRows.filter((row) => {
    const town = normalize(row.municipio || '');
    return towns.some((wanted) => town.includes(wanted));
  });
}
function searchJamazonRows(query, rows = jamazonRows) {
  const q = String(query || '').trim();
  const qNorm = normalize(q);
  const qCompact = qNorm.replace(/\s+/g, '');
  const qDigits = q.replace(/\D/g, '');
  const isNumericQuery = !!qDigits && qDigits.length === q.replace(/\s+/g, '').length;
  const numeroExact = [];
  const numeroPrefix = [];
  const facturaExact = [];
  const factura4 = [];
  const nameMatches = [];

  for (const row of rows) {
    const numero = String(row.numero || '');
    const factura = String(row.id_excel || '');
    const nombre = String(row.nombre || '');
    const nombreNorm = normalize(nombre);
    const numeroDigits = numero.replace(/\D/g, '');
    const facturaCompact = normalize(factura).replace(/\s+/g, '');
    const facturaLast4 = getJamazonFacturaLast4(factura);
    const nombreCompact = nombreNorm.replace(/\s+/g, '');

    if (isNumericQuery) {
      // Regla Jamazon: si hay columna #, los números cortos buscan esa columna.
      // La factura solo entra por coincidencia exacta o por sus 4 últimos dígitos completos.
      if (numeroDigits && numeroDigits === qDigits) { numeroExact.push(row); continue; }
      if (numeroDigits && numeroDigits.startsWith(qDigits)) { numeroPrefix.push(row); continue; }
      if (facturaCompact && facturaCompact === qCompact) { facturaExact.push(row); continue; }
      if (qDigits.length === 4 && facturaLast4 === qDigits) { factura4.push(row); continue; }
      continue;
    }

    const numeroCompact = normalize(numero).replace(/\s+/g, '');
    const exactTextMatch = (!!numeroCompact && numeroCompact === qCompact)
      || (!!facturaCompact && facturaCompact === qCompact)
      || (!!nombreNorm && nombreNorm === qNorm);
    if (exactTextMatch) { numeroExact.push(row); continue; }

    if ((!!qNorm && nombreNorm.includes(qNorm))
      || (!!qCompact && (numeroCompact.includes(qCompact) || facturaCompact.includes(qCompact) || nombreCompact.includes(qCompact)))) {
      nameMatches.push(row);
    }
  }
  if (isNumericQuery && numeroExact.length) return numeroExact.concat(facturaExact);
  return numeroExact.concat(numeroPrefix, facturaExact, factura4, nameMatches);
}
function getJamazonFacturaLast4(value) {
  const text = String(value || '').trim();
  if (!text) return '';
  const beforeSuffix = text.replace(/[-\s]*[01]\s*$/i, '');
  const digits = beforeSuffix.replace(/\D/g, '');
  return digits.slice(-4);
}
function renderJamazonCard(row, selected) {
  const index = jamazonRows.indexOf(row);
  const hasGps = row.latitud && row.longitud;
  return `
    <article class="result-card jamazon-match ${selected ? 'selected' : ''}" data-jz-index="${index}">
      <div class="result-top">
        <div>
          <h3>${escapeHtml(row.nombre || 'Sin nombre')}</h3>
          <small>Número: ${escapeHtml(row.numero || '-')} | Factura: ${escapeHtml(row.id_excel || '-')}</small>
        </div>
        <span class="badge">${escapeHtml(row.municipio || 'Jamazon')}</span>
      </div>
      <p class="hint">${escapeHtml(row.direccion || 'Sin dirección')}</p>
      <p class="hint">Teléfono: ${escapeHtml(row.telefono || '-')} · Peso: ${escapeHtml(row.peso || '-')}</p>
      ${hasGps ? `<p class="hint">GPS: ${Number(row.latitud).toFixed(7)}, ${Number(row.longitud).toFixed(7)}</p>` : ''}
      <div class="jamazon-actions card-actions">
        <button class="ghost jz-card-action" data-action="call" type="button">Llamar</button>
        <button class="ghost jz-card-action" data-action="sms" type="button">Mensaje</button>
      </div>
      <div class="jamazon-icon-actions card-icon-actions">
        <button class="icon-action-btn mapsme-action jz-card-action" data-action="gps" type="button" aria-label="Capturar ubicación" title="Capturar ubicación">
          <svg class="folder-gps-icon" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M4 10.2A3.2 3.2 0 0 1 7.2 7h6l2.6 2.8h9A3.2 3.2 0 0 1 28 13v11.8a3.2 3.2 0 0 1-3.2 3.2H7.2A3.2 3.2 0 0 1 4 24.8V10.2Z" fill="url(#jzFolderBgCard)"/><path d="M4.5 13.2h23" stroke="white" stroke-opacity=".48" stroke-width="1.3"/><path d="M17 22.5s5.4-4.65 5.4-9.05a5.4 5.4 0 1 0-10.8 0c0 4.4 5.4 9.05 5.4 9.05Z" fill="white"/><circle cx="17" cy="13.3" r="2" fill="#1c8cff"/><path d="M12.8 21.2h8.4" stroke="#92f2ff" stroke-width="1.3" stroke-linecap="round"/><defs><linearGradient id="jzFolderBgCard" x1="5" y1="7" x2="27" y2="28"><stop stop-color="#8B5CF6"/><stop offset=".5" stop-color="#2877FF"/><stop offset="1" stop-color="#22D3EE"/></linearGradient></defs></svg>
        </button>
        <button class="icon-action-btn cloud-action jz-card-action" data-action="cloud" type="button" aria-label="Guardar en nube" title="Guardar en nube" ${hasGps ? '' : 'disabled'}>
          <svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M11.5 24h12.2a5.3 5.3 0 0 0 .5-10.58A8.2 8.2 0 0 0 8.3 11.5 6.4 6.4 0 0 0 11.5 24Z" fill="url(#jzCloudBgCard)"/><path d="M16 12v8m0 0 3-3m-3 3-3-3" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><defs><linearGradient id="jzCloudBgCard" x1="7" y1="8" x2="27" y2="25"><stop stop-color="#22D3EE"/><stop offset=".55" stop-color="#8B5CF6"/><stop offset="1" stop-color="#EC4899"/></linearGradient></defs></svg>
        </button>
      </div>
    </article>`;
}
function handleJamazonCardClick(event) {
  const card = event.target.closest('.jamazon-match');
  if (!card) return;
  const index = Number(card.dataset.jzIndex);
  const actionBtn = event.target.closest('.jz-card-action');
  selectJamazonRow(index);
  if (!actionBtn) return;
  event.preventDefault();
  event.stopPropagation();
  const action = actionBtn.dataset.action;
  if (action === 'call') callJamazonClient();
  if (action === 'sms') smsJamazonClient();
  if (action === 'gps') captureJamazonGps();
  if (action === 'cloud') saveJamazonToCloud();
}
function selectJamazonRow(index) {
  jamazonSelected = jamazonRows[index];
  jamazonGps = jamazonSelected?.latitud && jamazonSelected?.longitud
    ? { latitude: Number(jamazonSelected.latitud), longitude: Number(jamazonSelected.longitud), accuracy: 0 }
    : null;
  if (!jamazonSelected) return;
  const box = $('jamazonMatches');
  if (box) {
    box.innerHTML = '';
    box.hidden = true;
  }
  const selectedBox = $('jamazonSelected');
  if (selectedBox) selectedBox.hidden = false;
  $('jzName').textContent = jamazonSelected.nombre || 'Sin nombre';
  $('jzMeta').textContent = `Número: ${jamazonSelected.numero || '-'} | Factura: ${jamazonSelected.id_excel || '-'}`;
  if ($('jzTownBadge')) $('jzTownBadge').textContent = jamazonSelected.municipio || 'Sin municipio';
  $('jzAddress').textContent = `Municipio: ${jamazonSelected.municipio || '-'}
Dirección: ${jamazonSelected.direccion || '-'}`;
  $('jzPhone').textContent = `Teléfono: ${jamazonSelected.telefono || '-'}`;
  $('jzWeight').textContent = `Peso: ${jamazonSelected.peso || '-'}`;
  if ($('jzMessageAll')) $('jzMessageAll').checked = false;
  if ($('jzCloudBtn')) $('jzCloudBtn').disabled = !jamazonGps;
  $('jzGpsStatus').textContent = jamazonGps
    ? 'Cliente seleccionado con GPS. Puedes subirlo a la nube.'
    : 'Cliente seleccionado. Captura GPS antes de guardar en nube.';
}
function callJamazonClient() {
  if (!jamazonSelected?.telefono) return showMessage('Sin teléfono', 'Ese cliente no tiene teléfono en el Excel.');
  window.location.href = `tel:${encodeURIComponent(jamazonSelected.telefono)}`;
}
function smsJamazonClient() {
  if (!jamazonSelected?.telefono) return showMessage('Sin teléfono', 'Ese cliente no tiene teléfono en el Excel.');
  const body = $('jzMessageText')?.value || '';
  window.location.href = `sms:${encodeURIComponent(jamazonSelected.telefono)}${body ? `?body=${encodeURIComponent(body)}` : ''}`;
}
function updateJamazonSmsCounter() {
  const counter = $('jzSmsCounter');
  const text = $('jzMessageText')?.value || '';
  if (!counter) return;
  const gsm7 = /^[\n\r\t @£$¥èéùìòÇØøÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ!"#¤%&'()*+,\-.\/0-9:;<=>?¡A-ZÄÖÑÜ§¿a-zäöñüà^{}\\\[~\]|€]*$/.test(text);
  const length = Array.from(text).length;
  const singleLimit = gsm7 ? 160 : 70;
  const multiLimit = gsm7 ? 153 : 67;
  const segments = length === 0 ? 0 : (length <= singleLimit ? 1 : Math.ceil(length / multiLimit));
  const currentLimit = segments <= 1 ? singleLimit : multiLimit * segments;
  counter.textContent = `${segments} ${segments === 1 ? 'mensaje' : 'mensajes'} · ${length}/${currentLimit} caracteres`;
  counter.classList.toggle('warning', segments > 1);
}

function jamazonDatasetHasConsecutiveField(dataset) {
  if (typeof dataset?.hasConsecutiveField === 'boolean') return dataset.hasConsecutiveField;
  const rows = Array.isArray(dataset?.rows) ? dataset.rows : [];
  return rows.length > 0 && rows.every((row) => String(row.numero || '').trim());
}

function canUseJamazonGlobalMessage() {
  return jamazonDatasets.length > 0 && jamazonDatasets.every(jamazonDatasetHasConsecutiveField);
}

function showJamazonGlobalMessageRestriction() {
  showMessage('Mensaje global no disponible', 'esta opción es solo para tablas que solo contengan tus entregas, no las de todos los choferes');
}

function handleJamazonGlobalMessageToggle(event) {
  if (!event.target.checked || canUseJamazonGlobalMessage()) return;
  event.target.checked = false;
  showJamazonGlobalMessageRestriction();
}

function prepareJamazonMessage() {
  const text = $('jzMessageText')?.value.trim() || '';
  if (!text) return showMessage('Mensaje vacío', 'Escribe el mensaje que quieres enviar.');
  if ($('jzMessageAll')?.checked) {
    if (!canUseJamazonGlobalMessage()) {
      $('jzMessageAll').checked = false;
      return showJamazonGlobalMessageRestriction();
    }
    const phones = [...new Set(jamazonRows.map((row) => row.telefono).filter(Boolean))];
    if (!phones.length) return showMessage('Sin teléfonos', 'No hay teléfonos en el Excel cargado.');
    const first = phones[0];
    localStorage.setItem(JAMAZON_SMS_QUEUE_KEY, JSON.stringify({ phones, text, index: 1, active: true }));
    showMessage('Mensaje masivo preparado', `Se preparó una cola de ${phones.length} teléfonos. Android abrirá el primero; al volver a la app podrás abrir el siguiente.`);
    window.location.href = `sms:${encodeURIComponent(first)}?body=${encodeURIComponent(text)}`;
    return;
  }
  smsJamazonClient();
}
function continueJamazonSmsQueue() {
  const now = Date.now();
  if (jamazonSmsQueuePromptActive || now - lastJamazonSmsQueuePromptAt < 800) return;
  let queue;
  try { queue = JSON.parse(localStorage.getItem(JAMAZON_SMS_QUEUE_KEY) || 'null'); }
  catch { queue = null; }
  if (!queue?.active || !Array.isArray(queue.phones)) return;
  jamazonSmsQueuePromptActive = true;
  lastJamazonSmsQueuePromptAt = now;
  try {
  if (queue.index >= queue.phones.length) {
    localStorage.removeItem(JAMAZON_SMS_QUEUE_KEY);
    showMessage('Mensajes completados', 'Ya se abrió la cola completa de mensajes.');
    return;
  }
  const next = queue.phones[queue.index];
  const remaining = queue.phones.length - queue.index;
  const openNext = confirm(`Quedan ${remaining} mensajes por abrir. ¿Abrir el próximo SMS?`);
  if (!openNext) {
    localStorage.removeItem(JAMAZON_SMS_QUEUE_KEY);
    showMessage('Envío masivo cancelado', 'Se cancelaron los mensajes restantes. El aviso no volverá a aparecer.');
    return;
  }
  queue.index += 1;
  localStorage.setItem(JAMAZON_SMS_QUEUE_KEY, JSON.stringify(queue));
  window.location.href = `sms:${encodeURIComponent(next)}?body=${encodeURIComponent(queue.text || '')}`;
  } finally {
    jamazonSmsQueuePromptActive = false;
  }
}
function captureJamazonGps() {
  if (!navigator.geolocation) return showMessage('GPS no disponible', 'Este equipo no permite capturar ubicación GPS.', { id: 'location-settings', label: 'Abrir ubicación' });
  $('jzGpsStatus').textContent = 'Buscando ubicación actual...';
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      jamazonGps = { latitude: pos.coords.latitude, longitude: pos.coords.longitude, accuracy: pos.coords.accuracy };
      if (jamazonSelected) {
        jamazonSelected.latitud = jamazonGps.latitude;
        jamazonSelected.longitud = jamazonGps.longitude;
        persistJamazonRows();
      }
      renderJamazonMatchesForSelected();
      $('jzGpsStatus').textContent = `GPS capturado y agregado al cliente: ${jamazonGps.latitude.toFixed(7)}, ${jamazonGps.longitude.toFixed(7)} · precisión ${Math.round(jamazonGps.accuracy)} m.`;
    },
    (error) => {
      const denied = error && error.code === 1;
      $('jzGpsStatus').textContent = 'No se pudo capturar GPS.';
      showMessage(
        denied ? 'Permiso de ubicación' : 'GPS no disponible',
        denied ? 'Activa ubicación para la app en Ajustes > Permisos.' : 'Activa el GPS y vuelve a intentar.',
        { id: denied ? 'app-settings' : 'location-settings', label: denied ? 'Abrir ajustes' : 'Abrir ubicación' }
      );
    },
    { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
  );
}
async function saveJamazonToCloud() {
  if (!jamazonSelected) return showMessage('Sin cliente', 'Selecciona primero un cliente del Excel.');
  if (!jamazonGps && !(jamazonSelected.latitud && jamazonSelected.longitud)) return showMessage('Falta GPS', 'Captura primero la ubicación actual.');
  $('cloudDescriptionText').value = jamazonSelected.descripcion || '';
  $('cloudDescriptionDialog').showModal();
}
async function uploadJamazonToCloudAfterDescription() {
  if (!jamazonSelected) return $('cloudDescriptionDialog').close();
  const description = $('cloudDescriptionText').value.trim();
  jamazonSelected.descripcion = description;
  persistJamazonRows();
  $('cloudDescriptionDialog').close();
  const client = buildJamazonCloudClient(jamazonSelected);
  try { queueClient(client); }
  catch (error) { return showMessage('No se pudo guardar', 'No se pudo guardar el envío pendiente. Libera espacio y vuelve a intentarlo.'); }
  renderJamazonSummary();
  showMessage('Cliente guardado en el teléfono', 'Se enviará al recuperar conexión con la app abierta o al volver a abrirla. Consulta los pendientes en el menú.');
  await syncPendingAndCloud();
}
function buildJamazonCloudClient(row) {
  const phone = row.telefono || '';
  if (!row.cloudClientId) { row.cloudClientId = crypto.randomUUID(); persistJamazonRows(); }
  return {
    id: row.cloudClientId,
    fullName: row.nombre || `Cliente ${row.numero || phone || 'Jamazon'}`,
    identity: phone,
    phone,
    description: row.descripcion || '',
    latitude: Number(row.latitud ?? jamazonGps?.latitude),
    longitude: Number(row.longitud ?? jamazonGps?.longitude),
    updatedAt: new Date().toISOString(),
  };
}
function flushJamazonPendingCloud() {
  if (cloudSyncPromise) return cloudSyncPromise;
  if (!jamazonPendingCloud.length || !cloudReady || !navigator.onLine) return Promise.resolve({ uploaded: 0, duplicates: [] });
  cloudSyncPromise = (async () => {
    const result = { uploaded: 0, duplicates: [] };
    for (const snapshot of [...jamazonPendingCloud]) {
      const current = jamazonPendingCloud.find(item => item.id === snapshot.id);
      if (current !== snapshot) continue;
      const outcome = snapshot._deleted
        ? { status: await deleteCloudClient(snapshot.id) ? 'saved' : 'error' }
        : await saveCloudClient(snapshot);
      if (outcome.status === 'error') break;
      if (outcome.status === 'duplicate') result.duplicates.push(outcome);
      else result.uploaded += 1;
      // Persist the cache first. Never drop a newer edit queued while awaiting HTTP.
      clients = loadClients();
      persist({ skipRender: true });
      const remaining = jamazonPendingCloud.filter(item => item !== snapshot);
      localStorage.setItem(JAMAZON_PENDING_KEY, JSON.stringify(remaining));
      jamazonPendingCloud = remaining;
    }
    return result;
  })().catch(error => {
    console.error('Sincronización pendiente, se reintentará:', error);
    return { uploaded: 0, duplicates: [] };
  }).finally(() => {
    cloudSyncPromise = null;
    refreshStats();
    renderJamazonSummary();
    renderResults();
  });
  return cloudSyncPromise;
}

async function syncPendingAndCloud(options = {}) {
  if (!cloudReady || !navigator.onLine) return { cloudUpdated: false, duplicates: [], uploaded: 0 };
  const result = await flushJamazonPendingCloud();
  const cloudUpdated = await syncCloudClients();
  if (options.notifyDuplicates !== false) showCloudDuplicateNotice(result.duplicates);
  return { cloudUpdated, duplicates: result.duplicates, uploaded: result.uploaded };
}

function syncCloudClients() {
  if (cloudRefreshPromise) return cloudRefreshPromise;
  if (!cloudReady || !navigator.onLine) return Promise.resolve(false);
  cloudRefreshPromise = (async () => {
    await loadCloudSummary();
    clients = loadJamazonPendingCloud();
    lastCloudSyncError = '';
    return true;
  })().catch((error) => {
    console.error('Error sincronizando la base desde Supabase:', error);
    lastCloudSyncError = describeCloudSyncError(error);
    refreshStats('Sin conexión');
    return false;
  }).finally(() => {
    cloudRefreshPromise = null;
  });
  return cloudRefreshPromise;
}

function renderJamazonMatchesForSelected() {
  if (!jamazonSelected) return;
  const box = $('jamazonMatches');
  if (box) box.innerHTML = renderJamazonCard(jamazonSelected, true);
}
function onlyDigits(value) {
  return String(value || '').replace(/\D/g, '');
}
function sameLastDigits(a, b, n) {
  return a.length >= n && b.length >= n && a.slice(-n) === b.slice(-n);
}

// --- Reporte de entregas / QR ---
let reportOrders = loadReportOrders();
let qrStream = null;
let qrFrame = null;
let qrScanning = false;
let lastQrValue = '';
function loadReportOrders() {
  try { const value = JSON.parse(localStorage.getItem(REPORT_KEY) || '[]'); return Array.isArray(value) ? value : []; }
  catch { return []; }
}
function persistReportOrders() {
  localStorage.setItem(REPORT_KEY, JSON.stringify(reportOrders));
  renderReportOrders();
}
function reportDatasetsWithConsecutive() {
  return jamazonDatasets.filter(jamazonDatasetHasConsecutiveField);
}
function refreshReportDatasetOptions() {
  const select = $('reportDatasetSelect');
  const button = $('replaceReportDatasetBtn');
  if (!select || !button) return;
  const previous = select.value;
  const datasets = reportDatasetsWithConsecutive();
  select.innerHTML = datasets.length
    ? datasets.map((dataset) => `<option value="${escapeHtml(dataset.id)}">${escapeHtml(dataset.name)} · ${(dataset.rows || []).length} órdenes</option>`).join('')
    : '<option value="">No hay tablas con consecutivos</option>';
  if (datasets.some((dataset) => dataset.id === previous)) select.value = previous;
  button.disabled = !datasets.length;
}
function requestReplaceReportFromDataset() {
  const dataset = reportDatasetsWithConsecutive().find((item) => item.id === $('reportDatasetSelect')?.value);
  if (!dataset) return showMessage('Tabla no disponible', 'Carga primero una tabla que tenga el campo de número consecutivo.');
  const validRows = (dataset.rows || []).filter((row) => String(row.id_excel || '').trim());
  if (!validRows.length) return showMessage('Tabla sin órdenes', 'La tabla seleccionada no contiene facturas válidas para el reporte.');
  showMessage(
    'Sustituir reporte',
    `Se eliminarán las ${reportOrders.length} órdenes actuales y se cargarán ${validRows.length} órdenes de ${dataset.name}.`,
    { id: 'replace-report-orders', label: 'Sí, sustituir', cancelLabel: 'Atrás' }
  );
}
function compareReportConsecutive(a, b) {
  return String(a.numero || '').localeCompare(String(b.numero || ''), 'es', { numeric: true, sensitivity: 'base' });
}
function replaceReportFromSelectedDataset() {
  const dataset = reportDatasetsWithConsecutive().find((item) => item.id === $('reportDatasetSelect')?.value);
  if (!dataset) return showMessage('Tabla no disponible', 'La tabla ya no está cargada o no tiene consecutivos.');
  const rows = [...(dataset.rows || [])].filter((row) => String(row.id_excel || '').trim()).sort(compareReportConsecutive);
  if (!rows.length) return showMessage('Tabla sin órdenes', 'La tabla seleccionada no contiene facturas válidas para el reporte.');
  reportOrders = rows.map((row) => reportOrderFromExcel(String(row.id_excel).trim(), row));
  reportOrders.forEach((item, index) => { item.pending = normalize(rows[index].estado) === 'pendiente'; });
  localStorage.removeItem(REPORT_EXPORT_KEY);
  persistReportOrders();
  if ($('qrStatus')) $('qrStatus').textContent = `${dataset.name} sustituyó el reporte: ${reportOrders.length} órdenes cargadas.`;
  showMessage('Reporte sustituido', `Se cargaron ${reportOrders.length} órdenes de ${dataset.name} en el orden de sus consecutivos.`);
}
function extractReportCode(value) {
  let raw = String(value || '').trim();
  if (raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw);
      raw = typeof parsed?.code === 'string' ? parsed.code.trim() : '';
    } catch { return ''; }
  }
  return raw;
}
function reportOrderFromExcel(code, row) {
  return {
    code,
    factura: String(row.id_excel || '').trim(),
    ciudad: String(row.municipio || '').trim(),
    nombre: String(row.nombre || '').trim(),
    direccion: String(row.direccion || '').trim(),
    telefono: String(row.telefono || '').trim(),
    peso: String(row.peso || '').trim(),
    pending: false,
    scannedAt: new Date().toISOString(),
  };
}
function reportRowSignature(row) {
  return JSON.stringify([row.municipio, row.nombre, row.direccion, row.telefono, row.peso].map((value) => String(value || '').trim()));
}
function playReportSignal(kind) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const context = new AudioCtx();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const frequencies = { success: 880, duplicate: 480, error: 190 };
    oscillator.frequency.value = frequencies[kind] || 440;
    oscillator.type = kind === 'error' ? 'sawtooth' : 'sine';
    gain.gain.setValueAtTime(.16, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001, context.currentTime + (kind === 'success' ? .14 : .28));
    oscillator.connect(gain); gain.connect(context.destination); oscillator.start(); oscillator.stop(context.currentTime + .3);
    oscillator.addEventListener('ended', () => context.close());
  } catch {}
  if (navigator.vibrate) navigator.vibrate(kind === 'success' ? 70 : kind === 'duplicate' ? [60, 50, 60] : [180, 70, 180]);
}
function setReportStatus(kind, text) {
  $('qrStatus').textContent = text;
  $('qrStatus').dataset.kind = kind;
  playReportSignal(kind);
}
function addReportCode(value) {
  const code = extractReportCode(value);
  if (!code) { setReportStatus('error', 'QR inválido: no contiene un campo code válido.'); return false; }
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{3,79}$/.test(code)) { setReportStatus('error', 'Código no válido. Ejemplo: TAB121226032-0.'); return false; }
  if (reportOrders.some((item) => item.code === code)) {
    setReportStatus('duplicate', `${code} ya estaba registrado; no se duplicó.`);
    return false;
  }
  const matches = jamazonRows.filter((row) => String(row.id_excel || '').trim() === code);
  if (!matches.length) { setReportStatus('error', `${code} no existe en las tablas Excel cargadas.`); return false; }
  const signatures = new Set(matches.map(reportRowSignature));
  if (signatures.size > 1) { setReportStatus('error', `${code} tiene datos contradictorios en los Excel. Revisa las tablas.`); return false; }
  reportOrders.push(reportOrderFromExcel(code, matches[0]));
  persistReportOrders();
  $('reportCode').value = '';
  setReportStatus('success', `${code} agregado correctamente. Total: ${reportOrders.length}.`);
  return true;
}
function renderReportOrders() {
  const box = $('reportOrders');
  if (!box) return;
  if ($('reportCount')) $('reportCount').textContent = reportOrders.length;
  if (!reportOrders.length) {
    box.innerHTML = '<tr><td colspan="8" class="hint">Todavía no hay pedidos registrados.</td></tr>';
    return;
  }
  const delivered = reportOrders.map((item, index) => ({ item, index })).filter(({ item }) => !item.pending);
  const pending = reportOrders.map((item, index) => ({ item, index })).filter(({ item }) => item.pending);
  const renderRow = ({ item, index }) => `<tr class="${item.pending ? 'report-row-pending' : ''}"><td>${index + 1}</td><td>${escapeHtml(item.factura || item.code)}</td><td>${escapeHtml(item.ciudad || '')}</td><td>${escapeHtml(item.nombre || '')}</td><td>${escapeHtml(item.direccion || '')}</td><td>${escapeHtml(item.telefono || '')}</td><td>${escapeHtml(item.peso || '')}</td><td><div class="report-row-actions"><button class="ghost report-pending ${item.pending ? 'active' : ''}" data-report-index="${index}" type="button" aria-label="${item.pending ? 'Quitar marca pendiente' : 'Marcar pendiente'}" title="Pendiente">P</button><button class="danger-btn report-remove" data-report-index="${index}" type="button" aria-label="Quitar pedido">×</button></div></td></tr>`;
  const pendingSection = pending.length ? `<tr class="report-pending-label"><td colspan="8">PENDIENTE</td></tr>${pending.map(renderRow).join('')}` : '';
  box.innerHTML = `${delivered.map(renderRow).join('')}${pendingSection}`;
}
function buildWhatsAppReportText() {
  const title = $('reportDriver')?.value.trim() || '';
  const delivered = reportOrders.filter((item) => !item.pending).map(formatReportTextRow);
  const pending = reportOrders.filter((item) => item.pending).map(formatReportTextRow);
  let text = title;
  if (delivered.length) text += `${text ? '\n' : ''}${delivered.join('\n')}`;
  if (pending.length) text += `${text ? '\n\n' : ''}PENDIENTE\n${pending.join('\n')}`;
  return text;
}
function formatReportTextRow(item) {
  return [item.factura || item.code, item.ciudad].join(' | ');
}
function toggleReportPending(index) {
  if (!reportOrders[index]) return;
  reportOrders[index].pending = !reportOrders[index].pending;
  persistReportOrders();
}
async function startQrScanner() {
  if (qrScanning) return;
  if (!jamazonRows.length) return setReportStatus('error', 'Importa primero las tablas Excel en Jamazon Call.');
  qrScanning = true;
  $('qrStatus').textContent = 'Abriendo cámara…';
  $('stopQrBtn').hidden = false; $('startQrBtn').hidden = true;
  try {
    const nativeScanner = window.Capacitor?.Plugins?.CapacitorBarcodeScanner;
    if (nativeScanner?.scanBarcode) {
      while (qrScanning) {
        const result = await nativeScanner.scanBarcode({ hint: 0, scanInstructions: `Pedidos registrados: ${reportOrders.length}. Apunta al próximo QR`, scanButton: false, cameraDirection: 1, scanOrientation: 1, android: { scanningLibrary: 'zxing' } });
        if (!result?.ScanResult) break;
        addReportCode(result.ScanResult);
        await new Promise((resolve) => setTimeout(resolve, 180));
      }
      stopQrScanner();
      return;
    }
    if (!('BarcodeDetector' in window)) throw new Error('Este equipo no ofrece lector QR. Usa la entrada manual.');
    const detector = new BarcodeDetector({ formats: ['qr_code'] });
    qrStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    const video = $('qrVideo');
    video.srcObject = qrStream; video.hidden = false; await video.play();
    const detect = async () => {
      if (!qrStream || !qrScanning) return;
      const codes = await detector.detect(video).catch(() => []);
      const raw = codes[0]?.rawValue || '';
      if (raw && raw !== lastQrValue) { lastQrValue = raw; addReportCode(raw); }
      if (!raw) lastQrValue = '';
      qrFrame = requestAnimationFrame(detect);
    };
    detect();
  } catch (error) { stopQrScanner(); $('qrStatus').textContent = error.message || 'No se pudo abrir la cámara.'; }
}
function stopQrScanner() {
  qrScanning = false;
  lastQrValue = '';
  if (qrFrame) cancelAnimationFrame(qrFrame);
  qrFrame = null;
  if (qrStream) qrStream.getTracks().forEach((track) => track.stop());
  qrStream = null;
  if ($('qrVideo')) { $('qrVideo').srcObject = null; $('qrVideo').hidden = true; }
  if ($('stopQrBtn')) $('stopQrBtn').hidden = true;
  if ($('startQrBtn')) $('startQrBtn').hidden = false;
}
function buildReportExcelRows() {
  const rows = [['#', 'Factura', 'Ciudad', 'Nombre del destinatario', 'Dirección', 'Teléfono', 'Peso', 'Estado']];
  orderedReportOrders().forEach((item, index) => rows.push([index + 1, String(item.factura || item.code), item.ciudad, item.nombre, item.direccion, String(item.telefono || ''), String(item.peso || ''), item.pending ? 'Pendiente' : 'Entregada']));
  return rows;
}
function orderedReportOrders() {
  return reportOrders.filter((item) => !item.pending).concat(reportOrders.filter((item) => item.pending));
}
function addExportedReportToJamazon(fileName) {
  const id = normalize(fileName).replace(/[^a-z0-9]+/g, '-') || crypto.randomUUID();
  const rows = orderedReportOrders().map((item, index) => ({
    numero: String(index + 1),
    id_excel: String(item.factura || item.code),
    municipio: String(item.ciudad || ''),
    nombre: String(item.nombre || ''),
    direccion: String(item.direccion || ''),
    telefono: String(item.telefono || ''),
    peso: String(item.peso || ''),
    estado: item.pending ? 'Pendiente' : 'Entregada',
    descripcion: '',
    fuente: fileName,
  }));
  const dataset = { id, name: fileName, importedAt: new Date().toISOString(), hasConsecutiveField: true, sourceType: 'delivery-report', rows };
  jamazonDatasets = jamazonDatasets.filter((item) => item.id !== id).concat(dataset);
  jamazonRows = flattenJamazonDatasets();
  jamazonMeta = { files: jamazonDatasets.map((item) => ({ name: item.name, importedAt: item.importedAt })), importedAt: dataset.importedAt, rows: jamazonRows.length };
  persistJamazonRows();
  renderJamazonFileState();
  renderJamazonSummary();
  renderJamazonMatches();
}
function reportExportSignature() {
  return JSON.stringify(reportOrders.map((item) => [item.code, item.factura, item.ciudad, item.nombre, item.direccion, item.telefono, item.peso, Boolean(item.pending)]));
}
function reportDatasetSignature(dataset) {
  return JSON.stringify((dataset?.rows || []).map((item) => [item.id_excel, item.id_excel, item.municipio, item.nombre, item.direccion, item.telefono, item.peso, normalize(item.estado) === 'pendiente']));
}
function loadReportExportState() {
  try {
    const saved = JSON.parse(localStorage.getItem(REPORT_EXPORT_KEY) || 'null');
    if (saved?.fileName && saved?.signature) return saved;
  } catch {}
  const legacy = [...jamazonDatasets].reverse().find((dataset) => dataset.sourceType === 'delivery-report' || /^reporte-entregas-/i.test(dataset.name || ''));
  return legacy ? { fileName: legacy.name, signature: reportDatasetSignature(legacy) } : null;
}
function requestReportExport() {
  if (!reportOrders.length) return showMessage('Reporte vacío', 'Agrega al menos un pedido.');
  if (typeof XLSX === 'undefined') return showMessage('Exportación no disponible', 'No se cargó el módulo Excel.');
  const previous = loadReportExportState();
  if (previous?.signature === reportExportSignature()) return showMessage('Tabla ya creada', 'La tabla ya está creada.');
  if (previous) {
    return showMessage('La tabla tiene cambios', '¿Deseas reescribir la tabla anterior?', { id: 'overwrite-report-table', label: 'Sí', cancelLabel: 'No' });
  }
  requestReportTableCleanup(false);
}
function requestReportTableCleanup(overwrite) {
  const action = overwrite ? 'create-report-table-overwrite' : 'create-report-table';
  showMessage('Preparar tabla de entregas', 'si ya tienes todas tus ordenes listas, se eliminaran las tablas generales para no duplicar datos', { id: action, label: 'OK', cancelLabel: 'Atrás' });
  if (overwrite) $('dialogAction').dataset.action = 'create-report-table';
}
function removeGeneralJamazonDatasets() {
  jamazonDatasets = jamazonDatasets.filter(jamazonDatasetHasConsecutiveField);
  jamazonRows = flattenJamazonDatasets();
}
function exportReportXlsx() {
  if (!reportOrders.length) return showMessage('Reporte vacío', 'Agrega al menos un pedido.');
  if (typeof XLSX === 'undefined') return showMessage('Exportación no disponible', 'No se cargó el módulo Excel.');
  const sheet = XLSX.utils.aoa_to_sheet(buildReportExcelRows());
  sheet['!cols'] = [{ wch: 5 }, { wch: 22 }, { wch: 18 }, { wch: 28 }, { wch: 40 }, { wch: 18 }, { wch: 12 }, { wch: 12 }];
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, 'Pedidos');
  const now = new Date();
  const stamp = `${now.toISOString().slice(0, 10)}-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
  const previous = loadReportExportState();
  const fileName = previous?.fileName || `reporte-entregas-${stamp}.xlsx`;
  removeGeneralJamazonDatasets();
  addExportedReportToJamazon(fileName);
  localStorage.setItem(REPORT_EXPORT_KEY, JSON.stringify({ fileName, signature: reportExportSignature() }));
  const android = window.RutaClienteAndroid;
  if (android?.saveExcelFile) {
    const base64 = XLSX.write(book, { bookType: 'xlsx', type: 'base64' });
    $('qrStatus').textContent = 'Tabla cargada en Jamazon. Elige dónde guardar el Excel.';
    android.saveExcelFile(fileName, base64);
    return;
  }
  XLSX.writeFile(book, fileName);
  showMessage('Excel creado', 'La tabla se descargó y también quedó cargada en Jamazon Call.');
}
function shareReport() {
  const title = $('reportDriver')?.value.trim() || '';
  if (!title) {
    showMessage('Encabezado obligatorio', 'Escribe el encabezado del informe antes de compartirlo por WhatsApp.');
    $('messageDialog').dataset.focusTarget = 'reportDriver';
    return;
  }
  if (!reportOrders.length) return showMessage('Reporte vacío', 'Agrega al menos una orden.');
  try {
    const text = buildWhatsAppReportText();
    if (window.RutaClienteAndroid?.shareToWhatsApp) {
      window.RutaClienteAndroid.shareToWhatsApp(text);
      return;
    }
    window.location.href = `https://wa.me/?text=${encodeURIComponent(text)}`;
  } catch {
    showMessage('No se pudo abrir WhatsApp', 'Comprueba que WhatsApp esté instalado y vuelve a intentarlo.');
  }
}
function handleExcelExportFinished() {
  const android = window.RutaClienteAndroid;
  if (!android?.consumeExcelExportResult) return;
  try {
    const result = JSON.parse(android.consumeExcelExportResult() || '{}');
    if (result.saved) showMessage('Excel guardado', `${result.name || 'El archivo'} se guardó y la tabla quedó cargada en Jamazon Call.`);
    else if (result.cancelled) showMessage('Tabla cargada en Jamazon', 'Cancelaste el guardado del archivo, pero la tabla sí quedó disponible en Jamazon Call.');
    else showMessage('Tabla cargada en Jamazon', `La tabla quedó disponible en Jamazon Call, aunque no se pudo guardar el archivo. ${result.error || ''}`.trim());
  } catch (error) { console.error('Resultado de exportación inválido:', error); }
}
$('startQrBtn')?.addEventListener('click', startQrScanner);
$('stopQrBtn')?.addEventListener('click', stopQrScanner);
$('addReportCodeBtn')?.addEventListener('click', () => addReportCode($('reportCode').value));
$('reportCode')?.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); addReportCode(event.target.value); } });
$('reportOrders')?.addEventListener('click', (event) => {
  const pendingButton = event.target.closest('.report-pending');
  if (pendingButton) return toggleReportPending(Number(pendingButton.dataset.reportIndex));
  const removeButton = event.target.closest('.report-remove');
  if (!removeButton) return;
  reportOrders.splice(Number(removeButton.dataset.reportIndex), 1);
  persistReportOrders();
});
$('reportDataDetails')?.addEventListener('toggle', (event) => {
  if ($('reportDataSummary')) $('reportDataSummary').textContent = event.target.open ? 'Ocultar datos' : 'Ver datos';
});
$('shareReportBtn')?.addEventListener('click', shareReport);
$('exportReportBtn')?.addEventListener('click', requestReportExport);
$('replaceReportDatasetBtn')?.addEventListener('click', requestReplaceReportFromDataset);
window.addEventListener('rutaClienteExcelExportFinished', handleExcelExportFinished);
$('clearReportBtn')?.addEventListener('click', () => { if (reportOrders.length && confirm('¿Vaciar todas las órdenes del reporte?')) { reportOrders = []; localStorage.removeItem(REPORT_EXPORT_KEY); persistReportOrders(); } });
$('reportDriver')?.addEventListener('input', (event) => localStorage.setItem(REPORT_DRIVER_KEY, event.target.value));
if ($('reportDriver')) $('reportDriver').value = localStorage.getItem(REPORT_DRIVER_KEY) || '';
refreshReportDatasetOptions();
renderReportOrders();
