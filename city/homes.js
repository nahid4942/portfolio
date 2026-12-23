/* Maple Residences: rows of narrow, colourful brick townhouses, three to a lot.
   Lot-local coordinates: x across the lot, +z towards the road. */
import * as THREE from 'three';
import { box, cyl, col, std, rng, hash, GRASS } from './world.js';
import * as T from './textures.js';

/* brick, trim, accent (doors, awnings), roof */
const STYLES = [
  { brick: '#b8462f', trim: '#f0e6d8', accent: '#2f6f9f', roof: 'flat', escape: true },
  { brick: '#d79a3a', trim: '#6b7f3a', accent: '#2f6fd6', roof: 'flat' },
  { brick: '#e79aa6', trim: '#fbfaf7', accent: '#2a9d9f', roof: 'flat' },
  { brick: '#3f7d4a', trim: '#e8dfc4', accent: '#b5443a', roof: 'flat', escape: true },
  { brick: '#7fb4c9', trim: '#fbfaf7', accent: '#d9622b', roof: 'gable', balconies: true },
  { brick: '#9dbb52', trim: '#fbfaf7', accent: '#e06c9f', roof: 'mansard', top: '#6f9a3c' },
  { brick: '#e58fae', trim: '#fbfaf7', accent: '#8b5cf6', roof: 'mansard', top: '#6c6f9c' },
  { brick: '#2a9d9f', trim: '#f2d7a6', accent: '#d9822b', roof: 'flat', balconies: true },
  { brick: '#8a5a36', trim: '#e7c46a', accent: '#f4c430', roof: 'flat' },
  { brick: '#ece7df', trim: '#c9b8a0', accent: '#c0392b', roof: 'flat', escape: true },
  { brick: '#cf6a32', trim: '#f0e6d8', accent: '#3f7d4a', roof: 'gable' }
];
const SHOPS = ['BAKERY', 'BOOKS', 'DELI', 'LAUNDRY', 'RECORDS', 'PIZZA', 'TEA HOUSE', 'PHARMACY'];
const FLOOR = 2.7, W = 5.8, D = 7.5, FRONT = -2.6;

function brick(color) {
  const key = 'brick' + color;
  return std(key, (() => {
    const c = T.canvas(128, 128), g = c.getContext('2d'), r = rng(hash(key));
    g.fillStyle = color; g.fillRect(0, 0, 128, 128);
    for (let row = 0; row < 16; row++) for (let k = -1; k < 8; k++) {
      const shade = r();
      g.fillStyle = shade < .5 ? `rgba(0,0,0,${shade * .3})` : `rgba(255,255,255,${(shade - .5) * .22})`;
      g.fillRect(k * 16 + (row % 2) * 8, row * 8, 15, 7);
    }
    return { map: T.tex(c, true), roughness: .9 };
  })());
}

/* h: { S, root, fbox, glass, night } from world.js */
export function townhouses(it, lot, index, h) {
  const r = rng(hash(it.title)), tall = it.home === 'flats';
  const add = (mat, geo, x, y, z, ry = 0, rx = 0, rz = 0) => h.S.add(mat, geo, lot.M.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1))));
  const flat = (mat, geo, x, y, z) => h.S.add(mat, geo, lot.M.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)));
  const white = col('#fbfaf7'), dark = col('#2b2f36'), stone = col('#c9c9c4'), tin = col('#d8dde6'), wood = col('#7a4a2b'), green = col('#4f9a3a', { flatShading: true });
  const boards = [];
  const board = (text, color, x, y, z, w) => {
    const t = T.signTex(text, color, false), m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 112 / 512), std('hm' + text + color, { map: t }));
    m.position.set(x, y, z); boards.push(m);
  };

  add(col('#b9b6ae'), box(20.6, .04, 19), 0, GRASS + .01, -3.4);
  for (let n = 0; n < 3; n++) {
    const s = STYLES[(index * 3 + n * 4 + (tall ? 0 : 5)) % STYLES.length];
    const floors = tall ? 4 + (r() * 3 | 0) : 2 + (r() * 2 | 0), H = floors * FLOOR, x = (n - 1) * 6.3, mz = FRONT - D / 2, top = GRASS + H;
    const wall = brick(s.brick), trim = col(s.trim), accent = col(s.accent);

    flat(wall, h.fbox(-W / 2, W / 2, GRASS, top, -D / 2, D / 2), x, 0, mz);
    add(trim, box(W + .12, .5, D + .12), x, GRASS + .25, mz);                                   // plinth
    for (let f = 1; f < floors; f++) add(trim, box(W + .16, .16, D + .16), x, GRASS + f * FLOOR, mz);
    for (const k of [-1, 1]) for (let y = .7; y < H - .3; y += .6) add(trim, box(.3, .28, .12), x + k * (W / 2 - .12), GRASS + y, FRONT + .02);   // corner stones

    /* a window facing the street (side = 0) or out of a side wall (side = -1 / 1) */
    const window_ = (wx, y, wz, side = 0) => {
      const ry = side * Math.PI / 2, ox = side * .02, oz = side ? 0 : .02;
      add(white, box(1.05, 1.45, .1), wx, y, wz, ry);
      add(h.glass, box(.82, 1.22, .1), wx + ox, y, wz + oz, ry);
      add(white, box(.06, 1.22, .1), wx + ox * 2, y, wz + oz * 2, ry);
      add(white, box(.82, .06, .1), wx + ox * 2, y, wz + oz * 2, ry);
      add(trim, box(1.3, .18, .24), wx + ox, y + .84, wz + oz, ry);
      add(stone, box(1.3, .12, .3), wx + ox, y - .8, wz + oz, ry);
    };
    const cols = [-1.65, 0, 1.65];
    for (let f = 1; f < floors; f++) {
      const y = GRASS + f * FLOOR + 1.35;
      for (const c of cols) window_(x + c, y, FRONT + .03);
      for (const side of [-1, 1]) {
        if (n !== 1) for (const zz of [-1.9, 1.6]) window_(x + side * (W / 2 + .03), y, mz + zz, side);   // the middle house is too close to its neighbours
        if (r() < .25) add(tin, box(.3, .45, .7), x + side * (W / 2 + .14), y - .9, mz + (r() - .5) * 2);   // air conditioner
      }
      if (s.balconies && f % 2 === 1) {
        add(stone, box(W - .6, .12, .8), x, y - .85, FRONT + .45);
        add(accent, box(W - .6, .08, .08), x, y - .05, FRONT + .82);
        for (let k = -2.5; k <= 2.5; k += .5) add(accent, box(.05, .8, .05), x + k, y - .45, FRONT + .82);
      }
      if (s.escape) {
        const px = x + .82;
        add(dark, box(3, .08, .85), px, y - .86, FRONT + .5);
        add(dark, box(3, .07, .07), px, y - .02, FRONT + .9);
        for (let k = -1.45; k <= 1.45; k += .48) add(dark, box(.04, .82, .04), px + k, y - .44, FRONT + .9);
        if (f > 1) add(dark, box(.45, 3.25, .06), px, y - .86 - FLOOR / 2, FRONT + .62, 0, 0, f % 2 ? .6 : -.6);
      }
    }

    /* ground floor: a shop on some, otherwise a front door up a stoop */
    if ((index + n) % 3 === 0) {
      const name = SHOPS[(index + n * 3) % SHOPS.length];
      add(accent, box(W - .5, 2.1, .12), x, GRASS + 1.1, FRONT + .04);
      add(h.glass, box(3, 1.4, .14), x - .7, GRASS + 1.2, FRONT + .06);
      add(dark, box(1, 1.85, .14), x + 1.75, GRASS + .95, FRONT + .07);
      add(std('hm-aw' + s.accent, { map: T.awningTex(s.accent) }), box(W - .3, .1, 1.1), x, GRASS + 2.3, FRONT + .55, 0, .32);
      board(name, s.accent, x, GRASS + 2.78, FRONT + .2, 3.2);
    } else {
      const dx = x + (n === 0 ? 1.4 : -1.4);
      add(trim, box(1.5, 2.45, .12), dx, GRASS + 1.55, FRONT + .03);
      add(accent, box(1.1, 2.1, .14), dx, GRASS + 1.4, FRONT + .06);
      add(col('#f4c430'), box(.1, .1, .06), dx + .35, GRASS + 1.35, FRONT + .16);
      for (let k = 0; k < 3; k++) add(stone, box(1.6, .14 * (3 - k), .34), dx, GRASS + .07 * (3 - k), FRONT + .2 + k * .32);
      window_(x + (n === 0 ? -1.2 : 1.2), GRASS + 1.55, FRONT + .03);
      add(trim, box(1.8, .1, .7), dx, GRASS + 2.9, FRONT + .35);
    }

    /* roofs */
    if (s.roof === 'flat') {
      add(trim, box(W + .5, .35, D + .5), x, top + .17, mz);
      add(dark, box(W + .2, .12, D + .2), x, top + .4, mz);
      for (const k of [-1, 1]) { add(trim, box(.2, .4, D + .5), x + k * (W / 2 + .15), top + .55, mz); add(trim, box(W + .5, .4, .2), x, top + .55, mz + k * (D / 2 + .15)); }
      for (let k = -2.4; k <= 2.4; k += .8) add(wall, box(.3, .22, .16), x + k, top - .14, FRONT + .08);   // brackets under the cornice
      for (let k = 0; k < 2; k++) add(tin, box(1.1, .6, 1.1), x - 1.3 + k * 2.3, top + .75, mz - 1.5 + r() * 2);
      if (r() < .5) { add(wood, cyl(.7, .7, 1.2, 10), x + 1.2, top + 1.6, mz - 2); add(dark, cyl(.1, .82, .5, 10), x + 1.2, top + 2.45, mz - 2); for (const k of [-.4, .4]) add(dark, box(.1, .6, .1), x + 1.2 + k, top + .75, mz - 2); }
    } else if (s.roof === 'gable') {
      const g = new THREE.CylinderGeometry(1, 1, D + .5, 3); g.rotateX(Math.PI / 2); g.rotateZ(Math.PI); g.scale((W + .6) / 1.732, 2.4 / 1.5, 1);
      add(col('#6b4a3a', { flatShading: true }), g, x, top + .8, mz);
      for (const k of [-1, 1]) { add(white, box(.6, 2.2, .6), x + k * 1.7, top + 1.8, mz); add(dark, box(.75, .2, .75), x + k * 1.7, top + 2.95, mz); }
    } else {   // mansard with a dormer
      const g = new THREE.CylinderGeometry(.66, 1, 2, 4, 1); g.rotateY(Math.PI / 4); g.scale((W + .4) / 1.414, 1, (D + .4) / 1.414);
      add(col(s.top, { flatShading: true }), g, x, top + 1, mz);
      add(trim, box(W + .5, .2, D + .5), x, top + .1, mz);
      add(trim, box(W * .66 + .2, .16, D * .66 + .2), x, top + 2.06, mz);
      add(white, box(1.7, 1.6, .8), x, top + 1.05, FRONT - .55);
      add(h.glass, box(1.2, 1.1, .1), x, top + 1.05, FRONT - .12);
      add(col(s.top), box(2.1, .25, 1.1), x, top + 1.98, FRONT - .55);
      add(wall, box(.55, 1.6, .55), x + 1.5, top + 2.5, mz - 1.5);
    }
    // street clutter
    add(col('#c2603a'), box(.6, .45, .6), x + (n === 0 ? -2.3 : 2.3), GRASS + .22, FRONT + .7);
    add(green, new THREE.IcosahedronGeometry(.42, 0), x + (n === 0 ? -2.3 : 2.3), GRASS + .75, FRONT + .7);
    h.block(x - W / 2, FRONT - D, x + W / 2, FRONT + .1);
  }
  // the name of the row, on a post by the pavement
  add(wood, box(.12, 1.4, .12), 0, GRASS + .7, 2.9);
  board(it.title, it.sector.color, 0, GRASS + 1.6, 2.98, 3.6);
  for (const m of boards) { const p = h.toWorld(m.position.x, m.position.z); m.position.set(p.x, m.position.y, p.z); m.rotation.y = lot.ry; h.root.add(m); }
}
