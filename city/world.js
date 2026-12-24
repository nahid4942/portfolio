/* City generator: lays sectors out as districts of blocks and builds low-poly geometry.
   Static geometry is merged per material so the whole city costs only a few draw calls. */
import { townhouses } from './homes.js';
import * as THREE from 'three';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';
import * as T from './textures.js';

export const BLOCK = 44, ROAD = 14, P = BLOCK + ROAD, HALF = BLOCK / 2, WALK = 3, LANE = 3.3;
const LOT = 11;          // lot centre offset from block centre along x
const FRONT = 13;        // building front face offset from block centre along z
export const CURB = 0.18, GRASS = 0.2;

/* ---------- small helpers ---------- */
export const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
export const rng = seed => { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; };
export const M4 = (x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cyl = (rt, rb, h, n = 10) => new THREE.CylinderGeometry(rt, rb, h, n);
/* farmland south of the railway (farms.js builds it; the forest keeps clear of it) */
export const farmArea = b => ({ x0: b.x0 + 4, x1: b.x1 - 4, z0: b.z1 + 24, z1: b.z1 + 124 });
/* everything outside the city that is not the mountain road or the lakes: farm road, village, north forest, Everest (outskirts.js builds it) */
export const outskirts = b => {
  const A = farmArea(b), vx = A.x0 + (A.x1 - A.x0) / 2, mid = (b.x0 + b.x1) / 2;
  const turbineGap = x => { const t = ((x - b.x0 - 10) % 48 + 48) % 48; return Math.min(t, 48 - t); };
  const nx = Array.from({ length: 20 }, (_, i) => i * P - 29).filter(x => x > b.x0 && x < b.x1 && turbineGap(x) > 7).sort((p, q) => Math.abs(p - mid) - Math.abs(q - mid))[0];
  const village = { x0: vx - 62, x1: vx + 62, z0: b.z1 + 136, z1: b.z1 + 196, zc: b.z1 + 166 };
  const forest = { x0: b.x0 - 30, x1: b.x1 + 30, z0: b.z0 - 225, z1: b.z0 - 62 };
  const camp = { x: nx, z: b.z0 - 256 }, everest = { x: nx, z: b.z0 - 478, r: 200, h: 250 };
  const lane = A.z0 + 5;
  const inR = (r, x, z, p = 0) => x > r.x0 - p && x < r.x1 + p && z > r.z0 - p && z < r.z1 + p;
  const roads = [
    { x0: vx - 3, x1: vx + 3, z0: b.z1 - 4, z1: village.zc + 3 }, { x0: A.x0, x1: A.x1, z0: lane - 3, z1: lane + 3 },
    { x0: village.x0 + 4, x1: village.x1 - 4, z0: village.zc - 3.5, z1: village.zc + 3.5 }, { x0: nx - 3.5, x1: nx + 3.5, z0: camp.z - 6, z1: b.z0 + 4 }];
  const base = { x0: camp.x - 26, x1: camp.x + 26, z0: camp.z - 18, z1: camp.z + 16 };
  return {
    A, vx, nx, lane, village, forest, camp, everest, roads, base,
    drive: (x, z) => roads.some(r => inR(r, x, z)),
    walk: (x, z) => roads.some(r => inR(r, x, z, 1)) || [A, village, forest, base].some(r => inR(r, x, z)),
    noTree: (x, z) => roads.some(r => inR(r, x, z, 3)) || inR(village, x, z, 4) || inR(base, x, z, 3) || Math.hypot(x - everest.x, z - everest.z) < everest.r + 4
  };
};
const lighten = (hex, k) => '#' + new THREE.Color(hex).lerp(new THREE.Color('#ffffff'), k).getHexString();

/* Material cache */
const MAT = {};
export const std = (key, o) => MAT[key] || (MAT[key] = new THREE.MeshStandardMaterial({ roughness: .85, metalness: 0, ...o }));
export const col = (hex, extra = {}) => std('c' + hex + JSON.stringify(extra), { color: hex, ...extra });

/* Merges many geometries per material into one mesh each. */
export class Batch {
  constructor() { this.m = new Map(); }
  add(mat, geo, matrix) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (matrix) g.applyMatrix4(matrix);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!this.m.has(mat)) this.m.set(mat, []);
    this.m.get(mat).push(g);
  }
  addObject(obj, matrix) {
    obj.updateMatrixWorld(true);
    obj.traverse(o => { if (o.isMesh && o.visible) this.add(o.material, o.geometry, matrix.clone().multiply(o.matrixWorld)); });
  }
  build(parent, cast = true) {
    for (const [mat, list] of this.m) {
      for (let i = 0; i < list.length; i += 4000) {
        const mesh = new THREE.Mesh(mergeGeometries(list.slice(i, i + 4000)), mat);
        mesh.castShadow = cast; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; parent.add(mesh);
      }
    }
    this.m.clear();
  }
}

/* Fewer draw calls: merge a model's plain parts into one vertex-coloured mesh.
   By default each moving part (limb, head) stays separate; `flat` merges the whole model, for things with no moving parts. */
const BAKED = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .15 });
const plain = m => m.isMeshStandardMaterial && !m.map && !m.transparent && !m.vertexColors && m.roughness >= .2 && !m.emissive.getHex();
function mergeParts(parts) {
  const list = parts.map(([mesh, matrix]) => {
    const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (matrix) g.applyMatrix4(matrix);
    const c = mesh.material.color, col = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < col.length; i += 3) col.set([c.r, c.g, c.b], i);
    return g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  });
  return mergeGeometries(list);
}
export function bake(node) {
  for (const c of [...node.children]) bake(c);
  const self = node.isMesh && plain(node.material);
  const kids = node.children.filter(c => c.isMesh && !c.name && !c.children.length && plain(c.material));
  if (kids.length + (self ? 1 : 0) < 2) return node;
  const geo = mergeParts([...(self ? [[node]] : []), ...kids.map(c => { c.updateMatrix(); return [c, c.matrix]; })]);
  node.remove(...kids);
  if (self) { node.geometry = geo; node.material = BAKED; }
  else { const m = new THREE.Mesh(geo, BAKED); m.castShadow = true; node.add(m); }
  return node;
}
const flatCache = new Map();   // identical cars share their geometry
export function bakeFlat(root, key) {
  let made = flatCache.get(key);
  if (!made) {
    root.updateMatrixWorld(true);
    const by = new Map(), moving = [];
    root.traverse(o => {
      if (!o.isMesh) return;
      if (o.name === 'pr' || o.name === 'pb') { moving.push(o); return; }   // police lights flash on their own
      const mat = plain(o.material) ? BAKED : o.material;
      if (!by.has(mat)) by.set(mat, []);
      by.get(mat).push([o, o.matrixWorld]);
    });
    made = [...by].map(([mat, parts]) => [mat === BAKED ? mergeParts(parts) : mergeGeometries(parts.map(([o, m]) => {
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      return g.applyMatrix4(m);
    })), mat]);
    if (!moving.length) flatCache.set(key, made);
    root.clear(); if (moving.length) root.add(...moving);
  } else root.clear();
  for (const [geo, mat] of made) { const m = new THREE.Mesh(geo, mat); m.castShadow = mat === BAKED; root.add(m); }
  return root;
}

/* Spatial hash of obstacles for car collisions. */
export class Obstacles {
  constructor(cell = 16) { this.cell = cell; this.g = new Map(); }
  key(i, j) { return i * 100003 + j; }
  insert(o, x0, z0, x1, z1) {
    const c = this.cell;
    for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) {
      const k = this.key(i, j); if (!this.g.has(k)) this.g.set(k, []); this.g.get(k).push(o);
    }
  }
  box(x0, z0, x1, z1) { const o = { t: 'b', x0, z0, x1, z1 }; this.insert(o, x0, z0, x1, z1); return o; }
  circle(x, z, r) { const o = { t: 'c', x, z, r }; this.insert(o, x - r, z - r, x + r, z + r); }
  near(x, z) {
    const c = this.cell, i = Math.floor(x / c), j = Math.floor(z / c), out = new Set();
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = this.g.get(this.key(i + a, j + b)); if (l) l.forEach(o => out.add(o)); }
    return out;
  }
}

/* ---------- layout ---------- */
/* A stylised Uttara: sectors in two halves of four blocks each, with the lake between them.
   Each portfolio district takes one sector (two blocks); the big Agent District takes what it needs below. */
export const LAKE = 4;                                    // the grid column that is Uttara Lake
const SECTOR_NOS = [13, 11, 9, 4, 12, 10, 7, 6, 14, 5, 3, 1];   // west to east, north to south
export function layout(sectors) {
  const rects = [], numbers = [], W = 9;
  let slot = 0, top = 0, deep = 0;                       // top of this row of sectors, and its tallest sector
  for (const s of sectors) {
    if (s.reserve) { rects.push(null); continue; }
    const col = slot % 4;
    if (slot && !col) { top += deep; deep = 0; }           // a section with more than 8 items makes its whole row taller
    const h = Math.max(1, Math.ceil(s.items.length / 8)); deep = Math.max(deep, h);
    rects.push({ i0: col * 2 + (col > 1 ? 1 : 0), j0: top, w: 2, h });
    numbers.push(SECTOR_NOS[slot] ?? slot + 4); slot++;
  }
  let y = Math.max(1, top + deep);
  sectors.forEach((s, k) => {
    if (!s.reserve) return;
    const h = Math.ceil((s.blocks || 4) / 4);
    rects[k] = { i0: 0, j0: y, w: 4, h }; numbers.splice(k, 0, 15); y += h;
  });
  const used = rects.flatMap(r => Array.from({ length: r.w * r.h }, (_, q) => `${r.i0 + q % r.w},${r.j0 + Math.floor(q / r.w)}`));
  console.assert(new Set(used).size === used.length && !used.some(c => c.startsWith(LAKE + ',')), 'sectors must not overlap each other or the lake');
  return { W, H: y, rects, numbers };
}

/* ---------- vehicles ---------- */
const CAR_COLORS = ['#f4c430', '#d93a2b', '#2f6fd6', '#f2f2f2', '#c9b48f', '#3fa34d', '#4a4f57', '#f08a24', '#57b7e0'];
export const PAINTS = ['#e8483b', '#2f6fd6', '#f4c430', '#f2f2f2', '#1f2329', '#3fa34d', '#8b5cf6', '#f08a24', '#57b7e0', '#c9b48f'];
/* Player-selectable cars. range = metres on a full tank, eye = driver eye height. */
export const CAR_TYPES = {
  sedan: { name: 'City Sedan', acc: 13, max: 24, boost: 34, range: 3200, eye: 1.46, desc: 'Balanced everyday car.' },
  sports: { name: 'Sports Coupe', acc: 19, max: 33, boost: 45, range: 2000, eye: 1.28, desc: 'Fast and thirsty, sits low.' },
  suv: { name: 'SUV', acc: 11, max: 23, boost: 31, range: 3000, eye: 1.86, desc: 'High seat, good view.' },
  pickup: { name: 'Pickup Truck', acc: 11.5, max: 22, boost: 30, range: 3700, eye: 1.8, desc: 'Rugged, long range.' },
  van: { name: 'Camper Van', acc: 9, max: 19, boost: 26, range: 4400, eye: 2.0, desc: 'Slow, but it goes forever.' },
  taxi: { name: 'City Taxi', acc: 13.5, max: 25, boost: 35, range: 3400, eye: 1.46, paint: '#f4c430', desc: 'Yellow, iconic, reliable.' }
};
/* Rounded low-poly vehicles: side profiles extruded across the width with a soft bevel.
   Profiles are [x, y, cornerRadius] with x along the length (+x = front) and y up. */
const roundShape = pts => {
  const s = new THREE.Shape(), n = pts.length;
  pts.forEach((p, i) => {
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], r = p[2] || 0;
    const da = Math.hypot(a[0] - p[0], a[1] - p[1]), db = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const ra = Math.min(r, da / 2) / da, rb = Math.min(r, db / 2) / db;
    const p1 = [p[0] + (a[0] - p[0]) * ra, p[1] + (a[1] - p[1]) * ra], p2 = [p[0] + (b[0] - p[0]) * rb, p[1] + (b[1] - p[1]) * rb];
    i ? s.lineTo(...p1) : s.moveTo(...p1); s.quadraticCurveTo(p[0], p[1], ...p2);
  });
  return s;
};
const GEO = {};
const extrude = (key, pts, w, bev = .07) => GEO[key] || (GEO[key] = (() => {
  const g = new THREE.ExtrudeGeometry(roundShape(pts), { depth: w - 2 * bev, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 2, curveSegments: 5 });
  g.translate(0, 0, -(w - 2 * bev) / 2); g.rotateY(Math.PI / 2);   // profile x (front) -> world -z
  return g;
})());
const rbox = (w, h, d, r = .05) => GEO['rb' + [w, h, d, r]] || (GEO['rb' + [w, h, d, r]] = extrudeBox(w, h, d, r));
function extrudeBox(w, h, d, r) {   // a box with rounded vertical edges, centred
  const g = new THREE.ExtrudeGeometry(roundShape([[-w / 2, -d / 2, r], [w / 2, -d / 2, r], [w / 2, d / 2, r], [-w / 2, d / 2, r]]), { depth: h, bevelEnabled: false, curveSegments: 3 });
  g.rotateX(-Math.PI / 2); g.translate(0, -h / 2, 0); return g;
}

/* Body plans. low = painted body, gh = greenhouse (glass), pil = pillar positions along x, lights = [y, front x, rear x]. */
const BODIES = {
  sedan: { len: 4.5, w: 1.84, wr: .37, wx: .8, wz: 1.42, light: .74,
    low: [[-2.25, .32, .12], [2.25, .32, .12], [2.28, .7, .22], [2.0, .86, .3], [1.05, .98, .2], [-1.5, 1.0, .2], [-2.24, .9, .2]],
    gh: [[1.08, .96, .04], [.3, 1.48, .14], [-.9, 1.48, .14], [-1.62, .98, .04]], pil: [-.3] },
  sports: { len: 4.5, w: 1.92, wr: .36, wx: .84, wz: 1.45, light: .6,
    low: [[-2.25, .28, .1], [2.25, .28, .1], [2.3, .52, .22], [1.7, .74, .35], [.75, .86, .2], [-1.6, .9, .2], [-2.25, .82, .16]],
    gh: [[.8, .84, .04], [-.05, 1.24, .2], [-.8, 1.22, .2], [-1.7, .88, .04]], pil: [] },
  suv: { len: 4.7, w: 1.98, wr: .46, wx: .84, wz: 1.52, light: .98,
    low: [[-2.35, .44, .12], [2.35, .44, .12], [2.38, .96, .25], [2.05, 1.14, .3], [1.3, 1.22, .12], [-2.35, 1.24, .16]],
    gh: [[1.34, 1.2, .04], [.82, 1.92, .14], [-2.12, 1.94, .14], [-2.32, 1.22, .04]], pil: [.1, -1.1] },
  pickup: { len: 5.2, w: 1.98, wr: .45, wx: .84, wz: 1.65, light: .94,
    low: [[-2.6, .44, .1], [2.6, .44, .1], [2.63, .94, .25], [2.25, 1.14, .3], [1.45, 1.22, .12], [-2.6, 1.22, .1]],
    gh: [[1.48, 1.2, .04], [.92, 1.9, .14], [-.4, 1.9, .14], [-.5, 1.2, .04]], pil: [] },
  van: { len: 5.0, w: 2.0, wr: .42, wx: .86, wz: 1.75, light: .9, tall: true,
    low: [[-2.5, .4, .12], [2.5, .4, .12], [2.55, 1.02, .25], [2.2, 1.24, .25], [1.4, 2.32, .4], [-2.5, 2.36, .25]],
    gh: [[2.12, 1.42, .03], [1.62, 2.08, .06], [-2.36, 2.08, .06], [-2.36, 1.42, .03]], pil: [.7, -.4, -1.5] },
  bus: { len: 10.6, w: 2.5, wr: .52, wx: 1.04, wz: 3.7, light: .95, tall: true,
    low: [[-5.3, .45, .15], [5.3, .45, .15], [5.32, 2.9, .3], [-5.3, 2.92, .3]],
    gh: [[5.36, 1.35, .03], [5.36, 2.5, .05], [-5.36, 2.5, .05], [-5.36, 1.35, .03]], pil: [3.9, 2.4, .9, -.6, -2.1, -3.6] },
  truck: { len: 7.0, w: 2.3, wr: .5, wx: .94, wz: 2.5, light: 1.0, tall: true,
    low: [[1.4, .48, .1], [3.5, .48, .1], [3.52, 1.22, .2], [3.3, 2.55, .25], [1.4, 2.6, .15]],
    gh: [[3.5, 1.55, .03], [3.36, 2.32, .06], [2.4, 2.32, .06], [2.4, 1.55, .03]], pil: [] }
};
BODIES.taxi = BODIES.sedan;

export function makeCar(color, opt = {}) {
  const type = opt.type || (opt.taxi ? 'taxi' : 'sedan'), B = BODIES[type] || BODIES.sedan;
  const paintHex = type === 'taxi' ? '#f4c430' : color;
  const g = new THREE.Group(), paint = col(paintHex, { roughness: .4, metalness: .15 });
  const glass = std('glass', { color: '#3a5570', roughness: .1, metalness: .45 }), chrome = col('#c9ced4', { roughness: .3, metalness: .6 });
  const dark = col('#24272c'), trim = col('#3a3f46'), white = col('#f4f4f2', { roughness: .5 });
  const hl = std('hl', { color: '#fff7d6', emissive: '#fff1b8', emissiveIntensity: .6 }), tl = std('tl', { color: '#c81e1e', emissive: '#c81e1e', emissiveIntensity: .4 });
  const amber = std('amber', { color: '#ffb02e', emissive: '#ff9a00', emissiveIntensity: .3 });
  const add = (geo, mat, x, y, z, name) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (name) m.name = name; m.castShadow = true; g.add(m); return m; };
  const { len, w, wr, wx, wz, light } = B, front = -len / 2, rear = len / 2;

  // body, glass, roof and pillars
  if (type === 'truck') {
    add(extrude('truck-cab', B.low, w), paint, 0, 0, 0);
    add(rbox(w + .04, 2.6, 4.7, .08), white, 0, 1.95, 1.1);                     // cargo box
    add(box(w - .1, .28, 4.9), dark, 0, .62, 1.05);                              // chassis
    add(box(w + .06, .05, 4.72), trim, 0, 3.27, 1.1);
  } else add(extrude(type + '-low', B.low, w), paint, 0, 0, 0);
  add(extrude(type + '-gh', B.gh, w - (B.tall ? -.03 : .14), .04), glass, 0, 0, 0, 'cabin');
  const top = B.gh[1][1], gx0 = B.gh[1][0], gx1 = B.gh[2][0];
  if (!B.tall) add(extrude(type + '-roof', [[gx0 + .04, top - .05, .1], [gx1 - .04, top - .05, .1], [gx1 - .02, top + .05, .08], [gx0 + .02, top + .05, .08]], w - .1, .03), paint, 0, 0, 0, 'roof');
  const belt = B.gh[0][1], ph = top - belt;
  for (const px of B.pil) add(box(w - (B.tall ? -.06 : .1), ph, .14), paint, 0, belt + ph / 2, -px, 'roof');
  if (type !== 'truck') add(box(w + .02, .05, len * .8), trim, 0, belt - .02, 0);    // belt-line trim

  // bumpers, grille, lights, mirrors
  const by = B.low[0][1] + .14;
  add(rbox(w + .04, .24, .28, .1), type === 'sports' ? dark : trim, 0, by, front + .06);
  add(rbox(w + .04, .24, .28, .1), type === 'sports' ? dark : trim, 0, by, rear - .06);
  if (type !== 'sports') add(box(w * .5, .2, .05), dark, 0, light - .02, front - .03);
  [-1, 1].forEach(s => {
    add(rbox(.42, .14, .08, .04), hl, s * (w / 2 - .32), light, front - .02);
    add(rbox(.36, .16, .08, .04), tl, s * (w / 2 - .26), light + (B.tall ? .3 : 0), rear + .02);
    add(box(.12, .08, .06), amber, s * (w / 2 - .07), light - .1, front - .01);
    if (type !== 'bus' && type !== 'truck') add(rbox(.1, .12, .2, .04), paint, s * (w / 2 + .05), belt + .1, -B.gh[0][0] + .18, 'roof');
  });

  // type details
  if (type === 'taxi') {
    add(rbox(.62, .22, .32, .06), std('taxisign', { color: '#ffffff', emissive: '#fff4c2', emissiveIntensity: .35 }), 0, top + .17, .3);
    const ck = col('#1f2329');
    for (let k = 0; k < 10; k++) for (const s of [-1, 1]) add(box(.02, .09, .18), k % 2 ? ck : col('#ffffff'), s * (w / 2 + .01), .78 + (k % 2 ? .0 : .0), -1.6 + k * .36);
  }
  if (type === 'suv') { for (const s of [-1, 1]) add(box(.07, .07, 2.6), chrome, s * .78, top + .08, .65, 'roof'); add(new THREE.CylinderGeometry(.4, .4, .24, 14).rotateX(Math.PI / 2), dark, 0, .98, rear + .14); }
  if (type === 'pickup') {   // open bed behind the cab
    add(box(w - .24, .04, 2.1), dark, 0, 1.24, 1.5);
    for (const s of [-1, 1]) add(box(.1, .36, 2.2), paint, s * (w / 2 - .02), 1.42, 1.5);
    add(box(w, .36, .1), paint, 0, 1.42, 2.56);
  }
  if (type === 'sports') { add(box(w - .2, .05, .34), dark, 0, 1.04, rear - .25); for (const s of [-1, 1]) add(box(.06, .14, .1), dark, s * .7, .94, rear - .25); }
  if (type === 'van') add(box(w + .03, .12, len * .82), col(opt.ambulance ? '#d62828' : lighten(paintHex, .35)), 0, 1.15, .1);
  if (type === 'bus') {
    add(box(w + .03, .3, len - .3), col('#1f2329'), 0, 2.62, 0);                       // destination band
    add(box(1.1, 1.9, .06), glass, w / 2 + .02 - .02, 1.4, -3.2); add(box(1.1, 1.9, .06), glass, w / 2 + .02 - .02, 1.4, 1.2);
    add(box(1.6, .3, .06), std('busled', { color: '#111', emissive: '#ff9f1a', emissiveIntensity: .8 }), 0, 2.66, front - .02);
  }
  if (opt.police) {
    for (const z of [-.95, .55]) for (const s of [-1, 1]) add(box(.03, .42, 1.25), col('#1f2329'), s * (w / 2 + .06), .62, z);
    add(box(1.3, .08, .34), dark, 0, top + .1, .2);
    const red = new THREE.MeshStandardMaterial({ color: '#ff2a2a', emissive: '#ff2a2a', emissiveIntensity: 1 }), blue = new THREE.MeshStandardMaterial({ color: '#2a5bff', emissive: '#2a5bff', emissiveIntensity: 1 });
    add(rbox(.56, .16, .3, .06), red, -.34, top + .22, .2, 'pr'); add(rbox(.56, .16, .3, .06), blue, .34, top + .22, .2, 'pb');
  }
  if (opt.ambulance) { add(box(.6, .2, .3), std('siren', { color: '#e11', emissive: '#f22', emissiveIntensity: .8 }), 0, 2.5, -1.2); for (const s of [-1, 1]) { add(box(.04, .56, .18), col('#d62828'), s * (w / 2 + .04), 1.72, .4); add(box(.04, .18, .56), col('#d62828'), s * (w / 2 + .04), 1.72, .4); } }

  // wheels: tyre with a hub and spokes as children, so they spin together
  const tw = type === 'bus' || type === 'truck' ? .34 : .26;
  const wg = GEO['w' + wr + tw] || (GEO['w' + wr + tw] = cyl(wr, wr, tw, 16).rotateZ(Math.PI / 2));
  const hg = GEO['h' + wr] || (GEO['h' + wr] = cyl(wr * .58, wr * .58, tw + .02, 12).rotateZ(Math.PI / 2));
  const sg = GEO['s' + wr] || (GEO['s' + wr] = box(tw + .04, wr * .9, .08));
  const tyre = col('#1b1d20', { roughness: .9 }), hub = type === 'sports' ? chrome : col('#b8bec5', { roughness: .4, metalness: .4 });
  const axles = type === 'truck' ? [-2.6, 1.8, 2.9] : [-wz, wz];
  for (const z of axles) for (const s of [-1, 1]) {
    const t = add(wg, tyre, s * wx, wr, z, 'wheel');
    for (const [geo, mat, rx] of [[hg, hub, 0], [sg, dark, 0], [sg, dark, Math.PI / 2]]) { const m = new THREE.Mesh(geo, mat); m.rotation.x = rx; t.add(m); }
  }
  g.userData = { type, len, wr };
  // only the player's car turns its wheels and hides its roof; every other car is one solid model
  return opt.parts ? g : bakeFlat(g, [type, paintHex, !!opt.police, !!opt.ambulance].join());
}
export const randomCarColor = r => CAR_COLORS[Math.floor(r() * CAR_COLORS.length)];
export const randomCarType = r => { const x = r(); return x < .44 ? 'sedan' : x < .56 ? 'taxi' : x < .7 ? 'suv' : x < .8 ? 'pickup' : x < .9 ? 'van' : 'sports'; };
export const BUS_COLORS = ['#f4b324', '#d93a2b', '#f2f2f2', '#2f6fd6'];

/* Drive-thru café menu: each drink gives a temporary buff. */
export const DRINKS = [
  { id: 'espresso', emoji: '☕', name: 'Espresso', price: 4, short: '+35% accel', desc: 'A quick shot. Much faster acceleration for 40 s.', secs: 40, acc: 1.35, max: 1, eco: 1 },
  { id: 'latte', emoji: '🥛', name: 'Latte', price: 5, short: '+15% speed', desc: 'Smooth and steady. Higher top speed for 60 s.', secs: 60, acc: 1, max: 1.15, eco: 1 },
  { id: 'cappuccino', emoji: '🍵', name: 'Cappuccino', price: 5, short: '-30% fuel use', desc: 'Calm driving. Uses 30% less fuel for 90 s.', secs: 90, acc: 1, max: 1, eco: .7 },
  { id: 'mocha', emoji: '🧋', name: 'Iced Mocha', price: 6, short: 'sugar rush', desc: 'A bit of everything: +15% accel and speed for 45 s.', secs: 45, acc: 1.15, max: 1.1, eco: 1 }
];

/* Cockpit details visible from the driver's seat. */
export function makeCockpit() {
  const g = new THREE.Group(), dark = col('#1d2026'), trim = col('#2c3038');
  const m = (geo, mat, x, y, z, rx = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.x = rx; g.add(o); return o; };
  m(box(1.78, .2, .5), dark, 0, .96, -.78);
  m(box(1.78, .04, .14), trim, 0, 1.07, -1.0);
  const wheel = m(new THREE.TorusGeometry(.17, .028, 8, 24), col('#111317'), -.36, 1.05, -.44, -1.2); wheel.name = 'steer';
  m(box(.06, .06, .22), col('#111317'), -.36, 1.0, -.55, -1.2);
  [-1, 1].forEach(s => { const p = m(box(.05, .8, .06), trim, s * .86, 1.38, -.56, .62); p.rotation.z = -s * .06; });
  m(box(1.74, .06, .12), trim, 0, 1.7, -.2);
  m(box(1.74, .05, 1.5), trim, 0, 1.73, .55);
  m(box(.24, .07, .03), col('#3b414c'), 0, 1.6, -.2);
  m(box(.3, .08, .02), std('gauge', { color: '#0b0d10', emissive: '#4cc2ff', emissiveIntensity: .35 }), -.36, 1.07, -.72);
  const cup = new THREE.Group(); cup.name = 'cup'; cup.visible = false;
  const c1 = new THREE.Mesh(cyl(.05, .04, .15, 10), col('#f5f1ea')); const c2 = new THREE.Mesh(cyl(.054, .054, .025, 10), col('#4a2c1a')); c2.position.y = .085;
  const c3 = new THREE.Mesh(cyl(.052, .046, .05, 10), col('#8b5a3c')); c3.position.y = .01; cup.add(c1, c2, c3); cup.position.set(.2, 1.1, -.6); g.add(cup);
  g.name = 'cockpit';
  return g;
}

/* ---------- trees (instanced) ---------- */
export function treeGeoms() {
  const trunk = cyl(.18, .26, 1.6, 6); trunk.translate(0, .8, 0);
  const parts = [[0, 2.6, 0, 1.6], [.7, 2.2, .3, 1.15], [-.6, 2.3, -.4, 1.1], [.1, 3.3, -.1, 1.05]].map(([x, y, z, r]) => { const g = new THREE.IcosahedronGeometry(r, 0); g.translate(x, y, z); return g; });
  return { trunk, leaves: mergeGeometries(parts) };
}

/* ---------- the world ---------- */
export function buildWorld(scene, sectors, opts = {}) {
  const L = layout(sectors), GW = L.W, GH = L.H;
  const root = new THREE.Group(); scene.add(root);
  const S = new Batch(), obstacles = new Obstacles();
  /* ---------- per-building geometry ---------- */
  const BAY = 7;   // garage depth: the car can drive all the way in
  // Box whose UVs are anchored to building-local space, so window modules line up across pieces.
  const fbox = (x0, x1, y0, y1, z0, z1) => {
    const g = box(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const y = (p.getY(i) - GRASS) / 3.2;
      if (Math.abs(n.getY(i)) > .5) uv.setXY(i, .01, .01);
      else if (Math.abs(n.getX(i)) > .5) uv.setXY(i, p.getZ(i) / 3.2, y);
      else uv.setXY(i, p.getX(i) / 3.2, y);
    }
    return g;
  };
  const obBox = (lot, x0, z0, x1, z1) => { const a = toWorld(lot, x0, z0), b = toWorld(lot, x1, z1); return obstacles.box(Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z)); };
  const trees = [], lamps = [];
  const buildings = [], districts = [];
  const cells = Array.from({ length: GW * GH }, () => null);

  // textures / materials
  const FX = { office: T.facade('office'), glass: T.facade('glass'), tower: T.facade('tower') };
  const lit = k => ({ emissive: '#ffffff', emissiveMap: T.litWindows(k, k.length * 7919), emissiveIntensity: 0 });
  const mFacade = { office: std('f_office', { map: FX.office, roughness: .6, ...lit('office') }), glass: std('f_glass', { map: FX.glass, roughness: .35, metalness: .3, ...lit('glass') }), tower: std('f_tower', { map: FX.tower, roughness: .6, ...lit('tower') }) };
  const white = col('#f3f3f0'), offWhite = col('#e4e4df'), concrete = col('#c9c9c4'), darkGrey = col('#3b3f46'), black = col('#202328');
  const roofGrey = col('#a8acb1'), slate = col('#4a5160'), roofMat = col('#4a5160', { flatShading: true }), asphalt = col('#3d4046', { roughness: .95 }), sidewalk = col('#d8d8d3'), grass = col('#79c043');
  const lineMat = col('#f4f4f4', { roughness: .7 }), glassMat = std('glassW', { color: '#7aa7d6', roughness: .15, metalness: .3, emissive: '#ffcf7a', emissiveIntensity: 0 });
  const bayWall = col('#c3c6ca'), bayFloor = col('#9a9c9f'), warmLit = std('warmLit', { color: '#ffe2ad', emissive: '#ffd089', emissiveIntensity: .25 });
  const places = [], benches = [], services = [], emptyLots = [], signMats = [], spaces = [], parked = [];
  const bayR = rng(5150);
  /* a kerbside parking bay in front of a lot, mostly taken; x is lot-local and clear of the garage and the crossings */
  const curbBay = (lot, x) => {
    const p = toWorld(lot, x, 10.15), h = lot.b > 0 ? Math.PI / 2 : -Math.PI / 2;
    for (const [dx, dz, bw, bd] of [[-2.7, 0, .12, 1.9], [2.7, 0, .12, 1.9], [0, -.95, 5.5, .12]]) S.add(col('#f4f4f4'), box(bw, .02, bd), M4(p.x + dx, .04, p.z + dz * lot.b));
    if (bayR() < .55) parked.push({ x: p.x, z: p.z, y: 0, h, color: randomCarColor(bayR), type: randomCarType(bayR) });
    else spaces.push({ x: p.x, z: p.z, h });
  };
  const garageMat = std('garage', { map: T.garageTex(), roughness: .6 });
  const interior = new THREE.MeshBasicMaterial({ color: '#15171b' }), warm = new THREE.MeshBasicMaterial({ color: '#ffd89a' });
  const helipad = std('helipad', { map: T.helipadTex(), roughness: .8 }), solar = std('solar', { map: T.solarTex(), roughness: .3, metalness: .4 });
  const sx0 = -P / 2 - ROAD / 2, sz0 = -P / 2 - ROAD / 2, sx1 = GW * P - P / 2 + ROAD / 2, sz1 = GH * P - P / 2 + ROAD / 2;

  const NP = opts.nature ? opts.nature({ x0: sx0, z0: sz0, x1: sx1, z1: sz1 }) : null;
  /* ground + roads */
  // Countryside ground as a frame around the city (never underneath it, to avoid z-fighting with the asphalt).
  const G = 3000, gm = col('#86c64f', { roughness: 1 });
  for (const [x0, z0, x1, z1] of [[sx0 - G, sz0 - G, sx1 + G, sz0], [sx0 - G, sz1, sx1 + G, sz1 + G], [sx0 - G, sz0, sx0, sz1], [sx1, sz0, sx1 + G, sz1]]) {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), gm);
    g.rotation.x = -Math.PI / 2; g.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); g.receiveShadow = true; root.add(g);
  }
  S.add(asphalt, box(sx1 - sx0, .1, sz1 - sz0), M4((sx0 + sx1) / 2, -0.05, (sz0 + sz1) / 2));
  const plane = new THREE.PlaneGeometry(1, 1); plane.rotateX(-Math.PI / 2);
  const mark = (x, z, w, d) => S.add(lineMat, plane, M4(x, .03, z, 0, 0, 0, w, 1, d));
  for (let j = 0; j <= GH; j++) for (let i = 0; i < GW; i++) {           // horizontal roads
    const z = j * P - P / 2, cx = i * P;
    for (let x = -HALF + 4; x < HALF - 4; x += 6) mark(cx + x + 1.5, z, 3, .25);
    mark(cx, z - ROAD / 2 + .5, BLOCK, .15); mark(cx, z + ROAD / 2 - .5, BLOCK, .15);
  }
  for (let i = 0; i <= GW; i++) for (let j = 0; j < GH; j++) {           // vertical roads
    const x = i * P - P / 2, cz = j * P;
    for (let z = -HALF + 4; z < HALF - 4; z += 6) mark(x, cz + z + 1.5, .25, 3);
    mark(x - ROAD / 2 + .5, cz, .15, BLOCK); mark(x + ROAD / 2 - .5, cz, .15, BLOCK);
  }
  for (let i = 0; i <= GW; i++) for (let j = 0; j <= GH; j++) {           // crosswalks
    const x = i * P - P / 2, z = j * P - P / 2;
    for (let k = -ROAD / 2 + 1.2; k <= ROAD / 2 - 1.2; k += 1.3) {
      if (i > 0) mark(x - ROAD / 2 - 2, z + k, 3, .6);
      if (i < GW) mark(x + ROAD / 2 + 2, z + k, 3, .6);
      if (j > 0) mark(x + k, z - ROAD / 2 - 2, .6, 3);
      if (j < GH) mark(x + k, z + ROAD / 2 + 2, .6, 3);
    }
  }

  /* blocks */
  const T_ = trees, rnd = rng(hash(sectors.map(s => s.items.length).join()));
  const slab = (cx, cz) => {
    S.add(sidewalk, box(BLOCK, CURB, BLOCK), M4(cx, CURB / 2, cz));
    S.add(grass, box(BLOCK - WALK * 2, GRASS - CURB + .02, BLOCK - WALK * 2), M4(cx, (GRASS + CURB) / 2, cz));
    // street lamps along the edges
    for (const [x, z] of [[-20.8, -20.8], [20.8, -20.8], [-20.8, 20.8], [20.8, 20.8], [0, -20.8], [0, 20.8], [-20.8, 0], [20.8, 0]]) lamps.push([cx + x, cz + z, Math.atan2(-x, -z)]);
  };
  sectors.forEach((sec, k) => {
    const r = L.rects[k];
    sec.area = `Sector ${L.numbers[k]}`; sec.name = `${sec.area} · ${sec.name}`;
    for (let j = r.j0; j < r.j0 + r.h; j++) for (let i = r.i0; i < r.i0 + r.w; i++) cells[j * GW + i] = sec;
    districts.push({ sector: sec, rect: r, x0: r.i0 * P - P / 2, z0: r.j0 * P - P / 2, x1: (r.i0 + r.w) * P - P / 2, z1: (r.j0 + r.h) * P - P / 2 });
  });

  const lotPlace = (cx, cz, a, b) => { const ox = cx + a * LOT, oz = cz + b * FRONT, ry = b > 0 ? 0 : Math.PI; return { M: M4(ox, 0, oz, ry), ry, ox, oz, b }; };
  const toWorld = (lot, x, z) => { const s = lot.b > 0 ? 1 : -1; return { x: lot.ox + x * s, z: lot.oz + z * s }; };
  const lotTrees = (lot, r, n) => { for (let k = 0; k < n; k++) { const side = r() < .5 ? -1 : 1, w = toWorld(lot, side * (9.4 + r() * .6), -12 + r() * 14); T_.push([w.x, w.z, .8 + r() * .5]); } };

  const townhouse = (title, lot, color, index) => {
    townhouses({ title, home: index % 2 ? 'houses' : 'flats', sector: { color } }, lot, index, { S, root, fbox, glass: glassMat, toWorld: (x, z) => toWorld(lot, x, z), block: (x0, z0, x1, z1) => obBox(lot, x0, z0, x1, z1) });
    curbBay(lot, -6.2);
  };
  const HOMES = ['Lake View', 'Rose Villa', 'Green House', 'Palm Court', 'Shapla Nibash', 'Sunset Flats', 'Cedar House', 'River Side'];
  let homeNo = 0;
  const fill = (it, lot, sec) => {
    if (!it) townhouse(`${HOMES[homeNo % HOMES.length]} ${Math.floor(homeNo / HOMES.length) + 1}`, lot, sec.color, homeNo++);
    else if (it.place) { places.push({ kind: it.place, lot, title: it.title }); curbBay(lot, 6.2 * Math.sign(lot.ox - Math.round(lot.ox / P) * P) * lot.b); }
    else if (it.service) serviceLot(it.service, lot, it);
    else if (it.home) townhouse(it.title, lot, sec.color, homeNo++);
    else { buildings.push(building(it, lot)); curbBay(lot, -6.2); }
  };
  const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  sectors.forEach((sec, k) => {
    const r = L.rects[k], blocksOf = [];
    for (let j = r.j0; j < r.j0 + r.h; j++) for (let i = r.i0; i < r.i0 + r.w; i++) blocksOf.push([i * P, j * P]);
    blocksOf.forEach(([cx, cz]) => slab(cx, cz));
    const lotsOf = ([cx, cz]) => [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([a, b]) => lotPlace(cx, cz, a, b));
    if (sec.reserve) {   // the Agent District keeps its order: offices, then half-block halls, then fenced plots
      let n = 0, plots = 1;
      blocksOf.forEach(([cx, cz], q) => {
        if (q === 0) { for (const lot of lotsOf([cx, cz])) fill(sec.items[n++], lot, sec); return; }
        plots++;
        if (sec.items[n] && sec.items[n].hall) { while (sec.items[n] && sec.items[n].hall) { const h = sec.items[n++], lot = lotPlace(cx, cz, 0, h.hall); places.push({ kind: h.place, lot, title: h.title }); curbBay(lot, -9); } }
        else places.push({ kind: 'plot', cx, cz, n: plots });
      });
    } else {             // scattered: alternate between the sector's blocks so the buildings spread out
      const pick = rng(hash('uttara-' + sec.id)), per = blocksOf.map(b => shuffle(lotsOf(b), pick));
      const slots = per[0].flatMap((_, q) => per.map(p => p[q])), used = new Map(sec.items.map((it, n) => [slots[n], it]));
      const spare = slots.filter(l => !used.has(l));
      for (const [lot, it] of used) if (lot) fill(it, lot, sec);
      emptyLots.push(...spare.map(lot => Object.assign(lot, { sec })));
    }
    const cx = r.i0 * P, cz = r.j0 * P;
    // district pylon at the first block's corner
    const py = new THREE.Mesh(box(2.4, 12, 2.4), std('py' + sec.id, { map: T.pylonTex(sec.name, sec.color) }));
    py.position.set(cx - 20.4, 6 + CURB, cz - 20.4); py.castShadow = true; root.add(py);
    S.add(darkGrey, box(2.8, .4, 2.8), M4(cx - 20.4, CURB + .2, cz - 20.4));
    obstacles.box(cx - 21.8, cz - 21.8, cx - 19, cz - 19);
    const lab = T.labelSprite(sec.name, sec.color); lab.position.set((districts[k].x0 + districts[k].x1) / 2, 70, (districts[k].z0 + districts[k].z1) / 2);
    lab.visible = false; lab.userData.overview = true; root.add(lab); districts[k].label = lab;
  });

  // Extra fuel stations on up to two empty lots far from the Service Center, the rest become homes.
  const home = services[0] ? services[0].icon : { x: 0, z: 0 };
  emptyLots.sort((a, b) => Math.hypot(b.ox - home.x, b.oz - home.z) - Math.hypot(a.ox - home.x, a.oz - home.z));
  const fuelLots = [];
  for (const lot of emptyLots) {
    if (fuelLots.length < 2 && fuelLots.every(f => Math.hypot(f.ox - lot.ox, f.oz - lot.oz) > 120) && Math.hypot(lot.ox - home.x, lot.oz - home.z) > 90) { fuelLots.push(lot); serviceLot('fuel', lot); }
    else fill(null, lot, lot.sec);
  }

  // Uttara Lake: a winding strip of water down the middle; the city roads cross it as bridges
  const water = std('water', { color: '#4fb3e8', roughness: .1, metalness: .2 }), rail = col('#e4e4df');
  const lake = { x0: LAKE * P - 17, x1: LAKE * P + 17, z0: -P / 2, z1: GH * P - P / 2 };
  for (let j = 0; j < GH; j++) {
    const cx = LAKE * P, cz = j * P, wd = 30 + (j % 3) * 3, dx = [-1, 1, 3, 0, -3][j % 5];
    slab(cx, cz);
    S.add(water, box(wd, .08, BLOCK), M4(cx + dx, GRASS + .03, cz));   // right up to the bridges, so it reads as one lake
    obstacles.box(cx + dx - wd / 2, cz - HALF + 1, cx + dx + wd / 2, cz + HALF - 1);
    for (const s of [-1, 1]) for (let k = -2; k <= 2; k++) T_.push([cx + dx + s * (wd / 2 + 1.4), cz + k * 7.5, .7 + rnd() * .3]);
    for (let k = -HALF + 2; k <= HALF - 2; k += 4) for (const z of [cz - HALF + .5, cz + HALF - .5]) S.add(rail, box(.2, 1.1, .2), M4(cx + k, .7, z));
    for (const z of [cz - HALF + .5, cz + HALF - .5]) S.add(rail, box(BLOCK - 4, .14, .14), M4(cx, 1.25, z));
  }
  // overhead road signs, like the ones on Uttara's main roads
  const roads = [['Sonargaon Janapath Rd', P + 8, P / 2, false], ['Sonargaon Janapath Rd', 7 * P + 8, P / 2, false], ['Road No. 3', 2 * P + 8, 1.5 * P, false], ['Shahjalal Avenue', 6 * P + 8, 2.5 * P, false],
    ['N3 · Airport Road', GW * P - P / 2, P + 8, true], ['Uttara Lake', LAKE * P - P / 2, 8, true]].filter(r => r[2] < sz1).map(([name, x, z, vertical]) => ({ name, x, z, vertical }));
  for (const rd of roads) {
    const t = T.signTex(rd.name, '#14653a', false), m = new THREE.MeshBasicMaterial({ map: t });
    for (const s of [-1, 1]) {
      const px = rd.x + (rd.vertical ? s * (ROAD / 2 + .4) : 0), pz = rd.z + (rd.vertical ? 0 : s * (ROAD / 2 + .4));
      S.add(darkGrey, cyl(.18, .22, 7, 8), M4(px, 3.5, pz)); obstacles.circle(px, pz, .35);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(10, 10 * 112 / 512), m);
      p.position.set(rd.x + (rd.vertical ? 0 : s * .12), 6, rd.z + (rd.vertical ? s * .12 : 0)); p.rotation.y = rd.vertical ? (s > 0 ? 0 : Math.PI) : s * Math.PI / 2; root.add(p);
    }
    S.add(darkGrey, box(rd.vertical ? ROAD + .8 : .16, .16, rd.vertical ? .16 : ROAD + .8), M4(rd.x, 7, rd.z));
  }

  // remaining cells become parks, parking lots or courts
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) if (!cells[j * GW + i] && i !== LAKE) { slab(i * P, j * P); park(i * P, j * P, rnd); }


  function building(it, lot) {
    const r = rng(hash(it.id + it.title)), accent = it.sector.color, f = it.floors, style = it.style;
    const dims = { office: [15, 12], glass: [14, 12], tower: [12, 12], shop: [15, 10], house: [12, 10] }[style] || [14, 11];
    const [w, d] = dims, H = f * 3.2;
    const add = (mat, geo, x, y, z, ry = 0, rx = 0, rz = 0) => S.add(mat, geo, lot.M.clone().multiply(M4(x, y, z, ry, rx, rz)));
    const gx = style === 'shop' ? 3.4 : style === 'house' ? 2.4 : 0, gw = 5, gh = style === 'house' ? 2.8 : style === 'shop' ? 3 : 3.3;
    const bx0 = gx - gw / 2, bx1 = gx + gw / 2;
    // body = back block + two front blocks beside the bay + a block above it
    const body = (mat, Hb) => {
      add(mat, fbox(-w / 2, w / 2, GRASS, GRASS + Hb, -d, -BAY), 0, 0, 0);
      add(mat, fbox(-w / 2, bx0, GRASS, GRASS + Hb, -BAY, 0), 0, 0, 0);
      add(mat, fbox(bx1, w / 2, GRASS, GRASS + Hb, -BAY, 0), 0, 0, 0);
      if (Hb - gh - .45 > .2) add(mat, fbox(bx0, bx1, GRASS + gh + .45, GRASS + Hb, -BAY, 0), 0, 0, 0);
    };

    // lot surface + driveway
    if (style === 'house') { // lawn, fence
      for (const s of [-1, 1]) add(white, box(.12, .9, 13), s * 10.3, .65, -3.5);
      add(white, box(4.6, .9, .12), 8.1, .65, 3.2);
      lotTrees(lot, r, 1 + (r() * 2 | 0));
    } else {
      add(concrete, box(20.6, .04, 19), 0, GRASS + .01, -3.4);
      if (r() < .7) lotTrees(lot, r, 1 + (r() * 2 | 0));
    }
    add(concrete, box(gw + .6, .05, 9.2), gx, GRASS + .02, 4.6);

    if (style === 'office' || style === 'glass' || style === 'tower') {
      body(mFacade[style], H);
      const top = style === 'glass' ? black : white;
      add(top, box(w + .5, .6, d + .5), 0, GRASS + H + .3, -d / 2);
      add(style === 'glass' ? darkGrey : roofGrey, box(w - .4, .06, d - .4), 0, GRASS + H + .62, -d / 2);
      add(top, box(w + .3, .5, d - BAY + .15), 0, GRASS + .25, -d / 2 - BAY / 2 - .07);   // plinth
      add(top, box(bx0 + w / 2 + .15, .5, BAY + .15), (bx0 - w / 2 - .15) / 2, GRASS + .25, -BAY / 2 + .07);
      add(top, box(w / 2 - bx1 + .15, .5, BAY + .15), (bx1 + w / 2 + .15) / 2, GRASS + .25, -BAY / 2 + .07);
      const rt = GRASS + H + .6;
      if (style === 'tower') {
        add(helipad, new THREE.CylinderGeometry(3.6, 3.6, .08, 28), -1.5, rt + .06, -d / 2 - 1.2);
        add(offWhite, box(3, 2.2, 3), w / 2 - 2.2, rt + 1.1, -d + 2.2);
      } else {
        const n = 2 + (r() * 3 | 0);
        for (let k = 0; k < n; k++) { const x = -w / 2 + 2 + r() * (w - 4), z = -d + 2 + r() * (d - 4); add(offWhite, box(1.7, 1.1, 1.7), x, rt + .55, z); add(darkGrey, cyl(.6, .6, .06, 12), x, rt + 1.13, z); }
        if (r() < .5) add(offWhite, box(4, 1.6, 2.4), w / 2 - 3, rt + .8, -d + 2);
      }
      // entrance canopy beside the garage
      const ex = bx1 + 1.6;
      add(top, box(2.6, .25, 2), ex, GRASS + 3.1, 1);
      add(glassMat, box(2, 2.6, .1), ex, GRASS + 1.3, .03);
    } else if (style === 'shop') {
      const Hs = f * 3.4;
      body(offWhite, Hs);
      add(col(accent), box(w + .3, .7, d + .3), 0, GRASS + Hs + .1, -d / 2);
      add(roofGrey, box(w - .2, .05, d - .2), 0, GRASS + Hs + .46, -d / 2);
      add(glassMat, box(6.4, 2.4, .12), -3.4, GRASS + 1.6, .02);
      add(white, box(6.8, .18, .2), -3.4, GRASS + 2.9, .05);
      add(std('aw' + accent, { map: T.awningTex(accent) }), box(7, .12, 1.8), -3.4, GRASS + 3.25, .85, 0, .35);
      if (f > 1) for (let x = -5; x <= 5; x += 3.4) add(glassMat, box(2, 1.6, .12), x, GRASS + 3.4 + 1.6, .02);
      const n = 1 + (r() * 2 | 0); for (let k = 0; k < n; k++) add(offWhite, box(1.6, 1, 1.6), -w / 2 + 3 + r() * (w - 6), GRASS + Hs + 1, -d + 3 + r() * (d - 6));
      if (r() < .4) for (let k = 0; k < 3; k++) add(solar, box(2.4, .08, 1.6), -4 + k * 2.6, GRASS + Hs + .9, -d / 2 - 1, 0, -.3);
      for (const s of [-1, 1]) add(col('#5c9d3c'), box(1.2, .5, .5), -3.4 + s * 2.2, GRASS + .25, .5);
    } else { // house
      const Hh = f * 3.1, wall = col(lighten(accent, .55));
      body(wall, Hh);
      add(white, box(w + .2, .3, d - BAY + .2), 0, GRASS + .15, -d / 2 - BAY / 2);
      const roof = cyl(1, 1, 1, 3); roof.rotateZ(Math.PI / 2); roof.rotateX(-Math.PI / 2);  // triangular prism along x, ridge up
      S.add(roofMat, roof, lot.M.clone().multiply(M4(0, GRASS + Hh + 1.1, -d / 2, 0, 0, 0, w + 1, 2.2, (d + 1.4) / 1.732)));
      add(white, box(.9, 2.6, .9), -w / 2 + 2.5, GRASS + Hh + 1.6, -d / 2 - 1.6);
      // porch
      add(white, box(4.8, .3, 2.4), -3.4, GRASS + .15, 1.2);
      add(slate, box(5.2, .2, 2.8), -3.4, GRASS + 3, 1.2);
      for (const s of [-1, 1]) add(white, cyl(.1, .1, 2.8, 6), -3.4 + s * 2.2, GRASS + 1.5, 2.2);
      add(col('#6b4b3a'), box(1.1, 2.2, .1), -3.4, GRASS + 1.25, .03);
      const win = (x, y) => { add(white, box(1.6, 1.5, .12), x, y, .03); add(glassMat, box(1.3, 1.2, .14), x, y, .04); };
      if (f > 1) { win(2.4, GRASS + Hh - 1.6); win(-3.4, GRASS + Hh - 1.6); }
      for (const z of [-3, -7]) for (const s of [-1, 1]) { add(white, box(.12, 1.5, 1.6), s * (w / 2 + .03), GRASS + 1.9, z); add(glassMat, box(.14, 1.2, 1.3), s * (w / 2 + .04), GRASS + 1.9, z); }
    }

    // garage: frame on the facade + a real bay you can drive into
    add(darkGrey, box(gw + .7, .45, .5), gx, GRASS + gh + .22, .15);
    for (const s of [-1, 1]) add(darkGrey, box(.35, gh, .5), gx + s * (gw / 2 + .17), GRASS + gh / 2, .15);
    add(bayFloor, box(gw, .04, BAY), gx, GRASS + .02, -BAY / 2);
    add(bayWall, box(gw, gh, .06), gx, GRASS + gh / 2, -BAY + .03);
    for (const s of [-1, 1]) add(bayWall, box(.06, gh, BAY), gx + s * (gw / 2 - .03), GRASS + gh / 2, -BAY / 2);
    add(bayWall, box(gw, .45, BAY), gx, GRASS + gh + .225, -BAY / 2);
    add(warmLit, box(gw - 1.4, .06, .5), gx, GRASS + gh - .04, -BAY / 2);
    add(col('#a87b4f'), box(2.6, 1.2, .05), gx - .7, GRASS + 1.9, -BAY + .08);
    for (let k = 0; k < 4; k++) add(darkGrey, box(.12, .5 + (k % 2) * .2, .05), gx - 1.6 + k * .55, GRASS + 2.0, -BAY + .12);
    add(col('#5b6168'), box(2.2, .9, .6), gx + 1, GRASS + .45, -BAY + .36);
    for (let k = 0; k < 3; k++) add(col('#1b1d20'), cyl(.36, .36, .26, 12), gx - gw / 2 + .55, GRASS + .14 + k * .27, -BAY + .7);
    // painted parking bay lines
    for (const s of [-1, 1]) add(lineMat, box(.12, .02, BAY - .6), gx + s * 1.3, GRASS + .05, -BAY / 2);

    // dynamic objects: door, sign, screen
    const grp = new THREE.Group(); grp.matrixAutoUpdate = false; grp.matrix.copy(lot.M); root.add(grp);
    const door = new THREE.Mesh(box(gw, gh, .1), garageMat); door.position.set(gx, GRASS + gh / 2, .12); door.castShadow = true; grp.add(door);

    const st = T.signTex(it.sign || it.title, accent, style === 'glass' ? false : r() < .35);
    const sMat = std('sign' + it.id, { map: st, roughness: .5, emissive: '#ffffff', emissiveMap: st, emissiveIntensity: 0 });
    signMats.push(sMat);
    const sw = Math.min(style === 'tower' ? 9 : w * .7, 9), sh = sw * 112 / 512;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), sMat);
    if (style === 'house') sign.position.set(-3.4, GRASS + 3.6, 2.62);
    else if (style === 'shop') { sign.position.set(-.8, GRASS + f * 3.4 + .1, .2); sign.scale.setScalar(.75); }
    else sign.position.set(gx + (w > 13 ? -.5 : 0), GRASS + gh + 1.3, .05);
    if (style === 'house') { sign.rotation.x = -.15; sign.scale.setScalar(.55); }
    grp.add(sign);
    if (style !== 'house' && style !== 'shop' && f >= 4) {   // rooftop sign, readable from far away
      const rs = new THREE.Mesh(new THREE.PlaneGeometry(sw * 1.2, sh * 1.2), sMat); rs.position.set(0, GRASS + H + .6 + sh * .6 + .5, -.6); grp.add(rs);
      add(darkGrey, box(sw * 1.2, sh * 1.2, .2), 0, GRASS + H + .6 + sh * .6 + .5, -.72);
      for (const s of [-1, 1]) add(darkGrey, box(.15, .9, .15), s * sw * .5, GRASS + H + .9, -.7);
    }

    // big screen in front of the building
    // on the far side of the garage (in driving direction), turned towards oncoming traffic
    const SX = -6.7, SZ = 4.8, SRY = .42, SB = 1.7;
    const sgM = lot.M.clone().multiply(M4(SX, 0, SZ, SRY));
    for (const s of [-1, 1]) S.add(darkGrey, cyl(.16, .18, SB + .4, 8), sgM.clone().multiply(M4(s * 2.3, GRASS + (SB + .4) / 2, -.2)));
    S.add(black, box(6.9, 4.0, .35), sgM.clone().multiply(M4(0, GRASS + SB + 2, -.15)));
    S.add(col(accent), box(6.9, .16, .37), sgM.clone().multiply(M4(0, GRASS + SB + 4.06, -.15)));
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 6.5 * T.SH / T.SW), opts.idleMat(it.sector));
    screen.position.set(SX, GRASS + SB + 2, SZ + .04); screen.rotation.y = SRY; grp.add(screen);

    // collisions (world space): the bay stays open, the door blocks it until it rolls up
    obBox(lot, -w / 2 - .3, -d - .3, w / 2 + .3, -BAY);
    obBox(lot, -w / 2 - .3, -BAY, bx0, .45);
    obBox(lot, bx1, -BAY, w / 2 + .3, .45);
    obBox(lot, gx - .1, -BAY, gx + 2.1, -BAY + .7);                 // workbench
    { const p = toWorld(lot, gx - gw / 2 + .55, -BAY + .7); obstacles.circle(p.x, p.z, .4); }
    const doorOb = obBox(lot, bx0, -.05, bx1, .3);
    for (const s of [-1, 1]) { const p = toWorld(lot, SX + s * 2.2, SZ); obstacles.circle(p.x, p.z, .45); }
    if (style === 'house') obBox(lot, -5.8, .2, -1, 2.6);
    let secretDoor = null;
    if (opts.secret && it.sector.id === 'hq' && !buildings.length) {   // a small door on the side of HQ: the hidden room
      const sxw = -w / 2 - .06;
      add(col('#5b3a2e'), box(.14, 2.3, 1.2), sxw, GRASS + 1.15, -9.5);
      add(col('#c9a227', { metalness: .6, roughness: .3 }), new THREE.SphereGeometry(.06, 8, 6), sxw - .1, GRASS + 1.1, -9.1);
      const ht = T.heartTex(), hm = std('heartKey', { map: ht, emissive: '#ffffff', emissiveMap: ht, emissiveIntensity: .8, transparent: true });
      const hk = new THREE.Mesh(new THREE.PlaneGeometry(.34, .34), hm); hk.position.set(sxw - .02, GRASS + 1.45, -8.65); hk.rotation.y = -Math.PI / 2; grp.add(hk);
      signMats.push(hm);
      const p = toWorld(lot, -w / 2 - 1.3, -9.5); secretDoor = { x: p.x, z: p.z, key: hk };
    }

    const dp = toWorld(lot, gx, 12.2), fr = toWorld(lot, gx, 4), b0 = toWorld(lot, bx0 + .3, -BAY + .4), b1 = toWorld(lot, bx1 - .3, -.4);
    const bayC = toWorld(lot, gx, -BAY / 2 + .2);
    // heading = direction of travel in the lane nearest the door (right-hand traffic)
    const rec = {
      it, door, gh, t: 0, screen, secretDoor, doorPoint: dp, front: fr, heading: lot.b > 0 ? Math.PI / 2 : -Math.PI / 2, lot, gx,
      bay: { x0: Math.min(b0.x, b1.x), x1: Math.max(b0.x, b1.x), z0: Math.min(b0.z, b1.z), z1: Math.max(b0.z, b1.z), cx: bayC.x, cz: bayC.z, h: lot.b > 0 ? 0 : Math.PI }
    };
    doorOb.door = rec;
    return rec;
  }

  /* ---------- service lots: fuel station, drive-thru café, my garage ---------- */
  function serviceLot(kind, lot, it) {
    const add = (mat, geo, x, y, z, ry = 0, rx = 0, rz = 0) => S.add(mat, geo, lot.M.clone().multiply(M4(x, y, z, ry, rx, rz)));
    const grp = new THREE.Group(); grp.matrixAutoUpdate = false; grp.matrix.copy(lot.M); root.add(grp);
    const plate = (text, color, light, wdt, x, y, z, ry = 0) => {
      const t = T.signTex(text, color, light), m = std('svs' + text + color, { map: t, roughness: .5, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0 });
      signMats.push(m); const p = new THREE.Mesh(new THREE.PlaneGeometry(wdt, wdt * 112 / 512), m); p.position.set(x, y, z); p.rotation.y = ry; grp.add(p);
    };
    const icon = toWorld(lot, 0, -4), road = toWorld(lot, 0, 12.2), heading = lot.b > 0 ? Math.PI / 2 : -Math.PI / 2;
    add(concrete, box(21, .05, 21.4), 0, GRASS + .02, -2);
    if (kind === 'fuel') {
      const red = col('#e8483b');
      add(white, box(17, .5, 9.4), 0, GRASS + 5.2, -3);
      add(red, box(17.2, .3, 9.6), 0, GRASS + 4.85, -3);
      add(warmLit, box(15, .05, 7.6), 0, GRASS + 4.68, -3);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) add(solar, box(3.8, .08, 3.9), -5.9 + i * 3.95, GRASS + 5.75, -5.1 + j * 4.15, 0, -.12);
      const segs = [];
      for (const ix of [-3.3, 3.3]) {
        add(concrete, box(1.3, .28, 5.8), ix, GRASS + .14, -3);
        for (const pz of [-5.4, -.6]) add(white, cyl(.18, .18, 4.6, 8), ix, GRASS + 2.55, pz);
        add(white, box(.85, 1.8, .55), ix, GRASS + 1.18, -3);
        add(red, box(.87, .3, .57), ix, GRASS + 2.0, -3);
        for (const s of [-1, 1]) add(std('pumpScr', { color: '#0b1220', emissive: '#4cc2ff', emissiveIntensity: .4 }), box(.04, .35, .3), ix + s * .44, GRASS + 1.55, -3);
        for (const s of [-1, 1]) add(col('#1b1d20'), box(.06, .9, .06), ix + s * .46, GRASS + .9, -2.6);
        const a = toWorld(lot, ix, -5.2), b = toWorld(lot, ix, -.8); segs.push([a.x, a.z, b.x, b.z]);
        obBox(lot, ix - .7, -6, ix + .7, 0);
      }
      // kiosk
      add(white, box(12, 3.6, 4), 0, GRASS + 1.8, -11);
      add(red, box(12.2, .5, 4.2), 0, GRASS + 3.75, -11);
      add(glassMat, box(7, 2.2, .1), -1.5, GRASS + 1.4, -8.97);
      add(col('#3d6fb6'), box(1.2, 1, .7), 4.2, GRASS + .5, -8.6);
      plate('FUEL & SNACKS', '#e8483b', false, 7, 0, GRASS + 3.2, -8.94);
      obBox(lot, -6.2, -13.2, 6.2, -8.8);
      // price pylon by the road
      add(darkGrey, box(.3, 4, .3), -8.6, GRASS + 2, 5.5);
      plate('⛽ FUEL', '#e8483b', false, 3.2, -8.6, GRASS + 4.4, 5.62);
      add(darkGrey, box(3.3, .9, .1), -8.6, GRASS + 4.4, 5.55);
      { const p = toWorld(lot, -8.6, 5.5); obstacles.circle(p.x, p.z, .4); }
      services.push({ type: 'fuel', segs, icon, road, heading, label: 'Fuel station' });
    } else if (kind === 'cafe') {
      const cream = col('#f4e6cf'), brown = col('#6b4226'), dk = col('#3a2416');
      add(cream, box(9, 3.8, 7), -5, GRASS + 1.9, -9);
      add(brown, box(9.3, .5, 7.3), -5, GRASS + 4.0, -9);
      add(glassMat, box(6, 2.2, .1), -5.6, GRASS + 1.5, -5.47);
      add(std('awCafe', { map: T.awningTex('#6b4226') }), box(7, .12, 1.6), -5.4, GRASS + 3.05, -4.75, 0, .35);
      plate('DRIVE-THRU CAFÉ', '#6b4226', false, 7, -5, GRASS + 4.0, -5.33);
      // drive-thru window on the lane side
      add(dk, box(.2, 1.5, 2), -.45, GRASS + 1.8, -9);
      add(warmLit, box(.12, 1.1, 1.6), -.38, GRASS + 1.8, -9);
      add(brown, box(1.2, .12, 2.6), .1, GRASS + 2.75, -9, 0, 0, -.3);
      plate('DRIVE THRU →', '#6b4226', true, 2.6, -.32, GRASS + 3.25, -9, Math.PI / 2);
      // giant coffee cup on the roof
      add(col('#ffffff'), cyl(1.3, 1, 2.4, 16), -5, GRASS + 5.45, -9);
      add(brown, cyl(1.32, 1.16, .7, 16), -5, GRASS + 5.3, -9);
      add(dk, cyl(1.4, 1.4, .22, 16), -5, GRASS + 6.7, -9);
      const handle = new THREE.TorusGeometry(.6, .16, 8, 16); add(col('#ffffff'), handle, -3.7, GRASS + 5.5, -9, Math.PI / 2);
      // menu board on the lane
      const mt = T.menuBoard(DRINKS), mm = std('menuB', { map: mt, emissive: '#ffffff', emissiveMap: mt, emissiveIntensity: .15 }); signMats.push(mm);
      add(darkGrey, box(.15, 1.6, .15), 1.1, GRASS + .8, -3.6);
      const mb = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.65), mm); mb.position.set(1.1, GRASS + 2.3, -3.6); mb.rotation.y = Math.PI / 2 - .25; grp.add(mb);
      add(dk, box(.1, 1.8, 2.4), 1.05, GRASS + 2.3, -3.6, -.25);
      { const p = toWorld(lot, 1.1, -3.6); obstacles.circle(p.x, p.z, .35); }
      // lane markings
      for (let z = 7; z > -12; z -= 2.5) add(lineMat, box(.2, .02, 1.2), 4.6, GRASS + .05, z);
      // patio tables with umbrellas (people sit here)
      const chairs = [];
      for (const [tx, tz] of [[-6.6, -.6], [-2.6, -.6]]) {
        add(white, cyl(.5, .5, .06, 12), tx, GRASS + .78, tz); add(darkGrey, cyl(.05, .05, .78, 6), tx, GRASS + .39, tz);
        add(darkGrey, cyl(.04, .04, 2.4, 6), tx, GRASS + 1.2, tz); add(std('umb', { color: '#c0392b', flatShading: true }), new THREE.ConeGeometry(1.4, .6, 8), tx, GRASS + 2.5, tz);
        for (const s of [-1, 1]) { add(col('#6b4226'), box(.45, .45, .45), tx + s * .85, GRASS + .22, tz); add(col('#6b4226'), box(.08, .5, .45), tx + s * 1.05, GRASS + .65, tz); const wpt = toWorld(lot, tx + s * .85, tz); const ap = toWorld(lot, tx + s * .85, -1.9), ch = { ap, x: wpt.x, z: wpt.z, ry: lot.ry + (s > 0 ? Math.PI / 2 : -Math.PI / 2), y: GRASS + .45, chair: true }; benches.push(ch); chairs.push(ch); }
        const p = toWorld(lot, tx, tz); obstacles.circle(p.x, p.z, 1.1);
      }
      obBox(lot, -9.7, -12.7, -.3, -5.3);
      // walk-up counter for people on foot
      add(brown, box(2.6, 1.1, .6), -7.4, GRASS + .55, -4.2);
      add(col('#e9d8bd'), box(2.8, .08, .8), -7.4, GRASS + 1.14, -4.2);
      for (const s of [-1, 1]) add(brown, box(.2, 1.1, 1.2), -7.4 + s * 1.4, GRASS + .55, -4.8);
      add(warmLit, box(2.2, .9, .06), -7.4, GRASS + 1.9, -5.42);
      plate('ORDER HERE', '#6b4226', true, 2.4, -7.4, GRASS + 2.75, -5.4);
      obBox(lot, -8.8, -5.4, -6, -3.85);
      const win = toWorld(lot, 1.9, -9), ctr = toWorld(lot, -7.4, -3.1), bar = toWorld(lot, -7.4, -4.85), entry = toWorld(lot, -4.6, 8.5), mid = toWorld(lot, -4.6, -2.3);
      services.push({ type: 'cafe', x: win.x, z: win.z, icon, road, heading, label: 'Drive-thru café', counter: { x: ctr.x, z: ctr.z, h: lot.ry }, barista: { x: bar.x, z: bar.z, h: lot.ry + Math.PI }, entry, mid, chairs });
    } else if (kind === 'workspace') {   // built by workspace.js, which needs the lot
      services.push({ type: 'workspace', lot, icon, road, heading, label: it.title });
    } else if (kind === 'garage') {
      const conc = col('#b9bbbe'), blue = col('#1d5fd1');
      for (const lv of [3.4, 6.8]) {
        add(conc, box(18, .35, 12.6), 0, GRASS + lv, -6.8);
        add(conc, box(18, .9, .25), 0, GRASS + lv + .6, -.6); add(conc, box(.25, .9, 12.6), -9, GRASS + lv + .6, -6.8); add(conc, box(.25, .9, 12.6), 9, GRASS + lv + .6, -6.8);
        add(blue, box(18.1, .18, .3), 0, GRASS + lv + .2, -.52);
      }
      for (const px of [-8.6, -3.2, 3.2, 8.6]) for (const pz of [-12.6, -6.8, -1]) {
        add(conc, box(.5, 6.8, .5), px, GRASS + 3.4, pz);
        if (!(pz === -1 && Math.abs(px) < 4)) { const p = toWorld(lot, px, pz); obstacles.circle(p.x, p.z, .4); }
      }
      add(conc, box(18, 3.4, .3), 0, GRASS + 1.7, -13);
      obBox(lot, -9.2, -13.3, 9.2, -12.8);
      add(warmLit, box(5, .05, 10), 0, GRASS + 3.2, -6.8);
      // turntable where your car waits
      add(col('#2d3139'), cyl(3, 3, .08, 28), 0, GRASS + .05, -6.5);
      add(std('ring', { color: '#4cc2ff', emissive: '#4cc2ff', emissiveIntensity: .5 }), new THREE.TorusGeometry(3, .06, 6, 40), 0, GRASS + .1, -6.5, 0, Math.PI / 2);
      // a few cars on the upper decks
      const r = rng(5), types = Object.keys(CAR_TYPES);
      for (let k = 0; k < 4; k++) {
        const car = makeCar(PAINTS[(k * 3) % PAINTS.length], { type: types[(k + 1) % types.length] });
        S.addObject(car, lot.M.clone().multiply(M4(-6 + k * 4, GRASS + (k % 2 ? 7 : 3.6), -7 + r(), (k % 2) * Math.PI)));
      }
      // signs
      const pm = std('psign', { map: T.parkingSign(), emissive: '#ffffff', emissiveMap: T.parkingSign(), emissiveIntensity: 0 }); signMats.push(pm);
      add(darkGrey, box(.3, 7, .3), 9.6, GRASS + 3.5, 1);
      const ps = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), pm); ps.position.set(9.6, GRASS + 7.4, 1.17); grp.add(ps);
      add(darkGrey, box(2.5, 2.5, .2), 9.6, GRASS + 7.4, 1.02);
      { const p = toWorld(lot, 9.6, 1); obstacles.circle(p.x, p.z, .4); }
      plate('MY GARAGE', '#1d5fd1', false, 7, 0, GRASS + 4.55, -.4);
      const pt = toWorld(lot, 0, -6.2);
      services.push({ type: 'garage', x: pt.x, z: pt.z, icon, road, heading, label: 'My Garage' });
    }
  }

  function park(cx, cz, r) {
    const kind = r();
    if (kind < .34) {                     // parking lot with parked cars
      S.add(asphalt, box(36, .05, 36), M4(cx, GRASS + .01, cz));
      for (let row = -1; row <= 1; row += 2) for (let k = -4; k <= 4; k++) {
        const x = cx + k * 3.6, z = cz + row * 9;
        S.add(lineMat, plane, M4(x - 1.8, GRASS + .05, z, 0, 0, 0, .15, 1, 6));
        if (r() >= .7) spaces.push({ x, z, h: row > 0 ? 0 : Math.PI, lot: true });
        else {
          parked.push({ x, z, y: GRASS, h: row > 0 ? 0 : Math.PI, color: randomCarColor(r), type: randomCarType(r) });
        }
      }
      for (let k = 0; k < 6; k++) T_.push([cx - 17 + k * 6.8, cz, 1]);
    } else if (kind < .55) {              // basketball court + trees
      S.add(col('#d5643a'), box(26, .05, 16), M4(cx, GRASS + .02, cz - 6));
      S.add(col('#3e8f5b'), box(22, .06, 12), M4(cx, GRASS + .03, cz - 6));
      S.add(lineMat, box(.15, .07, 12), M4(cx, GRASS + .04, cz - 6));
      for (const s of [-1, 1]) { S.add(darkGrey, cyl(.1, .1, 3.4, 6), M4(cx + s * 11.5, GRASS + 1.7, cz - 6)); S.add(white, box(.1, 1, 1.6), M4(cx + s * 11.2, GRASS + 3.2, cz - 6)); }
      for (let k = 0; k < 9; k++) T_.push([cx - 18 + r() * 36, cz + 6 + r() * 12, .9 + r() * .5]);
    } else {                              // park with a pond
      const pond = new THREE.CylinderGeometry(7, 7, .1, 20);
      S.add(std('water', { color: '#4fb3e8', roughness: .1, metalness: .2 }), pond, M4(cx + 5, GRASS + .03, cz + 4, 0, 0, 0, 1, 1, .7));
      for (let k = 0; k < 16; k++) { const x = cx - 18 + r() * 36, z = cz - 18 + r() * 36; if (Math.hypot(x - cx - 5, (z - cz - 4) / .7) > 8.5) T_.push([x, z, .8 + r() * .7]); }
      for (let k = 0; k < 2; k++) { S.add(col('#8a5a3c'), box(2.4, .5, .7), M4(cx - 8 + k * 6, GRASS + .45, cz - 10)); benches.push({ x: cx - 8 + k * 6, z: cz - 10, ry: Math.PI, y: GRASS + .7 }); }
    }
  }

  /* lamps (skipping the corners taken by district pylons) */
  const pyl = districts.map(d => [d.rect.i0 * P - 20.4, d.rect.j0 * P - 20.4]);
  const lampSpots = [];
  const lampMat = std('lamp', { color: '#fff6d8', emissive: '#ffe9a8', emissiveIntensity: .5 });
  for (const [x, z, ry] of lamps) {
    if (pyl.some(([a, b]) => Math.hypot(a - x, b - z) < 3)) continue;
    S.add(darkGrey, cyl(.09, .13, 6, 6), M4(x, CURB + 3, z));
    const m = M4(x, 0, z, ry);
    S.add(darkGrey, box(.1, .1, 1.6), m.clone().multiply(M4(0, CURB + 5.95, -.75)));
    S.add(lampMat, box(.4, .12, .7), m.clone().multiply(M4(0, CURB + 5.85, -1.4)));
    lampSpots.push([x - Math.sin(ry) * 1.4, z - Math.cos(ry) * 1.4]);
    obstacles.circle(x, z, .3);
  }
  for (const [x, z] of trees) obstacles.circle(x, z, .7);

  /* forest ring + wind turbines (outside the city, like the reference) */
  const fr = rng(7);
  for (let k = 0; k < 1400; k++) {
    const x = sx0 - 160 + fr() * (sx1 - sx0 + 320), z = sz0 - 160 + fr() * (sz1 - sz0 + 320);
    if (x > sx0 - 14 && x < sx1 + 14 && z > sz0 - 14 && z < sz1 + 14) continue;
    if (z < sz0 - 20 && z > sz0 - 60) continue;          // keep the turbine strip open
    if (NP && NP.keepOut(x, z)) continue;                // countryside roads, lakes, the viewpoint
    if (outskirts({ x0: sx0, z0: sz0, x1: sx1, z1: sz1 }).noTree(x, z)) continue;
    { const F = farmArea({ x0: sx0, z0: sz0, x1: sx1, z1: sz1 }); if (x > F.x0 - 6 && x < F.x1 + 6 && z > F.z0 - 6 && z < F.z1 + 6) continue; }
    trees.push([x, z, 1 + fr() * .9]);
  }
  const turbines = [];
  for (let x = sx0 + 10; x < sx1; x += 48) {
    const tz = sz0 - 40, tw = new THREE.Group(); tw.position.set(x, 0, tz);
    S.add(white, cyl(.5, .9, 30, 10), M4(x, 15, tz));
    S.add(col('#d23b3b'), cyl(.92, .92, 1.2, 10), M4(x, 3, tz));
    S.add(white, box(1.4, 1.4, 3), M4(x, 30.4, tz + .6));
    const rotor = new THREE.Group(); rotor.position.set(0, 30.4, -1.1);
    for (let b = 0; b < 3; b++) { const bl = new THREE.Mesh(box(.5, 12, .25), white); bl.geometry.translate(0, 6, 0); bl.rotation.z = b * Math.PI * 2 / 3; bl.castShadow = true; rotor.add(bl); }
    rotor.add(new THREE.Mesh(new THREE.SphereGeometry(.7, 8, 6), white));
    tw.add(rotor); root.add(tw); turbines.push(rotor); rotor.rotation.z = fr() * 6;
  }

  /* trees -> two instanced meshes */
  const TG = treeGeoms();
  const trunkI = new THREE.InstancedMesh(TG.trunk, col('#7a5236'), trees.length);
  const leafI = new THREE.InstancedMesh(TG.leaves, std('leaf', { color: '#ffffff', flatShading: true, roughness: .9 }), trees.length);
  const lc = new THREE.Color(), tr = rng(11);
  trees.forEach(([x, z, s], k) => {
    const onBlock = x > sx0 && x < sx1 && z > sz0 && z < sz1, y = onBlock ? GRASS : NP ? Math.max(0, NP.groundY(x, z)) : 0;
    const m = M4(x, y, z, tr() * 6, 0, 0, s, s * (.9 + tr() * .3), s);
    trunkI.setMatrixAt(k, m); leafI.setMatrixAt(k, m);
    leafI.setColorAt(k, lc.setHSL(.24 + tr() * .07, .55 + tr() * .15, .42 + tr() * .12));
  });
  for (const m of [trunkI, leafI]) { m.castShadow = true; m.receiveShadow = true; root.add(m); }

  S.build(root);

  const blockAt = (x, z) => {
    const i = Math.floor((x + P / 2) / P), j = Math.floor((z + P / 2) / P);
    return i >= 0 && j >= 0 && i < GW && j < GH ? { i, j, sector: cells[j * GW + i] } : null;
  };
  const onSlab = (x, z) => { const b = blockAt(x, z); if (!b) return false; return Math.abs(x - b.i * P) < HALF && Math.abs(z - b.j * P) < HALF; };
  const night = { facades: Object.values(mFacade), glass: glassMat, lamp: lampMat, warm: warmLit, signs: signMats, hl: std('hl', { color: '#fff7d6', emissive: '#fff1b8', emissiveIntensity: .6 }), tl: std('tl', { color: '#c81e1e', emissive: '#c81e1e', emissiveIntensity: .4 }) };
  const blocks = []; for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) blocks.push({ x: i * P, z: j * P, sector: cells[j * GW + i] });
  return { root, places, buildings, districts, obstacles, turbines, GW, GH, bounds: { x0: sx0, z0: sz0, x1: sx1, z1: sz1 }, blockAt, onSlab, cells, services, benches, lampSpots, blocks, night, lake, roads, spaces, parked, HALF, ROAD, nature: NP };
}
