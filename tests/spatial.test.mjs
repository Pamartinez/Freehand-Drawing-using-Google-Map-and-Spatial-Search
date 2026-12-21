import test from 'node:test';
import assert from 'node:assert/strict';
import { searchLocal, toRing, thin } from '../site/src/lib/spatial.js';

const square = [
  { latitude: 30.30, longitude: -97.90 },
  { latitude: 30.32, longitude: -97.90 },
  { latitude: 30.32, longitude: -97.88 },
  { latitude: 30.30, longitude: -97.88 },
];
const reversed = [...square].reverse();
const pts = [
  { id: 1, latitude: 30.31, longitude: -97.89 },
  { id: 2, latitude: 30.40, longitude: -97.50 },
  { id: 3, latitude: 30.30, longitude: -97.89 },
];

test('finds points inside, skips points outside', () => {
  const { matches } = searchLocal(square, pts);
  assert.deepEqual(matches.map((m) => m.id), [1, 3]);
});

test('winding order does not change the result', () => {
  assert.deepEqual(searchLocal(reversed, pts).matches, searchLocal(square, pts).matches);
});

test('closes an open ring', () => {
  const ring = toRing(square);
  assert.equal(ring.length, 5);
  assert.deepEqual(ring[0], ring[4]);
});

test('already closed ring is left alone', () => {
  assert.equal(toRing([...square, square[0]]).length, 5);
});

test('rejects fewer than 3 distinct points', () => {
  const r = searchLocal([square[0], square[1], square[0]], pts);
  assert.ok(r.error);
  assert.equal(r.matches.length, 0);
});

test('concave shape excludes the notch', () => {
  const u = [
    [0, 0], [3, 0], [3, 3], [2, 3], [2, 1], [1, 1], [1, 3], [0, 3],
  ].map(([x, y]) => ({ latitude: y, longitude: x }));
  const r = searchLocal(u, [
    { id: 1, latitude: 0.5, longitude: 1.5 },
    { id: 2, latitude: 2, longitude: 1.5 },
    { id: 3, latitude: 2, longitude: 0.5 },
  ]);
  assert.deepEqual(r.matches.map((m) => m.id), [1, 3]);
});

test('thin drops near-duplicate points', () => {
  const out = thin([
    { latitude: 1, longitude: 1 },
    { latitude: 1.000001, longitude: 1 },
    { latitude: 1.1, longitude: 1 },
  ]);
  assert.equal(out.length, 2);
});
