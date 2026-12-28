/* The ordinary apartment blocks: what goes around the textured floors. No Three.js.
   h = { x, z, w, d, floors, color, style 0..2, face ±1 (which way the entrance looks along z) }
   far(...) boxes are always drawn, near(...) only close to the camera. Arguments: x, y (from the ground), z, w, h, d, colour. */

export const FLOOR = 3.1;
const BASE = ['#8c6f5e', '#6d7480', '#a2856b', '#5f6f68'], TRIM = '#f4f1ea', RAIL = '#3b3f46', WOOD = '#9a6a45', LEAF = '#4f9a3c';

export function apartment(h, r, far, near) {
  const { x, z, w, d, floors, color, style, face } = h, top = floors * FLOOR, front = z + face * d / 2;
  const base = BASE[Math.floor(r() * BASE.length)];
  far(x, FLOOR / 2, z, w + .12, FLOOR, d + .12, base);                             // stone-clad ground floor
  far(x + w * (r() < .5 ? -.22 : .22), top + 1.4, z - face * d * .2, 3.4, 2.4, 3, color);   // stair head
  // entrance, car gate and ground floor windows
  near(x, 1.2, front + face * .09, 1.7, 2.4, .06, '#33261f');
  near(x, 2.75, front + face * .8, 3.4, .2, 1.6, TRIM);
  for (const s of [-1.55, 1.55]) near(x + s, 1.35, front + face * 1.45, .16, 2.7, .16, RAIL);
  near(x - w * .3, 1.15, front + face * .09, w * .26, 2.2, .06, '#4a5160');
  for (let i = 1; i < 4; i++) near(x - w * .3, i * .55, front + face * .13, w * .26, .06, .04, '#2b2f36');
  near(x + w * .3, 1.6, front + face * .09, w * .22, 1.3, .06, '#35506b');
  near(x, FLOOR + .05, z, w + .7, .22, d + .7, TRIM);                              // cornice above the ground floor
  // balconies: two stacks, one centre stack, or one continuous balcony per floor
  const stacks = style === 0 ? [[-w * .27, w * .32], [w * .27, w * .32]] : style === 1 ? [[0, w * .92]] : [[w * .22, w * .4]];
  for (let k = 1; k < floors; k++) for (const [dx, bw] of stacks) {
    const y = k * FLOOR;
    near(x + dx, y + .12, front + face * .55, bw, .16, 1.1, TRIM);
    near(x + dx, y + 1.1, front + face * 1.06, bw, .09, .07, RAIL);
    near(x + dx, y + .6, front + face * 1.06, bw, .5, .04, style === 1 ? '#8fb6cf' : color);
    for (const s of [-1, 1]) near(x + dx + s * (bw / 2 - .04), y + .65, front + face * 1.06, .08, .95, .08, RAIL);
    if (r() < .35) near(x + dx + (r() - .5) * (bw - 1), y + .55, front + face * .7, .55, .7, .45, LEAF);
  }
  if (style === 2) near(x - w * .3, (top + FLOOR) / 2, front + face * .14, w * .07, top - FLOOR, .2, WOOD);   // timber fin
  // roof: parapet, water tank on legs, now and then a garden
  for (const s of [-1, 1]) { near(x, top + .75, z + s * (d / 2 + .12), w + .5, .7, .22, TRIM); near(x + s * (w / 2 + .12), top + .75, z, .22, .7, d + .02, TRIM); }
  const tx = x - w * .26, tz = z + face * d * .15;
  for (const s of [-.6, .6]) near(tx + s, top + .9, tz, .14, .8, 1.3, RAIL);
  near(tx, top + 1.9, tz, 1.8, 1.3, 1.6, r() < .5 ? '#2f3338' : '#cfd4d8');
  if (r() < .3) for (let i = 0; i < 3; i++) { near(x + w * .05 + i * 1.3, top + .75, z + face * d * .3, 1, .5, .7, '#c2603a'); near(x + w * .05 + i * 1.3, top + 1.25, z + face * d * .3, .85, .6, .6, LEAF); }
}
