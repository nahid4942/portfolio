/* Directions: a shortest-path search over a coarse grid of the drivable ground, plus the turn hints read off it. No Three.js. */

/* cost(x, z): 0 = blocked, otherwise the price of crossing that spot (cheap on roads).
   Returns [[x, z], …] from start to goal, or null. */
export function findPath(cost, box, from, to, cell = 3) {
  const W = Math.ceil((box.x1 - box.x0) / cell) + 1, H = Math.ceil((box.z1 - box.z0) / cell) + 1;
  const cache = new Float32Array(W * H).fill(-1);
  const at = i => cache[i] >= 0 ? cache[i] : (cache[i] = cost(box.x0 + (i % W) * cell, box.z0 + Math.floor(i / W) * cell));
  const near = ([x, z]) => {   // the nearest open cell: doors and counters are often inside a wall
    const ci = Math.round((x - box.x0) / cell), cj = Math.round((z - box.z0) / cell);
    for (let r = 0; r < 14; r++) {
      let best = -1, bd = 1e9;
      for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
        if (i < 0 || j < 0 || i >= W || j >= H || !at(j * W + i)) continue;
        const d = Math.hypot(i - ci, j - cj); if (d < bd) { bd = d; best = j * W + i; }
      }
      if (best >= 0) return best;
    }
    return -1;
  };
  const s = near(from), g = near(to); if (s < 0 || g < 0) return null;
  const dist = new Float32Array(W * H).fill(Infinity), prev = new Int32Array(W * H).fill(-1);
  const heap = [[0, s]]; dist[s] = 0;
  const push = it => { let k = heap.push(it) - 1; while (k && heap[(k - 1) >> 1][0] > it[0]) { heap[k] = heap[(k - 1) >> 1]; k = (k - 1) >> 1; } heap[k] = it; };
  const pop = () => {
    const top = heap[0], last = heap.pop(); let k = 0;
    if (heap.length) {
      for (;;) { let c = 2 * k + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= last[0]) break; heap[k] = heap[c]; k = c; }
      heap[k] = last;
    }
    return top;
  };
  const gi = g % W, gj = Math.floor(g / W);
  while (heap.length) {
    const [, u] = pop(); if (u === g) break;
    const i = u % W, j = Math.floor(u / W);
    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
      if (a < 0 || b < 0 || a >= W || b >= H) continue;
      const v = b * W + a, c = at(v); if (!c) continue;
      const d = dist[u] + c; if (d >= dist[v]) continue;
      dist[v] = d; prev[v] = u; push([d + Math.abs(a - gi) + Math.abs(b - gj), v]);
    }
  }
  if (g !== s && prev[g] < 0) return null;
  const path = []; for (let u = g; u >= 0; u = prev[u]) path.push([box.x0 + (u % W) * cell, box.z0 + Math.floor(u / W) * cell]);
  return simplify(path.reverse(), cell * 1.1);
}

/* distance from p to the segment a-b */
export function segDist(p, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t);
}

/* Ramer–Douglas–Peucker: keep only the points where the route really bends */
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  let far = 0, k = 0;
  for (let i = 1; i < pts.length - 1; i++) { const d = segDist(pts[i], pts[0], pts[pts.length - 1]); if (d > far) { far = d; k = i; } }
  return far <= tol ? [pts[0], pts[pts.length - 1]] : [...simplify(pts.slice(0, k + 1), tol).slice(0, -1), ...simplify(pts.slice(k), tol)];
}

export const length = pts => pts.reduce((s, p, i) => i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0, 0);

/* drop the part of the route already behind `p`; returns { path, off } where off = distance from the route */
export function advance(path, p) {
  let off = Infinity, k = 0;
  for (let i = 0; i < path.length - 1; i++) { const d = segDist(p, path[i], path[i + 1]); if (d <= off) { off = d; k = i; } }
  return { path: path.length < 2 ? path : [p, ...path.slice(k + 1)], off };
}

/* the next real bend: { dist, side: 'left' | 'right' } (x east, z south on the map), or { dist } to the end */
export function nextTurn(path) {
  let dist = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], c = path[i + 1];
    dist += Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!c) break;
    // headings measured a little way either side of the point, so rounded corners still count
    const ux = b[0] - a[0], uz = b[1] - a[1], vx = c[0] - b[0], vz = c[1] - b[1];
    if (Math.hypot(ux, uz) < 5 || Math.hypot(vx, vz) < 5) continue;
    const ang = Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz);
    if (Math.abs(ang) > .8) return { dist, side: ang > 0 ? 'right' : 'left' };
  }
  return { dist };
}
