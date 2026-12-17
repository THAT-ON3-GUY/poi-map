// app.js — builds the map and connects the panel, popups and forms to the data.

const SEATTLE = [47.6062, -122.3321];
const MIN_ZOOM_FOR_PUBLIC_DATA = 11;

// =====================================================================
//  Map and layers
// =====================================================================
const map = L.map('map').setView(SEATTLE, 12);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
}).addTo(map);

const publicLayer = L.layerGroup().addTo(map);   // round dots: public OSM places
const collectionLayers = new Map();              // collection id -> layer of pins

const $ = id => document.getElementById(id);
const setStatus = msg => { $('status').textContent = msg; };

// Small helper for building DOM elements without innerHTML.
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'onclick' || k === 'onchange' || k === 'oninput') node[k] = v;
    else if (k === 'text') node.textContent = v;
    else node.setAttribute(k, v);
  }
  node.append(...children);
  return node;
}

// =====================================================================
//  Saved collections on the map
// =====================================================================
function renderCollections() {
  collectionLayers.forEach(layer => map.removeLayer(layer));
  collectionLayers.clear();

  for (const c of Store.state.collections) {
    const layer = L.layerGroup();
    for (const f of c.features) {
      const [lng, lat] = f.geometry.coordinates;
      L.marker([lat, lng], { icon: pinIcon(c.color), title: f.properties.name || '' })
        .bindPopup(() => savedPlacePopup(c, f))
        .addTo(layer);
    }
    collectionLayers.set(c.id, layer);
    if (c.visible) layer.addTo(map);
  }
  renderPanel();
}

function savedPlacePopup(collection, feature) {
  const p = feature.properties;
  const div = el('div', { class: 'popup' });
  div.innerHTML = infoHtml(p) +
    (p.notes ? `<div class="notes"><b>My notes:</b> ${esc(p.notes)}</div>` : '') +
    (p.tip ? `<div class="tip">💡 ${esc(p.tip)}</div>` : '') +
    `<div class="meta" style="margin-top:6px">In: ${esc(collection.name)}</div>`;
  div.append(el('div', { class: 'actions' },
    el('button', { text: 'Remove from collection', onclick: () => {
      Store.removePlace(collection.id, p.id);
      map.closePopup();
      renderCollections();
    } })
  ));
  return div;
}

function zoomToCollection(c) {
  if (!c.visible) { Store.setVisible(c.id, true); renderCollections(); }
  const points = c.features.map(f => [f.geometry.coordinates[1], f.geometry.coordinates[0]]);
  if (points.length) map.fitBounds(points, { padding: [40, 40], maxZoom: 15 });
  else setStatus(`"${c.name}" is empty — add a place to it first.`);
}

// =====================================================================
//  Side panel: list of collections
// =====================================================================
function renderPanel() {
  const list = $('collectionList');
  list.replaceChildren();

  for (const c of Store.state.collections) {
    const row = el('li', {},
      el('input', { type: 'checkbox', 'aria-label': `Show ${c.name}`,
        onchange: e => { Store.setVisible(c.id, e.target.checked); renderCollections(); } }),
      el('input', { type: 'color', value: c.color, title: 'Change pin color',
        onchange: e => { Store.setColor(c.id, e.target.value); renderCollections(); } }),
      el('button', { class: 'name', title: 'Zoom to this collection', text: c.name,
        onclick: () => zoomToCollection(c) }),
      el('span', { class: 'count', text: `(${c.features.length})` }),
      el('button', { class: 'icon', title: 'Rename', text: '✎', onclick: () => renameCollection(c) }),
      el('button', { class: 'icon', title: 'Download as a .geojson file', text: '⤓', onclick: () => exportCollection(c) }),
      el('button', { class: 'icon', title: 'Delete collection', text: '🗑', onclick: () => deleteCollection(c) })
    );
    row.querySelector('input[type=checkbox]').checked = c.visible;
    list.append(row);
  }
  if (!Store.state.collections.length) {
    list.append(el('li', { class: 'hint', text: 'No collections yet — make one below.' }));
  }
  $('restoreTutorialBtn').hidden = Store.hasTutorial();
}

function newCollection() {
  const name = prompt('Name for the new collection:', 'Hikes to Try');
  if (!name || !name.trim()) return null;
  const c = Store.createCollection(name.trim());
  renderCollections();
  setStatus(`Created "${c.name}".`);
  return c;
}

function renameCollection(c) {
  const name = prompt('Rename collection:', c.name);
  if (name && name.trim()) { Store.renameCollection(c.id, name.trim()); renderCollections(); }
}

function deleteCollection(c) {
  if (!confirm(`Delete "${c.name}" and its ${c.features.length} places? This can't be undone.`)) return;
  Store.deleteCollection(c.id);
  renderCollections();
}

function exportCollection(c) {
  const blob = new Blob([JSON.stringify(Store.toGeoJSON(c.id), null, 2)], { type: 'application/geo+json' });
  const a = el('a', { href: URL.createObjectURL(blob), download: c.name.replace(/[^\w-]+/g, '_') + '.geojson' });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function importCollection(file) {
  try {
    const c = Store.importGeoJSON(JSON.parse(await file.text()), file.name.replace(/\.(geo)?json$/i, ''));
    renderCollections();
    zoomToCollection(c);
    setStatus(`Imported ${c.features.length} places into "${c.name}".`);
  } catch (e) {
    setStatus("That file isn't a valid GeoJSON collection.");
  }
}

// =====================================================================
//  Public map data (OpenStreetMap)
// =====================================================================
function renderCategories() {
  const box = $('categoryList');
  for (const [key, cat] of Object.entries(CATEGORIES)) {
    const input = el('input', { type: 'checkbox', value: key, onchange: loadPublicData });
    input.checked = !!cat.defaultOn;
    const dot = el('span', { class: 'dot' });
    dot.style.background = cat.color;
    box.append(el('label', {}, input, dot, cat.label));
  }
}

const selectedCategories = () =>
  [...document.querySelectorAll('#categoryList input:checked')].map(i => i.value);

function showPublicPlaces(places) {
  publicLayer.clearLayers();
  for (const place of places) {
    const cat = CATEGORIES[place.category];
    const props = fromOsmTags(place.tags, cat.label);
    L.circleMarker([place.lat, place.lng], {
      radius: 7, color: '#fff', weight: 2, fillColor: cat.color, fillOpacity: 0.9
    })
      .bindPopup(() => publicPlacePopup(props, [place.lat, place.lng]))
      .addTo(publicLayer);
  }
}

function publicPlacePopup(props, latlng) {
  const div = el('div', { class: 'popup' });
  div.innerHTML = infoHtml(props);
  div.append(el('div', { class: 'actions' },
    el('button', { text: '★ Save to a collection', onclick: () => { map.closePopup(); openAddForm(latlng, props); } })
  ));
  return div;
}

let publicRequest = 0; // so an older, slower request can't overwrite a newer one
async function loadPublicData() {
  const request = ++publicRequest;
  const cats = selectedCategories();
  publicLayer.clearLayers();
  if (!cats.length) { setStatus('Pick a category to see public places.'); return; }
  if (map.getZoom() < MIN_ZOOM_FOR_PUBLIC_DATA) { setStatus('Zoom in closer, then press "Search this area".'); return; }

  setStatus('Loading places from OpenStreetMap…');
  try {
    const places = await fetchPublicPlaces(map.getBounds(), cats);
    if (request !== publicRequest) return;
    showPublicPlaces(places);
    setStatus(places.length
      ? `Showing ${places.length} public places in this area.`
      : 'No public places found here. Try zooming out or picking another category.');
  } catch (e) {
    console.warn('Live data failed, using snapshot:', e);
    try {
      const places = await fetchFallbackPlaces(cats);
      if (request !== publicRequest) return;
      showPublicPlaces(places);
      setStatus(places.length
        ? 'Live data is unavailable right now — showing a saved snapshot of King County game shops.'
        : 'Live data is unavailable right now. Try again in a minute.');
    } catch (e2) {
      if (request === publicRequest) setStatus('Live data is unavailable right now. Try again in a minute.');
    }
  }
}

// =====================================================================
//  Address search and "add a place"
// =====================================================================
let searchMarker = null;
L.Control.geocoder({ defaultMarkGeocode: false, placeholder: 'Search an address or place…', position: 'topleft' })
  .on('markgeocode', e => {
    const g = e.geocode;
    map.fitBounds(g.bbox, { maxZoom: 17 });
    if (searchMarker) map.removeLayer(searchMarker);
    const props = { name: g.name.split(',')[0], address: g.name };
    searchMarker = L.circleMarker(g.center, { radius: 9, color: '#e4572e', weight: 3, fillOpacity: 0.3 })
      .addTo(map)
      .bindPopup(publicPlacePopup(props, g.center))
      .openPopup();
  })
  .addTo(map);

async function reverseGeocode(latlng) {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latlng.lat}&lon=${latlng.lng}`;
    const json = await (await fetch(url)).json();
    return json.display_name || '';
  } catch (e) { return ''; }
}

let addingMode = false;
function setAddingMode(on) {
  addingMode = on;
  map.getContainer().style.cursor = on ? 'crosshair' : '';
  $('addPlaceBtn').classList.toggle('active', on);
  $('addPlaceBtn').textContent = on ? 'Click the map to place it… (cancel)' : '+ Add a place by clicking the map';
}
map.on('click', e => {
  if (!addingMode) return;
  setAddingMode(false);
  openAddForm(e.latlng, {});
});

// Pick which collection a new place goes into by default.
function defaultTarget() {
  const cols = Store.state.collections;
  return (Store.get(Store.state.lastTarget) || cols.find(c => !c.tutorial) || cols[0] || {}).id;
}

function openAddForm(latlng, prefill) {
  const ll = L.latLng(latlng);
  if (!Store.state.collections.length) Store.createCollection('My Places');

  const select = el('select', { name: 'collection' },
    ...Store.state.collections.map(c => el('option', { value: c.id, text: c.name })),
    el('option', { value: '__new', text: '+ New collection…' }));
  select.value = defaultTarget();

  const field = (label, name, value = '', placeholder = '') =>
    [el('label', { text: label }), el('input', { name, value, placeholder })];

  const form = el('form', { class: 'shop-form' },
    el('b', { text: 'Save a place' }),
    el('label', { text: 'Collection' }), select,
    ...field('Name', 'name', prefill.name || ''),
    ...field('Address', 'address', prefill.address || '', prefill.address ? '' : 'Looking up…'),
    ...field('Hours', 'hours', prefill.hours || '', 'e.g. Mo-Sa 10:00-20:00'),
    el('label', { text: 'My notes' }), el('textarea', { name: 'notes', rows: '2' }),
    el('div', { class: 'actions' },
      el('button', { type: 'submit', text: 'Save' }),
      el('button', { type: 'button', text: 'Cancel', onclick: () => map.closePopup() }))
  );
  form.querySelector('[name=name]').required = true;

  const temp = L.marker(ll, { opacity: 0.6 }).addTo(map);
  temp.bindPopup(form, { closeOnClick: false, autoClose: false, minWidth: 220 }).openPopup();
  temp.on('popupclose', () => map.hasLayer(temp) && map.removeLayer(temp));

  if (!prefill.address) {
    reverseGeocode(ll).then(addr => {
      const input = form.querySelector('[name=address]');
      if (!input.value) input.value = addr;
      input.placeholder = '';
    });
  }

  form.onsubmit = ev => {
    ev.preventDefault();
    let target = select.value;
    if (target === '__new') {
      const c = newCollection();
      if (!c) return;
      target = c.id;
    }
    const data = Object.fromEntries(new FormData(form));
    delete data.collection;
    const props = { type: prefill.type || '', website: prefill.website || '', ...data };
    Store.addPlace(target, props, ll);
    map.removeLayer(temp);
    renderCollections();
    setStatus(`Saved "${props.name}" to ${Store.get(target).name}.`);
  };
}

// =====================================================================
//  Panel buttons
// =====================================================================
$('panelToggle').onclick = () => {
  const collapsed = $('panel').classList.toggle('collapsed');
  $('panelToggle').setAttribute('aria-expanded', String(!collapsed));
};
$('newCollectionBtn').onclick = newCollection;
$('importBtn').onclick = () => $('importFile').click();
$('importFile').onchange = e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (file) importCollection(file);
};
$('restoreTutorialBtn').onclick = async () => {
  try { const c = await Store.seedTutorial(); renderCollections(); zoomToCollection(c); }
  catch (e) { setStatus('Could not load the tutorial file.'); }
};
$('addPlaceBtn').onclick = () => setAddingMode(!addingMode);
$('searchAreaBtn').onclick = loadPublicData;

// =====================================================================
//  Start-up
// =====================================================================
// ---------- Account (optional Google sign-in) ----------
function renderAccount() {
  $('account').hidden = !Cloud.available();
  $('signedOut').hidden = !!Cloud.user;
  $('signedIn').hidden = !Cloud.user;
  if (Cloud.user) $('userName').textContent = Cloud.displayName();
}

$('signInBtn').onclick = async () => {
  try { await Cloud.signIn(); } // the page goes to Google, then comes back signed in
  catch (e) { setStatus('Sign-in failed: ' + (e.message || e)); }
};
$('signOutBtn').onclick = async () => {
  Store.forgetCloudCache();
  await Cloud.signOut();
  location.reload(); // start fresh as a signed-out visitor
};
Cloud.onError = err => setStatus('Could not sync to your account: ' + (err.message || err));

// Signed-out visitors: browser storage, with the tutorial on a first visit.
async function loadLocalCollections() {
  const returningVisitor = Store.load();
  if (!returningVisitor) {
    try { await Store.seedTutorial(); }
    catch (e) { setStatus('Could not load the Getting Started tutorial. Are you running a local server?'); }
    Store.createCollection('My Places');
  }
}

async function init() {
  if (window.innerWidth <= 600) $('panel').classList.add('collapsed');
  renderCategories();

  const user = await Cloud.currentUser().catch(() => null);
  if (user) {
    try {
      await Store.loadCloud(user);
    } catch (e) {
      console.warn('Cloud load failed:', e);
      Cloud.user = null;
      if (!Store.useLocalMode()) await loadLocalCollections();
      setStatus('Could not load your account’s collections (' + (e.message || e) + '). Showing this browser’s collections instead.');
    }
  } else {
    await loadLocalCollections();
  }
  renderAccount();
  renderCollections();

  // Start in Seattle right away, then move to the user's location if they allow it.
  loadPublicData();
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(pos => {
      const here = [pos.coords.latitude, pos.coords.longitude];
      map.setView(here, 12);
      L.circleMarker(here, { radius: 7, color: '#fff', weight: 2, fillColor: '#1a73e8', fillOpacity: 1 })
        .bindTooltip('You are here').addTo(map);
      loadPublicData();
    }, () => { /* denied or unavailable: stay in Seattle */ }, { timeout: 10000, maximumAge: 600000 });
  }
}
init();
