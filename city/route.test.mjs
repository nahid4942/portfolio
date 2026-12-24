/* node city/route.test.mjs */
import assert from 'node:assert/strict';
import { findPath, length, advance, nextTurn } from './route.js';

// an L of road: east along z=0, then south along x=30; everything else is wall
const cost = (x, z) => (Math.abs(z) < 2 && x >= 0 && x <= 31) || (Math.abs(x - 30) < 2 && z >= 0 && z <= 30) ? 1 : 0;
const box = { x0: 0, z0: 0, x1: 40, z1: 40 };
const path = findPath(cost, box, [0, 0], [30, 30]);
assert.ok(path && Math.abs(length(path) - 60) < 8, 'follows the road');
const t = nextTurn(path);
assert.equal(t.side, 'right');
assert.ok(Math.abs(t.dist - 30) < 5);
assert.ok(advance(path, [15, 0]).off < 1 && length(advance(path, [15, 0]).path) < length(path));
assert.ok(advance(path, [10, 20]).off > 10, 'knows when you have left the route');
assert.equal(findPath((x) => x > 15 && x < 21 ? 0 : 1, box, [0, 0], [39, 0]), null, 'no way through a wall');
console.log('route ok');
