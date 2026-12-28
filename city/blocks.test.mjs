/* node city/blocks.test.mjs: an apartment's trimmings stay close to its own walls */
import assert from 'node:assert';
import { apartment, FLOOR } from './blocks.js';

let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (let i = 0; i < 2000; i++) {
  const h = { x: 0, z: 0, w: 8 + r() * 12, d: 6 + r() * 7, floors: 2 + Math.floor(r() * 8), color: '#fff', style: i % 3, face: i % 2 ? 1 : -1 };
  const check = (x, y, z, w, ht, d) => assert(Math.abs(x) + w / 2 <= h.w / 2 + .4 && z * h.face + d / 2 <= h.d / 2 + 1.7 && z * h.face - d / 2 >= -h.d / 2 - .4 && y - ht / 2 >= -.01 && y + ht / 2 <= h.floors * FLOOR + 3, `box out of place: ${[x, y, z, w, ht, d]} on ${JSON.stringify(h)}`);
  apartment(h, r, check, check);
}
console.log('blocks ok');
