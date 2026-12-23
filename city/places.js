/* Market Street landmarks, the burger restaurant and the Agent District offices.
   world.js reserves the lots (world.places); everything on them is built here.
   Lot-local coordinates: x across the lot, +z towards the road. */
import * as THREE from 'three';
import { Batch, M4, box, cyl, col, std, GRASS } from './world.js';
import { makePerson, animatePerson, sitLegs } from './people.js';
import * as T from './textures.js';

const F0 = .25, H = 3.8;                                   // walk-in floor and ceiling heights
const Z0 = -12, DOOR = 1.2;                                // back wall and half door width; width and front vary

export const FOOD = [
  { id: 'burger', emoji: '🍔', name: 'City Burger', price: 8, short: '+20% accel', desc: 'Double patty. Better acceleration for 60 s.', secs: 60, acc: 1.2, max: 1, eco: 1, food: true },
  { id: 'fries', emoji: '🍟', name: 'Fries', price: 4, short: '-20% fuel use', desc: 'A light bite. Uses 20% less fuel for 45 s.', secs: 45, acc: 1, max: 1, eco: .8, food: true },
  { id: 'meal', emoji: '🥤', name: 'Big Meal', price: 12, short: '+15% speed and accel', desc: 'Burger, fries and a drink. Lasts 90 s.', secs: 90, acc: 1.15, max: 1.15, eco: 1, food: true }
];

/* The agents: who sits where and what each one is skilled in. */
const AGENTS = {
  code: [['Byte', 'Python & backend', 'APIs, scripts, databases and fixing bugs.', ['Python', 'APIs', 'SQL']],
    ['Pixel', 'Web & frontend', 'Interfaces that are quick, responsive and accessible.', ['HTML', 'CSS', 'JavaScript']],
    ['Orbit', 'DevOps & cloud', 'Builds, deployments and keeping services running.', ['CI/CD', 'Docker', 'Cloud']]],
  data: [['Sigma', 'Statistics', 'Experiments, significance and honest numbers.', ['Testing', 'Inference']],
    ['Neuro', 'Machine learning', 'Training and evaluating models.', ['Models', 'Evaluation']],
    ['Lumen', 'Data visualisation', 'Charts and dashboards that tell the story.', ['Charts', 'Dashboards']]],
  design: [['Muse', 'UI / UX design', 'Flows, wireframes and design critique.', ['UX', 'Prototyping']],
    ['Inka', 'Branding & illustration', 'Logos, colour and artwork.', ['Brand', 'Art']],
    ['Quill', 'Writing & docs', 'Blog posts, documentation and clear copy.', ['Docs', 'Blog']]],
  research: [['Sage', 'Research & papers', 'Finding, reading and summarising literature.', ['Papers', 'Review']],
    ['Euler', 'Mathematics', 'Proofs, algorithms and problem solving.', ['Algorithms', 'Proofs']],
    ['Cipher', 'Cybersecurity', 'Threat modelling and hardening your apps.', ['Security', 'Audits']]],
  // block 2: [name, room, job, [], [shirt, skin, hair, hair style]]
  bpgo: [['Trend Analyzer', 'Marketing', 'Searches the internet for everything about an event.', [], ['#2f6f9f', '#c98e62', '#2a1a12', 'short']],
    ['Planner', 'Marketing', 'Turns the research into 4 different trip plans.', [], ['#d8dde6', '#f0c49a', '#7c2d1a', 'long']],
    ['Creator', 'Marketing', 'Estimates budget, reach and profit for each plan.', [], ['#4d8a4a', '#e0a878', '#15151c', 'short']],
    ['Improver', 'Marketing', 'Finds mistakes and sends faulty plans back to be redone.', [], ['#b5443a', '#f0c49a', '#c9942e', 'long']],
    ['Family guy', 'Meeting room', 'Judges plans: safety first, then comfort, on a family budget.', [], ['#4d8a4a', '#e0a878', '#3a2417', 'short']],
    ['Student', 'Meeting room', 'Judges plans: wants fun at a fair price.', [], ['#c9593b', '#c98e62', '#15151c', 'short']],
    ['Old tourist', 'Meeting room', 'Judges plans: wants comfort and easy access.', [], ['#8a7a5c', '#f0c49a', '#d9dce0', 'short']],
    ['Low-cost', 'Meeting room', 'Judges plans: watches every taka, rough travel is fine.', [], ['#6b7f3a', '#e0a878', '#7a4a22', 'pony']],
    ['Couple', 'Meeting room', 'Judges plans: wants luxury, comfort and privacy.', [], ['#93324f', '#f0c49a', '#2a1a12', 'long']],
    ['Agent capacity', 'Meeting room', 'Leads groups of 10 to 20 and asks if the trip can really be run.', [], ['#2b3650', '#c98e62', '#15151c', 'short']],
    ['Safety Officer', 'Trip Operations', 'Checks closures, weather, permits and hospitals, then says go, wait or stop.', [], ['#f6b73c', '#c98e62', '#15151c', 'short']],
    ['Cost Checker', 'Trip Operations', 'Replaces guessed costs with prices found online.', [], ['#d8dde6', '#e0a878', '#7a4a22', 'short']],
    ['Organizer', 'Trip Operations', 'Writes the schedule, booking checklist and backups.', [], ['#4d8a4a', '#f0c49a', '#2a1a12', 'long']],
    ['Content Writer', 'Sales and Content', 'Writes posts, a video script and the trip page in Bangla and English.', [], ['#93324f', '#c98e62', '#15151c', 'long']],
    ['Sales', 'Sales and Content', 'Writes answers to customer questions in Bangla and English.', [], ['#2f6f9f', '#f0c49a', '#7c2d1a', 'short']],
    ['Honesty Checker', 'Sales and Content', 'Sends back any promise the trip cannot keep.', [], ['#2b3650', '#e0a878', '#d9dce0', 'short']]],
  studio: [['News', 'Research', 'Gathers data from news, newspapers, TV sites and documents.', [], ['#2f6f9f', '#c98e62', '#2a1a12', 'short']],
    ['Social', 'Research', 'Gathers data from social media.', [], ['#93324f', '#f0c49a', '#7c2d1a', 'long']],
    ['Web', 'Research', 'Gathers data from websites and archives.', [], ['#4d8a4a', '#e0a878', '#15151c', 'short']],
    ['Reddit', 'Research', 'Gathers data from Reddit.', [], ['#c9593b', '#f0c49a', '#c9942e', 'short']],
    ['Cleaner', 'Data cleaning', 'Removes duplicates and junk from the data.', [], ['#d8dde6', '#e0a878', '#3a2417', 'short']],
    ['Organizer', 'Data cleaning', 'Puts the data in order.', [], ['#2b3650', '#c98e62', '#15151c', 'long']],
    ['Data types', 'Data cleaning', 'Sorts the data by type, so each item gets a unique ID.', [], ['#6b7f3a', '#f0c49a', '#d9dce0', 'short']],
    ['Recovery', 'Data cleaning', 'Reports lost or empty data and tries to get it back.', [], ['#f6b73c', '#c98e62', '#7a4a22', 'short']],
    ['Finance', 'Analytics', 'Says whether it is financially sound, with a mark out of 10.', [], ['#2f6f9f', '#e0a878', '#15151c', 'short']],
    ['Risk', 'Analytics', 'Weighs the risks, with a mark out of 10.', [], ['#b5443a', '#f0c49a', '#2a1a12', 'long']],
    ['Quant', 'Analytics', 'Works through the numbers, with a mark out of 10.', [], ['#4d8a4a', '#c98e62', '#c9942e', 'short']],
    ['Banker', 'Analytics', 'Judges valuation and loan difficulty, with a mark out of 10.', [], ['#2b3650', '#e0a878', '#d9dce0', 'short']]]
};
const LOOKS = [['#2f6fd6', '#c68863', '#2a1b12', 'short'], ['#ec4899', '#f1c7a6', '#8b3a1a', 'long'], ['#3fa34d', '#7a4b2c', '#111111', 'bun'], ['#f08a24', '#e0ac85', '#d9b26a', 'pony']];

/* Walk-in designs: colours, sign and accent. Roof and furniture are below. */
const DESIGN = {
  code: { wall: '#465370', trim: '#151a24', floor: '#56617a', accent: '#3b82f6', sign: 'CODE LAB' },
  data: { wall: '#eef2f5', trim: '#0e7490', floor: '#d9e2e8', accent: '#06b6d4', sign: 'DATA OBSERVATORY' },
  design: { wall: '#d9805a', trim: '#7a3f2a', floor: '#dcae74', accent: '#f4c430', sign: 'DESIGN STUDIO' },
  research: { wall: '#e8dcc0', trim: '#2f5d46', floor: '#9b7048', accent: '#2f5d46', sign: 'RESEARCH LIBRARY' },
  burgers: { wall: '#f6f4ef', trim: '#d62828', floor: '#e9d8bd', accent: '#d62828', sign: 'BURGERS' },
  // hx = half width, z1 = front wall: the two halls of block 2 each take half a block
  bpgo: { wall: '#f4efe4', trim: '#d9822b', floor: '#c9a06c', accent: '#d9822b', sign: 'BACKPACKERGO', hx: 18, z1: 5 },
  studio: { wall: '#dfe8ee', trim: '#2b3650', floor: '#9fb0c0', accent: '#2f6f9f', sign: 'ANALYTICS STUDIO', hx: 18, z1: 5 },
  // Market Street: up = total height of the block above the walk-in ground floor
  hospital: { wall: '#f4f4f2', trim: '#9aa7b4', floor: '#dfe8ee', accent: '#1d6fd1', sign: '✚ HOSPITAL', up: 10, icon: '🏥' },
  bank: { wall: '#f4f4f2', trim: '#8a7a4a', floor: '#d9d2c0', accent: '#d9a300', sign: 'BANK', hx: 7, up: 9, icon: '🏦' },
  market: { wall: '#e9ece6', trim: '#2b2f36', floor: '#cfd3d8', accent: '#d62828', sign: 'SUPER MARKET', up: 6, icon: '🛒' },
  barber: { wall: '#e7ddd0', trim: '#3a2f2a', floor: '#8a6a4a', accent: '#111827', sign: 'BARBER SHOP', hx: 5.5, up: 4.4, icon: '💈' },
  police: { wall: '#eef1f6', trim: '#1d4ed8', floor: '#aeb8c6', accent: '#1d4ed8', sign: 'POLICE', hx: 7, up: 6.5, icon: '👮' }
};

/* Exterior-only landmarks: [width, height, depth, wall, roof trim, sign, sign colour] */
const LANDMARK = {
  hotel: [13, 14, 10, '#f3ead8', '#7a5236', 'HOTEL', '#4a2c1a'],
  flowers: [9, 4.4, 8, '#fbfaf7', '#2f8fbf', 'FLOWERS', '#2f8fbf']
};

export function createPlaces(scene, world) {
  const S = new Batch(), root = new THREE.Group(); scene.add(root);
  const glass = std('pl-glass', { color: '#7aa7d6', roughness: .15, metalness: .3 });
  const clear = std('pl-clear', { color: '#cfe9f2', roughness: .05, transparent: true, opacity: .25, depthWrite: false });
  const panel = std('pl-panel', { color: '#fff3d6', emissive: '#ffe2ad', emissiveIntensity: .8 });
  const screen = std('pl-screen', { color: '#0b1220', emissive: '#5ab0ff', emissiveIntensity: .8 });
  const white = col('#fbfaf7'), dark = col('#2b2f36'), wood = col('#a8743f'), grey = col('#a8acb1'), green = col('#4f9a3a', { flatShading: true });
  const nightMats = [panel], rooms = [], chairs = [], folks = [], agents = [];

  /* sign plate with glowing text */
  const sign = (parent, text, color, w, x, y, z) => {
    const t = T.signTex(text, color, false), m = std('pl-s' + text, { map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .2 });
    if (!nightMats.includes(m)) nightMats.push(m);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 112 / 512), m); p.position.set(x, y, z); parent.add(p);
  };
  const kit = lot => {
    const sg = lot.b > 0 ? 1 : -1;
    const W = (x, z) => ({ x: lot.ox + x * sg, z: lot.oz + z * sg });
    const L = (x, z) => ({ x: (x - lot.ox) * sg, z: (z - lot.oz) * sg });
    const add = (mat, geo, x, y, z, ry = 0, rx = 0, rz = 0) => S.add(mat, geo, lot.M.clone().multiply(M4(x, y, z, ry, rx, rz)));
    const grp = new THREE.Group(); grp.matrixAutoUpdate = false; grp.matrix.copy(lot.M); root.add(grp);
    const solid = (x0, z0, x1, z1) => { const a = W(x0, z0), b = W(x1, z1); return world.obstacles.box(Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z)); };
    return { lot, W, L, add, grp, solid, heading: (dx, dz) => Math.atan2(-dx * sg, -dz * sg) };
  };
  const roofUnits = (add, w, y, z) => { for (const x of [-w / 4, w / 4]) { add(white, box(1.6, 1, 1.6), x, y + .5, z); add(dark, cyl(.55, .55, .06, 12), x, y + 1.03, z); } };

  /* ---------- exterior landmarks ---------- */
  function landmark(kind, lot) {
    const [w, h, d, wall, trim, text, sc] = LANDMARK[kind], k = kit(lot), { add, grp } = k, zc = -1 - d / 2, top = GRASS + h;
    add(col('#c9c9c4'), box(20, .05, 19), 0, GRASS + .02, -3);
    add(col(wall), box(w, h, d), 0, GRASS + h / 2, zc);
    add(col(trim), box(w + .4, .5, d + .4), 0, top + .25, zc);
    for (let y = 2.6; y < h - 1; y += 2.8) for (let x = -w / 2 + 1.6; x <= w / 2 - 1.5; x += 2.4) add(glass, box(1.5, 1.6, .12), x, GRASS + y + 1.6, -1);
    for (const x of [-w / 4 - .5, w / 4 + .5]) add(glass, box(w / 4 + .6, 2.2, .12), x, GRASS + 1.3, -1);
    add(dark, box(1.5, 2.5, .14), 0, GRASS + 1.25, -1);
    add(col(trim), box(w * .8, .18, 1.2), 0, GRASS + 2.9, -.45);
    sign(grp, text, sc, Math.min(w * .75, 9), 0, GRASS + (h > 5 ? h - .5 : h + 1), -.85);
    roofUnits(add, w, top + .5, zc - 1);
    if (kind === 'hotel') for (let y = 5.4; y < h - 1; y += 2.8) add(col('#7a5236'), box(w * .9, .12, .8), 0, GRASS + y, -.65);
    if (kind === 'flowers') { add(std('pl-aw', { map: T.awningTex('#2f8fbf') }), box(w, .12, 1.6), 0, GRASS + 3.1, -.3, 0, .35); for (let i = 0; i < 8; i++) { const x = -3.8 + i * 1.08; if (Math.abs(x) < 1) continue; add(col('#c2603a'), box(.5, .4, .5), x, GRASS + .2, 0); add(col(['#ec4899', '#f4c430', '#e8483b', '#8b5cf6'][i % 4]), new THREE.IcosahedronGeometry(.34, 0), x, GRASS + .65, 0); } }
    k.solid(-w / 2, -1 - d, w / 2, -.9);
    const hw = Math.min(w / 2, 8);
    garage(k, lot, text, hw, -1, col(wall), col(trim));
    { const p = k.W(0, .4); doors.push({ x: p.x, z: p.z, title: text.replace('✚ ', ''), body: 'Welcome. Take a seat in the lounge while you wait.' }); }
  }

  /* a garage on the inner side of a building: the door rolls up when a car comes near */
  const garages = [], doors = [];
  function garage(k, lot, name, hx, z1, wall, trim) {
    const sg = lot.b > 0 ? 1 : -1, a = Math.sign(lot.ox - Math.round(lot.ox / 58) * 58), s = a ? -a * sg : 1;   // towards the block's middle
    const w = a ? Math.min(3, 10.95 - hx) : 3, mid = s * (hx + w / 2), D = 7, H = 3;
    const obox = (x0, z0, x1, z3) => { const p = k.W(x0, z0), q = k.W(x1, z3); return world.obstacles.box(Math.min(p.x, q.x), Math.min(p.z, q.z), Math.max(p.x, q.x), Math.max(p.z, q.z)); };
    k.add(col('#9a9c9f'), box(w, .04, D + 8), mid, GRASS + .03, z1 - D / 2 + 4);
    k.add(wall, box(w, H, .15), mid, H / 2, z1 - D); obox(mid - w / 2, z1 - D - .1, mid + w / 2, z1 - D + .1);
    k.add(wall, box(.12, H, D), s * (hx + w), H / 2, z1 - D / 2); obox(s * (hx + w) - .06, z1 - D, s * (hx + w) + .06, z1);
    k.add(trim, box(w + .2, .25, D + .2), mid, H + .12, z1 - D / 2);
    k.add(trim, box(w, .4, .2), mid, H - .2, z1);
    const door = new THREE.Mesh(box(w - .1, H - .4, .08), std('pl-garage', { map: T.garageTex(), roughness: .6 })); door.position.set(mid, GRASS + (H - .4) / 2, z1); k.grp.add(door);
    const ob = obox(mid - w / 2, z1 - .1, mid + w / 2, z1 + .1), c = k.W(mid, z1), i0 = k.W(mid - w / 2, z1 - D), i1 = k.W(mid + w / 2, z1 - .5);
    const g = { name, door, gh: H - .4, t: 0, x: c.x, z: c.z, bay: { x0: Math.min(i0.x, i1.x), x1: Math.max(i0.x, i1.x), z0: Math.min(i0.z, i1.z), z1: Math.max(i0.z, i1.z) } };
    ob.door = g; garages.push(g);
  }

  /* ---------- walk-in buildings: the four offices and the restaurant ---------- */
  function walkIn(kind, lot, title) {
    const D = DESIGN[kind], k = kit(lot), { add, grp, W } = k;
    const wall = col(D.wall), trim = col(D.trim), accent = col(D.accent);
    const obs = [], solid = (x0, z0, x1, z1) => obs.push({ x0, z0, x1, z1 });
    const hx = D.hx || 8, z1 = D.z1 ?? -1, depth = z1 - Z0, mz = (Z0 + z1) / 2, hall = D.z1 != null;
    const room = { kind, title, hx, z1, z0: Z0, ...k, obs, agents: [], lounge: [], icon: W(0, -6), counter: null };
    rooms.push(room);
    room.icon.emoji = D.icon;

    add(col('#c9c9c4'), box(2 * hx + (hall ? 2 : 4), .05, depth + (hall ? 2 : 8)), 0, GRASS + .02, hall ? mz : -3);
    add(col(D.floor), box(2 * hx, .08, depth), 0, F0 - .04, mz);
    add(wall, box(2 * hx + .2, H, .25), 0, H / 2, Z0); solid(-hx, Z0 - .2, hx, Z0 + .2);
    for (const s of [-1, 1]) {
      add(wall, box(.25, H, depth), s * hx, H / 2, mz); solid(s * hx - .2, Z0, s * hx + .2, z1);
      for (let z = Z0 + 3.2; z < z1 - 1.5; z += 5) add(glass, box(.32, 1.5, 2.6), s * hx, 2.1, z);
      add(clear, box(hx - DOOR, 3, .08), s * (hx + DOOR) / 2, F0 + 1.5, z1);
      add(trim, box(.16, 3.1, .25), s * DOOR, F0 + 1.55, z1); add(trim, box(.2, H, .3), s * hx, H / 2, z1);
      for (let x = 3.5; x < hx - 1; x += 2.3) add(trim, box(.08, 3, .12), s * x, F0 + 1.5, z1);
    }
    solid(-hx, z1 - .15, -DOOR, z1 + .15); solid(DOOR, z1 - .15, hx, z1 + .15);
    add(trim, box(2 * hx + .4, .65, .35), 0, H - .3, z1);
    add(wall, box(2 * hx + .6, .3, depth + .4), 0, H + .1, mz);                          // ceiling
    add(std('pl-ceil', { color: '#e8e8e4', emissive: '#e8e8e4', emissiveIntensity: .35 }), box(2 * hx - .3, .02, depth - .3), 0, H - .06, mz);
    const px = Math.floor((hx - 2) / 4.5) * 4.5;
    for (let x = -px; x <= px; x += 4.5) for (let z = Z0 + 3; z < z1 - 2; z += 5) add(panel, box(1.8, .04, .7), x, H - .09, z);
    sign(grp, D.sign, D.accent, hall ? 10 : Math.min(7, hx * 1.3), 0, H + .75, z1 + .25);
    add(accent, box(3, .1, 1.3), 0, 3.15, z1 + .65, 0, .2);
    for (const s of [-1, 1]) { const x = s * (hx - 1.2), z = z1 + (hall ? .55 : 1.4); add(col('#c2603a'), box(.7, .55, .7), x, GRASS + .27, z); add(green, new THREE.IcosahedronGeometry(.55, 0), x, GRASS + 1, z); const p = W(x, z); world.obstacles.circle(p.x, p.z, .5); }

    /* helpers */
    const person = (look, x, y, z, dx, dz) => { const p = makePerson(look), w = W(x, z); p.position.set(w.x, y, w.z); p.rotation.y = k.heading(dx, dz); root.add(p); return p; };
    const chair = (x, z, dx, dz) => {   // dx,dz: direction the sitter faces
      const ry = Math.atan2(dx, dz), w = W(x, z), ap = W(x - dx * .7, z - dz * .7);
      add(trim, box(.46, .06, .46), x, F0 + .45, z, ry); add(dark, cyl(.04, .04, .45, 6), x, F0 + .22, z); add(trim, box(.46, .5, .05), x - dx * .22, F0 + .72, z - dz * .22, ry);
      const ch = { x: w.x, z: w.z, ry: k.heading(dx, dz), y: F0 + .48, chair: true, ap, taken: null }; chairs.push(ch); return ch;
    };
    const seat = (x, z, dx, dz) => room.lounge.push({ x, z, dx, dz, sit: true, ch: chair(x, z, dx, dz) });
    const coffeeTable = (x, z) => {
      add(white, cyl(.6, .6, .06, 16), x, F0 + .76, z); add(dark, cyl(.06, .06, .74, 6), x, F0 + .38, z);
      for (const s of [-1, 1]) seat(x + s * .95, z, -s, 0);
      solid(x - .55, z - .55, x + .55, z + .55);
    };
    let n = 0;
    const agent = (x, z, dx, dz, pose) => {
      const [name, skill, blurb, tags, look] = AGENTS[kind][n], [shirt, skin, hair, style] = look || LOOKS[(n + kind.length) % LOOKS.length]; n++;
      const sit = pose === 'sit', g = person({ shirt, skin, hair, style, pants: '#2b2f36' }, x, sit ? F0 + .48 - .72 : F0, z, dx, dz);
      if (sit) sitLegs(g);
      const tag = T.labelSprite(hall ? name : name + ' · ' + skill, D.accent); tag.material.depthTest = true; tag.scale.set(hall ? 1.7 : 2.6, hall ? .43 : .65, 1); tag.position.y = 2.2; g.add(tag);
      const w = W(x, z), a = { name, skill, blurb, g, tag, sit, x: w.x, z: w.z, home: { x, z, dx, dz, sit }, info: { title: name, sub: (hall ? skill : skill + ' agent') + ' · ' + D.sign, body: blurb, tags, stats: [], links: [], sector: { name: 'Agent District', color: D.accent }, tip: 'Walk away to end the chat. Press J to give this office a task.' } };
      agents.push(a); room.agents.push(a);
    };
    const desk = (x, z) => {   // a desk facing the back wall with two monitors and a seated agent
      add(wood, box(2.4, .07, .9), x, F0 + .76, z); for (const s of [-1, 1]) add(dark, box(.06, .74, .8), x + s * 1.1, F0 + .37, z);
      for (const s of [-1, 1]) { add(dark, box(.86, .54, .05), x + s * .46, F0 + 1.25, z - .25, -s * .2); add(screen, box(.78, .46, .02), x + s * .46, F0 + 1.25, z - .21, -s * .2); }
      add(dark, box(.55, .03, .18), x, F0 + .81, z + .2);
      chair(x, z + .85, 0, -1).taken = true; agent(x, z + .85, 0, -1, 'sit');
      solid(x - 1.2, z - .45, x + 1.2, z + 1.1);
    };
    const shelf = (x, z, w) => {
      add(trim, box(w, 2.6, .4), x, F0 + 1.3, z);
      for (let r = 0; r < 4; r++) for (let i = 0; i < w / .28 - 1; i++) add(col(['#e8483b', '#2f6fd6', '#f4c430', '#3fa34d', '#8b5cf6', '#f2f2f2'][(r * 5 + i) % 6]), box(.2, .42, .1), x - w / 2 + .3 + i * .28, F0 + .42 + r * .62, z + .22);
      solid(x - w / 2, z - .25, x + w / 2, z + .3);
    };
    const roof = H + .25;

    if (kind === 'code') {
      add(std('pl-tower', { color: '#1f2734', roughness: .2, metalness: .5 }), box(13, 6, 8), 0, roof + 3, -6.8);
      for (let y = 1; y < 6; y += 1.5) add(accent, box(13.1, .12, 8.1), 0, roof + y, -6.8);
      add(white, new THREE.SphereGeometry(1.4, 12, 6, 0, Math.PI * 2, 0, 1.1), 3.5, roof + 7.3, -7, 0, 2.6); add(dark, cyl(.1, .1, 1.2, 6), 3.5, roof + 6.5, -7); roofUnits(add, 9, roof + 6, -5);
      desk(-4.8, -7.2); desk(0, -7.2); desk(4.8, -7.2);
      for (const x of [-6.3, -4.9, 4.9, 6.3]) { add(dark, box(1.1, 2.6, .7), x, F0 + 1.3, -11.4); for (let i = 0; i < 9; i++) add(i % 3 ? screen : accent, box(.7, .05, .02), x, F0 + .35 + i * .26, -11.04); solid(x - .6, -12, x + .6, -11); }
      sign(grp, '> ship it_', '#111827', 3.6, 0, 2.5, -11.85);
    } else if (kind === 'data') {
      add(wall, cyl(5.6, 5.6, 1.6, 24), 0, roof + .8, -6.5); add(glass, cyl(5.7, 5.7, .7, 24), 0, roof + .8, -6.5);
      add(accent, new THREE.SphereGeometry(5, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0, roof + 1.6, -6.5); add(dark, box(.6, .3, 5.2), 0, roof + 5.2, -4.8, 0, .6); add(white, cyl(.45, .45, 3, 10), 0, roof + 5.8, -5.3, 0, .9);
      add(dark, cyl(1.5, 1.2, .9, 16), 0, F0 + .45, -5.2); add(screen, cyl(1.45, 1.45, .04, 16), 0, F0 + .93, -5.2); solid(-1.5, -6.7, 1.5, -3.7);
      [.5, .9, .7, 1.3, 1.1].forEach((h, i) => add(std('pl-bar', { color: '#06b6d4', emissive: '#06b6d4', emissiveIntensity: .7 }), box(.28, h, .28), -.9 + i * .45, F0 + .95 + h / 2, -5.2));
      desk(-4.8, -8.6); desk(4.8, -8.6);
      for (const [x, c] of [[-3.2, '#06b6d4'], [0, '#8b5cf6'], [3.2, '#f4c430']]) { add(white, box(2.6, 1.7, .08), x, 2.2, -11.83); for (let i = 0; i < 6; i++) add(col(c), box(.26, .3 + (i * 7 % 5) * .22, .04), x - .9 + i * .36, 1.55 + (.3 + (i * 7 % 5) * .22) / 2, -11.76); }
      agent(0, -10.6, 0, 1);
    } else if (kind === 'design') {
      for (const x of [-5.3, 0, 5.3]) { const g = cyl(1, 1, 1, 3); g.rotateZ(Math.PI / 2); g.rotateX(-Math.PI / 2); g.rotateY(Math.PI / 2); add(trim, g, x, roof + 1, -6.5, 0, 0, 0); S.add(glass, box(.1, 2, 10.6), lot.M.clone().multiply(M4(x - 2.4, roof + 1, -6.5))); }
      const table = x => { add(white, box(1.9, .07, 1.1), x, F0 + 1, -7.4, 0, .28); for (const s of [-1, 1]) add(dark, box(.07, .95, .07), x + s * .85, F0 + .48, -7.4); add(accent, box(.9, .02, .5), x, F0 + 1.06, -7.35, 0, .28); solid(x - 1, -8, x + 1, -6.8); };
      table(-4.5); agent(-4.5, -6.2, 0, -1); table(4.5); agent(4.5, -6.2, 0, -1);
      for (let i = 0; i < 12; i++) add(col(['#e8483b', '#2f6fd6', '#f4c430', '#3fa34d', '#8b5cf6', '#ec4899'][i % 6]), box(.9, .7, .05), -2.6 + (i % 4) * 1.15, 1.5 + Math.floor(i / 4) * .8, -11.84);
      add(wood, box(.08, 1.9, .08), 1.2, F0 + .95, -9.4, 0, -.1); add(white, box(1.3, 1, .06), 1.2, F0 + 1.45, -9.3, 0, -.1); add(accent, new THREE.CircleGeometry(.3, 12), 1.2, F0 + 1.5, -9.24, 0, -.1); solid(.5, -9.6, 1.9, -9.1);
      agent(0, -9.3, 1, 0);
      add(col('#5f9e92'), box(.9, .45, 3), -7.3, F0 + .25, -9.5); add(col('#5f9e92'), box(.25, .6, 3), -7.7, F0 + .7, -9.5); solid(-8, -11, -6.8, -8);
    } else if (kind === 'research') {
      add(wall, box(16.6, .9, 11.4), 0, roof + .45, -6.5);
      { const g = cyl(1, 1, 1, 3); g.rotateX(Math.PI / 2); g.rotateZ(Math.PI); S.add(trim, g, lot.M.clone().multiply(M4(0, roof + 2, -6.5, 0, 0, 0, 9, 1.6, 11))); }
      for (const x of [-7.3, -4.4, -2, 2, 4.4, 7.3]) { add(white, cyl(.28, .32, H, 10), x, H / 2, .1); const p = W(x, .1); world.obstacles.circle(p.x, p.z, .35); }
      shelf(-4.2, -11.6, 7); shelf(4.2, -11.6, 7);
      add(wood, box(6, .09, 1.4), 0, F0 + .78, -6.4); for (const s of [-1, 1]) add(dark, box(.1, .74, 1.2), s * 2.8, F0 + .37, -6.4); solid(-3.1, -7.1, 3.1, -5.7);
      for (const x of [-1.8, 1.8]) { add(dark, cyl(.03, .03, .45, 6), x, F0 + 1.05, -6.4); add(panel, cyl(.12, .22, .18, 10), x, F0 + 1.32, -6.4); add(white, box(.6, .04, .42), x + .5, F0 + .85, -6.2, .3); }
      chair(-1.5, -5.3, 0, -1).taken = true; agent(-1.5, -5.3, 0, -1, 'sit'); chair(1.5, -7.5, 0, 1).taken = true; agent(1.5, -7.5, 0, 1, 'sit');
      agent(5.8, -9.8, 0, 1); chair(1.5, -5.3, 0, -1); chair(-1.5, -7.5, 0, 1);
    } else if (kind === 'bpgo' || kind === 'studio') {
      /* the floor plans come from a tile grid: tx across, ty from the back wall towards the door */
      const bp = kind === 'bpgo';
      const X = tx => tx - (bp ? 16.5 : 18), Z = ty => Z0 + ty * (bp ? 17 / 16 : 17 / 25);
      const low = (dir, a, b, line, c) => {   // waist-high partition with a white cap
        const [x0, x1, z0, z1] = dir === 'x' ? [X(a), X(b), Z(line) - .1, Z(line) + .1] : [X(line) - .1, X(line) + .1, Z(a), Z(b)];
        add(col(c), box(x1 - x0, 1, z1 - z0), (x0 + x1) / 2, F0 + .5, (z0 + z1) / 2);
        add(white, box(x1 - x0 + .04, .08, z1 - z0 + .04), (x0 + x1) / 2, F0 + 1.04, (z0 + z1) / 2);
        solid(x0, z0, x1, z1);
      };
      const rug = (x0, x1, y0, y1, c) => add(col(c), box(X(x1) - X(x0), .02, Z(y1) - Z(y0)), (X(x0) + X(x1)) / 2, F0 + .01, (Z(y0) + Z(y1)) / 2);
      const spare = (x, z) => { add(wood, box(2.4, .07, .9), x, F0 + .76, z); for (const s of [-1, 1]) add(dark, box(.06, .74, .8), x + s * 1.1, F0 + .37, z); solid(x - 1.2, z - .45, x + 1.2, z + .45); };
      const sofa = (x, z, w, c) => { for (const s of [-1, 0, 1]) room.lounge.push({ x: x + s * w / 3, z, dx: 0, dz: -1, sit: true }); add(col(c), box(w, .45, .9), x, F0 + .25, z); add(col(c), box(w, .6, .25), x, F0 + .7, z + .4); solid(x - w / 2, z - .45, x + w / 2, z + .55); };
      const bag = (x, z, c) => { add(col(c, { flatShading: true }), new THREE.IcosahedronGeometry(.6, 1), x, F0 + .3, z); solid(x - .45, z - .45, x + .45, z + .45); };
      const counter = (x, z) => {
        add(col('#8a5a36'), box(5.4, 1.05, .8), x, F0 + .52, z); add(white, box(5.6, .07, .95), x, F0 + 1.09, z);
        add(grey, box(.9, .55, .5), x - 1.6, F0 + 1.4, z); add(col('#c0392b'), box(.92, .1, .52), x - 1.6, F0 + 1.73, z);
        for (const [i, c] of ['#d9822b', '#93324f', '#f6b73c'].entries()) add(col(c), box(.45, .22, .45), x + .4 + i * .7, F0 + 1.23, z);
        solid(x - 2.7, z - .4, x + 2.7, z + .4);
      };
      const by = H + .25;

      if (bp) {
        rug(.3, 12, 0, 10, '#c98f5a'); rug(12, 24, 0, 10, '#a9b4bf'); rug(.3, 12, 10, 16, '#b9a78f'); rug(12, 24, 10, 16, '#c9b6bd'); rug(24, 33, 0, 16, '#b98a63');
        for (const [tx, ty] of [[3, 2.2], [8.2, 2.2], [3, 6.3], [8.2, 6.3]]) desk(X(tx), Z(ty));
        // meeting room: an L-shaped table with the six judges around it and the score screen behind
        add(wood, box(7.2, .08, 1.3), X(19.6), F0 + .76, Z(3.5)); add(wood, box(1.3, .08, 6.6), X(15.3), F0 + .76, Z(6));
        for (const [tx, ty] of [[16.6, 3.5], [22.4, 3.5], [15.3, 8.6]]) add(dark, box(.14, .74, .14), X(tx), F0 + .37, Z(ty));
        solid(X(16), Z(3.5) - .65, X(23.2), Z(3.5) + .65); solid(X(15.3) - .65, Z(2.8), X(15.3) + .65, Z(9.2));
        for (const ty of [8, 5.2, 2.4]) { chair(X(13.7), Z(ty), 1, 0).taken = true; agent(X(13.7), Z(ty), 1, 0, 'sit'); }
        for (const tx of [16.6, 19.4, 22.3]) { chair(X(tx), Z(1.6), 0, 1).taken = true; agent(X(tx), Z(1.6), 0, 1, 'sit'); }
        add(dark, box(5.4, 1.3, .08), X(19.4), 2.9, Z0 + .18); [1, .7, .85, .55].forEach((v, i) => add(screen, box(.7, v, .03), X(17.6) + i * 1.2, 2.35 + v / 2, Z0 + .24));
        for (const tx of [2.5, 5.8, 9.1, 14.5, 17.8, 21.1]) desk(X(tx), Z(11.8));
        for (const [dir, a, b, line, c] of [['y', 0, 7.4, 12, '#dcd6a4'], ['y', 9.2, 10, 12, '#dcd6a4'], ['x', 0, 10.2, 10, '#b9d3b0'], ['x', 11.6, 12, 10, '#b9d3b0'], ['x', 12, 22.2, 10, '#e3b9a6'], ['x', 23.6, 24, 10, '#e3b9a6'],
          ['y', 10, 11, 12, '#e3b9a6'], ['y', 12, 16, 12, '#e3b9a6'], ['y', 0, 5, 24, '#cfe0d6'], ['y', 7, 12.6, 24, '#cfe0d6'], ['y', 14, 16, 24, '#cfe0d6']]) low(dir, a, b, line, c);
        counter(X(28.6), Z(1.2)); coffeeTable(X(26.6), Z(5.8)); coffeeTable(X(30.6), Z(5.8));
        sofa(X(27.3), Z(11), 3.6, '#2f6f9f'); bag(X(30.6), Z(11), '#d9822b'); bag(X(32), Z(12.8), '#4d8a4a'); bag(X(30.2), Z(14.3), '#b5443a');
        shelf(X(10.9), Z0 + .4, 1.6);
        sign(grp, 'MARKETING', '#2f6f9f', 4, X(5), 3, Z0 + .2); sign(grp, 'MEETING ROOM', '#8a7a2c', 4, X(13.9), 3, Z0 + .2); sign(grp, 'CAFÉ & LOUNGE', '#6b4226', 4, X(28.6), 3, Z0 + .2);
        sign(grp, 'TRIP OPERATIONS', '#4d8a4a', 2.4, X(5.8), 3.3, Z(10)); sign(grp, 'SALES & CONTENT', '#93324f', 2.4, X(17.8), 3.3, Z(10));
        // roof: a giant backpack
        add(col('#d9822b'), box(5, 4, 2.6), 0, by + 2, -4); add(col('#b96a1c'), box(5.2, 1.1, 2.8), 0, by + 4.3, -4); add(col('#f6b73c'), box(3.2, 1.7, .5), 0, by + 1.3, -2.55);
        for (const s of [-1, 1]) add(dark, box(.45, 3.6, .12), s * 1.7, by + 2.2, -2.66);
        add(dark, new THREE.TorusGeometry(.8, .16, 6, 12, Math.PI), 0, by + 4.85, -4);
      } else {
        rug(.3, 12, 0, 9, '#c98f5a'); rug(12, 24, 0, 9, '#a9b4bf'); rug(24, 35.7, 0, 9, '#c9b6bd'); rug(.3, 35.7, 9, 15, '#b9a78f'); rug(.3, 12, 15, 25, '#9fb6c8'); rug(12, 23, 15, 25, '#b98a63'); rug(23, 35.7, 15, 25, '#c2a1a1');
        for (const [tx, ty] of [[3, 2], [8.4, 2], [3, 5.6], [8.4, 5.6], [15, 2], [20.4, 2], [15, 5.6], [20.4, 5.6], [27, 2], [32.4, 2], [27, 5.6], [32.4, 5.6]]) desk(X(tx), Z(ty));
        for (const tx of [2.2, 6, 9.8, 14.2, 18, 21.8, 27, 32.4]) spare(X(tx), Z(11));   // desks for departments still to come
        for (const x of [12, 24]) { low('y', 0, 7.4, x, '#dcd6a4'); low('y', 9, 13.4, x, '#cfe0d6'); }
        for (const x of [0, 12, 24]) { low('x', x + .2, x + 10.4, 9, '#b9d3b0'); low('x', x + 11.8, x + 12, 9, '#b9d3b0'); }
        for (const [a, b] of [[.2, 10.4], [11.8, 21.4], [22.8, 34.4], [35.6, 35.8]]) low('x', a, b, 15, '#e3b9a6');
        for (const ty of [18.6, 22]) sofa(X(3.6), Z(ty), 3.6, '#2f6f9f');
        bag(X(8), Z(20), '#d9822b'); bag(X(9.5), Z(23), '#4d8a4a');
        counter(X(13.6), Z(17)); coffeeTable(X(13), Z(21.4)); coffeeTable(X(22), Z(21.4));
        for (const tx of [26, 29.8, 33.4]) for (const ty of [18.6, 22.6]) coffeeTable(X(tx), Z(ty));
        add(dark, box(5.4, 1.3, .08), X(29.7), 2.2, Z0 + .18); [.9, .6, 1, .75].forEach((v, i) => add(screen, box(.7, v, .03), X(27.9) + i * 1.2, 1.65 + v / 2, Z0 + .24));
        sign(grp, 'RESEARCH', '#2f6f9f', 4, X(6), 3.25, Z0 + .2); sign(grp, 'DATA CLEANING', '#4d8a4a', 4, X(18), 3.25, Z0 + .2); sign(grp, 'ANALYTICS', '#93324f', 4, X(29.7), 3.25, Z0 + .2);
        // roof: a bar chart over a glass band
        add(glass, box(16, 1.6, 7), 0, by + .8, -5); add(trim, box(16.4, .25, 7.4), 0, by + 1.7, -5);
        [1.4, 2.6, 2, 3.8, 4.6].forEach((v, i) => add(col(['#2f6f9f', '#4d8a4a', '#f6b73c', '#b5443a', '#2f6f9f'][i]), box(1.6, v, 1.6), -5 + i * 2.5, by + 1.8 + v / 2, -5));
      }
    } else if (D.up) {
      /* the storeys above keep the landmark's old outline */
      const top = Math.max(D.up, H + .4), over = top - H - .25;
      if (over > .5) {
        add(wall, box(2 * hx, over, depth), 0, H + .25 + over / 2, mz);
        for (let y = H + 1.4; y < top - 1.4; y += 2.4) for (let x = -hx + 1.6; x <= hx - 1.5; x += 2.4) add(glass, box(1.4, 1.4, .12), x, y, z1 + .02);
      }
      add(trim, box(2 * hx + .4, .4, depth + .4), 0, top + .2, mz);
      roofUnits(add, 2 * hx - 2, top + .4, mz - 2);
      const staff = (x, z, dx, dz, shirt, i) => { const g = person({ shirt, pants: '#2b2f36', skin: ['#e0ac85', '#c68863', '#f1c7a6'][i % 3], hair: ['#2a1b12', '#8b3a1a', '#111111'][i % 3], style: i % 2 ? 'long' : 'short' }, x, F0, z, dx, dz); folks.push({ g, t: i * 2 }); };
      const seated = (x, z, dx, dz, i) => { const ch = chair(x, z, dx, dz), g = person({ shirt: LOOKS[i % 4][0], skin: LOOKS[i % 4][1], hair: LOOKS[i % 4][2], style: LOOKS[i % 4][3], pants: '#3b5b8c' }, x, F0 + .48 - .72, z, dx, dz); animatePerson(g, 0, 0, { armL: .4, armR: .5 }); sitLegs(g); ch.taken = g; };
      const block = (mat, x, y, z, w, h, d) => { add(mat, box(w, h, d), x, y, z); solid(x - w / 2, z - d / 2, x + w / 2, z + d / 2); };
      const board = (text, x, y, c = D.accent, w = 3.4) => sign(grp, text, c, w, x, y, Z0 + .2);
      if (kind === 'hospital') {
        for (const [i, x] of [-5.6, -2, 1.6, 5.2].entries()) {   // ward beds along the back wall
          block(white, x, F0 + .55, -10.3, 1.5, .3, 2.6); add(grey, box(1.4, .5, 2.4), x, F0 + .25, -10.3); add(col('#9fd0e8'), box(1.52, .08, 1.7), x, F0 + .74, -9.9); add(white, box(.9, .16, .5), x, F0 + .78, -11.3);
          if (i % 2 === 0) add(col(['#e0ac85', '#c68863'][i / 2]), new THREE.IcosahedronGeometry(.22, 1), x, F0 + .95, -11.25);
          add(col('#9fd0e8'), box(.08, 1.8, 2.2), x + 1.5, F0 + 1.1, -10.6);
          add(dark, box(.06, 1.6, .06), x - .95, F0 + .8, -11.2); add(screen, box(.4, .3, .05), x - .95, F0 + 1.7, -11.15);
        }
        staff(-3.8, -8.4, 0, -1, '#ffffff', 0); staff(3.4, -8.4, 0, -1, '#7fc4b8', 1);
        for (let i = 0; i < 3; i++) seated(3 + i * 1.5, -3.2, 0, -1, i);
        add(col('#e11d48'), box(1.4, .4, .06), 0, 2.6, Z0 + .18); add(col('#e11d48'), box(.4, 1.4, .06), 0, 2.6, Z0 + .18);
        board('EMERGENCY WARD', -4.6, 3);
        add(std('helipad', { map: T.helipadTex() }), new THREE.CylinderGeometry(2.6, 2.6, .08, 28), 0, top + .46, mz + 2);
        add(white, box(5, .3, 2), 0, 3.3, z1 + 1.2);
      } else if (kind === 'bank') {
        block(col('#8a5a36'), 1.6, F0 + .55, -8.4, 7.6, 1.1, .8); add(white, box(7.8, .08, 1), 1.6, F0 + 1.14, -8.4); add(clear, box(7.6, 1.1, .06), 1.6, F0 + 1.75, -8.2);
        for (const [i, x] of [-.8, 1.8, 4.4].entries()) { add(screen, box(.6, .4, .05), x, F0 + 1.5, -8.65); staff(x, -9.4, 0, 1, '#2b3650', i); }
        add(grey, cyl(1.3, 1.3, .3, 24), -4.8, 1.7, Z0 + .3, 0, Math.PI / 2); add(col('#d9a300'), cyl(.35, .35, .12, 10), -4.8, 1.7, Z0 + .5, 0, Math.PI / 2);
        for (const x of [-1.2, 1.2, 3.6]) { add(col('#d9a300'), cyl(.07, .12, 1, 8), x, F0 + .5, -6.4); add(col('#b91c1c'), box(2.4, .07, .07), x + 1.2, F0 + .92, -6.4); }
        for (let i = 0; i < 3; i++) seated(2.6 + i * 1.3, -2.6, -1, 0, i + 1);
        board('CASH & LOANS', 1.6, 3, '#d9a300', 4);
        room.teller = W(1.6, -7.2);
        for (const x of [-4.8, -2.4, 2.4, 4.8]) { add(white, cyl(.28, .32, H, 10), x, H / 2, z1 + .7); const q = W(x, z1 + .7); world.obstacles.circle(q.x, q.z, .35); }
      } else if (kind === 'market') {
        for (const x of [-5, -1.4, 2.2]) {   // aisles of shelves stocked on both sides
          block(wood, x, F0 + .9, -8.3, .5, 1.8, 4.6);
          for (const s of [-1, 1]) for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) add(col(['#e8483b', '#2f6fd6', '#f4c430', '#3fa34d', '#f08a24', '#8b5cf6'][(row * 2 + i + (s > 0 ? 3 : 0)) % 6]), box(.3, .34, .38), x + s * .42, F0 + .35 + row * .6, -10.3 + i * .5);
        }
        for (const [i, c] of ['#e8483b', '#f08a24', '#3fa34d', '#f4c430'].entries()) { const z = -10.4 + i * 1.5; block(wood, 7, F0 + .4, z, 1.3, .8, 1.2); for (let k = 0; k < 9; k++) add(col(c), new THREE.IcosahedronGeometry(.17, 0), 6.65 + (k % 3) * .35, F0 + .92, z - .35 + (k / 3 | 0) * .35); }
        block(col('#2b2f36'), 4.6, F0 + .5, -4, 2.8, 1, .9); add(grey, box(1.5, .06, .6), 4, F0 + 1.04, -4); add(screen, box(.5, .4, .08), 5.4, F0 + 1.3, -4);
        staff(5, -5, 0, 1, '#d62828', 1); staff(3.6, -2.8, 0, -1, '#3fa34d', 0); staff(-3.2, -8.5, -1, 0, '#8b5cf6', 2); staff(.4, -6.6, 1, 0, '#f08a24', 1);
        board('FRESH · GROCERY · DAILY', 0, 3, '#15803d', 6);
      } else if (kind === 'barber') {
        for (const [i, z] of [-10, -7.6, -5.2].entries()) {   // three chairs facing the mirrors
          add(dark, box(.08, 1.7, 1.5), -hx + .2, F0 + 1.75, z); add(col('#bfe3f5', { metalness: .4, roughness: .1 }), box(.05, 1.5, 1.3), -hx + .25, F0 + 1.75, z);
          add(wood, box(.5, .08, 1.5), -hx + .45, F0 + .9, z); add(col('#e8483b'), cyl(.07, .07, .22, 8), -hx + .45, F0 + 1.05, z + .4);
          add(col('#b91c1c'), box(.8, .2, .8), -3, F0 + .55, z); add(grey, cyl(.2, .35, .5, 10), -3, F0 + .25, z); add(col('#b91c1c'), box(.18, 1, .8), -2.6, F0 + 1.05, z); solid(-3.5, z - .45, -2.5, z + .45);
          if (i !== 1) { const g = person({ shirt: '#e8e8e8', pants: '#3b5b8c', skin: '#e0ac85', hair: '#3a2417', style: 'short' }, -3, F0 - .1, z, -1, 0); sitLegs(g); }
          staff(-1.8, z, -1, 0, '#111827', i);
        }
        for (let i = 0; i < 3; i++) seated(4.6, -9.6 + i * 1.6, -1, 0, i);
        for (let i = 0; i < 6; i++) add(col(['#d62828', '#ffffff', '#1d4ed8'][i % 3]), cyl(.18, .18, .35, 8), hx + .2, .9 + i * .35, z1 + .25);
        board('CUTS · SHAVES', 0, 3, '#6b4226');
      } else {   // police station
        for (const x of [1.6, 3, 4.4, 5.8]) add(dark, cyl(.06, .06, 2.8, 6), x, F0 + 1.4, -9);
        for (let i = 0; i < 16; i++) add(dark, cyl(.04, .04, 2.8, 6), 1.6 + i * .28, F0 + 1.4, -9);
        add(dark, box(4.4, .1, .1), 3.7, F0 + 2.8, -9); solid(1.5, -9.15, 5.9, -8.85);
        block(grey, 5.6, F0 + .3, -11, 2, .6, .8);
        for (const [i, x] of [-4.8, -1.6].entries()) { block(wood, x, F0 + .75, -9.4, 2.2, .08, .9); for (const s of [-1, 1]) add(dark, box(.06, .74, .8), x + s, F0 + .37, -9.4); add(screen, box(.8, .5, .05), x, F0 + 1.2, -9.6); staff(x, -10.4, 0, 1, '#1e3a8a', i); }
        add(col('#c9a06c'), box(2.6, 1.5, .06), -3.4, 2.2, Z0 + .17); for (let i = 0; i < 6; i++) add(white, box(.55, .6, .03), -4.3 + (i % 3) * .9, 2.55 - (i / 3 | 0) * .7, Z0 + .21);
        staff(3.6, -5.5, -1, 0, '#1e3a8a', 2);
        for (let i = 0; i < 2; i++) seated(4.6 + i * 1.3, -2.8, 0, -1, i + 2);
        board('HOLDING CELL', 3.7, 3.4);
        add(col('#e11d48', { emissive: '#e11d48' }), box(.9, .3, .4), -.5, top + .55, z1 - .6); add(col('#2563eb', { emissive: '#2563eb' }), box(.9, .3, .4), .5, top + .55, z1 - .6);
      }
    } else {   // burger restaurant
      add(trim, box(16.8, .5, 11.6), 0, roof + .25, -6.5); roofUnits(add, 14, roof + .5, -9);
      const by = roof + .5; add(col('#d9913f'), cyl(2.1, 1.9, .7, 16), 0, by + .35, -4); add(col('#5a3220'), cyl(2.25, 2.25, .55, 16), 0, by + .95, -4); add(col('#f4c430'), box(3.4, .14, 3.4), 0, by + 1.28, -4, .4); add(green, cyl(2.35, 2.35, .2, 9), 0, by + 1.45, -4); add(col('#e7a04a'), new THREE.SphereGeometry(2.1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0, by + 1.55, -4);
      add(std('pl-awr', { map: T.awningTex('#d62828') }), box(6.4, .1, 1.3), -4.6, 3.1, -.35, 0, .3); add(std('pl-awr', {}), box(6.4, .1, 1.3), 4.6, 3.1, -.35, 0, .3);
      add(accent, box(7, 1.1, .8), 0, F0 + .55, -9.4); add(white, box(7.2, .07, 1), 0, F0 + 1.14, -9.4); solid(-3.6, -12, 3.6, -9);
      add(grey, box(5, 1, .7), 0, F0 + .5, -11.4); for (const x of [-1.5, 0, 1.5]) add(dark, box(.9, .06, .5), x, F0 + 1.03, -11.4);
      sign(grp, 'ORDER HERE', '#d62828', 3, 0, 2.85, -11.8);
      for (const [x, dx] of [[-1.4, 0], [1.4, 0]]) folks.push({ g: person({ shirt: '#d62828', pants: '#2b2f36', skin: x < 0 ? '#c68863' : '#f1c7a6', hair: '#111111', style: 'short' }, x, F0, -10.4, dx, 1), t: x + 3 });
      let t = 0;
      for (const [x, z] of [[-5, -3.6], [-5, -7.4], [5, -3.6], [5, -7.4]]) {
        add(white, cyl(.6, .6, .06, 16), x, F0 + .76, z); add(dark, cyl(.06, .06, .74, 6), x, F0 + .38, z); add(col('#d9913f'), cyl(.14, .14, .12, 10), x, F0 + .86, z);
        for (const s of [-1, 1]) { const ch = chair(x + s * .95, z, -s, 0); if (t++ % 3 === 0) { const g = person({ shirt: LOOKS[t % 4][0], skin: LOOKS[t % 4][1], hair: LOOKS[t % 4][2], style: LOOKS[t % 4][3], pants: '#3b5b8c' }, x + s * .95, F0 - .24, z, -s, 0); sitLegs(g); ch.taken = g; folks.push({ g, sit: true, t }); } }
        solid(x - .55, z - .55, x + .55, z + .55);
      }
      room.counter = W(0, -8.4);
    }
    if (!hall && AGENTS[kind]) for (const s of [-1, 1]) coffeeTable(s * 5.4, -3);
    if (kind !== 'burgers') {   // reception, just inside the door
      const x = hall ? -2.6 : -2.8, z = hall ? 3.4 : -3.2;
      add(col('#8a5a36'), box(1.8, 1, .6), x, F0 + .5, z); add(white, box(2, .07, .75), x, F0 + 1.03, z); add(accent, box(1.8, .12, .05), x, F0 + .7, z + .32);
      solid(x - 1, z - .9, x + 1, z + .4);
      sign(grp, 'RECEPTION', D.accent, 1.9, x, F0 + 2.5, z - .2);
      folks.push({ g: person({ shirt: '#2b3650', skin: '#e0ac85', hair: '#2a1a12', style: 'long', pants: '#1f2329' }, x, F0, z - .55, 0, 1), sit: false, t: 3 });
    }
    if (!hall) garage(k, lot, title, hx, z1, wall, trim);   // shortcut: the two halls fill their block up to the sidewalk, so no side garage; needs a narrower hall
    // cars hit the whole building; people use the walls above instead
    k.solid(-hx - .3, Z0 - .3, hx + .3, z1 + .2).ws = true;
  }

  /* ---------- reserved agent blocks ---------- */
  function plot({ cx, cz, n }) {
    const y = GRASS;
    S.add(col('#b9a17c'), box(34, .05, 34), M4(cx, y + .02, cz));
    for (let t = -17; t <= 17; t += 2) for (const [x, z] of [[t, -17], [t, 17], [-17, t], [17, t]]) { if (z === 17 && Math.abs(x) < 4) continue; S.add(col('#f4a12c'), box(.14, 1, .14), M4(cx + x, y + .5, cz + z)); }
    for (const [x, z, w, d] of [[0, -17, 34, .08], [-17, 0, .08, 34], [17, 0, .08, 34], [-10.5, 17, 13, .08], [10.5, 17, 13, .08]]) S.add(white, box(w, .12, d), M4(cx + x, y + .85, cz + z));
    S.add(col('#f4c430'), box(.6, 14, .6), M4(cx - 8, y + 7, cz - 6)); S.add(col('#f4c430'), box(13, .5, .5), M4(cx - 3, y + 14, cz - 6)); S.add(dark, box(.06, 5, .06), M4(cx + 2.5, y + 11.4, cz - 6));
    for (let i = 0; i < 6; i++) S.add(col(i % 2 ? '#c2603a' : '#9aa1a9'), box(3, 1.2, 2), M4(cx + 4 + (i % 3) * 3.4, y + .6, cz + 2 + Math.floor(i / 3) * 3));
    const g = new THREE.Group(); g.position.set(cx, 0, cz + 14); root.add(g);
    for (const s of [-1, 1]) S.add(dark, box(.2, 3, .2), M4(cx + s * 3, y + 1.5, cz + 13.9));
    sign(g, `AGENT BLOCK ${n} · SOON`, '#4f46e5', 8, 0, y + 3.4, .05);
    world.obstacles.box(cx - 8.4, cz - 6.4, cx - 7.6, cz - 5.6);
  }

  for (const p of world.places) p.kind === 'plot' ? plot(p) : LANDMARK[p.kind] ? landmark(p.kind, p.lot) : walkIn(p.kind, p.lot, p.title);
  { const sv = world.services.find(s => s.type === 'workspace'), k = kit(sv.lot); garage(k, sv.lot, sv.label, 8, -2, col('#f6ead9'), col('#5f9e92')); }
  S.build(root);

  /* ---------- queries used by main.js (walking) ---------- */
  const FR = .35;
  const roomAt = (x, z) => rooms.find(r => { const p = r.L(x, z); return p.x > -r.hx && p.x < r.hx && p.z > Z0 && p.z < r.z1; });
  function collide(w) {
    for (const r of rooms) {
      const p = r.L(w.x, w.z); if (p.x < -r.hx - 1 || p.x > r.hx + 1 || p.z < Z0 - 1 || p.z > r.z1 + 1) continue;
      for (let it = 0; it < 2; it++) for (const o of r.obs) {
        const cx = Math.min(o.x1, Math.max(o.x0, p.x)), cz = Math.min(o.z1, Math.max(o.z0, p.z)), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
        if (d === 0) { const e = [[p.x - o.x0, -1, 0], [o.x1 - p.x, 1, 0], [p.z - o.z0, 0, -1], [o.z1 - p.z, 0, 1]].sort((a, b) => a[0] - b[0])[0]; p.x += e[1] * (e[0] + FR); p.z += e[2] * (e[0] + FR); }
        else if (d < FR) { p.x += dx / d * (FR - d); p.z += dz / d * (FR - d); }
      }
      const q = r.W(p.x, p.z); w.x = q.x; w.z = q.z;
    }
  }
  return {
    garages, doors, rooms, agents, nightMats, collide, where: roomAt,
    footY: (x, z) => roomAt(x, z) ? F0 : null,
    chairNear: (x, z) => chairs.find(ch => !ch.taken && Math.hypot(ch.x - x, ch.z - z) < 1.4),
    agentNear: (x, z) => agents.find(a => Math.hypot(a.x - x, a.z - z) < 1.9 && roomAt(a.x, a.z) === roomAt(x, z)),
    tellerNear: (x, z) => rooms.some(r => r.teller && Math.hypot(r.teller.x - x, r.teller.z - z) < 1.7),
    counterNear: (x, z) => rooms.some(r => r.counter && Math.hypot(r.counter.x - x, r.counter.z - z) < 1.6),
    update(dt) {
      for (const f of folks) {
        f.t += dt;
        const a = f.sit ? 1.25 + Math.sin(f.t * 9) * .08 : .35 + Math.sin(f.t * 2.2) * .3;
        animatePerson(f.g, 0, 0, { armL: a, armR: f.sit ? 2.5 - a : .5 + Math.sin(f.t * 2.9) * .3 });
        if (f.sit) sitLegs(f.g);
      }
    }
  };
}
