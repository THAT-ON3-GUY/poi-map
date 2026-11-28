// markers.js — how places look on the map: pin icons, popup text, and OSM tag cleanup.

// Escape text before putting it into HTML so odd data can't break the page.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// A colored map pin for saved places. Each collection has its own color.
function pinIcon(color) {
  const fill = /^#[0-9a-f]{6}$/i.test(color) ? color : '#e4572e';
  return L.divIcon({
    className: 'pin',
    html: `<svg width="26" height="38" viewBox="0 0 26 38" aria-hidden="true">
             <path d="M13 0C5.8 0 0 5.8 0 13c0 9.7 13 25 13 25s13-15.3 13-25C26 5.8 20.2 0 13 0z"
                   fill="${fill}" stroke="#fff" stroke-width="2"/>
             <circle cx="13" cy="13" r="5" fill="#fff"/>
           </svg>`,
    iconSize: [26, 38],
    iconAnchor: [13, 38],   // the pin's tip sits on the exact spot
    popupAnchor: [0, -34]
  });
}

// Turn raw OpenStreetMap tags into the few simple fields this app uses.
function fromOsmTags(tags = {}, typeLabel = '') {
  const street = [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ');
  const address = [street, tags['addr:city']].filter(Boolean).join(', ');
  const type = (tags.shop || tags.club || tags.cafe || tags.leisure || tags.highway || '').replace(/_/g, ' ');
  return {
    name: tags.name || '',
    type: type || typeLabel,
    address,
    hours: tags.opening_hours || '',
    website: tags.website || tags['contact:website'] || ''
  };
}

// Only allow http(s) links; add https:// to bare domains like "example.com".
function safeUrl(url) {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  if (/^[\w.-]+\.[a-z]{2,}(\/.*)?$/i.test(url)) return 'https://' + url;
  return '';
}

// The information part of every popup (name, type, address, hours, website).
function infoHtml(p) {
  const url = safeUrl(p.website);
  return `<b>${esc(p.name || 'Unnamed place')}</b>` +
    (p.type ? `<br><span class="meta">${esc(p.type)}</span>` : '') +
    (p.address ? `<br>${esc(p.address)}` : '') +
    (p.hours ? `<br>Hours: ${esc(p.hours)}` : '') +
    (url ? `<br><a href="${esc(url)}" target="_blank" rel="noopener">Website</a>` : '');
}
