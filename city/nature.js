/* The countryside: a mountain with a road up to a summit viewpoint, a level crossing over the railway,
   two lakes with ducks, pines on the slopes and a far-off mountain range. The layout comes from terrain.js. */
import * as THREE from 'three';
import { Batch, M4, box, cyl, col, std, rng, outskirts } from './world.js';
import { makePerson, animatePerson, sitLegs } from './people.js';
import * as T from './textures.js';

export function createNature(scene, world) {
  const N = world.nature, root = new THREE.Group(); scene.add(root);
  const S = new Batch(), r = rng(99);
  const { cx, cz, R, TOP, zRoad, railX, path, ys, summit, pull, lakes } = N;
  const b = world.bounds, cityC = { x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2 };

  /* ---------- mountain terrain ---------- */
  {
    const step = 3, n = Math.ceil((R * 2 + 8) / step), x0 = cx - R - 4, z0 = cz - R - 4;
    const g = new THREE.PlaneGeometry(n * step, n * step, n, n); g.rotateX(-Math.PI / 2); g.translate(x0 + n * step / 2, 0, z0 + n * step / 2);
    const pos = g.attributes.position, cols = new Float32Array(pos.count * 3), c = new THREE.Color();
    const grass = new THREE.Color('#86c64f'), forest = new THREE.Color('#5f9a3f'), rock = new THREE.Color('#8f877b'), rockL = new THREE.Color('#b3ab9f'), dirt = new THREE.Color('#9a8a6c');
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), y = N.groundY(x, z); pos.setY(i, y);
      const k = Math.max(0, y) / TOP, q = N.nearest(x, z), nz = (Math.sin(x * .37) + Math.sin(z * .29)) * .04;
      if (q && q.d < N.roadHalf + 2.6) c.copy(dirt);
      else if (k < .28) c.copy(grass).lerp(forest, Math.min(1, k / .28));
      else if (k < .62) c.copy(forest).lerp(rock, (k - .28) / .34);
      else c.copy(rock).lerp(rockL, Math.min(1, (k - .62) / .3));
      c.offsetHSL(0, 0, nz); cols.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 }));
    m.receiveShadow = true; root.add(m);
  }

  /* ---------- the road: asphalt ribbon, lines, guard rails ---------- */
  const W = N.roadHalf, side = k => { const a = path[Math.max(0, k - 1)], c = path[Math.min(path.length - 1, k + 1)], dx = c[0] - a[0], dz = c[1] - a[1], d = Math.hypot(dx, dz) || 1; return [-dz / d, dx / d]; };
  const inPlaza = (x, z) => Math.hypot(x - cx, z - cz) < summit.r + .5;
  function ribbon(off0, off1, yOff, keep = () => true) {
    const v = [];
    for (let k = 1; k < path.length; k++) {
      const [ax, az] = path[k - 1], [bx, bz] = path[k]; if (inPlaza(ax, az) && inPlaza(bx, bz)) continue; if (!keep(k)) continue;
      const [nax, naz] = side(k - 1), [nbx, nbz] = side(k), ya = ys[k - 1] + yOff, yb = ys[k] + yOff;
      const p = (x, z, n1, n2, o, y) => [x + n1 * o, y, z + n2 * o];
      const A0 = p(ax, az, nax, naz, off0, ya), A1 = p(ax, az, nax, naz, off1, ya), B0 = p(bx, bz, nbx, nbz, off0, yb), B1 = p(bx, bz, nbx, nbz, off1, yb);
      v.push(...A0, ...B0, ...A1, ...A1, ...B0, ...B1);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g;
  }
  const asphalt = new THREE.MeshStandardMaterial({ color: '#3d4046', roughness: .95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide });
  const paint = new THREE.MeshStandardMaterial({ color: '#f1f1ec', roughness: .8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide });
  const startK = path.findIndex(p => p[0] > b.x1 - .5);
  const keepOut = k => k > startK;
  const road = new THREE.Mesh(ribbon(-W, W, .05, keepOut), asphalt); road.receiveShadow = true; root.add(road);
  root.add(new THREE.Mesh(ribbon(-W + .35, -W + .5, .06, keepOut), paint), new THREE.Mesh(ribbon(W - .5, W - .35, .06, keepOut), paint));
  root.add(new THREE.Mesh(ribbon(-.1, .1, .06, k => keepOut(k) && Math.floor(N.cum[k] / 3) % 2 === 0), paint));
  // guard rails on the downhill side, once the road starts climbing
  const posts = [];
  const railV = [];
  for (let k = 1; k < path.length; k++) {
    const [x, z] = path[k]; if (ys[k] < 3 || inPlaza(x, z)) continue;
    const [nx, nz] = side(k), out = (x - cx) * nx + (z - cz) * nz > 0 ? 1 : -1;   // the side facing away from the peak
    const px = x + nx * out * (W + .55), pz = z + nz * out * (W + .55), ox = path[k - 1][0] + side(k - 1)[0] * out * (W + .55), oz = path[k - 1][1] + side(k - 1)[1] * out * (W + .55);
    if (k % 2 === 0) posts.push([px, ys[k], pz]);
    for (const [y0, y1] of [[.5, .78]]) railV.push(ox, ys[k - 1] + y0, oz, px, ys[k] + y0, pz, ox, ys[k - 1] + y1, oz, ox, ys[k - 1] + y1, oz, px, ys[k] + y0, pz, px, ys[k] + y1, pz);
  }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(railV, 3)); g.computeVertexNormals(); root.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#b9bec4', metalness: .5, roughness: .4, side: THREE.DoubleSide }))); }
  const reflect = std('reflector', { color: '#ffffff', emissive: '#ffb020', emissiveIntensity: .1 });
  const postI = new THREE.InstancedMesh(box(.14, .85, .14), col('#e6e6e2'), posts.length), refI = new THREE.InstancedMesh(box(.16, .1, .16), reflect, posts.length);
  posts.forEach(([x, y, z], i) => { postI.setMatrixAt(i, M4(x, y + .42, z)); refI.setMatrixAt(i, M4(x, y + .72, z)); });
  postI.castShadow = true; root.add(postI, refI);

  /* ---------- level crossing with barriers ---------- */
  S.add(col('#2b2b2b', { roughness: 1 }), box(6, .36, W * 2 + .6), M4(railX, .18, zRoad));
  for (const s of [-1, 1]) S.add(col('#f4c430'), box(.25, .02, W * 2), M4(railX + s * 6.5, .07, zRoad));
  const gates = [], flash = [];
  const lampOn = std('xing-on', { color: '#ff3b30', emissive: '#ff2010', emissiveIntensity: 0 });
  for (const s of [-1, 1]) {
    const gx = railX + s * 5, pz = zRoad - s * (W + .9);   // posts on the right-hand side of each approach
    S.add(col('#e9e9e4'), cyl(.12, .12, 3.2, 8), M4(gx, 1.6, pz));
    S.add(col('#1f2329'), box(.7, .45, .25), M4(gx, 2.5, pz));
    const cross = col('#ffffff'); for (const a of [.6, -.6]) S.add(cross, box(1.6, .22, .05), M4(gx, 3.15, pz, 0, 0, a));
    for (const o of [-.2, .2]) { const l = new THREE.Mesh(new THREE.SphereGeometry(.11, 10, 8), lampOn.clone()); l.position.set(gx + o, 2.5, pz + (s > 0 ? -.14 : .14)); root.add(l); flash.push(l); }
    const pivot = new THREE.Group(); pivot.position.set(gx, 1.05, pz); root.add(pivot);
    for (let k = 0; k < 6; k++) { const seg = new THREE.Mesh(box(.12, .14, W * 2 / 6), col(k % 2 ? '#ffffff' : '#e11d24')); seg.position.set(0, 0, s * (k + .5) * W * 2 / 6); seg.castShadow = true; pivot.add(seg); }
    gates.push({ pivot, s });
  }
  let gateT = 0, closed = false, bell = 0;

  /* ---------- the viewpoint ---------- */
  const toCity = Math.atan2(cityC.z - cz, cityC.x - cx);
  S.add(col('#cfc8bb', { roughness: 1 }), cyl(summit.r + 1.2, summit.r + 1.8, 1.2, 40), M4(cx, TOP - .51, cz));
  const stone = col('#9b958a', { flatShading: true }), wood = col('#8a5a3b');
  const gapA = Math.PI / 2, wallSegs = 36;
  for (let k = 0; k < wallSegs; k++) {
    const a = k / wallSegs * Math.PI * 2, da = Math.abs(((a - gapA + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI);
    if (da < .36) continue;
    const rr = summit.r + .6, x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr;
    S.add(stone, box(.7, .75, 2 * Math.PI * rr / wallSegs + .05), M4(x, TOP + .45, z, -a));
    S.add(col('#5b6168', { metalness: .4 }), cyl(.04, .04, .7, 6), M4(x, TOP + 1.15, z));
    S.add(col('#5b6168', { metalness: .4 }), box(.06, .06, 2 * Math.PI * rr / wallSegs + .05), M4(x, TOP + 1.48, z, -a));
  }
  // coin binoculars facing the city, benches, a sign and a flag
  const scopes = [];
  for (const o of [-.22, .22]) {
    const a = toCity + o, x = cx + Math.cos(a) * (summit.r - 1.4), z = cz + Math.sin(a) * (summit.r - 1.4), h = Math.atan2(-(Math.cos(a)), -(Math.sin(a)));
    S.add(col('#3f4650'), cyl(.09, .12, 1.1, 8), M4(x, TOP + .6, z));
    const head = new THREE.Group(); head.position.set(x, TOP + 1.25, z); head.rotation.y = h;
    head.add(new THREE.Mesh(box(.42, .3, .5), col('#1d5fd1')));
    for (const s of [-.1, .1]) { const e = new THREE.Mesh(cyl(.07, .07, .3, 10), col('#1f2329')); e.rotation.x = Math.PI / 2; e.position.set(s, .04, -.35); head.add(e); }
    root.add(head); scopes.push({ x, z, h: h + Math.PI });
  }
  for (const o of [-.75, .75]) {
    const a = toCity + o, x = cx + Math.cos(a) * (summit.r - 2.4), z = cz + Math.sin(a) * (summit.r - 2.4), ry = Math.atan2(Math.cos(a), Math.sin(a));
    S.add(wood, box(1.8, .1, .5), M4(x, TOP + .5, z, ry)); S.add(wood, box(1.8, .45, .08), M4(x - Math.cos(a) * .25, TOP + .8, z - Math.sin(a) * .25, ry));
    for (const s of [-.75, .75]) S.add(col('#3b3f46'), box(.08, .45, .45), M4(x + Math.cos(ry) * s, TOP + .25, z - Math.sin(ry) * s, ry));
    world.benches.push({ x, z, ry, y: TOP + .55, mountain: true });
  }
  {
    const sx = cx + 5, sz = cz + summit.r - 4;
    const sc = T.canvas(512, 256), g = sc.getContext('2d');
    g.fillStyle = '#14532d'; g.fillRect(0, 0, 512, 256); g.strokeStyle = '#fff'; g.lineWidth = 10; g.strokeRect(12, 12, 488, 232);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `800 64px ${T.FONT}`; g.fillText('🔭 VIEWPOINT', 256, 110);
    g.font = `600 40px ${T.FONT}`; g.fillText(`Summit · ${Math.round(TOP)} m`, 256, 185);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), new THREE.MeshStandardMaterial({ map: T.tex(sc), roughness: .7 }));
    m.position.set(sx, TOP + 2.2, sz + .06); root.add(m);
    for (const s of [-1.1, 1.1]) S.add(col('#5a4636'), box(.12, 2.9, .12), M4(sx + s, TOP + 1.45, sz));
    S.add(col('#d1d5db', { metalness: .5 }), cyl(.06, .08, 9, 8), M4(cx - 4, TOP + 4.5, cz - 4));
  }
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.3, 8, 1), new THREE.MeshStandardMaterial({ color: '#e8483b', side: THREE.DoubleSide, roughness: .8 }));
  flag.position.set(cx - 4 + 1.1, TOP + 8.3, cz - 4); root.add(flag);
  const flagBase = flag.geometry.attributes.position.array.slice();
  // parking spaces at the summit entrance
  for (let k = 0; k < 4; k++) {
    const x = cx - 7.5 + k * 3.2 + (k > 1 ? 3.2 : 0), z = cz + summit.r - 9;
    for (const s of [-1.5, 1.5]) S.add(col('#ffffff'), box(.12, .02, 5), M4(x + s, TOP + .1, z));
    world.spaces.push({ x, z, h: 0, view: true });
  }
  // a few rocks round the top
  for (let k = 0; k < 26; k++) {
    const a = r() * Math.PI * 2, d = summit.r + 4 + r() * 22, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
    if (N.onRoad(x, z, 3)) continue;
    const g = new THREE.DodecahedronGeometry(.8 + r() * 1.6, 0); S.add(stone, g, M4(x, N.groundY(x, z) + .3, z, r() * 6, r(), r(), 1, .6 + r() * .5, 1));
  }
  // tourists enjoying the view
  const tourists = [];
  { const a = toCity - .45, x = cx + Math.cos(a) * (summit.r - 1.6), z = cz + Math.sin(a) * (summit.r - 1.6);
    const p = makePerson({ shirt: '#f08a24', pants: '#2b2f36', skin: '#e0ac85', hair: '#6b4423' }); p.position.set(x, TOP + .09, z); p.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a)) + Math.PI; root.add(p); tourists.push({ g: p, kind: 'photo' }); }
  { const bn = world.benches[world.benches.length - 1], p = makePerson({ shirt: '#3fa34d', pants: '#1e3a5f', skin: '#7a4b2c', hair: '#111', long: true });
    p.position.set(bn.x, bn.y - .72, bn.z); p.rotation.y = bn.ry + Math.PI; root.add(p); animatePerson(p, 0, 0, { armL: .5, armR: .5 }); sitLegs(p); tourists.push({ g: p, kind: 'sit' }); }

  /* ---------- lakes: water, shore, reeds, ducks, a pier and a boat ---------- */
  const water = new THREE.MeshStandardMaterial({ color: '#1f7fd1', roughness: .35, metalness: 0, transparent: true, opacity: .93, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const sand = new THREE.MeshStandardMaterial({ color: '#d9c79a', roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const reeds = [], pads = [];
  for (const l of lakes) {
    const shape = pad => { const s = new THREE.Shape(); for (let k = 0; k <= 64; k++) { const a = k / 64 * Math.PI * 2, d = l.edge(a) + pad; s[k ? 'lineTo' : 'moveTo'](Math.cos(a) * d, -Math.sin(a) * d); } return s; };
    const mk = (pad, mat, y) => { const g = new THREE.ShapeGeometry(shape(pad), 1); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, mat); m.position.set(l.x, y, l.z); m.receiveShadow = true; root.add(m); return m; };
    mk(2.6, sand, .03); l.mesh = mk(0, water, .07);
    for (let k = 0; k < 70; k++) { const a = r() * Math.PI * 2, d = l.edge(a) + (r() - .3) * 1.6; reeds.push([l.x + Math.cos(a) * d, l.z + Math.sin(a) * d, .7 + r() * .9]); }
    for (let k = 0; k < 14; k++) { const a = r() * Math.PI * 2, d = l.edge(a) * (.55 + r() * .35); pads.push([l.x + Math.cos(a) * d, l.z + Math.sin(a) * d]); }
  }
  const reedI = new THREE.InstancedMesh(cyl(.03, .05, 1, 4).translate(0, .5, 0), col('#6b8e3a'), reeds.length);
  reeds.forEach(([x, z, h], i) => reedI.setMatrixAt(i, M4(x, 0, z, 0, (r() - .5) * .3, (r() - .5) * .3, 1, h * 1.4, 1)));
  const padI = new THREE.InstancedMesh(cyl(.45, .45, .03, 9), col('#4f9a3a'), pads.length);
  pads.forEach(([x, z], i) => padI.setMatrixAt(i, M4(x, .09, z, r() * 6)));
  root.add(reedI, padI);
  // ducks paddle in slow circles
  const ducks = [];
  lakes.forEach((l, li) => { for (let k = 0; k < 5; k++) ducks.push({ l, a: r() * 6, d: l.r * (.3 + r() * .45), w: (.05 + r() * .06) * (r() < .5 ? 1 : -1), lead: k === 0 }); });
  const duckBody = new THREE.InstancedMesh(box(.34, .22, .5), col('#8a6a45'), ducks.length), duckHead = new THREE.InstancedMesh(box(.18, .2, .2), col('#2f6b3a'), ducks.length), duckBeak = new THREE.InstancedMesh(box(.1, .05, .12), col('#f59e0b'), ducks.length);
  for (const m of [duckBody, duckHead, duckBeak]) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.castShadow = true; root.add(m); }
  // lake A: pull-off, benches, pier and rowboat
  S.add(asphalt, box(pull.x1 - pull.x0, .1, pull.z1 - pull.z0), M4((pull.x0 + pull.x1) / 2, .01, (pull.z0 + pull.z1) / 2));
  for (let k = 0; k < 4; k++) { const x = pull.x0 + 6 + k * 3.4; S.add(col('#ffffff'), box(.12, .02, 5), M4(x - 1.7, .08, pull.z0 + 5)); if (k < 3) world.spaces.push({ x: x, z: pull.z0 + 5, h: Math.PI, lake: true }); }
  const LA = lakes[0];
  for (const o of [-6, 6]) { const x = LA.x + o, z = pull.z1 + 2.2; S.add(wood, box(1.8, .1, .5), M4(x, .5, z)); S.add(wood, box(1.8, .45, .08), M4(x, .8, z - .25)); world.benches.push({ x, z, ry: 0, y: .55 }); }
  { const px = LA.x + 14, pz0 = pull.z1 + 1, len = 12; S.add(wood, box(2, .14, len), M4(px, .4, pz0 + len / 2)); for (let k = 0; k <= 4; k++) for (const s of [-.9, .9]) S.add(col('#5a4636'), cyl(.08, .08, 1.2, 6), M4(px + s, -.1, pz0 + k * len / 4)); N.pier = { x0: px - 1, x1: px + 1, z0: pz0, z1: pz0 + len }; }
  const boat = new THREE.Group(); { const hull = new THREE.Mesh(box(1.3, .45, 3.2), col('#b45309')); hull.position.y = .2; boat.add(hull); const seat = new THREE.Mesh(box(1.2, .08, .3), col('#e5e7eb')); seat.position.y = .44; boat.add(seat); boat.position.set(LA.x + 8, .07, LA.z - 8); root.add(boat); }
  { const sc = T.canvas(512, 160), g = sc.getContext('2d'); g.fillStyle = '#1d4ed8'; g.fillRect(0, 0, 512, 160); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `800 64px ${T.FONT}`; g.fillText('🦆 LAKESIDE', 256, 102);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, .8), new THREE.MeshStandardMaterial({ map: T.tex(sc) })); m.position.set(pull.x0 + 1.5, 2.1, pull.z0 - .3); m.rotation.y = Math.PI; root.add(m);
    for (const s of [-1, 1]) S.add(col('#5a4636'), box(.1, 2.4, .1), M4(pull.x0 + 1.5 + s * 1.1, 1.2, pull.z0 - .35)); }

  /* ---------- pines on the slopes ---------- */
  const pines = [];
  for (let k = 0; k < 2600 && pines.length < 520; k++) {
    const a = r() * Math.PI * 2, d = R * (.12 + r() * .86), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, y = N.groundY(x, z);
    if (y > TOP * .72 || N.keepOut(x, z) || (x < b.x1 + 16 && z > b.z0 - 16 && z < b.z1 + 16)) continue;
    pines.push([x, y, z, .8 + r() * .7]);
  }
  const pineTrunk = new THREE.InstancedMesh(cyl(.15, .22, 1.4, 5).translate(0, .7, 0), col('#6b4a2f'), pines.length);
  const pineLeaf = new THREE.InstancedMesh(mergeCones([new THREE.ConeGeometry(1.5, 2.6, 7).translate(0, 2.4, 0), new THREE.ConeGeometry(1.1, 2.2, 7).translate(0, 3.6, 0)]), std('pine', { color: '#ffffff', flatShading: true, roughness: .9 }), pines.length);
  const pc = new THREE.Color();
  pines.forEach(([x, y, z, s], i) => { const m = M4(x, y - .1, z, r() * 6, 0, 0, s, s * (1 + r() * .3), s); pineTrunk.setMatrixAt(i, m); pineLeaf.setMatrixAt(i, m); pineLeaf.setColorAt(i, pc.setHSL(.33 + r() * .04, .45, .26 + r() * .08)); });
  for (const m of [pineTrunk, pineLeaf]) { m.castShadow = true; m.receiveShadow = true; root.add(m); }

  /* ---------- a far mountain range on the horizon ---------- */
  const farRock = std('farRock', { color: '#7d8a9a', flatShading: true, roughness: 1 }), snow = std('snow', { color: '#f4f7fb', flatShading: true, roughness: .9 });
  const fr = rng(31);
  for (let k = 0; k < 14; k++) {
    const a = k / 14 * Math.PI * 2 + fr() * .2, d = 560 + fr() * 160, x = cityC.x + Math.cos(a) * d, z = cityC.z + Math.sin(a) * d;
    const E = outskirts(b).everest;
    if (Math.hypot(x - cx, z - cz) < R + 120 || Math.hypot(x - E.x, z - E.z) < E.r + 230) { fr(); fr(); continue; }
    const h = 90 + fr() * 120, rad = 110 + fr() * 90, g = new THREE.ConeGeometry(rad, h, 7 + (k % 3), 1); g.translate(0, h / 2 - 2, 0);
    S.add(farRock, g, M4(x, 0, z, fr() * 6));
    const sh = h * .3, sg = new THREE.ConeGeometry(rad * .3 + .5, sh, 7 + (k % 3), 1); sg.translate(0, h - 2 - sh / 2 + .4, 0); S.add(snow, sg, M4(x, 0, z, 0));
  }

  S.build(root);
  root.traverse(o => { if (o.isMesh && o.material !== water) o.receiveShadow = true; });

  /* ---------- per frame ---------- */
  let clock = 0;
  const trainLen = 4 * 13.9 + 8;
  let crossS = null;
  function update(dt, train, movers) {
    clock += dt;
    // barriers: close while the train is near the crossing, but never on top of someone
    if (crossS == null) crossS = train.sOf(railX, zRoad);
    const d = (((train.s - crossS) % train.length) + train.length) % train.length;
    const want = d > train.length - 80 || d < trainLen;
    const onX = movers.some(m => Math.abs(m.x - railX) < 7.2 && Math.abs(m.z - zRoad) < W + 2);
    if (want && !onX) closed = true; else if (!want) closed = false;
    gateT += ((closed ? 1 : 0) - gateT) * Math.min(1, dt * 2.2);
    gates.forEach(g => g.pivot.rotation.x = -g.s * (1 - gateT) * Math.PI / 2);
    const blink = closed || gateT > .05 ? Math.sin(clock * 7) > 0 : null;
    flash.forEach((l, i) => l.material.emissiveIntensity = blink === null ? 0 : (blink === (i % 2 === 0) ? 3 : .05));
    bell = closed ? bell + dt : 0;
    // ducks, boat, flag
    ducks.forEach((q, i) => {
      q.a += q.w * dt; const x = q.l.x + Math.cos(q.a) * q.d, z = q.l.z + Math.sin(q.a) * q.d * .8;
      const bob = Math.sin(clock * 2 + i) * .02, dir = Math.atan2(-(-Math.sin(q.a) * q.w), -(Math.cos(q.a) * q.w * .8));
      duckBody.setMatrixAt(i, M4(x, .14 + bob, z, dir)); const fx = -Math.sin(dir), fz = -Math.cos(dir);
      duckHead.setMatrixAt(i, M4(x + fx * .22, .36 + bob, z + fz * .22, dir)); duckBeak.setMatrixAt(i, M4(x + fx * .36, .34 + bob, z + fz * .36, dir));
    });
    duckBody.instanceMatrix.needsUpdate = duckHead.instanceMatrix.needsUpdate = duckBeak.instanceMatrix.needsUpdate = true;
    boat.position.y = .07 + Math.sin(clock * 1.3) * .04; boat.rotation.z = Math.sin(clock * .9) * .04; boat.rotation.y = .5 + Math.sin(clock * .2) * .15;
    const fp = flag.geometry.attributes.position;
    for (let i = 0; i < fp.count; i++) { const x0 = flagBase[i * 3]; fp.setZ(i, Math.sin(x0 * 2.6 - clock * 5) * .18 * (x0 + 1.1) / 2.2); }
    fp.needsUpdate = true;
    const ph = tourists[0]; if (ph) animatePerson(ph.g, 0, 0, { armL: 2.4 + Math.sin(clock * .5) * .05, armR: 2.4 });
    water.color.setHSL(.575, .75, .42 + Math.sin(clock * .6) * .015);
  }

  const blocked = (x, z) => gateT > .4 && Math.abs(x - railX) < 6.6 && Math.abs(z - zRoad) < W + 1;
  /* walkable / drivable surfaces and their height */
  function surfaceY(x, z) {
    if (N.onSummit(x, z, .9)) return TOP + .09;
    if (N.inPull(x, z)) return .06;
    if (N.pier && x > N.pier.x0 && x < N.pier.x1 && z > N.pier.z0 && z < N.pier.z1) return .47;
    const q = N.onRoad(x, z, .3); if (q) return q.y + .05;
    return null;
  }
  return {
    update, surfaceY, blocked,
    carArea: (x, z) => (!!N.onRoad(x, z) || N.inPull(x, z) || N.onSummit(x, z)) && !blocked(x, z),
    footArea: (x, z) => (!!N.onRoad(x, z, 1.2) || N.inPull(x, z, 1) || N.onSummit(x, z, .4) || (N.pier && x > N.pier.x0 && x < N.pier.x1 && z > N.pier.z0 - 1 && z < N.pier.z1) || (Math.abs(z - (pull.z1 + 2.2)) < 1.6 && x > pull.x0 && x < pull.x1)) && !blocked(x, z),
    get bellOn() { return bell > 0; }, get gateDown() { return gateT > .4; },
    scopes, viewpoint: { x: cx, z: cz, y: TOP, toCity, r: summit.r }, entrance: { x: cx, z: cz + summit.r - 9 },
    lakes, plan: N, nightMats: [reflect], railX, zRoad, cityC,
    nearWater: (x, z) => { let best = 1e9; for (const l of lakes) best = Math.min(best, Math.hypot(x - l.x, z - l.z) - l.r); return best; },
    /* the map: mountain shading, lakes and the road */
    drawMap(g, X0, Z0, S) {
      const P2 = (x, z) => [(x - X0) * S, (z - Z0) * S];
      const [mx, mz] = P2(cx, cz), gr = g.createRadialGradient(mx, mz, 0, mx, mz, R * S);
      gr.addColorStop(0, '#d6d0c4'); gr.addColorStop(.25, '#a39b8c'); gr.addColorStop(.55, '#6f9e45'); gr.addColorStop(1, 'rgba(134,198,79,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(mx, mz, R * S, 0, 7); g.fill();
      g.strokeStyle = 'rgba(80,60,40,.25)'; g.lineWidth = 1; for (let k = 1; k < 6; k++) { g.beginPath(); g.arc(mx, mz, R * S * k / 6, 0, 7); g.stroke(); }
      g.fillStyle = '#4a9be0';
      for (const l of lakes) { g.beginPath(); for (let k = 0; k <= 48; k++) { const a = k / 48 * Math.PI * 2, d = l.edge(a), [x, y] = P2(l.x + Math.cos(a) * d, l.z + Math.sin(a) * d); g[k ? 'lineTo' : 'moveTo'](x, y); } g.fill(); }
      g.strokeStyle = '#3d4046'; g.lineWidth = Math.max(2, W * 2 * S); g.lineJoin = 'round'; g.beginPath();
      path.forEach(([x, z], k) => { const [a, c] = P2(x, z); g[k ? 'lineTo' : 'moveTo'](a, c); }); g.stroke();
      g.fillStyle = '#3d4046'; { const [a, c] = P2(pull.x0, pull.z0); g.fillRect(a, c, (pull.x1 - pull.x0) * S, (pull.z1 - pull.z0) * S); }
      g.fillStyle = '#cfc8bb'; g.beginPath(); g.arc(mx, mz, summit.r * S, 0, 7); g.fill();
    },
    extent: () => ({ x0: Math.min(...lakes.map(l => l.x - l.r * 1.3)), x1: cx + R, z0: Math.min(cz - R, b.z0), z1: Math.max(b.z1, ...lakes.map(l => l.z + l.r * 1.3)) })
  };
}

function mergeCones(list) {
  const pos = [], norm = [];
  for (const g of list) { const n = g.index ? g.toNonIndexed() : g; pos.push(...n.attributes.position.array); norm.push(...n.attributes.normal.array); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3)); return g;
}
