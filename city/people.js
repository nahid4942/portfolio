/* Pedestrians: low-poly people drawn with a handful of instanced meshes.
   They walk and jog around the blocks, walk dogs, chat, check their phones and sit on benches,
   and jump out of the way when the car comes too close. */
import * as THREE from 'three';
import { rng } from './world.js';

const CURB = 0.18;
const SHIRTS = ['#e8483b', '#2f6fd6', '#f4c430', '#3fa34d', '#8b5cf6', '#f08a24', '#ffffff', '#1f2329', '#ec4899', '#0ea5a4', '#a3a3a3', '#7c2d12'];
const PANTS = ['#1e3a5f', '#2b2f36', '#4b5563', '#3b5b8c', '#c2a878', '#5b3a29', '#111827'];
const SKIN = ['#f1c7a6', '#e0ac85', '#c68863', '#a26a45', '#7a4b2c', '#5a3620'];
const HAIR = ['#2a1b12', '#111111', '#6b4423', '#d9b26a', '#9ca3af', '#8b3a1a'];
const DOGS = ['#c08a4f', '#f2e6d0', '#2a2a2a', '#8a6a4a', '#d6d3cd'];

export function createPeople(scene, world) {
  const r = rng(1234), pick = a => a[Math.floor(r() * a.length)];
  const people = [], dogs = [];
  const HS = 20.2, SIDE = HS * 2, PER = SIDE * 4;

  /* a point on a block's sidewalk loop, plus the walking direction there */
  const loop = (b, s) => {
    s = ((s % PER) + PER) % PER;
    const k = Math.floor(s / SIDE), t = s - k * SIDE;
    const pts = [[-HS, -HS, 1, 0], [HS, -HS, 0, 1], [HS, HS, -1, 0], [-HS, HS, 0, -1]][k];
    return { x: b.x + pts[0] + pts[2] * t, z: b.z + pts[1] + pts[3] * t, dx: pts[2], dz: pts[3] };
  };
  const person = o => {
    const p = {
      shirt: pick(SHIRTS), pants: pick(PANTS), skin: pick(SKIN), hair: pick(HAIR), long: r() < .4, h: 0, y: CURB,
      phase: r() * 6, ox: 0, oz: 0, jump: 0, scared: 0, t: r() * 10, ...o
    };
    people.push(p); return p;
  };

  const blocks = world.blocks;
  // walkers, joggers and dog walkers loop around the blocks
  const nWalk = Math.min(110, blocks.length * 3 + 6);
  for (let k = 0; k < nWalk; k++) {
    const x = r(), kind = x < .14 ? 'jog' : x < .26 ? 'dog' : 'walk';
    const p = person({ kind, b: blocks[k % blocks.length], s: r() * PER, dir: r() < .5 ? 1 : -1, speed: kind === 'jog' ? 3 + r() * .8 : 1.05 + r() * .45, pause: 0, nextPause: 6 + r() * 20 });
    if (kind === 'dog') { p.dog = { color: pick(DOGS), size: .7 + r() * .5 }; dogs.push(p); }
  }
  // chatting pairs and people on their phones
  for (const b of blocks) {
    if (r() < .55) {
      const at = loop(b, r() * PER), nx = -at.dz, nz = at.dx;   // stand across the sidewalk, facing each other
      const h1 = Math.atan2(-nx, -nz);
      person({ kind: 'chat', x: at.x + nx * .55, z: at.z + nz * .55, h: h1 + Math.PI });
      person({ kind: 'chat', x: at.x - nx * .55, z: at.z - nz * .55, h: h1 });
    }
    if (r() < .5) { const at = loop(b, r() * PER); person({ kind: 'phone', x: at.x, z: at.z, h: r() * 6 }); }
  }
  // benches and café chairs
  for (const bn of world.benches) {
    if (r() > (bn.chair ? .55 : .75)) continue;
    const n = bn.chair ? 1 : 1 + (r() < .45 ? 1 : 0);
    for (let k = 0; k < n; k++) {
      const off = n === 1 ? (r() - .5) * .8 : (k ? .55 : -.55);
      // bench faces along -z in its own frame (ry), seat is at bn.y
      const fx = -Math.sin(bn.ry), fz = -Math.cos(bn.ry);
      person({ kind: 'sit', x: bn.x + Math.cos(bn.ry) * off - fx * .05, z: bn.z - Math.sin(bn.ry) * off - fz * .05, h: bn.ry + (bn.chair ? 0 : Math.PI), seat: bn.y });
    }
  }

  /* instanced body parts */
  const N = people.length, mat = () => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .85 });
  const geo = {
    torso: new THREE.BoxGeometry(.46, .6, .27), hips: new THREE.BoxGeometry(.44, .2, .25),
    leg: new THREE.BoxGeometry(.17, .8, .19).translate(0, -.4, 0), arm: new THREE.BoxGeometry(.12, .62, .13).translate(0, -.31, 0),
    head: new THREE.BoxGeometry(.3, .32, .3), hair: new THREE.BoxGeometry(.33, .12, .33), hairBack: new THREE.BoxGeometry(.33, .36, .1),
    dogBody: new THREE.BoxGeometry(.28, .28, .62), dogHead: new THREE.BoxGeometry(.22, .22, .26), dogLeg: new THREE.BoxGeometry(.07, .26, .07).translate(0, -.13, 0)
  };
  const im = (g, n) => { const m = new THREE.InstancedMesh(g, mat(), Math.max(1, n)); m.castShadow = true; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; };
  const M = {
    torso: im(geo.torso, N), hips: im(geo.hips, N), legs: im(geo.leg, N * 2), arms: im(geo.arm, N * 2), head: im(geo.head, N), hair: im(geo.hair, N), hairBack: im(geo.hairBack, N),
    dogBody: im(geo.dogBody, dogs.length), dogHead: im(geo.dogHead, dogs.length), dogLegs: im(geo.dogLeg, dogs.length * 4)
  };
  const c = new THREE.Color();
  people.forEach((p, i) => {
    M.torso.setColorAt(i, c.set(p.shirt)); M.hips.setColorAt(i, c.set(p.pants)); M.head.setColorAt(i, c.set(p.skin));
    M.hair.setColorAt(i, c.set(p.hair)); M.hairBack.setColorAt(i, c.set(p.hair));
    for (const s of [0, 1]) { M.legs.setColorAt(i * 2 + s, c.set(p.pants)); M.arms.setColorAt(i * 2 + s, c.set(p.shirt)); }
  });
  dogs.forEach((p, i) => { M.dogBody.setColorAt(i, c.set(p.dog.color)); M.dogHead.setColorAt(i, c.set(p.dog.color)); for (let k = 0; k < 4; k++) M.dogLegs.setColorAt(i * 4 + k, c.set(p.dog.color)); });
  Object.values(M).forEach(m => m.instanceColor && (m.instanceColor.needsUpdate = true));

  const B = new THREE.Matrix4(), PM = new THREE.Matrix4(), OM = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  const put = (mesh, i, ox, oy, oz, rx = 0, ry = 0, s = 1) => { e.set(rx, ry, 0); q.setFromEuler(e); v.set(ox, oy, oz); sc.setScalar(s); PM.compose(v, q, sc); OM.multiplyMatrices(B, PM); mesh.setMatrixAt(i, OM); };

  function update(dt, car) {
    const fast = Math.abs(car.v) > 1;
    people.forEach((p, i) => {
      p.t += dt;
      let swing = 0, armL = 0, armR = 0, legL = 0, legR = 0, headRx = 0, bob = 0, sit = p.kind === 'sit';
      if (p.kind === 'walk' || p.kind === 'jog' || p.kind === 'dog') {
        if (p.pause > 0) p.pause -= dt;
        else if ((p.nextPause -= dt) < 0 && p.kind !== 'jog') { p.pause = 2 + r() * 4; p.nextPause = 10 + r() * 25; }
        const moving = p.pause <= 0 && p.scared <= 0;
        if (moving) { p.s += p.dir * p.speed * dt; p.phase += dt * p.speed * (p.kind === 'jog' ? 3.4 : 4.6); }
        const at = loop(p.b, p.s);
        p.x = at.x; p.z = at.z; p.h = Math.atan2(-at.dx * p.dir, -at.dz * p.dir);
        if (moving) {
          const amp = p.kind === 'jog' ? .85 : .5; swing = Math.sin(p.phase) * amp;
          legL = swing; legR = -swing; armL = -swing * .8; armR = swing * .8;
          if (p.kind === 'jog') { armL -= .7; armR -= .7; bob = Math.abs(Math.sin(p.phase)) * .08; } else bob = Math.abs(Math.sin(p.phase)) * .03;
        } else if (p.kind !== 'jog') { armR = 1.3; headRx = .35; }   // stopped to check the phone
        if (p.kind === 'dog') armL = .5;
      } else if (p.kind === 'chat') {
        const talk = Math.sin(p.t * .7 + p.phase) > .2;
        if (talk) { armR = .4 + Math.sin(p.t * 5 + p.phase) * .35; armL = .15; }
        headRx = Math.sin(p.t * 2.1 + p.phase) * .08;
      } else if (p.kind === 'phone') {
        armR = 1.35; armL = .2; headRx = .35 + Math.sin(p.t * .8) * .05;
      } else if (sit) {
        legL = legR = 1.5; armL = armR = .5; headRx = Math.sin(p.t * .5 + p.phase) * .1;
      }
      // dodge the car
      const dx = (p.x + p.ox) - car.x, dz = (p.z + p.oz) - car.z, d = Math.hypot(dx, dz);
      if (!sit && fast && d < 3.6) {
        const push = (3.6 - d) * 5 * dt / (d || 1); p.ox += dx * push; p.oz += dz * push;
        if (p.jump <= 0) p.jump = .45; p.scared = 1.2;
      }
      if (p.scared > 0) { p.scared -= dt; armL = armR = 2.6; legL = legR = 0; }
      const jy = p.jump > 0 ? Math.sin((.45 - p.jump) / .45 * Math.PI) * .45 : 0; if (p.jump > 0) p.jump -= dt;
      const back = Math.min(1, dt * .8); p.ox -= p.ox * back; p.oz -= p.oz * back;

      const by = (sit ? p.seat - .72 : CURB) + bob + jy;
      B.makeRotationY(p.h).setPosition(p.x + p.ox, by, p.z + p.oz);
      put(M.torso, i, 0, 1.17, 0); put(M.hips, i, 0, .82, 0);
      put(M.legs, i * 2, -.12, .86, 0, legL); put(M.legs, i * 2 + 1, .12, .86, 0, legR);
      put(M.arms, i * 2, -.3, 1.44, 0, armL); put(M.arms, i * 2 + 1, .3, 1.44, 0, armR);
      put(M.head, i, 0, 1.64, 0, headRx); put(M.hair, i, 0, 1.83, 0, headRx);
      put(M.hairBack, i, 0, 1.62, .15, headRx, 0, p.long ? 1 : 0);
    });
    dogs.forEach((p, i) => {
      const at = loop(p.b, p.s + p.dir * 1.5), s = p.dog.size, moving = p.pause <= 0;
      const run = moving ? Math.sin(p.phase * 1.6) * .6 : 0, hop = moving ? Math.abs(Math.sin(p.phase * 1.6)) * .05 : 0;
      B.makeRotationY(Math.atan2(-at.dx * p.dir, -at.dz * p.dir)).setPosition(at.x + p.ox * .5 - at.dz * .35 * p.dir, CURB + hop, at.z + p.oz * .5 + at.dx * .35 * p.dir);
      put(M.dogBody, i, 0, .42 * s, 0, 0, 0, s); put(M.dogHead, i, 0, .6 * s, -.38 * s, -.2, 0, s);
      [[-.1, -.22, run], [.1, -.22, -run], [-.1, .22, -run], [.1, .22, run]].forEach(([x, z, a], k) => put(M.dogLegs, i * 4 + k, x * s, .28 * s, z * s, a, 0, s));
    });
    Object.values(M).forEach(m => m.instanceMatrix.needsUpdate = true);
  }
  update(0, { x: 1e9, z: 1e9, v: 0 });
  return { update, count: N };
}
