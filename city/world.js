/* City generator: puts the sectors on Uttara's real streets (map.js) and builds low-poly geometry.
   Static geometry is merged per material and map cell, so what is behind the camera is not drawn. */
import { townhouses } from './homes.js';
import { buildMap, LOT_F, LOT_B } from './map.js';
import { apartment, FLOOR } from './blocks.js';
import { streetLife, pocket, bench, SHOPS } from './street.js';
import { MAP } from './uttara.js';
import * as THREE from 'three';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';
import * as T from './textures.js';

export const CURB = 0.18, GRASS = 0.2;

/* ---------- small helpers ---------- */
export const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
export const rng = seed => { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; };
export const M4 = (x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cyl = (rt, rb, h, n = 10) => new THREE.CylinderGeometry(rt, rb, h, n);
/* farmland south of the railway (farms.js builds it; the forest keeps clear of it) */
export const farmArea = b => ({ x0: b.x0 + 40, x1: b.x0 + 580, z0: b.z1 + 24, z1: b.z1 + 124 });
/* a point on a sidewalk loop, plus the walking direction there (people, pets, taxi riders) */
export function loopAt(b, s) {
  s = ((s % b.per) + b.per) % b.per;
  for (let k = 0; ; k++) {
    const p = b.pts[k], q = b.pts[(k + 1) % b.pts.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (s <= len || k === b.pts.length - 1) { const dx = (q[0] - p[0]) / len, dz = (q[1] - p[1]) / len; return { x: p[0] + dx * s, z: p[1] + dz * s, dx, dz }; }
    s -= len;
  }
}
/* where each portfolio sector sits on the map, in the order the sectors come */
const AREAS = [['10', -285, -18], ['14', -634, -18], ['11', -285, -432], ['4', 368, -3], ['7', -307, 461], ['13', -634, -410], ['9', 368, -410], ['6', 630, -18],
  ['5', -634, 461], ['3', 368, 636], ['12', -1027, 69], ['8', 630, 592], ['15', -111, 723], ['16', -1070, -476], ['1', 1044, 69]];
const lighten = (hex, k) => '#' + new THREE.Color(hex).lerp(new THREE.Color('#ffffff'), k).getHexString();

/* Material cache */
const MAT = {};
export const std = (key, o) => MAT[key] || (MAT[key] = new THREE.MeshStandardMaterial({ roughness: .85, metalness: 0, ...o }));
export const col = (hex, extra = {}) => std('c' + hex + JSON.stringify(extra), { color: hex, ...extra });

/* Merges many geometries per material into one mesh each. */
const MATTE = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, metalness: 0 });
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
    // every plain matte colour shares one vertex-coloured material, so a cell draws them in one go
    const matte = [];
    for (const [mat, list] of this.m) {
      if (!plain(mat) || mat.roughness < .7 || mat.metalness || mat.flatShading || mat.polygonOffset || mat.side !== THREE.FrontSide || !mat.visible) continue;
      const { r, g, b } = mat.color, rgb = [r, g, b].map(v => Math.round(v * 65535));
      for (const geo of list) {
        const c = new Uint16Array(geo.attributes.position.count * 3);
        for (let i = 0; i < c.length; i += 3) c.set(rgb, i);
        matte.push(geo.setAttribute('color', new THREE.BufferAttribute(c, 3, true)));
      }
      this.m.delete(mat);
    }
    if (matte.length) this.m.set(MATTE, matte);
    for (const [mat, list] of this.m) {
      const cells = new Map();
      for (const g of list) {
        g.computeBoundingBox(); const b = g.boundingBox, k = Math.floor((b.min.x + b.max.x) / 640) + ',' + Math.floor((b.min.z + b.max.z) / 640);
        if (!cells.has(k)) cells.set(k, []); cells.get(k).push(g);
      }
      for (const part of cells.values()) for (let i = 0; i < part.length; i += 4000) {
        const mesh = new THREE.Mesh(mergeGeometries(part.slice(i, i + 4000)), mat);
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
  const map = buildMap(MAP), sx0 = -map.W, sz0 = -map.H, sx1 = map.W, sz1 = map.H;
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
  const trees = [], lamps = [], detail = [];
  const buildings = [], districts = [];
  // textures / materials
  const FX = { office: T.facade('office'), glass: T.facade('glass'), tower: T.facade('tower') };
  const lit = k => ({ emissive: '#ffffff', emissiveMap: T.litWindows(k, k.length * 7919), emissiveIntensity: 0 });
  const mFacade = { office: std('f_office', { map: FX.office, roughness: .6, ...lit('office') }), glass: std('f_glass', { map: FX.glass, roughness: .35, metalness: .3, ...lit('glass') }), tower: std('f_tower', { map: FX.tower, roughness: .6, ...lit('tower') }) };
  const white = col('#f3f3f0'), offWhite = col('#e4e4df'), concrete = col('#c9c9c4'), darkGrey = col('#3b3f46'), black = col('#202328');
  const roofGrey = col('#a8acb1'), slate = col('#4a5160'), roofMat = col('#4a5160', { flatShading: true }), asphalt = col('#3d4046', { roughness: .95 }), sidewalk = col('#d8d8d3'), grass = col('#79c043');
  const lineMat = col('#f4f4f4', { roughness: .7 }), glassMat = std('glassW', { color: '#7aa7d6', roughness: .15, metalness: .3, emissive: '#ffcf7a', emissiveIntensity: 0 });
  const bayWall = col('#c3c6ca'), bayFloor = col('#9a9c9f'), warmLit = std('warmLit', { color: '#ffe2ad', emissive: '#ffd089', emissiveIntensity: .25 });
  const places = [], benches = [], services = [], signMats = [], spaces = [], parked = [];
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
  /* ---------- ground, streets, water ---------- */
  const T_ = trees, rnd = rng(hash(sectors.map(s => s.items.length).join()));
  const G = 1500, gm = col('#86c64f', { roughness: 1 });
  // grass as a frame round the town, never under it, so the two grounds cannot flicker through each other
  for (const [x0, z0, x1, z1] of [[sx0 - G, sz0 - G, sx1 + G, sz0], [sx0 - G, sz1, sx1 + G, sz1 + G], [sx0 - G, sz0, sx0, sz1], [sx1, sz0, sx1 + G, sz1]]) {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), gm); g.rotation.x = -Math.PI / 2; g.position.set((x0 + x1) / 2, -.02, (z0 + z1) / 2); g.receiveShadow = true; root.add(g);
  }
  { const g = new THREE.Mesh(new THREE.PlaneGeometry(sx1 - sx0, sz1 - sz0), col('#b9bfa9', { roughness: 1 })); g.rotation.x = -Math.PI / 2; g.position.y = -.02; g.receiveShadow = true; root.add(g); }   // built-up ground inside town
  /* flat layers over the ground; polygonOffset keeps them from flickering far away */
  const flat = (key, color, level) => std(key, { color, roughness: .95, polygonOffset: true, polygonOffsetFactor: -level, polygonOffsetUnits: -level * 2 });
  const pave = flat('pave', '#d8d8d3', 1), tarmac = flat('tarmac', '#3d4046', 2), paintW = flat('paintW', '#f4f4f4', 3), paintY = flat('paintY', '#f2c12e', 3);
  const water = flat('water', '#4fb3e8', 1); water.roughness = .15; water.metalness = .2;
  const plane = new THREE.PlaneGeometry(1, 1); plane.rotateX(-Math.PI / 2);
  const disc = new THREE.CircleGeometry(1, 10); disc.rotateX(-Math.PI / 2);
  const mark = (mat, x, z, ry, w, len, y = .05) => S.add(mat, plane, M4(x, y, z, ry, 0, 0, w, 1, len));
  for (const r of map.roads) {
    for (let k = 0; k < r.pts.length; k++) {
      const [ax, az] = r.pts[k];
      S.add(pave, disc, M4(ax, .012, az, 0, 0, 0, r.hw + 1.4, 1, r.hw + 1.4)); S.add(tarmac, disc, M4(ax, .03, az, 0, 0, 0, r.hw, 1, r.hw));
      if (k === r.pts.length - 1) break;
      const [bx, bz] = r.pts[k + 1], len = Math.hypot(bx - ax, bz - az), ry = Math.atan2(bx - ax, bz - az), mx = (ax + bx) / 2, mz = (az + bz) / 2;
      mark(pave, mx, mz, ry, 2 * r.hw + 2.8, len, .012); mark(tarmac, mx, mz, ry, 2 * r.hw, len, .03);
      if (r.c === 0) mark(paintY, mx, mz, ry, .3, len);
      else if (r.c === 1) for (let d = 3; d < len - 2; d += 9) mark(paintW, ax + (bx - ax) * d / len, az + (bz - az) * d / len, ry, .25, 3.5);
    }
  }
  for (const poly of map.water) {
    const g = new THREE.ShapeGeometry(new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)))); g.rotateX(-Math.PI / 2);
    S.add(water, g, M4(0, .008, 0));
    for (let k = 1; k < poly.length; k++) {   // trees along the bank
      const [ax, az] = poly[k - 1], [bx, bz] = poly[k], len = Math.hypot(bx - ax, bz - az);
      for (let d = 4; d < len; d += 14) { const x = ax + (bx - ax) * d / len + rnd() * 3 - 1.5, z = az + (bz - az) * d / len + rnd() * 3 - 1.5; if (map.roadAt(x, z) < 0 && !map.waterAt(x, z)) T_.push([x, z, .7 + rnd() * .4]); }
    }
  }

  /* ---------- lots ---------- */
  const lotRects = new Map();   // for "is this point on a pavement slab?"
  const slab = lot => {
    for (let i = Math.floor(lot.x0 / 64); i <= Math.floor(lot.x1 / 64); i++) for (let j = Math.floor(lot.z0 / 64); j <= Math.floor(lot.z1 / 64); j++) {
      const k = i + ',' + j; if (!lotRects.has(k)) lotRects.set(k, []); lotRects.get(k).push(lot);
    }
  };
  const onSlab = (x, z) => (lotRects.get(Math.floor(x / 64) + ',' + Math.floor(z / 64)) || []).some(l => x > l.x0 && x < l.x1 && z > l.z0 && z < l.z1);
  const lamps_ = lamps, blocks = [];
  /* a claimed piece of land becomes a lot: ry/b turn the building to face its street, a says which side the side garage goes */
  let lotNo = 0;
  const lotOf = l => {
    if (!l) throw new Error('no room left on the map');
    const ry = l.b > 0 ? 0 : Math.PI, lot = { ...l, ry, a: l.hx > 11 ? 0 : (lotNo++ % 2 ? 1 : -1), M: M4(l.ox, 0, l.oz, ry) };
    slab(lot);
    return lot;
  };
  /* pave a lot, light it and give its sidewalk to the walkers */
  const dress = lot => {
    const w = lot.x1 - lot.x0, d = lot.z1 - lot.z0, cz = (lot.z0 + lot.z1) / 2;
    S.add(sidewalk, box(w, CURB, d), M4(lot.ox, CURB / 2, cz));
    S.add(grass, box(w - 2, GRASS - CURB + .02, d - 4), M4(lot.ox, (GRASS + CURB) / 2, cz));
    lamps_.push([lot.ox + lot.hx - .6, lot.oz + lot.b * 8.4, lot.b > 0 ? Math.PI : 0]);
    const x0 = lot.ox - lot.hx + 1, x1 = lot.ox + lot.hx - 1, z0 = lot.oz + lot.b * 7, z1 = lot.oz + lot.b * 8.4;
    blocks.push({ x: lot.ox, z: (z0 + z1) / 2, road: lot.b, pts: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], per: 2 * (x1 - x0) + 2 * Math.abs(z1 - z0) });
    if (blocks.length % 3 === 0) { const x = lot.ox - 3, z = lot.oz + lot.b * 6.4; S.add(col('#8a5a3c'), box(2.4, .5, .7), M4(x, GRASS + .45, z)); benches.push({ x, z, ry: lot.ry, y: GRASS + .7 }); }
  };
  const toWorld = (lot, x, z) => { const s = lot.b > 0 ? 1 : -1; return { x: lot.ox + x * s, z: lot.oz + z * s }; };
  const lotTrees = (lot, r, n) => { for (let k = 0; k < n; k++) { const side = r() < .5 ? -1 : 1, w = toWorld(lot, side * (9.4 + r() * .6), -12 + r() * 14); T_.push([w.x, w.z, .8 + r() * .5]); } };

  const townhouse = (title, lot, color, index) => {
    townhouses({ title, home: index % 2 ? 'houses' : 'flats', sector: { color } }, lot, index, { S, root, fbox, glass: glassMat, toWorld: (x, z) => toWorld(lot, x, z), block: (x0, z0, x1, z1) => obBox(lot, x0, z0, x1, z1) });
    curbBay(lot, -6.2);
  };
  let homeNo = 0;
  const fill = (it, lot, sec) => {
    if (it.place) { places.push({ kind: it.place, lot, title: it.title }); curbBay(lot, it.hall ? -9 : 6.2 * lot.a * lot.b); }
    else if (it.service) serviceLot(it.service, lot, it);
    else if (it.home) townhouse(it.title, lot, sec.color, homeNo++);
    else { buildings.push(building(it, lot)); curbBay(lot, -6.2); }
  };

  // Arshee's house gets its spot first, near the middle of town (arshee.js builds on it)
  const arsheeLot = lotOf(map.claim(11, -190, 60)); dress(arsheeLot);
  const owned = [];
  // every portfolio and agent building (and the café their reports go to) packs into Sector 7; the rest keep their own sectors
  const S7 = AREAS.find(a => a[0] === '7');
  sectors.forEach((sec, k) => {
    const own = !(sec.service || sec.id === 'town' || sec.id === 'homes');
    const [no, ax, az] = own ? S7 : AREAS[k % AREAS.length], x = ax, z = az + (!own && k >= AREAS.length ? 180 : 0), pick = rng(hash('uttara-' + sec.id)), mine = [];
    sec.area = `Sector ${no}`; sec.name = `${sec.area} · ${sec.name}`;
    for (const it of sec.items) {   // Sector 7 takes the nearest free lot; other buildings scatter around their sector's streets
      const hx = it.hall ? 20 : 11, packed = own || it.service === 'workspace';
      const lot = lotOf(packed ? map.claim(hx, S7[1], S7[2]) : map.claim(hx, x + (pick() - .5) * 220, z + (pick() - .5) * 220, mine, 55));
      mine.push(lot); dress(lot); fill(it, lot, sec);
    }
    if (sec.reserve) for (let n = 3; n <= 6; n++) { const lot = lotOf(map.claim(11, x, z)); mine.push(lot); dress(lot); places.push({ kind: 'plot', lot, n }); }
    owned.push(mine);
    const mid = k_ => mine.reduce((n, l) => n + l[k_], 0) / mine.length;   // so the HUD names whichever cluster you are in
    const cx = own ? mid('ox') : x, cz = own ? mid('oz') : z;
    districts.push({ sector: sec, x: cx, z: cz });
    // district pylon at the first lot's corner
    const first = mine[0], p = toWorld(first, -first.hx + .9, 7.6);
    const py = new THREE.Mesh(box(1.5, 12, 1.5), std('py' + sec.id, { map: T.pylonTex(sec.name, sec.color) }));
    py.position.set(p.x, 6 + CURB, p.z); py.castShadow = true; root.add(py);
    S.add(darkGrey, box(1.8, .4, 1.8), M4(p.x, CURB + .2, p.z));
    obstacles.box(p.x - .8, p.z - .8, p.x + .8, p.z + .8);
    const lab = T.labelSprite(sec.name, sec.color); lab.position.set(cx, 70, cz);
    lab.visible = false; lab.userData.overview = true; root.add(lab); districts[k].label = lab;
  });
  // two more fuel stations out at the ends of town
  for (const [x, z] of [[-850, -350], [700, 300]]) { const lot = lotOf(map.claim(11, x, z)); dress(lot); serviceLot('fuel', lot); }

  /* everywhere else: apartment blocks on the streets, then residential complexes and odd buildings on the land behind.
     All instanced per map cell so thousands stay cheap. */
  {
    const cells = new Map(), pr = rng(99);
    const PASTEL = ['#e8d5b7', '#d9a58b', '#c9d6c3', '#e6e2da', '#b9c7d9', '#e3b7a0', '#d8cbb0', '#c7b9d1', '#f0d9a0', '#cfd8dc'];
    const cellAt = (x, z) => { const k = Math.floor(x / 320) + ',' + Math.floor(z / 320); if (!cells.has(k)) cells.set(k, { houses: [], grounds: [], bits: [] }); return cells.get(k); };
    const pastel = () => PASTEL[Math.floor(pr() * PASTEL.length)];
    const house = (x, z, w, d, floors, color, face = 1) => { cellAt(x, z).houses.push({ x, z, w, d, floors, color, face, style: Math.floor(pr() * 3) }); obstacles.box(x - w / 2 - .2, z - d / 2 - .2, x + w / 2 + .2, z + d / 2 + .2); };
    const ground = (l, color) => cellAt(l.ox, l.oz).grounds.push({ ...l, color });
    // one atlas holds every shop name, so all the shop signs of a cell are a single mesh
    const atlas = T.canvas(256, 40 * SHOPS.length), ag = atlas.getContext('2d');
    ag.fillStyle = '#fff'; ag.font = `800 26px ${T.FONT}`; ag.textAlign = 'center'; ag.textBaseline = 'middle';
    SHOPS.forEach((n, i) => ag.fillText(n, 128, i * 40 + 21));
    const signM = std('shopSigns', { map: T.tex(atlas), transparent: true, alphaTest: .5 });
    const plates = SHOPS.map((_, i) => { const g = new THREE.PlaneGeometry(4.6, .72), uv = g.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setY(j, 1 - (i + 1 - uv.getY(j)) / SHOPS.length); return g; });
    /* the street.js drawing kit for one lot */
    const kitFor = lot => ({
      bit: (x, y, z, w, h, d, color) => { const p = toWorld(lot, x, z); cellAt(lot.ox, lot.oz).bits.push([p.x, GRASS + y, p.z, w, h, d, color]); },
      sign: (x, y, z, shop) => { const p = toWorld(lot, x, z); S.add(signM, plates[shop], M4(p.x, GRASS + y, p.z, lot.ry)); },
      tree: (x, z, size) => { const p = toWorld(lot, x, z); T_.push([p.x, p.z, size]); },
      solid: (x0, z0, x1, z1) => obBox(lot, x0, z0, x1, z1)
    });
    const sr = rng(2026);

    for (const l of map.fill(11, 9999, rng(4242))) {
      const lot = lotOf(l), w = 14 + pr() * 5, d = 10 + pr() * 3;
      house(lot.ox, lot.oz - lot.b * (d / 2 + 1), w, d, 3 + Math.floor(pr() * 4), pastel(), lot.b);
      ground(lot, '#d8d8d3');
      if (pr() < .7) lotTrees(lot, pr, 1);
      streetLife(kitFor(lot), sr);
    }
    /* a complex: four matching towers round a green courtyard */
    for (const l of map.infill(22, 20)) {
      slab(l); ground(l, '#cfc9bb');
      const floors = 6 + Math.floor(pr() * 4), color = pastel();
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) house(l.ox + sx * 13.5, l.oz + sz * 12, 13, 11, floors, color, sz);
      cellAt(l.ox, l.oz).grounds.push({ x0: l.ox - 5, x1: l.ox + 5, z0: l.z0 + 3, z1: l.z1 - 3, color: '#79c043', top: .03 });
      for (const dz of [-9, 0, 9]) T_.push([l.ox, l.oz + dz, .8 + pr() * .4]);
      const k = kitFor({ ...l, b: 1 });
      for (const dz of [-4.5, 4.5]) bench(k, 3, dz);
    }
    /* single houses and small blocks in the gaps that are left */
    for (const [hx, hz] of [[9, 8], [6, 6]]) for (const l of map.infill(hx, hz, 1.5)) {
      slab(l); ground(l, '#d8d8d3');
      house(l.ox, l.oz, hx * 2 - 4 - pr() * 2, hz * 2 - 4 - pr() * 2, 2 + Math.floor(pr() * (hx > 6 ? 5 : 3)), pastel());
      for (const [x, z] of [[l.x0 + 1, l.z0 + 1], [l.x1 - 1, l.z1 - 1]]) if (pr() < .6) T_.push([x, z, .6 + pr() * .3]);
    }
    for (const l of map.infill(9, 4, .5)) { slab(l); ground(l, '#d8d8d3'); pocket(kitFor({ ...l, oz: l.oz - 2.6, b: 1 }), sr); }
    for (const l of map.infill(4, 4, .5)) {   // the smallest gaps: a tree or two and a bench
      T_.push([l.ox - 2, l.oz - 1, .7 + sr() * .4]);
      if (sr() < .5) T_.push([l.ox + 2.4, l.oz + 2, .55 + sr() * .3]);
      if (sr() < .35) bench(kitFor({ ...l, b: 1 }), 1.5, -2);
    }
    /* roadside stretches with no lot: a tree every few steps, now and then a bench */
    for (const r of map.roads) if (r.c > 0) for (let k = 1; k < r.pts.length; k++) {
      const [ax, az] = r.pts[k - 1], [bx, bz] = r.pts[k], len = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / len, nz = (bx - ax) / len;
      for (let d = 6; d < len - 4; d += 11) for (const s of [-1, 1]) {
        const x = ax + (bx - ax) * d / len + nx * s * (r.hw + 2.4), z = az + (bz - az) * d / len + nz * s * (r.hw + 2.4);
        if (Math.abs(x) > sx1 - 4 || Math.abs(z) > sz1 - 4 || onSlab(x, z) || [-1.5, 1.5].some(o => map.roadAt(x + o, z + o) >= 0 || map.roadAt(x + o, z - o) >= 0) || map.waterAt(x, z) || obstacles.near(x, z).size && [...obstacles.near(x, z)].some(q => q.t === 'b' && x > q.x0 - 1 && x < q.x1 + 1 && z > q.z0 - 1 && z < q.z1 + 1)) continue;
        if (sr() < .2 && Math.abs(nz) > .97) bench(kitFor({ ox: x, oz: z, b: nz * s > 0 ? -1 : 1 }), 0, 0);
        else if (sr() < .7) T_.push([x, z, .55 + sr() * .35]);
      }
    }
    // three kinds of apartment front, lit at night with the other facades
    const fronts = [0, 1, 2].map(i => { const [map_, glow] = T.flats(i); return mFacade['flats' + i] = std('f_flats' + i, { map: map_, roughness: .7, emissive: '#ffffff', emissiveMap: glow, emissiveIntensity: 0 }); });
    const unit = box(1, 1, 1), flat = std('flatW', { color: '#ffffff' }), deck = col('#77736c'), ar = rng(515), m = new THREE.Matrix4(), c = new THREE.Color();
    for (const { houses, grounds, bits } of cells.values()) {
      const walls = [];   // the apartments' always-visible boxes; their trimmings join the near-only `bits`
      for (const h of houses) apartment(h, ar, (x, y, z, w, ht, d, color) => walls.push([x, GRASS + y, z, w, ht, d, color]), (x, y, z, w, ht, d, color) => bits.push([x, GRASS + y, z, w, ht, d, color]));
      const boxes = list => { const im = new THREE.InstancedMesh(unit, flat, list.length); list.forEach(([x, y, z, w, h, d, color], i) => { im.setMatrixAt(i, M4(x, y, z, 0, 0, 0, w, h, d)); im.setColorAt(i, c.set(color)); }); return im; };
      const near = boxes(bits), body = boxes(walls), roof = new THREE.InstancedMesh(unit, deck, houses.length), ground_ = new THREE.InstancedMesh(unit, flat, grounds.length);
      const storeys = fronts.map((mat, k) => new THREE.InstancedMesh(unit, mat, houses.reduce((n, h) => n + (h.style === k ? h.floors - 1 : 0), 0))), used = [0, 0, 0];
      houses.forEach((h, i) => {
        roof.setMatrixAt(i, M4(h.x, GRASS + h.floors * FLOOR + .2, h.z, 0, 0, 0, h.w + .5, .4, h.d + .5));
        const im = storeys[h.style];
        for (let k = 1; k < h.floors; k++) {   // every other floor is turned round, so lit windows do not line up
          im.setMatrixAt(used[h.style], M4(h.x, GRASS + (k + .5) * FLOOR, h.z, k % 2 * Math.PI, 0, 0, h.w, FLOOR, h.d)); im.setColorAt(used[h.style]++, c.set(h.color));
        }
      });
      grounds.forEach((g, i) => {
        const top = CURB + (g.top || 0);
        ground_.setMatrixAt(i, M4((g.x0 + g.x1) / 2, top / 2, (g.z0 + g.z1) / 2, 0, 0, 0, g.x1 - g.x0, top, g.z1 - g.z0)); ground_.setColorAt(i, c.set(g.color));
      });
      for (const im of [near, body, roof, ground_, ...storeys]) {
        if (!im.count) continue;
        im.computeBoundingSphere(); im.castShadow = im === body || storeys.includes(im); im.receiveShadow = true; root.add(im);
      }
      if (near.count) detail.push(near);
    }
  }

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

  /* lamps */
  const lampSpots = [];
  const lampMat = std('lamp', { color: '#fff6d8', emissive: '#ffe9a8', emissiveIntensity: .5 });
  for (const [x, z, ry] of lamps) {
    S.add(darkGrey, cyl(.09, .13, 6, 6), M4(x, CURB + 3, z));
    const m = M4(x, 0, z, ry);
    S.add(darkGrey, box(.1, .1, 1.6), m.clone().multiply(M4(0, CURB + 5.95, -.75)));
    S.add(lampMat, box(.4, .12, .7), m.clone().multiply(M4(0, CURB + 5.85, -1.4)));
    lampSpots.push([x - Math.sin(ry) * 1.4, z - Math.cos(ry) * 1.4]);
    obstacles.circle(x, z, .3);
  }
  /* street name signs on the longest stretch of each named road */
  const named = new Map();
  for (const r of map.roads) if (r.name) for (let k = 1; k < r.pts.length; k++) {
    const a = r.pts[k - 1], b = r.pts[k], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len > ((named.get(r.name) || {}).len || 40)) named.set(r.name, { len, name: r.name, hw: r.hw, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, ry: Math.atan2(b[0] - a[0], b[1] - a[1]) });
  }
  const roads = [...named.values()];
  for (const rd of roads) {
    const mat = new THREE.MeshBasicMaterial({ map: T.signTex(rd.name, '#14653a', false) });
    const nx = Math.cos(rd.ry), nz = -Math.sin(rd.ry), px = rd.x + nx * (rd.hw + .8), pz = rd.z + nz * (rd.hw + .8), sw = 6;
    S.add(darkGrey, cyl(.14, .18, 5.4, 8), M4(px, 2.7, pz)); obstacles.circle(px, pz, .35);
    for (const s of [0, Math.PI]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(sw, sw * 112 / 512), mat); p.position.set(px - nx * sw * .4, 5.4, pz - nz * sw * .4); p.rotation.y = rd.ry + s; root.add(p); }
  }
  for (const [x, z] of trees) if (Math.abs(x) < sx1 && Math.abs(z) < sz1) obstacles.circle(x, z, .7);

  /* forest ring + wind turbines (outside the city, like the reference) */
  const fr = rng(7);
  for (let k = 0; k < 6000; k++) {
    const x = sx0 - 160 + fr() * (sx1 - sx0 + 320), z = sz0 - 160 + fr() * (sz1 - sz0 + 320);
    if (x > sx0 - 14 && x < sx1 + 14 && z > sz0 - 14 && z < sz1 + 14) continue;
    if (z < sz0 - 20 && z > sz0 - 60) continue;          // keep the turbine strip open
    { const F = farmArea({ x0: sx0, z0: sz0, x1: sx1, z1: sz1 }); if (x > F.x0 - 6 && x < F.x1 + 6 && z > F.z0 - 16 && z < F.z1 + 6) continue; }
    trees.push([x, z, 1 + fr() * .9]);
  }
  const turbines = [];
  for (let x = sx0 + 100; x < sx1; x += 210) {
    const tz = sz0 - 40, tw = new THREE.Group(); tw.position.set(x, 0, tz);
    S.add(white, cyl(.5, .9, 30, 10), M4(x, 15, tz));
    S.add(col('#d23b3b'), cyl(.92, .92, 1.2, 10), M4(x, 3, tz));
    S.add(white, box(1.4, 1.4, 3), M4(x, 30.4, tz + .6));
    const rotor = new THREE.Group(); rotor.position.set(0, 30.4, -1.1);
    for (let b = 0; b < 3; b++) { const bl = new THREE.Mesh(box(.5, 12, .25), white); bl.geometry.translate(0, 6, 0); bl.rotation.z = b * Math.PI * 2 / 3; bl.castShadow = true; rotor.add(bl); }
    rotor.add(new THREE.Mesh(new THREE.SphereGeometry(.7, 8, 6), white));
    tw.add(rotor); root.add(tw); turbines.push(rotor); rotor.rotation.z = fr() * 6;
  }

  /* trees -> two instanced meshes per map cell */
  const TG = treeGeoms(), lc = new THREE.Color(), tr = rng(11), groves = new Map();
  const trunkM = col('#7a5236'), leafM = std('leaf', { color: '#ffffff', flatShading: true, roughness: .9 });
  for (const t of trees) { const k = Math.floor(t[0] / 320) + ',' + Math.floor(t[1] / 320); if (!groves.has(k)) groves.set(k, []); groves.get(k).push(t); }
  for (const list of groves.values()) {
    const trunkI = new THREE.InstancedMesh(TG.trunk, trunkM, list.length), leafI = new THREE.InstancedMesh(TG.leaves, leafM, list.length);
    list.forEach(([x, z, s], k) => {
      const m = M4(x, onSlab(x, z) ? GRASS : 0, z, tr() * 6, 0, 0, s, s * (.9 + tr() * .3), s);
      trunkI.setMatrixAt(k, m); leafI.setMatrixAt(k, m);
      leafI.setColorAt(k, lc.setHSL(.24 + tr() * .07, .55 + tr() * .15, .42 + tr() * .12));
    });
    for (const m of [trunkI, leafI]) { m.computeBoundingSphere(); m.castShadow = true; m.receiveShadow = true; root.add(m); }
  }

  S.build(root);

  /* the sector whose streets you are on, if any */
  const blockAt = (x, z) => {
    let best = null, bd = 190;
    for (const d of districts) { const q = Math.hypot(d.x - x, d.z - z); if (q < bd) { bd = q; best = d; } }
    return best;
  };
  const night = { facades: Object.values(mFacade), glass: glassMat, lamp: lampMat, warm: warmLit, signs: signMats, hl: std('hl', { color: '#fff7d6', emissive: '#fff1b8', emissiveIntensity: .6 }), tl: std('tl', { color: '#c81e1e', emissive: '#c81e1e', emissiveIntensity: .4 }) };
  const shore = map.nearestRoad(120, 0, r => r.c === 2);
  return { root, detail, map, places, buildings, districts, obstacles, turbines, bounds: { x0: sx0, z0: sz0, x1: sx1, z1: sz1 }, blockAt, onSlab, services, benches, lampSpots, blocks, night, roads, spaces, parked, arsheeLot, lakeside: { x: shore.x, z: shore.z, h: shore.h } };
}
