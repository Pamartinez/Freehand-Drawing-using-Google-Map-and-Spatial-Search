import { thin, toRing, validateRing } from './spatial.js';

const MIN_SIZE_PX = 24;

// Freehand drawing on a Leaflet map: a polyline follows the pointer, and on release
// it becomes a closed polygon. Same idea as the article, on pointer events so mouse,
// touch and pen share one code path.
export class MapDrawing extends EventTarget {
  #abort = null;
  #stroke = null;

  constructor(map, root) {
    super();
    this.map = map;
    this.root = root;
    this.poly = null;
  }

  get active() { return this.#abort !== null; }
  get hasShape() { return this.poly !== null; }
  get drawing() { return this.#stroke !== null; }

  enableDrawing() {
    if (this.active) return;
    const { map } = this;
    this.#abort = new AbortController();
    for (const h of ['dragging', 'touchZoom', 'doubleClickZoom', 'scrollWheelZoom', 'boxZoom', 'keyboard']) map[h].disable();
    this.root.classList.add('draw-on');
    this.#listen();
  }

  disableDrawing() {
    if (!this.active) return;
    this.cancelStroke();
    this.#abort.abort();
    this.#abort = null;
    const { map } = this;
    for (const h of ['dragging', 'touchZoom', 'doubleClickZoom', 'scrollWheelZoom', 'boxZoom', 'keyboard']) map[h].enable();
    this.root.classList.remove('draw-on');
  }

  #listen() {
    const el = this.map.getContainer();
    const { signal } = this.#abort;
    const at = (e) => this.map.mouseEventToLatLng(e);

    el.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
      if (e.target.closest('.leaflet-control')) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      this.startStroke(at(e), e.pointerId);
    }, { signal });

    el.addEventListener('pointermove', (e) => {
      if (this.#stroke?.pointerId === e.pointerId) this.extendStroke(at(e));
    }, { signal });

    const end = (e) => {
      if (this.#stroke?.pointerId !== e.pointerId) return;
      if (e.type === 'pointercancel') this.cancelStroke();
      else this.finishStroke();
    };
    el.addEventListener('pointerup', end, { signal });
    el.addEventListener('pointercancel', end, { signal });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.cancelStroke();
    }, { signal });
  }

  startStroke(latlng, pointerId = null) {
    this.clearShape();
    const line = L.polyline([latlng], { className: 'stroke', interactive: false }).addTo(this.map);
    const closer = L.polyline([latlng, latlng], { className: 'closer', interactive: false }).addTo(this.map);
    this.#stroke = { points: [latlng], line, closer, pointerId };
    this.dispatchEvent(new CustomEvent('strokestart'));
  }

  extendStroke(latlng) {
    const s = this.#stroke;
    if (!s) return;
    s.points.push(latlng);
    s.line.addLatLng(latlng);
    s.closer.setLatLngs([latlng, s.points[0]]);
  }

  cancelStroke() {
    if (!this.#stroke) return;
    this.#removeStrokeLayers();
    this.#stroke = null;
    this.dispatchEvent(new CustomEvent('cancel'));
  }

  finishStroke() {
    const s = this.#stroke;
    if (!s) return;
    this.#stroke = null;
    this.#removeStrokeLayers(s);

    const points = thin(s.points.map((p) => ({ latitude: p.lat, longitude: p.lng })));
    if (validateRing(toRing(points)) || this.#tooSmall(s.points)) {
      this.dispatchEvent(new CustomEvent('toosmall'));
      return;
    }
    this.poly = L.polygon(points.map((p) => [p.latitude, p.longitude]), { className: 'shape', interactive: false }).addTo(this.map);
    this.dispatchEvent(new CustomEvent('drawn', { detail: this.getData() }));
  }

  // Draws a whole path in one go, through the same finish step as a real stroke.
  commitPath(latlngs) {
    this.startStroke(latlngs[0]);
    for (const p of latlngs.slice(1)) this.extendStroke(p);
    this.finishStroke();
  }

  clearShape() {
    if (this.poly) {
      this.poly.remove();
      this.poly = null;
      this.dispatchEvent(new CustomEvent('cleared'));
    }
  }

  // Same payload the C# ApiGeographyInformation expects.
  getData() {
    const ring = this.poly.getLatLngs()[0];
    const b = L.latLngBounds(ring);
    return {
      minLat: b.getSouth(), minLng: b.getWest(), maxLat: b.getNorth(), maxLng: b.getEast(),
      geographies: ring.map((p) => ({ latitude: p.lat, longitude: p.lng })),
    };
  }

  #tooSmall(points) {
    const px = points.map((p) => this.map.latLngToContainerPoint(p));
    const xs = px.map((p) => p.x);
    const ys = px.map((p) => p.y);
    return Math.max(...xs) - Math.min(...xs) < MIN_SIZE_PX && Math.max(...ys) - Math.min(...ys) < MIN_SIZE_PX;
  }

  #removeStrokeLayers(s = this.#stroke) {
    s?.line.remove();
    s?.closer.remove();
  }
}
