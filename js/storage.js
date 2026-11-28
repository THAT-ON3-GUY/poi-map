// storage.js — personal collections, saved in this browser (localStorage).
// Every change is saved automatically, so collections are still there next visit.
// Later, this is the one file that changes to add Google sign-in + cloud sync.

const STORAGE_KEY = 'poiMap.v1';
const TUTORIAL_URL = 'data/getting_started.geojson';
const PALETTE = ['#e4572e', '#2e86ab', '#3bb273', '#f2a541', '#8e44ad', '#d81159', '#1b998b', '#5c6bc0'];

// Tips shown in the first few popups of the Getting Started collection.
const TUTORIAL_TIPS = [
  'Welcome! Every pin in this "Getting Started" collection is a real game shop. Click any pin to see its details.',
  'Use the checkboxes in the My collections panel to show or hide whole collections.',
  'Round dots are live public map data. Click one and press ★ Save to add it to your own collection.',
  'Click "+ Add a place by clicking the map", then click anywhere — the address fills in automatically.',
  'Make as many collections as you like ("Hikes to Try", "Date night"…) with "+ New collection". Click the color square to change a collection\'s pin color.',
  'Your collections save automatically in this browser. Use ⤓ to download a backup file, and Import to load it on another device.'
];

const Store = {
  state: { collections: [], lastTarget: null },

  // Returns true if saved data existed (returning visitor), false on a first visit.
  load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (saved && Array.isArray(saved.collections)) { this.state = saved; return true; }
    } catch (e) { /* storage unavailable or corrupt: start fresh */ }
    return false;
  },

  save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state)); }
    catch (e) { console.warn('Could not save collections:', e); }
  },

  newId() {
    return (window.crypto && crypto.randomUUID) ? crypto.randomUUID()
      : Date.now().toString(36) + Math.random().toString(36).slice(2);
  },

  get(id) { return this.state.collections.find(c => c.id === id); },
  hasTutorial() { return this.state.collections.some(c => c.tutorial); },

  nextColor() {
    const used = this.state.collections.map(c => c.color);
    return PALETTE.find(c => !used.includes(c)) || PALETTE[this.state.collections.length % PALETTE.length];
  },

  // ---------- Collections ----------
  createCollection(name, { color, features = [], tutorial = false, atStart = false } = {}) {
    const c = { id: this.newId(), name, color: color || this.nextColor(), visible: true, features, tutorial };
    atStart ? this.state.collections.unshift(c) : this.state.collections.push(c);
    this.save();
    return c;
  },
  renameCollection(id, name) { const c = this.get(id); if (c) { c.name = name; this.save(); } },
  setColor(id, color) { const c = this.get(id); if (c) { c.color = color; this.save(); } },
  setVisible(id, visible) { const c = this.get(id); if (c) { c.visible = visible; this.save(); } },
  deleteCollection(id) {
    this.state.collections = this.state.collections.filter(c => c.id !== id);
    if (this.state.lastTarget === id) this.state.lastTarget = null;
    this.save();
  },

  // ---------- Places ----------
  addPlace(collectionId, props, latlng) {
    const c = this.get(collectionId);
    if (!c) return;
    const ll = L.latLng(latlng);
    c.features.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [ll.lng, ll.lat] }, // GeoJSON order is [lng, lat]
      properties: { ...props, id: this.newId(), added: new Date().toISOString() }
    });
    c.visible = true;
    this.state.lastTarget = collectionId;
    this.save();
  },
  removePlace(collectionId, placeId) {
    const c = this.get(collectionId);
    if (!c) return;
    c.features = c.features.filter(f => f.properties.id !== placeId);
    this.save();
  },

  // ---------- Files (backup / move between devices) ----------
  toGeoJSON(id) {
    const c = this.get(id);
    return { type: 'FeatureCollection', name: c.name, color: c.color, features: c.features };
  },
  importGeoJSON(fc, fallbackName) {
    if (!fc || !Array.isArray(fc.features)) throw new Error('Not a GeoJSON FeatureCollection');
    const features = fc.features
      .filter(f => f && f.geometry && f.geometry.type === 'Point' && Array.isArray(f.geometry.coordinates))
      .map(f => ({ type: 'Feature', geometry: f.geometry,
                   properties: { ...(f.properties || {}), id: this.newId() } }));
    const color = /^#[0-9a-f]{6}$/i.test(fc.color) ? fc.color : undefined;
    return this.createCollection(String(fc.name || fallbackName || 'Imported places'), { color, features });
  },

  // ---------- The Getting Started tutorial collection ----------
  async seedTutorial() {
    const res = await fetch(TUTORIAL_URL);
    if (!res.ok) throw new Error('Could not load ' + TUTORIAL_URL);
    const fc = await res.json();
    const features = fc.features.map((f, i) => ({
      type: 'Feature',
      geometry: f.geometry,
      properties: { ...f.properties, id: this.newId(), ...(TUTORIAL_TIPS[i] ? { tip: TUTORIAL_TIPS[i] } : {}) }
    }));
    this.state.collections = this.state.collections.filter(c => !c.tutorial);
    return this.createCollection('Getting Started', { color: '#e4572e', features, tutorial: true, atStart: true });
  }
};
