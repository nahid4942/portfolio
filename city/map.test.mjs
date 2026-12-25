// node city/map.test.mjs
import assert from 'node:assert';
import { buildMap } from './map.js';
import { MAP } from './uttara.js';

const M = buildMap(MAP);
assert(M.roads.length > 1000 && M.water.length >= 5);
for (const r of M.roads.filter((_, i) => i % 50 === 0)) {   // the middle of a road segment reads as road
  const [a, b] = r.pts; assert(M.roadAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) >= 0, 'road bitmap');
}
const lake = M.water.reduce((a, p) => p.length > a.length ? p : a);
assert(lake.length > 8);
const lots = [M.claim(11, 0, 0), M.claim(20, 0, 0), ...M.fill(11, 400)];
assert(lots.length > 300 && lots.every(Boolean), 'plenty of lots: ' + lots.length);
for (const l of lots) {
  for (const x of [l.x0, l.ox, l.x1]) for (const z of [l.z0, l.oz, l.z1]) assert(!M.waterAt(x, z), 'lot in water');
  for (let x = l.x0 + 1.5; x < l.x1 - 1.5; x += 2) for (let z = l.z0 + 1.5; z < l.z1 - 1.5; z += 2) assert(M.roadAt(x, z) < 0, `lot on a road at ${x | 0},${z | 0}`);
  const n = M.nearestRoad(l.ox, l.oz + l.b * 13);
  assert(n.d < 9, 'lot front has a road: ' + n.d);
}
for (let i = 0; i < lots.length; i++) for (let j = i + 1; j < lots.length; j++) {
  const a = lots[i], b = lots[j];
  assert(!(a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0), 'lots overlap');
}
console.log('map ok:', M.roads.length, 'roads,', lots.length, 'lots');
