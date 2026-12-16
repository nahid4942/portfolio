/* Portfolio City: drive around a low-poly city where every building is a piece of the portfolio. */
import * as THREE from 'three';
import { buildSectors, loadExternal } from './sectors.js';
import { buildWorld, makeCar, makeCockpit, P, LANE, rng, randomCarColor, randomCarType, CAR_TYPES, PAINTS, DRINKS } from './world.js';
import { createPeople } from './people.js';
import * as T from './textures.js';

const $ = s => document.querySelector(s);
const status = t => { $('#ld-status').textContent = t; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safe = u => /^(https?:|mailto:|data:image\/)/i.test(u || '') || /^[\w-]+\.html$/i.test(u || '') ? u : '';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const GRASS = 0.2;

/* ---------- saved progress (car, fuel, coffees, day/night) ---------- */
const SAVE_KEY = 'city_state';
const saved = (() => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) { return {}; } })();
let carType = CAR_TYPES[saved.type] ? saved.type : 'sedan', carPaint = PAINTS.includes(saved.paint) ? saved.paint : PAINTS[0];
let fuel = Number.isFinite(saved.fuel) ? clamp(saved.fuel, 0, 100) : 100, coffees = saved.coffees | 0;
let nightT = saved.night ? 1 : 0, nightTarget = nightT;
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ type: carType, paint: carPaint, fuel: Math.round(fuel * 10) / 10, coffees, night: nightTarget > .5 })); } catch (e) {} };

/* ---------- renderer / scene ---------- */
const renderer = new THREE.WebGLRenderer({ antialias: true, canvas: $('#gl'), powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
T.setAniso(Math.min(8, renderer.capabilities.getMaxAnisotropy()));

const scene = new THREE.Scene();
const DAY = { bg: new THREE.Color('#bfe1f6'), fog: new THREE.Color('#cde7f7'), sky: new THREE.Color('#ffffff'), ground: new THREE.Color('#86967a'), sun: new THREE.Color('#fff3df') };
const NIGHT = { bg: new THREE.Color('#0a1330'), fog: new THREE.Color('#111c3d'), sky: new THREE.Color('#5d76c4'), ground: new THREE.Color('#1c2236'), sun: new THREE.Color('#9db4ff') };
scene.background = DAY.bg.clone();
scene.fog = new THREE.Fog(DAY.fog.clone(), 160, 620);
const hemi = new THREE.HemisphereLight('#ffffff', '#86967a', 1.25); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff3df', 2.6);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 1, far: 400 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.5;
scene.add(sun, sun.target);
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.3, 2000);
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });

/* night extras: headlights, street-lamp lights + glow, stars, moon (always in the scene, faded by intensity) */
const headlight = new THREE.SpotLight('#fff1d6', 0, 75, .5, .55, 1.2); const headTarget = new THREE.Object3D();
headlight.target = headTarget; scene.add(headlight, headTarget);
const lampLights = Array.from({ length: 6 }, () => { const l = new THREE.PointLight('#ffcf8a', 0, 28, 1.5); scene.add(l); return l; });
const sky = new THREE.Group(); scene.add(sky);
const stars = (() => {
  const n = 900, pos = new Float32Array(n * 3), r = rng(3);
  for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, e = .08 + r() * 1.45; pos.set([Math.cos(a) * Math.cos(e) * 1400, Math.sin(e) * 1400, Math.sin(a) * Math.cos(e) * 1400], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ size: 2.4, sizeAttenuation: false, map: T.starsTex(), transparent: true, opacity: 0, depthWrite: false, fog: false }));
})();
const moon = new THREE.Mesh(new THREE.SphereGeometry(34, 20, 14), new THREE.MeshBasicMaterial({ color: '#f6f1dc', fog: false, transparent: true, opacity: 0 }));
moon.position.set(700, 700, 500); sky.add(stars, moon);

/* ---------- state ---------- */
let D, world, sectors, player, cockpit, people, glowPools, glowHalos, traffic = [], running = false;
const car = { x: 0, z: 0, h: 0, v: 0, steer: 0, y: 0 };
const keys = {};
let mode = 0; // 0 driver's seat, 1 chase, 2 overview
const MODES = ['Driver view', 'Chase view', 'City overview'];
let lookYaw = 0, lookPitch = 0, dragging = false, active = null, district = null, mapOpen = false;
let parked = null, parkT = 0, buff = null, refueling = false, lowWarned = false, emptyWarned = false;
const locks = { cafe: false, garage: false };

const activeCanvas = T.canvas(T.SW, T.SH), activeTex = T.tex(activeCanvas);
const activeMat = new THREE.MeshBasicMaterial({ map: activeTex, toneMapped: false });
const idleMats = new Map();
function idleMat(sec) {
  if (!idleMats.has(sec)) { const c = T.canvas(T.SW, T.SH); T.drawIdle(c, sec); idleMats.set(sec, new THREE.MeshBasicMaterial({ map: T.tex(c), toneMapped: false, color: '#c8c8c8' })); }
  return idleMats.get(sec);
}
const menuOpen = () => mapOpen || !$('#cafe').hidden || !$('#cars').hidden;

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
  status('Waking up the citizens…'); await sleep(10);
  people = createPeople(scene, world);
  makeGlow();

  buildPlayer();
  spawnTraffic();
  goTo(world.buildings[0]);
  drawStaticMap();
  setMode(0);
  applyNight(nightT);

  // start screen
  $('#st-name').textContent = (D.site.name || 'My') + "'s Portfolio City";
  $('#st-sub').textContent = D.site.title || '';
  $('#st-legend').innerHTML = sectors.map(s => `<span><i style="background:${esc(s.color)}"></i>${esc(s.name)} <small>${s.items.length}</small></span>`).join('');
  $('#loading').hidden = true; $('#start').hidden = false;
  $('#go').focus();
  requestAnimationFrame(loop);
}
$('#go').onclick = () => { $('#start').hidden = true; $('#hud').hidden = false; running = true; if (matchMedia('(pointer:coarse)').matches) $('#touch').hidden = false; updateFuelHud(); };

/* ---------- player car ---------- */
function buildPlayer() {
  if (player) scene.remove(player);
  player = makeCar(carPaint, { type: carType }); cockpit = makeCockpit();
  cockpit.position.y = CAR_TYPES[carType].eye - 1.46;
  player.add(cockpit); scene.add(player);
  cockpit.getObjectByName('cup').visible = !!buff;
  setMode(mode);
}

/* ---------- traffic ---------- */
function spawnTraffic() {
  const r = rng(42), lanes = [];
  for (let j = 0; j <= world.GH; j++) { const z = j * P - P / 2; lanes.push({ ax: 'x', c: z + LANE, dir: 1 }, { ax: 'x', c: z - LANE, dir: -1 }); }
  for (let i = 0; i <= world.GW; i++) { const x = i * P - P / 2; lanes.push({ ax: 'z', c: x - LANE, dir: 1 }, { ax: 'z', c: x + LANE, dir: -1 }); }
  const b = world.bounds, n = clamp(Math.round(lanes.length * 0.9), 8, 30);
  for (let k = 0; k < n; k++) {
    const L = lanes[k % lanes.length], amb = k === 3;
    const m = makeCar(amb ? '#f4f4f4' : randomCarColor(r), { type: amb ? 'sedan' : randomCarType(r), ambulance: amb });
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
const BRAKE = 28, MAXR = 8, WB = 2.7, R = 1.15;
function step(dt) {
  const ct = CAR_TYPES[carType], bf = buff ? buff.d : null, empty = fuel <= 0;
  const fwd = keys.ArrowUp || keys.KeyW, back = keys.ArrowDown || keys.KeyS;
  const left = keys.ArrowLeft || keys.KeyA, right = keys.ArrowRight || keys.KeyD;
  const boost = (keys.ShiftLeft || keys.ShiftRight) && !empty, hand = keys.Space;
  const ACC = empty ? 2.5 : ct.acc * (bf ? bf.acc : 1), MAXF = empty ? 3.5 : (boost ? ct.boost : ct.max) * (bf ? bf.max : 1);
  let v = car.v;
  if (fwd) v += (v < -.3 ? BRAKE : ACC * (boost ? 1.4 : 1)) * dt;
  else if (back) v -= (v > .3 ? BRAKE : ACC * .7) * dt;
  else v -= Math.sign(v) * Math.min(Math.abs(v), 4 * dt);
  if (hand) v -= Math.sign(v) * Math.min(Math.abs(v), 26 * dt);
  if (v > MAXF) v = Math.max(MAXF, v - 30 * dt);   // ease down after a boost or when the tank runs dry
  car.v = clamp(v, -MAXR, Math.max(MAXF, car.v));
  const target = ((left ? 1 : 0) - (right ? 1 : 0)) * .6 / (1 + Math.abs(car.v) / 16);
  car.steer += (target - car.steer) * Math.min(1, dt * 8);
  car.h += car.v / WB * Math.tan(car.steer) * dt;
  const ox = car.x, oz = car.z;
  car.x += -Math.sin(car.h) * car.v * dt; car.z += -Math.cos(car.h) * car.v * dt;
  collide();
  car.y += ((world.onSlab(car.x, car.z) ? GRASS : 0) - car.y) * Math.min(1, dt * 10);
  // fuel: a full tank lasts ct.range metres (boosting burns more, a cappuccino burns less)
  if (!empty) {
    fuel = Math.max(0, fuel - Math.hypot(car.x - ox, car.z - oz) / ct.range * 100 * (boost && fwd ? 1.7 : 1) * (bf ? bf.eco : 1));
    if (fuel < 20 && !lowWarned) { lowWarned = true; toast('⛽ Fuel low: follow the ⛽ icons on the map', '#d97706'); }
    if (fuel <= 0 && !emptyWarned) { emptyWarned = true; toast('Out of fuel! Crawl to a fuel station or press R for a tow', '#dc2626'); }
  }
}
function collide() {
  const fx = -Math.sin(car.h), fz = -Math.cos(car.h);
  let hit = false;
  for (const off of [1.3, -1.3, 0]) {
    let px = car.x + fx * off, pz = car.z + fz * off;
    const push = (nx, nz, d) => { car.x += nx * d; car.z += nz * d; px += nx * d; pz += nz * d; hit = true; };
    for (const o of world.obstacles.near(px, pz)) {
      if (o.door && o.door.t > .55) continue;   // garage door is open: drive in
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
function goToService(sv) { teleport(sv.road.x + (sv.heading > 0 ? 8 : -8), sv.road.z, sv.heading); }
function teleport(x, z, h) { Object.assign(car, { x, z, h, v: 0, steer: 0 }); lookYaw = lookPitch = 0; camInit = false; parked = null; }
function tow() {
  const sv = world.services.filter(s => s.type === 'fuel').sort((a, b) => Math.hypot(a.road.x - car.x, a.road.z - car.z) - Math.hypot(b.road.x - car.x, b.road.z - car.z))[0];
  if (fuel <= 0 && sv) { goToService(sv); toast('🚚 Towed to the nearest fuel station', '#0ea5e9'); } else goTo(world.buildings[0]);
}

/* ---------- cameras ---------- */
let camInit = false, orbit = 0;
const tmp = new THREE.Vector3(), tgt = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), qa = new THREE.Quaternion(), ma = new THREE.Matrix4();
function setMode(m) {
  mode = m; camInit = false;
  if (!player) return;
  cockpit.visible = mode === 0;
  player.traverse(o => { if (o.name === 'cabin' || o.name === 'roof') o.visible = mode !== 0; });
  camera.fov = [72, 62, 38][mode]; camera.updateProjectionMatrix();
  world.districts.forEach(d => d.label.visible = mode === 2);
  const s = mode === 2 ? 130 : 75; Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s }); sun.shadow.camera.updateProjectionMatrix();
  $('#mode').textContent = MODES[mode];
}
function smoothTo(pos, look, fov, dt, k = 2.5) {
  camera.position.lerp(pos, Math.min(1, dt * k));
  ma.lookAt(camera.position, look, up); qa.setFromRotationMatrix(ma); camera.quaternion.slerp(qa, Math.min(1, dt * k * 1.3));
  if (Math.abs(camera.fov - fov) > .2) { camera.fov = lerp(camera.fov, fov, Math.min(1, dt * 3)); camera.updateProjectionMatrix(); }
}
function updateCamera(dt) {
  const fx = -Math.sin(car.h), fz = -Math.cos(car.h);
  const showroom = !$('#cars').hidden;
  if (showroom) {   // orbit the car while choosing a new one
    orbit += dt * .45;
    smoothTo(tmp.set(car.x + Math.sin(orbit) * 7, car.y + 3.4, car.z + Math.cos(orbit) * 7), tgt.set(car.x, car.y + .9, car.z), 55, dt, 4);
    camInit = false;
  } else if (parked) {   // parked in a garage: look at the building's big screen
    const sc = parked.screen; sc.updateWorldMatrix(true, false);
    const c = sc.getWorldPosition(tgt), n = tmp.set(0, 0, 1).applyQuaternion(sc.getWorldQuaternion(qa)).multiplyScalar(6.2).add(c);
    smoothTo(n, c, 48, dt, 2.2);
    camInit = false;
  } else if (mode === 0) {
    if (!dragging) { lookYaw *= 1 - Math.min(1, dt * 2); lookPitch *= 1 - Math.min(1, dt * 2); }
    player.updateMatrixWorld();
    camera.position.copy(player.localToWorld(tmp.set(-.36, CAR_TYPES[carType].eye, .1)));
    const h = car.h + lookYaw;
    camera.lookAt(tgt.set(camera.position.x - Math.sin(h) * 10, camera.position.y - .9 + lookPitch * 10, camera.position.z - Math.cos(h) * 10));
    const f = 72 + Math.abs(car.v) * .35; if (Math.abs(camera.fov - f) > .3) { camera.fov = f; camera.updateProjectionMatrix(); }
    const sw = cockpit.getObjectByName('steer'); if (sw) sw.rotation.z = car.steer * 2.2;
    camInit = true;
  } else {
    const want = mode === 1 ? tmp.set(car.x - fx * 9, car.y + 3.8, car.z - fz * 9) : tmp.set(car.x + 95, 125, car.z + 95);
    const look = tgt.set(car.x + fx * (mode === 1 ? 4 : 0), car.y + (mode === 1 ? 1.4 : 0), car.z + fz * (mode === 1 ? 4 : 0));
    if (!camInit) { camera.position.copy(want); camera.fov = [72, 62, 38][mode]; camera.updateProjectionMatrix(); } else camera.position.lerp(want, Math.min(1, dt * (mode === 1 ? 5 : 3)));
    camera.lookAt(look);
    camInit = true;
  }
  sun.position.set(car.x + 70, 110, car.z + 40); sun.target.position.set(car.x, 0, car.z);
  sky.position.copy(camera.position);
}

/* ---------- buildings: doors, screens, garage parking ---------- */
function updateBuildings(dt) {
  let best = null, bd = 9.5, inBay = null;
  for (const b of world.buildings) {
    const y = b.bay; if (car.x > y.x0 && car.x < y.x1 && car.z > y.z0 && car.z < y.z1) { inBay = b; break; }
    const d = Math.min(Math.hypot(car.x - b.doorPoint.x, car.z - b.doorPoint.z), Math.hypot(car.x - b.front.x, car.z - b.front.z) + 1);
    if (d < bd) { bd = d; best = b; }
  }
  if (inBay) best = inBay;
  if (best !== active) {
    if (active) active.screen.material = idleMat(active.it.sector);
    active = best;
    if (active) { T.drawItem(activeCanvas, active.it); activeTex.needsUpdate = true; active.screen.material = activeMat; showInfo(active.it); }
    else hideInfo();
  }
  // parking: stop inside an open garage and the camera turns to the screen
  if (inBay && Math.abs(car.v) < .6) { parkT += dt; if (parkT > .6 && parked !== inBay) { parked = inBay; $('#parked').hidden = false; $('#pk-title').textContent = inBay.it.title; $('#info').hidden = true; } }
  else { parkT = 0; if (parked && (!inBay || Math.abs(car.v) > 1.2)) { parked = null; $('#parked').hidden = true; if (active) $('#info').hidden = false; setMode(mode); } }
  for (const b of world.buildings) {
    const target = b === active ? 1 : 0;
    if (b.t === target) continue;
    b.t = Math.abs(target - b.t) < .002 ? target : b.t + (target - b.t) * Math.min(1, dt * 3.5);
    const s = 1 - .9 * b.t; b.door.scale.y = s; b.door.position.y = GRASS + b.gh - b.gh * s / 2;
  }
}

/* ---------- services: fuel, café, my garage ---------- */
const segDist = (px, pz, [x0, z0, x1, z1]) => { const dx = x1 - x0, dz = z1 - z0, t = clamp(((px - x0) * dx + (pz - z0) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(px - x0 - dx * t, pz - z0 - dz * t); };
function updateServices(dt) {
  let hint = '', slow = Math.abs(car.v) < 1.1;
  refueling = false;
  for (const sv of world.services) {
    if (sv.type === 'fuel') {
      const d = Math.min(...sv.segs.map(s => segDist(car.x, car.z, s)));
      if (d < 3.4) {
        if (fuel >= 99.9) hint = '⛽ Tank is full';
        else if (slow) { refueling = true; fuel = Math.min(100, fuel + 22 * dt); lowWarned = fuel < 20 && lowWarned; emptyWarned = false; hint = `⛽ Refueling… ${Math.round(fuel)}%`; if (fuel >= 100) { toast('⛽ Tank full. Drive safe!', '#16a34a'); persist(); } }
        else hint = '⛽ Stop next to the pump to refuel';
      } else if (d < 9 && fuel < 99) hint = hint || '⛽ Pull up beside a pump';
    } else {
      const d = Math.hypot(car.x - sv.x, car.z - sv.z), near = sv.type === 'cafe' ? 2.8 : 3.6;
      if (d > 8) locks[sv.type] = false;
      else if (d < near && slow && !locks[sv.type] && !menuOpen()) { locks[sv.type] = true; car.v = 0; sv.type === 'cafe' ? openCafe() : openCars(true); }
      else if (d < 12 && !locks[sv.type]) hint = hint || (sv.type === 'cafe' ? '☕ Drive up to the window to order' : '🅿 Drive onto the turntable to change cars');
    }
  }
  const el = $('#svc'); if (el.textContent !== hint) { el.textContent = hint; el.hidden = !hint; }
}

/* ---------- menus ---------- */
function openCafe() {
  $('#cafe-list').innerHTML = DRINKS.map((d, i) => `<button data-i="${i}"><span class="em">${d.emoji}</span><b>${esc(d.name)}</b><small>${esc(d.desc)}</small></button>`).join('');
  $('#cafe-count').textContent = coffees ? `You've had ${coffees} coffee${coffees === 1 ? '' : 's'} here.` : 'First time here? The barista says hi.';
  $('#cafe').hidden = false; $('#cafe-list button').focus();
}
$('#cafe-list').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = DRINKS[+b.dataset.i]; buff = { d, until: performance.now() + d.secs * 1000 }; coffees++; persist();
  cockpit.getObjectByName('cup').visible = true;
  $('#cafe').hidden = true; toast(`${d.emoji} ${esc(d.name)} served: ${esc(d.short)} for ${d.secs}s`, '#6b4226');
};
$('#cafe-x').onclick = () => { $('#cafe').hidden = true; };

const bar = (v, max) => `<i><u style="width:${Math.round(clamp(v / max, .05, 1) * 100)}%"></u></i>`;
function openCars(atGarage) {
  $('#cars-hd').textContent = atGarage ? 'Welcome to My Garage' : 'Choose your car';
  renderCars(); $('#cars').hidden = false; orbit = Math.atan2(camera.position.x - car.x, camera.position.z - car.z);
  cockpit.visible = false; player.getObjectByName('cabin').visible = player.getObjectByName('roof').visible = true;
}
function renderCars() {
  $('#cars-list').innerHTML = Object.entries(CAR_TYPES).map(([id, c]) => `<button data-t="${id}" class="${id === carType ? 'on' : ''}"><b>${esc(c.name)}</b><small>${esc(c.desc)}</small>
    <div class="bars"><span>Speed</span>${bar(c.max, 33)}<span>Accel</span>${bar(c.acc, 19)}<span>Range</span>${bar(c.range, 4400)}</div></button>`).join('');
  const locked = !!CAR_TYPES[carType].paint;
  $('#cars-paint').innerHTML = locked ? '<small class="mut">Taxis only come in yellow.</small>' : PAINTS.map(p => `<button data-p="${p}" style="--c:${p}" class="${p === carPaint ? 'on' : ''}" aria-label="Paint ${p}"></button>`).join('');
}
$('#cars-list').onclick = e => { const b = e.target.closest('button'); if (!b) return; carType = b.dataset.t; buildPlayer(); cockpit.visible = false; player.getObjectByName('cabin').visible = player.getObjectByName('roof').visible = true; renderCars(); persist(); };
$('#cars-paint').onclick = e => { const b = e.target.closest('button'); if (!b) return; carPaint = b.dataset.p; buildPlayer(); cockpit.visible = false; player.getObjectByName('cabin').visible = player.getObjectByName('roof').visible = true; renderCars(); persist(); };
$('#cars-go').onclick = () => { $('#cars').hidden = true; setMode(mode); toast(`🚗 ${esc(CAR_TYPES[carType].name)} ready`, '#1d5fd1'); };

/* ---------- day / night ---------- */
function makeGlow() {
  const spots = world.lampSpots, gt = T.glowTex();
  const pool = new THREE.PlaneGeometry(11, 11); pool.rotateX(-Math.PI / 2);
  glowPools = new THREE.InstancedMesh(pool, new THREE.MeshBasicMaterial({ map: gt, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, color: '#ffb766' }), spots.length);
  const m = new THREE.Matrix4();
  spots.forEach(([x, z], i) => glowPools.setMatrixAt(i, m.makeTranslation(x, .24, z)));
  glowPools.renderOrder = 2; glowPools.frustumCulled = false; scene.add(glowPools);
  const pos = new Float32Array(spots.length * 3); spots.forEach(([x, z], i) => pos.set([x, 6, z], i * 3));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  glowHalos = new THREE.Points(g, new THREE.PointsMaterial({ map: gt, size: 4.5, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, color: '#ffd59a' }));
  scene.add(glowHalos);
}
function applyNight(k) {
  scene.background.lerpColors(DAY.bg, NIGHT.bg, k); scene.fog.color.lerpColors(DAY.fog, NIGHT.fog, k);
  scene.fog.near = lerp(160, 90, k); scene.fog.far = lerp(620, 520, k);
  hemi.intensity = lerp(1.25, .32, k); hemi.color.lerpColors(DAY.sky, NIGHT.sky, k); hemi.groundColor.lerpColors(DAY.ground, NIGHT.ground, k);
  sun.intensity = lerp(2.6, .38, k); sun.color.lerpColors(DAY.sun, NIGHT.sun, k);
  renderer.toneMappingExposure = lerp(1, 1.2, k);
  const N = world.night;
  N.facades.forEach(m => m.emissiveIntensity = 1.15 * k);
  N.glass.emissiveIntensity = .6 * k; N.lamp.emissiveIntensity = .5 + 3 * k; N.warm.emissiveIntensity = .25 + 1.4 * k;
  N.signs.forEach(m => m.emissiveIntensity = .55 * k); N.hl.emissiveIntensity = .6 + 2.6 * k; N.tl.emissiveIntensity = .4 + 1.4 * k;
  glowPools.material.opacity = .55 * k; glowHalos.material.opacity = .9 * k; glowPools.visible = glowHalos.visible = k > .01;
  stars.material.opacity = k; moon.material.opacity = k; sky.visible = k > .01;
  headlight.intensity = 70 * k; lampLights.forEach(l => l.intensity = 34 * k);
  $('#b-night').textContent = nightTarget > .5 ? '☀️' : '🌙';
}
function setNight(on) { nightTarget = on ? 1 : 0; persist(); toast(on ? '🌙 Night falls over the city' : '☀️ Good morning!', on ? '#1e293b' : '#f59e0b'); $('#b-night').textContent = on ? '☀️' : '🌙'; }
let lampTick = 0;
function updateNight(dt) {
  if (nightT !== nightTarget) { nightT = Math.abs(nightTarget - nightT) < .01 ? nightTarget : nightT + Math.sign(nightTarget - nightT) * dt * .6; applyNight(nightT); }
  if (nightT <= 0) return;
  // headlights follow the car; the nearest street lamps get real lights
  const fx = -Math.sin(car.h), fz = -Math.cos(car.h);
  headlight.position.set(car.x + fx * 2.2, car.y + .9, car.z + fz * 2.2); headTarget.position.set(car.x + fx * 18, 0, car.z + fz * 18);
  if ((lampTick -= dt) < 0) {
    lampTick = .3;
    const near = world.lampSpots.map(p => [p, (p[0] - car.x) ** 2 + (p[1] - car.z) ** 2]).sort((a, b) => a[1] - b[1]).slice(0, lampLights.length);
    near.forEach(([[x, z]], i) => lampLights[i].position.set(x, 5.6, z));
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
    ${it.links.length ? `<div class="links">${it.links.map(([l, u], i) => safe(u) ? `<a href="${esc(u)}" target="_blank" rel="noopener">${i === 0 ? '<kbd>E</kbd> ' : ''}${esc(l)} ↗</a>` : '').join('')}</div>` : ''}
    <p class="tip">Tip: drive into the open garage and stop to park.</p>`;
  el.hidden = !!parked; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
}
function hideInfo() { $('#info').hidden = true; }
function openLink() {
  const l = active && active.it.links.find(([, u]) => safe(u)); if (!l) return;
  if (/^mailto:/i.test(l[1])) location.href = l[1]; else window.open(l[1], '_blank', 'noopener');
  Object.keys(keys).forEach(k => keys[k] = false);
}
let toastT;
function toast(html, color) { const t = $('#toast'); t.innerHTML = html; t.style.setProperty('--c', color || '#111'); t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2800); }
function updateFuelHud() {
  const f = Math.round(fuel), el = $('#fuel');
  el.style.setProperty('--f', fuel + '%'); el.classList.toggle('low', fuel < 20); el.classList.toggle('fill', refueling);
  $('#fuel-t').textContent = f + '%';
}
let saveTick = 0;
function updateHud(dt) {
  $('#spd').textContent = Math.round(Math.abs(car.v) * 3.6);
  updateFuelHud();
  const b = world.blockAt(car.x, car.z), s = b && b.sector;
  if (s !== district) { district = s; $('#where').textContent = s ? s.name : 'Open road'; $('#where').style.setProperty('--c', s ? s.color : '#64748b'); if (s && running) toast(`Entering <b>${esc(s.name)}</b> · ${s.items.length} building${s.items.length === 1 ? '' : 's'}`, s.color); }
  if (buff) {
    const left = (buff.until - performance.now()) / 1000;
    if (left <= 0) { buff = null; $('#buff').hidden = true; cockpit.getObjectByName('cup').visible = false; toast('☕ Coffee wore off', '#6b4226'); }
    else { $('#buff').hidden = false; $('#buff').textContent = `${buff.d.emoji} ${buff.d.name} ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`; }
  }
  if ((saveTick += dt) > 5) { saveTick = 0; persist(); }
}

/* ---------- minimap ---------- */
let mapImg, mapScale, mapOff;
const SV_ICON = { fuel: '⛽', cafe: '☕', garage: '🅿️' };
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
    g.fillStyle = bd.it.sector.color;
    const c = bd.lot; g.beginPath(); g.arc((c.ox - b.x0) * S, (c.oz - c.b * 6 - b.z0) * S, 5 * S + 1.5, 0, 7); g.fill();
  }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const sv of world.services) {
    const x = (sv.icon.x - b.x0) * S, y = (sv.icon.z - b.z0) * S;
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.font = '12px sans-serif'; g.fillText(SV_ICON[sv.type], x, y + 1);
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
    $('#bm-list').innerHTML = world.districts.filter(d => !d.sector.service).map(d => `<button data-d="${world.districts.indexOf(d)}" style="--c:${esc(d.sector.color)}"><i></i>${esc(d.sector.name)}<small>${d.sector.items.length}</small></button>`).join('')
      + '<p class="mut sv">Services</p>' + world.services.map((s, i) => `<button data-s="${i}" style="--c:#0ea5e9"><i></i>${SV_ICON[s.type]} ${esc(s.label)}</button>`).join('');
    const cv = $('#bm-cv'), r = cv.getBoundingClientRect(); cv.width = r.width * devicePixelRatio; cv.height = r.height * devicePixelRatio;
  }
}
$('#bm-list').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.s) goToService(world.services[+b.dataset.s]);
  else { const d = world.districts[+b.dataset.d], first = world.buildings.find(x => x.it.sector === d.sector); if (first) goTo(first); }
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
const closeMenus = () => { toggleMap(false); $('#help').hidden = true; $('#cafe').hidden = true; if (!$('#cars').hidden) $('#cars-go').click(); };
addEventListener('keydown', e => {
  if (!running) return;
  if (e.code === 'Escape') { closeMenus(); return; }
  if (menuOpen()) { if (e.code === 'KeyM' && mapOpen) toggleMap(false); return; }
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  if (e.code === 'KeyC') setMode((mode + 1) % 3);
  else if (e.code === 'KeyE' || e.code === 'Enter') openLink();
  else if (e.code === 'KeyM') toggleMap();
  else if (e.code === 'KeyV') openCars(false);
  else if (e.code === 'KeyN') setNight(nightTarget < .5);
  else if (e.code === 'KeyH') $('#help').hidden = !$('#help').hidden;
  else if (e.code === 'KeyR') tow();
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => Object.keys(keys).forEach(k => keys[k] = false));
const gl = $('#gl');
gl.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { dragging = true; gl.setPointerCapture(e.pointerId); } });
gl.addEventListener('pointermove', e => { if (dragging && mode === 0) { lookYaw = clamp(lookYaw - e.movementX * .005, -2.4, 2.4); lookPitch = clamp(lookPitch - e.movementY * .004, -.5, .6); } });
gl.addEventListener('pointerup', () => { dragging = false; });
$('#b-view').onclick = () => setMode((mode + 1) % 3);
$('#b-map').onclick = () => toggleMap();
$('#b-car').onclick = () => openCars(false);
$('#b-night').onclick = () => setNight(nightTarget < .5);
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
  if (running && !menuOpen()) { const n = Math.ceil(dt / .02); for (let i = 0; i < n; i++) step(dt / n); }   // substeps keep slow devices real-time
  else car.v *= .8;
  player.position.set(car.x, car.y, car.z); player.rotation.y = car.h;
  player.children.forEach(m => { if (m.name === 'wheel') m.rotation.x -= car.v * dt / player.userData.wr; });
  updateTraffic(dt);
  people.update(dt, car);
  updateBuildings(dt);
  if (running) updateServices(dt);
  world.turbines.forEach((t, i) => t.rotation.z += dt * (.6 + i % 3 * .1));
  updateNight(dt);
  updateCamera(dt);
  if (running) { updateHud(dt); drawMap(mini, true); if (mapOpen) drawMap($('#bm-cv'), false); }
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

// handy for debugging from the console
window.city = { get world() { return world; }, get parked() { return parked; }, get fuel() { return fuel; }, set fuel(v) { fuel = v; }, get people() { return people; }, car, goTo, goToService, teleport, setMode, setNight, openCars, openCafe };
boot().catch(e => { console.error(e); status('Something went wrong while building the city: ' + e.message); });
