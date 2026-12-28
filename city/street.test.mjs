/* node city/street.test.mjs: nothing placed in front of a block may reach the road or leave the lot */
import assert from 'node:assert';
import { streetLife, pocket } from './street.js';

let seed = 1; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const inside = (x0, x1, z0, z1, what) => assert(x0 >= -9.1 && x1 <= 9.1 && z0 >= -1.1 && z1 <= 9, `${what} out of bounds: x ${x0}..${x1} z ${z0}..${z1}`);
const k = {
  bit: (x, y, z, w, h, d) => inside(x - w / 2, x + w / 2, z - d / 2, z + d / 2, 'box'),
  sign: (x, y, z) => inside(x, x, z, z, 'sign'),
  tree: (x, z) => inside(x, x, z, z, 'tree'),
  solid: (x0, z0, x1, z1) => inside(x0, x1, z0, z1, 'solid')
};
for (let i = 0; i < 3000; i++) { streetLife(k, r); pocket(k, r); }
console.log('street ok');
