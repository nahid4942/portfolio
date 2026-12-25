/* Traffic lights, traffic and the police, on Uttara's real streets.
   Cars drive the highway and the avenues, stop at lights where avenues cross, and are kept near the player.
   A police car can be sent after the player; it finds its way along the roads. */
import * as THREE from 'three';
import { Batch, M4, box, cyl, col, makeCar, randomCarColor, randomCarType, rng, BUS_COLORS } from './world.js';
import { findPath } from './route.js';

const CYCLE = 18;                       // east-west and north-south get 9 s each
const STOP = 12;                        // stop line distance from the middle of a junction

export function createTraffic(scene, world) {
  const b = world.bounds, map = world.map, r = rng(42);
  const roads = map.roads.filter(q => q.c < 2).map(q => {
    const cum = [0];
    for (let k = 1; k < q.pts.length; k++) cum.push(cum[k - 1] + Math.hypot(q.pts[k][0] - q.pts[k - 1][0], q.pts[k][1] - q.pts[k - 1][1]));
    return { ...q, cum, len: cum[cum.length - 1] };
  }).filter(q => q.len > 8);

  /* road ends that touch share a node; a node where three or more meet gets lights */
  const nodes = new Map(), key = p => Math.round(p[0] / 8) + ',' + Math.round(p[1] / 8);
  for (const q of roads) for (const end of [0, 1]) {
    const p = q.pts[end ? q.pts.length - 1 : 0], k = key(p);
    if (!nodes.has(k)) nodes.set(k, { x: p[0], z: p[1], ends: [], off: nodes.size % 4 * CYCLE / 4 });
    nodes.get(k).ends.push({ road: q, end });
    q['n' + end] = nodes.get(k);
  }
  const lit = [...nodes.values()].filter(n => n.ends.length >= 3);
  const green = (n, ax, t) => (((t + n.off) % CYCLE < CYCLE / 2) === (ax === 'x'));
  const S = new Batch(), root = new THREE.Group(); scene.add(root);
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(.22, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), Math.max(1, lit.length * 2));
  lit.forEach((n, i) => [['x', 1], ['z', -1]].forEach(([, s], k) => {
    const x = n.x + 8 * s, z = n.z + 8 * s;
    S.add(col('#3b3f46'), cyl(.12, .15, 5, 6), M4(x, 2.5, z)); S.add(col('#202328'), box(.55, .55, .55), M4(x, 5.1, z));
    lamps.setMatrixAt(i * 2 + k, M4(x, 5.55, z));
    world.obstacles.circle(x, z, .3);
  }));
  S.build(root); lamps.computeBoundingSphere(); root.add(lamps);
  const cc = new THREE.Color();
  let lastLights = '';
  function paintLights(t) {
    const st = lit.map(n => green(n, 'x', t) ? 'x' : 'z').join('');
    if (st === lastLights) return; lastLights = st;
    lit.forEach((n, i) => ['x', 'z'].forEach((ax, k) => lamps.setColorAt(i * 2 + k, cc.set(st[i] === ax ? '#38e070' : '#ff3b3b'))));
    if (lamps.instanceColor) lamps.instanceColor.needsUpdate = true;
  }

  /* ---------- traffic ---------- */
  const at = (q, s) => {   // point and heading s metres along a road
    let k = 1; while (k < q.cum.length - 1 && q.cum[k] < s) k++;
    const a = q.pts[k - 1], c = q.pts[k], len = q.cum[k] - q.cum[k - 1] || 1, t = (s - q.cum[k - 1]) / len;
    return { x: a[0] + (c[0] - a[0]) * t, z: a[1] + (c[1] - a[1]) * t, dx: (c[0] - a[0]) / len, dz: (c[1] - a[1]) / len };
  };
  const place = t => {   // keep to the right of the middle
    const p = at(t.road, t.s), dx = p.dx * t.dir, dz = p.dz * t.dir, off = t.road.hw * .45;
    Object.assign(t, { x: p.x - dz * off, z: p.z + dx * off, dx, dz });
    t.m.position.set(t.x, 0, t.z); t.m.rotation.y = Math.atan2(-dx, -dz);
  };
  /* put a car on a road between `min` and `max` metres from the player */
  const respawn = (t, px, pz, min, max) => {
    for (let k = 0; k < 40; k++) {
      const q = roads[Math.floor(r() * roads.length)], s = r() * q.len, p = at(q, s), d = Math.hypot(p.x - px, p.z - pz);
      if (k === 39 || (d > min && d < max)) { Object.assign(t, { road: q, s, dir: r() < .5 ? 1 : -1, v: t.cruise }); break; }
    }
    place(t);
  };
  const cars = [];
  for (let k = 0; k < 28; k++) {
    const amb = k === 3, big = r(), type = amb ? 'van' : big < .1 ? 'bus' : big < .18 ? 'truck' : randomCarType(r);
    const mesh = makeCar(amb ? '#f4f4f4' : type === 'bus' ? BUS_COLORS[Math.floor(r() * BUS_COLORS.length)] : randomCarColor(r), { type, ambulance: amb });
    const t = { m: mesh, v: 0, cruise: (type === 'bus' || type === 'truck' ? 6 : 8) + r() * 6, half: mesh.userData.len / 2 };
    scene.add(mesh); cars.push(t); respawn(t, 0, 0, 0, 500);
  }

  /* ---------- police ---------- */
  const cop = { m: makeCar('#f2f2f2', { type: 'sedan', police: true }), x: 0, z: 0, h: 0, v: 0, on: false, leaving: 0 };
  cop.m.visible = false; scene.add(cop.m);
  const pr = cop.m.getObjectByName('pr'), pb = cop.m.getObjectByName('pb');
  let path = null, repath = 0;
  // Next waypoint for the police: follow roads to the target, straight at it once close.
  function waypoint(tx, tz, dt) {
    if (Math.hypot(tx - cop.x, tz - cop.z) < 26) return [tx, tz];
    if ((repath -= dt) <= 0 || !path) {
      repath = 1.5;
      const box_ = { x0: Math.min(cop.x, tx) - 120, x1: Math.max(cop.x, tx) + 120, z0: Math.min(cop.z, tz) - 120, z1: Math.max(cop.z, tz) + 120 };
      path = findPath((x, z) => map.roadAt(x, z) >= 0 ? 1 : map.waterAt(x, z) ? 0 : 6, box_, [cop.x, cop.z], [tx, tz], 4);
    }
    while (path && path.length > 1 && Math.hypot(path[0][0] - cop.x, path[0][1] - cop.z) < 7) path.shift();
    return path ? path[0] : [tx, tz];
  }
  function startChase(px, pz) {
    if (cop.on) return;
    let at_ = map.nearestRoad(px + 90, pz);
    for (let k = 0; k < 30; k++) {
      const a = Math.random() * 6.28, q = map.nearestRoad(px + Math.cos(a) * 100, pz + Math.sin(a) * 100), d = q ? Math.hypot(q.x - px, q.z - pz) : 0;
      if (d > 60 && d < 150) { at_ = q; break; }
    }
    Object.assign(cop, { x: at_.x, z: at_.z, v: 0, h: Math.atan2(-(px - at_.x), -(pz - at_.z)), on: true, leaving: 0 }); cop.m.visible = true; path = null;
  }
  function endChase() { if (cop.on) { cop.on = false; cop.leaving = 6; } }

  /* ---------- update ---------- */
  let clock = 0;
  function update(dt, player, others) {
    clock += dt; paintLights(clock);
    for (const t of cars) {
      if (Math.hypot(t.x - player.x, t.z - player.z) > 620) respawn(t, player.x, player.z, 250, 520);
      let target = t.cruise;
      const ahead = (ox, oz, reach = 6.8 + t.half) => { const dx = ox - t.x, dz = oz - t.z, along = dx * t.dx + dz * t.dz, lat = Math.abs(dx * t.dz - dz * t.dx); return along > 0 && along < reach && lat < 2.4; };
      if (others.some(o => ahead(o.x, o.z))) target = 0;
      else for (const o of cars) if (o !== t && o.dx * t.dx + o.dz * t.dz > 0 && ahead(o.x, o.z, 4.6 + t.half + o.half)) { target = 0; break; }
      if (cop.m.visible && ahead(cop.x, cop.z, 12)) target = 0;
      const n = t.dir > 0 ? t.road.n1 : t.road.n0, left = t.dir > 0 ? t.road.len - t.s : t.s;
      if (n.ends.length >= 3 && left > STOP - 2 && left < STOP + 25 && !green(n, Math.abs(t.dx) > Math.abs(t.dz) ? 'x' : 'z', clock)) target = Math.min(target, Math.max(0, left - STOP) * .9);
      t.v += (target - t.v) * Math.min(1, dt * (target < t.v ? 4 : 1.2));
      t.s += t.v * t.dir * dt;
      if (t.s > t.road.len || t.s < 0) {   // end of this stretch: carry on along a road that starts here, else turn round
        const from = t.road, next = n.ends.filter(e => e.road !== from && (e.road.n0 !== e.road.n1));
        const e = next.length ? next[Math.floor(r() * next.length)] : { road: from, end: t.s < 0 ? 0 : 1 };
        t.road = e.road; t.dir = e.end ? -1 : 1; t.s = e.end ? e.road.len : 0;
      }
      place(t);
    }
    // police
    if (cop.on || cop.leaving > 0) {
      let tx = player.x, tz = player.z;
      if (!cop.on) { cop.leaving -= dt; tx = cop.x - Math.sin(cop.h) * 50; tz = cop.z - Math.cos(cop.h) * 50; if (cop.leaving <= 0) cop.m.visible = false; }
      const [wx, wz] = cop.on ? waypoint(tx, tz, dt) : [tx, tz];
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
  return { update, cars, startChase, endChase, police: cop };
}
