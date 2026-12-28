/* Pedestrians: low-poly people drawn with a handful of instanced meshes.
   They walk and jog around the blocks, walk dogs, chat, check their phones, sit on benches and buy coffee.
   They jump out of the way of the car and shout at the driver. A car that hits one knocks them down. */
import * as THREE from 'three';
import { bake, rng, loopAt as loop } from './world.js';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';
import * as T from './textures.js';

const CURB = 0.18;
const SHIRTS = ['#e8483b', '#2f6fd6', '#f4c430', '#3fa34d', '#8b5cf6', '#f08a24', '#ffffff', '#1f2329', '#ec4899', '#0ea5a4', '#a3a3a3', '#7c2d12'];
const PANTS = ['#1e3a5f', '#2b2f36', '#4b5563', '#3b5b8c', '#c2a878', '#5b3a29', '#111827'];
const SKIN = ['#f1c7a6', '#e0ac85', '#c68863', '#a26a45', '#7a4b2c', '#5a3620'];
const HAIR = ['#2a1b12', '#111111', '#6b4423', '#d9b26a', '#9ca3af', '#8b3a1a'];
const DOGS = ['#c08a4f', '#f2e6d0', '#2a2a2a', '#8a6a4a', '#d6d3cd'];
export const CURSES = ['Watch it!', 'Are you blind?!', 'Learn to drive!', 'What the hell?!', '#@$%&!', 'Damn it!', 'Slow down, maniac!', "I'm calling the cops!", 'You almost killed me!', 'Idiot driver!', 'Hey! Sidewalk!', 'Unbelievable…'];
const HONKED = ['Okay, okay!', 'No need to honk!', 'Jeez!', 'I heard you!', 'What?!', 'Easy there!', '🙉'];
const HELLOS = ['Hi!', 'Nice day!', 'Hello 👋', 'Love this city', 'Hey there!', 'Morning!'];

/* What two co-workers say about their building's portfolio entry. */
const cut = (t, n = 64) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).replace(/\s\S*$/, '') + '…' : t; };
export function talkAbout(it, r = Math.random) {
  const pk = a => a[Math.floor(r() * a.length)], title = cut(it.title, 34), sec = it.sector.name, st = it.stats || [], tags = it.tags || [];
  const L = [];
  L.push(pk([`So this building is ${title}.`, `Did you read the screen? ${title}!`, `Welcome to ${title}, our ${sec} building.`, `Big day here at ${title}.`]));
  if (it.sub) L.push(pk([`Yep: ${cut(it.sub, 44)}.`, `It says "${cut(it.sub, 40)}".`, `${cut(it.sub, 46)}, right?`]));
  else L.push(pk([`One of the best in ${sec}.`, `Best spot in ${sec}.`]));
  if (st[0]) { const [v, l] = st[0]; L.push(pk([`${v} ${l}. Not bad at all.`, `Look: ${v} ${l}!`, `The number on the screen: ${v} ${l}.`])); }
  if (st[1]) { const [v, l] = st[1]; L.push(pk([`And ${v} ${l} too.`, `Plus ${v} ${l}.`])); }
  if (tags.length) L.push(pk([`Built with ${tags.slice(0, 2).join(' and ')}.`, `All ${tags.slice(0, 3).join(', ')}.`, `I'm learning ${tags[0]} because of this.`]));
  if (it.body) { const first = String(it.body).split(/(?<=[.!?])\s/)[0]; L.push(`"${cut(first, 60)}"`); }
  L.push(pk(['Proud to work here.', 'The boss built all of this.', 'Coffee after this?', 'Back to work, I guess.', 'Best team in the city.', 'Tourists keep taking photos of it.']));
  L.push(pk(['Ha, totally.', 'Agreed!', 'Same.', 'You said it.', 'Let\'s go, the café is open.']));
  return L;
}

/* Body parts shared by the instanced crowd and single people. Each geometry hangs from its joint:
   legs from the hip (y .86), arms from the shoulder (y 1.44), hair and face from the neck (y 1.64). */
const SHOES = ['#1f1f1f', '#3b2416', '#f2f2f2', '#7c2d12', '#334155'];
const BAGS = ['#16a34a', '#db2777', '#f08a24', '#5b3a29', '#1f2329', '#2f6fd6'];
const HAIR_STYLES = ['short', 'short', 'short', 'long', 'pony', 'bun'];
const mergeBoxes = list => mergeGeometries(list.map(([w, h, d, x, y, z, rx = 0]) => new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z)));
let PG;
export function personGeos() {
  if (PG) return PG;
  const cap = [[.36, .12, .35, 0, .25, 0], [.36, .2, .08, 0, .1, .15], [.36, .07, .07, 0, .17, -.15]];
  PG = {
    torso: mergeBoxes([[.46, .56, .27, 0, -.02, 0], [.3, .06, .29, 0, .27, 0]]), hips: new THREE.BoxGeometry(.44, .2, .26),
    leg: new THREE.BoxGeometry(.17, .44, .19).translate(0, -.2, 0), shin: new THREE.BoxGeometry(.155, .36, .17).translate(0, -.18, 0), shoe: new THREE.BoxGeometry(.19, .11, .29).translate(0, -.39, -.04),
    arm: new THREE.BoxGeometry(.13, .6, .14).translate(0, -.3, 0), hand: new THREE.BoxGeometry(.11, .12, .12).translate(0, -.66, 0),
    head: new THREE.BoxGeometry(.32, .34, .31).translate(0, .04, 0),
    face: mergeBoxes([[.05, .065, .02, -.075, .07, -.16], [.05, .065, .02, .075, .07, -.16], [.09, .022, .02, 0, -.04, -.16]]),
    hair: {
      short: mergeBoxes(cap),
      long: mergeBoxes([...cap, [.37, .5, .1, 0, -.03, .16], [.05, .38, .26, -.18, .03, .02], [.05, .38, .26, .18, .03, .02]]),
      pony: mergeBoxes([...cap, [.11, .34, .11, 0, -.04, .24, .35]]),
      bun: mergeBoxes([...cap, [.17, .15, .17, 0, .36, .06]])
    },
    skirt: new THREE.CylinderGeometry(.21, .32, .4, 4).rotateY(Math.PI / 4).translate(0, -.14, 0),
    bag: mergeBoxes([[.26, .3, .1, 0, -.86, 0], [.02, .14, .02, -.08, -.66, 0], [.02, .14, .02, .08, -.66, 0]])
  };
  return PG;
}

/* A single person as a normal mesh group: the player on foot, taxi passengers. */
export function makePerson(o = {}) {
  const G = personGeos(), g = new THREE.Group(), m = c => new THREE.MeshStandardMaterial({ color: c, roughness: .85 });
  const part = (geo, mat, x, y, z, name, parent = g) => { const p = new THREE.Mesh(geo, mat); p.position.set(x, y, z); p.castShadow = true; if (name) p.name = name; parent.add(p); return p; };
  const shirt = m(o.shirt || '#2f6fd6'), pants = m(o.pants || '#1e3a5f'), skin = m(o.skin || '#e0ac85'), hair = m(o.hair || '#2a1b12'), shoes = m(o.shoes || '#1f1f1f');
  part(G.torso, shirt, 0, 1.17, 0);
  part(G.hips, o.skirt ? m(o.skirtColor || o.pants) : pants, 0, .82, 0);
  if (o.skirt) part(G.skirt, m(o.pants), 0, .82, 0);
  for (const s of [-1, 1]) {
    const leg = part(G.leg, o.skirt ? skin : pants, s * .12, .86, 0, s < 0 ? 'legL' : 'legR');
    const shin = part(G.shin, o.skirt ? skin : pants, 0, -.4, 0, s < 0 ? 'shinL' : 'shinR', leg); part(G.shoe, shoes, 0, 0, 0, null, shin);
    const arm = part(G.arm, shirt, s * .3, 1.44, 0, s < 0 ? 'armL' : 'armR'); part(G.hand, skin, 0, 0, 0, null, arm);
  }
  const head = part(G.head, skin, 0, 1.64, 0, 'head');
  part(G.face, m('#1f2329'), 0, 0, 0, null, head);
  part(G.hair[o.style || (o.long ? 'long' : 'short')], hair, 0, 0, 0, null, head);
  bake(g);
  g.traverse(x => { if (x.isMesh) x.castShadow = !x.name || x.name.startsWith('leg'); });   // body and legs are enough for a shadow
  return g;
}
/* a knee bends while its leg swings forward */
const knee = (phase, amp) => -Math.max(0, Math.cos(phase)) * amp * 1.6;
export function sitLegs(g) { for (const s of ['L', 'R']) { g.getObjectByName('leg' + s).rotation.x = 1.5; g.getObjectByName('shin' + s).rotation.x = -1.5; } }
/* turn towards a heading the short way round, instead of snapping */
export const turnTo = (h, to, dt) => h + Math.atan2(Math.sin(to - h), Math.cos(to - h)) * Math.min(1, dt * 10);
export function animatePerson(g, phase, amp, extra = {}) {
  const s = Math.sin(phase) * amp, n = k => g.getObjectByName(k);
  n('legL').rotation.x = s; n('legR').rotation.x = -s;
  n('shinL').rotation.x = knee(phase, amp); n('shinR').rotation.x = knee(phase + Math.PI, amp);
  n('armL').rotation.x = extra.armL ?? -s * .8; n('armR').rotation.x = extra.armR ?? s * .8;
}

export function createPeople(scene, world, hooks = {}) {
  const r = rng(1234), pick = a => a[Math.floor(r() * a.length)];
  const people = [], dogs = [];
  const PER = 160;   // random start offsets; loopAt wraps them onto each sidewalk loop

  const looks = () => {
    const style = pick(HAIR_STYLES), old = r() < .1;
    return { shirt: pick(SHIRTS), pants: pick(PANTS), skin: pick(SKIN), hair: old ? '#c8c8c8' : pick(HAIR), style, skirt: style !== 'short' && r() < .45,
      shoes: pick(SHOES), bag: r() < .28 ? pick(BAGS) : null, kid: r() < .1 };
  };
  const fixLook = p => { if (!['walk', 'chat', 'phone'].includes(p.kind)) p.kid = false; if (['worker', 'barista', 'cafe', 'jog'].includes(p.kind)) p.bag = null; };
  const person = o => {
    const p = { ...looks(), h: 0, y: CURB, phase: r() * 6, ox: 0, oz: 0, jump: 0, scared: 0, t: r() * 10, dead: 0, cup: false, said: 0, speaking: 0, ...o };
    fixLook(p); people.push(p); return p;
  };

  const blocks = world.blocks;
  // walkers, joggers and dog walkers loop around the blocks
  const nWalk = Math.min(110, blocks.length * 3 + 6);
  for (let k = 0; k < nWalk; k++) {
    const x = r(), kind = x < .14 ? 'jog' : x < .26 ? 'dog' : 'walk';
    const p = person({ kind, b: blocks[k % blocks.length], s: r() * PER, dir: r() < .5 ? 1 : -1, speed: kind === 'jog' ? 3 + r() * .8 : 1.05 + r() * .45, pause: 0, nextPause: 6 + r() * 20 });
    if (kind === 'dog') { p.dog = { color: pick(DOGS), size: .7 + r() * .5 }; dogs.push(p); }
  }
  // more walkers on the pavements of whichever streets are around the player
  const strolls = [];   // points every 14 m along both pavements of each road: { b: loop, s, x, z }
  for (const road of world.map.roads) {
    if (road.c === 0) continue;
    const side = o => road.pts.map(([x, z], k) => {
      const [ax, az] = road.pts[Math.max(0, k - 1)], [bx, bz] = road.pts[Math.min(road.pts.length - 1, k + 1)], l = Math.hypot(bx - ax, bz - az) || 1;
      return [x - (bz - az) / l * o, z + (bx - ax) / l * o];
    });
    const pts = [...side(road.hw + .8), ...side(-road.hw - .8).reverse()];
    const b = { pts, per: pts.reduce((n, p, k) => n + Math.hypot(pts[(k + 1) % pts.length][0] - p[0], pts[(k + 1) % pts.length][1] - p[1]), 0) };
    if (b.per > 50) for (let s = r() * 14; s < b.per; s += 14) { const at = loop(b, s); strolls.push({ b, s, x: at.x, z: at.z }); }
  }
  const strollers = [];
  for (let k = 0; k < 170; k++) { const q = pick(strolls); strollers.push(person({ kind: 'walk', street: true, y: 0, b: q.b, s: q.s, x: q.x, z: q.z, dir: r() < .5 ? 1 : -1, speed: 1 + r() * .5, pause: 0, nextPause: 6 + r() * 20 })); }
  let near = [], nearAt = { x: 1e9, z: 1e9 };
  function followPlayer(at) {
    if (Math.hypot(at.x - nearAt.x, at.z - nearAt.z) > 30) { nearAt = { x: at.x, z: at.z }; near = strolls.filter(q => Math.hypot(q.x - at.x, q.z - at.z) < 110); }
    if (near.length) for (const p of strollers) if (Math.hypot(p.x - at.x, p.z - at.z) > 150) { const q = pick(near); Object.assign(p, { b: q.b, s: q.s + r() * 10, x: q.x, z: q.z }); }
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
  // office workers in front of their building, talking about what it stands for
  const workers = [];
  {
    const blds = world.buildings.filter(x => !x.it.sector.service);
    const step = Math.max(1, blds.length / 22);
    for (let k = 0; k < blds.length; k += step) {
      const bd = blds[Math.floor(k)], bb = blocks.reduce((a, q) => Math.hypot(q.x - bd.doorPoint.x, q.z - bd.doorPoint.z) < Math.hypot(a.x - bd.doorPoint.x, a.z - bd.doorPoint.z) ? q : a);
      let best = 0, bdist = 1e9; for (let s2 = 0; s2 < PER; s2 += .5) { const at = loop(bb, s2), d = Math.hypot(at.x - bd.doorPoint.x, at.z - bd.doorPoint.z); if (d < bdist) { bdist = d; best = s2; } }
      const at = loop(bb, best + (r() < .5 ? 5 : -5)), h1 = Math.atan2(-at.dx, -at.dz);
      const look = { shirt: bd.it.sector.color, pants: pick(['#1f2329', '#2b2f36', '#1e3a5f']) };
      const a1 = person({ kind: 'worker', x: at.x - at.dx * .55, z: at.z - at.dz * .55, h: h1, ...look, uniform: look.shirt });
      const a2 = person({ kind: 'worker', x: at.x + at.dx * .55, z: at.z + at.dz * .55, h: h1 + Math.PI, ...looks(), shirt: bd.it.sector.color, pants: look.pants, uniform: look.shirt });
      workers.push({ a: a1, b: a2, lines: talkAbout(bd.it, r), i: 0, t: r() * 3, pause: 0, bld: bd });
    }
  }
  // benches (café chairs are run by the café below)
  const sitAt = (bn, off, o = {}) => {
    const fx = -Math.sin(bn.ry), fz = -Math.cos(bn.ry);
    return { x: bn.x + Math.cos(bn.ry) * off - fx * .05, z: bn.z - Math.sin(bn.ry) * off - fz * .05, h: bn.ry + (bn.chair ? 0 : Math.PI), seat: bn.y, ...o };
  };
  for (const bn of world.benches) {
    if (bn.chair || r() > .75) continue;
    const n = 1 + (r() < .45 ? 1 : 0);
    for (let k = 0; k < n; k++) person({ kind: 'sit', ...sitAt(bn, n === 1 ? (r() - .5) * .8 : (k ? .55 : -.55)) });
  }
  // the café: a barista, a regular who never leaves, and customers who queue, order, sit and leave
  const cafe = world.services.find(s => s.type === 'cafe');
  const chairs = cafe ? cafe.chairs : [];
  if (cafe) {
    person({ kind: 'barista', x: cafe.barista.x, z: cafe.barista.z, h: cafe.barista.h, shirt: '#6b4226' });
    if (chairs[3]) { chairs[3].taken = person({ kind: 'sit', ...sitAt(chairs[3], 0), cup: true }); }
    for (let k = 0; k < 3; k++) person({ kind: 'cafe', st: 'away', wait: 2 + k * 9, x: cafe.entry.x, z: cafe.entry.z, h: 0 });
  }

  /* instanced body parts */
  const N = people.length, mat = () => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .85 }), G = personGeos();
  const geo = {
    cup: new THREE.CylinderGeometry(.055, .045, .15, 8),
    dogBody: new THREE.BoxGeometry(.28, .28, .62), dogHead: new THREE.BoxGeometry(.22, .22, .26), dogLeg: new THREE.BoxGeometry(.07, .26, .07).translate(0, -.13, 0)
  };
  const im = (g, n, m = mat()) => { const x = new THREE.InstancedMesh(g, m, Math.max(1, n)); x.castShadow = true; x.frustumCulled = false; x.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(x); return x; };
  const M = {
    torso: im(G.torso, N), hips: im(G.hips, N), legs: im(G.leg, N * 2), shins: im(G.shin, N * 2), shoes: im(G.shoe, N * 2), arms: im(G.arm, N * 2), hands: im(G.hand, N * 2),
    head: im(G.head, N), face: im(G.face, N, new THREE.MeshStandardMaterial({ color: '#1f2329', roughness: .6 })), skirt: im(G.skirt, N), bag: im(G.bag, N),
    hair_short: im(G.hair.short, N), hair_long: im(G.hair.long, N), hair_pony: im(G.hair.pony, N), hair_bun: im(G.hair.bun, N),
    cup: im(geo.cup, N, new THREE.MeshStandardMaterial({ color: '#f5f1ea', roughness: .6 })),
    dogBody: im(geo.dogBody, dogs.length), dogHead: im(geo.dogHead, dogs.length), dogLegs: im(geo.dogLeg, dogs.length * 4)
  };
  const c = new THREE.Color();
  const paint = (p, i) => {
    M.torso.setColorAt(i, c.set(p.shirt)); M.hips.setColorAt(i, c.set(p.pants)); M.head.setColorAt(i, c.set(p.skin)); M.skirt.setColorAt(i, c.set(p.pants));
    for (const st of ['short', 'long', 'pony', 'bun']) M['hair_' + st].setColorAt(i, c.set(p.hair));
    M.bag.setColorAt(i, c.set(p.bag || '#000'));
    for (const s of [0, 1]) {
      M.legs.setColorAt(i * 2 + s, c.set(p.skirt ? p.skin : p.pants)); M.shins.setColorAt(i * 2 + s, c.set(p.skirt ? p.skin : p.pants)); M.arms.setColorAt(i * 2 + s, c.set(p.shirt));
      M.hands.setColorAt(i * 2 + s, c.set(p.skin)); M.shoes.setColorAt(i * 2 + s, c.set(p.shoes));
    }
  };
  people.forEach(paint);
  dogs.forEach((p, i) => { M.dogBody.setColorAt(i, c.set(p.dog.color)); M.dogHead.setColorAt(i, c.set(p.dog.color)); for (let k = 0; k < 4; k++) M.dogLegs.setColorAt(i * 4 + k, c.set(p.dog.color)); });
  const colorsDirty = () => Object.values(M).forEach(m => m.instanceColor && (m.instanceColor.needsUpdate = true));
  colorsDirty();

  /* speech bubbles */
  const bubbles = Array.from({ length: 6 }, () => {
    const cv = T.canvas(384, 96), t = T.tex(cv), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
    s.scale.set(2.8, .7, 1); s.visible = false; s.renderOrder = 12; scene.add(s); return { cv, t, s, p: null, life: 0 };
  });
  const talk = Array.from({ length: 3 }, () => {
    const cv = T.canvas(512, 200), t = T.tex(cv), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
    s.scale.set(3.4, 1.33, 1); s.visible = false; s.renderOrder = 12; scene.add(s); return { cv, t, s, p: null, w: null, life: 0 };
  });
  function say(p, text, color) {
    const b = bubbles.find(x => x.p === p) || bubbles.reduce((a, x) => x.life < a.life ? x : a);
    T.bubble(b.cv, text, color); b.t.needsUpdate = true; b.p = p; b.life = 2.6; b.s.visible = true; p.said = 6;
  }

  const B = new THREE.Matrix4(), PM = new THREE.Matrix4(), OM = new THREE.Matrix4(), LY = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  const put = (mesh, i, ox, oy, oz, rx = 0, ry = 0, s = 1) => { e.set(rx, ry, 0); q.setFromEuler(e); v.set(ox, oy, oz); sc.setScalar(s); PM.compose(v, q, sc); OM.multiplyMatrices(B, PM); mesh.setMatrixAt(i, OM); };
  const walkTo = (p, tx, tz, dt, speed = 1.25) => {
    const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
    if (d < .08) return true;
    const st = Math.min(d, speed * dt); p.x += dx / d * st; p.z += dz / d * st; p.h = turnTo(p.h, Math.atan2(-dx, -dz), dt); p.phase += dt * speed * 4.2;
    return false;
  };
  const freeChair = () => chairs.find(ch => !ch.taken);
  const pose = (p, i, legL, legR, armL, armR, headRx, kneeL = 0, kneeR = 0) => {
    put(M.torso, i, 0, 1.17, 0); put(M.hips, i, 0, .82, 0); put(M.skirt, i, 0, .82, 0, 0, 0, p.skirt ? 1 : 0);
    put(M.legs, i * 2, -.12, .86, 0, legL); put(M.legs, i * 2 + 1, .12, .86, 0, legR);
    for (const [n, x, a, k] of [[0, -.12, legL, kneeL], [1, .12, legR, kneeR]]) {
      const ky = .86 - Math.cos(a) * .4, kz = -Math.sin(a) * .4;
      put(M.shins, i * 2 + n, x, ky, kz, a + k); put(M.shoes, i * 2 + n, x, ky, kz, a + k);
    }
    put(M.arms, i * 2, -.3, 1.44, 0, armL); put(M.arms, i * 2 + 1, .3, 1.44, 0, armR);
    put(M.hands, i * 2, -.3, 1.44, 0, armL); put(M.hands, i * 2 + 1, .3, 1.44, 0, armR);
    put(M.bag, i, -.3, 1.44, 0, armL * .3, 0, p.bag ? 1 : 0);
    put(M.head, i, 0, 1.64, 0, headRx); put(M.face, i, 0, 1.64, 0, headRx);
    for (const st of ['short', 'long', 'pony', 'bun']) put(M['hair_' + st], i, 0, 1.64, 0, headRx, 0, p.style === st ? 1 : 0);
  };

  /* knocked down: lies on the ground for a while, then a different person takes their place */
  function knockDown(p, speed) {
    p.dead = 30; p.scared = 0; p.jump = 0; p.cup = false;
    if (p.chair) { p.chair.taken = null; p.chair = null; }
    if (p.kind === 'cafe') p.st = 'away';
    hooks.onHit && hooks.onHit(p, speed);
  }
  function respawn(p, i) {
    Object.assign(p, looks(), { dead: 0, ox: 0, oz: 0 }); if (p.uniform) p.shirt = p.uniform; fixLook(p);
    if (p.b) p.s = r() * PER;
    if (p.kind === 'cafe') { p.st = 'away'; p.wait = 6; }
    paint(p, i); colorsDirty();
  }

  function update(dt, car, walker) {
    followPlayer(walker && walker.active ? walker : car);
    const fast = Math.abs(car.v) > 1;
    const fx = -Math.sin(car.h), fz = -Math.cos(car.h), half = (car.len || 4.4) / 2 + .2;
    people.forEach((p, i) => {
      p.t += dt; if (p.said > 0) p.said -= dt;
      let armL = 0, armR = 0, legL = 0, legR = 0, kneeL = 0, kneeR = 0, headRx = 0, bob = 0, sit = p.kind === 'sit';
      if (p.dead > 0) {
        p.dead -= dt;
        if (p.dead <= 0) respawn(p, i);
        else {   // lying flat on the ground
          B.makeRotationY(p.h).setPosition(p.x + p.ox, (p.seat ? p.seat - .45 : CURB) + .14, p.z + p.oz); LY.makeRotationX(-Math.PI / 2); B.multiply(LY);
          if (p.kid) B.scale(sc.setScalar(.62));
          pose(p, i, .15, -.1, 2.6, .6, 0); put(M.cup, i, 0, -9, 0, 0, 0, 0);
          return;
        }
      }
      let hidden = false;
      if (p.kind === 'walk' || p.kind === 'jog' || p.kind === 'dog') {
        if (p.pause > 0) p.pause -= dt;
        else if ((p.nextPause -= dt) < 0 && p.kind !== 'jog') { p.pause = 2 + r() * 4; p.nextPause = 10 + r() * 25; }
        const moving = p.pause <= 0 && p.scared <= 0;
        if (moving) { p.s += p.dir * p.speed * dt; p.phase += dt * p.speed * (p.kind === 'jog' ? 3.4 : 4.6); }
        const at = loop(p.b, p.s);
        p.x = at.x; p.z = at.z; p.h = turnTo(p.h, Math.atan2(-at.dx * p.dir, -at.dz * p.dir), dt);
        if (moving) {
          const amp = p.kind === 'jog' ? .85 : .5, swing = Math.sin(p.phase) * amp;
          legL = swing; legR = -swing; armL = -swing * .8; armR = swing * .8; kneeL = knee(p.phase, amp); kneeR = knee(p.phase + Math.PI, amp);
          if (p.kind === 'jog') { armL -= .7; armR -= .7; bob = Math.abs(Math.sin(p.phase)) * .08; } else bob = Math.abs(Math.sin(p.phase)) * .03;
        } else if (p.kind !== 'jog') { armR = 1.3; headRx = .35; }   // stopped to check the phone
        if (p.kind === 'dog') armL = .5;
      } else if (p.kind === 'worker') {
        if (p.speaking > 0) { p.speaking -= dt; armR = .5 + Math.sin(p.t * 6) * .4; armL = .2 + Math.sin(p.t * 4.3) * .15; }
        else { armL = armR = .08; }
        headRx = Math.sin(p.t * 1.7 + p.phase) * .06;
      } else if (p.kind === 'chat') {
        const talk = Math.sin(p.t * .7 + p.phase) > .2;
        if (talk) { armR = .4 + Math.sin(p.t * 5 + p.phase) * .35; armL = .15; }
        headRx = Math.sin(p.t * 2.1 + p.phase) * .08;
      } else if (p.kind === 'phone') {
        armR = 1.35; armL = .2; headRx = .35 + Math.sin(p.t * .8) * .05;
      } else if (p.kind === 'barista') {
        armL = armR = .5 + Math.max(0, Math.sin(p.t * 1.3)) * .6; headRx = .2;
      } else if (p.kind === 'cafe') {
        // away → walk in → order → find a chair → sit with coffee → leave
        let moving = false;
        if (p.st === 'away') { hidden = true; if ((p.wait -= dt) < 0) { Object.assign(p, { st: 'in', x: cafe.entry.x, z: cafe.entry.z, leg: 0 }); } }
        else if (p.st === 'in') { moving = true; const wp = p.leg ? cafe.counter : cafe.mid; if (walkTo(p, wp.x, wp.z, dt)) { if (p.leg) { p.st = 'order'; p.wait = 3 + r() * 3; p.h = cafe.counter.h; } else p.leg = 1; } }
        else if (p.st === 'order') { armR = .6; if ((p.wait -= dt) < 0) { p.cup = true; const ch = freeChair(); if (ch) { ch.taken = p; p.chair = ch; p.st = 'toChair'; p.leg = 0; } else { p.st = 'out'; p.leg = 0; } } }
        else if (p.st === 'toChair') { moving = true; const ch = p.chair, wp = p.leg ? ch : ch.ap; if (walkTo(p, wp.x, wp.z, dt)) { if (p.leg) { p.st = 'sit'; p.wait = 18 + r() * 25; Object.assign(p, sitAt(ch, 0)); } else p.leg = 1; } }
        else if (p.st === 'sit') { sit = true; if ((p.wait -= dt) < 0) { p.chair.taken = null; const ap = p.chair.ap; p.chair = null; p.seat = 0; Object.assign(p, { st: 'out', leg: 0, x: ap.x, z: ap.z }); } }
        else if (p.st === 'out') { moving = true; const wp = p.leg ? cafe.entry : cafe.mid; if (walkTo(p, wp.x, wp.z, dt)) { if (p.leg) { p.st = 'away'; p.wait = 6 + r() * 14; p.cup = false; } else p.leg = 1; } }
        if (moving) { const s = Math.sin(p.phase) * .5; legL = s; legR = -s; kneeL = knee(p.phase, .5); kneeR = knee(p.phase + Math.PI, .5); armL = -s * .8; armR = s * .8; bob = Math.abs(Math.sin(p.phase)) * .03; }
      }
      if (sit) { legL = legR = 1.5; kneeL = kneeR = -1.5; armL = .5; armR = p.cup ? .9 + Math.max(0, Math.sin(p.t * .9 + p.phase)) * 1.1 : .5; headRx = Math.sin(p.t * .5 + p.phase) * .1; }
      if (p.cup && !sit) armR = Math.max(armR, .9);

      // the car: dodge, get hit, or shout at the driver
      if (!hidden) {
        const px = p.x + p.ox, pz = p.z + p.oz, dx = px - car.x, dz = pz - car.z, d = Math.hypot(dx, dz);
        const along = dx * fx + dz * fz, lat = Math.abs(dx * -fz + dz * fx);
        if (Math.abs(along) < half && lat < 1.25 && Math.abs(car.v) > 2.5 && (p.seat ? p.seat < .8 : true)) { knockDown(p, Math.abs(car.v)); }
        else {
          if (!sit && fast && d < 3.6) {
            const push = (3.6 - d) * 5 * dt / (d || 1); p.ox += dx * push; p.oz += dz * push;
            if (p.jump <= 0) p.jump = .45;
            if (p.scared <= 0) p.cursed = false;
            p.scared = 1.2;
          }
          if (p.scared > 0 && !p.cursed && d > 3) { p.cursed = true; if (p.said <= 0 && r() < .8) { say(p, pick(CURSES), '#b91c1c'); hooks.onCurse && hooks.onCurse(p); } }
          if (walker && walker.active && p.said <= 0) {   // say hi to the player on foot, now and then
            const wd = Math.hypot(px - walker.x, pz - walker.z);
            if (wd < 2.2) { const k = Math.min(1, (2.2 - wd) * 4 * dt); p.ox += (px - walker.x) / (wd || 1) * k * .5; p.oz += (pz - walker.z) / (wd || 1) * k * .5; if (r() < dt * .6) say(p, pick(HELLOS)); }
          }
        }
      }
      if (p.dead > 0) return;
      if (p.scared > 0) { p.scared -= dt; armL = armR = 2.6; legL = legR = kneeL = kneeR = 0; }
      const jy = p.jump > 0 ? Math.sin((.45 - p.jump) / .45 * Math.PI) * .45 : 0; if (p.jump > 0) p.jump -= dt;
      const back = Math.min(1, dt * .8); p.ox -= p.ox * back; p.oz -= p.oz * back;

      const by = hidden ? -50 : (sit ? p.seat - .72 : p.street ? .03 : CURB) + bob + jy;
      B.makeRotationY(p.h).setPosition(p.x + p.ox, by, p.z + p.oz); if (p.kid) B.scale(sc.setScalar(.62));
      pose(p, i, legL, legR, armL, armR, headRx, kneeL, kneeR);
      // coffee cup in the right hand (follows the arm swing)
      if (p.cup) put(M.cup, i, .3, 1.44 - Math.cos(armR) * .62, -Math.sin(armR) * .62, 0, 0, 1); else put(M.cup, i, 0, -9, 0, 0, 0, 0);
    });
    dogs.forEach((p, i) => {
      const at = loop(p.b, p.s + p.dir * 1.5), s = p.dog.size, moving = p.pause <= 0 && !p.dead;
      const run = moving ? Math.sin(p.phase * 1.6) * .6 : 0, hop = moving ? Math.abs(Math.sin(p.phase * 1.6)) * .05 : 0;
      B.makeRotationY(Math.atan2(-at.dx * p.dir, -at.dz * p.dir)).setPosition(at.x + p.ox * .5 - at.dz * .35 * p.dir, CURB + hop, at.z + p.oz * .5 + at.dx * .35 * p.dir);
      put(M.dogBody, i, 0, .42 * s, 0, 0, 0, s); put(M.dogHead, i, 0, .6 * s, -.38 * s, -.2, 0, s);
      [[-.1, -.22, run], [.1, -.22, -run], [-.1, .22, -run], [.1, .22, run]].forEach(([x, z, a], k) => put(M.dogLegs, i * 4 + k, x * s, .28 * s, z * s, a, 0, s));
    });
    // workers' conversations: only the pairs closest to the player talk
    const fp = walker && walker.active ? walker : car;
    const near = workers.filter(w => !w.a.dead && !w.b.dead && Math.hypot(w.a.x - fp.x, w.a.z - fp.z) < 30).sort((x, y) => Math.hypot(x.a.x - fp.x, x.a.z - fp.z) - Math.hypot(y.a.x - fp.x, y.a.z - fp.z)).slice(0, talk.length);
    for (const w of workers) if (!near.includes(w)) { w.t = Math.min(w.t, 1); }
    near.forEach(w => {
      w.t -= dt;
      if (w.t > 0) return;
      if (w.pause > 0) { w.pause = 0; w.t = 1.2; return; }
      const line = w.lines[w.i % w.lines.length], who = w.i % 2 ? w.b : w.a;
      const bub = talk.find(x => x.w === w) || talk.find(x => !x.w || !near.includes(x.w)) || talk[0];
      T.chatBubble(bub.cv, line, w.bld.it.sector.color); bub.t.needsUpdate = true; bub.w = w; bub.p = who; bub.life = 3.6; bub.s.visible = true;
      who.speaking = 3.2; w.i++; w.t = 3.8;
      if (w.i % w.lines.length === 0) { w.pause = 1; w.t = 9; w.lines = talkAbout(w.bld.it, r); }
    });
    for (const b of talk) {
      if (b.life <= 0) continue;
      b.life -= dt; if (b.life <= 0 || !b.p || b.p.dead > 0) { b.s.visible = false; b.life = 0; b.w = null; continue; }
      b.s.position.set(b.p.x + b.p.ox, 2.75, b.p.z + b.p.oz); b.s.material.opacity = Math.min(1, b.life * 2);
    }
    for (const b of bubbles) {
      if (b.life <= 0) continue;
      b.life -= dt; if (b.life <= 0 || !b.p || b.p.dead > 0) { b.s.visible = false; b.life = 0; continue; }
      b.s.position.set(b.p.x + b.p.ox, (b.p.seat ? b.p.seat + .6 : 0) + 2.35, b.p.z + b.p.oz);
      b.s.material.opacity = Math.min(1, b.life * 2);
    }
    Object.values(M).forEach(m => m.instanceMatrix.needsUpdate = true);
  }
  update(0, { x: 1e9, z: 1e9, v: 0, h: 0 });

  /* Player sitting at the café: a free chair near (x, z). */
  const chairNear = (x, z) => chairs.find(ch => !ch.taken && Math.hypot(ch.x - x, ch.z - z) < 1.8);
  return { update, count: N, list: people, say, chairs, chairNear, sitPose: ch => sitAt(ch, 0), randomLook: looks, workers,
    honk(x, z, h) { const fx = -Math.sin(h), fz = -Math.cos(h); let n = 0; for (const p of people) { if (p.dead > 0 || p.kind === 'cafe' && p.st === 'away') continue; const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d < 16 && dx * fx + dz * fz > -3) { p.jump = .45; if (p.said <= 0 && n < 2 && r() < .6) { say(p, pick(HONKED), '#b45309'); n++; } } } } };
}
