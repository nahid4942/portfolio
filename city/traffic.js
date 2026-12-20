/* Traffic lights, traffic and the police.
   Every junction gets four signal heads. Lights cycle east-west / north-south, traffic stops on red,
   and a police car can be sent after the player, routing along the road grid. */
import * as THREE from 'three';
import { Batch, M4, box, cyl, col, makeCar, randomCarColor, randomCarType, rng, P, LANE, BUS_COLORS } from './world.js';

const CYCLE = 22, GREEN = 9, AMBER = 2;   // per axis: 9 s green, 2 s amber, then the other axis (all-red ~ 0 s)
const STOP = 11;                         // stop line distance from the junction centre (before the crosswalk)

export function createTraffic(scene, world) {
  const { GW, GH, bounds: b } = world, H = world.ROAD / 2;
  const S = new Batch(), root = new THREE.Group(); scene.add(root);
  const pole = col('#3b3f46'), housing = col('#202328');

  /* ---------- junctions + signal heads ---------- */
  const junctions = [];
  const roadsAt = (i, j) => (i > 0) + (i < GW) + (j > 0) + (j < GH);
  for (let i = 0; i <= GW; i++) for (let j = 0; j <= GH; j++) {
    if (roadsAt(i, j) < 3) { junctions.push(null); continue; }   // plain corners: no lights needed
    junctions.push({ i, j, x: i * P - P / 2, z: j * P - P / 2, off: ((i * 7 + j * 3) % 4) * (CYCLE / 4) });
  }
  const J = (i, j) => (i < 0 || j < 0 || i > GW || j > GH) ? null : junctions[i * (GH + 1) + j];
  // phase for traffic moving along an axis: 'g' | 'y' | 'r'
  const phase = (jn, axis, t) => {
    if (!jn) return 'g';
    const u = ((t + jn.off) % CYCLE + CYCLE) % CYCLE, a = axis === 'x' ? u : (u + CYCLE / 2) % CYCLE;
    return a < GREEN ? 'g' : a < GREEN + AMBER ? 'y' : 'r';
  };
  // heads: one per approach, on a pole at the near-right corner with an arm over the lane
  const heads = [];
  for (const jn of junctions) {
    if (!jn) continue;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      // skip approaches from outside the city (no road there)
      const fi = jn.i - dx, fj = jn.j - dz; if (fi < 0 || fj < 0 || fi > GW || fj > GH) continue;
      const rx = -dz, rz = dx;                                   // right-hand side of travel
      const px = jn.x - dx * (H + .9) + rx * (H + .9), pz = jn.z - dz * (H + .9) + rz * (H + .9);
      const ry = Math.atan2(dx, dz);                             // head faces the approaching traffic
      S.add(pole, cyl(.12, .15, 5.4, 6), M4(px, 2.7, pz));
      const ax = px - rx * 2.3, az = pz - rz * 2.3;
      S.add(pole, box(.12, .12, 4.6), M4((px + ax) / 2 + 0, 5.2, (pz + az) / 2, Math.atan2(rx, rz)));
      S.add(housing, box(.5, 1.35, .42), M4(ax - rx * 1.6, 4.55, az - rz * 1.6, ry));
      S.add(housing, box(.36, .95, .3), M4(px - dx * .25, 2.8, pz - dz * .25, ry));   // low head for pedestrians' eye level
      world.obstacles.circle(px, pz, .3);
      heads.push({ jn, axis: dx ? 'x' : 'z', x: ax - rx * 1.6 - dx * .24, z: az - rz * 1.6 - dz * .24, lx: px - dx * .41, lz: pz - dz * .41 });
    }
  }
  S.build(root);
  // lamps: instanced spheres, one set per colour, two heads per approach
  const lampGeo = new THREE.SphereGeometry(.15, 10, 8);
  const LC = { r: ['#ff3b3b', '#3a0d0d'], y: ['#ffc21a', '#3a2c08'], g: ['#38e070', '#0b2e17'] };
  const lamps = {};
  const m = new THREE.Matrix4(), cc = new THREE.Color();
  for (const k of ['r', 'y', 'g']) {
    const im = new THREE.InstancedMesh(lampGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), Math.max(1, heads.length * 2));
    heads.forEach((h, n) => {
      const dy = k === 'r' ? .42 : k === 'y' ? 0 : -.42;
      im.setMatrixAt(n * 2, m.makeTranslation(h.x, 4.55 + dy, h.z)); im.setMatrixAt(n * 2 + 1, m.makeTranslation(h.lx, 2.8 + dy * .7, h.lz).scale(new THREE.Vector3(.75, .75, .75)));
    });
    im.frustumCulled = false; root.add(im); lamps[k] = im;
  }
  let lastState = '';
  function paintLights(t) {
    const st = heads.map(h => phase(h.jn, h.axis, t)).join('');
    if (st === lastState) return; lastState = st;
    heads.forEach((h, n) => { const p = st[n]; for (const k of ['r', 'y', 'g']) { cc.set(LC[k][p === k ? 0 : 1]); lamps[k].setColorAt(n * 2, cc); lamps[k].setColorAt(n * 2 + 1, cc); } });
    for (const k of ['r', 'y', 'g']) lamps[k].instanceColor.needsUpdate = true;
  }

  /* ---------- traffic ---------- */
  const r = rng(42), lanes = [], cars = [];
  for (let j = 0; j <= GH; j++) { const z = j * P - P / 2; lanes.push({ ax: 'x', c: z + LANE, dir: 1, j }, { ax: 'x', c: z - LANE, dir: -1, j }); }
  for (let i = 0; i <= GW; i++) { const x = i * P - P / 2; lanes.push({ ax: 'z', c: x - LANE, dir: 1, i }, { ax: 'z', c: x + LANE, dir: -1, i }); }
  const n = Math.min(Math.max(Math.round(lanes.length * 0.9), 8), 30);
  for (let k = 0; k < n; k++) {
    const L = lanes[k % lanes.length], amb = k === 3;
    const big = r(), type = amb ? 'van' : big < .1 ? 'bus' : big < .18 ? 'truck' : randomCarType(r);
    const mesh = makeCar(amb ? '#f4f4f4' : type === 'bus' ? BUS_COLORS[Math.floor(r() * BUS_COLORS.length)] : randomCarColor(r), { type, ambulance: amb });
    const min = L.ax === 'x' ? b.x0 : b.z0, max = L.ax === 'x' ? b.x1 : b.z1;
    const t = { m: mesh, L, pos: min + r() * (max - min), v: 0, cruise: (type === 'bus' || type === 'truck' ? 6 : 8) + r() * 6, min, max, half: mesh.userData.len / 2 };
    mesh.rotation.y = L.ax === 'x' ? (L.dir > 0 ? -Math.PI / 2 : Math.PI / 2) : (L.dir > 0 ? Math.PI : 0);
    scene.add(mesh); cars.push(t);
  }
  const carXZ = t => t.L.ax === 'x' ? [t.pos, t.L.c] : [t.L.c, t.pos];
  cars.forEach(t => { [t.x, t.z] = carXZ(t); });

  /* ---------- police ---------- */
  const cop = { m: makeCar('#f2f2f2', { type: 'sedan', police: true }), x: 0, z: 0, h: 0, v: 0, on: false, leaving: 0 };
  cop.m.visible = false; scene.add(cop.m);
  const pr = cop.m.getObjectByName('pr'), pb = cop.m.getObjectByName('pb');
  const road = v => Math.round((v + P / 2) / P);                     // nearest grid index
  const lineOf = i => i * P - P / 2;
  // Next waypoint for the police: follow roads to the target, straight at it once close.
  function waypoint(tx, tz) {
    const dTarget = Math.hypot(tx - cop.x, tz - cop.z);
    if (dTarget < 26) return [tx, tz];
    const ci = road(cop.x), cj = road(cop.z), onX = Math.abs(cop.z - lineOf(cj)) < 3, onZ = Math.abs(cop.x - lineOf(ci)) < 3;
    const ti = Math.min(GW, Math.max(0, road(tx))), tj = Math.min(GH, Math.max(0, road(tz)));
    const atJ = onX && onZ;
    if (atJ) {   // at a junction: pick the axis that brings us closer
      if (ci !== ti && (cj === tj || Math.abs(tx - cop.x) > Math.abs(tz - cop.z))) return [lineOf(ci + Math.sign(ti - ci)), lineOf(cj)];
      if (cj !== tj) return [lineOf(ci), lineOf(cj + Math.sign(tj - cj))];
      return [tx, tz];
    }
    if (onX) { const goal = cj === tj && Math.abs(tz - lineOf(tj)) < 10 ? tx : lineOf(ti === ci && Math.abs(tx - cop.x) < 2 ? ci : ti); return [Math.abs(goal - cop.x) < 1 ? tx : goal, lineOf(cj)]; }
    if (onZ) { const goal = ci === ti && Math.abs(tx - lineOf(ti)) < 10 ? tz : lineOf(tj); return [lineOf(ci), Math.abs(goal - cop.z) < 1 ? tz : goal]; }
    // off road (parking lot, lot): head to the nearest road line
    return Math.abs(cop.z - lineOf(cj)) < Math.abs(cop.x - lineOf(ci)) ? [cop.x, lineOf(cj)] : [lineOf(ci), cop.z];
  }
  function startChase(px, pz) {
    if (cop.on) return;
    // spawn on a junction 70–140 m from the player
    const cands = [];
    for (let i = 0; i <= GW; i++) for (let j = 0; j <= GH; j++) { const x = lineOf(i), z = lineOf(j), d = Math.hypot(x - px, z - pz); if (d > 60 && d < 150) cands.push([x, z, d]); }
    if (!cands.length) for (let i = 0; i <= GW; i++) for (let j = 0; j <= GH; j++) cands.push([lineOf(i), lineOf(j), 0]);
    const [x, z] = cands[Math.floor(Math.random() * cands.length)];
    Object.assign(cop, { x, z, v: 0, h: Math.atan2(-(px - x), -(pz - z)), on: true, leaving: 0 }); cop.m.visible = true;
  }
  function endChase() { if (cop.on) { cop.on = false; cop.leaving = 6; } }

  /* ---------- update ---------- */
  let clock = 0;
  const lightFor = (t, ax, dir, pos, c) => {   // distance to the next stop line on red/amber, or Infinity
    for (let k = 0; k <= (ax === 'x' ? GW : GH); k++) {
      const a = lineOf(k), line = a - dir * STOP, d = (line - pos) * dir;
      if (d < -.5 || d > 30) continue;
      const jn = ax === 'x' ? J(k, road(c)) : J(road(c), k), p = phase(jn, ax, t);
      if (p === 'r' || (p === 'y' && d > 5)) return Math.max(0, d);
    }
    return Infinity;
  };
  function update(dt, player, others) {
    clock += dt; paintLights(clock);
    for (const t of cars) {
      const [x, z] = carXZ(t), fx = t.L.ax === 'x' ? t.L.dir : 0, fz = t.L.ax === 'z' ? t.L.dir : 0;
      let target = t.cruise;
      const ahead = (ox, oz, reach = 6.8 + t.half) => { const dx = ox - x, dz = oz - z, along = dx * fx + dz * fz, lat = Math.abs(dx * fz - dz * fx); return along > 0 && along < reach && lat < 2.4; };
      if (others.some(o => ahead(o.x, o.z))) target = 0;
      else for (const o of cars) if (o !== t && o.L === t.L) { const [ox, oz] = carXZ(o); if (ahead(ox, oz, 4.6 + t.half + o.half)) { target = 0; break; } }
      if (cop.m.visible && ahead(cop.x, cop.z, 12)) target = 0;
      const stop = lightFor(clock, t.L.ax, t.L.dir, t.pos, t.L.c);
      if (stop < 30) target = Math.min(target, Math.max(0, stop - 1) * .9);
      t.v += (target - t.v) * Math.min(1, dt * (target < t.v ? 4 : 1.2));
      t.pos += t.v * t.L.dir * dt;
      if (t.pos > t.max) t.pos = t.min; if (t.pos < t.min) t.pos = t.max;
      const [nx, nz] = carXZ(t); t.m.position.set(nx, 0, nz); t.x = nx; t.z = nz;
    }
    // police
    if (cop.on || cop.leaving > 0) {
      let tx = player.x, tz = player.z;
      if (!cop.on) { cop.leaving -= dt; tx = cop.x - Math.sin(cop.h) * 50; tz = cop.z - Math.cos(cop.h) * 50; if (cop.leaving <= 0) cop.m.visible = false; }
      const [wx, wz] = cop.on ? waypoint(tx, tz) : [tx, tz];
      const want = Math.atan2(-(wx - cop.x), -(wz - cop.z));
      let dh = ((want - cop.h + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
      cop.h += Math.max(-dt * 2.6, Math.min(dt * 2.6, dh));
      const dist = Math.hypot(player.x - cop.x, player.z - cop.z);
      const vmax = cop.on ? (dist < 12 ? Math.max(6, Math.abs(player.v) + 3) : 27) : 18;
      const tv = Math.abs(dh) > .8 ? Math.min(vmax, 7) : vmax;
      cop.v += (tv - cop.v) * Math.min(1, dt * 1.6);
      cop.x += -Math.sin(cop.h) * cop.v * dt; cop.z += -Math.cos(cop.h) * cop.v * dt;
      cop.x = Math.min(b.x1 - 2, Math.max(b.x0 + 2, cop.x)); cop.z = Math.min(b.z1 - 2, Math.max(b.z0 + 2, cop.z));
      if (cop.on) {   // don't drive through buildings: push out of obstacles like the player's car
        for (const o of world.obstacles.near(cop.x, cop.z)) {
          if (o.door && o.door.t > .55) continue;
          if (o.t === 'b') { const cx = Math.min(o.x1, Math.max(o.x0, cop.x)), cz = Math.min(o.z1, Math.max(o.z0, cop.z)), dx = cop.x - cx, dz = cop.z - cz, d = Math.hypot(dx, dz); if (d > 0 && d < 1.2) { cop.x += dx / d * (1.2 - d); cop.z += dz / d * (1.2 - d); } }
          else { const dx = cop.x - o.x, dz = cop.z - o.z, d = Math.hypot(dx, dz) || 1e-3; if (d < 1.2 + o.r) { cop.x += dx / d * (1.2 + o.r - d); cop.z += dz / d * (1.2 + o.r - d); } }
        }
      }
      cop.m.position.set(cop.x, 0, cop.z); cop.m.rotation.y = cop.h;
      const f = Math.sin(clock * 14) > 0; pr.material.emissiveIntensity = f ? 2.2 : .1; pb.material.emissiveIntensity = f ? .1 : 2.2;
    }
  }
  return { update, cars, startChase, endChase, police: cop, phaseAt: (i, j, axis) => phase(J(i, j), axis, clock), junction: J, STOP };
}
