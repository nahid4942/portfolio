/* Farmland south of the railway: four farmsteads (house, barn, silo) along a dirt lane,
   crop fields in rows, fenced pastures with grazing cows and sheep, and a tractor at work. */
import * as THREE from 'three';
import { Batch, M4, box, cyl, col, rng, farmArea } from './world.js';

const CROPS = [
  { name: 'wheat', soil: '#c9a75a', plant: '#e6c65a', w: .5, h: .9, d: .5 },
  { name: 'corn', soil: '#7a5a3a', plant: '#5f9a3a', w: .35, h: 2.1, d: .35 },
  { name: 'cabbage', soil: '#6e4f33', plant: '#7cc35a', w: .7, h: .5, d: .7 },
  { name: 'sunflower', soil: '#6e4f33', plant: '#f2c12e', w: .45, h: 1.7, d: .45 },
  { name: 'lavender', soil: '#7a5a3a', plant: '#9b7bd6', w: .8, h: .6, d: .8 },
];

export function createFarms(scene, world) {
  const A = farmArea(world.bounds), S = new Batch(), root = new THREE.Group(); scene.add(root);
  const r = rng(31), N = 4, FW = (A.x1 - A.x0) / N, LZ = A.z0 + 5;
  const dirt = col('#a8875e', { roughness: 1 }), white = col('#f3efe6'), red = col('#b8322a'), roofD = col('#5b3a2a'), wood = col('#8a6a48');
  const grey = col('#c4c8cc', { metalness: .3 }), win = col('#3a5570'), hay = col('#e0c060');
  const prism = (w, h, d) => { const g = cyl(1, 1, d, 3); g.rotateX(Math.PI / 2); g.rotateZ(Math.PI); g.scale(w / 1.732, h / 1.5, 1); g.translate(0, h / 3, 0); return g; };   // gable, base at y 0

  S.add(dirt, box(A.x1 - A.x0, .06, 6), M4((A.x0 + A.x1) / 2, .03, LZ));
  // the farm road: from the city's southern edge over the railway to the lane
  const RX = (A.x0 + A.x1) / 2, RZ0 = world.bounds.z1 - 6;
  S.add(dirt, box(6, .05, LZ - RZ0), M4(RX, .025, (LZ + RZ0) / 2));
  const onFarmRoad = (x, z, p) => (Math.abs(x - RX) < 3 + p && z > RZ0 - p && z < LZ + 3) || (x > A.x0 - p && x < A.x1 + p && Math.abs(z - LZ) < 3 + p);
  const fields = [], pastures = [], plants = CROPS.map(() => []);
  const fence = (x0, z0, x1, z1) => {
    for (const [ax, az, bx, bz] of [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]]) {
      const len = Math.hypot(bx - ax, bz - az), ry = Math.atan2(bx - ax, bz - az), n = Math.ceil(len / 3);
      for (let k = 0; k <= n; k++) S.add(wood, box(.15, 1.1, .15), M4(ax + (bx - ax) * k / n, .55, az + (bz - az) * k / n));
      for (const y of [.45, .85]) S.add(wood, box(.06, .1, len), M4((ax + bx) / 2, y, (az + bz) / 2, ry));
      world.obstacles.box(Math.min(ax, bx) - .1, Math.min(az, bz) - .1, Math.max(ax, bx) + .1, Math.max(az, bz) + .1);
    }
  };
  for (let i = 0; i < N; i++) {
    const fx0 = A.x0 + i * FW + 3, fx1 = fx0 + FW - 6;
    /* farmstead just south of the lane */
    const hx = fx0 + 8, hz = LZ + 9;
    S.add(white, box(8, 4, 6), M4(hx, 2, hz)); S.add(roofD, prism(9, 2.6, 7), M4(hx, 4, hz));
    S.add(col('#6b4a32'), box(1.1, 2, .1), M4(hx, 1, hz - 3.02));
    for (const x of [-2.4, 2.4]) S.add(win, box(1.2, 1, .1), M4(hx + x, 2.4, hz - 3.02));
    S.add(col('#7a7a7a'), box(.8, 1.6, .8), M4(hx + 2.5, 5.2, hz + 1));
    const bx = hx + 15, bz = hz + 2;
    world.obstacles.box(hx - 4, hz - 3, hx + 4, hz + 3); world.obstacles.box(bx - 5, bz - 7, bx + 5, bz + 7);
    for (let k = 0; k < 2; k++) world.obstacles.circle(bx + 8 + k * 4.2, bz + 2 - k, 1.8);
    S.add(red, box(10, 6, 14), M4(bx, 3, bz)); S.add(roofD, prism(11, 3.6, 15), M4(bx, 6, bz));
    S.add(white, box(4.4, 4.4, .12), M4(bx, 2.2, bz - 7.04));
    for (const s of [-1, 1]) S.add(white, box(.25, 4.4, .14), M4(bx, 2.2, bz - 7.06, 0, 0, s * .78, 1, 1.35, 1));
    S.add(white, box(10.1, .3, .1), M4(bx, 6, bz - 7.04));
    for (let k = 0; k < 2; k++) { const sx = bx + 8 + k * 4.2, sz = bz + 2 - k; S.add(grey, cyl(1.8, 1.8, 11, 16), M4(sx, 5.5, sz)); S.add(grey, new THREE.SphereGeometry(1.8, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M4(sx, 11, sz)); }
    for (let k = 0; k < 4; k++) { const g = cyl(.8, .8, 1.3, 12); g.rotateZ(Math.PI / 2); S.add(hay, g, M4(bx - 7 + (k % 2) * 1.4, .8 + Math.floor(k / 2) * 1.5, bz - 4)); }
    S.add(dirt, box(5, .07, hz - LZ), M4(hx, .035, (LZ + hz) / 2));
    /* fields: a 2x2 grid behind the farmstead, one of them a pasture */
    const zTop = hz + 12, cw = (fx1 - fx0 - 3) / 2, chh = (A.z1 - zTop - 3) / 2, pk = Math.floor(r() * 4);
    for (let q = 0; q < 4; q++) {
      const x0 = fx0 + (q % 2) * (cw + 3), z0 = zTop + Math.floor(q / 2) * (chh + 3), x1 = x0 + cw, z1 = z0 + chh;
      if (q === pk) { fence(x0, z0, x1, z1); pastures.push({ x0: x0 + 2, x1: x1 - 2, z0: z0 + 2, z1: z1 - 2 }); continue; }
      const c = (i * 3 + q) % CROPS.length, cr = CROPS[c];
      S.add(col(cr.soil, { roughness: 1 }), box(cw, .08, chh), M4((x0 + x1) / 2, .04, (z0 + z1) / 2));
      fields.push({ x0, z0, x1, z1, c });
      for (let z = z0 + 1; z < z1 - .5; z += 1.6) for (let x = x0 + .8; x < x1 - .4; x += 1.1) plants[c].push([x, z, .75 + r() * .5]);
    }
  }
  S.build(root);
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  /* crops: one instanced mesh per kind */
  const mm = new THREE.Matrix4();
  CROPS.forEach((cr, c) => {
    const pts = plants[c]; if (!pts.length) return;
    const g = c === 2 ? new THREE.IcosahedronGeometry(.4, 0) : box(cr.w, cr.h, cr.d); g.translate(0, c === 2 ? .3 : cr.h / 2, 0);
    const im = new THREE.InstancedMesh(g, col(cr.plant, { flatShading: true }), pts.length);
    pts.forEach(([x, z, s], k) => im.setMatrixAt(k, mm.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s * 7, 0)), new THREE.Vector3(1, s, 1))));
    im.castShadow = true; root.add(im);
  });

  /* animals: blocky cows and sheep that wander in the pastures */
  const animals = [];
  const cow = () => {
    const g = new THREE.Group(), b = col('#f4f1ea'), k = col('#2a2622'), p = col('#e7a3a0');
    const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
    add(box(1, .9, 2), b, 0, 1.15, 0); add(box(1.02, .5, .7), k, 0, 1.3, .2); add(box(.6, .6, .7), b, 0, 1.5, -1.25); add(box(.5, .3, .2), p, 0, 1.3, -1.6);
    for (const [x, z] of [[-.35, -.7], [.35, -.7], [-.35, .7], [.35, .7]]) add(box(.22, .7, .22), k, x, .35, z);
    return g;
  };
  const sheep = () => {
    const g = new THREE.Group(), w = col('#f2f0ea', { flatShading: true }), k = col('#2a2622');
    const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
    add(new THREE.IcosahedronGeometry(.6, 0), w, 0, .8, 0); add(box(.35, .4, .45), k, 0, .95, -.65);
    for (const [x, z] of [[-.22, -.3], [.22, -.3], [-.22, .3], [.22, .3]]) add(box(.12, .5, .12), k, x, .25, z);
    return g;
  };
  pastures.forEach((p, i) => {
    for (let k = 0; k < 5; k++) {
      const m = (i + k) % 2 ? cow() : sheep(), a = { m, p, x: p.x0 + r() * (p.x1 - p.x0), z: p.z0 + r() * (p.z1 - p.z0), h: r() * 6, t: r() * 4, go: false };
      m.position.set(a.x, 0, a.z); root.add(m); animals.push(a);
    }
  });

  /* a tractor ploughing up and down the first field */
  const tractor = new THREE.Group();
  {
    const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; tractor.add(o); return o; };
    const g = col('#2f8f3a'), k = col('#222'), yel = col('#f2c12e');
    add(box(1.4, 1, 2.6), g, 0, 1.1, -.3); add(box(1.3, 1.3, 1.2), g, 0, 2.2, .5); add(box(1.2, .9, 1.1), win, 0, 2.3, .5); add(box(1.5, .12, 1.4), g, 0, 2.9, .5);
    add(cyl(.08, .08, 1, 6), k, .45, 2.1, -1.2);
    for (const s of [-1, 1]) { const bw = cyl(.85, .85, .5, 14); bw.rotateZ(Math.PI / 2); add(bw, k, s * .9, .85, .6); const fw = cyl(.5, .5, .35, 12); fw.rotateZ(Math.PI / 2); add(fw, k, s * .8, .5, -1.2); }
    for (const s of [-1, 1]) { const hb = cyl(.3, .3, .52, 10); hb.rotateZ(Math.PI / 2); add(hb, yel, s * .91, .85, .6); }
  }
  root.add(tractor);
  const F = fields[0], tr = { row: 0, dir: 1, x: F.x0 + 1, rows: Math.floor((F.x1 - F.x0 - 2) / 3) };

  function update(dt) {
    for (const a of animals) {
      a.t -= dt;
      if (a.t <= 0) { a.go = !a.go; a.t = a.go ? 1.5 + Math.random() * 2 : 3 + Math.random() * 5; if (a.go) a.h += (Math.random() - .5) * 2.4; }
      if (a.go) {
        let nx = a.x - Math.sin(a.h) * .6 * dt, nz = a.z - Math.cos(a.h) * .6 * dt;
        if (nx < a.p.x0 || nx > a.p.x1 || nz < a.p.z0 || nz > a.p.z1) { a.h += Math.PI; nx = a.x; nz = a.z; }
        a.x = nx; a.z = nz;
      }
      a.m.position.set(a.x, 0, a.z); a.m.rotation.y = a.h;
    }
    const z = tractor.position.z + tr.dir * 2.2 * dt;
    if (z > F.z1 - 1 || z < F.z0 + 1) { tr.dir *= -1; tr.row = (tr.row + 1) % tr.rows; }
    tractor.position.set(F.x0 + 1.5 + tr.row * 3, 0, THREE.MathUtils.clamp(z, F.z0 + 1, F.z1 - 1)); tractor.rotation.y = tr.dir > 0 ? Math.PI : 0;
  }
  tractor.position.set(F.x0 + 1.5, 0, F.z0 + 1);

  return {
    update, area: A,
    drive: (x, z) => onFarmRoad(x, z, 0),
    walk: (x, z) => onFarmRoad(x, z, 1) || (x > A.x0 && x < A.x1 && z > A.z0 && z < A.z1),
    road: { x: RX - 14, z: LZ, h: -Math.PI / 2 },
    drawMap(g, X0, Z0, Sc) {
      const R = (x0, z0, x1, z1, c) => { g.fillStyle = c; g.fillRect((x0 - X0) * Sc, (z0 - Z0) * Sc, (x1 - x0) * Sc, (z1 - z0) * Sc); };
      R(A.x0, LZ - 3, A.x1, LZ + 3, '#a8875e'); R(RX - 3, RZ0, RX + 3, LZ, '#a8875e');
      for (const f of fields) R(f.x0, f.z0, f.x1, f.z1, CROPS[f.c].plant);
      for (const p of pastures) R(p.x0 - 2, p.z0 - 2, p.x1 + 2, p.z1 + 2, '#9fd36a');
      for (let i = 0; i < N; i++) R(A.x0 + i * FW + 20, LZ + 3, A.x0 + i * FW + 31, LZ + 18, '#b8322a');
    }
  };
}
