// The article's server flow, run in the browser with JSTS (a JavaScript port of the engine behind
// NetTopologySuite). Each stage reports what it did so the page can show it.
import { toRing, validateRing, boundsOf } from './spatial.js';

const KM_PER_DEG_LAT = 110.574;
const KM_PER_DEG_LNG_AT_EQUATOR = 111.32;

export const jstsReady = () => typeof globalThis.jsts?.geom?.GeometryFactory === 'function';

const round5 = (n) => Math.round(n * 1e5) / 1e5;

// Rounded to about a metre. The text is for reading; the search uses the full-precision points.
export function wktOf(ring) {
  return `POLYGON((${ring.map(([lng, lat]) => `${round5(lng)} ${round5(lat)}`).join(' , ')}))`;
}

// Shoelace on a local flat projection. Good enough to report a neighbourhood-sized area.
export function areaKm2(ring) {
  const lat0 = (ring.reduce((s, p) => s + p[1], 0) / ring.length) * (Math.PI / 180);
  const kx = KM_PER_DEG_LNG_AT_EQUATOR * Math.cos(lat0);
  let sum = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    sum += (ring[j][0] * kx) * (ring[i][1] * KM_PER_DEG_LAT) - (ring[i][0] * kx) * (ring[j][1] * KM_PER_DEG_LAT);
  }
  return Math.abs(sum) / 2;
}

export function isClockwise(ring) {
  let sum = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) sum += (ring[i][0] - ring[j][0]) * (ring[i][1] + ring[j][1]);
  return sum > 0;
}

// Splits a self-crossing outline at its crossings and keeps every closed piece, the way MakeValid() does.
function makeValid(ring) {
  const { jsts } = globalThis;
  const gf = new jsts.geom.GeometryFactory();
  const coords = ring.map(([x, y]) => new jsts.geom.Coordinate(x, y));
  const asPolygon = () => gf.createPolygon(gf.createLinearRing(coords));
  const wasValid = new jsts.operation.valid.IsValidOp(asPolygon()).isValid();

  const line = gf.createLineString(coords);
  const noded = line.union(line.getStartPoint());
  const polygonizer = new jsts.operation.polygonize.Polygonizer();
  polygonizer.add(noded);
  const pieces = polygonizer.getPolygons().toArray();
  return { wasValid, pieces, shape: gf.createMultiPolygon(pieces) };
}

const coordsOf = (list) => list.map((c) => [c.longitude, c.latitude]);
const piecesOf = (pieces) => pieces.map((p) => p.getExteriorRing().getCoordinates().map((c) => [c.x, c.y]));
const formatArea = (km2) => (km2 < 1 ? `${Math.round(km2 * 100)} ha` : `${km2.toFixed(km2 < 10 ? 2 : 1)} km²`);
const ms = (t0) => Math.max(0.1, Math.round((performance.now() - t0) * 10) / 10);

export function runPipeline(geographies, locations) {
  const t0 = performance.now();
  const steps = [];
  const raw = geographies.length;
  const ring = toRing(geographies);
  const error = validateRing(ring);
  if (error) return { error, matches: [], steps };

  steps.push({
    key: 'capture',
    title: 'Stroke captured',
    value: `${raw} points`,
    text: 'Every pointer move added a point. Neighbours closer than a few metres were dropped so the shape stays light.',
    art: { kind: 'line', pts: geographies.map((g) => [Number(g.longitude), Number(g.latitude)]) },
  });

  const wkt = wktOf(ring);
  steps.push({
    key: 'close',
    title: 'Ring closed',
    value: `${ring.length} points`,
    text: 'The first point was repeated at the end. Longitude goes first, as WKT requires.',
    code: wkt.length > 150 ? `${wkt.slice(0, 118)} … ${wkt.slice(-26)}` : wkt,
    art: { kind: 'ring', ring },
  });

  const t1 = performance.now();
  const { wasValid, pieces, shape } = makeValid(ring);
  if (!pieces.length || shape.getArea() === 0) return { error: 'That outline has no area. Draw a loop, not a line.', matches: [], steps };

  const clockwise = isClockwise(ring);
  steps.push({
    key: 'direction',
    title: 'Ring direction',
    value: clockwise ? 'clockwise' : 'counter-clockwise',
    text: 'SqlGeography reads a ring wound the wrong way as everything outside your shape, so the C# code calls ReorientObject() and keeps the smaller area. A flat engine like this one reads both directions as the same shape, so nothing is flipped here.',
    art: { kind: 'ring', ring, travel: true },
  });

  steps.push({
    key: 'valid',
    title: 'Made valid',
    value: wasValid ? 'already valid' : `${pieces.length} ${pieces.length === 1 ? 'piece' : 'pieces'}`,
    text: wasValid
      ? 'The outline does not cross itself, so it was kept as drawn.'
      : 'The outline crossed itself. It was split at the crossings and every closed piece was kept, which is what MakeValid() does.',
    time: ms(t1),
    chip: `≈ ${formatArea(areaKm2(ring))}`,
    art: { kind: 'pieces', ring, pieces: piecesOf(pieces), fixed: !wasValid },
  });

  const b = boundsOf(ring);
  const t2 = performance.now();
  const inBox = locations.filter((c) =>
    c.latitude >= b.minLat && c.latitude <= b.maxLat && c.longitude >= b.minLng && c.longitude <= b.maxLng);
  steps.push({
    key: 'box',
    title: 'Bounding box',
    value: `${locations.length} → ${inBox.length}`,
    text: 'A rectangle around the shape is a cheap first cut. Listings outside it are dropped without any geometry work.',
    time: ms(t2),
    art: { kind: 'box', ring, box: b, others: coordsOf(locations), kept: coordsOf(inBox) },
  });

  const t3 = performance.now();
  const { jsts } = globalThis;
  const locator = new jsts.algorithm.locate.IndexedPointInAreaLocator(shape);
  const matches = inBox.filter((c) => locator.locate(new jsts.geom.Coordinate(c.longitude, c.latitude)) !== jsts.geom.Location.EXTERIOR);
  steps.push({
    key: 'inside',
    title: 'Inside the shape',
    value: `${inBox.length} → ${matches.length}`,
    text: 'Each remaining listing was tested against an index of the shape, the same question STIntersects answers. A listing exactly on the edge counts as inside.',
    time: ms(t3),
    art: { kind: 'inside', ring, pieces: piecesOf(pieces), kept: coordsOf(inBox), hits: coordsOf(matches) },
  });

  return { error: null, matches, steps, totalMs: ms(t0), engine: `JSTS ${jsts.version ?? ''}`.trim() };
}
