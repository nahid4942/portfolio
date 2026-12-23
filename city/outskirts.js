/* Beyond the city: the farm road down to the village, Arshee's house, the north forest,
   and the road to Everest base camp under the mountain. Where things are comes from world.js. */
import * as THREE from 'three';
import { Batch, M4, box, cyl, col, std, rng, outskirts } from './world.js';
import { makePerson, animatePerson, turnTo } from './people.js';
import * as T from './textures.js';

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
  for (const [k, x] of [13, 18].entries()) { S.add(wood, box(2.6, 1, 1.2), M4(O.vx + x, .5, V.zc - 8)); S.add(col(k ? '#2f8fbf' : '#d62828'), box(3, .12, 1.8), M4(O.vx + x, 2.3, V.zc - 8, 0, .2)); for (const s of [-1.2, 1.2]) S.add(wood, box(.1, 2.3, .1), M4(O.vx + x + s, 1.15, V.zc - 8.5)); ob.box(O.vx + x - 1.3, V.zc - 8.6, O.vx + x + 1.3, V.zc - 7.4); }
  sign('GREEN VILLAGE', '#15803d', O.vx + 7, 2.6, V.z0 - 2, 6);
  for (const dx of [-40, -24, 36]) { const x = O.vx + dx; world.parked.push({ x, z: V.zc - 4.6, y: 0, h: Math.PI / 2, color: ['#d93a2b', '#2f6fd6', '#f4c430'][dx < -30 ? 0 : dx < 0 ? 1 : 2], type: dx > 0 ? 'pickup' : 'sedan' }); spaces.push({ x, z: V.zc + 4.6, h: -Math.PI / 2 }); }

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
    ...O, update, doors, arshee: { x: ax - 1.4, z: az - 1.6 },
    drawMap(g, X0, Z0, Sc) {
      const R = (q, c) => { g.fillStyle = c; g.fillRect((q.x0 - X0) * Sc, (q.z0 - Z0) * Sc, (q.x1 - q.x0) * Sc, (q.z1 - q.z0) * Sc); };
      R(O.forest, '#3d7a44'); R(V, '#a6d873'); R(O.base, '#cfc8bb'); O.roads.forEach(q => R(q, '#6b6e74'));
      g.fillStyle = '#eef3fb'; g.beginPath(); g.arc((O.everest.x - X0) * Sc, (O.everest.z - Z0) * Sc, O.everest.r * Sc, 0, 7); g.fill();
    },
    extent: { x0: Math.min(O.forest.x0, V.x0), x1: Math.max(O.forest.x1, V.x1), z0: O.everest.z - O.everest.r, z1: V.z1 }
  };
}
