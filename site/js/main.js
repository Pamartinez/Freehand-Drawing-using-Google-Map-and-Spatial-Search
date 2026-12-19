import { MapDrawing } from './map-drawing.js';
import { ResultsPanel } from './results-panel.js';
import { PipelinePanel } from './pipeline-panel.js';
import { Autoplay, prefersReducedMotion } from './autoplay.js';
import { detectServer, search, SearchError } from './api.js';
import { renderSections } from './sections.js';
import { initTheme } from './theme.js';

const $ = (id) => document.getElementById(id);
const AUSTIN = [30.285, -97.745];

renderSections();

const ACTIONS = [
  { id: 'draw', label: 'Draw', icon: 'i-pencil', cls: 'act-draw', toggle: true },
  { id: 'apply', label: 'Apply', icon: 'i-check' },
  { id: 'redraw', label: 'Redraw', icon: 'i-redo' },
  { id: 'clear', label: 'Clear', icon: 'i-x' },
];

function renderAction({ id, label, icon, cls = '', toggle }) {
  const b = document.createElement('button');
  b.type = 'button';
  b.id = `act-${id}`;
  b.className = `act ${cls}`.trim();
  if (toggle) { b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', 'false'); }
  b.innerHTML = `<svg width="20" height="20" aria-hidden="true"><use href="#${icon}"/></svg><span>${label}</span>`;
  return b;
}

const buttons = Object.fromEntries(ACTIONS.map((a) => [a.id, renderAction(a)]));
$('actions').append(...Object.values(buttons));

const map = L.map('map', { zoomControl: false, zoomSnap: 0.25, zoomDelta: 0.5 }).setView(AUSTIN, 12);
L.control.zoom({ position: 'topright' }).addTo(map);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
}).addTo(map);

const demo = $('demo');
const drawing = new MapDrawing(map, demo);
const markers = new Map();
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

const say = (text) => { $('status').textContent = text; };

function tokens() {
  const css = getComputedStyle(document.documentElement);
  const get = (n) => css.getPropertyValue(n).trim();
  return { primary: get('--primary'), accent: get('--accent'), dim: get('--dim') };
}

function styleFor(id) {
  const t = tokens();
  if (id === selectedId) return { radius: 10, color: '#fff', weight: 3, fillColor: t.accent, fillOpacity: 1, opacity: 1 };
  if (matchedIds.has(id)) return { radius: 7, color: '#fff', weight: 2, fillColor: t.primary, fillOpacity: 1, opacity: 1 };
  if (matchedIds.size || applied) return { radius: 4, color: t.dim, weight: 1, fillColor: t.dim, fillOpacity: 0.3, opacity: 0.3 };
  return { radius: 5, color: '#fff', weight: 1.5, fillColor: t.dim, fillOpacity: 0.85, opacity: 1 };
}

const restyle = () => markers.forEach((m, id) => m.setStyle(styleFor(id)).setRadius(styleFor(id).radius));

function addMarkers() {
  const canvas = L.canvas({ padding: 0.3 });
  for (const loc of locations) {
    const m = L.circleMarker([loc.latitude, loc.longitude], { renderer: canvas, ...styleFor(loc.id) }).addTo(map);
    m.bindTooltip(`<strong>${loc.name}</strong><br>${loc.area} · ${loc.beds} bd · $${loc.priceK}K`, { direction: 'top', offset: [0, -6] });
    m.on('click', () => { if (matchedIds.has(loc.id)) select(loc.id, false); });
    markers.set(loc.id, m);
  }
}

function select(id, fly) {
  const prev = selectedId;
  selectedId = id;
  for (const k of [prev, id]) if (k != null) markers.get(k)?.setStyle(styleFor(k)).setRadius(styleFor(k).radius);
  markers.get(id)?.bringToFront();
  panel.mark(id);
  if (fly) {
    const m = markers.get(id);
    const zoom = Math.max(map.getZoom(), 15);
    if (prefersReducedMotion()) map.setView(m.getLatLng(), zoom, { animate: false });
    else map.flyTo(m.getLatLng(), zoom, { duration: 0.7 });
    m.openTooltip();
  }
}

function popIn(ids) {
  if (prefersReducedMotion()) return restyle();
  restyle();
  [...ids].forEach((id, i) => {
    const m = markers.get(id);
    const target = styleFor(id).radius;
    m.setRadius(1);
    const t0 = performance.now() + i * 14;
    const tick = (now) => {
      const t = Math.min(1, Math.max(0, (now - t0) / 280));
      const back = 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
      m.setRadius(Math.max(1, target * back));
      if (t < 1) requestAnimationFrame(tick);
    };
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
  map.fitBounds(drawing.poly.getBounds(), {
    paddingTopLeft: [24, 120],
    paddingBottomRight: [24, Math.max(24, covered + 24)],
    maxZoom: map.getZoom(),
    animate: !prefersReducedMotion(),
  });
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

const ghost = $('ghost');
const autoplay = new Autoplay({
  map, drawing, ghost, root: demo,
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

async function start() {
  const [res] = await Promise.all([fetch('data/points.json'), detectServer()]);
  locations = await res.json();
  addMarkers();
  syncButtons();
  say('Turn on Draw, then drag across the map.');
}

start().catch(() => say('Could not load the sample data.'));
initTheme();
document.addEventListener('themechange', restyle);
