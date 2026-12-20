/* Railway: a loop around the city with four stations. The train stops at each platform;
   on foot you can buy a ticket (E) to any other station and ride there. */
import * as THREE from 'three';
import { Batch, M4, box, cyl, col, std } from './world.js';
import * as T from './textures.js';

const OFF = 11, CR = 18, CAR_LEN = 13, GAP = .9, CARS = 4, CRUISE = 20, ACC = 1.7, DWELL = 12;

export function createTrain(scene, world) {
  const b = world.bounds, x0 = b.x0 - OFF, x1 = b.x1 + OFF, z0 = b.z0 - OFF, z1 = b.z1 + OFF, xc = (b.x0 + b.x1) / 2;
  /* path: rounded rectangle, clockwise seen from above (x right, z down) */
  const pts = [];
  const arc = (cx, cz, a0) => { for (let k = 0; k <= 12; k++) { const a = a0 + k / 12 * Math.PI / 2; pts.push([cx + Math.cos(a) * CR, cz + Math.sin(a) * CR]); } };
  arc(x1 - CR, z0 + CR, -Math.PI / 2); arc(x1 - CR, z1 - CR, 0); arc(x0 + CR, z1 - CR, Math.PI / 2); arc(x0 + CR, z0 + CR, Math.PI);
  pts.push(pts[0]);
  const cum = [0]; for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
  const LEN = cum[cum.length - 1];
  function at(s) {
    s = ((s % LEN) + LEN) % LEN;
    let lo = 0, hi = cum.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
    const a = pts[lo], c = pts[hi], t = (s - cum[lo]) / (cum[hi] - cum[lo] || 1), dx = c[0] - a[0], dz = c[1] - a[1], d = Math.hypot(dx, dz) || 1;
    return { x: a[0] + dx * t, z: a[1] + dz * t, tx: dx / d, tz: dz / d };
  }
  const sOf = (x, z) => { let best = 0, bd = 1e9; for (let s = 0; s < LEN; s += 1) { const p = at(s), d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = s; } } return best; };

  /* ---------- track, stations ---------- */
  const S = new Batch(), root = new THREE.Group(); scene.add(root);
  const ballast = col('#8d8a84', { roughness: 1 }), rail = col('#6b7078', { metalness: .6, roughness: .4 }), conc = col('#c9c9c4'), white = col('#f3f3f0'), dark = col('#3b3f46');
  for (let k = 1; k < pts.length; k++) {
    const [ax, az] = pts[k - 1], [cx, cz] = pts[k], len = Math.hypot(cx - ax, cz - az), ry = Math.atan2(cx - ax, cz - az), mx = (ax + cx) / 2, mz = (az + cz) / 2;
    S.add(ballast, box(4.2, .22, len + .3), M4(mx, .11, mz, ry));
    for (const s of [-.75, .75]) S.add(rail, box(.12, .16, len + .05), M4(mx + Math.cos(ry) * s, .32, mz - Math.sin(ry) * s, ry));
  }
  const nSl = Math.floor(LEN / .9), sleepers = new THREE.InstancedMesh(box(2.4, .1, .32), col('#5a4636'), nSl), mm = new THREE.Matrix4();
  for (let k = 0; k < nSl; k++) { const p = at(k * .9); sleepers.setMatrixAt(k, M4(p.x, .23, p.z, Math.atan2(p.tx, p.tz))); }
  sleepers.receiveShadow = true; root.add(sleepers);

  const stations = [];
  const station = (name, side, xc) => {   // side +1 = south (z1), -1 = north (z0); xc = platform centre
    const tz = side > 0 ? z1 : z0, edge = side > 0 ? b.z1 : b.z0;
    const pz0 = edge + side * 1.2, pz1 = tz - side * 2.05, pzm = (pz0 + pz1) / 2, depth = Math.abs(pz1 - pz0);
    S.add(conc, box(56, .9, depth), M4(xc, .45, pzm));
    S.add(col('#f2c12e'), box(56, .02, .35), M4(xc, .91, pz1 - side * .3));
    for (let k = -3; k <= 3; k++) S.add(conc, box(3, .3 * (k % 2 ? 1 : 1), 1.2), M4(xc + k * 8, .15, edge + side * .6));   // steps up from the road
    // canopy
    for (let k = -2; k <= 2; k++) S.add(dark, cyl(.14, .14, 4.2, 8), M4(xc + k * 11, 2.95, pzm));
    S.add(white, box(50, .3, depth + 1.4), M4(xc, 5.2, pzm));
    S.add(col('#e8483b'), box(50.2, .35, .2), M4(xc, 5.0, pzm + side * (depth / 2 + .7)));
    for (let k = -2; k <= 2; k += 2) S.add(col('#8a5a3c'), box(2.4, .45, .6), M4(xc + k * 9 + 4, 1.35, pzm - side * 1));
    // station house on the road side corner
    S.add(white, box(10, 4, 5), M4(xc - 33, 2, edge + side * 3.5)); S.add(col('#1d5fd1'), box(10.4, .5, 5.4), M4(xc - 33, 4.2, edge + side * 3.5));
    const st = T.signTex(name, '#1d5fd1', false), sm = std('st' + name, { map: st, emissive: '#ffffff', emissiveMap: st, emissiveIntensity: 0 });
    for (const off of [-14, 14]) {
      const sg = new THREE.Mesh(new THREE.PlaneGeometry(8, 8 * 112 / 512), sm); sg.position.set(xc + off, 4.3, pzm - side * (depth / 2 + .72)); sg.rotation.y = side > 0 ? Math.PI : 0; root.add(sg);
    }
    const hs = new THREE.Mesh(new THREE.PlaneGeometry(8, 8 * 112 / 512), sm); hs.position.set(xc - 33, 3.1, edge + side * 3.5 - side * 2.52); hs.rotation.y = side > 0 ? Math.PI : 0; root.add(hs);
    // car park beside the platform
    const cx0 = xc + 31, cx1 = xc + 59, cz0 = Math.min(edge, edge + side * 9), cz1 = Math.max(edge, edge + side * 9);
    S.add(col('#3d4046', { roughness: .95 }), box(cx1 - cx0, .06, cz1 - cz0), M4((cx0 + cx1) / 2, .03, (cz0 + cz1) / 2));
    const spaces = [];
    for (let x = cx0 + 1.5; x < cx1 - 1; x += 3.4) { S.add(white, box(.12, .02, 5), M4(x, .07, edge + side * 6)); if (x + 1.7 < cx1 - 1) spaces.push({ x: x + 1.7, z: edge + side * 6, h: side > 0 ? 0 : Math.PI }); }
    world.obstacles.box(xc - 38.2, Math.min(edge + side * 1, edge + side * 6), xc - 27.8, Math.max(edge + side * 1, edge + side * 6));
    const s = sOf(xc, tz);
    stations.push({ name, side, s, x: xc, z: pzm, plat: { x0: xc - 28, x1: xc + 28, z0: Math.min(pz0, pz1), z1: Math.max(pz0, pz1) }, park: { x0: cx0, x1: cx1, z0: cz0, z1: cz1 }, spaces, door: { x: xc, z: pz1 - side * .8 } });
    world.spaces.push(...spaces.map(p => ({ ...p, station: name })));
  };
  // two per side, on the straight runs between the corner curves
  const xa = x0 + CR + 40, xb = x1 - CR - 64;
  station('CENTRAL STATION', 1, xb); station('FARMLAND STATION', 1, xa); station('NORTH STATION', -1, xb); station('PARKSIDE STATION', -1, xa);
  stations.sort((p, q) => p.s - q.s);
  S.build(root);

  /* ---------- the train ---------- */
  const body = std('trainBody', { map: T.trainTex('#1d5fd1'), emissive: '#ffffff', emissiveMap: T.trainLit(), emissiveIntensity: 0, roughness: .5 });
  const roofM = col('#cfd4da'), under = col('#2a2d33'), nose = col('#1d5fd1');
  const cars = [];
  for (let k = 0; k < CARS; k++) {
    const g = new THREE.Group(), mk = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
    const sideMats = [body, body, roofM, under, under, under];   // +x, -x sides textured
    mk(new THREE.BoxGeometry(3, 3, CAR_LEN), sideMats, 0, 2.3, 0);
    mk(box(2.7, .35, CAR_LEN - .6), roofM, 0, 3.95, 0);
    mk(box(2.6, .6, CAR_LEN - 2), under, 0, .62, 0);
    for (const z of [-CAR_LEN / 2 + 2.2, CAR_LEN / 2 - 2.2]) for (const x of [-.8, .8]) { const w = cyl(.42, .42, .25, 12); w.rotateZ(Math.PI / 2); mk(w, under, x, .55, z); }
    if (k === 0) { mk(box(3, 2.2, 1.6), nose, 0, 1.9, -CAR_LEN / 2 - .6); mk(box(2.6, .9, .1), col('#1b2430'), 0, 2.6, -CAR_LEN / 2 - 1.42); mk(box(.5, .2, .1), std('hl'), -.9, 1.3, -CAR_LEN / 2 - 1.42); mk(box(.5, .2, .1), std('hl'), .9, 1.3, -CAR_LEN / 2 - 1.42); }
    scene.add(g); cars.push(g);
  }
  const TRAIN = CARS * (CAR_LEN + GAP);
  // the front of the train is at s; car k centre at s - k*(len+gap) - len/2 - (loco nose)
  const stopAt = st => st.s + TRAIN / 2;            // front position that centres the train on the platform
  let s = stopAt(stations[0]) - 140, v = CRUISE, dwell = 0, nextSt = 0, riding = false, rideTo = null;
  const placeCars = () => cars.forEach((g, k) => {
    const c = s - k * (CAR_LEN + GAP) - CAR_LEN / 2, a = at(c + CAR_LEN * .4), bb = at(c - CAR_LEN * .4);
    g.position.set((a.x + bb.x) / 2, 0, (a.z + bb.z) / 2); g.rotation.y = Math.atan2(-(a.x - bb.x), -(a.z - bb.z));
  });
  const ahead = st => { let d = stopAt(st) - s; d = ((d % LEN) + LEN) % LEN; return d; };
  function update(dt) {
    let ev = null;
    if (dwell > 0) {
      dwell -= dt; v = 0;
      if (dwell <= 0) nextSt = (nextSt + 1) % stations.length;
    } else {
      const d = ahead(stations[nextSt]), brake = v * v / (2 * ACC) + 1;
      if (d < brake) v = Math.max(1.2, Math.sqrt(Math.max(0, 2 * ACC * (d - .5))));
      else v = Math.min(CRUISE, v + ACC * dt);
      const step = Math.min(v * dt, d);
      s += step;
      if (d - step < .05) { dwell = DWELL; v = 0; ev = { type: 'arrive', station: stations[nextSt] }; if (riding && stations[nextSt] === rideTo) { riding = false; ev.alight = rideTo; } }
    }
    placeCars();
    return ev;
  }
  placeCars();
  const stopped = () => dwell > 1.5;
  const stationAt = (x, z) => stations.find(st => x > st.plat.x0 && x < st.plat.x1 && z > st.plat.z0 - .2 && z < st.plat.z1 + .2);
  return {
    update, stations, length: LEN, at, sOf, get s() { return s; }, get speed() { return v; }, get riding() { return riding; },
    current: () => (dwell > 0 ? stations[nextSt] : null),
    /* walking: platforms are 0.9 m high, the rest of the station area is ground */
    footY: (x, z) => stationAt(x, z) ? .9 : null,
    footArea: (x, z) => !!stationAt(x, z) || stations.some(st => x > st.park.x0 && x < st.park.x1 && z > st.park.z0 && z < st.park.z1),
    carArea: (x, z) => stations.some(st => x > st.park.x0 + 1.2 && x < st.park.x1 - 1.2 && (st.side > 0 ? z > b.z1 - 3 && z < st.park.z1 - 1 : z < b.z0 + 3 && z > st.park.z0 + 1)),
    canBoard: (x, z) => { const st = stationAt(x, z); return !!st && dwell > 1.5 && stations[nextSt] === st && Math.abs(z - st.door.z) < 3.2; },
    board: dest => { riding = true; rideTo = dest; dwell = Math.min(dwell, 3); },
    get rideTo() { return rideTo; },
    /* stops from the station the train is at (or heading to) until dest */
    stopsTo: dest => ((stations.indexOf(dest) - nextSt) % stations.length + stations.length) % stations.length,
    /* camera: window seat in the second coach, looking out towards the city */
    camPose(cam, dtk) {
      const g = cars[1], fwd = new THREE.Vector3(-Math.sin(g.rotation.y), 0, -Math.cos(g.rotation.y));
      const toC = new THREE.Vector3(xc - g.position.x, 0, (b.z0 + b.z1) / 2 - g.position.z).normalize();
      cam.position.set(g.position.x + toC.x * .6, 2.9, g.position.z + toC.z * .6);
      cam.lookAt(cam.position.x + fwd.x * 6 + toC.x * 8, 2.3, cam.position.z + fwd.z * 6 + toC.z * 8);
    },
    nightMats: [body], stopped, nextStation: () => stations[nextSt]
  };
}
