/* The countryside plan: one climbable mountain east of the city with a road to a summit viewpoint,
   and two lakes. Pure maths (no Three.js), so the world builder can keep trees off roads and water
   and plant them at the right height on the slopes. */

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function planNature(b) {
  const GH = Math.round((b.z1 - b.z0 - 14) / 58);
  const zRoad = Math.round(GH / 2) * 58 - 29;                   // a city road row near the middle
  const R = 178, H = 78, R0 = 150, R1 = 24, K = .29;              // mountain radius/height, spiral start/end radius, spiral tightness
  const cx = b.x1 + 205, cz = zRoad - R0;                          // the spiral starts at the mountain's south point, on the road row
  const railX = b.x1 + 11;

  /* natural height: a slightly concave cone with ridges, flattened on top for the viewpoint */
  const natural = (x, z) => {
    const dx = x - cx, dz = z - cz, r = Math.hypot(dx, dz);
    if (r >= R) return -.4;
    const a = Math.atan2(dz, dx), k = 1 - r / R;
    const ridge = 1 + .09 * Math.sin(a * 3 + 1.3) * Math.sin(a * 5 - .4) * smooth(.05, .5, k) + .05 * Math.sin(a * 11 + r * .05) * smooth(.1, .6, k);
    const h = H * Math.pow(k, 1.15) * ridge;
    return Math.min(h, H * Math.pow(1 - R1 / R, 1.15)) - .4 * (1 - smooth(0, .03, k));
  };
  const TOP = H * Math.pow(1 - R1 / R, 1.15);

  /* road: straight east out of the city, then a logarithmic spiral round the mountain to the summit */
  const pts = [];
  for (let x = b.x1 - 6; x < cx; x += 2) pts.push([x, zRoad]);
  const th0 = Math.PI / 2, span = Math.log(R0 / R1) / K;
  for (let t = 0; t <= span + 1e-6; t += .012) { const r = R0 * Math.exp(-K * t), a = th0 - t; pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
  pts.push([cx, cz + R1 - 6]);
  // resample to ~2 m steps
  const path = [pts[0]];
  for (let k = 1; k < pts.length; k++) { const l = path[path.length - 1], d = Math.hypot(pts[k][0] - l[0], pts[k][1] - l[1]); if (d >= 2 || k === pts.length - 1) path.push(pts[k]); }
  // road height: the ground under it, smoothed, ramped up over the rails, flat on the summit
  let ys = path.map(([x, z]) => Math.max(0, natural(x, z)));
  for (let it = 0; it < 6; it++) ys = ys.map((y, k) => { let s = 0, n = 0; for (let j = -6; j <= 6; j++) { const v = ys[k + j]; if (v != null) { s += v; n++; } } return s / n; });
  ys = ys.map((y, k) => { const [x] = path[k]; if (path[k][1] === zRoad && x < cx - 40) { const d = Math.abs(x - railX); return Math.max(y, d < 3 ? .36 : d < 7 ? .36 * (7 - d) / 4 : 0); } return y; });
  ys[ys.length - 1] = ys[ys.length - 2] = TOP;
  for (let k = ys.length - 12; k < ys.length; k++) ys[k] = ys[k] + (TOP - ys[k]) * ((k - (ys.length - 12)) / 11);
  if (path[0][0] < b.x1) for (let k = 0; k < path.length && path[k][0] < b.x1 + 2; k++) ys[k] = 0;
  const cum = [0]; for (let k = 1; k < path.length; k++) cum.push(cum[k - 1] + Math.hypot(path[k][0] - path[k - 1][0], path[k][1] - path[k - 1][1]));

  /* nearest point on the road: a coarse grid of path indices keeps this fast */
  const G = 24, grid = new Map(), gk = (i, j) => i * 7919 + j;
  path.forEach(([x, z], k) => { const i = Math.floor(x / G), j = Math.floor(z / G); for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) { const key = gk(i + a, j + c); if (!grid.has(key)) grid.set(key, []); grid.get(key).push(k); } });
  function nearest(x, z) {
    const list = grid.get(gk(Math.floor(x / G), Math.floor(z / G)));
    if (!list) return null;
    let best = null, bd = 1e9;
    for (const k of list) {
      if (k === 0) continue;
      const [ax, az] = path[k - 1], [bx, bz] = path[k], dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)), px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
      if (d < bd) { bd = d; best = { d, y: ys[k - 1] + (ys[k] - ys[k - 1]) * t, k, t, tx: dx / Math.sqrt(L), tz: dz / Math.sqrt(L), s: cum[k - 1] + Math.sqrt(L) * t }; }
    }
    return best;
  }

  /* lakes: one beside the road below the mountain (with a lakeside pull-off), one west of the city */
  const lakes = [
    { x: b.x1 + 96, z: zRoad + 52, r: 30, seed: 2 },
    { x: b.x0 - 92, z: (b.z0 + b.z1) / 2 + 10, r: 44, seed: 5 }
  ].map(l => ({ ...l, edge: a => l.r * (1 + .16 * Math.sin(a * 3 + l.seed) + .08 * Math.sin(a * 7 + l.seed * 2)) }));
  const inLake = (x, z, pad = 0) => lakes.find(l => { const d = Math.hypot(x - l.x, z - l.z); return d < l.edge(Math.atan2(z - l.z, x - l.x)) + pad; });
  const pull = { x0: b.x1 + 80, x1: b.x1 + 112, z0: zRoad + 4, z1: zRoad + 15, y: 0 };   // lakeside pull-off south of the road
  const summit = { x: cx, z: cz, y: TOP, r: R1 - 2 };

  const roadHalf = 4.2;
  /* ground height anywhere in the countryside (0 = the flat fields) */
  function groundY(x, z) {
    const n = natural(x, z);
    if (Math.hypot(x - cx, z - cz) < R1 + 1) return TOP - .02;
    const q = nearest(x, z);
    if (!q || q.d > 18) return n;
    const road = q.y - .25, w = smooth(roadHalf + 2.5, 18, q.d);
    return road + (Math.max(n, road - 30) - road) * w;
  }
  const onRoad = (x, z, pad = 0) => { const q = nearest(x, z); return q && q.d < roadHalf + pad ? q : null; };
  const inPull = (x, z, pad = 0) => x > pull.x0 - pad && x < pull.x1 + pad && z > pull.z0 - pad && z < pull.z1 + pad;
  const onSummit = (x, z, pad = 0) => Math.hypot(x - cx, z - cz) < summit.r + pad;
  /* where trees must not grow */
  const keepOut = (x, z) => !!onRoad(x, z, 6) || inLake(x, z, 4) || inPull(x, z, 4) || onSummit(x, z, 6) || (Math.abs(x - railX) < 9 && Math.abs(z - zRoad) < 20);

  return { cx, cz, R, H, TOP, zRoad, railX, path, ys, cum, length: cum[cum.length - 1], nearest, natural, groundY, onRoad, inPull, onSummit, lakes, inLake, pull, summit, keepOut, roadHalf };
}
