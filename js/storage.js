// storage.js — personal collections.
// Signed out: saved in this browser (localStorage) automatically.
// Signed in:  every change is also sent to the cloud (cloud.js), and the browser
//             keeps a copy so the map loads instantly.

const STORAGE_KEY = 'poiMap.v1';               // signed-out collections
const CLOUD_CACHE_PREFIX = 'poiMap.cloud.';    // + user id: signed-in copy
const TUTORIAL_URL = 'data/getting_started.geojson';
const PALETTE = ['#e4572e', '#2e86ab', '#3bb273', '#f2a541', '#8e44ad', '#d81159', '#1b998b', '#5c6bc0'];

// Tips shown in the first few popups of the Getting Started collection.
const TUTORIAL_TIPS = [
  'Welcome! Every pin in this "Getting Started" collection is a real game shop. Click any pin to see its details.',
  'Use the checkboxes in the My collections panel to show or hide whole collections.',
  'Round dots are live public map data. Click one and press ★ Save to add it to your own collection.',
  'Click "+ Add a place by clicking the map", then click anywhere — the address fills in automatically.',
  'Make as many collections as you like ("Hikes to Try", "Date night"…) with "+ New collection". Click the color square to change a collection\'s pin color.',
  'Signed out, your collections save in this browser. Sign in with Google to keep them in sync on every device.'
];

// Read and parse a saved value from localStorage. Returns null if missing or unreadable.
const readJSON = key => { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } };
// Save a value to localStorage as JSON. Logs a warning if storage is full or blocked.
const writeJSON = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); }
  catch (e) { console.warn('Could not save to this browser:', e); }
};

const Store = {
  state: { collections: [], lastTarget: null },
  mode: 'local',   // 'local' (signed out) or 'cloud' (signed in)
  userId: null,

  // The localStorage key to save under: signed-out data, or this user's cloud copy.
  storageKey() { return this.mode === 'cloud' ? CLOUD_CACHE_PREFIX + this.userId : STORAGE_KEY; },

  // Signed out. Returns true if saved data existed (returning visitor), false on a first visit.
  load() {
    const saved = readJSON(STORAGE_KEY);
    if (saved && Array.isArray(saved.collections)) { this.state = saved; return true; }
    return false;
  },

  // Signed in. Uploads anything saved while signed out, then loads the account's collections.
  async loadCloud(user) {
    this.mode = 'cloud';
    this.userId = user.id;

    // Show the cached copy immediately (if this device has one) while the cloud loads.
    const cache = readJSON(this.storageKey());
    if (cache && Array.isArray(cache.collections)) this.state = cache;

    const cloudCollections = await Cloud.fetchCollections();

    // Upload collections made while signed out. Skip empty ones, and only bring the
    // tutorial along if this account has nothing yet (so it isn't duplicated).
    const local = readJSON(STORAGE_KEY);
    if (local && Array.isArray(local.collections)) {
      const firstTime = cloudCollections.length === 0;
      const uploads = local.collections.filter(c =>
        !cloudCollections.some(cc => cc.id === c.id) &&
        (c.tutorial ? firstTime : c.features.length > 0));
      await Cloud.upsertMany(uploads);
      cloudCollections.push(...uploads);
      localStorage.removeItem(STORAGE_KEY); // uploaded: don't upload it again
    }

    cloudCollections.sort((a, b) => (b.tutorial === true) - (a.tutorial === true));
    this.state = { collections: cloudCollections, lastTarget: this.state.lastTarget || null };
    writeJSON(this.storageKey(), this.state);

    // Make sure there's somewhere to save new places besides the tutorial.
    if (!this.state.collections.some(c => !c.tutorial)) this.createCollection('My Places');
  },

  // If loading from the cloud fails, fall back to this browser's signed-out collections.
  useLocalMode() {
    this.mode = 'local';
    this.userId = null;
    this.state = { collections: [], lastTarget: null };
    return this.load();
  },

  // On sign-out, remove this account's copy from the browser (matters on shared computers).
  forgetCloudCache() { if (this.userId) localStorage.removeItem(CLOUD_CACHE_PREFIX + this.userId); },

  // Save locally, and send the change to the cloud when signed in.
  commit(change) {
    writeJSON(this.storageKey(), this.state);
    if (this.mode === 'cloud' && change) Cloud.push(change);
  },

  // Make a unique ID (a UUID, which the database also requires).
  newId() {
    return (window.crypto && crypto.randomUUID) ? crypto.randomUUID()
      : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, ch => {
          const r = Math.random() * 16 | 0;
          return (ch === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
        });
  },

  // Find a collection by its ID.
  get(id) { return this.state.collections.find(c => c.id === id); },
  // True if the Getting Started collection is present.
  hasTutorial() { return this.state.collections.some(c => c.tutorial); },

  // Pick a pin color that no other collection is using yet.
  nextColor() {
    const used = this.state.collections.map(c => c.color);
    return PALETTE.find(c => !used.includes(c)) || PALETTE[this.state.collections.length % PALETTE.length];
  },

  // ---------- Collections ----------
  createCollection(name, { color, features = [], tutorial = false, atStart = false } = {}) {
    const c = { id: this.newId(), name, color: color || this.nextColor(), visible: true, features, tutorial };
    atStart ? this.state.collections.unshift(c) : this.state.collections.push(c);
    this.commit({ upsert: c });
    return c;
  },
  // Change some fields of a collection and save it.
  update(id, changes) {
    const c = this.get(id);
    if (!c) return;
    Object.assign(c, changes);
    this.commit({ upsert: c });
  },
  // Rename a collection.
  renameCollection(id, name) { this.update(id, { name }); },
  // Change a collection's pin color.
  setColor(id, color) { this.update(id, { color }); },
  // Show or hide a collection on the map.
  setVisible(id, visible) { this.update(id, { visible }); },
  // Delete a collection and all of its places.
  deleteCollection(id) {
    this.state.collections = this.state.collections.filter(c => c.id !== id);
    if (this.state.lastTarget === id) this.state.lastTarget = null;
    this.commit({ remove: id });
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
    this.commit({ upsert: c });
  },
  // Remove one place from a collection.
  removePlace(collectionId, placeId) {
    const c = this.get(collectionId);
    if (!c) return;
    c.features = c.features.filter(f => f.properties.id !== placeId);
    this.commit({ upsert: c });
  },

  // ---------- Files (backup / share) ----------
  toGeoJSON(id) {
    const c = this.get(id);
    return { type: 'FeatureCollection', name: c.name, color: c.color, features: c.features };
  },
  // Turn a GeoJSON FeatureCollection into a new collection (points only).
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
    for (const old of this.state.collections.filter(c => c.tutorial)) this.deleteCollection(old.id);
    return this.createCollection('Getting Started', { color: '#e4572e', features, tutorial: true, atStart: true });
  }
};
