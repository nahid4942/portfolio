// node city/bank.test.mjs
import assert from 'node:assert';
import { borrow, repay } from './bank.js';
let s = borrow({ cash: 20, debt: 0 }, 100);
assert.deepStrictEqual(s, { cash: 120, debt: 110 });
assert.strictEqual(borrow(s, 300), s, 'no second loan while one is open');
assert.strictEqual(borrow({ cash: 0, debt: 0 }, 5000).cash, 0, 'only listed amounts');
s = repay({ cash: 50.5, debt: 110 });
assert.deepStrictEqual(s, { cash: .5, debt: 60 });
assert.deepStrictEqual(repay({ cash: 200, debt: 60 }), { cash: 140, debt: 0 });
assert.deepStrictEqual(repay({ cash: -10, debt: 60 }), { cash: -10, debt: 60 });
console.log('bank ok');
