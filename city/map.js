/* Uttara's real streets and water (uttara.js) turned into what the game asks of them:
   "is this a road / water?", the nearest road, and free building lots along the streets. No Three.js. */

export const HW = [9, 6, 4];     // half width per class: highway, avenue, street
export const LOT_F = 9, LOT_B = 16;   // a lot reaches 9 m in front of the building face and 16 m behind it
const CELL = 2;

/* does the segment a-b touch the box? (Liang–Barsky) */
function segBox(ax, az, bx, bz, x0, z0, x1, z1) {
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dz = bz - az;
  for (const [p, q] of [[-dx, ax - x0], [dx, x1 - ax], [-dz, az - z0], [dz, z1 - az]]) {
    if (!p) { if (q < 0) return false; continue; }
    const r = q / p;
    if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r);
    if (t0 > t1) return false;
  }
  return true;
}

export function buildMap(data) {
  const { w: W, h: H } = data;
  const pairs = a => Array.from({ length: a.length / 2 }, (_, i) => [a[2 * i], a[2 * i + 1]]);
  const roads = data.roads.map(([c, name, p]) => ({ c, name, hw: HW[c], pts: pairs(p) }));
  const water = data.water.map(pairs);
  const segs = roads.flatMap(r => r.pts.slice(1).map((b, i) => ({ r, a: r.pts[i], b })));

  /* two bitmaps, so every later question is one array lookup */
  const NX = Math.ceil(2 * W / CELL), NZ = Math.ceil(2 * H / CELL);
  const road = new Uint8Array(NX * NZ), wet = new Uint8Array(NX * NZ);
  const ci = x => Math.floor((x + W) / CELL), cj = z => Math.floor((z + H) / CELL);
  const inside = (x, z) => x >= -W && x < W && z >= -H && z < H;
  for (const { r, a, b } of segs) {
    const dx = b[0] - a[0], dz = b[1] - a[1], len2 = dx * dx + dz * dz || 1;
    for (let j = Math.max(0, cj(Math.min(a[1], b[1]) - r.hw)); j <= Math.min(NZ - 1, cj(Math.max(a[1], b[1]) + r.hw)); j++)
      for (let i = Math.max(0, ci(Math.min(a[0], b[0]) - r.hw)); i <= Math.min(NX - 1, ci(Math.max(a[0], b[0]) + r.hw)); i++) {
        const x = -W + (i + .5) * CELL, z = -H + (j + .5) * CELL, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / len2));
        if (Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) <= r.hw) { const k = j * NX + i, v = 3 - r.c; if (v > road[k]) road[k] = v; }
      }
  }
  for (const poly of water) {   // scanline fill
    const zs = poly.map(p => p[1]);
    for (let j = Math.max(0, cj(Math.min(...zs))); j <= Math.min(NZ - 1, cj(Math.max(...zs))); j++) {
      const z = -H + (j + .5) * CELL, xs = [];
      for (let k = 0, m = poly.length - 1; k < poly.length; m = k++) {
        const [ax, az] = poly[k], [bx, bz] = poly[m];
        if ((az > z) !== (bz > z)) xs.push(ax + (bx - ax) * (z - az) / (bz - az));
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.max(0, ci(xs[k])); i <= Math.min(NX - 1, ci(xs[k + 1])); i++) wet[j * NX + i] = 1;
    }
  }
  /* class of the road here (0 highway … 2 street), or -1 */
  const roadAt = (x, z) => inside(x, z) && road[cj(z) * NX + ci(x)] ? 3 - road[cj(z) * NX + ci(x)] : -1;
  const waterAt = (x, z) => inside(x, z) && wet[cj(z) * NX + ci(x)] === 1;

  /* closest point of any road, and the heading along it */
  function nearestRoad(x, z, ok = () => true) {
    let best = null, bd = Infinity;
    for (const { r, a, b } of segs) {
      if (!ok(r)) continue;
      const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
      const px = a[0] + dx * t, pz = a[1] + dz * t, d = Math.hypot(x - px, z - pz);
      if (d < bd) { bd = d; best = { x: px, z: pz, h: Math.atan2(-dx, -dz), d, road: r }; }
    }
    return best;
  }

  /* ---------- building lots ---------- */
  const B = 64, hash = new Map();   // segments by 64 m cell
  for (const s of segs) for (let i = Math.floor((Math.min(s.a[0], s.b[0]) - 12) / B); i <= Math.floor((Math.max(s.a[0], s.b[0]) + 12) / B); i++)
    for (let j = Math.floor((Math.min(s.a[1], s.b[1]) - 12) / B); j <= Math.floor((Math.max(s.a[1], s.b[1]) + 12) / B); j++) {
      const k = i + ',' + j; if (!hash.has(k)) hash.set(k, []); hash.get(k).push(s);
    }
  const taken = new Map();   // claimed land by 64 m cell
  const cellsOf = ({ x0, x1, z0, z1 }, pad) => {
    const out = [];
    for (let i = Math.floor((x0 - pad) / B); i <= Math.floor((x1 + pad) / B); i++) for (let j = Math.floor((z0 - pad) / B); j <= Math.floor((z1 + pad) / B); j++) out.push(i + ',' + j);
    return out;
  };
  const take = l => { for (const k of cellsOf(l, 0)) { if (!taken.has(k)) taken.set(k, []); taken.get(k).push(l); } };
  const free = l => {
    const { x0, x1, z0, z1 } = l;
    if (x0 < -W + 8 || x1 > W - 8 || z0 < -H + 8 || z1 > H - 8) return false;
    if (cellsOf(l, 1).some(k => (taken.get(k) || []).some(t => x0 < t.x1 + 1 && x1 > t.x0 - 1 && z0 < t.z1 + 1 && z1 > t.z0 - 1))) return false;
    for (let i = Math.floor(x0 / B); i <= Math.floor(x1 / B); i++) for (let j = Math.floor(z0 / B); j <= Math.floor(z1 / B); j++)
      for (const s of hash.get(i + ',' + j) || []) { const e = s.r.hw - .1; if (segBox(s.a[0], s.a[1], s.b[0], s.b[1], x0 - e, z0 - e, x1 + e, z1 + e)) return false; }
    for (let x = x0; ; x = Math.min(x1, x + 3)) { for (let z = z0; ; z = Math.min(z1, z + 3)) { if (waterAt(x, z)) return false; if (z === z1) break; } if (x === x1) break; }
    return true;
  };
  /* every place a lot of half width hx could go: beside a street that runs nearly east–west.
     The building keeps its face to the road (b = +1 faces south, -1 faces north), so nothing has to rotate. */
  function candidates(hx) {
    const out = [];
    for (const { r, a, b } of segs) {
      if (r.c === 0) continue;                       // nothing fronts straight onto the highway
      const [p, q] = a[0] < b[0] ? [a, b] : [b, a], len = q[0] - p[0];
      if (len < hx) continue;
      const slope = (q[1] - p[1]) / len;
      if (Math.abs(slope) > .12) continue;
      for (let x = p[0] + Math.min(hx, len / 2); x <= q[0] + .1; x += 2 * hx + 1.5) for (const side of [1, -1]) {
        const oz = p[1] + slope * (x - p[0]) - side * (LOT_F + r.hw + .3 + Math.abs(slope) * hx);
        out.push({ ox: x, oz, b: side, hx, x0: x - hx, x1: x + hx, z0: side > 0 ? oz - LOT_B : oz - LOT_F, z1: side > 0 ? oz + LOT_F : oz + LOT_B });
      }
    }
    return out;
  }
  const cache = {};
  /* claim the free lot of half width hx closest to (x, z), at least `apart` metres from each point in `from` */
  function claim(hx, x, z, from = [], apart = 0) {
    const list = cache[hx] || (cache[hx] = candidates(hx));
    let best = null, bd = Infinity;
    for (const l of list) {
      const d = Math.hypot(l.ox - x, l.oz - z);
      if (d >= bd || from.some(f => Math.hypot(f.ox - l.ox, f.oz - l.oz) < apart) || !free(l)) continue;
      best = l; bd = d;
    }
    if (best) take(best);
    else if (apart) return claim(hx, x, z);
    return best;
  }
  /* every remaining lot, taken in one pass (for the ordinary houses) */
  function fill(hx, max, pick = Math.random) {
    const list = [...(cache[hx] || (cache[hx] = candidates(hx)))].map(l => [pick(), l]).sort((a, b) => a[0] - b[0]);
    const out = [];
    for (const [, l] of list) { if (out.length >= max) break; if (free(l)) { take(l); out.push(l); } }
    return out;
  }

  /* land with no street frontage: every free hx × hz half-size rectangle, `clear` metres off roads and water */
  function infill(hx, hz, clear = 2) {
    const out = [];
    for (let z = -H + hz; z <= H - hz; z += 4) for (let x = -W + hx; x <= W - hx; x += 4) {
      if (!free({ x0: x - hx - clear, x1: x + hx + clear, z0: z - hz - clear, z1: z + hz + clear })) continue;
      const l = { ox: x, oz: z, hx, x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz };
      take(l); out.push(l);
    }
    return out;
  }

  return { W, H, roads, water, roadAt, waterAt, nearestRoad, claim, fill, infill };
}
