// Builds site/data/points.json: fake listings clustered around Austin, TX.
// Deterministic, so re-running gives the same file.
import { writeFileSync } from 'node:fs';

const seed = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
const rnd = seed(2021);

const areas = [
  { name: 'Downtown', lat: 30.2672, lng: -97.7431, n: 30, price: 650 },
  { name: 'Zilker', lat: 30.2669, lng: -97.7729, n: 25, price: 820 },
  { name: 'East Austin', lat: 30.2630, lng: -97.7200, n: 30, price: 520 },
  { name: 'Hyde Park', lat: 30.3058, lng: -97.7270, n: 25, price: 590 },
  { name: 'Mueller', lat: 30.2985, lng: -97.7040, n: 25, price: 610 },
  { name: 'South Congress', lat: 30.2470, lng: -97.7500, n: 25, price: 700 },
  { name: 'Tarrytown', lat: 30.3050, lng: -97.7690, n: 20, price: 1100 },
  { name: 'Barton Hills', lat: 30.2500, lng: -97.7870, n: 20, price: 900 },
];
const streets = ['Oak', 'Elm', 'Maple', 'Pecan', 'Cedar', 'Live Oak', 'Bluebonnet', 'Mesquite', 'Willow', 'Juniper'];
const kinds = ['St', 'Ave', 'Ln', 'Dr', 'Ct'];

const gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) / 2;
const points = [];
let id = 1;
for (const a of areas) {
  for (let i = 0; i < a.n; i++) {
    const beds = 1 + Math.floor(rnd() * 5);
    const price = Math.round((a.price + beds * 90 + gauss() * 160) / 5) * 5;
    points.push({
      id: id++,
      name: `${100 + Math.floor(rnd() * 3900)} ${streets[Math.floor(rnd() * streets.length)]} ${kinds[Math.floor(rnd() * kinds.length)]}`,
      area: a.name,
      beds,
      priceK: price,
      latitude: +(a.lat + gauss() * 0.018).toFixed(6),
      longitude: +(a.lng + gauss() * 0.022).toFixed(6),
    });
  }
}
writeFileSync(new URL('../site/data/points.json', import.meta.url), JSON.stringify(points, null, 1) + '\n');
console.log(`wrote ${points.length} points`);
