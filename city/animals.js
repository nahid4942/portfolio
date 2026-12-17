/* Street cats and dogs. They wander the sidewalks, sit and groom, nap on benches, run from fast cars
   and like being petted (E on foot). Drawn with a few instanced meshes; makeCat() builds a single cat. */
import * as THREE from 'three';
import { rng } from './world.js';
import * as T from './textures.js';

const CAT_COLORS = ['#e08a3c', '#2a2a2a', '#efeae2', '#8a8f96', '#9a6b43', '#d9a066', '#5b5f66'];
const DOG_COLORS = ['#c08a4f', '#f2e6d0', '#2a2a2a', '#8a6a4a', '#d6b98c', '#6b4a2f', '#e8e2d6'];
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

/* one cat as a normal mesh group (used for the ginger cat in the secret room) */
export function makeCat(color = '#e08a3c', stripe = '#b8621f') {
  const g = new THREE.Group(), m = c => new THREE.MeshStandardMaterial({ color: c, roughness: .9 });
  const fur = m(color), dark = m(stripe), pink = m('#f4a7b9'), eye = new THREE.MeshStandardMaterial({ color: '#7fd14b', emissive: '#3a7a10', emissiveIntensity: .4 });
  const part = (geo, mat, x, y, z, name, parent = g) => { const p = new THREE.Mesh(geo, mat); p.position.set(x, y, z); p.castShadow = true; if (name) p.name = name; parent.add(p); return p; };
  const body = part(box(.3, .26, .52), fur, 0, .2, 0, 'body');
  for (let k = 0; k < 3; k++) part(box(.31, .04, .06), dark, 0, .07, -.12 + k * .13, null, body);
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, .4, -.26); g.add(head);
  part(box(.26, .22, .22), fur, 0, 0, 0, null, head);
  part(box(.27, .04, .1), dark, 0, .09, .02, null, head);
  for (const s of [-1, 1]) {
    part(new THREE.ConeGeometry(.055, .12, 4).rotateY(Math.PI / 4), fur, s * .085, .15, .02, null, head);
    part(box(.04, .05, .02), eye, s * .06, .03, -.115, s < 0 ? 'eyeL' : 'eyeR', head);
  }
  part(box(.05, .035, .03), pink, 0, -.03, -.12, null, head);
  const tail = new THREE.Group(); tail.name = 'tail'; tail.position.set(0, .26, .24); g.add(tail);
  part(box(.06, .06, .42).translate(0, 0, .21), fur, 0, 0, 0, null, tail);
  part(box(.065, .065, .08), dark, 0, 0, .3, null, tail);
  for (const [x, z] of [[-.09, -.16], [.09, -.16], [-.1, .16], [.1, .16]]) part(box(.07, .1, .1), fur, x, .05, z);
  return g;
}

export function createAnimals(scene, world, hooks = {}) {
  const r = rng(77), pick = a => a[Math.floor(r() * a.length)];
  const HS = 20.2, SIDE = HS * 2, PER = SIDE * 4, CURB = .18;
  const loop = (b, s) => {
    s = ((s % PER) + PER) % PER;
    const k = Math.floor(s / SIDE), t = s - k * SIDE;
    const pts = [[-HS, -HS, 1, 0], [HS, -HS, 0, 1], [HS, HS, -1, 0], [-HS, HS, 0, -1]][k];
    return { x: b.x + pts[0] + pts[2] * t, z: b.z + pts[1] + pts[3] * t, dx: pts[2], dz: pts[3] };
  };
  const blocks = world.blocks, list = [];
  const nCats = Math.min(18, Math.round(blocks.length * .8) + 4), nDogs = Math.min(12, Math.round(blocks.length * .55) + 3);
  const benches = world.benches.filter(bn => !bn.chair && !bn.mountain && bn.y < 1);
  for (let k = 0; k < nCats; k++) {
    const onBench = k < 3 && benches[k * 3];
    list.push({ cat: true, color: k === 0 ? '#e08a3c' : pick(CAT_COLORS), size: .9 + r() * .25, b: blocks[(k * 5) % blocks.length], s: r() * PER, dir: r() < .5 ? 1 : -1,
      st: onBench ? 'nap' : 'idle', t: 2 + r() * 8, bench: onBench || null, ox: 0, oz: 0, phase: r() * 6, y: CURB, h: 0, purr: 0 });
  }
  for (let k = 0; k < nDogs; k++) list.push({ cat: false, color: pick(DOG_COLORS), size: .85 + r() * .45, b: blocks[(k * 7 + 3) % blocks.length], s: r() * PER, dir: r() < .5 ? 1 : -1, st: 'walk', t: 3 + r() * 6, ox: 0, oz: 0, phase: r() * 6, y: CURB, h: 0, purr: 0 });

  /* instanced parts */
  const N = list.length, mat = () => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .9 });
  const im = (g, n) => { const x = new THREE.InstancedMesh(g, mat(), Math.max(1, n)); x.castShadow = true; x.frustumCulled = false; x.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(x); return x; };
  const M = {
    body: im(box(1, 1, 1), N), head: im(box(1, 1, 1), N), snout: im(box(1, 1, 1), N), ears: im(new THREE.ConeGeometry(.5, 1, 4).rotateY(Math.PI / 4), N * 2),
    legs: im(box(1, 1, 1).translate(0, -.5, 0), N * 4), tail: im(box(1, 1, 1).translate(0, 0, .5), N),
    eyes: new THREE.InstancedMesh(box(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#1b1b1b' }), N * 2)
  };
  M.eyes.instanceMatrix.setUsage(THREE.DynamicDrawUsage); M.eyes.frustumCulled = false; scene.add(M.eyes);
  const c = new THREE.Color();
  list.forEach((a, i) => {
    const col = c.set(a.color);
    for (const k of ['body', 'head', 'tail']) M[k].setColorAt(i, col);
    M.snout.setColorAt(i, a.cat ? c.set('#f1d9c7') : c.set(a.color).offsetHSL(0, 0, -.08));
    for (let k = 0; k < 2; k++) M.ears.setColorAt(i * 2 + k, a.cat ? c.set(a.color) : c.set(a.color).offsetHSL(0, 0, -.15));
    for (let k = 0; k < 4; k++) M.legs.setColorAt(i * 4 + k, c.set(a.color));
  });
  Object.values(M).forEach(m => m.instanceColor && (m.instanceColor.needsUpdate = true));

  /* little hearts when petted */
  const hearts = Array.from({ length: 4 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.heartSprite(), transparent: true, depthWrite: false })); s.scale.setScalar(.45); s.visible = false; scene.add(s); return { s, life: 0 }; });
  const heartAt = (x, y, z) => { const h = hearts.find(q => q.life <= 0) || hearts[0]; h.life = 1.4; h.s.position.set(x, y, z); h.s.visible = true; };

  const B = new THREE.Matrix4(), PM = new THREE.Matrix4(), OM = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  const put = (mesh, i, x, y, z, rx = 0, ry = 0, sx = 1, sy = 1, sz = 1, rz = 0) => { e.set(rx, ry, rz); q.setFromEuler(e); v.set(x, y, z); sc.set(sx, sy, sz); PM.compose(v, q, sc); OM.multiplyMatrices(B, PM); mesh.setMatrixAt(i, OM); };
  let clock = 0;
  const events = [];

  function update(dt, car, walker) {
    clock += dt; events.length = 0;
    const fx = -Math.sin(car.h), fz = -Math.cos(car.h), fast = Math.abs(car.v);
    list.forEach((a, i) => {
      a.t -= dt; a.phase += dt;
      let px, pz, moving = 0, sit = 0, lie = 0, groom = 0;
      if (a.st === 'nap' && a.bench) {
        const bn = a.bench; px = bn.x; pz = bn.z; a.h = bn.ry + Math.PI / 2; a.y = bn.y - .02; lie = 1;
        if (a.t < 0) { a.t = 20 + r() * 30; }
      } else {
        if (a.t < 0) {
          const roll = r();
          if (a.cat) { a.st = roll < .35 ? 'walk' : roll < .7 ? 'sit' : roll < .85 ? 'groom' : 'lie'; a.t = a.st === 'walk' ? 4 + r() * 8 : 5 + r() * 10; }
          else { a.st = roll < .6 ? 'walk' : roll < .85 ? 'sit' : 'lie'; a.t = a.st === 'walk' ? 6 + r() * 10 : 3 + r() * 6; }
          if (a.st === 'walk' && r() < .4) a.dir *= -1;
        }
        const speed = a.st === 'run' ? 5 : a.cat ? .7 : 1.25;
        if (a.st === 'walk' || a.st === 'run') { a.s += a.dir * speed * dt; moving = speed; }
        if (a.st === 'sit') sit = 1; if (a.st === 'lie') lie = 1; if (a.st === 'groom') { sit = 1; groom = 1; }
        const at = loop(a.b, a.s), inset = a.cat ? 1.4 : .9;   // walk along the inner edge of the sidewalk
        px = at.x + (a.b.x - at.x) * .04 * inset; pz = at.z + (a.b.z - at.z) * .04 * inset;
        if (moving) a.h = Math.atan2(-at.dx * a.dir, -at.dz * a.dir);
        a.y = CURB;
        if (a.st === 'run' && a.t < 0) { a.st = 'walk'; a.t = 3; }
      }
      // cars: get out of the way (cats are jumpier); never get hit
      const wx = px + a.ox, wz = pz + a.oz, dx = wx - car.x, dz = wz - car.z, d = Math.hypot(dx, dz);
      const scare = a.cat ? 7 : 5;
      if (fast > 3 && d < scare && a.st !== 'nap') {
        const lat = dx * -fz + dz * fx, s = Math.sign(lat) || 1;
        const k = Math.min(1, dt * 6) * (scare - d) * .5; a.ox += -fz * s * k; a.oz += fx * s * k;
        if (a.st !== 'run') { a.st = 'run'; a.t = 1.6; if (!a.cat && r() < .5) events.push({ type: 'bark', d }); if (a.cat && r() < .3) events.push({ type: 'meow', d }); }
      }
      const back = Math.min(1, dt * .6); a.ox -= a.ox * back; a.oz -= a.oz * back;
      // the player on foot: cats come for a sniff now and then
      if (walker) {
        const pd = Math.hypot(wx - walker.x, wz - walker.z);
        if (pd < 1) { a.ox += (wx - walker.x) / (pd || 1) * dt; a.oz += (wz - walker.z) / (pd || 1) * dt; }
        if (pd < 6 && a.cat && r() < dt * .05) events.push({ type: 'meow', d: pd });
        if (pd < 7 && !a.cat && r() < dt * .03) events.push({ type: 'bark', d: pd });
        if (pd < 4 && a.st !== 'nap' && a.st !== 'run' && (a.st === 'sit' || a.st === 'lie' || a.st === 'groom')) a.h = Math.atan2(-(walker.x - wx), -(walker.z - wz));
      }
      a.x = wx; a.z = wz;
      if (a.purr > 0) { a.purr -= dt; if (Math.random() < dt * 2.5) heartAt(wx + (Math.random() - .5) * .3, a.y + .7, wz + (Math.random() - .5) * .3); }

      /* pose */
      const s = a.size * (a.cat ? 1 : 1.25), gait = Math.sin(a.phase * (moving > 2 ? 16 : a.cat ? 7 : 8)) * (moving ? .55 : 0);
      const hop = moving > 2 ? Math.abs(gait) * .05 : 0;
      B.makeRotationY(a.h).setPosition(wx, a.y + hop, wz); B.scale(sc.setScalar(s));
      const L = a.cat ? { bw: .2, bh: .17, bd: .46, by: .25, hw: .18, hh: .16, hd: .16, hy: .38, hz: -.28, leg: .21, lw: .055 } : { bw: .24, bh: .23, bd: .52, by: .34, hw: .2, hh: .2, hd: .22, hy: .5, hz: -.32, leg: .28, lw: .075 };
      const bodyRx = sit ? -.45 : 0, bodyY = lie ? L.by - L.leg * .75 : sit ? L.by + .03 : L.by;
      put(M.body, i, 0, bodyY, sit ? .05 : 0, bodyRx, 0, L.bw, L.bh, L.bd);
      const headY = (lie ? L.hy - L.leg * .7 : sit ? L.hy + .1 : L.hy) + (groom ? -.06 : 0), headZ = sit ? L.hz + .08 : L.hz, look = groom ? Math.sin(clock * 6) * .3 : Math.sin(clock * .7 + i) * .25;
      put(M.head, i, 0, headY, headZ, groom ? .5 : 0, look, L.hw, L.hh, L.hd);
      const sfwd = a.cat ? .05 : .1;
      put(M.snout, i, 0, headY - L.hh * .2, headZ - L.hd * .5 - sfwd / 2, 0, look, a.cat ? .07 : .11, a.cat ? .05 : .09, sfwd + .02);
      for (const sd of [-1, 1]) {
        const k = sd < 0 ? 0 : 1, ex = sd * L.hw * .32;
        if (a.cat) put(M.ears, i * 2 + k, ex, headY + L.hh * .62, headZ, 0, look, .1, .12, .08);
        else put(M.ears, i * 2 + k, sd * L.hw * .55, headY + .02, headZ + .02, 0, look, .07, .18, .05, sd * -2.8);
        put(M.eyes, i * 2 + k, ex, headY + .03, headZ - L.hd * .5 - .005, 0, look, .035, lie && a.cat && a.st === 'nap' ? .006 : .035, .01);
      }
      const legY = bodyY - L.bh * .3;
      [[-1, -1, gait], [1, -1, -gait], [-1, 1, -gait], [1, 1, gait]].forEach(([x, z, sw], k) => {
        const rear = z > 0, fold = (lie ? 1.45 : sit && rear ? 1.2 : 0) * (rear ? 1 : -1) * (lie && !rear ? -1 : 1);
        put(M.legs, i * 4 + k, x * L.bw * .32, legY, z * L.bd * .36 + (sit && rear ? .04 : 0), sw + fold, 0, L.lw, L.leg, L.lw);
      });
      const wag = a.cat ? Math.sin(clock * 1.6 + i) * .35 : Math.sin(clock * (a.st === 'walk' ? 10 : 6) + i) * .55;
      put(M.tail, i, 0, bodyY + L.bh * .3, L.bd * .48, a.cat ? (sit || lie ? -.15 : -.9) : -.7, wag, a.cat ? .05 : .06, a.cat ? .05 : .06, a.cat ? .42 : .3);
    });
    for (const h of hearts) { if (h.life <= 0) continue; h.life -= dt; h.s.position.y += dt * .7; h.s.material.opacity = Math.min(1, h.life); if (h.life <= 0) h.s.visible = false; }
    Object.values(M).forEach(m => m.instanceMatrix.needsUpdate = true);
    return events;
  }
  update(0, { x: 1e9, z: 1e9, h: 0, v: 0 }, null);

  const near = (x, z, d = 1.8) => { let best = null, bd = d; for (const a of list) { const k = Math.hypot(a.x - x, a.z - z); if (k < bd) { bd = k; best = a; } } return best; };
  return {
    update, list, near,
    pet(a) { a.purr = 2.2; if (a.st === 'run' || a.st === 'walk') { a.st = 'sit'; a.t = 6; } for (let k = 0; k < 3; k++) heartAt(a.x, a.y + .6 + k * .2, a.z); return a.cat ? 'meow' : 'bark'; },
    honk(x, z) { const out = []; for (const a of list) { const d = Math.hypot(a.x - x, a.z - z); if (d < 22) { if (a.cat && a.st !== 'nap') { a.st = 'run'; a.t = 1.5; a.dir *= -1; } if (!a.cat) out.push(d); } } return out; }
  };
}
