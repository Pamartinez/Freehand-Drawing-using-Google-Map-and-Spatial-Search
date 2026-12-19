// Browser-side version of the article's search: close the ring, check it,
// filter by bounding box, then test each point against the polygon.

export function toRing(geographies) {
  const ring = geographies.map((g) => [Number(g.longitude), Number(g.latitude)]);
  const same = (a, b) => a[0] === b[0] && a[1] === b[1];
  if (ring.length && !same(ring[0], ring[ring.length - 1])) ring.push(ring[0]);
  return ring;
}

export function validateRing(ring) {
  const distinct = new Set(ring.slice(0, -1).map((p) => p.join(' ')));
  if (distinct.size < 3) return 'Draw a larger shape: at least 3 distinct points are needed.';
  return null;
}

export function boundsOf(ring) {
  let minLat = Infinity, minLng = Infinity, maxLat = -Infinity, maxLng = -Infinity;
  for (const [lng, lat] of ring) {
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
  }
  return { minLat, minLng, maxLat, maxLng };
}

// Ray casting. Winding order does not matter. Points on an edge count as inside.
export function pointInRing(lng, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (onSegment(lng, lat, xi, yi, xj, yj)) return true;
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function onSegment(px, py, ax, ay, bx, by) {
  const cross = (px - ax) * (by - ay) - (py - ay) * (bx - ax);
  if (Math.abs(cross) > 1e-12) return false;
  return px >= Math.min(ax, bx) - 1e-12 && px <= Math.max(ax, bx) + 1e-12
    && py >= Math.min(ay, by) - 1e-12 && py <= Math.max(ay, by) + 1e-12;
}

// geographies: [{ latitude, longitude }], locations: [{ latitude, longitude, ... }]
export function searchLocal(geographies, locations) {
  const ring = toRing(geographies);
  const error = validateRing(ring);
  if (error) return { error, matches: [] };
  const b = boundsOf(ring);
  const matches = locations.filter((c) =>
    c.latitude >= b.minLat && c.latitude <= b.maxLat &&
    c.longitude >= b.minLng && c.longitude <= b.maxLng &&
    pointInRing(c.longitude, c.latitude, ring));
  return { error: null, matches };
}

// Drops points closer than `tolerance` degrees to the previous kept point.
export function thin(points, tolerance = 0.00005) {
  const out = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (!last || Math.hypot(p.latitude - last.latitude, p.longitude - last.longitude) >= tolerance) out.push(p);
  }
  return out;
}
