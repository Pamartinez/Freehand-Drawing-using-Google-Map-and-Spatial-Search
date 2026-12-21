import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

globalThis.jsts = createRequire(import.meta.url)('../site/vendor/jsts/jsts.min.js');
const { runPipeline, wktOf, isClockwise, areaKm2 } = await import('../site/src/lib/pipeline.js');
const { searchLocal } = await import('../site/src/lib/spatial.js');

const points = JSON.parse(readFileSync(new URL('../site/data/points.json', import.meta.url), 'utf8'));
const g = (lng, lat) => ({ longitude: lng, latitude: lat });

const square = [g(-97.90, 30.30), g(-97.90, 30.32), g(-97.88, 30.32), g(-97.88, 30.30)];
const probes = [
  { id: 1, latitude: 30.31, longitude: -97.89 },
  { id: 2, latitude: 30.40, longitude: -97.50 },
  { id: 3, latitude: 30.30, longitude: -97.89 },
];

test('finds points inside a square, edge included', () => {
  const out = runPipeline(square, probes);
  assert.equal(out.error, null);
  assert.deepEqual(out.matches.map((m) => m.id), [1, 3]);
});

test('clockwise and counter-clockwise give the same matches', () => {
  const a = runPipeline(square, probes);
  const b = runPipeline([...square].reverse(), probes);
  assert.deepEqual(a.matches.map((m) => m.id), b.matches.map((m) => m.id));
  const dir = (o) => o.steps.find((s) => s.key === 'direction').value;
  assert.notEqual(dir(a), dir(b));
});

test('a bow-tie is split into two pieces and each lobe still matches', () => {
  const bow = [g(0, 0), g(10, 10), g(10, 0), g(0, 10)];
  const lobes = [
    { id: 1, longitude: 2, latitude: 5 },
    { id: 2, longitude: 8, latitude: 5 },
    { id: 3, longitude: 5, latitude: 9 },
    { id: 4, longitude: 5, latitude: 1 },
  ];
  const out = runPipeline(bow, lobes);
  assert.equal(out.error, null);
  assert.deepEqual(out.matches.map((m) => m.id), [1, 2]);
  assert.equal(out.steps.find((s) => s.key === 'valid').value, '2 pieces');
});

test('a valid outline is kept as drawn', () => {
  const out = runPipeline(square, probes);
  assert.equal(out.steps.find((s) => s.key === 'valid').value, 'already valid');
});

test('reports all six stages in order', () => {
  const out = runPipeline(square, probes);
  assert.deepEqual(out.steps.map((s) => s.key), ['capture', 'close', 'direction', 'valid', 'box', 'inside']);
});

test('a straight line has no area', () => {
  const out = runPipeline([g(0, 0), g(1, 1), g(2, 2)], probes);
  assert.match(out.error, /no area/);
});

test('fewer than three distinct points is rejected', () => {
  const out = runPipeline([g(0, 0), g(1, 1)], probes);
  assert.match(out.error, /at least 3/);
});

test('wkt puts longitude first and closes the ring', () => {
  assert.equal(wktOf([[1, 2], [3, 4], [5, 6], [1, 2]]), 'POLYGON((1 2 , 3 4 , 5 6 , 1 2))');
});

test('direction and area helpers', () => {
  const ccw = [[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]];
  assert.equal(isClockwise(ccw), false);
  assert.equal(isClockwise([...ccw].reverse()), true);
  const km2 = areaKm2([[-97.90, 30.30], [-97.88, 30.30], [-97.88, 30.32], [-97.90, 30.32], [-97.90, 30.30]]);
  assert.ok(km2 > 4 && km2 < 5, `expected about 4.2 km², got ${km2}`);
});

function seededRandom(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

test('JSTS agrees with the plain ray-casting search on 60 random simple shapes', () => {
  const rand = seededRandom(42);
  for (let n = 0; n < 60; n++) {
    const cx = -97.745 + (rand() - 0.5) * 0.12;
    const cy = 30.285 + (rand() - 0.5) * 0.1;
    const count = 8 + Math.floor(rand() * 25);
    const shape = Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2;
      const radius = 0.01 + rand() * 0.04;
      return g(cx + Math.cos(angle) * radius * 1.2, cy + Math.sin(angle) * radius);
    });
    const a = runPipeline(shape, points).matches.map((m) => m.id).sort((x, y) => x - y);
    const b = searchLocal(shape, points).matches.map((m) => m.id).sort((x, y) => x - y);
    assert.deepEqual(a, b, `shape ${n} disagreed`);
  }
});

test('random scribbles that cross themselves never throw', () => {
  const rand = seededRandom(7);
  for (let n = 0; n < 60; n++) {
    const scribble = Array.from({ length: 6 + Math.floor(rand() * 40) }, () => g(-97.8 + rand() * 0.1, 30.25 + rand() * 0.08));
    const out = runPipeline(scribble, points);
    assert.ok(out.error || Array.isArray(out.matches));
  }
});
