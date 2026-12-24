/* Portfolio City: drive around a low-poly city where every building is a piece of the portfolio. */
import * as THREE from 'three';
import { buildSectors, loadExternal } from './sectors.js';
import { buildWorld, makeCar, makeCockpit, P, rng, CAR_TYPES, PAINTS, DRINKS, LANE } from './world.js';
import { createPeople, makePerson, animatePerson, sitLegs, CURSES } from './people.js';
import { createTraffic } from './traffic.js';
import { createTrain } from './train.js';
import { createTaxi } from './taxi.js';
import { createSecret } from './secret.js';
import { planNature } from './terrain.js';
import { createNature } from './nature.js';
import { createFarms } from './farms.js';
import { createAnimals } from './animals.js';
import { createWorkspace } from './workspace.js';
import { createPlaces, FOOD } from './places.js';
import { createWork } from './work.js';
import { createParked } from './cars.js';
import { createOutskirts, PRODUCE } from './outskirts.js';
import { createLobby } from './lobby.js';
import { findPath, advance, nextTurn, length } from './route.js';
import { createServer } from './server.js';
import { LOANS, INTEREST, borrow, repay } from './bank.js';
import { createEverest } from './everest.js';
import { createAudio } from './audio.js';
import * as T from './textures.js';

const $ = s => document.querySelector(s);
const status = t => { $('#ld-status').textContent = t; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safe = u => /^(https?:|mailto:|data:image\/)/i.test(u || '') || /^[\w-]+\.html$/i.test(u || '') ? u : '';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const GRASS = 0.2, EYE = 1.62;

/* ---------- saved progress ---------- */
const SAVE_KEY = 'city_state';
const saved = (() => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) { return {}; } })();
let carType = CAR_TYPES[saved.type] ? saved.type : 'sedan', carPaint = PAINTS.includes(saved.paint) ? saved.paint : PAINTS[0];
let fuel = Number.isFinite(saved.fuel) ? clamp(saved.fuel, 0, 100) : 100, coffees = saved.coffees | 0;
let cash = Number.isFinite(saved.cash) ? saved.cash : 100, earned = saved.earned | 0, debt = Math.max(0, saved.debt | 0);
let nightT = saved.night ? 1 : 0, nightTarget = nightT, radioSt = Number.isInteger(saved.radio) ? saved.radio : -1;
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ type: carType, paint: carPaint, fuel: Math.round(fuel * 10) / 10, coffees, night: nightTarget > .5, radio: audio ? audio.radio.station : radioSt, muted: audio ? audio.muted : !!saved.muted, cash: Math.round(cash * 100) / 100, earned, debt })); } catch (e) {} };
const PRICE = { fuel: .3, busted: 10, tow: 20, train: 2 };   // train: per stop
const stName = st => st.name.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());


/* ---------- renderer / scene ---------- */
const renderer = new THREE.WebGLRenderer({ antialias: true, canvas: $('#gl'), powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.NeutralToneMapping;   // keeps the paint colours flat and bright, like an illustration renderer.toneMappingExposure = 1.0;
T.setAniso(Math.min(8, renderer.capabilities.getMaxAnisotropy()));

const scene = new THREE.Scene();
const DAY = { bg: new THREE.Color('#cfe6f5'), fog: new THREE.Color('#eadfd6'), sky: new THREE.Color('#fff6ee'), ground: new THREE.Color('#a89c9a'), sun: new THREE.Color('#ffe2bd') };
const NIGHT = { bg: new THREE.Color('#0a1330'), fog: new THREE.Color('#111c3d'), sky: new THREE.Color('#5d76c4'), ground: new THREE.Color('#1c2236'), sun: new THREE.Color('#9db4ff') };
scene.background = DAY.bg.clone();
scene.fog = new THREE.Fog(DAY.fog.clone(), 170, 950);
const hemi = new THREE.HemisphereLight('#ffffff', '#86967a', 1.25); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff3df', 2.6);
sun.castShadow = true; sun.shadow.mapSize.setScalar(2048);
Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 1, far: 400 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.5;
scene.add(sun, sun.target);
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.3, 2000); scene.add(camera);
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });

/* night extras: headlights, street-lamp lights + glow, stars, moon */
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
let D, world, sectors, player, cockpit, people, traffic, train, taxi, secret, nature, farms, animals, ws, places, work, parkedCars, outskirts, lobby, everest, server, talking = null, glowPools, glowHalos, running = false;
let wsInside = false, wsPrevMode = null;
const audio = createAudio(); audio.mute(!!saved.muted);
let viewing = null;   // the summit viewpoint camera
const car = { x: 0, z: 0, h: 0, v: 0, steer: 0, y: 0 };
const walker = { active: false, x: 0, z: 0, y: 0, h: 0, v: 0, phase: 0, sitting: null, cup: null, room: false, train: false };
let avatar = null, handCup = null;
const keys = {};
let mode = 2; // 0 first person, 1 chase, 2 diorama (the default)
// the diorama camera: a long lens from far off reads as a compact isometric model
const ISO = new THREE.Vector3(141, 115, 141), FOVS = [72, 62, 22];
const MODES = ['Driver view', 'Chase view', 'Diorama view'], FOOT_MODES = ['First person', 'Third person', 'Diorama view'];
let lookYaw = 0, lookPitch = 0, dragging = false, active = null, district = null, mapOpen = false;
let parked = null, parkT = 0, buff = null, refueling = false, lowWarned = false, emptyWarned = false;
let chase = null, bustT = 0, carPitch = 0, barrierWarned = false;
const locks = { cafe: false, garage: false };
const focus = () => walker.active ? walker : car;

const activeCanvas = T.canvas(T.SW, T.SH), activeTex = T.tex(activeCanvas);
const activeMat = new THREE.MeshBasicMaterial({ map: activeTex, toneMapped: false });
const idleMats = new Map();
function idleMat(sec) {
  if (!idleMats.has(sec)) { const c = T.canvas(T.SW, T.SH); T.drawIdle(c, sec); idleMats.set(sec, new THREE.MeshBasicMaterial({ map: T.tex(c), toneMapped: false, color: '#c8c8c8' })); }
  return idleMats.get(sec);
}
const menuOpen = () => mapOpen || (work && work.isOpen) || (everest && everest.isOpen) || !$('#cafe').hidden || !$('#cars').hidden || (secret && secret.menuOpen());

/* ---------- sound: see audio.js ---------- */
const crashSound = k => audio.fx.crash(k);
const sirenUpdate = (on, vol) => audio.siren(on, vol);
const sfxAt = (fn, d, max = 30, vol = .35) => { if (d < max) fn(vol * (1 - d / max)); };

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
  world = buildWorld(scene, sectors, { idleMat, secret: !!(D.secret && D.secret.ct), nature: planNature });
  status('Laying the railway…'); await sleep(10);
  train = createTrain(scene, world);
  traffic = createTraffic(scene, world);
  status('Raising the mountain…'); await sleep(10);
  nature = createNature(scene, world);
  farms = createFarms(scene, world);
  status('Waking up the citizens…'); await sleep(10);
  { const sv = world.services.find(s => s.type === 'workspace'); ws = createWorkspace(scene, world, sv, { name: sv.label, owner: D.site.name, title: D.site.title }); }
  places = createPlaces(scene, world);
  work = createWork(world, places, ws, toast);
  outskirts = createOutskirts(scene, world, toast);
  parkedCars = createParked(scene, world);
  lobby = createLobby(scene, { exit: leaveLobby, info: it => { if (!$('#info').hidden && it.links.length) openLink(it); else showInfo(it); }, drink: () => openCafe(true) });
  everest = createEverest($('#everest'), () => { cash += 100; earned += 100; persist(); toast('🏔️ You climbed Everest! +$100', '#1d4ed8'); });
  people = createPeople(scene, world, { onHit: pedestrianHit });
  animals = createAnimals(scene, world);
  server = createServer(scene, ws, { toast, panel: h => { $('#job').innerHTML = h; $('#job').hidden = !h; }, pay: (n, msg) => { cash += n; earned += n; persist(); toast(msg, '#16a34a'); } });
  taxi = createTaxi(scene, world, { toast, panel: h => { $('#taxi').innerHTML = h; $('#taxi').hidden = !h; }, isTaxi: () => carType === 'taxi' && !walker.active, pay: (n, msg) => { cash += n; earned += n; persist(); toast(msg, '#16a34a'); } });
  secret = createSecret(scene, world, D.secret, { enter: enterRoom, exit: exitRoom, purr: on => audio.purr(on), meow: () => audio.fx.meow(.35), say: h => toast(h, '#c2410c') });
  audio.radio.news(headlines(), h => { if (audio.radio.station === 4) $('#radio-now').textContent = h; });
  makeGlow();
  avatar = makePerson({ shirt: '#e8483b', pants: '#1e3a5f', skin: '#c68863', hair: '#2a1b12' }); avatar.visible = false; scene.add(avatar);
  handCup = new THREE.Mesh(new THREE.CylinderGeometry(.045, .036, .13, 10), new THREE.MeshStandardMaterial({ color: '#f5f1ea' })); handCup.position.set(.22, -.26, -.45); handCup.visible = false; camera.add(handCup);

  buildPlayer();
  goTo(world.buildings[0]);
  drawStaticMap();
  setMode(mode);
  applyNight(nightT);

  $('#st-name').textContent = (D.site.name || 'My') + "'s Portfolio City";
  $('#st-sub').textContent = D.site.title || '';
  $('#st-legend').innerHTML = sectors.map(s => `<span><i style="background:${esc(s.color)}"></i>${esc(s.name)} <small>${s.items.length}</small></span>`).join('');
  $('#loading').hidden = true; $('#start').hidden = false;
  $('#go').focus();
  requestAnimationFrame(loop);
}
// Android can lock landscape after fullscreen; iOS Safari can't, so the #rotate overlay asks instead.
function lockLandscape() { const d = document.documentElement; Promise.resolve(d.requestFullscreen?.()).then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); }
$('#go').onclick = () => { $('#start').hidden = true; $('#hud').hidden = false; running = true; audio.init(); if (radioSt >= 0) { audio.radio.set(radioSt); } updateRadio(); if (matchMedia('(pointer:coarse)').matches) { $('#touch').hidden = false; lockLandscape(); } updateHud(0); };

/* ---------- player car ---------- */
function buildPlayer() {
  if (player) scene.remove(player);
  player = makeCar(carPaint, { type: carType, parts: true }); cockpit = makeCockpit();
  cockpit.position.y = CAR_TYPES[carType].eye - 1.46;
  player.add(cockpit); scene.add(player);
  cockpit.getObjectByName('cup').visible = !!buff && !walker.cup;
  setMode(mode);
  $('#b-taxi').hidden = carType !== 'taxi';
  if (taxi && carType !== 'taxi' && taxi.on) taxi.stop('🚕 Off duty');
}
/* ---------- driving ---------- */
const BRAKE = 28, MAXR = 8, WB = 2.7, R = 1.15;
function step(dt) {
  const ct = CAR_TYPES[carType], bf = buff ? buff.d : null, empty = fuel <= 0, drive = !walker.active;
  const fwd = drive && (keys.ArrowUp || keys.KeyW), back = drive && (keys.ArrowDown || keys.KeyS);
  const left = drive && (keys.ArrowLeft || keys.KeyA), right = drive && (keys.ArrowRight || keys.KeyD);
  const boost = drive && (keys.ShiftLeft || keys.ShiftRight) && !empty, hand = keys.Space && drive;
  const ACC = empty ? 2.5 : ct.acc * (bf ? bf.acc : 1), MAXF = empty ? 3.5 : (boost ? ct.boost : ct.max) * (bf ? bf.max : 1);
  let v = car.v;
  if (fwd) v += (v < -.3 ? BRAKE : ACC * (boost ? 1.4 : 1)) * dt;
  else if (back) v -= (v > .3 ? BRAKE : ACC * .7) * dt;
  else v -= Math.sign(v) * Math.min(Math.abs(v), 4 * dt);
  if (hand || !drive) v -= Math.sign(v) * Math.min(Math.abs(v), 26 * dt);
  if (v > MAXF) v = Math.max(MAXF, v - 30 * dt);
  if (drive && !hand) v -= Math.sin(carPitch) * 5.5 * dt;   // hills slow you down going up, speed you up going down
  car.v = clamp(v, -MAXR, Math.max(MAXF, car.v));
  const target = ((left ? 1 : 0) - (right ? 1 : 0)) * .6 / (1 + Math.abs(car.v) / 16);
  car.steer += (target - car.steer) * Math.min(1, dt * 8);
  car.h += car.v / WB * Math.tan(car.steer) * dt;
  const ox = car.x, oz = car.z, speed = Math.abs(car.v);
  car.x += -Math.sin(car.h) * car.v * dt; car.z += -Math.cos(car.h) * car.v * dt;
  const hit = collide(ox, oz);
  if (hit) crash(speed, hit);
  car.y += (groundAt(car.x, car.z) - car.y) * Math.min(1, dt * 14);
  if (!empty && drive) {
    fuel = Math.max(0, fuel - Math.hypot(car.x - ox, car.z - oz) / ct.range * 100 * (boost && fwd ? 1.7 : 1) * (bf ? bf.eco : 1));
    if (fuel < 20 && !lowWarned) { lowWarned = true; toast('⛽ Fuel low: follow the ⛽ icons on the map', '#d97706'); }
    if (fuel <= 0 && !emptyWarned) { emptyWarned = true; toast('Out of fuel! Crawl to a fuel station or press R for a tow ($' + PRICE.tow + ')', '#dc2626'); }
  }
}
/* where the car may be: inside the city, a station car park, or the countryside road */
const carOK = (x, z) => { const b = world.bounds; return (x > b.x0 + 2 && x < b.x1 - 2 && z > b.z0 + 2 && z < b.z1 - 2) || train.carArea(x, z) || nature.carArea(x, z) || outskirts.drive(x, z); };
const groundAt = (x, z) => { const y = nature.surfaceY(x, z); return y != null ? y : world.onSlab(x, z) ? GRASS : 0; };
function collide(ox, oz) {
  const fx = -Math.sin(car.h), fz = -Math.cos(car.h);
  let hit = null;
  for (const off of [1.3, -1.3, 0]) {
    let px = car.x + fx * off, pz = car.z + fz * off;
    const push = (nx, nz, d, what) => { car.x += nx * d; car.z += nz * d; px += nx * d; pz += nz * d; hit = hit === 'car' || hit === 'cop' ? hit : what; };
    for (const o of world.obstacles.near(px, pz)) {
      if (o.off || (o.door && o.door.t > .55)) continue;   // garage door is open: drive in
      if (o.t === 'b') {
        const cx = clamp(px, o.x0, o.x1), cz = clamp(pz, o.z0, o.z1), dx = px - cx, dz = pz - cz, d = Math.hypot(dx, dz);
        if (d === 0) { const opts = [[px - o.x0, -1, 0], [o.x1 - px, 1, 0], [pz - o.z0, 0, -1], [o.z1 - pz, 0, 1]].sort((a, b) => a[0] - b[0])[0]; push(opts[1], opts[2], opts[0] + R, 'wall'); }
        else if (d < R) push(dx / d, dz / d, R - d, 'wall');
      } else {
        const dx = px - o.x, dz = pz - o.z, d = Math.hypot(dx, dz) || 1e-3;
        if (d < R + o.r) push(dx / d, dz / d, R + o.r - d, 'wall');
      }
    }
    for (const t of traffic.cars) {
      // long vehicles: distance to the segment along the lane, not just the centre
      const sx = t.L.ax === 'x', k = Math.max(-t.half + 1.2, Math.min(t.half - 1.2, (sx ? px - t.x : pz - t.z))) || 0;
      const dx = px - (sx ? t.x + k : t.x), dz = pz - (sx ? t.z : t.z + k), d = Math.hypot(dx, dz) || 1e-3, rr = t.m.userData.type === 'bus' || t.m.userData.type === 'truck' ? 2.7 : 2.4;
      if (d < rr) push(dx / d, dz / d, rr - d, 'car');
    }
    const cop = traffic.police;
    if (cop.m.visible) { const dx = px - cop.x, dz = pz - cop.z, d = Math.hypot(dx, dz) || 1e-3; if (d < 2.4) push(dx / d, dz / d, 2.4 - d, 'cop'); }
  }
  if (ox != null && nature.blocked(car.x, car.z) && !nature.blocked(ox, oz)) {   // level crossing barrier: just stop, no damage
    car.x = ox; car.z = oz; car.v = 0;
    if (!barrierWarned) { barrierWarned = true; toast('🚧 Barrier down: wait for the train to pass', '#b91c1c'); setTimeout(() => barrierWarned = false, 6000); }
    return null;
  }
  if (!carOK(car.x, car.z)) {
    if (ox != null && carOK(ox, oz)) { car.x = ox; car.z = oz; }   // stay on the road
    else { const b = world.bounds; car.x = clamp(car.x, b.x0 + 2, b.x1 - 2); car.z = clamp(car.z, b.z0 + 2, b.z1 - 2); }
    hit = hit || 'wall';
  }
  if (hit) car.v *= .55;
  return hit;
}
let crashCool = 0;
function crash(speed, what) {
  if (speed < 4 || crashCool > 0) return;
  crashCool = .5;
  crashSound(speed);
  if (taxi.riding) taxi.bump();
  if (what === 'car' && speed > 6) offence('🚨 You crashed into another car! Police are on the way');
  if (what === 'cop' && chase) bustT += 1;
}

/* ---------- crimes, police ---------- */
function offence(msg) {
  if (!chase) { traffic.startChase(focus().x, focus().z); toast(msg, '#1d4ed8'); }
  chase = { t: 60 }; bustT = 0; $('#chase').hidden = false;
}
function pedestrianHit(p, speed) {
  crashSound(speed * .6);
  toast(speed > 9 ? '💀 You ran over a pedestrian!' : '💀 You hit a pedestrian!', '#7f1d1d');
  taxi.flee();
  // witnesses shout at the driver
  let n = 0; for (const q of people.list) if (q !== p && !q.dead && n < 3 && Math.hypot(q.x - p.x, q.z - p.z) < 18) { people.say(q, CURSES[Math.floor(Math.random() * CURSES.length)], '#b91c1c'); n++; }
  offence('🚨 Someone called the police! Get away for 60 seconds');
}
function updateChase(dt) {
  if (!chase) { sirenUpdate(false); return; }
  const f = focus(), cop = traffic.police, d = Math.hypot(cop.x - f.x, cop.z - f.z);
  chase.t -= dt;
  const slow = walker.active ? true : Math.abs(car.v) < 4;
  if (d < (walker.active ? 2.6 : 4.2) && slow) bustT += dt; else bustT = Math.max(0, bustT - dt * .5);
  sirenUpdate(true, clamp(1 - d / 160, .08, 1));
  $('#chase').innerHTML = `🚨 Police chase <b>${Math.ceil(chase.t)}s</b>${bustT > .2 ? ' · <span>pulling you over…</span>' : ''}`;
  if (bustT > 1.6) {
    chase = null; traffic.endChase(); $('#chase').hidden = true;
    cash -= PRICE.busted; car.v = 0; persist();
    toast(`🚓 Busted! You paid a $${PRICE.busted} fine`, '#1d4ed8');
  } else if (chase.t <= 0) {
    chase = null; traffic.endChase(); $('#chase').hidden = true; toast('😎 You lost the police!', '#16a34a');
  }
}
/* ---------- on foot ---------- */
function getOut() {
  if (walker.active || Math.abs(car.v) > 2 || parked) { if (parked) toast('Reverse out of the garage first, or press F once you stop outside', '#334155'); else toast('Stop the car first', '#334155'); return; }
  const sx = Math.cos(car.h), sz = -Math.sin(car.h);   // car's right side… we get out on the left
  Object.assign(walker, { active: true, x: car.x - sx * 1.7, z: car.z - sz * 1.7, y: car.y, h: car.h, v: 0, sitting: null });
  footCollide(); avatar.visible = mode !== 0; lookYaw = lookPitch = 0; camInit = false;
  cockpit.visible = false; player.traverse(o => { if (o.name === 'cabin' || o.name === 'roof') o.visible = true; });
  if (taxi.on) taxi.stop('🚕 Off duty: you got out of the taxi');
  const spot = parkingSpot();
  toast(spot ? `🅿️ Parked ${spot}. Press F near the car to drive again` : '🚶 Out for a walk. Press F near the car to drive again', '#16a34a');
  audio.radio.audible(false); audio.horn(false);
  setMode(mode); updateRadio();
}
function getIn() {
  if (!walker.active || walker.room || walker.train) return;
  const own = Math.hypot(walker.x - car.x, walker.z - car.z), other = parkedCars.near(walker.x, walker.z);
  if (other && Math.hypot(walker.x - other.x, walker.z - other.z) < own) { takeCar(other); return; }
  if (own > 3.6) { toast('Walk to a parked car to drive it', '#334155'); return; }
  standUp(); walker.active = false; avatar.visible = false; setMode(mode); updateRadio();
}
const legalSpots = () => world.spaces;
function parkingSpot() {
  for (const g of places.garages) { const y = g.bay; if (car.x > y.x0 - .5 && car.x < y.x1 + .5 && car.z > y.z0 - .5 && car.z < y.z1 + .5) return 'in the ' + g.name + ' garage'; }
  for (const b of world.buildings) { const y = b.bay; if (car.x > y.x0 - .5 && car.x < y.x1 + .5 && car.z > y.z0 - .5 && car.z < y.z1 + .5) return 'in the ' + b.it.title + ' garage'; }
  const sp = legalSpots().find(s => Math.hypot(s.x - car.x, s.z - car.z) < 2.4); if (sp) return sp.view ? 'at the viewpoint' : sp.lake ? 'by the lake' : 'in a marked space';
  if (train.carArea(car.x, car.z)) return 'at the station car park';
  const g = world.services.find(s => s.type === 'garage'); if (g && Math.hypot(g.x - car.x, g.z - car.z) < 7) return 'in My Garage';
  return null;
}
const FR = .35;
function footCollide() {
  if (walker.room) { walker.room.clampWalker(walker); return; }
  for (let it = 0; it < 2; it++) for (const o of world.obstacles.near(walker.x, walker.z)) {
    if (o.off || (o.door && o.door.t > .55) || o.ws) continue;
    if (o.t === 'b') { const cx = clamp(walker.x, o.x0, o.x1), cz = clamp(walker.z, o.z0, o.z1), dx = walker.x - cx, dz = walker.z - cz, d = Math.hypot(dx, dz); if (d === 0) { const opts = [[walker.x - o.x0, -1, 0], [o.x1 - walker.x, 1, 0], [walker.z - o.z0, 0, -1], [o.z1 - walker.z, 0, 1]].sort((a, b) => a[0] - b[0])[0]; walker.x += opts[1] * (opts[0] + FR); walker.z += opts[2] * (opts[0] + FR); } else if (d < FR) { walker.x += dx / d * (FR - d); walker.z += dz / d * (FR - d); } }
    else { const dx = walker.x - o.x, dz = walker.z - o.z, d = Math.hypot(dx, dz) || 1e-3; if (d < FR + o.r) { walker.x += dx / d * (FR + o.r - d); walker.z += dz / d * (FR + o.r - d); } }
  }
  ws.collide(walker); places.collide(walker);
  // the parked car is solid too
  const fx = -Math.sin(car.h), fz = -Math.cos(car.h), dx = walker.x - car.x, dz = walker.z - car.z, along = dx * fx + dz * fz, lat = dx * -fz + dz * fx;
  if (Math.abs(along) < 2.3 && Math.abs(lat) < 1.0 + FR) { const s = Math.sign(lat) || 1, need = 1.0 + FR - Math.abs(lat); walker.x += -fz * s * need; walker.z += fx * s * need; }
}
const stride = v => Math.abs(v) < .05 ? 0 : Math.min(.75, .25 + Math.abs(v) * .1);
function stepFoot(dt) {
  if (walker.room || !walker.train) {
    const fwd = keys.ArrowUp || keys.KeyW, back = keys.ArrowDown || keys.KeyS, left = keys.ArrowLeft || keys.KeyA, right = keys.ArrowRight || keys.KeyD, run = keys.ShiftLeft || keys.ShiftRight;
    if (walker.sitting) { if (fwd || back) standUp(); return; }
    walker.turn = (walker.turn || 0) + (((left ? 1 : 0) - (right ? 1 : 0)) * 2.4 - (walker.turn || 0)) * Math.min(1, dt * 12);
    walker.h += walker.turn * dt;
    const sp = (fwd ? 1 : back ? -.6 : 0) * (run ? 5.2 : 2.2);
    walker.v += (sp - walker.v) * Math.min(1, dt * 10);
    const ox = walker.x, oz = walker.z;
    walker.x += -Math.sin(walker.h) * walker.v * dt; walker.z += -Math.cos(walker.h) * walker.v * dt;
    footCollide();
    if (!walker.room) {
      const b = world.bounds, ok = (walker.x > b.x0 + .5 && walker.x < b.x1 - .5 && walker.z > b.z0 + .5 && walker.z < b.z1 - .5) || train.footArea(walker.x, walker.z) || nature.footArea(walker.x, walker.z) || outskirts.walk(walker.x, walker.z);
      if (!ok) { walker.x = ox; walker.z = oz; }
      const py = ws.footY(walker.x, walker.z, walker.y) ?? places.footY(walker.x, walker.z) ?? train.footY(walker.x, walker.z) ?? nature.surfaceY(walker.x, walker.z), gy = py ?? (world.onSlab(walker.x, walker.z) ? GRASS : 0);
      walker.y += (gy - walker.y) * Math.min(1, dt * 12);
    }
    // one step per half cycle, as long as the legs actually reach, so the feet don't slide
    const ph0 = walker.phase; walker.phase += Math.abs(walker.v) * dt * Math.PI / (1.64 * Math.sin(stride(walker.v) || .2));
    if (Math.floor(ph0 / Math.PI) !== Math.floor(walker.phase / Math.PI)) audio.fx.step(.025 + Math.abs(walker.v) * .006);
  }
}
function placeAvatar() {
  if (!walker.active || walker.train) { avatar.visible = false; return; }
  avatar.visible = mode !== 0 || walker.sitting;
  if (walker.sitting) {
    const p = people.sitPose(walker.sitting); avatar.position.set(p.x, p.seat - .72, p.z); avatar.rotation.y = p.h;
    animatePerson(avatar, 0, 0, { armL: .5, armR: walker.cup ? 1.3 : .5 }); sitLegs(avatar);
  } else {
    avatar.position.set(walker.x, walker.y, walker.z); avatar.rotation.y = walker.h;
    animatePerson(avatar, walker.phase, stride(walker.v), walker.cup ? { armR: .9 } : {});
    avatar.position.y += Math.abs(Math.sin(walker.phase)) * stride(walker.v) * .08;
  }
}
function sitDown(ch) {
  ch.taken = 'player'; walker.sitting = ch; walker.v = 0;
  if (walker.cup && buff) { buff.until += buff.d.secs * 500; toast(`☕ You sit down and enjoy your ${esc(walker.cup.name)}. Boost lasts 50% longer`, '#6b4226'); }
  else toast('🪑 You take a seat. Press W to get up', '#6b4226');
}
function standUp() { if (walker.sitting) { const p = walker.sitting; p.taken = null; walker.sitting = null; walker.x = p.ap.x; walker.z = p.ap.z; } }

/* reception and lounge of whichever building you walked into */
let lobbyBack = null, roomMode = 2;
function enterLobby(it) {
  fadeThrough(() => {
    lobbyBack = { x: walker.x, y: walker.y, z: walker.z, h: walker.h }; roomMode = mode;
    lobby.show(it); Object.assign(walker, { room: lobby, ...lobby.spawn, v: 0 });
    lobby.setInside(true); hideInfo(); setMode(0); applyNight(nightT); $('#hud').classList.add('room');
    toast(`🛎️ Welcome to ${esc(it.title)}`, it.sector.color);
  });
}
function leaveLobby() {
  fadeThrough(() => {
    Object.assign(walker, { room: false, ...lobbyBack, v: 0 });
    lobby.setInside(false); hideInfo(); applyNight(nightT); $('#hud').classList.remove('room'); setMode(roomMode);
  });
}
const visit = d => ({ title: d.title, sub: 'Reception', body: d.body, stats: [], tags: [], links: [], sector: { id: 'town', name: 'Green Village & Market Street', color: '#15803d' }, floors: 1 });
const nearDoor = () => [...places.doors, ...outskirts.doors].find(d => Math.hypot(walker.x - d.x, walker.z - d.z) < 2.2);
const nearCamp = () => Math.hypot(walker.x - outskirts.camp.x, walker.z - outskirts.camp.z) < 9;
/* get into any parked car: it becomes yours, and your old one stays where you left it */
function takeCar(c) {
  parkedCars.swap(c, { x: car.x, y: car.y, z: car.z, h: car.h, color: carPaint, type: carType });
  carType = c.type; carPaint = c.color; Object.assign(car, { x: c.x, y: c.y, z: c.z, h: c.h, v: 0, steer: 0 });
  buildPlayer(); cockpit.visible = false; standUp(); walker.active = false; avatar.visible = false; setMode(mode); updateRadio(); persist();
  toast(`🔑 You're driving the ${esc(CAR_TYPES[carType].name)}`, '#1d5fd1');
}

/* the hidden room */
function fadeThrough(fn) { const f = $('#fade'); f.classList.add('on'); setTimeout(() => { fn(); setTimeout(() => f.classList.remove('on'), 120); }, 520); }
function enterRoom() {
  fadeThrough(() => {
    roomMode = mode;
    Object.assign(walker, { room: secret, x: secret.spawn.x, z: secret.spawn.z, y: secret.spawn.y, h: 0, v: 0 });
    secret.setInside(true); setMode(0); $('#hud').classList.add('room');
    toast(`💗 Welcome, ${esc(secret.name || 'love')}`, '#db2777');
  });
}
function exitRoom() {
  fadeThrough(() => {
    const d = secret.door; Object.assign(walker, { room: false, x: d.x, z: d.z, y: GRASS, v: 0 });
    secret.setInside(false); applyNight(nightT); $('#hud').classList.remove('room'); setMode(roomMode);
  });
}

/* interactions on foot (E) and the hint line */
const nearShelf = () => walker.y < 2 && Math.hypot(walker.x - ws.shelf.x, walker.z - ws.shelf.z) < 1.3;
const openTasks = () => { const r = walker.active && places.where(walker.x, walker.z); work.open(false, r ? r.kind : null); Object.keys(keys).forEach(k => keys[k] = false); };
function footHint() {
  const w = walker;
  if (w.train) { const n = train.stopsTo(train.rideTo); return `🚆 Riding to ${stName(train.rideTo)}` + (n > 1 ? ` · ${n} stops` : ' · next stop'); }
  if (w.room) return w.room.hint ? w.room.hint(w) : '';
  if (w.sitting) return w.cup ? '☕ Sipping coffee… W to get up' : '🪑 W to get up';
  { const h = server.hint(w); if (h) return h; }
  if (secret && Math.hypot(w.x - secret.door.x, w.z - secret.door.z) < 1.8) return '💗 A small door with a heart on it… Press E';
  if (train.canBoard(w.x, w.z)) return `🚆 Press E to buy a train ticket ($${PRICE.train} a stop)`;
  if (train.footY(w.x, w.z) != null) return '🚉 Wait on the platform edge for the train';
  const cafe = world.services.find(s => s.type === 'cafe');
  const wch = ws.chairNear(w.x, w.z, w.y), at = ws.where(w.x, w.z, w.y);
  if (wch && wch.desk) return '💻 Press E to sit at your desk';
  if (wch) return w.cup ? '🪑 Press E to sit and enjoy your coffee' : '🪑 Press E to take a seat';
  if (Math.hypot(w.x - ws.counter.x, w.z - ws.counter.z) < 1.6 && w.y < 2) return w.cup ? '☕ Find a free seat and press E' : '☕ Press E to order from the barista';
  if (at === 'cafe' && Math.hypot(w.x - ws.stairs.x, w.z - ws.stairs.z) < 2) return '⬆️ Walk up the stairs to the coworking floor and terrace';
  if (at) return { cafe: '☕ My Workspace Café', office: '💻 My office', cowork: '👩‍💻 Coworking floor', terrace: '🌿 Roof terrace' }[at];
  if (w.cup && people.chairNear(w.x, w.z)) return '🪑 Press E to sit and enjoy your coffee';
  if (cafe && Math.hypot(w.x - cafe.counter.x, w.z - cafe.counter.z) < 1.6) return w.cup ? '☕ Find a free chair and press E to sit' : '☕ Press E to order a coffee';
  if (people.chairNear(w.x, w.z)) return '🪑 Press E to sit down';
  if (nearCamp()) return '🏔️ Press E to start an Everest expedition';
  { const d = nearDoor(); if (d) return `🚪 Press E to enter ${d.title} reception`; }
  if (nearShelf()) return '📁 Press E to read the reports on the shelf';
  const ag = places.agentNear(w.x, w.z); if (ag) return `🤖 Press E to talk to ${ag.name} (${ag.skill})`;
  if (places.tellerNear(w.x, w.z)) return '🏦 Press E to ask for a loan';
  if (outskirts.stallNear(w.x, w.z)) return '🧺 Press E to buy at the farmers market';
  if (places.counterNear(w.x, w.z)) return '🍔 Press E to order food';
  if (places.chairNear(w.x, w.z)) return '🪑 Press E to sit down';
  const pr = places.where(w.x, w.z); if (pr) return `🏢 ${pr.title}`;
  if (nearScope()) return '🔭 Press E to look through the binoculars';
  const pet = animals.near(w.x, w.z); if (pet) return pet.cat ? '🐱 Press E to pet the cat' : '🐶 Press E to pet the dog';
  if (nature.plan.onSummit(w.x, w.z, 1)) return '🏔️ Summit viewpoint: walk to the binoculars';
  if (Math.hypot(w.x - car.x, w.z - car.z) < 3.6) return '🚗 Press F to get in';
  if (parkedCars.near(w.x, w.z)) return '🔑 Press F to drive this car';
  if (active) return `🚪 Press E to enter ${active.it.title} reception`;
  return '';
}
function interact() {
  if (viewing) { stopView(); return; }
  if (!walker.active) { if (canViewCar()) { startView(); return; } openLink(); return; }
  const w = walker;
  if (w.room) { w.room.interact(w); return; }
  if (w.train) return;
  if (w.sitting) { standUp(); return; }
  if (server.interact(w)) return;
  if (secret && Math.hypot(w.x - secret.door.x, w.z - secret.door.z) < 1.8) { secret.tryOpen(); return; }
  if (train.canBoard(w.x, w.z)) { openTickets(); return; }
  const wch = ws.chairNear(w.x, w.z, w.y);
  if (wch) { sitDown(wch); if (wch.desk) toast('💻 Back at your desk. Time to build something. W to get up', '#1d4ed8'); return; }
  if (Math.hypot(w.x - ws.counter.x, w.z - ws.counter.z) < 1.6 && w.y < 2) { openCafe(true); return; }
  if (nearCamp()) { everest.open(); Object.keys(keys).forEach(k => keys[k] = false); return; }
  { const d = nearDoor(); if (d) { enterLobby(visit(d)); return; } }
  if (nearShelf()) { work.open(true); return; }
  const ag = places.agentNear(w.x, w.z); if (ag) { talking = ag; showInfo(ag.info); return; }
  if (places.tellerNear(w.x, w.z)) { openBank(); return; }
  if (outskirts.stallNear(w.x, w.z)) { openCafe(true, PRODUCE); return; }
  if (places.counterNear(w.x, w.z)) { openCafe(true, true); return; }
  const pch = places.chairNear(w.x, w.z); if (pch) { sitDown(pch); return; }
  const cafe = world.services.find(s => s.type === 'cafe'), ch = people.chairNear(w.x, w.z);
  if (ch && w.cup) { sitDown(ch); return; }
  if (cafe && Math.hypot(w.x - cafe.counter.x, w.z - cafe.counter.z) < 1.6) { openCafe(true); return; }
  if (ch) { sitDown(ch); return; }
  if (nearScope()) { startView(); return; }
  const pet = animals.near(w.x, w.z); if (pet) { const k = animals.pet(pet); if (k === 'meow') { audio.fx.meow(.4); audio.purr(true); setTimeout(() => audio.purr(false), 2000); } else audio.fx.bark(.35); return; }
  if (active) enterLobby(active.it);
}

/* ---------- cameras ---------- */
let camInit = false, orbit = 0;
const tmp = new THREE.Vector3(), tgt = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), qa = new THREE.Quaternion(), ma = new THREE.Matrix4();
function setMode(m) {
  mode = m; camInit = false;
  if (!player) return;
  const inCar = !walker.active;
  cockpit.visible = mode === 0 && inCar;
  player.traverse(o => { if (o.name === 'cabin' || o.name === 'roof') o.visible = !(mode === 0 && inCar); });
  camera.fov = FOVS[mode]; camera.updateProjectionMatrix();
  setFog();
  world.districts.forEach(d => d.label.visible = false);   // far too big through the long lens; the HUD names the district
  const s = mode === 2 ? 110 : 75; Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s }); sun.shadow.camera.updateProjectionMatrix();
  $('#mode').textContent = (inCar ? MODES : FOOT_MODES)[mode];
  if (avatar) avatar.visible = walker.active && (mode !== 0 || !!walker.sitting);
}
/* the diorama camera stands far back, so its haze has to start further out */
function setFog() { const far = mode === 2 ? 190 : 0; scene.fog.near = lerp(170, 100, nightT) + far; scene.fog.far = lerp(950, 760, nightT) + far; }
/* an arrow over your head (or your car) that shows through buildings, so the diorama never loses you */
const pin = new THREE.Mesh(new THREE.ConeGeometry(1.3, 2.8, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#ffcf33', depthTest: false, transparent: true, fog: false, toneMapped: false }));
pin.renderOrder = 9; scene.add(pin);
function smoothTo(pos, look, fov, dt, k = 2.5) {
  camera.position.lerp(pos, Math.min(1, dt * k));
  ma.lookAt(camera.position, look, up); qa.setFromRotationMatrix(ma); camera.quaternion.slerp(qa, Math.min(1, dt * k * 1.3));
  if (Math.abs(camera.fov - fov) > .2) { camera.fov = lerp(camera.fov, fov, Math.min(1, dt * 3)); camera.updateProjectionMatrix(); }
}
function updateCamera(dt) {
  const showroom = !$('#cars').hidden;
  if (!dragging) { lookYaw *= 1 - Math.min(1, dt * 2); if (!walker.active) lookPitch *= 1 - Math.min(1, dt * 2); }
  handCup.visible = walker.active && !!walker.cup && mode === 0 && !walker.sitting && !walker.train;
  if (viewing) {
    const vp = nature.viewpoint; viewing.t += dt;
    const turn = (keys.ArrowLeft || keys.KeyA ? 1 : 0) - (keys.ArrowRight || keys.KeyD ? 1 : 0);
    viewing.yaw = clamp(viewing.yaw + turn * dt * .6, -1.3, 1.3);
    const a = vp.toCity, px = vp.x + Math.cos(a) * (vp.r - 1.2), pz = vp.z + Math.sin(a) * (vp.r - 1.2), ya = a + viewing.yaw + Math.sin(viewing.t * .12) * .08;
    smoothTo(tmp.set(px, vp.y + 3.4, pz), tgt.set(px + Math.cos(ya) * 100, vp.y - 13 + Math.sin(viewing.t * .2) * 2, pz + Math.sin(ya) * 100), 58, dt, 1.6);
    camInit = false;
  } else if (walker.train) { train.camPose(camera, dt); if (Math.abs(camera.fov - 66) > .5) { camera.fov = 66; camera.updateProjectionMatrix(); } camInit = false; }
  else if (showroom) {
    orbit += dt * .45;
    smoothTo(tmp.set(car.x + Math.sin(orbit) * 7, car.y + 3.4, car.z + Math.cos(orbit) * 7), tgt.set(car.x, car.y + .9, car.z), 55, dt, 4);
    camInit = false;
  } else if (parked && !walker.active) {   // parked in a garage: look at the building's big screen
    const sc = parked.screen; sc.updateWorldMatrix(true, false);
    const c = sc.getWorldPosition(tgt), n = tmp.set(0, 0, 1).applyQuaternion(sc.getWorldQuaternion(qa)).multiplyScalar(6.2).add(c);
    smoothTo(n, c, 48, dt, 2.2);
    camInit = false;
  } else if (walker.active) {
    const w = walker, sit = w.sitting ? people.sitPose(w.sitting) : null;
    const px = sit ? sit.x : w.x, pz = sit ? sit.z : w.z, py = sit ? sit.seat + .45 : w.y + EYE, h = (sit ? sit.h : w.h) + lookYaw;
    if (mode === 0 || w.room) {
      camera.position.set(px, py, pz);
      camera.lookAt(tgt.set(px - Math.sin(h) * 10, py - .4 + lookPitch * 10, pz - Math.cos(h) * 10));
      if (Math.abs(camera.fov - 70) > .3) { camera.fov = 70; camera.updateProjectionMatrix(); }
    } else {
      const want = mode === 1 ? tmp.set(px + Math.sin(h) * 4.2, w.y + 2.6, pz + Math.cos(h) * 4.2) : tmp.set(px, w.y, pz).add(ISO);
      if (!camInit) camera.position.copy(want); else camera.position.lerp(want, Math.min(1, dt * 5));
      camera.lookAt(tgt.set(px, w.y + (mode === 1 ? 1.4 : 0), pz));
    }
    camInit = true;
  } else if (mode === 0) {
    player.updateMatrixWorld();
    camera.position.copy(player.localToWorld(tmp.set(-.36, CAR_TYPES[carType].eye, .1)));
    const h = car.h + lookYaw;
    camera.lookAt(tgt.set(camera.position.x - Math.sin(h) * 10, camera.position.y - .9 + (lookPitch + Math.tan(carPitch)) * 10, camera.position.z - Math.cos(h) * 10));
    const f = 72 + Math.abs(car.v) * .35; if (Math.abs(camera.fov - f) > .3) { camera.fov = f; camera.updateProjectionMatrix(); }
    const sw = cockpit.getObjectByName('steer'); if (sw) sw.rotation.z = car.steer * 2.2;
    camInit = true;
  } else {
    const fx = -Math.sin(car.h), fz = -Math.cos(car.h);
    const want = mode === 1 ? tmp.set(car.x - fx * 9, car.y + 3.8, car.z - fz * 9) : tmp.set(car.x, car.y, car.z).add(ISO);
    const look = tgt.set(car.x + fx * (mode === 1 ? 4 : 0), car.y + (mode === 1 ? 1.4 : 0), car.z + fz * (mode === 1 ? 4 : 0));
    if (!camInit) { camera.position.copy(want); camera.fov = FOVS[mode]; camera.updateProjectionMatrix(); } else camera.position.lerp(want, Math.min(1, dt * (mode === 1 ? 5 : 3)));
    camera.lookAt(look);
    camInit = true;
  }
  const me = walker.active ? walker : car;
  pin.visible = mode === 2 && !viewing && !walker.train && !walker.room;
  pin.position.set(me.x, me.y + (walker.active ? 4.2 : 5) + Math.sin(performance.now() / 250) * .25, me.z);
  const f = walker.train ? camera.position : focus();
  sun.position.set(f.x + 70, 110, f.z + 40); sun.target.position.set(f.x, 0, f.z);
  sky.position.copy(camera.position);
}

/* ---------- buildings: doors, screens, garage parking ---------- */
function updateBuildings(dt) {
  const f = walker.train || walker.room ? { x: 1e9, z: 1e9 } : focus();
  let best = null, bd = walker.active ? 6.5 : 9.5, inBay = null;
  for (const b of world.buildings) {
    const y = b.bay; if (!walker.active && car.x > y.x0 && car.x < y.x1 && car.z > y.z0 && car.z < y.z1) { inBay = b; break; }
    const d = Math.min(Math.hypot(f.x - b.doorPoint.x, f.z - b.doorPoint.z), Math.hypot(f.x - b.front.x, f.z - b.front.z) + 1);
    if (d < bd) { bd = d; best = b; }
  }
  if (inBay) best = inBay;
  if (best !== active) {
    if (active) active.screen.material = idleMat(active.it.sector);
    active = best;
    if (active) { T.drawItem(activeCanvas, active.it); activeTex.needsUpdate = true; active.screen.material = activeMat; showInfo(active.it); }
    else hideInfo();
  }
  if (inBay && Math.abs(car.v) < .6) { parkT += dt; if (parkT > .6 && parked !== inBay) { parked = inBay; $('#parked').hidden = false; $('#pk-title').textContent = inBay.it.title; $('#info').hidden = true; } }
  else { parkT = 0; if (parked && (!inBay || Math.abs(car.v) > 1.2)) { parked = null; $('#parked').hidden = true; if (active) $('#info').hidden = false; setMode(mode); } }
  for (const g of places.garages) {
    const target = Math.hypot(f.x - g.x, f.z - g.z) < (walker.active ? 4.5 : 10) ? 1 : 0;
    if (g.t === target) continue;
    g.t = Math.abs(target - g.t) < .002 ? target : g.t + (target - g.t) * Math.min(1, dt * 3.5);
    const s = 1 - .9 * g.t; g.door.scale.y = s; g.door.position.y = GRASS + g.gh - g.gh * s / 2;
  }
  for (const b of world.buildings) {
    const target = b === active || (b === parked) ? 1 : 0;
    if (b.t === target) continue;
    b.t = Math.abs(target - b.t) < .002 ? target : b.t + (target - b.t) * Math.min(1, dt * 3.5);
    const s = 1 - .9 * b.t; b.door.scale.y = s; b.door.position.y = GRASS + b.gh - b.gh * s / 2;
  }
}

/* ---------- services: fuel, café, my garage ---------- */
const segDist = (px, pz, [x0, z0, x1, z1]) => { const dx = x1 - x0, dz = z1 - z0, t = clamp(((px - x0) * dx + (pz - z0) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(px - x0 - dx * t, pz - z0 - dz * t); };
function updateServices(dt) {
  if (talking && (!walker.active || Math.hypot(walker.x - talking.x, walker.z - talking.z) > 3)) { talking = null; hideInfo(); }
  let hint = '', slow = Math.abs(car.v) < 1.1;
  refueling = false;
  if (walker.active) { hint = footHint(); }
  else for (const sv of world.services) {
    if (sv.type === 'workspace') continue;
    if (sv.type === 'fuel') {
      const d = Math.min(...sv.segs.map(s => segDist(car.x, car.z, s)));
      if (d < 3.4) {
        if (fuel >= 99.9) hint = '⛽ Tank is full';
        else if (cash < PRICE.fuel) hint = '⛽ No cash for fuel. Drive a taxi to earn money';
        else if (slow) {
          const add = Math.min(22 * dt, 100 - fuel, cash / PRICE.fuel); fuel += add; cash -= add * PRICE.fuel; refueling = true;
          lowWarned = fuel < 20 && lowWarned; emptyWarned = false; hint = `⛽ Refueling… ${Math.round(fuel)}% · $${PRICE.fuel.toFixed(2)} per %`;
          if (fuel >= 99.9) { fuel = 100; toast('⛽ Tank full. Drive safe!', '#16a34a'); persist(); }
        }
        else hint = '⛽ Stop next to the pump to refuel';
      } else if (d < 9 && fuel < 99) hint = hint || `⛽ Pull up beside a pump · $${PRICE.fuel.toFixed(2)} per %`;
    } else {
      const d = Math.hypot(car.x - sv.x, car.z - sv.z), near = sv.type === 'cafe' ? 2.8 : 3.6;
      if (d > 8) locks[sv.type] = false;
      else if (d < near && slow && !locks[sv.type] && !menuOpen()) { locks[sv.type] = true; car.v = 0; sv.type === 'cafe' ? openCafe(false) : openCars(true); }
      else if (d < 12 && !locks[sv.type]) hint = hint || (sv.type === 'cafe' ? '☕ Drive up to the window to order' : '🅿 Drive onto the turntable: change cars or repair');
    }
  }
  if (!hint && canViewCar()) hint = '🔭 Press E to enjoy the view over the city';
  if (viewing) hint = '';
  const el = $('#svc'); if (el.textContent !== hint) { el.textContent = hint; el.hidden = !hint; }
}

/* ---------- menus ---------- */
let cafeOnFoot = false;
/* the café modal doubles as the ticket office: choose any other station, pay per stop */
let ticketMode = false;
function openTickets() {
  ticketMode = true; $('#cafe-h').textContent = '🎫 Train tickets';
  const here = train.nextStation();
  $('#cafe-list').innerHTML = train.stations.map((st, i) => {
    if (st === here) return '';
    const n = train.stopsTo(st), p = n * PRICE.train;
    return `<button data-t="${i}" ${cash < p ? 'disabled' : ''}><span class="em">🚉</span><b>${esc(stName(st))} <em>$${p}</em></b><small>${n} stop${n > 1 ? 's' : ''} from ${esc(stName(here))}</small></button>`;
  }).join('');
  $('#cafe-count').textContent = `Where to? You have $${Math.round(cash)}. The train leaves soon.`;
  $('#cafe').hidden = false; ($('#cafe-list button:not([disabled])') || $('#cafe-x')).focus();
}
function buyTicket(st) {
  $('#cafe').hidden = true; const w = walker, p = train.stopsTo(st) * PRICE.train;
  if (!train.canBoard(w.x, w.z)) { toast('The train has left. Wait for the next one', '#b91c1c'); return; }
  if (cash < p) { toast('Not enough cash for a ticket. Drive a taxi to earn some', '#b91c1c'); return; }
  cash -= p; persist(); train.board(st); w.train = true; w.v = 0; toast(`🎫 Ticket to ${esc(stName(st))}: -$${p}. All aboard!`, '#1d5fd1');
}
let menu = DRINKS;
function openCafe(onFoot, food) {
  menu = Array.isArray(food) ? food : food ? FOOD : DRINKS;
  cafeOnFoot = onFoot; ticketMode = false; $('#cafe-h').textContent = food === PRODUCE ? '🧺 Farmers Market' : food ? '🍔 Burgers' : onFoot && ws.where(walker.x, walker.z, walker.y) ? `☕ ${ws.name}` : '☕ Drive-thru Café';
  $('#cafe-list').innerHTML = menu.map((d, i) => `<button data-i="${i}" ${cash < d.price ? 'disabled' : ''}><span class="em">${d.emoji}</span><b>${esc(d.name)} <em>$${d.price}</em></b><small>${esc(d.desc)}</small></button>`).join('');
  $('#cafe-count').textContent = food ? `What will it be? You have $${Math.round(cash)}.` : (coffees ? `You've had ${coffees} coffee${coffees === 1 ? '' : 's'} here. ` : 'First time here? The barista says hi. ') + `You have $${Math.round(cash)}.` + (onFoot ? ' Grab a seat on the patio after ordering.' : '');
  if (!food && onFoot && ws.where(walker.x, walker.z, walker.y) === 'cafe') $('#cafe-list').innerHTML += `<button data-job><span class="em">🧑‍🍳</span><b>${server.on ? 'End your shift' : 'Work here'}</b><small>Serve coffee to customers and get paid per cup</small></button>`;
  $('#cafe').hidden = false; ($('#cafe-list button:not([disabled])') || $('#cafe-x')).focus();
}
function openBank() {
  ticketMode = false; $('#cafe-h').textContent = '🏦 City Bank';
  const card = (attr, em, title, small, off) => `<button ${attr} ${off ? 'disabled' : ''}><span class="em">${em}</span><b>${title}</b><small>${small}</small></button>`;
  $('#cafe-list').innerHTML = debt
    ? card('data-repay', '💸', `Repay $${Math.max(0, Math.min(debt, Math.floor(cash)))}`, `You owe $${debt}`, cash < 1)
    : LOANS.map(n => card(`data-loan="${n}"`, '💰', `Borrow $${n}`, `Pay back $${Math.round(n * (1 + INTEREST))}`)).join('');
  $('#cafe-count').textContent = `You have $${Math.round(cash)}. ` + (debt ? `Loan left to repay: $${debt}.` : `One loan at a time, ${INTEREST * 100}% interest.`);
  $('#cafe').hidden = false; ($('#cafe-list button:not([disabled])') || $('#cafe-x')).focus();
}
$('#cafe-list').onclick = e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  if (ticketMode) { buyTicket(train.stations[+b.dataset.t]); return; }
  if (b.dataset.job !== undefined) {
    $('#cafe').hidden = true;
    if (server.on) server.stop('🧑‍🍳 Shift over. See you next time'); else { if (taxi.on) taxi.stop(); server.start(walker); }
    return;
  }
  if (b.dataset.loan || b.dataset.repay !== undefined) {
    ({ cash, debt } = b.dataset.loan ? borrow({ cash, debt }, +b.dataset.loan) : repay({ cash, debt }));
    persist(); toast(debt ? `🏦 You owe $${debt}` : '🏦 Loan paid off. Well done!', '#d9a300'); openBank(); return;
  }
  const d = menu[+b.dataset.i]; if (cash < d.price) return;
  cash -= d.price; buff = { d, until: performance.now() + d.secs * 1000 }; if (!d.food) coffees++; persist();
  if (d.food) { walker.cup = null; cockpit.getObjectByName('cup').visible = false; }
  else if (cafeOnFoot) walker.cup = d; else cockpit.getObjectByName('cup').visible = true;
  $('#cafe').hidden = true; toast(`${d.emoji} ${esc(d.name)} served (-$${d.price}): ${esc(d.short)} for ${d.secs}s`, '#6b4226');
};
$('#cafe-x').onclick = () => { $('#cafe').hidden = true; };

const bar = (v, max) => `<i><u style="width:${Math.round(clamp(v / max, .05, 1) * 100)}%"></u></i>`;
function openCars(garage) {
  if (walker.active) { toast('Get in your car first (F)', '#334155'); return; }
  $('#cars-hd').textContent = garage ? 'Welcome to My Garage' : 'Choose your car';
  renderCars(); $('#cars').hidden = false; orbit = Math.atan2(camera.position.x - car.x, camera.position.z - car.z);
  cockpit.visible = false; player.traverse(o => { if (o.name === 'cabin' || o.name === 'roof') o.visible = true; });
}
function renderCars() {
  $('#cars-list').innerHTML = Object.entries(CAR_TYPES).map(([id, c]) => `<button data-t="${id}" class="${id === carType ? 'on' : ''}"><b>${esc(c.name)}</b><small>${esc(c.desc)}</small>
    <div class="bars"><span>Speed</span>${bar(c.max, 33)}<span>Accel</span>${bar(c.acc, 19)}<span>Range</span>${bar(c.range, 4400)}</div></button>`).join('');
  const locked = !!CAR_TYPES[carType].paint;
  $('#cars-paint').innerHTML = locked ? '<small class="mut">Taxis only come in yellow. Press T (or 🚕) to take fares and earn money.</small>' : PAINTS.map(p => `<button data-p="${p}" style="--c:${p}" class="${p === carPaint ? 'on' : ''}" aria-label="Paint ${p}"></button>`).join('');
}
$('#cars-list').onclick = e => { const b = e.target.closest('button'); if (!b) return; carType = b.dataset.t; buildPlayer(); cockpit.visible = false; player.traverse(o => { if (o.name === 'cabin' || o.name === 'roof') o.visible = true; }); renderCars(); persist(); };
$('#cars-paint').onclick = e => { const b = e.target.closest('button'); if (!b) return; carPaint = b.dataset.p; buildPlayer(); cockpit.visible = false; player.traverse(o => { if (o.name === 'cabin' || o.name === 'roof') o.visible = true; }); renderCars(); persist(); };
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
  setFog();
  hemi.intensity = lerp(1.7, .32, k); hemi.color.lerpColors(DAY.sky, NIGHT.sky, k); hemi.groundColor.lerpColors(DAY.ground, NIGHT.ground, k);
  sun.intensity = lerp(2.1, .38, k); sun.color.lerpColors(DAY.sun, NIGHT.sun, k);
  renderer.toneMappingExposure = lerp(1, 1.2, k);
  const N = world.night;
  N.facades.forEach(m => m.emissiveIntensity = 1.15 * k);
  train.nightMats.forEach(m => m.emissiveIntensity = .9 * k);
  nature.nightMats.forEach(m => m.emissiveIntensity = .1 + 2.4 * k);
  ws.nightMats.forEach(m => m.emissiveIntensity = .5 + 1.6 * k);
  places.nightMats.forEach(m => m.emissiveIntensity = .2 + 1.2 * k);
  N.glass.emissiveIntensity = .6 * k; N.lamp.emissiveIntensity = .5 + 3 * k; N.warm.emissiveIntensity = .25 + 1.4 * k;
  N.signs.forEach(m => m.emissiveIntensity = .55 * k); N.hl.emissiveIntensity = .6 + 2.6 * k; N.tl.emissiveIntensity = .4 + 1.4 * k;
  glowPools.material.opacity = .55 * k; glowHalos.material.opacity = .9 * k; glowPools.visible = glowHalos.visible = k > .01;
  stars.material.opacity = k; moon.material.opacity = k; sky.visible = k > .01;
  headlight.intensity = 70 * k; lampLights.forEach(l => l.intensity = 34 * k);
  $('#b-night').textContent = nightTarget > .5 ? '☀️' : '🌙';
  if (walker.room && walker.room === secret) { sun.intensity = 0; hemi.intensity = .5; hemi.color.set('#ffd6e4'); hemi.groundColor.set('#7a2a48'); renderer.toneMappingExposure = 1.05; headlight.intensity = 0; lampLights.forEach(l => l.intensity = 0); }
}
function setNight(on) { nightTarget = on ? 1 : 0; persist(); toast(on ? '🌙 Night falls over the city' : '☀️ Good morning!', on ? '#1e293b' : '#f59e0b'); $('#b-night').textContent = on ? '☀️' : '🌙'; }
let lampTick = 0;
function updateNight(dt) {
  if (nightT !== nightTarget) { nightT = Math.abs(nightTarget - nightT) < .01 ? nightTarget : nightT + Math.sign(nightTarget - nightT) * dt * .6; applyNight(nightT); }
  if (nightT <= 0 || walker.room) return;
  const fx = -Math.sin(car.h), fz = -Math.cos(car.h);
  headlight.position.set(car.x + fx * 2.2, car.y + .9, car.z + fz * 2.2); headTarget.position.set(car.x + fx * 18, car.y + Math.sin(carPitch) * 18, car.z + fz * 18);
  if ((lampTick -= dt) < 0) {
    lampTick = .3; const f = focus();
    const near = world.lampSpots.map(p => [p, (p[0] - f.x) ** 2 + (p[1] - f.z) ** 2]).sort((a, b) => a[1] - b[1]).slice(0, lampLights.length);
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
    <p class="tip">${it.tip || (walker.active ? 'Tip: press E to open the main link.' : 'Tip: drive into the open garage and stop to park.')}</p>`;
  el.hidden = !!parked; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
}
function hideInfo() { $('#info').hidden = true; }
function openLink(it = active && active.it) {
  const l = it && it.links.find(([, u]) => safe(u)); if (!l) return;
  if (/^mailto:/i.test(l[1])) location.href = l[1]; else window.open(l[1], '_blank', 'noopener');
  Object.keys(keys).forEach(k => keys[k] = false);
}
let toastT;
function toast(html, color) { const t = $('#toast'); t.innerHTML = html; t.style.setProperty('--c', color || '#111'); t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3200); }
let saveTick = 0;
function updateHud(dt) {
  $('#spd').textContent = walker.active ? Math.round(Math.abs(walker.v) * 3.6) : Math.round(Math.abs(car.v) * 3.6);
  const fe = $('#fuel'); fe.style.setProperty('--f', fuel + '%'); fe.classList.toggle('low', fuel < 20); fe.classList.toggle('fill', refueling); $('#fuel-t').textContent = '⛽ ' + Math.round(fuel) + '%';
  const ce = $('#cash'); ce.textContent = (cash < 0 ? '-$' : '$') + Math.abs(Math.round(cash)); ce.classList.toggle('debt', cash < 0);
  $('#b-foot').textContent = walker.active ? '🚗' : '🚶'; $('#b-foot').title = walker.active ? 'Get in the car (F)' : 'Get out and walk (F)';
  $('#b-taxi').classList.toggle('on', taxi.on);
  const f = focus(), b = world.blockAt(f.x, f.z), s = walker.room ? null : b && b.sector;
  if (s !== district) { district = s; $('#where').textContent = walker.room ? (walker.room === secret ? '💗' : '🛎️') : s ? s.name : 'Open road'; $('#where').style.setProperty('--c', s ? s.color : '#64748b'); if (s && running) toast(`Entering <b>${esc(s.name)}</b> · ${s.items.length} building${s.items.length === 1 ? '' : 's'}`, s.color); }
  if (buff) {
    const left = (buff.until - performance.now()) / 1000;
    if (left <= 0) { buff = null; walker.cup = null; $('#buff').hidden = true; cockpit.getObjectByName('cup').visible = false; toast('⏱️ Boost wore off', '#6b4226'); }
    else { $('#buff').hidden = false; $('#buff').textContent = `${buff.d.emoji} ${buff.d.name} ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`; }
  }
  if ((saveTick += dt) > 5) { saveTick = 0; persist(); }
}

/* ---------- directions ---------- */
let route = null, navArrows = null;                      // route = { path, to: {name, x, z}, live, wait }
function destinations() {
  const at = (name, p) => ({ name, x: p.x, z: p.z }), o = outskirts;
  return [
    ['Buildings', world.buildings.map(b => at(`${b.it.title} · ${b.it.sector.area}`, b.doorPoint))],
    ['Shops and offices', places.doors.map(d => at(d.title, d))],
    ['Services', world.services.map(s => at(s.label, s.road))],
    ['Stations', train.stations.map(s => at(stName(s), s.spaces[1] || s.spaces[0]))],
    ['Countryside', [at('Village · Arshee', { x: o.arshee.x - 8, z: o.village.zc }), at('Farmland', { x: o.vx - 20, z: o.lane }), at('Pine forest', { x: o.nx, z: o.forest.z1 - 8 }), at('Everest base camp', { x: o.nx, z: o.camp.z + 12 }),
      at('Summit viewpoint', world.spaces.find(s => s.view)), at('Lakeside', world.spaces.find(s => s.lake))]]
  ];
}
/* what a spot costs to cross: blocked, cheap on a road, dear across a lot or a field */
function spotCost(x, z) {
  if (!carOK(x, z)) return 0;
  for (const o of world.obstacles.near(x, z)) {
    if (o.off || o.door) continue;
    if ((o.t === 'b' ? Math.hypot(x - clamp(x, o.x0, o.x1), z - clamp(z, o.z0, o.z1)) : Math.hypot(x - o.x, z - o.z) - o.r) < 1) return 0;
  }
  const b = world.bounds;
  if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) {
    const line = v => Math.abs(v + P / 2 - Math.round((v + P / 2) / P) * P), d = Math.min(line(x), line(z));
    return d <= 2 ? 1 : d <= 7 ? 1.6 : 12;
  }
  return nature.plan.onRoad(x, z) || outskirts.roads.some(q => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1) || Math.abs(z - outskirts.lane) < 3 ? 1 : 3;
}
const findRoute = (from, to) => findPath(spotCost, { x0: mapOff[0], z0: mapOff[1], x1: mapOff[0] + mapImg.lw / mapScale, z1: mapOff[1] + mapImg.lh / mapScale }, [from.x, from.z], [to.x, to.z]);
function startRoute(to, from) {
  const path = findRoute(from || focus(), to);
  if (!path) { toast('No road to there from here', '#b45309'); return false; }
  route = { path, to, live: !from, wait: 0 };
  return true;
}
function endRoute() { route = null; $('#nav').hidden = true; if (navArrows) navArrows.count = 0; }
function updateRoute(dt) {
  if (!route || walker.room || walker.train) { if (navArrows) navArrows.count = 0; return; }
  const p = focus(), here = [p.x, p.z];
  if (route.live) {
    const step = advance(route.path, here); route.wait -= dt;
    if (Math.hypot(p.x - route.to.x, p.z - route.to.z) < 14) { toast(`📍 You have arrived: ${esc(route.to.name)}`, '#1d4ed8'); endRoute(); return; }
    if (step.off < 14) route.path = step.path;
    else if (route.wait <= 0) { route.wait = 2; route.path = findRoute(p, route.to) || route.path; }
  }
  const t = nextTurn(route.path), m = d => d < 1000 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1)} km`;
  // facing away from the first leg: say so before any left or right
  const [a, b] = route.path, f = walker.active ? walker.h : car.h, back = b && -Math.sin(f) * (b[0] - a[0]) - Math.cos(f) * (b[1] - a[1]) < -.5 * Math.hypot(b[0] - a[0], b[1] - a[1]);
  const text = !route.live ? `🗺️ Route to ${route.to.name}: ${m(length(route.path))}` : (back ? '↩️ Turn around' : t.side ? `${t.side === 'left' ? '⬅️' : '➡️'} In ${m(t.dist)} turn ${t.side}` : '⬆️ Straight on') + ` · ${m(length(route.path))} to ${route.to.name}`;
  if ($('#nav-t').textContent !== text) $('#nav-t').textContent = text;
  $('#nav').hidden = false;
  if (!navArrows) {   // chevrons painted along the road ahead
    const g = new THREE.BufferGeometry().setFromPoints([[0, -1.1], [1.1, .7], [0, .1], [0, -1.1], [0, .1], [-1.1, .7]].map(([x, z]) => new THREE.Vector3(x, 0, z)));
    navArrows = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#38bdf8', side: THREE.DoubleSide, toneMapped: false }), 60);
    navArrows.frustumCulled = false; scene.add(navArrows);
  }
  const mat = new THREE.Matrix4(); let n = 0, next = 6, run = 0;
  for (let i = 1; i < route.path.length && n < 60; i++) {
    const [ax, az] = route.path[i - 1], [bx, bz] = route.path[i], len = Math.hypot(bx - ax, bz - az);
    for (; next <= run + len && n < 60; next += 5) {
      const k = (next - run) / len, x = ax + (bx - ax) * k, z = az + (bz - az) * k;
      navArrows.setMatrixAt(n++, mat.makeRotationY(Math.atan2(-(bx - ax), -(bz - az))).setPosition(x, groundAt(x, z) + .15, z));
    }
    run += len;
  }
  navArrows.count = n; navArrows.instanceMatrix.needsUpdate = true;
}
function fillDirections() {
  const list = destinations(), flat = list.flatMap(g => g[1]);
  const opts = list.map(([label, items]) => `<optgroup label="${label}">` + items.map(d => `<option value="${flat.indexOf(d)}">${esc(d.name)}</option>`).join('') + '</optgroup>').join('');
  for (const [el, first] of [[$('#dir-from'), '<option value="">📍 Where I am</option>'], [$('#dir-to'), '<option value="">Choose a place…</option>']]) { const keep = el.value; el.innerHTML = first + opts; el.value = keep; }
  $('#dir').onsubmit = e => {
    e.preventDefault();
    const to = flat[$('#dir-to').value], from = $('#dir-from').value === '' ? null : flat[$('#dir-from').value];
    if (to && to !== from && startRoute(to, from) && !from) toggleMap(false);   // a preview between two places stays on the map
  };
}
$('#nav-x').onclick = endRoute;

/* ---------- minimap ---------- */
let mapImg, mapScale, mapOff, followK = 1.6;
const SV_ICON = { fuel: '⛽', cafe: '☕', garage: '🅿️', workspace: '💻' };
function drawStaticMap() {
  const b = world.bounds, M = 20, ex = nature.extent(), o = outskirts.extent, X0 = Math.min(b.x0, ex.x0, o.x0) - M, Z0 = Math.min(b.z0, ex.z0, o.z0) - M;
  const W = Math.max(b.x1, ex.x1, o.x1) + M - X0, H = Math.max(b.z1, ex.z1, o.z1) + M - Z0, S = 1000 / Math.max(W, H);
  followK = 1.6 * (560 / Math.max(b.x1 - b.x0 + M * 2, b.z1 - b.z0 + M * 2)) / S;
  mapScale = S; mapOff = [X0, Z0];
  const R = 2;                                          // drawn at 2x: sharp when zoomed, without a huge bitmap
  const c = T.canvas(Math.ceil(W * S) * R, Math.ceil(H * S) * R), g = c.getContext('2d');
  c.lw = c.width / R; c.lh = c.height / R; g.scale(R, R);
  g.fillStyle = '#86c64f'; g.fillRect(0, 0, c.lw, c.lh);
  nature.drawMap(g, X0, Z0, S); farms.drawMap(g, X0, Z0, S); outskirts.drawMap(g, X0, Z0, S);
  // railway
  g.strokeStyle = '#6b6560'; g.lineWidth = 3; g.setLineDash([5, 3]); g.beginPath();
  for (let s = 0; s <= train.length; s += 4) { const p = train.at(s); g[s ? 'lineTo' : 'moveTo']((p.x - X0) * S, (p.z - Z0) * S); }
  g.stroke(); g.setLineDash([]);
  g.fillStyle = '#3d4046'; g.fillRect((b.x0 - X0) * S, (b.z0 - Z0) * S, (b.x1 - b.x0) * S, (b.z1 - b.z0) * S);
  for (let j = 0; j < world.GH; j++) for (let i = 0; i < world.GW; i++) {
    const sec = world.cells[j * world.GW + i], x = (i * P - 22 - X0) * S, y = (j * P - 22 - Z0) * S;
    g.fillStyle = '#d8d8d3'; g.fillRect(x, y, 44 * S, 44 * S);
    g.fillStyle = sec ? sec.color : '#79c043'; g.globalAlpha = sec ? .35 : 1; g.fillRect(x + 3 * S, y + 3 * S, 38 * S, 38 * S); g.globalAlpha = 1;
  }
  g.fillStyle = '#4fb3e8'; g.fillRect((world.lake.x0 - X0) * S, (world.lake.z0 - Z0) * S, (world.lake.x1 - world.lake.x0) * S, (world.lake.z1 - world.lake.z0) * S);
  g.fillStyle = '#3d4046'; for (let j = 1; j < world.GH; j++) g.fillRect((world.lake.x0 - X0) * S, (j * 58 - 36 - Z0) * S, (world.lake.x1 - world.lake.x0) * S, 14 * S);
  for (const bd of world.buildings) { g.fillStyle = bd.it.sector.color; const c = bd.lot; g.beginPath(); g.arc((c.ox - X0) * S, (c.oz - c.b * 6 - Z0) * S, 5 * S + 1.5, 0, 7); g.fill(); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const icon = (x, y, e) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.font = '12px sans-serif'; g.fillText(e, x, y + 1); };
  for (const sv of world.services) icon((sv.icon.x - X0) * S, (sv.icon.z - Z0) * S, SV_ICON[sv.type]);
  icon((nature.viewpoint.x - X0) * S, (nature.viewpoint.z - Z0) * S, '🔭');
  icon(((farms.area.x0 + farms.area.x1) / 2 - X0) * S, (farms.area.z0 + 8 - Z0) * S, '🚜');
  icon((nature.plan.pull.x0 + 6 - X0) * S, (nature.plan.pull.z1 + 4 - Z0) * S, '🦆');
  icon((outskirts.camp.x - X0) * S, (outskirts.camp.z - Z0) * S, '🏔️'); icon((outskirts.stalls[1].x - X0) * S, (outskirts.stalls[1].z - Z0) * S, '🧺'); icon((outskirts.arshee.x - X0) * S, (outskirts.arshee.z - Z0) * S, '🏡');
  for (const r of places.rooms) icon((r.icon.x - X0) * S, (r.icon.z - Z0) * S, r.icon.emoji || (r.counter ? '🍔' : '🤖'));
  for (const st of train.stations) { g.fillStyle = '#d8d8d3'; g.fillRect((st.plat.x0 - X0) * S, (st.plat.z0 - Z0) * S, (st.plat.x1 - st.plat.x0) * S, (st.plat.z1 - st.plat.z0) * S); icon((st.x - X0) * S, (st.z - Z0) * S, '🚉'); }
  mapImg = c;
}
function drawMap(cv, follow) {
  const res = follow ? cv.width / 220 : 1;                // the minimap has more pixels than its 220-unit design
  const g = cv.getContext('2d'), W = cv.width / res, H = cv.height / res, f = focus();
  g.setTransform(res, 0, 0, res, 0, 0); g.imageSmoothingQuality = 'high';
  g.fillStyle = '#86c64f'; g.fillRect(0, 0, W, H);
  const k = follow ? followK : Math.min(W / mapImg.lw, H / mapImg.lh) * .94;
  const P2 = (x, z) => [(x - mapOff[0]) * mapScale, (z - mapOff[1]) * mapScale];
  const [cx, cz] = P2(f.x, f.z);
  g.save();
  if (follow) { g.translate(W / 2, H / 2); g.scale(k, k); g.translate(-cx, -cz); }
  else { g.translate((W - mapImg.lw * k) / 2, (H - mapImg.lh * k) / 2); g.scale(k, k); }
  g.drawImage(mapImg, 0, 0, mapImg.lw, mapImg.lh);
  if (!follow) {
    g.textAlign = 'center'; g.font = `800 ${9 / k}px ${T.FONT}`;
    for (const d of world.districts) { const [x, y] = P2((d.x0 + d.x1) / 2, (d.z0 + d.z1) / 2); g.fillStyle = '#fff'; g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 3 / k; g.strokeText(d.sector.area, x, y); g.fillText(d.sector.area, x, y); }
  }
  if (!follow) {
    g.font = `700 ${7 / k}px ${T.FONT}`;
    for (const r of world.roads) { const [x, y] = P2(r.x, r.z); g.save(); g.translate(x, y); if (r.vertical) g.rotate(-Math.PI / 2); g.fillStyle = '#fde68a'; g.strokeStyle = '#000'; g.lineWidth = 3 / k; g.strokeText(r.name, 0, 0); g.fillText(r.name, 0, 0); g.restore(); }
  }
  if (route) {
    const line = (color, w) => { g.strokeStyle = color; g.lineWidth = w / k; g.beginPath(); route.path.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](...P2(x, z))); g.stroke(); };
    g.lineJoin = g.lineCap = 'round'; line('#fff', follow ? 7 : 6); line('#2563eb', follow ? 4 : 3.5);
    const [x, y] = P2(route.to.x, route.to.z); g.fillStyle = '#dc2626'; g.strokeStyle = '#fff'; g.lineWidth = 2 / k; g.beginPath(); g.arc(x, y, 6 / k, 0, 7); g.fill(); g.stroke();
  }
  if (active) { const [x, y] = P2(active.front.x, active.front.z); g.strokeStyle = '#fff'; g.lineWidth = 2 / k; g.beginPath(); g.arc(x, y, 9 / k, 0, 7); g.stroke(); }
  const dot = (x, z, c, r) => { const [a, b] = P2(x, z); g.fillStyle = c; g.strokeStyle = '#fff'; g.lineWidth = 2 / k; g.beginPath(); g.arc(a, b, r / k, 0, 7); g.fill(); g.stroke(); };
  const tm = taxi.marker(); if (tm) dot(tm.x, tm.z, tm.c, 7);
  if (traffic.police.m.visible) dot(traffic.police.x, traffic.police.z, Math.sin(performance.now() / 120) > 0 ? '#ef4444' : '#3b82f6', 6);
  const tp = train.at(0); void tp;
  if (walker.active) dot(car.x, car.z, '#e8483b', 4.5);
  const [ax, az] = P2(f.x, f.z);
  g.translate(ax, az); g.rotate(-(walker.active ? walker.h : car.h)); const a = (follow ? 7 : 9) / k;
  g.fillStyle = walker.active ? '#2563eb' : '#e8483b'; g.strokeStyle = '#fff'; g.lineWidth = 2 / k;
  g.beginPath(); g.moveTo(0, -a * 1.4); g.lineTo(a, a); g.lineTo(0, a * .45); g.lineTo(-a, a); g.closePath(); g.fill(); g.stroke();
  g.restore();
}
function toggleMap(on = !mapOpen) {
  if (on && (walker.room || walker.train)) return;
  mapOpen = on; $('#bigmap').hidden = !on;
  if (on) {
    $('#bm-list').innerHTML = world.districts.filter(d => !d.sector.service).map(d => `<button data-d="${world.districts.indexOf(d)}" style="--c:${esc(d.sector.color)}"><i></i>${esc(d.sector.name)}<small>${d.sector.items.length}</small></button>`).join('')
      + '<p class="mut sv">Services</p>' + world.services.map((s, i) => `<button data-s="${i}" style="--c:#0ea5e9"><i></i>${SV_ICON[s.type]} ${esc(s.label)}</button>`).join('')
      + train.stations.map((s, i) => `<button data-t="${i}" style="--c:#1d5fd1"><i></i>🚉 ${esc(stName(s))}</button>`).join('')
      + '<p class="mut sv">Countryside</p><button data-n="view" style="--c:#15803d"><i></i>🔭 Summit viewpoint</button><button data-n="lake" style="--c:#0284c7"><i></i>🦆 Lakeside</button>'
      + '<button data-o="village" style="--c:#c2185b"><i></i>🏡 Village · Arshee</button><button data-o="farm" style="--c:#a16207"><i></i>🚜 Farmland</button><button data-o="forest" style="--c:#14532d"><i></i>🌲 Pine forest</button><button data-o="camp" style="--c:#1d4ed8"><i></i>🏔️ Everest base camp</button>';
    fillDirections();
    const cv = $('#bm-cv'), r = cv.getBoundingClientRect(); cv.width = r.width * devicePixelRatio; cv.height = r.height * devicePixelRatio;
  }
}
/* fast travel from the map: only when you are in the car (or walking, which brings the car along) */
function travelReset() { viewing = null; if (walker.active) { standUp(); walker.active = false; avatar.visible = false; setMode(mode); updateRadio(); } }
$('#bm-list').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if (chase) { toast('🚨 No fast travel during a police chase!', '#1d4ed8'); return; }
  travelReset();
  if (b.dataset.s) goToService(world.services[+b.dataset.s]);
  else if (b.dataset.t) { const st = train.stations[+b.dataset.t], sp = st.spaces[1] || st.spaces[0]; teleport(sp.x, sp.z, sp.h); }
  else if (b.dataset.o) {
    const o = outskirts, [x, z, h] = { village: [o.arshee.x - 8, o.village.zc, -Math.PI / 2], farm: [o.vx - 20, o.lane, -Math.PI / 2], forest: [o.nx, o.forest.z1 - 8, 0], camp: [o.nx, o.camp.z + 12, 0] }[b.dataset.o];
    teleport(x, z, h);
  }
  else if (b.dataset.n) { const sp = world.spaces.find(x => b.dataset.n === 'view' ? x.view : x.lake); teleport(sp.x, sp.z, sp.h); car.y = groundAt(sp.x, sp.z); }
  else { const d = world.districts[+b.dataset.d], first = world.buildings.find(x => x.it.sector === d.sector); if (first) goTo(first); else teleport(d.x0 + P / 2, d.z0 + P - LANE, Math.PI / 2); }
  toggleMap(false);
};
$('#bm-cv').onclick = e => {
  if (chase) { toast('🚨 No fast travel during a police chase!', '#1d4ed8'); return; }
  const cv = e.currentTarget, r = cv.getBoundingClientRect(), k = Math.min(cv.width / mapImg.lw, cv.height / mapImg.lh) * .94;
  const mx = ((e.clientX - r.left) * devicePixelRatio - (cv.width - mapImg.lw * k) / 2) / k, my = ((e.clientY - r.top) * devicePixelRatio - (cv.height - mapImg.lh * k) / 2) / k;
  const wx = mx / mapScale + mapOff[0], wz = my / mapScale + mapOff[1];
  const j = Math.round((wz + P / 2) / P), z = j * P - P / 2 + LANE;
  travelReset();
  teleport(clamp(wx, world.bounds.x0 + 4, world.bounds.x1 - 4), clamp(z, world.bounds.z0 + 4, world.bounds.z1 - 4), -Math.PI / 2);
  toggleMap(false);
};
$('#bm-x').onclick = () => toggleMap(false);

/* ---------- positioning ---------- */
function goTo(b) { teleport(b.doorPoint.x + (b.heading > 0 ? 8 : -8), b.doorPoint.z, b.heading); }
function goToService(sv) { teleport(sv.road.x + (sv.heading > 0 ? 8 : -8), sv.road.z, sv.heading); }
function teleport(x, z, h) { Object.assign(car, { x, z, h, v: 0, steer: 0 }); car.y = groundAt(x, z); lookYaw = lookPitch = 0; camInit = false; parked = null; }
function tow() {
  if (walker.active) { toast('Get in your car first (F)', '#334155'); return; }
  if (chase) { toast('🚨 No tow trucks during a police chase!', '#1d4ed8'); return; }
  const sv = world.services.filter(s => s.type === 'fuel').sort((a, b) => Math.hypot(a.road.x - car.x, a.road.z - car.z) - Math.hypot(b.road.x - car.x, b.road.z - car.z))[0];
  if (fuel <= 0 && sv) { cash -= PRICE.tow; persist(); goToService(sv); toast(`🚚 Towed to the nearest fuel station (-$${PRICE.tow})`, '#0ea5e9'); } else goTo(world.buildings[0]);
}

/* ---------- sound, horn, radio ---------- */
let honked = false, hornTouch = false, bellT = 0;
function updateSound(dt) {
  const inCar = !walker.active, f = walker.train ? camera.position : focus(), b = world.bounds;
  const out = Math.max(0, Math.max(b.x0 - f.x, f.x - b.x1, b.z0 - f.z, f.z - b.z1));
  const fy = walker.active ? walker.y : car.y;
  audio.engine(inCar && running && !viewing && !menuOpen(), car.v, (keys.ArrowUp || keys.KeyW) && inCar ? 1 : 0);
  audio.ambient(dt, { city: walker.room ? 0 : clamp(1 - out / 120, 0, 1), night: nightT, height: clamp(fy / nature.viewpoint.y, 0, 1), water: nature.nearWater(f.x, f.z), room: walker.room, inCar: inCar && !viewing, wild: clamp(out / 150, 0, 1) });
  // horn (G, or the 📯 button)
  const honk = inCar && !viewing && (keys.KeyG || hornTouch);
  audio.horn(honk);
  if (honk && !honked) {
    people.honk(car.x, car.z, car.h);
    animals.honk(car.x, car.z).slice(0, 2).forEach((d, i) => setTimeout(() => sfxAt(v => audio.fx.bark(v), d, 25, .3), 300 + i * 450));
  }
  honked = honk;
  // the level crossing bell
  if (nature.bellOn && (bellT -= dt) < 0) { bellT = .5; sfxAt(v => audio.fx.bell(v), Math.hypot(nature.railX - f.x, nature.zRoad - f.z), 120, 1); }
  audio.radio.audible(inCar && !walker.room && !viewing && running);
}
function updateRadio() {
  const i = audio.radio.station, el = $('#radio');
  $('#b-radio').classList.toggle('on', i >= 0);
  if (i < 0 || walker.active) { el.hidden = true; return; }
  const st = audio.radio.stations[i];
  el.hidden = false; $('#radio-st').textContent = `📻 ${st.freq} ${st.name}`;
  $('#radio-now').textContent = st.news ? 'Live from downtown' : ['Chill beats to drive to', 'Neon nights on the highway', 'Live from the café', 'The city orchestra', ''][i];
}
function nextStation() {
  if (walker.active) { toast('📻 The radio is in the car', '#334155'); return; }
  audio.init(); const i = audio.radio.next(); updateRadio(); persist();
  toast(i < 0 ? '📻 Radio off' : `📻 ${audio.radio.stations[i].freq} · ${audio.radio.stations[i].name}`, '#7c3aed');
}
function toggleMute() { audio.init(); audio.mute(!audio.muted); $('#b-snd').textContent = audio.muted ? '🔇' : '🔊'; persist(); }
/* City News reads out headlines made from the portfolio */
function headlines() {
  const name = D.site.name || 'our host', items = sectors.flatMap(sc => sc.items.slice(0, 3).map(it => ({ it, sc })));
  const H = [`This is City News on ninety nine point nine. You're driving through ${name}'s portfolio city.`];
  for (const { it, sc } of items.slice(0, 18)) {
    const st = it.stats && it.stats[0];
    H.push(`In ${sc.name} news: ${it.title}${it.sub ? ', ' + it.sub : ''}.${st ? ` The latest figure: ${st[0]} ${st[1]}.` : ''}`);
  }
  H.push('Traffic report: the mountain road is clear. Watch out for the level crossing barriers when the train comes through.');
  H.push('Weather: sunny over downtown, with a light breeze at the summit viewpoint. The ducks at the lake say hello.');
  H.push('Reminder: the café on the Service Center block is open. Walk in, grab a cup and take a seat on the patio.');
  return H;
}

/* ---------- the summit viewpoint ---------- */
const canViewCar = () => !walker.active && Math.abs(car.v) < 1 && nature.plan.onSummit(car.x, car.z, 1);
const nearScope = () => walker.active && nature.scopes.some(sc => Math.hypot(sc.x - walker.x, sc.z - walker.z) < 2.2);
function startView() {
  viewing = { yaw: 0, t: 0 }; car.v = 0; $('#view').hidden = false; $('#info').hidden = true;
  world.districts.forEach(d => d.label.visible = true);
  toast('🔭 What a view! The whole portfolio city', '#14532d');
}
function stopView() { viewing = null; $('#view').hidden = true; setMode(mode); if (active) $('#info').hidden = false; }

/* ---------- input ---------- */
const closeMenus = () => { toggleMap(false); $('#help').hidden = true; $('#cafe').hidden = true; if (secret) secret.close(); if (!$('#cars').hidden) $('#cars-go').click(); };
function toggleFoot() { if (walker.active) getIn(); else getOut(); }
addEventListener('keydown', e => {
  if (!running) return;
  if (e.target.matches && e.target.matches('input, textarea, select')) return;
  if (e.code === 'Escape') { if (viewing) { stopView(); return; } closeMenus(); return; }
  if (menuOpen()) { if (e.code === 'KeyM' && mapOpen) toggleMap(false); return; }
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  if (e.code === 'KeyC') setMode((mode + 1) % 3);
  else if (e.code === 'KeyE' || e.code === 'Enter') interact();
  else if (e.code === 'KeyF') toggleFoot();
  else if (e.code === 'KeyJ') { e.preventDefault(); openTasks(); }
  else if (e.code === 'KeyT') taxi.toggle(car);
  else if (e.code === 'KeyM') toggleMap();
  else if (e.code === 'KeyV') openCars(false);
  else if (e.code === 'KeyN') setNight(nightTarget < .5);
  else if (e.code === 'KeyH') $('#help').hidden = !$('#help').hidden;
  else if (e.code === 'KeyR') tow();
  else if (e.code === 'KeyQ') nextStation();
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => Object.keys(keys).forEach(k => keys[k] = false));
const gl = $('#gl');
gl.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { dragging = true; gl.setPointerCapture(e.pointerId); } });
gl.addEventListener('pointermove', e => {
  if (!dragging) return;
  if (walker.active && !walker.sitting) { walker.h -= e.movementX * .005; lookPitch = clamp(lookPitch - e.movementY * .004, -.6, .6); }
  else if (mode === 0) { lookYaw = clamp(lookYaw - e.movementX * .005, -2.4, 2.4); lookPitch = clamp(lookPitch - e.movementY * .004, -.5, .6); }
});
gl.addEventListener('pointerup', () => { dragging = false; });
$('#b-view').onclick = () => setMode((mode + 1) % 3);
$('#b-map').onclick = () => toggleMap();
$('#b-tasks').onclick = openTasks;
$('#b-car').onclick = () => openCars(false);
$('#b-night').onclick = () => setNight(nightTarget < .5);
$('#b-foot').onclick = toggleFoot;
$('#b-taxi').onclick = () => taxi.toggle(car);
$('#b-help').onclick = () => { $('#help').hidden = !$('#help').hidden; };
$('#help').onclick = () => { $('#help').hidden = true; };
document.querySelectorAll('#touch [data-k]').forEach(b => {
  const k = b.dataset.k, on = v => e => { e.preventDefault(); keys[k] = v; b.classList.toggle('on', v); };
  b.addEventListener('pointerdown', on(true)); b.addEventListener('pointerup', on(false)); b.addEventListener('pointercancel', on(false)); b.addEventListener('pointerleave', on(false));
});
$('#t-e').onclick = interact;
$('#t-f').onclick = toggleFoot;
{ const h = $('#t-h'), on = v => e => { e.preventDefault(); hornTouch = v; h.classList.toggle('on', v); }; h.addEventListener('pointerdown', on(true)); h.addEventListener('pointerup', on(false)); h.addEventListener('pointercancel', on(false)); h.addEventListener('pointerleave', on(false)); }
$('#b-radio').onclick = nextStation;
$('#b-snd').onclick = toggleMute; $('#b-snd').textContent = audio.muted ? '🔇' : '🔊';
$('#view-x').onclick = stopView;

/* ---------- loop ---------- */
let last = performance.now();
const mini = $('#mini');
let frameNo = 0, slowFor = 0, frameAvg = 16;
function loop(now) {
  const raw = now - last;
  // under about 35 fps for three seconds: render fewer pixels (once; it never flips back)
  if (raw < 500) { frameAvg += (raw - frameAvg) * .05; slowFor = frameAvg > 28 ? slowFor + raw : 0; }
  if (slowFor > 3000 && renderer.getPixelRatio() > 1) { renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight); slowFor = 0; }
  renderer.shadowMap.needsUpdate = !(++frameNo & 1) || frameNo < 3;
  const dt = Math.min(.12, (now - last) / 1000); last = now;
  crashCool -= dt;
  if (running && !menuOpen() && !viewing) {
    const n = Math.ceil(dt / .02);
    for (let i = 0; i < n; i++) { step(dt / n); if (walker.active) stepFoot(dt / n); }
  } else car.v *= .8;
  {   // tilt the car with the road
    const fx = -Math.sin(car.h), fz = -Math.cos(car.h), hilly = nature.surfaceY(car.x, car.z) != null;
    const want = hilly ? Math.atan2(groundAt(car.x + fx * 1.4, car.z + fz * 1.4) - groundAt(car.x - fx * 1.4, car.z - fz * 1.4), 2.8) : 0;
    carPitch += (clamp(want, -.35, .35) - carPitch) * Math.min(1, dt * 8);
  }
  player.position.set(car.x, car.y, car.z); player.rotation.set(carPitch, car.h, 0, 'YXZ');
  player.children.forEach(m => { if (m.name === 'wheel') m.rotation.x -= car.v * dt / player.userData.wr; });
  const ev = train.update(dt);
  if (ev) sfxAt(v => audio.fx.trainHorn(v), Math.hypot(ev.station.x - focus().x, ev.station.z - focus().z), 260, 1);
  if (ev && ev.alight) {
    const st = ev.alight; Object.assign(walker, { train: false, x: st.x + (Math.random() - .5) * 10, z: st.z, y: .9, h: st.side > 0 ? 0 : Math.PI });
    toast(`🚉 Arrived at ${esc(stName(st))}`, '#1d5fd1'); camInit = false;
  }
  const others = [car]; if (walker.active && !walker.room && !walker.train) others.push(walker);
  traffic.update(dt, focus(), others);
  people.update(dt, { x: car.x, z: car.z, h: car.h, v: car.v, len: player.userData.len }, walker.active && !walker.room ? { active: true, x: walker.x, z: walker.z } : null);
  placeAvatar();
  if (!walker.room) updateBuildings(dt);
  if (running) { updateServices(dt); updateChase(dt); taxi.update(dt, car, walker.active); }
  nature.update(dt, train, walker.active ? [car, walker] : [car]); farms.update(dt);
  if (!walker.room) {
    const evs = animals.update(dt, car, walker.active && !walker.train ? walker : null);
    for (const e of evs) sfxAt(e.type === 'bark' ? v => audio.fx.bark(v) : v => audio.fx.meow(v), e.d, 25, .3);
  }
  if (running) updateSound(dt);
  if (secret) secret.update(dt, walker);
  ws.update(dt); places.update(dt); work.update(dt); server.update(dt, walker);
  lobby.update(dt); outskirts.update(dt, focus()); parkedCars.update(focus(), dt);
  const inWS = walker.active && !walker.room && !!(ws.where(walker.x, walker.z, walker.y) || places.where(walker.x, walker.z));
  if (inWS !== wsInside) {   // first person indoors, the previous camera again outside
    wsInside = inWS;
    if (inWS) { wsPrevMode = mode; if (mode !== 0) setMode(0); const pr = places.where(walker.x, walker.z); toast(pr ? `🏢 Welcome to the ${esc(pr.title)}` : '☕ Welcome to your workspace café. The stairs lead up to the coworking floor and the terrace', '#6b4226'); }
    else if (wsPrevMode && mode === 0) setMode(wsPrevMode);
  }
  world.turbines.forEach((t, i) => t.rotation.z += dt * (.6 + i % 3 * .1));
  updateNight(dt);
  updateCamera(dt);
  if (running) { updateHud(dt); updateRoute(dt); if (!walker.room && frameNo % 4 === 0) { drawMap(mini, true); if (mapOpen) drawMap($('#bm-cv'), false); } }
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

// handy for debugging from the console
window.city = {
  get work() { return work; },
  get world() { return world; }, get ws() { return ws; }, get farms() { return farms; }, get parked() { return parked; }, get fuel() { return fuel; }, set fuel(v) { fuel = v; }, get cash() { return cash; }, set cash(v) { cash = v; },
  get places() { return places; }, get outskirts() { return outskirts; }, get parkedCars() { return parkedCars; }, get lobby() { return lobby; }, get server() { return server; }, get debt() { return debt; }, get chase() { return chase; }, get people() { return people; }, get traffic() { return traffic; }, get train() { return train; }, get taxi() { return taxi; }, get secret() { return secret; }, get nature() { return nature; }, get animals() { return animals; }, get audio() { return audio; }, get viewing() { return viewing; },
  car, walker, startView, stopView, nextStation, goTo, goToService, teleport, setMode, setNight, openCars, openCafe, getOut, getIn, interact, offence,
  setType: t => { carType = t; buildPlayer(); persist(); }
};
boot().catch(e => { console.error(e); status('Something went wrong while building the city: ' + e.message); });
