// publicData.js — live public places from OpenStreetMap (via the Overpass API),
// with a saved snapshot as a backup if the live server is down.

// Public Overpass servers, tried in order. The main one is sometimes overloaded,
// so if it errors or is slow, the next one is tried.
const OVERPASS_SERVERS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter'
];
const REQUEST_TIMEOUT_MS = 12000; // give up on a server after 12 seconds

// Each category is a set of OpenStreetMap tag filters plus its own marker color.
const CATEGORIES = {
  games: {
    label: 'Game shops',
    color: '#7a3cff',
    defaultOn: true,
    filters: [
      'nwr["shop"~"^(games|video_games|comics|anime)$"]',
      'nwr["shop"="books"]["books"~"comic"]',
      'nwr["amenity"="cafe"]["cafe"~"^board_games?$"]',
      'nwr["club"~"^(game|board_games|card_games)$"]'
    ],
    fallbackUrl: 'data/shops_cleaned.geojson'
  },
  trailheads: {
    label: 'Trailheads',
    color: '#2e7d32',
    filters: ['nwr["highway"="trailhead"]']
  },
  parks: {
    label: 'Parks',
    color: '#1b998b',
    filters: ['nwr["leisure"="park"]["name"]']
  }
};

// Work out which category an OSM element belongs to from its tags.
function categoryOf(tags) {
  if (tags.highway === 'trailhead') return 'trailheads';
  if (tags.leisure === 'park') return 'parks';
  return 'games';
}

// Ask Overpass for every place in the selected categories inside the map's current view.
async function fetchPublicPlaces(bounds, categoryKeys) {
  const bbox = [bounds.getSouth(), bounds.getWest(), bounds.getNorth(), bounds.getEast()]
    .map(n => n.toFixed(5)).join(',');
  const statements = categoryKeys
    .flatMap(key => CATEGORIES[key].filters)
    .map(filter => `${filter}(${bbox});`)
    .join('');
  const query = `[out:json][timeout:25];(${statements});out center 400;`;

  const json = await queryOverpass(query);

  return json.elements
    .map(el => ({
      lat: el.lat ?? el.center?.lat,
      lng: el.lon ?? el.center?.lon,
      tags: el.tags || {},
      category: categoryOf(el.tags || {})
    }))
    .filter(p => p.lat != null && p.lng != null && p.tags.name);
}

// Send a query to each server in turn until one returns valid data.
async function queryOverpass(query) {
  let lastError;
  for (const url of OVERPASS_SERVERS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(url, {
        method: 'POST',
        body: new URLSearchParams({ data: query }),
        signal: controller.signal
      });
      if (!res.ok) throw new Error(`returned ${res.status}`);
      const json = await res.json(); // an error page isn't JSON, so this throws
      if (!Array.isArray(json.elements)) throw new Error('unexpected response');
      return json;
    } catch (e) {
      lastError = e;
      console.warn(`Overpass server ${url} failed:`, e.message || e);
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError || new Error('All Overpass servers failed');
}

// Backup: the cleaned King County game-shop snapshot that ships with the site.
async function fetchFallbackPlaces(categoryKeys) {
  if (!categoryKeys.includes('games')) return [];
  const res = await fetch(CATEGORIES.games.fallbackUrl);
  if (!res.ok) throw new Error('No fallback data');
  const fc = await res.json();
  return fc.features.map(f => ({
    lat: f.geometry.coordinates[1],
    lng: f.geometry.coordinates[0],
    tags: f.properties,
    category: 'games'
  }));
}
