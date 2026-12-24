/* Beyond the city: the farm road down to the village, Arshee's house, the north forest,
   and the road to Everest base camp under the mountain. Where things are comes from world.js. */
import * as THREE from 'three';
import { Batch, M4, box, cyl, col, std, rng, outskirts } from './world.js';
import { makePerson, animatePerson, turnTo } from './people.js';
import * as T from './textures.js';

/* what the farmers market sells; same shape as the burger menu, so eating it gives the same kind of boost */
export const PRODUCE = [
  { id: 'fruit', emoji: '🍎', name: 'Fruit basket', price: 6, short: '-25% fuel use', desc: 'Fresh from the orchard. Uses 25% less fuel for 60 s.', secs: 60, acc: 1, max: 1, eco: .75, food: true },
  { id: 'veg', emoji: '🥕', name: 'Vegetable box', price: 5, short: '+10% accel', desc: 'Picked this morning. Better acceleration for 60 s.', secs: 60, acc: 1.1, max: 1, eco: 1, food: true },
  { id: 'milk', emoji: '🥛', name: 'Farm milk', price: 4, short: '+10% speed', desc: 'Cold and creamy. A higher top speed for 45 s.', secs: 45, acc: 1, max: 1.1, eco: 1, food: true },
  { id: 'honey', emoji: '🍯', name: 'Village honey', price: 9, short: '+20% speed and accel', desc: 'Pure energy. Lasts 60 s.', secs: 60, acc: 1.2, max: 1.2, eco: 1, food: true }
];

export function createOutskirts(scene, world, say) {
  const O = outskirts(world.bounds), S = new Batch(), root = new THREE.Group(); scene.add(root);
  const r = rng(77), V = O.village, ob = world.obstacles;
  const asphalt = col('#4a4d54', { roughness: 1 }), dirt = col('#a8875e', { roughness: 1 }), white = col('#f3efe6'), wood = col('#7a5236'), glass = col('#5d7fa6', { roughness: .2 }), snow = col('#f4f7fb', { flatShading: true });
  const prism = (w, h, d) => { const g = cyl(1, 1, d, 3); g.rotateX(Math.PI / 2); g.rotateZ(Math.PI); g.scale(w / 1.732, h / 1.5, 1); g.translate(0, h / 3, 0); return g; };
  O.roads.forEach((q, i) => S.add(i === 1 || i === 2 ? dirt : asphalt, box(q.x1 - q.x0, .05, q.z1 - q.z0), M4((q.x0 + q.x1) / 2, .05 + i * .004, (q.z0 + q.z1) / 2)));
  const sign = (text, color, x, y, z, w = 6, ry = 0) => {
    const t = T.signTex(text, color, false), m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 112 / 512), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide, toneMapped: false }));
    m.position.set(x, y, z); m.rotation.y = ry; root.add(m);
    for (const s of [-1, 1]) S.add(wood, box(.14, y, .14), M4(x + Math.cos(ry) * s * w * .45, y / 2, z - Math.sin(ry) * s * w * .45));
  };

  /* ---------- the village ---------- */
  const doors = [], spaces = world.spaces;
  const house = (x, z, face, wall, roof, w = 7, d = 6) => {   // face: +1 the door looks towards +z
    S.add(col(wall), box(w, 3.2, d), M4(x, 1.6, z)); S.add(col(roof, { flatShading: true }), prism(w + 1, 2.4, d + .8), M4(x, 3.2, z));
    S.add(wood, box(1.1, 2.1, .12), M4(x, 1.05, z + face * (d / 2 + .02)));
    for (const s of [-1, 1]) { S.add(white, box(1.3, 1.2, .1), M4(x + s * w * .3, 1.9, z + face * (d / 2 + .01))); S.add(glass, box(1.05, .95, .14), M4(x + s * w * .3, 1.9, z + face * (d / 2 + .02))); }
    S.add(col('#8d857b'), box(.7, 1.8, .7), M4(x - w * .28, 4.8, z - 1));
    ob.box(x - w / 2, z - d / 2, x + w / 2, z + d / 2);
  };
  const walls = ['#f2e2c4', '#e9c7b0', '#cfe0d0', '#f4ead8', '#d8d4ea'], roofs = ['#8a4a34', '#5b6b4a', '#6b4f7a', '#3f5a72'];
  for (const [k, dx] of [-48, -32, -16, 28, 44].entries()) for (const face of [1, -1]) house(O.vx + dx, V.zc - face * 13, face, walls[(k * 2 + face + 5) % 5], roofs[(k + face + 4) % 4]);
  // village hall, with a reception you can walk into
  house(O.vx - 14, V.zc + 24, -1, '#f4ead8', '#b8322a', 11, 8);
  doors.push({ x: O.vx - 14, z: V.zc + 19, title: 'Village Hall', body: 'Meetings, harvest fairs and a warm place to sit.' });
  sign('VILLAGE HALL', '#b8322a', O.vx - 14, 3.9, V.zc + 19.7, 5);
  // well, market stalls, a welcome sign and two places to leave a car
  S.add(col('#9b958a', { flatShading: true }), cyl(1.2, 1.3, 1, 12), M4(O.vx + 12, .5, V.zc + 9)); S.add(wood, box(.16, 2.4, .16), M4(O.vx + 12, 1.7, V.zc + 9)); S.add(col('#8a4a34'), prism(2.6, .9, 2), M4(O.vx + 12, 2.8, V.zc + 9)); ob.circle(O.vx + 12, V.zc + 9, 1.3);
  sign('GREEN VILLAGE', '#15803d', O.vx + 7, 2.6, V.z0 - 2, 6);
  for (const dx of [-40, -24, 36]) { const x = O.vx + dx; world.parked.push({ x, z: V.zc - 4.6, y: 0, h: Math.PI / 2, color: ['#d93a2b', '#2f6fd6', '#f4c430'][dx < -30 ? 0 : dx < 0 ? 1 : 2], type: dx > 0 ? 'pickup' : 'sedan' }); spaces.push({ x, z: V.zc + 4.6, h: -Math.PI / 2 }); }

  /* ---------- village life: farmers market, small shops, trees and clutter ---------- */
  const leaf = [col('#3f8f46', { flatShading: true }), col('#5da83c', { flatShading: true }), col('#8ab83a', { flatShading: true })];
  const red = col('#d93a2b'), straw = col('#e3bd55', { flatShading: true }), stone = col('#b9b2a5', { flatShading: true });
  const ball = (mat, x, y, z, s) => S.add(mat, new THREE.IcosahedronGeometry(s, 0), M4(x, y, z, r() * 6));
  const goods = (colors, x, y, z, w) => { colors.forEach((c, i) => { for (let k = 0; k < 6; k++) ball(col(c), x - w / 2 + (i + .5) * w / colors.length + (k % 3 - 1) * .18, y + (k > 2 ? .2 : 0), z + (k % 2 - .5) * .35, .16); }); };
  const person = (i, x, z, ry) => { const g = makePerson({ shirt: ['#f08a24', '#2f6fd6', '#8b5cf6', '#e8483b', '#3fa34d'][i % 5], pants: '#4b3a2a', skin: ['#e0ac85', '#c68863', '#a26a45'][i % 3], hair: '#2a1b12', long: i % 2 > 0, skirt: i % 3 === 0 }); g.position.set(x, 0, z); g.rotation.y = ry; root.add(g); return g; };
  // the farmers market: two rows of stalls on a cobbled square north of the lane
  S.add(col('#c8b89a', { roughness: 1 }), box(20, .03, 17), M4(O.vx + 15, .03, V.zc - 14.5));
  const stalls = [['VEGETABLES', ['#3fa34d', '#f08a24', '#8b5cf6']], ['FRUITS', ['#d93a2b', '#f4c430', '#f08a24']], ['DAIRY', ['#fbfaf7', '#f4d35e']], ['HONEY', ['#e0a020', '#c97a10']], ['FRESH FISH', ['#9fb6c8', '#6f8fa8']], ['FLOWERS', ['#ec4899', '#f4c430', '#8b5cf6']]]
    .map(([name, colors], i) => {
      const x = O.vx + 9 + (i % 3) * 6, z = V.zc - (i < 3 ? 9.5 : 18.5), tint = ['#d62828', '#2f8fbf', '#3fa34d'][i % 3];
      S.add(wood, box(3.4, .9, 1.3), M4(x, .45, z)); goods(colors, x, 1.05, z, 3.2);
      for (const s of [-1.6, 1.6]) for (const d of [-.8, .6]) S.add(wood, box(.1, 2.4, .1), M4(x + s, 1.2, z + d));
      for (let k = 0; k < 8; k++) S.add(col(k % 2 ? '#fbfaf7' : tint), box(.45, .1, 2), M4(x - 1.58 + k * .45, 2.45, z - .1, 0, .2));
      S.add(wood, box(.7, .45, .7), M4(x + 2.3, .23, z - .4)); goods([colors[0]], x + 2.3, .55, z - .4, .6);
      sign(name, tint, x, 2.95, z + .5, 3);
      ob.box(x - 1.75, z - 1, x + 1.75, z + .7);
      person(i, x, z - 1.2, Math.PI);
      return { x, z: z + 1.4 };
    });
  for (const [i, [x, z, ry]] of [[11, -12.5, .4], [17.5, -13.5, 2.6], [23, -12, -1.2], [13, -6.5, 0]].entries()) person(i + 2, O.vx + x, V.zc + z, ry);
  sign('FARMERS MARKET', '#a16207', O.vx + 15, 4.6, V.zc - 6, 6);
  // small shops along the lane
  for (const [i, [name, dx, face, wall, tint]] of [['BAKERY', -6, -1, '#f2d7a6', '#b5523b'], ['TEA STALL', 2, -1, '#cfe0d0', '#2f7d5a'], ['GROCERY', 20, -1, '#c9dcec', '#2f6fd6'], ['TAILOR', 36, -1, '#f4ead8', '#8b5cf6'], ['DAIRY BAR', -8, 1, '#ffe2e8', '#c2185b']].entries()) {
    const x = O.vx + dx, z = V.zc - face * 11.5, front = z + face * 2;
    S.add(col(wall), box(5.6, 2.9, 4), M4(x, 1.45, z)); S.add(col(tint), box(6, .35, 4.4), M4(x, 3.05, z));
    S.add(glass, box(2.7, 1.3, .1), M4(x - 1, 1.55, front + face * .03)); S.add(wood, box(1.1, 2.1, .12), M4(x + 1.7, 1.05, front + face * .03));
    for (let k = 0; k < 10; k++) S.add(col(k % 2 ? '#fbfaf7' : tint), box(.58, .08, 1.2), M4(x - 2.6 + k * .58, 2.4, front + face * .55, 0, face * .3));
    S.add(wood, box(3, .7, .6), M4(x - 1, .35, front + face * .55)); goods(['#d9913f', '#e7b46a', '#a86b3c'], x - 1, .8, front + face * .55, 2.6);
    sign(name, tint, x, 3.7, front + face * .1, 4.2);
    ob.box(x - 2.8, z - 2, x + 2.8, z + 2);
    ob.box(x - 2.5, front + face * .55 - .3, x + .5, front + face * .55 + .3);
  }
  // trees of three kinds (round, fruit, tall) round the houses and along the edges
  const tree = (x, z, s, kind) => {
    const th = kind === 2 ? 2.6 : 1.7;
    S.add(col('#6b4a2f'), cyl(.18 * s, .28 * s, th * s, 6), M4(x, th * s / 2, z));
    if (kind === 2) for (let k = 0; k < 3; k++) ball(leaf[0], x, (th + .3 + k * .9) * s, z, (1.1 - k * .25) * s);
    else { ball(leaf[kind], x, (th + .9) * s, z, 1.5 * s); ball(leaf[kind], x + .8 * s, (th + .4) * s, z + .4 * s, .9 * s); ball(leaf[kind], x - .7 * s, (th + .5) * s, z - .5 * s, 1 * s); }
    if (kind === 1) for (let k = 0; k < 7; k++) { const a = k * .9; ball(red, x + Math.cos(a) * 1.35 * s, (th + .6 + (k % 3) * .4) * s, z + Math.sin(a) * 1.35 * s, .14); }
    ob.circle(x, z, .45 * s);
  };
  for (let x = V.x0 + 3; x <= V.x1 - 3; x += 6.5) {
    if (Math.abs(x - O.vx) > 6) tree(x + r() * 2, V.z0 + 2 + r() * 2.5, .8 + r() * .5, r() * 3 | 0);
    if (Math.abs(x - (O.vx - 14)) > 9) tree(x + r() * 2, V.z1 - 1 - r() * 2.5, .8 + r() * .5, r() * 3 | 0);
  }
  for (let z = V.z0 + 8; z <= V.z1 - 6; z += 6) { if (Math.abs(z - V.zc) < 8) continue; tree(V.x0 + 2 + r() * 3, z, .9 + r() * .4, r() * 3 | 0); tree(V.x1 - 2 - r() * 3, z, .9 + r() * .4, r() * 3 | 0); }
  for (const [x, z, k] of [[-40, -22, 1], [-24, -22, 0], [-40, 22, 2], [-26, 22, 1], [-2, 22, 0], [6, 23, 1], [28, 23, 2], [36, 22, 0], [44, -23, 1], [52, 12, 0], [-56, -12, 1], [52, -12, 2]]) tree(O.vx + x, V.zc + z, .9 + r() * .3, k);
  // house fronts: picket fences with flowers and a stepping-stone path
  for (const dx of [-48, -32, -16, 28, 44]) for (const face of [1, -1]) {
    const x = O.vx + dx, z = V.zc - face * 8;
    for (let k = -5; k <= 5; k++) if (Math.abs(k) > 1) { S.add(white, box(.12, .7, .12), M4(x + k * .65, .35, z)); if (k % 2) { ball(col(['#ec4899', '#f4c430', '#e8483b', '#8b5cf6'][(k + 5) % 4]), x + k * .65, .28, z - face * .5, .2); ball(leaf[1], x + k * .65 + .3, .15, z - face * .5, .18); } }
    for (const s of [-1, 1]) S.add(white, box(2.6, .08, .06), M4(x + s * 2.27, .52, z));
    for (let k = 0; k < 3; k++) S.add(stone, cyl(.42, .42, .06, 8), M4(x + (k % 2) * .12, .06, z - face * (.3 + k * .75)));
  }
  // lantern posts with strings of bunting over the lane
  for (const dx of [-44, -28, -12, 8, 26, 42]) {
    const x = O.vx + dx;
    for (const s of [-1, 1]) { S.add(wood, box(.14, 4.8, .14), M4(x, 2.4, V.zc + s * 4.6)); S.add(world.night.lamp, box(.34, .42, .34), M4(x, 4.95, V.zc + s * 4.6)); ob.circle(x, V.zc + s * 4.6, .2); }
    for (let k = 0; k <= 16; k++) S.add(col(['#e8483b', '#f4c430', '#2f6fd6', '#3fa34d'][k % 4]), box(.03, .2, .18), M4(x, 4.7 - Math.sin(k / 16 * Math.PI) * .4, V.zc - 4.3 + k * .54));
  }
  // duck pond, hay bales, a vegetable patch and a hand cart
  S.add(stone, cyl(5.2, 5.4, .14, 18), M4(O.vx - 45, .05, V.zc + 23)); S.add(col('#3f9fd0', { roughness: .2 }), cyl(4.6, 4.6, .1, 18), M4(O.vx - 45, .1, V.zc + 23)); ob.circle(O.vx - 45, V.zc + 23, 4.8);
  for (let k = 0; k < 4; k++) { const x = O.vx - 46.5 + k * 1.1, z = V.zc + 22 + (k % 2) * 1.6; ball(col('#fbfaf7'), x, .3, z, .28); ball(col('#fbfaf7'), x + .25, .55, z, .15); S.add(col('#f08a24'), box(.16, .06, .1), M4(x + .42, .53, z)); }
  for (const [x, z, y] of [[46, 22, 0], [47.6, 22.4, 0], [46.7, 22.2, 1], [-58, -22, 0]]) { const g = cyl(.75, .75, 1.4, 10); g.rotateZ(Math.PI / 2); S.add(straw, g, M4(O.vx + x, .75 + y * 1.3, V.zc + z)); if (!y) ob.circle(O.vx + x, V.zc + z, .8); }
  for (let i = 0; i < 4; i++) { S.add(dirt, box(9, .08, .8), M4(O.vx - 24, .05, V.zc - 24 + i * 1.5)); for (let k = 0; k < 11; k++) ball(leaf[(i + k) % 3], O.vx - 28 + k * .8, .28, V.zc - 24 + i * 1.5, .24); }
  { const x = O.vx + 3, z = V.zc + 8.2; S.add(wood, box(2.2, .5, 1.1), M4(x, .8, z)); goods(['#d9a441', '#3fa34d', '#d93a2b'], x, 1.2, z, 2); for (const s of [-1, 1]) { const g = cyl(.55, .55, .14, 12); g.rotateX(Math.PI / 2); S.add(col('#4a2f1d'), g, M4(x - .6, .55, z + s * .66)); } S.add(wood, box(1.4, .1, .1), M4(x + 1.7, .8, z)); ob.box(x - 1.1, z - .7, x + 1.1, z + .7); }

  /* Arshee and her little house */
  const ax = O.vx + 13, az = V.zc + 14;
  house(ax, az + 2, -1, '#ffd9e4', '#c2185b', 6, 5);
  for (let k = -3; k <= 3; k++) if (k) { S.add(white, box(.12, .8, .12), M4(ax + k * .9, .4, az - 3.4)); S.add(col('#e8548a'), new THREE.IcosahedronGeometry(.22, 0), M4(ax + k * .9, .25, az - 2.9)); }
  const arshee = makePerson({ shirt: '#e8548a', pants: '#7c2d8a', skirt: true, skin: '#e0ac85', hair: '#2a1b12', long: true });
  arshee.position.set(ax - 1.4, 0, az - 1.6); arshee.rotation.y = 0; root.add(arshee);
  const label = T.labelSprite('Arshee', '#e8548a'); label.position.set(ax - 1.4, 2.25, az - 1.6); label.scale.set(1.7, .43, 1); root.add(label);
  const cv = T.canvas(384, 96); T.bubble(cv, 'Hellooooo! 👋', '#c2185b');
  const hello = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.tex(cv), transparent: true })); hello.scale.set(3, .75, 1); hello.position.set(ax - 1.4, 2.95, az - 1.6); root.add(hello);
  let greeted = false;

  /* villagers stroll the lane and stop to chat */
  const shirts = ['#3fa34d', '#f08a24', '#2f6fd6', '#8b5cf6', '#f4c430', '#e8483b'];
  const villagers = Array.from({ length: 16 }, (_, i) => {
    const g = makePerson({ shirt: shirts[i % 6], pants: ['#5b3a29', '#1e3a5f', '#4b5563'][i % 3], skin: ['#e0ac85', '#c68863', '#a26a45'][i % 3], hair: i % 5 ? '#2a1b12' : '#c8c8c8', long: i % 3 === 0, skirt: i % 4 === 0 });
    root.add(g); return { g, x: V.x0 + 10 + r() * (V.x1 - V.x0 - 20), z: V.zc - 7 + r() * 14, tx: null, tz: 0, wait: r() * 6, phase: r() * 6, h: r() * 6 };
  });

  /* ---------- the north forest ---------- */
  {
    const F = O.forest, pts = [];
    for (let k = 0; k < 6000 && pts.length < 1300; k++) {
      const x = F.x0 + r() * (F.x1 - F.x0), z = F.z0 + r() * (F.z1 - F.z0);
      if (Math.abs(x - O.nx) < 7 || (x > O.base.x0 - 3 && x < O.base.x1 + 3 && z < O.base.z1 + 3)) continue;
      pts.push([x, z, .8 + r() * .9]); ob.circle(x, z, .45);
    }
    const trunk = new THREE.InstancedMesh(cyl(.16, .24, 1.6, 5).translate(0, .8, 0), col('#5a3d28'), pts.length);
    const low = new THREE.InstancedMesh(new THREE.ConeGeometry(1.7, 3, 7).translate(0, 2.7, 0), col('#2f6b3a', { flatShading: true }), pts.length);
    const top = new THREE.InstancedMesh(new THREE.ConeGeometry(1.15, 2.4, 7).translate(0, 4.3, 0), col('#3d8248', { flatShading: true }), pts.length);
    pts.forEach(([x, z, s], i) => { const m = M4(x, 0, z, r() * 6, 0, 0, s, s, s); trunk.setMatrixAt(i, m); low.setMatrixAt(i, m); top.setMatrixAt(i, m); });
    root.add(trunk, low, top);
    sign('PINE FOREST', '#14532d', O.nx + 6, 2.6, F.z1 + 4, 6);
    sign('⛰ EVEREST BASE CAMP ↑', '#1d4ed8', O.nx - 6.5, 2.6, F.z1 + 4, 6.4);
  }

  /* ---------- Everest and base camp ---------- */
  {
    const E = O.everest, seg = 40, rings = 26;
    const g = new THREE.ConeGeometry(E.r, E.h, seg, rings, true); g.translate(0, E.h / 2, 0);
    const p = g.attributes.position, cols = new Float32Array(p.count * 3), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = y / E.h;
      // ridges: the same angle and height always give the same bump, so the seam stays closed
      const bump = 1 + (.17 * Math.sin(a * 4 + 1) + .09 * Math.sin(a * 9 + k * 7)) * Math.sin(Math.PI * Math.min(1, k * 1.1));
      p.setXYZ(i, x * bump, y, z * bump);
      c.set(k + .1 * Math.sin(a * 7 + k * 11) > .3 ? '#eef3fb' : Math.sin(a * 13 + k * 23) > .55 ? '#dfe6f0' : '#7d818c'); cols.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 })); m.position.set(E.x, -1, E.z); root.add(m);
    for (let k = 1; k <= 7; k++) { const y = E.h * k / 8, z = E.z + E.r * (1 - k / 8) * 1.04; S.add(col('#e8483b'), box(.8, 5, .8), M4(E.x + Math.sin(k * 2) * 6, y + 2, z)); }
    const C = O.camp;
    S.add(col('#b9b2a5', { roughness: 1 }), box(O.base.x1 - O.base.x0, .04, O.base.z1 - O.base.z0), M4(C.x, .03, (O.base.z0 + O.base.z1) / 2));
    for (const [dx, dz, c] of [[-16, -8, '#f4a12c'], [-9, -10, '#f4c430'], [-17, 2, '#e8483b'], [11, -9, '#f4a12c'], [17, -5, '#2f6fd6'], [13, 4, '#f4c430']]) { S.add(col(c, { flatShading: true }), new THREE.ConeGeometry(2.4, 2.2, 4), M4(C.x + dx, 1.1, C.z + dz, Math.PI / 4)); ob.circle(C.x + dx, C.z + dz, 1.8); }
    for (let k = 0; k < 24; k++) S.add(col(['#2f6fd6', '#f2f2f2', '#e8483b', '#3fa34d', '#f4c430'][k % 5]), box(.6, .45, .04), M4(C.x - 12 + k, 4.3 - Math.sin(k / 23 * Math.PI) * 1.1, C.z - 6));
    for (const s of [-1, 1]) S.add(wood, box(.2, 4.6, .2), M4(C.x + s * 12.5, 2.3, C.z - 6));
    for (let k = 0; k < 30; k++) { const x = C.x + (r() < .5 ? -1 : 1) * (7 + r() * 18), z = C.z - 16 + r() * 6; S.add(snow, new THREE.DodecahedronGeometry(.5 + r(), 0), M4(x, .2, z, r() * 6)); }
    sign('EVEREST BASE CAMP · 5364 m', '#1d4ed8', C.x, 6, C.z - 12, 11);
    var sherpa = makePerson({ shirt: '#c0392b', pants: '#2b2f36', skin: '#a26a45', hair: '#111' }); sherpa.position.set(C.x + 4, 0, C.z - 3); root.add(sherpa);
  }
  S.build(root);

  let t = 0;
  function update(dt, f) {
    t += dt;
    const da = Math.hypot(f.x - ax, f.z - az);
    animatePerson(arshee, 0, 0, { armR: 2.6 + Math.sin(t * 7) * .35, armL: .1 });
    hello.visible = da < 40; hello.position.y = 2.95 + Math.sin(t * 3) * .08;
    if (da < 11 && !greeted) { greeted = true; say('👋 Arshee: “Hellooooo!”', '#c2185b'); } else if (da > 30) greeted = false;
    animatePerson(sherpa, 0, 0, { armL: .1, armR: .4 + Math.sin(t * 1.7) * .3 });
    if (Math.hypot(f.x - O.vx, f.z - V.zc) > 220) return;
    for (const v of villagers) {
      let moving = false;
      if (v.tx == null) { if ((v.wait -= dt) < 0) { v.tx = THREE.MathUtils.clamp(v.x + (r() - .5) * 30, V.x0 + 6, V.x1 - 6); v.tz = V.zc - 7 + r() * 14; } }
      else {
        const dx = v.tx - v.x, dz = v.tz - v.z, d = Math.hypot(dx, dz), st = 1.1 * dt;
        // the well, stalls and houses sit more than 7 m off the lane's middle, so this strip is clear
        if (d <= st) { v.tx = null; v.wait = 2 + r() * 7; }
        else { v.x += dx / d * st; v.z += dz / d * st; v.h = turnTo(v.h, Math.atan2(-dx, -dz), dt); v.phase += st * 4.2; moving = true; }
      }
      v.g.position.set(v.x, 0, v.z); v.g.rotation.y = v.h;
      animatePerson(v.g, v.phase, moving ? .48 : 0, moving ? {} : { armR: .4 + Math.sin(t * 3 + v.phase) * .3, armL: .1 });
    }
  }
  update(0, { x: 1e9, z: 1e9 });

  return {
    ...O, update, doors, stalls, stallNear: (x, z) => stalls.some(p => Math.hypot(p.x - x, p.z - z) < 1.9), arshee: { x: ax - 1.4, z: az - 1.6 },
    drawMap(g, X0, Z0, Sc) {
      const R = (q, c) => { g.fillStyle = c; g.fillRect((q.x0 - X0) * Sc, (q.z0 - Z0) * Sc, (q.x1 - q.x0) * Sc, (q.z1 - q.z0) * Sc); };
      R(O.forest, '#3d7a44'); R(V, '#a6d873'); R(O.base, '#cfc8bb'); O.roads.forEach(q => R(q, '#6b6e74'));
      g.fillStyle = '#eef3fb'; g.beginPath(); g.arc((O.everest.x - X0) * Sc, (O.everest.z - Z0) * Sc, O.everest.r * Sc, 0, 7); g.fill();
    },
    extent: { x0: Math.min(O.forest.x0, V.x0), x1: Math.max(O.forest.x1, V.x1), z0: O.everest.z - O.everest.r, z1: V.z1 }
  };
}
