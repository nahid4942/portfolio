/* Portfolio City: drive around a low-poly city where every building is a piece of the portfolio. */
import * as THREE from 'three';
import { buildSectors, loadExternal } from './sectors.js';
import { buildWorld, makeCar, makeCockpit, P, ROAD, LANE, rng, randomCarColor } from './world.js';
import * as T from './textures.js';

const $ = s => document.querySelector(s);
const status = t => { $('#ld-status').textContent = t; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safe = u => /^(https?:|mailto:|data:image\/)/i.test(u || '') || /^[\w-]+\.html$/i.test(u || '') ? u : '';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const GRASS = 0.2;

/* ---------- renderer / scene ---------- */
const renderer = new THREE.WebGLRenderer({ antialias: true, canvas: $('#gl'), powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
T.setAniso(Math.min(8, renderer.capabilities.getMaxAnisotropy()));

const scene = new THREE.Scene();
scene.background = new THREE.Color('#bfe1f6');
scene.fog = new THREE.Fog('#cde7f7', 160, 620);
scene.add(new THREE.HemisphereLight('#ffffff', '#86967a', 1.25));
const sun = new THREE.DirectionalLight('#fff3df', 2.6);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 1, far: 400 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.5;
scene.add(sun, sun.target);
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.3, 2000);
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });

/* ---------- state ---------- */
let D, world, sectors, player, cockpit, traffic = [], running = false;
const car = { x: 0, z: 0, h: 0, v: 0, steer: 0, y: 0 };
const keys = {};
let mode = 0; // 0 driver's seat, 1 chase, 2 overview
const MODES = ['Driver view', 'Chase view', 'City overview'];
let lookYaw = 0, lookPitch = 0, dragging = false, active = null, district = null, mapOpen = false;

const activeCanvas = T.canvas(T.SW, T.SH), activeTex = T.tex(activeCanvas);
const activeMat = new THREE.MeshBasicMaterial({ map: activeTex, toneMapped: false });
const idleMats = new Map();
function idleMat(sec) {
  if (!idleMats.has(sec)) { const c = T.canvas(T.SW, T.SH); T.drawIdle(c, sec); idleMats.set(sec, new THREE.MeshBasicMaterial({ map: T.tex(c), toneMapped: false, color: '#c8c8c8' })); }
  return idleMats.get(sec);
}

/* ---------- boot ---------- */
async function boot() {
  status('Loading portfolio…');
  D = load();                               // from ../data.js (cache / defaults)
  try { const r = await Promise.race([fetchRemote(), sleep(9000)]); if (r) D = r; } catch (e) {}
  document.title = (D.site.name || 'Portfolio') + ' · City';
  await Promise.race([document.fonts.ready, sleep(2500)]);
  status('Fetching live stats…');
  const X = await loadExternal(D, status);
  sectors = buildSectors(D, X);
  status('Building the city…'); await sleep(30);
  world = buildWorld(scene, sectors, { idleMat });

  player = makeCar('#e8483b'); cockpit = makeCockpit(); player.add(cockpit); scene.add(player);
  spawnTraffic();
  goTo(world.buildings[0]);
  drawStaticMap();
  setMode(0);

  // start screen
  $('#st-name').textContent = (D.site.name || 'My') + "'s Portfolio City";
  $('#st-sub').textContent = D.site.title || '';
  $('#st-legend').innerHTML = sectors.map(s => `<span><i style="background:${esc(s.color)}"></i>${esc(s.name)} <small>${s.items.length}</small></span>`).join('');
  $('#loading').hidden = true; $('#start').hidden = false;
  $('#go').focus();
  requestAnimationFrame(loop);
}
$('#go').onclick = () => { $('#start').hidden = true; $('#hud').hidden = false; running = true; if (matchMedia('(pointer:coarse)').matches) $('#touch').hidden = false; };

/* ---------- traffic ---------- */
function spawnTraffic() {
  const r = rng(42), lanes = [];
  for (let j = 0; j <= world.GH; j++) { const z = j * P - P / 2; lanes.push({ ax: 'x', c: z + LANE, dir: 1 }, { ax: 'x', c: z - LANE, dir: -1 }); }
  for (let i = 0; i <= world.GW; i++) { const x = i * P - P / 2; lanes.push({ ax: 'z', c: x - LANE, dir: 1 }, { ax: 'z', c: x + LANE, dir: -1 }); }
  const b = world.bounds, n = clamp(Math.round(lanes.length * 0.9), 8, 30);
  for (let k = 0; k < n; k++) {
    const L = lanes[k % lanes.length], amb = k === 3;
    const m = makeCar(amb ? '#f4f4f4' : randomCarColor(r), { taxi: r() < .25 && !amb, ambulance: amb });
    const min = L.ax === 'x' ? b.x0 : b.z0, max = L.ax === 'x' ? b.x1 : b.z1;
    const t = { m, L, pos: min + r() * (max - min), v: 0, cruise: 8 + r() * 6, min, max };
    m.rotation.y = L.ax === 'x' ? (L.dir > 0 ? -Math.PI / 2 : Math.PI / 2) : (L.dir > 0 ? Math.PI : 0);
    scene.add(m); traffic.push(t);
  }
}
function updateTraffic(dt) {
  for (const t of traffic) {
    const fx = t.L.ax === 'x' ? t.L.dir : 0, fz = t.L.ax === 'z' ? t.L.dir : 0;
    const x = t.L.ax === 'x' ? t.pos : t.L.c, z = t.L.ax === 'x' ? t.L.c : t.pos;
    let blocked = false;
    const ahead = (ox, oz) => { const dx = ox - x, dz = oz - z, along = dx * fx + dz * fz, lat = Math.abs(dx * fz - dz * fx); return along > 0 && along < 9 && lat < 2.4; };
    if (ahead(car.x, car.z)) blocked = true;
    else for (const o of traffic) if (o !== t && o.L === t.L) { const ox = o.L.ax === 'x' ? o.pos : o.L.c, oz = o.L.ax === 'x' ? o.L.c : o.pos; if (ahead(ox, oz)) { blocked = true; break; } }
    t.v += ((blocked ? 0 : t.cruise) - t.v) * Math.min(1, dt * (blocked ? 5 : 1.2));
    t.pos += t.v * t.L.dir * dt;
    if (t.pos > t.max) t.pos = t.min; if (t.pos < t.min) t.pos = t.max;
    t.m.position.set(t.L.ax === 'x' ? t.pos : t.L.c, 0, t.L.ax === 'x' ? t.L.c : t.pos);
  }
}

/* ---------- driving ---------- */
const ACC = 13, BRAKE = 28, MAXF = 24, MAXB = 34, MAXR = 8, WB = 2.7, R = 1.15;
function step(dt) {
  const fwd = keys.ArrowUp || keys.KeyW, back = keys.ArrowDown || keys.KeyS;
  const left = keys.ArrowLeft || keys.KeyA, right = keys.ArrowRight || keys.KeyD;
  const boost = keys.ShiftLeft || keys.ShiftRight, hand = keys.Space;
  let v = car.v;
  if (fwd) v += (v < -.3 ? BRAKE : ACC * (boost ? 1.4 : 1)) * dt;
  else if (back) v -= (v > .3 ? BRAKE : ACC * .7) * dt;
  else v -= Math.sign(v) * Math.min(Math.abs(v), 4 * dt);
  if (hand) v -= Math.sign(v) * Math.min(Math.abs(v), 26 * dt);
  car.v = clamp(v, -MAXR, boost ? MAXB : MAXF);
  const target = ((left ? 1 : 0) - (right ? 1 : 0)) * .6 / (1 + Math.abs(car.v) / 16);
  car.steer += (target - car.steer) * Math.min(1, dt * 8);
  car.h += car.v / WB * Math.tan(car.steer) * dt;
  car.x += -Math.sin(car.h) * car.v * dt; car.z += -Math.cos(car.h) * car.v * dt;
  collide();
  car.y += ((world.onSlab(car.x, car.z) ? GRASS : 0) - car.y) * Math.min(1, dt * 10);
}
function collide() {
  const fx = -Math.sin(car.h), fz = -Math.cos(car.h);
  let hit = false;
  for (const off of [1.3, -1.3, 0]) {
    let px = car.x + fx * off, pz = car.z + fz * off;
    const push = (nx, nz, d) => { car.x += nx * d; car.z += nz * d; px += nx * d; pz += nz * d; hit = true; };
    for (const o of world.obstacles.near(px, pz)) {
      if (o.t === 'b') {
        const cx = clamp(px, o.x0, o.x1), cz = clamp(pz, o.z0, o.z1), dx = px - cx, dz = pz - cz, d = Math.hypot(dx, dz);
        if (d === 0) { // centre inside the box: push out along the shallowest axis
          const opts = [[px - o.x0, -1, 0], [o.x1 - px, 1, 0], [pz - o.z0, 0, -1], [o.z1 - pz, 0, 1]].sort((a, b) => a[0] - b[0])[0];
          push(opts[1], opts[2], opts[0] + R);
        } else if (d < R) push(dx / d, dz / d, R - d);
      } else {
        const dx = px - o.x, dz = pz - o.z, d = Math.hypot(dx, dz) || 1e-3;
        if (d < R + o.r) push(dx / d, dz / d, R + o.r - d);
      }
    }
    for (const t of traffic) {
      const dx = px - t.m.position.x, dz = pz - t.m.position.z, d = Math.hypot(dx, dz) || 1e-3;
      if (d < 2.4) push(dx / d, dz / d, 2.4 - d);
    }
  }
  const b = world.bounds;
  car.x = clamp(car.x, b.x0 + 2, b.x1 - 2); car.z = clamp(car.z, b.z0 + 2, b.z1 - 2);
  if (hit) car.v *= .55;
}
/* Park on the road just before a building's garage, in the lane that has it on the right. */
function goTo(b) { teleport(b.doorPoint.x + (b.heading > 0 ? 8 : -8), b.doorPoint.z, b.heading); }
function teleport(x, z, h) { Object.assign(car, { x, z, h, v: 0, steer: 0 }); lookYaw = lookPitch = 0; camInit = false; }

/* ---------- cameras ---------- */
let camInit = false;
const tmp = new THREE.Vector3(), tgt = new THREE.Vector3();
function setMode(m) {
  mode = m; camInit = false;
  cockpit.visible = mode === 0;
  player.getObjectByName('cabin').visible = player.getObjectByName('roof').visible = mode !== 0;
  camera.fov = [72, 62, 38][mode]; camera.updateProjectionMatrix();
  world.districts.forEach(d => d.label.visible = mode === 2);
  const s = mode === 2 ? 130 : 75; Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s }); sun.shadow.camera.updateProjectionMatrix();
  $('#mode').textContent = MODES[mode];
}
function updateCamera(dt) {
  const fx = -Math.sin(car.h), fz = -Math.cos(car.h);
  if (mode === 0) {
    if (!dragging) { lookYaw *= 1 - Math.min(1, dt * 2); lookPitch *= 1 - Math.min(1, dt * 2); }
    player.updateMatrixWorld();
    camera.position.copy(player.localToWorld(tmp.set(-.36, 1.46, .1)));
    const h = car.h + lookYaw;
    camera.lookAt(tgt.set(camera.position.x - Math.sin(h) * 10, camera.position.y - .9 + lookPitch * 10, camera.position.z - Math.cos(h) * 10));
    const f = 72 + Math.abs(car.v) * .35; if (Math.abs(camera.fov - f) > .3) { camera.fov = f; camera.updateProjectionMatrix(); }
    const sw = cockpit.getObjectByName('steer'); if (sw) sw.rotation.z = car.steer * 2.2;
  } else {
    const want = mode === 1 ? tmp.set(car.x - fx * 9, car.y + 3.8, car.z - fz * 9) : tmp.set(car.x + 95, 125, car.z + 95);
    if (!camInit) camera.position.copy(want); else camera.position.lerp(want, Math.min(1, dt * (mode === 1 ? 5 : 3)));
    camera.lookAt(tgt.set(car.x + fx * (mode === 1 ? 4 : 0), car.y + (mode === 1 ? 1.4 : 0), car.z + fz * (mode === 1 ? 4 : 0)));
  }
  camInit = true;
  sun.position.set(car.x + 70, 110, car.z + 40); sun.target.position.set(car.x, 0, car.z);
}

/* ---------- buildings: doors + screens ---------- */
function updateBuildings(dt) {
  let best = null, bd = 9.5;
  for (const b of world.buildings) {
    const d = Math.min(Math.hypot(car.x - b.doorPoint.x, car.z - b.doorPoint.z), Math.hypot(car.x - b.front.x, car.z - b.front.z) + 1);
    if (d < bd) { bd = d; best = b; }
  }
  if (best !== active) {
    if (active) active.screen.material = idleMat(active.it.sector);
    active = best;
    if (active) { T.drawItem(activeCanvas, active.it); activeTex.needsUpdate = true; active.screen.material = activeMat; showInfo(active.it); }
    else hideInfo();
  }
  for (const b of world.buildings) {
    const target = b === active ? 1 : 0;
    if (b.t === target) continue;
    b.t = Math.abs(target - b.t) < .002 ? target : b.t + (target - b.t) * Math.min(1, dt * 3.5);
    const s = 1 - .9 * b.t; b.door.scale.y = s; b.door.position.y = GRASS + b.gh - b.gh * s / 2;
  }
}

/* ---------- HUD ---------- */
function showInfo(it) {
  const el = $('#info'), c = it.sector.color, img = safe(it.image);
  el.style.setProperty('--c', c);
  el.innerHTML = `<span class="pill">${esc(it.sector.name)}</span>
    ${img ? `<img src="${esc(img)}" alt="" onerror="this.remove()">` : ''}
    <h2>${esc(it.title)}</h2>${it.sub ? `<p class="sub">${esc(it.sub)}</p>` : ''}
    ${it.stats.length ? `<div class="stats">${it.stats.slice(0, 4).map(([v, l]) => `<div><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join('')}</div>` : ''}
    ${it.body ? `<p class="body">${esc(it.body).replace(/\n/g, '<br>')}</p>` : ''}
    ${it.tags.length ? `<div class="tags">${it.tags.map(t => `<span>${esc(t)}</span>`).join('')}</div>` : ''}
    ${it.links.length ? `<div class="links">${it.links.map(([l, u], i) => safe(u) ? `<a href="${esc(u)}" target="_blank" rel="noopener">${i === 0 ? '<kbd>E</kbd> ' : ''}${esc(l)} ↗</a>` : '').join('')}</div>` : ''}`;
  el.hidden = false; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
}
function hideInfo() { $('#info').hidden = true; }
function openLink() {
  const l = active && active.it.links.find(([, u]) => safe(u)); if (!l) return;
  if (/^mailto:/i.test(l[1])) location.href = l[1]; else window.open(l[1], '_blank', 'noopener');
  Object.keys(keys).forEach(k => keys[k] = false);
}
let toastT;
function toast(html, color) { const t = $('#toast'); t.innerHTML = html; t.style.setProperty('--c', color || '#111'); t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }
function updateHud() {
  $('#spd').textContent = Math.round(Math.abs(car.v) * 3.6);
  const b = world.blockAt(car.x, car.z), s = b && b.sector;
  if (s !== district) { district = s; $('#where').textContent = s ? s.name : 'Open road'; $('#where').style.setProperty('--c', s ? s.color : '#64748b'); if (s && running) toast(`Entering <b>${esc(s.name)}</b> · ${s.items.length} building${s.items.length === 1 ? '' : 's'}`, s.color); }
}

/* ---------- minimap ---------- */
let mapImg, mapScale, mapOff;
function drawStaticMap() {
  const b = world.bounds, W = b.x1 - b.x0, H = b.z1 - b.z0, S = 512 / Math.max(W, H);
  mapScale = S; mapOff = [b.x0, b.z0];
  const c = T.canvas(Math.ceil(W * S), Math.ceil(H * S)), g = c.getContext('2d');
  g.fillStyle = '#3d4046'; g.fillRect(0, 0, c.width, c.height);
  for (let j = 0; j < world.GH; j++) for (let i = 0; i < world.GW; i++) {
    const sec = world.cells[j * world.GW + i], x = (i * P - 22 - b.x0) * S, y = (j * P - 22 - b.z0) * S;
    g.fillStyle = '#d8d8d3'; g.fillRect(x, y, 44 * S, 44 * S);
    g.fillStyle = sec ? sec.color : '#79c043'; g.globalAlpha = sec ? .35 : 1; g.fillRect(x + 3 * S, y + 3 * S, 38 * S, 38 * S); g.globalAlpha = 1;
  }
  for (const bd of world.buildings) {
    const p = bd.front; g.fillStyle = bd.it.sector.color;
    const c = bd.lot; g.beginPath(); g.arc((c.ox - b.x0) * S, (c.oz - c.b * 6 - b.z0) * S, 5 * S + 1.5, 0, 7); g.fill();
  }
  mapImg = c;
}
function drawMap(cv, follow) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height;
  g.fillStyle = '#86c64f'; g.fillRect(0, 0, W, H);
  const k = follow ? 1.6 : Math.min(W / mapImg.width, H / mapImg.height) * .94;
  const cx = (car.x - mapOff[0]) * mapScale, cz = (car.z - mapOff[1]) * mapScale;
  g.save();
  if (follow) { g.translate(W / 2, H / 2); g.scale(k, k); g.translate(-cx, -cz); }
  else { g.translate((W - mapImg.width * k) / 2, (H - mapImg.height * k) / 2); g.scale(k, k); }
  g.drawImage(mapImg, 0, 0);
  if (!follow) {
    g.textAlign = 'center'; g.font = `800 ${11 / k * 1.1}px ${T.FONT}`;
    for (const d of world.districts) { const x = ((d.x0 + d.x1) / 2 - mapOff[0]) * mapScale, y = ((d.z0 + d.z1) / 2 - mapOff[1]) * mapScale; g.fillStyle = '#fff'; g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 3 / k; g.strokeText(d.sector.name, x, y); g.fillText(d.sector.name, x, y); }
  }
  if (active) { const p = active.front; g.strokeStyle = '#fff'; g.lineWidth = 2 / k; g.beginPath(); g.arc((p.x - mapOff[0]) * mapScale, (p.z - mapOff[1]) * mapScale, 9 / k, 0, 7); g.stroke(); }
  g.translate(cx, cz); g.rotate(-car.h); const a = (follow ? 7 : 9) / k;
  g.fillStyle = '#e8483b'; g.strokeStyle = '#fff'; g.lineWidth = 2 / k;
  g.beginPath(); g.moveTo(0, -a * 1.4); g.lineTo(a, a); g.lineTo(0, a * .45); g.lineTo(-a, a); g.closePath(); g.fill(); g.stroke();
  g.restore();
}
function toggleMap(on = !mapOpen) {
  mapOpen = on; $('#bigmap').hidden = !on;
  if (on) {
    $('#bm-list').innerHTML = world.districts.map((d, i) => `<button data-d="${i}" style="--c:${esc(d.sector.color)}"><i></i>${esc(d.sector.name)}<small>${d.sector.items.length}</small></button>`).join('');
    const cv = $('#bm-cv'), r = cv.getBoundingClientRect(); cv.width = r.width * devicePixelRatio; cv.height = r.height * devicePixelRatio;
  }
}
$('#bm-list').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = world.districts[+b.dataset.d], first = world.buildings.find(x => x.it.sector === d.sector);
  if (first) goTo(first);
  toggleMap(false);
};
$('#bm-cv').onclick = e => {   // click on the big map to drive there
  const cv = e.currentTarget, r = cv.getBoundingClientRect(), k = Math.min(cv.width / mapImg.width, cv.height / mapImg.height) * .94;
  const mx = ((e.clientX - r.left) * devicePixelRatio - (cv.width - mapImg.width * k) / 2) / k, my = ((e.clientY - r.top) * devicePixelRatio - (cv.height - mapImg.height * k) / 2) / k;
  const wx = mx / mapScale + mapOff[0], wz = my / mapScale + mapOff[1];
  // snap to nearest horizontal road lane so the car never lands inside a building
  const j = Math.round((wz + P / 2) / P), z = j * P - P / 2 + LANE;
  teleport(clamp(wx, world.bounds.x0 + 4, world.bounds.x1 - 4), clamp(z, world.bounds.z0 + 4, world.bounds.z1 - 4), -Math.PI / 2);
  toggleMap(false);
};
$('#bm-x').onclick = () => toggleMap(false);

/* ---------- input ---------- */
addEventListener('keydown', e => {
  if (!running) return;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  if (e.code === 'KeyC') setMode((mode + 1) % 3);
  else if (e.code === 'KeyE' || e.code === 'Enter') openLink();
  else if (e.code === 'KeyM') toggleMap();
  else if (e.code === 'KeyH') $('#help').hidden = !$('#help').hidden;
  else if (e.code === 'KeyR') goTo(world.buildings[0]);
  else if (e.code === 'Escape') { toggleMap(false); $('#help').hidden = true; }
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => Object.keys(keys).forEach(k => keys[k] = false));
const gl = $('#gl');
gl.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { dragging = true; gl.setPointerCapture(e.pointerId); } });
gl.addEventListener('pointermove', e => { if (dragging && mode === 0) { lookYaw = clamp(lookYaw - e.movementX * .005, -2.4, 2.4); lookPitch = clamp(lookPitch - e.movementY * .004, -.5, .6); } });
gl.addEventListener('pointerup', () => { dragging = false; });
$('#b-view').onclick = () => setMode((mode + 1) % 3);
$('#b-map').onclick = () => toggleMap();
$('#b-help').onclick = () => { $('#help').hidden = !$('#help').hidden; };
$('#help').onclick = () => { $('#help').hidden = true; };
document.querySelectorAll('#touch [data-k]').forEach(b => {
  const k = b.dataset.k, on = v => e => { e.preventDefault(); keys[k] = v; b.classList.toggle('on', v); };
  b.addEventListener('pointerdown', on(true)); b.addEventListener('pointerup', on(false)); b.addEventListener('pointercancel', on(false)); b.addEventListener('pointerleave', on(false));
});
$('#t-e').onclick = openLink;

/* ---------- loop ---------- */
let last = performance.now();
const mini = $('#mini');
function loop(now) {
  const dt = Math.min(.12, (now - last) / 1000); last = now;
  if (running && !mapOpen) { const n = Math.ceil(dt / .02); for (let i = 0; i < n; i++) step(dt / n); }   // substeps keep slow devices real-time
  player.position.set(car.x, car.y, car.z); player.rotation.y = car.h;
  player.children.forEach(m => { if (m.name === 'wheel') m.rotation.x -= car.v * dt / .38; });
  updateTraffic(dt);
  updateBuildings(dt);
  world.turbines.forEach((t, i) => t.rotation.z += dt * (.6 + i % 3 * .1));
  updateCamera(dt);
  if (running) { updateHud(); drawMap(mini, true); if (mapOpen) drawMap($('#bm-cv'), false); }
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

window.city = { get world() { return world; }, car, goTo, teleport, setMode };   // handy for debugging from the console
boot().catch(e => { console.error(e); status('Something went wrong while building the city: ' + e.message); });
