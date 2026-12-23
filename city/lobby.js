/* Reception and lounge. One room far below the city, dressed for whichever building you walk into:
   the big screen shows that building's work, or your GitHub contributions for the GitHub towers. */
import * as THREE from 'three';
import { box, cyl, col, DRINKS } from './world.js';
import { makePerson, animatePerson, sitLegs } from './people.js';
import * as T from './textures.js';

const W = 16, D = 12, H = 4.4, DEPTH = -120;

/* commits per repository, from the numbers already on the GitHub District's screens */
function drawCommits(c, it) {
  const g = c.getContext('2d'), rows = it.sector.items.map(x => ({ name: x.title, n: Number(String((x.stats.find(s => s[1] === 'commits') || [])[0] || '').replace(/[^\d]/g, '')), me: x === it })).filter(x => x.n).sort((a, b) => b.n - a.n).slice(0, 12);
  if (!rows.length) return T.drawItem(c, it);
  g.fillStyle = '#0d1117'; g.fillRect(0, 0, T.SW, T.SH);
  g.fillStyle = '#fff'; g.font = `800 40px ${T.FONT}`; g.textAlign = 'left'; g.fillText(`Contributions · commits per repository`, 36, 60);
  const max = rows[0].n;
  rows.forEach((x, i) => {
    const y = 92 + i * 39, w = Math.max(6, 560 * x.n / max);
    g.fillStyle = x.me ? '#fff' : '#9ca3af'; g.font = `${x.me ? 800 : 600} 24px ${T.FONT}`; g.fillText(x.name.slice(0, 22), 36, y + 22);
    g.fillStyle = x.me ? '#f59e0b' : '#2ea043'; g.fillRect(340, y, w, 28);
    g.fillStyle = '#fff'; g.fillText(String(x.n), 352 + w, y + 22);
  });
}

export function createLobby(scene, { exit, info, drink }) {
  const O = new THREE.Vector3(0, DEPTH, 0), root = new THREE.Group(); root.position.copy(O); root.visible = false; scene.add(root);
  const add = (mat, geo, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; root.add(m); return m; };
  const wall = new THREE.MeshStandardMaterial({ color: '#e8e4dc', roughness: .9, side: THREE.BackSide, emissive: '#55524c' });
  add(wall, box(W, H, D), 0, H / 2, 0);
  add(col('#b08a60'), box(W - .02, .04, D - .02), 0, .02, 0);
  const accent = new THREE.MeshStandardMaterial({ color: '#2f6fd6', roughness: .7 });
  add(accent, box(W - .1, .5, .06), 0, H - .5, -D / 2 + .05);
  // the big screen, behind the reception desk
  const cv = T.canvas(T.SW, T.SH), tex = T.tex(cv);
  add(new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), new THREE.PlaneGeometry(4.8, 4.8 * T.SH / T.SW), -1.5, 2.95, -D / 2 + .09);
  add(col('#8a5a36'), box(3.6, 1.1, .8), -1.5, .57, -3.4); add(col('#fbfaf7'), box(3.8, .08, .95), -1.5, 1.15, -3.4); add(accent, box(3.6, .12, .06), -1.5, .7, -2.97);
  const clerk = makePerson({ shirt: '#2b3650', pants: '#1f2329', skin: '#c68863', hair: '#2a1b12', long: true }); clerk.position.set(-1.5, 0, -4.4); clerk.rotation.y = Math.PI; root.add(clerk);
  // lounge: two sofas round a coffee table, visitors, plants, a coffee bar
  const sofa = (x, z, ry) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; root.add(g); for (const [w, h, d, y, dz] of [[2.6, .45, .9, .25, 0], [2.6, .7, .25, .7, .4]]) { const m = new THREE.Mesh(box(w, h, d), col('#3f6f8f')); m.position.set(0, y, dz); g.add(m); } };
  sofa(3.8, .2, Math.PI); sofa(3.8, 3.4, 0);
  add(col('#8a5a36'), box(1.8, .1, .9), 3.8, .5, 1.8); add(col('#2b2f36'), box(.1, .5, .1), 3.8, .25, 1.8);
  const guests = [[3.2, .2, Math.PI, '#e8483b'], [4.3, 3.4, 0, '#3fa34d']].map(([x, z, ry, shirt]) => { const p = makePerson({ shirt, pants: '#1e3a5f', skin: '#e0ac85', hair: '#6b4423' }); p.position.set(x, -.22, z); p.rotation.y = ry; sitLegs(p); root.add(p); return p; });
  for (const [x, z] of [[-7.2, -5.2], [7.2, -5.2], [7.2, 5.2], [-7.2, 5.2]]) { add(col('#c2603a'), box(.7, .6, .7), x, .3, z); add(col('#3f9a45', { flatShading: true }), new THREE.IcosahedronGeometry(.6, 0), x, 1.1, z); }
  add(col('#6b4226'), box(.9, 1.05, 3), -7.3, .55, .5); add(col('#d3d7dc', { metalness: .5 }), box(.5, .55, .7), -7.3, 1.35, .5); add(col('#c0392b'), cyl(.1, .08, .2, 10), -7.3, 1.18, 1.4);
  add(col('#5b3a2e'), box(1.4, 2.6, .1), 0, 1.3, D / 2 - .06);
  const lamp = new THREE.PointLight('#fff2d8', 40, 20, 1.6); lamp.position.set(0, H - .4, 0); root.add(lamp);

  let cur = null, t = 0;
  const spot = w => {
    const x = w.x - O.x, z = w.z - O.z;
    if (z > D / 2 - 1.7 && Math.abs(x) < 1.6) return { hint: '🚪 Press E to leave', act: exit };
    if (Math.hypot(x + 1.5, z + 2.2) < 1.7) return { hint: '🛎️ Press E to ask at reception', act: () => info(cur) };
    if (Math.hypot(x + 6.2, z - .5) < 1.6) return { hint: '☕ Press E for a coffee', act: drink };
    return null;
  };
  return {
    floorY: DEPTH, spawn: { x: 0, z: D / 2 - 1.4, y: DEPTH, h: 0 },
    show(it) {
      cur = it; accent.color.set(it.sector.color);
      (it.sector.id === 'github' ? drawCommits : T.drawItem)(cv, it); tex.needsUpdate = true;
    },
    get current() { return cur; },
    setInside(on) { root.visible = on; },
    hint: w => (spot(w) || {}).hint || `🏢 ${cur.title} reception`,
    interact(w) { const s = spot(w); if (s) s.act(); },
    clampWalker(w) {
      let x = Math.max(-W / 2 + .4, Math.min(W / 2 - .4, w.x - O.x)), z = Math.max(-D / 2 + .4, Math.min(D / 2 - .4, w.z - O.z));
      for (const [x0, x1, z0, z1] of [[-3.6, .6, -6, -2.9], [2.2, 5.4, -.4, 4], [-8, -6.6, -1.2, 2.2]]) if (x > x0 && x < x1 && z > z0 && z < z1) {
        const out = [[x - x0, x0, z], [x1 - x, x1, z], [z - z0, x, z0], [z1 - z, x, z1]].sort((a, b) => a[0] - b[0])[0]; x = out[1]; z = out[2];
      }
      w.x = O.x + x; w.z = O.z + z;
    },
    update(dt) { if (!root.visible) return; t += dt; animatePerson(clerk, 0, 0, { armL: .5 + Math.sin(t * 2) * .2, armR: .7 + Math.sin(t * 2.7) * .3 }); guests.forEach((g, i) => { animatePerson(g, 0, 0, { armL: .5, armR: 1 + Math.sin(t * 1.3 + i) * .5 }); sitLegs(g); }); }
  };
}
