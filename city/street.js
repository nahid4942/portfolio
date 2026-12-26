/* What stands between an apartment block and its road: a row of shops, a market or a pocket park,
   with benches and trees along the pavement. Lot-local coords: z = 0 is the lot's face line, +z the road.
   The block's front wall is at z = -1 and the road starts at about z = 9. No Three.js. */

export const SHOPS = ['GROCERY', 'PHARMACY', 'TEA STALL', 'BAKERY', 'TAILOR', 'MOBILE', 'SWEETS', 'BOOKS'];
const BRIGHT = ['#d93a2b', '#2f6fd6', '#1f8a55', '#e8890c', '#8b5cf6', '#0e8f9a', '#c2185b', '#6b4226'];
const WOOD = '#8a5a3c', IRON = '#3b3f46';

/* k = { bit(x, y, z, w, h, d, colour), sign(x, y, z, shop), tree(x, z, size), solid(x0, z0, x1, z1) } */
export function bench(k, x, z) {
  k.bit(x, .45, z, 1.8, .1, .5, WOOD); k.bit(x, .8, z - .24, 1.8, .4, .08, WOOD);
  for (const s of [-.75, .75]) k.bit(x + s, .2, z, .1, .4, .45, IRON);
  k.solid(x - .9, z - .3, x + .9, z + .3);
}
function shops(k, r) {
  for (const x of [-6, 0, 6]) {
    const shop = Math.floor(r() * SHOPS.length), c = BRIGHT[shop];
    k.bit(x, 1.5, .8, 5.6, 3, 3.6, '#f1ece2');                      // body
    k.bit(x - .9, 1.2, 2.63, 3, 1.9, .05, '#35506b');               // window
    k.bit(x + 1.7, 1.15, 2.63, 1.1, 2.3, .06, '#5b3a2e');           // door
    k.bit(x, 2.5, 3.1, 5.6, .14, 1.1, c);                           // awning
    k.bit(x, 3.1, 2.62, 5.6, .9, .1, c); k.sign(x, 3.1, 2.7, shop);
    for (let i = 0; i < 3; i++) { k.bit(x - 2 + i * .8, .25, 3.3, .7, .5, .6, WOOD); k.bit(x - 2 + i * .8, .6, 3.3, .6, .2, .5, BRIGHT[(shop + i + 1) % 8]); }
  }
  k.solid(-8.8, -1, 8.8, 3.6);
}
function market(k, r) {
  for (let i = 0; i < 4; i++) {
    const x = -6.6 + i * 4.4, c = BRIGHT[Math.floor(r() * 8)];
    k.bit(x, .5, 2.4, 2.6, 1, 1.2, WOOD);
    for (let j = 0; j < 5; j++) k.bit(x - 1 + j * .5, 1.15, 2.4, .42, .3, .9, BRIGHT[Math.floor(r() * 8)]);   // goods
    for (const s of [-1.3, 1.3]) for (const z of [1.7, 3.1]) k.bit(x + s, 1.25, z, .1, 2.5, .1, IRON);
    for (let j = 0; j < 4; j++) k.bit(x - 1.12 + j * .75, 2.6, 2.4, .75, .18, 2.2, j % 2 ? '#f6f4ef' : c);   // striped canopy
    k.solid(x - 1.4, 1.6, x + 1.4, 3.2);
  }
}
function park(k, r) {
  k.bit(0, .22, 2.6, 17, .06, 6, '#79c043');
  for (const x of [-7, -2.5, 2.5, 7]) k.tree(x + r() - .5, 1 + r() * 1.5, .8 + r() * .4);
  for (const x of [-4.8, 4.8]) bench(k, x, 3.6);
  if (r() < .5) {                                                    // swings
    for (const s of [-1.5, 1.5]) k.bit(s, 1.3, 2.6, .12, 2.6, .12, IRON);
    k.bit(0, 2.6, 2.6, 3.2, .12, .12, IRON);
    for (const s of [-.6, .6]) { k.bit(s, 1.6, 2.6, .05, 1.9, .05, IRON); k.bit(s, .65, 2.6, .5, .08, .3, '#d93a2b'); }
    k.solid(-1.6, 2.4, 1.6, 2.8);
  } else {                                                           // flower bed round a little fountain
    k.bit(0, .45, 2.6, 2.6, .5, 2.6, '#c9c9c4'); k.bit(0, .73, 2.6, 2.2, .08, 2.2, '#4fb3e8'); k.bit(0, 1.1, 2.6, .35, 1, .35, '#c9c9c4');
    for (const x of [-2.4, 2.4]) for (let j = 0; j < 4; j++) k.bit(x, .45, 1.2 + j * .9, .5, .4, .5, BRIGHT[Math.floor(r() * 8)]);
    k.solid(-1.3, 1.3, 1.3, 3.9);
  }
}
/* leftover land too narrow for a house: a few market stalls or a pocket park, centred on local z = 2.6 */
export const pocket = (k, r) => (r() < .45 ? market : park)(k, r);
export function streetLife(k, r) {
  const x = r();
  (x < .55 ? shops : x < .72 ? market : park)(k, r);
  // the pavement: trees in planters, a bench, a lamp post, sometimes a bin or a food cart
  for (const s of [-8.4, -2.8, 2.8, 8.4]) if (r() < .75) { k.bit(s, .4, 7.8, 1, .4, 1, '#c2603a'); k.tree(s, 7.8, .55 + r() * .25); }
  if (r() < .7) bench(k, -5.6, 6.6);
  k.bit(5.6, 2.2, 8.2, .12, 4, .12, IRON); k.bit(5.6, 4.25, 8.2, .45, .2, .45, '#fff2c4');
  if (r() < .5) k.bit(0, .7, 8.2, .5, .9, .5, '#2f7d4a');
  if (r() < .25) { const c = BRIGHT[Math.floor(r() * 8)]; k.bit(2, .8, 6, 1.8, .8, 1, c); k.bit(2, 2.2, 6, 2.2, .12, 1.4, c); for (const s of [1.2, 2.8]) { k.bit(s, 1.7, 6, .08, 1, .08, IRON); k.bit(s, .3, 6, .5, .5, 1.1, IRON); } k.solid(1.1, 5.4, 2.9, 6.6); }
}
