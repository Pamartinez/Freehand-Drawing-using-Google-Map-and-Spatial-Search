import { MapDrawing } from './map-drawing.js';
import { ResultsPanel } from '../results-panel.js';
import { PipelinePanel } from '../pipeline-panel.js';
import { Autoplay, prefersReducedMotion, sleep } from '../autoplay.js';
import { detectServer, search, SearchError } from '../api.js';
import { initTheme } from '../theme.js';
import { mountActions } from '../actions.js';
import { loadGoogleMaps } from './loader.js';
import { DARK_STYLE } from './dark-style.js';

export async function start() {
const $ = (id) => document.getElementById(id);
const AUSTIN = { lat: 30.285, lng: -97.745 };

const buttons = mountActions($('actions'));
const demo = $('demo');
const say = (text) => { $('status').textContent = text; };

initTheme();

function showMapError(message) {
  const box = document.createElement('div');
  box.className = 'map-msg';
  box.innerHTML = '<p></p><a href="leaflet.html">Open the demo that needs no key</a>';
  box.querySelector('p').textContent = message;
  $('map').replaceChildren(box);
  say(message);
  for (const b of Object.values(buttons)) b.disabled = true;
}

try {
  await loadGoogleMaps();
} catch (e) {
  showMapError(e.message);
  return;
}

const isDark = () => document.documentElement.dataset.theme === 'dark';
const map = new google.maps.Map($('map'), {
  center: AUSTIN,
  zoom: 12,
  gestureHandling: 'greedy',
  zoomControl: true,
  zoomControlOptions: { position: google.maps.ControlPosition.RIGHT_CENTER },
  mapTypeControl: false,
  streetViewControl: false,
  fullscreenControl: false,
  clickableIcons: false,
  styles: isDark() ? DARK_STYLE : null,
});

const drawing = new MapDrawing(map, demo);
await drawing.ready;

const markers = new Map();
const tip = new google.maps.InfoWindow({ disableAutoPan: true });
let locations = [];
let matchedIds = new Set();
let selectedId = null;
let applied = false;
let busy = false;

const panel = new ResultsPanel({
  sheet: $('sheet'), handle: $('sheet-handle'), title: $('results-title'), list: $('results-list'),
  empty: $('results-empty'), via: $('via'), onSelect: (loc) => select(loc.id, true),
});

const pipeline = new PipelinePanel({ list: $('pipeline-list'), summary: $('pipeline-summary'), via: $('pipeline-via') });

function tokens() {
  const css = getComputedStyle(document.documentElement);
  const get = (n) => css.getPropertyValue(n).trim();
  return { primary: get('--primary'), accent: get('--accent'), dim: get('--dim') };
}

function icon(scale, fill, fillOpacity, stroke, strokeWeight, strokeOpacity) {
  return { path: google.maps.SymbolPath.CIRCLE, scale, fillColor: fill, fillOpacity, strokeColor: stroke, strokeWeight, strokeOpacity };
}

function styleFor(id) {
  const t = tokens();
  if (id === selectedId) return icon(10, t.accent, 1, '#fff', 3, 1);
  if (matchedIds.has(id)) return icon(7, t.primary, 1, '#fff', 2, 1);
  if (matchedIds.size || applied) return icon(4, t.dim, 0.3, t.dim, 1, 0.3);
  return icon(5, t.dim, 0.85, '#fff', 1.5, 1);
}

const paint = (id) => {
  const m = markers.get(id);
  m.setIcon(styleFor(id));
  m.setZIndex(id === selectedId ? 3 : matchedIds.has(id) ? 2 : 1);
};
const restyle = () => markers.forEach((_, id) => paint(id));

function addMarkers() {
  for (const loc of locations) {
    const m = new google.maps.Marker({ map, position: { lat: loc.latitude, lng: loc.longitude }, icon: styleFor(loc.id) });
    m.addListener('mouseover', () => {
      tip.setContent(`<strong>${loc.name}</strong><br>${loc.area} · ${loc.beds} bd · $${loc.priceK}K`);
      tip.open({ map, anchor: m });
    });
    m.addListener('mouseout', () => tip.close());
    m.addListener('click', () => { if (matchedIds.has(loc.id)) select(loc.id, false); });
    markers.set(loc.id, m);
  }
}

function select(id, fly) {
  const prev = selectedId;
  selectedId = id;
  for (const k of [prev, id]) if (k != null) paint(k);
  panel.mark(id);
  if (fly) {
    const m = markers.get(id);
    map.panTo(m.getPosition());
    map.setZoom(Math.max(map.getZoom(), 15));
    tip.setContent(`<strong>${locations.find((l) => l.id === id).name}</strong>`);
    tip.open({ map, anchor: m });
  }
}

function popIn(ids) {
  restyle();
  if (prefersReducedMotion()) return;
  [...ids].forEach((id, i) => {
    const m = markers.get(id);
    const target = styleFor(id);
    const t0 = performance.now() + i * 14;
    const tick = (now) => {
      const t = Math.min(1, Math.max(0, (now - t0) / 280));
      const back = 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
      m.setIcon({ ...target, scale: Math.max(1, target.scale * back) });
      if (t < 1) requestAnimationFrame(tick);
    };
    m.setIcon({ ...target, scale: 1 });
    requestAnimationFrame(tick);
  });
}

function syncButtons() {
  const on = drawing.active;
  buttons.draw.setAttribute('aria-checked', String(on));
  $('draw-chip').hidden = !on || autoplay.running;
  buttons.apply.disabled = busy || !drawing.hasShape || applied;
  buttons.redraw.disabled = busy || (!drawing.hasShape && !on);
  buttons.clear.disabled = busy || (!drawing.hasShape && !applied);
  $('hint').textContent = on ? 'Press and drag across the map. Let go to close the shape.' : 'Turn on Draw, then drag across the map.';
}

function setDrawMode(on) {
  if (on) drawing.enableDrawing(); else drawing.disableDrawing();
  syncButtons();
}

function resetResults() {
  matchedIds = new Set();
  selectedId = null;
  applied = false;
  panel.reset();
  pipeline.reset();
  $('see-steps').hidden = true;
  restyle();
}

function resetAll() {
  drawing.clearShape();
  resetResults();
  syncButtons();
}

// On a phone the open sheet covers the lower half of the map, so slide the shape into the part you can still see.
function keepShapeVisible() {
  if (!matchMedia('(max-width: 860px)').matches || !drawing.hasShape) return;
  const sheet = $('sheet');
  const peek = parseFloat(getComputedStyle(sheet).getPropertyValue('--peek')) || 76;
  const covered = sheet.offsetHeight * (sheet.dataset.state === 'half' ? 0.5 : 0) - peek;
  map.setOptions({ maxZoom: map.getZoom() });
  map.fitBounds(drawing.bounds, { top: 120, left: 24, right: 24, bottom: Math.max(24, covered + 24) });
  google.maps.event.addListenerOnce(map, 'idle', () => map.setOptions({ maxZoom: null }));
}

async function apply() {
  if (!drawing.hasShape || busy) return;
  busy = true;
  syncButtons();
  say('Searching…');
  try {
    const { matches, via, steps, totalMs } = await search(drawing.getData(), locations);
    matchedIds = new Set(matches.map((m) => m.id));
    applied = true;
    panel.show(matches, via);
    pipeline.show({ steps, via, matches: matches.length, total: locations.length, totalMs });
    $('see-steps').hidden = false;
    keepShapeVisible();
    popIn(matchedIds);
    say(matches.length ? `${matches.length} listings inside your shape.` : 'No listings inside that shape.');
  } catch (e) {
    say(e instanceof SearchError ? e.message : 'The search failed. Try again.');
  } finally {
    busy = false;
    syncButtons();
  }
}

buttons.draw.addEventListener('click', () => { setDrawMode(!drawing.active); say(drawing.active ? 'Draw mode is on.' : 'Draw mode is off. You can move the map again.'); });
buttons.apply.addEventListener('click', apply);
buttons.redraw.addEventListener('click', () => { resetAll(); setDrawMode(true); say('Draw a new shape.'); });
buttons.clear.addEventListener('click', () => { resetAll(); say('Cleared.'); });

drawing.addEventListener('strokestart', () => { resetResults(); say('Keep going, then let go to close the shape.'); syncButtons(); });
drawing.addEventListener('drawn', () => { say('Shape ready. Press Apply to search.'); syncButtons(); });
drawing.addEventListener('toosmall', () => { say('That shape is too small. Try a bigger loop.'); syncButtons(); });
drawing.addEventListener('cancel', () => { say('Stroke cancelled.'); syncButtons(); });

const geo = {
  latLng: (lat, lng) => new google.maps.LatLng(lat, lng),
  toPoint: (p) => drawing.projection.fromLatLngToContainerPixel(p),
  async fit(path, { top }, signal) {
    const bounds = new google.maps.LatLngBounds();
    path.forEach((p) => bounds.extend(p));
    map.fitBounds(bounds, { top, left: 24, right: 24, bottom: 24 });
    await Promise.race([new Promise((r) => google.maps.event.addListenerOnce(map, 'idle', r)), sleep(1200, signal)]);
  },
};

const autoplay = new Autoplay({
  geo, drawing, ghost: $('ghost'), root: demo,
  ui: {
    applyButton: buttons.apply,
    resetAll,
    setDrawMode,
    apply,
    say,
    pressApply: () => { buttons.apply.classList.add('pressed'); setTimeout(() => buttons.apply.classList.remove('pressed'), 320); },
    setPlaying: (on) => { $('stop').hidden = !on; $('watch').disabled = on; syncButtons(); },
  },
});

$('watch').addEventListener('click', () => { demo.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' }); setTimeout(() => autoplay.run(), prefersReducedMotion() ? 0 : 450); });
$('stop').addEventListener('click', () => autoplay.stop());
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') autoplay.stop(); });
$('try').addEventListener('click', () => { setTimeout(() => { if (!drawing.active && !autoplay.running) { setDrawMode(true); say('Draw mode is on. Drag across the map.'); } }, 300); });

document.addEventListener('themechange', () => { map.setOptions({ styles: isDark() ? DARK_STYLE : null }); restyle(); });

try {
  const [res] = await Promise.all([fetch('data/points.json'), detectServer()]);
  locations = await res.json();
  addMarkers();
  syncButtons();
  say('Turn on Draw, then drag across the map.');
} catch {
  say('Could not load the sample data.');
}
}
