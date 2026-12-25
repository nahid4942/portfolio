/* Arshee's modern house on its own lot, Arshee waving out front, and the inside of the house
   (a room far below the city, like the receptions in lobby.js). */
import * as THREE from 'three';
import { Batch, M4, box, cyl, col, std, GRASS } from './world.js';
import { makePerson, animatePerson } from './people.js';
import { makeCat } from './animals.js';
import * as T from './textures.js';

const W = 14, D = 11, H = 4.2, DEPTH = -240;

export function createArshee(scene, world, { say, exit }) {
  const lot = world.arsheeLot, sg = lot.b > 0 ? 1 : -1;
  const at = (x, z) => ({ x: lot.ox + x * sg, z: lot.oz + z * sg });
  const S = new Batch(), root = new THREE.Group(); scene.add(root);
  const add = (mat, geo, x, y, z) => S.add(mat, geo, lot.M.clone().multiply(M4(x, y, z)));
  const solid = (x0, z0, x1, z1) => { const a = at(x0, z0), b = at(x1, z1); world.obstacles.box(Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z)); };
  const white = col('#f6f4f0'), charcoal = col('#2b2f36'), slats = col('#a8743f'), stone = col('#c9c9c4'), leaf = col('#3f9a45', { flatShading: true });
  const glass = std('ar-glass', { color: '#8fc3e8', roughness: .08, metalness: .35, emissive: '#ffcf7a', emissiveIntensity: .15 });

  /* ---------- outside: two white boxes, a wall of glass, wooden slats, a roof terrace ---------- */
  add(white, box(14, 3.4, 9), -1, GRASS + 1.7, -7);                      // ground floor
  add(white, box(9.5, 3.2, 8), 2.5, GRASS + 5.1, -6.5);                  // upper floor, stepped to one side
  add(charcoal, box(10.3, .3, 9), 2.5, GRASS + 6.85, -6.5);              // roof overhang
  add(charcoal, box(14.4, .25, 9.6), -1, GRASS + 3.5, -7);
  add(glass, box(6.2, 2.7, .1), -4, GRASS + 1.5, -2.46);                 // living room window
  for (const x of [-7.1, -5, -2.9, -.9]) add(charcoal, box(.1, 2.9, .14), x, GRASS + 1.5, -2.44);
  add(glass, box(7.6, 2.3, .1), 2.5, GRASS + 5.1, -2.46);
  for (let x = 3.6; x < 6; x += .3) add(slats, box(.14, 3.4, .14), x, GRASS + 1.7, -2.45);
  add(slats, box(1.5, 2.6, .14), 2, GRASS + 1.3, -2.44);                 // front door
  add(col('#d3d7dc', { metalness: .6 }), box(.08, .5, .08), 2.55, GRASS + 1.3, -2.34);
  add(charcoal, box(2.8, .16, 1.6), 2, GRASS + 2.95, -1.7);              // door canopy
  for (let x = -5.6; x <= -1.6; x += .5) add(charcoal, box(.06, .9, .06), x, GRASS + 3.95, -3);   // terrace rail
  add(charcoal, box(4.3, .08, .08), -3.6, GRASS + 4.4, -3);
  for (const [x, z] of [[-6.8, -4], [-6.8, -9.5]]) { add(stone, box(.8, .5, .8), x, GRASS + 3.9, z); add(leaf, new THREE.IcosahedronGeometry(.55, 0), x, GRASS + 4.6, z); }
  // garden: stepping stones, low wall with a gap, shrubs, a small pool
  for (let z = -1.4; z < 9; z += 1.3) add(stone, box(1.6, .06, .9), 2, GRASS + .03, z);
  for (const [x0, x1] of [[-10.6, .4], [3.6, 10.6]]) { add(white, box(x1 - x0, .7, .2), (x0 + x1) / 2, GRASS + .35, 7); solid(x0, 6.9, x1, 7.1); }
  for (const x of [-9.5, -8, 5, 6.6, 8.2, 9.6]) add(leaf, new THREE.IcosahedronGeometry(.6, 0), x, GRASS + .45, 6.2);
  add(stone, box(5.4, .3, 3.4), 8, GRASS + .1, -6); add(col('#4fb3e8', { roughness: .1 }), box(4.8, .06, 2.8), 8, GRASS + .27, -6);
  solid(5.3, -7.7, 10.7, -4.3);
  solid(-8, -11.5, 6, -2.4); solid(-2.2, -11.5, 7.3, -2.4);
  const nameT = T.signTex('ARSHEE’S HOUSE', '#c2185b', false), nameM = std('ar-name', { map: nameT, emissive: '#ffffff', emissiveMap: nameT, emissiveIntensity: .3 });
  S.build(root);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4 * 112 / 512), nameM);
  { const p = at(-3.6, 7.12); plate.position.set(p.x, GRASS + .45, p.z); plate.rotation.y = lot.ry; root.add(plate); }

  /* Arshee, out front, saying hello */
  const spot = at(-1.2, 5), arshee = makePerson({ shirt: '#e8548a', pants: '#7c2d8a', skirt: true, skin: '#e0ac85', hair: '#2a1b12', long: true });
  arshee.position.set(spot.x, GRASS, spot.z); arshee.rotation.y = lot.ry + Math.PI; root.add(arshee);
  const label = T.labelSprite('Arshee', '#e8548a'); label.position.set(spot.x, 2.45, spot.z); label.scale.set(1.7, .43, 1); root.add(label);
  const cv = T.canvas(384, 96); T.bubble(cv, 'Hellooooo! 👋', '#c2185b');
  const hello = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.tex(cv), transparent: true })); hello.scale.set(3, .75, 1); hello.position.set(spot.x, 3.15, spot.z); root.add(hello);
  { const a = at(-1.2, 5); world.obstacles.circle(a.x, a.z, .4); }

  /* ---------- inside ---------- */
  const O = new THREE.Vector3(0, DEPTH, 0), room = new THREE.Group(); room.position.copy(O); room.visible = false; scene.add(room);
  const put = (mat, geo, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; room.add(m); return m; };
  const wall = new THREE.MeshStandardMaterial({ color: '#f3efe8', roughness: .9, side: THREE.BackSide, emissive: '#57524c' });
  put(wall, box(W, H, D), 0, H / 2, 0);
  put(col('#b98d5f'), box(W - .02, .04, D - .02), 0, .02, 0);
  const pink = col('#e8548a'), sofaC = col('#d9d4cc'), wood = col('#8a5a36');
  // living room: rug, sofa facing the TV on the left wall, coffee table
  put(col('#c2185b'), box(3.6, .03, 3), -3.6, .06, -.6);
  put(sofaC, box(1.1, .5, 3.2), -2, .3, -.6); put(sofaC, box(.3, 1, 3.2), -1.45, .7, -.6);
  for (const z of [-1.5, .3]) put(pink, box(.2, .45, .5), -1.75, .8, z);
  put(wood, box(1, .1, 1.6), -3.7, .45, -.6); put(charcoal, box(.7, .4, 1.3), -3.7, .2, -.6);
  put(wood, box(.5, .6, 3), -W / 2 + .35, .3, -.6);
  const tvM = new THREE.MeshStandardMaterial({ color: '#0b1220', emissive: '#5ab0ff', emissiveIntensity: .8 });
  put(tvM, box(.1, 1.5, 2.6), -W / 2 + .12, 1.75, -.6);
  // kitchen along the back right, dining table
  put(white, box(4.6, .95, .8), 4.5, .48, -D / 2 + .45); put(charcoal, box(4.7, .08, .9), 4.5, .98, -D / 2 + .45);
  put(white, box(4.6, .8, .45), 4.5, 2.5, -D / 2 + .25); put(col('#d3d7dc', { metalness: .5 }), box(1, 2.2, .85), W / 2 - .55, 1.1, -D / 2 + 1.55);
  put(col('#c0392b'), cyl(.14, .12, .24, 10), 3.4, 1.14, -D / 2 + .5);
  put(wood, box(1.9, .09, 1.1), 3.8, .78, -2); put(charcoal, cyl(.08, .08, .76, 8), 3.8, .38, -2);
  for (const s of [-1, 1]) { put(pink, box(.5, .1, .5), 3.8 + s * 1.3, .48, -2); put(pink, box(.08, .6, .5), 3.8 + s * 1.55, .8, -2); }
  // bedroom corner: bed, side table with a lamp, wardrobe
  put(wood, box(2.6, .4, 3.2), 5.2, .22, 3.6); put(white, box(2.4, .25, 3), 5.2, .52, 3.6); put(pink, box(2.45, .1, 2), 5.2, .68, 3.1);
  put(white, box(1.8, .2, .6), 5.2, .72, 4.75); put(wood, box(.6, .6, .6), 3.4, .3, 4.9);
  put(std('ar-lamp', { color: '#ffe8b8', emissive: '#ffd089', emissiveIntensity: 1 }), cyl(.18, .26, .34, 10), 3.4, .95, 4.9);
  put(col('#d8b58a'), box(.7, 2.6, 2), W / 2 - .4, 1.3, .9);
  // window wall, bookshelf, plants, the door
  const sky = new THREE.MeshBasicMaterial({ color: '#bfe3f7', toneMapped: false });
  put(sky, box(4.4, 2.2, .06), -3.6, 2, -D / 2 + .05);
  for (const x of [-5.8, -3.6, -1.4]) put(charcoal, box(.08, 2.3, .08), x, 2, -D / 2 + .1);
  put(wood, box(1.8, 2.2, .45), .4, 1.1, -D / 2 + .3);
  for (let j = 0; j < 3; j++) for (let k = 0; k < 6; k++) put(col(['#d93a2b', '#2f6fd6', '#f4c430', '#3fa34d'][(j + k) % 4]), box(.16, .42, .1), -.3 + k * .27, .55 + j * .66, -D / 2 + .55);
  for (const [x, z] of [[-6.3, -4.8], [-6.3, 4.6], [1.6, -4.8]]) { put(col('#c2603a'), box(.6, .55, .6), x, .28, z); put(leaf, new THREE.IcosahedronGeometry(.55, 0), x, 1, z); }
  put(slats, box(1.3, 2.6, .1), 0, 1.3, D / 2 - .06);
  const cat = makeCat('#e08a3c'); cat.position.set(-3.4, .06, .9); cat.rotation.y = 2.2; room.add(cat);
  const light = new THREE.PointLight('#fff2d8', 34, 18, 1.6); light.position.set(0, H - .4, 0); room.add(light);

  let t = 0, greeted = false, tv = true;
  const spots = w => {
    const x = w.x - O.x, z = w.z - O.z;
    if (z > D / 2 - 1.6 && Math.abs(x) < 1.5) return { hint: '🚪 Press E to leave', act: exit };
    if (Math.hypot(x + 4.6, z + .6) < 1.8) return { hint: '📺 Press E to switch the TV', act: () => { tv = !tv; tvM.emissiveIntensity = tv ? .8 : 0; } };
    if (Math.hypot(x - 3.4, z + 4) < 1.5) return { hint: '🫖 Press E to make tea', act: () => say('🫖 A warm cup of tea. “Make yourself at home!”') };
    if (Math.hypot(x - 3.6, z - 3.4) < 1.6) return { hint: '🛏️ Arshee’s cosy corner', act: () => say('🛏️ So soft… but this is Arshee’s bed!') };
    if (Math.hypot(x + 3.4, z - .9) < 1.1) return { hint: '🐱 Press E to pet the cat', act: () => say('🐱 Purrr…') };
    return null;
  };
  const inside = {
    floorY: DEPTH, spawn: { x: 0, z: D / 2 - 1.3, y: DEPTH, h: 0 },
    setInside(on) { room.visible = on; },
    hint: w => (spots(w) || {}).hint || '🏡 Arshee’s house',
    interact(w) { const s = spots(w); if (s) s.act(); },
    clampWalker(w) {
      let x = Math.max(-W / 2 + .4, Math.min(W / 2 - .4, w.x - O.x)), z = Math.max(-D / 2 + .4, Math.min(D / 2 - .4, w.z - O.z));
      for (const [x0, x1, z0, z1] of [[-2.8, -1.2, -2.4, 1.2], [-4.4, -3, -1.6, .4], [2, W / 2, -D / 2, -D / 2 + 1.1], [2.8, 4.8, -2.7, -1.3], [3.7, W / 2, 1.8, D / 2], [-.6, 1.4, -D / 2, -D / 2 + .8]])
        if (x > x0 && x < x1 && z > z0 && z < z1) { const out = [[x - x0, x0, z], [x1 - x, x1, z], [z - z0, x, z0], [z1 - z, x, z1]].sort((a, b) => a[0] - b[0])[0]; x = out[1]; z = out[2]; }
      w.x = O.x + x; w.z = O.z + z;
    }
  };

  const door = at(2, -1.6), front = at(2, 9);
  const road = world.map.nearestRoad(front.x, front.z);
  function update(dt, f) {
    t += dt;
    const d = Math.hypot(f.x - spot.x, f.z - spot.z);
    hello.visible = d < 45; if (d > 90) { greeted = false; return; }
    animatePerson(arshee, 0, 0, { armR: 2.6 + Math.sin(t * 7) * .35, armL: .1 });
    hello.position.y = 3.15 + Math.sin(t * 3) * .08;
    if (d < 11 && !greeted && f.y > -1) { greeted = true; say('👋 Arshee: “Hellooooo!”'); }
  }
  return { update, inside, door, x: spot.x, z: spot.z, road: { x: road.x, z: road.z, h: road.h } };
}
