const STORAGE_KEY = 'rutaCliente.clients.v1';
const SUPABASE_URL = 'https://tlhtudtxygfagpenghbo.supabase.co';
const SUPABASE_KEY = 'sb_publishable_YucTepmrIvv3UcJUOZ5yOg_o5ijeQjZ';
const SUPABASE_TABLE = 'clientes';
const $ = (id) => document.getElementById(id);
let clients = loadClients();
let cloudReady = Boolean(SUPABASE_URL && SUPABASE_KEY);
let searchTimer = null;

const screens = document.querySelectorAll('.screen');
document.querySelectorAll('[data-go]').forEach((btn) => btn.addEventListener('click', () => showScreen(btn.dataset.go)));
$('gpsBtn').addEventListener('click', captureGps);
$('clientForm').addEventListener('submit', saveClient);
$('clearFormBtn').addEventListener('click', clearForm);
$('searchInput').addEventListener('input', scheduleSearch);
document.addEventListener('click', (event) => {
  const btn = event.target.closest('.mapsme-btn');
  if (!btn) return;
  event.preventDefault();
  openMapsMe(btn.dataset.clientId);
});
$('dialogClose').addEventListener('click', () => $('messageDialog').close());
$('dialogAction')?.addEventListener('click', () => {
  const action = $('dialogAction').dataset.action;
  $('messageDialog').close();
  if (action === 'app-settings') openAppSettings();
  if (action === 'location-settings') openLocationSettings();
});
$('topMenuBtn')?.addEventListener('click', () => $('topMenuDialog').showModal());
$('topMenuClose')?.addEventListener('click', () => $('topMenuDialog').close());

refreshStats();
renderResults();
loadCloudSummary();

function showScreen(id) {
  screens.forEach((screen) => screen.classList.toggle('active', screen.id === id));
  if (id === 'search') setTimeout(() => $('searchInput').focus(), 80);
}

function loadClients() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
  catch { return []; }
}
function persist(options = {}) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(clients));
  refreshStats(options.statusText);
  if (!options.skipRender) renderResults();
}
function refreshStats(statusText) {
  $('totalClients').textContent = clients.length;
  if ($('menuTotalClients')) $('menuTotalClients').textContent = clients.length;
  const label = statusText || (cloudReady ? 'Nube' : 'Local');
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
  $('messageDialog').showModal();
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
  const lat = Number($('latitude').value.replace(',', '.'));
  const lon = Number($('longitude').value.replace(',', '.'));
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return showMessage('Coordenadas inválidas', 'Revisa latitud y longitud antes de guardar.');

  const id = $('clientId').value || crypto.randomUUID();
  const existing = clients.findIndex((client) => client.id === id);
  const client = {
    id,
    fullName: $('fullName').value.trim(),
    identity: $('identity').value.trim(),
    description: $('description').value.trim(),
    latitude: lat,
    longitude: lon,
    updatedAt: new Date().toISOString(),
  };
  if (existing >= 0) clients[existing] = client;
  else clients.unshift(client);
  persist();

  const savedInCloud = await saveCloudClient(client, existing >= 0);
  clearForm();
  showMessage(
    'Cliente guardado',
    savedInCloud
      ? 'La información quedó guardada en la nube y también en este dispositivo.'
      : 'La información quedó guardada en este dispositivo. La nube queda pendiente hasta completar la clave pública de Supabase.'
  );
  showScreen('home');
}
function clearForm() {
  $('clientForm').reset();
  $('clientId').value = '';
  $('gpsStatus').textContent = 'Puedes capturar por GPS o escribir/ajustar las coordenadas manualmente.';
}
function editClient(id) {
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
  const client = clients.find((item) => item.id === id);
  if (!client) return;
  if (!confirm(`¿Borrar a ${client.fullName}?`)) return;
  clients = clients.filter((item) => item.id !== id);
  persist();
  await deleteCloudClient(id);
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
  if (cloudReady) {
    $('results').innerHTML = emptyState('Buscando coincidencias en la nube...');
    const cloudResults = await searchCloudClients(query);
    if (cloudResults) clients = cloudResults;
  }
  renderResults();
}
function renderResults() {
  const query = normalize($('searchInput').value);
  const results = $('results');
  if (!query) {
    results.innerHTML = emptyState('Escribe parte del nombre para buscar clientes. No se cargará la lista completa.');
    return;
  }
  const list = clients
    .filter((client) => normalize(client.fullName).includes(query))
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
          <small>Identidad: ${escapeHtml(client.identity)}</small>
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
        <button class="ghost" onclick="editClient('${client.id}')">Modificar</button>
        <button class="danger-btn" onclick="deleteClient('${client.id}')">Borrar</button>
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
function toDbClient(client) {
  return {
    id: client.id,
    nombre_completo: client.fullName,
    identidad: client.identity,
    descripcion: client.description || '',
    latitud: client.latitude,
    longitud: client.longitude,
    actualizado_en: client.updatedAt || new Date().toISOString(),
  };
}
function fromDbClient(row) {
  return {
    id: row.id,
    fullName: row.nombre_completo,
    identity: row.identidad,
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
    const response = await fetch(`${SUPABASE_URL}/rest/v1/${SUPABASE_TABLE}?select=id`, {
      method: 'HEAD',
      headers: supabaseHeaders({ Prefer: 'count=exact' }),
    });
    const total = response.headers.get('content-range')?.split('/')?.[1];
    if (total && total !== '*') {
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
    const safeQuery = encodeURIComponent(`*${query.replace(/[,*()]/g, ' ')}*`);
    const url = `${SUPABASE_URL}/rest/v1/${SUPABASE_TABLE}?select=*&nombre_completo=ilike.${safeQuery}&order=actualizado_en.desc&limit=20`;
    const response = await fetch(url, { headers: supabaseHeaders() });
    if (!response.ok) throw new Error(await response.text());
    refreshStats('Nube');
    return (await response.json()).map(fromDbClient);
  } catch (error) {
    console.error('Error buscando en Supabase:', error);
    refreshStats('Local');
    return null;
  }
}
async function saveCloudClient(client, exists) {
  if (!cloudReady) return false;
  try {
    const method = exists ? 'PATCH' : 'POST';
    const url = exists
      ? `${SUPABASE_URL}/rest/v1/${SUPABASE_TABLE}?id=eq.${encodeURIComponent(client.id)}`
      : `${SUPABASE_URL}/rest/v1/${SUPABASE_TABLE}`;
    const response = await fetch(url, {
      method,
      headers: supabaseHeaders({ Prefer: 'return=minimal' }),
      body: JSON.stringify(toDbClient(client)),
    });
    if (!response.ok) throw new Error(await response.text());
    refreshStats('Nube');
    return true;
  } catch (error) {
    console.error('Error guardando en Supabase:', error);
    refreshStats('Local');
    return false;
  }
}
async function deleteCloudClient(id) {
  if (!cloudReady) return false;
  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/${SUPABASE_TABLE}?id=eq.${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: supabaseHeaders({ Prefer: 'return=minimal' }),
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
