import { thin, toRing, validateRing } from '../spatial.js';

const MIN_SIZE_PX = 24;
const cssVar = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

// Freehand drawing on a Google map: a polyline follows the pointer, and on release it
// becomes a closed polygon. Pointer events cover mouse, touch and pen with one code path.
export class MapDrawing extends EventTarget {
  #abort = null;
  #stroke = null;
  #overlay;

  constructor(map, root) {
    super();
    this.map = map;
    this.root = root;
    this.poly = null;
    this.#overlay = new google.maps.OverlayView();
    this.#overlay.onAdd = () => {};
    this.#overlay.onRemove = () => {};
    this.ready = new Promise((resolve) => { this.#overlay.draw = resolve; });
    this.#overlay.setMap(map);
  }

  get active() { return this.#abort !== null; }
  get hasShape() { return this.poly !== null; }
  get drawing() { return this.#stroke !== null; }
  get projection() { return this.#overlay.getProjection(); }

  get bounds() {
    const b = new google.maps.LatLngBounds();
    this.poly.getPath().forEach((p) => b.extend(p));
    return b;
  }

  enableDrawing() {
    if (this.active) return;
    this.#abort = new AbortController();
    this.map.setOptions({ gestureHandling: 'none', keyboardShortcuts: false, disableDoubleClickZoom: true, draggableCursor: 'crosshair' });
    this.root.classList.add('draw-on');
    this.#listen();
  }

  disableDrawing() {
    if (!this.active) return;
    this.cancelStroke();
    this.#abort.abort();
    this.#abort = null;
    this.map.setOptions({ gestureHandling: 'greedy', keyboardShortcuts: true, disableDoubleClickZoom: false, draggableCursor: null });
    this.root.classList.remove('draw-on');
  }

  #listen() {
    const el = this.map.getDiv();
    const { signal } = this.#abort;
    const at = (e) => {
      const r = el.getBoundingClientRect();
      return this.projection.fromContainerPixelToLatLng(new google.maps.Point(e.clientX - r.left, e.clientY - r.top));
    };
    const opts = { signal, capture: true };

    el.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
      if (e.target.closest('button, .gmnoprint, .gm-bundled-control, .gm-style-cc')) return;
      e.preventDefault();
      e.stopPropagation();
      el.setPointerCapture(e.pointerId);
      this.startStroke(at(e), e.pointerId);
    }, opts);

    el.addEventListener('pointermove', (e) => {
      if (this.#stroke?.pointerId === e.pointerId) this.extendStroke(at(e));
    }, opts);

    const end = (e) => {
      if (this.#stroke?.pointerId !== e.pointerId) return;
      if (e.type === 'pointercancel') this.cancelStroke();
      else this.finishStroke();
    };
    el.addEventListener('pointerup', end, opts);
    el.addEventListener('pointercancel', end, opts);

    el.addEventListener('touchmove', (e) => { if (this.#stroke) e.preventDefault(); }, { signal, capture: true, passive: false });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.cancelStroke();
    }, { signal });
  }

  startStroke(latlng, pointerId = null) {
    this.clearShape();
    const color = cssVar('--primary');
    const line = new google.maps.Polyline({
      map: this.map, path: [latlng], clickable: false, strokeColor: color, strokeWeight: 3.5, zIndex: 2,
    });
    const closer = new google.maps.Polyline({
      map: this.map, path: [latlng, latlng], clickable: false, strokeOpacity: 0, zIndex: 1,
      icons: [{ icon: { path: 'M 0,-1 0,1', strokeOpacity: 0.7, strokeColor: color, scale: 2 }, offset: '0', repeat: '10px' }],
    });
    this.#stroke = { points: [latlng], line, closer, pointerId };
    this.dispatchEvent(new CustomEvent('strokestart'));
  }

  extendStroke(latlng) {
    const s = this.#stroke;
    if (!s) return;
    s.points.push(latlng);
    s.line.getPath().push(latlng);
    s.closer.setPath([latlng, s.points[0]]);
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

    const points = thin(s.points.map((p) => ({ latitude: p.lat(), longitude: p.lng() })));
    if (validateRing(toRing(points)) || this.#tooSmall(s.points)) {
      this.dispatchEvent(new CustomEvent('toosmall'));
      return;
    }
    const color = cssVar('--primary');
    this.poly = new google.maps.Polygon({
      map: this.map, clickable: false, zIndex: 1,
      paths: points.map((p) => ({ lat: p.latitude, lng: p.longitude })),
      strokeColor: color, strokeWeight: 3, fillColor: color, fillOpacity: 0.16,
    });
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
      this.poly.setMap(null);
      this.poly = null;
      this.dispatchEvent(new CustomEvent('cleared'));
    }
  }

  // Same payload the C# ApiGeographyInformation expects.
  getData() {
    const ring = this.poly.getPath().getArray();
    const b = this.bounds;
    const ne = b.getNorthEast();
    const sw = b.getSouthWest();
    return {
      minLat: sw.lat(), minLng: sw.lng(), maxLat: ne.lat(), maxLng: ne.lng(),
      geographies: ring.map((p) => ({ latitude: p.lat(), longitude: p.lng() })),
    };
  }

  #tooSmall(points) {
    const px = points.map((p) => this.projection.fromLatLngToContainerPixel(p));
    const xs = px.map((p) => p.x);
    const ys = px.map((p) => p.y);
    return Math.max(...xs) - Math.min(...xs) < MIN_SIZE_PX && Math.max(...ys) - Math.min(...ys) < MIN_SIZE_PX;
  }

  #removeStrokeLayers(s = this.#stroke) {
    s?.line.setMap(null);
    s?.closer.setMap(null);
  }
}
