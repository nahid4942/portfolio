/* The hidden room behind a small door on the side of HQ.
   Its content (letter, photos, memories, reasons) is stored encrypted with the password (AES-GCM, see data.js),
   so it can only be read by someone who knows it. Inside: candles, rose petals, floating hearts and soft music. */
import * as THREE from 'three';
import { box, cyl, col, std } from './world.js';
import * as T from './textures.js';
import { makeCat } from './animals.js';

const RW = 14, RD = 11, RH = 4.6, DEPTH = -80;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function heartGeometry(size = 1, depth = .3) {
  const s = new THREE.Shape();
  s.moveTo(5, 5); s.bezierCurveTo(5, 5, 4, 0, 0, 0); s.bezierCurveTo(-6, 0, -6, 7, -6, 7); s.bezierCurveTo(-6, 11, -3, 15.4, 5, 19);
  s.bezierCurveTo(12, 15.4, 16, 11, 16, 7); s.bezierCurveTo(16, 7, 16, 0, 10, 0); s.bezierCurveTo(7, 0, 5, 5, 5, 5);
  const g = new THREE.ExtrudeGeometry(s, { depth: depth * 20, bevelEnabled: true, bevelThickness: 1.2, bevelSize: 1, bevelSegments: 3, curveSegments: 14 });
  g.rotateZ(Math.PI); g.center(); g.scale(size / 22, size / 22, size / 22); return g;
}

export function createSecret(scene, world, blob, ui) {
  const hq = world.buildings[0], door = hq && hq.secretDoor;
  if (!blob || !door) return null;
  const O = new THREE.Vector3(hq.lot.ox, DEPTH, hq.lot.oz);   // room origin (centre of the floor), far below HQ
  const root = new THREE.Group(); root.position.copy(O); root.visible = false; scene.add(root);
  let data = null, inside = false, built = false, t = 0;
  const lights = [], anim = { candles: [], hearts: null, fairy: null, big: null, balloons: [], cat: null, catHearts: [] };
  const CAT = { x: -3.6, z: 2.7 }; let petT = 0, blinkT = 3;

  /* ---------- lock screen ---------- */
  const el = (h) => { const d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstChild; };
  const lock = el(`<div id="lock" class="modal" hidden><div class="card"><div class="lk-heart">💗</div><h2>This door is locked</h2>
    <p class="mut">Someone left a little room here, just for one person. Do you know the password?</p>
    <form id="lk-f"><input id="lk-pw" type="password" autocomplete="off" placeholder="Password" aria-label="Password"><button class="btn" id="lk-go">Unlock</button></form>
    <p class="mut" id="lk-hint"></p><p id="lk-err" role="alert"></p><button class="chip" id="lk-x">Not now</button></div></div>`);
  const love = el(`<div id="love" class="modal" hidden><div class="card"><div id="love-c"></div><button class="btn" id="love-x">Close</button></div></div>`);
  const lhud = el(`<div id="love-hud" hidden><b id="lh-t"></b><span id="lh-hint"></span><button class="chip" id="lh-mus" aria-label="Music on or off">🎵</button></div>`);
  document.body.append(lock, love, lhud);
  const $ = s => document.querySelector(s);
  if (blob.hint) $('#lk-hint').textContent = 'Hint: ' + blob.hint;
  $('#lk-x').onclick = () => { lock.hidden = true; };
  $('#love-x').onclick = () => { love.hidden = true; };
  $('#lk-f').onsubmit = async e => {
    e.preventDefault();
    const pw = $('#lk-pw').value; if (!pw) return;
    $('#lk-err').textContent = 'Checking…';
    const d = await window.secretOpen(blob, pw);
    if (!d) { $('#lk-err').textContent = "That's not it ♡ try again"; lock.querySelector('.card').classList.remove('shake'); void lock.offsetWidth; lock.querySelector('.card').classList.add('shake'); return; }
    data = d; $('#lk-pw').value = ''; $('#lk-err').textContent = ''; lock.hidden = true;
    if (!built) build();
    ui.enter();
  };
  function tryOpen() { if (data) { ui.enter(); return; } lock.hidden = false; setTimeout(() => $('#lk-pw').focus(), 50); }

  /* ---------- the room ---------- */
  function build() {
    built = true;
    const add = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; root.add(m); return m; };
    const wall = new THREE.MeshStandardMaterial({ color: '#f7d6df', roughness: .9, side: THREE.BackSide });
    add(new THREE.BoxGeometry(RW, RH, RD), wall, 0, RH / 2, 0);
    add(box(RW - .02, .04, RD - .02), col('#c2185b', { roughness: 1 }), 0, .02, 0);                           // carpet
    add(box(RW - .02, .02, RD - .02), std('loveCeil', { color: '#3b0f2a', emissive: '#2a0820', emissiveIntensity: .6 }), 0, RH - .02, 0);
    add(box(RW - .1, .16, .06), col('#ffffff'), 0, .08, -RD / 2 + .04); add(box(RW - .1, .16, .06), col('#ffffff'), 0, .08, RD / 2 - .04);
    // door back to the city
    add(box(1.3, 2.4, .1), col('#5b3a2e'), 0, 1.2, RD / 2 - .06);
    add(box(.5, .5, .02), std('heartKey'), 0, 1.6, RD / 2 - .12, Math.PI);
    // the letter
    const lt = T.letterTex(data.title, data.name, data.letter, data.from);
    add(box(3.1, 3.85, .08), col('#c9a227', { metalness: .5, roughness: .35 }), 0, 2.2, -RD / 2 + .05);
    add(new THREE.PlaneGeometry(2.9, 3.62), new THREE.MeshBasicMaterial({ map: lt, toneMapped: false }), 0, 2.2, -RD / 2 + .1);
    // photos on the left wall
    const photos = (data.photos || []).slice(0, 4), slots = Math.max(4, photos.length);
    for (let k = 0; k < 4; k++) {
      const z = -3.6 + k * 2.4, ph = photos[k];
      add(box(.06, 1.75, 1.5), col('#ffffff'), -RW / 2 + .04, 2.1, z);
      const m = new THREE.MeshBasicMaterial({ map: T.photoTex(null, ph ? ph.cap : ''), toneMapped: false });
      add(new THREE.PlaneGeometry(1.36, 1.6), m, -RW / 2 + .09, 2.1, z, Math.PI / 2);
      if (ph && ph.src) { const img = new Image(); img.onload = () => { m.map = T.photoTex(img, ph.cap); m.needsUpdate = true; }; img.src = ph.src; }
    }
    // memories on the right wall
    const mem = (data.memories || []).filter(x => x && (x[0] || x[1]));
    add(box(.06, 3.4, 3.4), col('#c9a227', { metalness: .5, roughness: .35 }), RW / 2 - .04, 2.2, -1.2);
    add(new THREE.PlaneGeometry(3.2, 3.2), new THREE.MeshBasicMaterial({ map: T.memoryTex(mem.length ? mem : [['Today', 'Our story continues…']]), toneMapped: false }), RW / 2 - .09, 2.2, -1.2, -Math.PI / 2);
    // a jar of reasons on a little table
    add(cyl(.5, .5, .06, 18), col('#ffffff'), RW / 2 - 1.4, .82, 3, 0); add(cyl(.06, .08, .8, 8), col('#c9a227'), RW / 2 - 1.4, .4, 3);
    add(cyl(.24, .22, .5, 16), new THREE.MeshStandardMaterial({ color: '#ffd1e0', transparent: true, opacity: .55, roughness: .1 }), RW / 2 - 1.4, 1.1, 3);
    for (let k = 0; k < 9; k++) add(box(.12, .02, .08), col(['#ff5c8a', '#ffd166', '#ffffff'][k % 3]), RW / 2 - 1.4 + Math.sin(k * 2.1) * .12, .92 + k * .035, 3 + Math.cos(k * 2.1) * .12, k);
    // the big heart
    add(cyl(.7, .9, 1, 20), col('#ffffff'), 0, .5, -1);
    anim.big = add(heartGeometry(1.5, .35), std('bigHeart', { color: '#ff2e63', emissive: '#ff2e63', emissiveIntensity: .7, roughness: .3, metalness: .1 }), 0, 2.05, -1);
    // candles around it, along the walls
    const flame = std('flame', { color: '#ffd27a', emissive: '#ffb347', emissiveIntensity: 2 }), wax = col('#fff7ea');
    const cpos = []; for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; cpos.push([Math.cos(a) * 1.7, -1 + Math.sin(a) * 1.7, .25 + (k % 3) * .1]); }
    for (const x of [-5, -2.5, 2.5, 5]) cpos.push([x, -RD / 2 + .5, .35], [x, RD / 2 - .5, .3]);
    for (const [x, z, h] of cpos) { add(cyl(.07, .07, h, 10), wax, x, h / 2 + .04, z); anim.candles.push(add(new THREE.ConeGeometry(.045, .14, 8), flame, x, h + .12, z)); }
    // rose petals
    const petals = new THREE.InstancedMesh(new THREE.CircleGeometry(.07, 6).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .8, side: THREE.DoubleSide }), 260);
    const mm = new THREE.Matrix4(), cc = new THREE.Color();
    for (let k = 0; k < 260; k++) {
      const a = Math.random() * Math.PI * 2, rr = Math.random() < .5 ? 1.1 + Math.random() * 1.6 : Math.random() * 6;
      let x = Math.cos(a) * rr, z = -1 + Math.sin(a) * rr; if (Math.random() < .3) { x = (Math.random() - .5) * 1.6; z = 1 + Math.random() * 3.8; }   // a path to the door
      mm.makeRotationY(Math.random() * 6).setPosition(Math.max(-6.8, Math.min(6.8, x)), .05 + Math.random() * .01, Math.max(-5.3, Math.min(5.3, z)));
      petals.setMatrixAt(k, mm); petals.setColorAt(k, cc.set(['#d1123f', '#ff4d6d', '#ff8fa3', '#b0103a'][k % 4]));
    }
    root.add(petals);
    // floating hearts
    const hg = heartGeometry(.22, .3), hm = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ff3d7f', emissiveIntensity: .4, roughness: .4 });
    anim.hearts = new THREE.InstancedMesh(hg, hm, 46); anim.hearts.userData.p = [];
    for (let k = 0; k < 46; k++) { anim.hearts.userData.p.push({ x: (Math.random() - .5) * 12, y: Math.random() * RH, z: (Math.random() - .5) * 9, s: .5 + Math.random() * .9, sp: .2 + Math.random() * .35, ph: Math.random() * 6 }); anim.hearts.setColorAt(k, cc.set(['#ff5c8a', '#ff8fb1', '#ffffff', '#e11d48'][k % 4])); }
    anim.hearts.frustumCulled = false; root.add(anim.hearts);
    // heart balloons by the ceiling
    for (let k = 0; k < 9; k++) {
      const x = -5.5 + (k % 5) * 2.6 + (k > 4 ? 1.3 : 0), z = k > 4 ? 2.6 : -3.4;
      const bl = add(heartGeometry(.6, .5), std('balloon' + (k % 3), { color: ['#ff2e63', '#ff8fb1', '#ffffff'][k % 3], roughness: .25, metalness: .15 }), x, RH - .7, z);
      add(cyl(.004, .004, 2.2, 3), col('#eeeeee'), x, RH - 2, z); anim.balloons.push(bl);
    }
    // fairy lights along the top of the walls
    const fl = []; for (let x = -RW / 2 + .3; x < RW / 2; x += .45) fl.push([x, -RD / 2 + .08], [x, RD / 2 - .08]); for (let z = -RD / 2 + .3; z < RD / 2; z += .45) fl.push([-RW / 2 + .08, z], [RW / 2 - .08, z]);
    anim.fairy = new THREE.InstancedMesh(new THREE.SphereGeometry(.045, 6, 4), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), fl.length);
    fl.forEach(([x, z], k) => { anim.fairy.setMatrixAt(k, mm.makeTranslation(x, RH - .35 - Math.abs(Math.sin(x * 1.7 + z * 1.3)) * .25, z)); anim.fairy.setColorAt(k, cc.set('#ffd9a0')); });
    root.add(anim.fairy);
    // the ginger cat, curled up on a cushion
    add(cyl(.62, .66, .16, 20), col('#f472b6', { roughness: 1 }), CAT.x, .1, CAT.z);
    add(new THREE.TorusGeometry(.6, .07, 6, 20).rotateX(Math.PI / 2), col('#ec4899', { roughness: 1 }), CAT.x, .18, CAT.z);
    const cat = makeCat('#e8873a', '#b8621f'); cat.position.set(CAT.x, .18, CAT.z); cat.rotation.y = .5; cat.scale.setScalar(1.25); root.add(cat); anim.cat = cat;
    cat.children.filter(m => m.isMesh && m.geometry.parameters && m.geometry.parameters.height === .1).forEach(l => l.visible = false);   // paws tucked in (loaf)
    cat.getObjectByName('body').position.y = .14; cat.getObjectByName('head').position.y = .32; cat.getObjectByName('tail').position.y = .12;
    for (let k = 0; k < 3; k++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.heartSprite(), transparent: true, depthWrite: false })); s.scale.setScalar(.3); s.visible = false; root.add(s); anim.catHearts.push({ s, life: 0 }); }
    // lights (only on while you're inside)
    for (const [x, y, z, c, i] of [[0, 3.2, -1, '#ff6b9a', 26], [0, 3, -4.2, '#ffd9b0', 16], [-5, 3, 0, '#ffb3c7', 12], [5, 3, 0, '#ffb3c7', 12], [0, 3, 3.6, '#ffd9b0', 10]]) {
      const l = new THREE.PointLight(c, 0, 14, 1.4); l.position.set(x, y, z); l.userData.i = i; root.add(l); lights.push(l);
    }
  }

  /* ---------- soft music box ---------- */
  let audio = null, music = null, musicOn = true;
  function startMusic() {
    if (!musicOn) return;
    if (data.song && /^https:\/\//.test(data.song)) { audio = audio || Object.assign(new Audio(data.song), { loop: true, volume: .5 }); audio.play().catch(() => {}); return; }
    try {
      const ac = new (window.AudioContext || window.webkitAudioContext)(), out = ac.createGain(); out.gain.value = .12;
      const dl = ac.createDelay(); dl.delayTime.value = .32; const fb = ac.createGain(); fb.gain.value = .3; dl.connect(fb); fb.connect(dl); dl.connect(out); out.connect(ac.destination);
      const chords = [[60, 64, 67, 72], [57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67]];
      let n = 0, next = ac.currentTime + .1;
      const tick = () => {
        while (next < ac.currentTime + .4) {
          const ch = chords[Math.floor(n / 8) % 4], note = ch[[0, 1, 2, 3, 2, 1, 2, 3][n % 8]] + 12, f = 440 * Math.pow(2, (note - 69) / 12);
          const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = f;
          g.gain.setValueAtTime(0, next); g.gain.linearRampToValueAtTime(.5, next + .01); g.gain.exponentialRampToValueAtTime(.001, next + 1.2);
          o.connect(g); g.connect(out); g.connect(dl); o.start(next); o.stop(next + 1.3); n++; next += .34;
        }
      };
      const id = setInterval(tick, 120); music = { ac, id };
    } catch (e) {}
  }
  function stopMusic() { if (audio) audio.pause(); if (music) { clearInterval(music.id); music.ac.close(); music = null; } }
  $('#lh-mus').onclick = () => { musicOn = !musicOn; $('#lh-mus').textContent = musicOn ? '🎵' : '🔇'; if (musicOn) startMusic(); else stopMusic(); };

  /* ---------- in & out ---------- */
  const W = (x, z) => ({ x: O.x + x, z: O.z + z });
  function setInside(on) {
    inside = on; root.visible = on; lhud.hidden = !on;
    lights.forEach(l => l.intensity = on ? l.userData.i : 0);
    if (on) { $('#lh-t').textContent = '💗 ' + (data.title || 'For ' + (data.name || 'you')); startMusic(); } else { stopMusic(); love.hidden = true; petT = 0; if (ui.purr) ui.purr(false); }
  }
  function showCard(html) { $('#love-c').innerHTML = html; love.hidden = false; $('#love-x').focus(); }
  const spots = () => [
    { x: 0, z: RD / 2 - 1, r: 1.3, hint: 'Press E to go back to the city', act: () => ui.exit() },
    { x: 0, z: -RD / 2 + 1.2, r: 2.2, hint: 'Press E to read the letter', act: () => showCard(`<h2>${esc(data.title || 'For you')}</h2><p class="lv-dear">Dear ${esc(data.name || 'love')},</p><p class="lv-body">${esc(data.letter).replace(/\n/g, '<br>')}</p><p class="lv-from">Forever yours, ${esc(data.from || '')}</p>`) },
    ...[0, 1, 2, 3].map(k => ({ x: -RW / 2 + 1.1, z: -3.6 + k * 2.4, r: 1.1, hint: 'Press E to look closer', act: () => { const ph = (data.photos || [])[k]; showCard(ph && ph.src ? `<img class="lv-img" src="${esc(ph.src)}" alt=""><p class="lv-cap">${esc(ph.cap)}</p>` : '<p class="lv-cap">A frame waiting for our next photo 💗</p>'); } })),
    { x: RW / 2 - 1.2, z: -1.2, r: 1.8, hint: 'Press E to read our story', act: () => showCard(`<h2>Our story</h2><ul class="lv-tl">${(data.memories || []).map(([d, x]) => `<li><b>${esc(d)}</b><span>${esc(x)}</span></li>`).join('')}</ul>`) },
    { x: CAT.x, z: CAT.z, r: 1.5, hint: `Press E to pet ${catName()} 🐱`, act: petCat },
    { x: RW / 2 - 1.4, z: 3, r: 1.4, hint: 'Press E to pick a note from the jar', act: () => { const rs = (data.reasons || []).filter(Boolean); showCard(`<div class="lv-note"><small>Reason #${rs.length ? 1 + Math.floor(Math.random() * rs.length) : 1} I love you</small><p>${esc(rs.length ? rs[Math.floor(Math.random() * rs.length)] : 'Because you are you.')}</p></div>`); } }
  ];
  const catName = () => (data && data.cat) || 'Ginger';
  const CAT_LINES = n => [`${catName()} purrs loudly and headbutts your hand.`, `${catName()} rolls over. That means ${esc(n)} is trusted.`, `${catName()} slow-blinks at you. In cat, that's "I love you".`, `${catName()} kneads the cushion and purrs. Best seat in the house.`, `${catName()} would like you to know: ${esc(n)} is the favourite human here.`];
  function petCat() {
    petT = 3.2; if (ui.purr) ui.purr(true); if (ui.meow && Math.random() < .5) ui.meow();
    const lines = CAT_LINES(data.name || 'you'), l = lines[Math.floor(Math.random() * lines.length)];
    if (ui.say) ui.say(`🐱 ${esc(l)}`);
  }
  const localOf = w => ({ x: w.x - O.x, z: w.z - O.z });
  function spotAt(w) { const p = localOf(w); return spots().find(s => Math.hypot(p.x - s.x, p.z - s.z) < s.r); }

  function update(dt, walker) {
    if (!inside) return;
    t += dt;
    if (anim.big) { anim.big.rotation.y += dt * .6; anim.big.position.y = 2.05 + Math.sin(t * 1.4) * .08; const s = 1 + Math.max(0, Math.sin(t * 5)) * .05 * Math.max(0, Math.sin(t * 1.1)); anim.big.scale.setScalar(s); }
    anim.candles.forEach((c, k) => { const f = .85 + Math.sin(t * 13 + k * 1.7) * .1 + Math.sin(t * 29 + k) * .06; c.scale.set(f, f * (1 + Math.sin(t * 7 + k) * .15), f); });
    if (lights[0]) lights[0].intensity = lights[0].userData.i * (.9 + Math.sin(t * 9) * .05 + Math.sin(t * 23) * .04);
    anim.balloons.forEach((b, k) => { b.position.y = RH - .7 + Math.sin(t * .8 + k) * .08; b.rotation.y = Math.sin(t * .5 + k) * .4; });
    if (anim.hearts) {
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
      anim.hearts.userData.p.forEach((h, k) => {
        h.y += h.sp * dt; if (h.y > RH - .3) { h.y = .2; h.x = (Math.random() - .5) * 12; h.z = (Math.random() - .5) * 9; }
        e.set(0, t * .8 + h.ph, Math.sin(t + h.ph) * .3); q.setFromEuler(e); v.set(h.x + Math.sin(t * .7 + h.ph) * .3, h.y, h.z); sc.setScalar(h.s * Math.min(1, (RH - .3 - h.y) * 2, h.y * 3));
        anim.hearts.setMatrixAt(k, m.compose(v, q, sc));
      });
      anim.hearts.instanceMatrix.needsUpdate = true;
    }
    if (anim.fairy && Math.floor(t * 6) !== Math.floor((t - dt) * 6)) {
      const cc = new THREE.Color();
      for (let k = 0; k < anim.fairy.count; k++) anim.fairy.setColorAt(k, cc.set(Math.random() < .15 ? '#6b4b3a' : ['#ffd9a0', '#ffb3c7', '#fff3d6'][k % 3]));
      anim.fairy.instanceColor.needsUpdate = true;
    }
    if (anim.cat) {   // breathing, tail, looking at you, blinking, purring when petted
      const c = anim.cat, p = localOf(walker), head = c.getObjectByName('head'), tail = c.getObjectByName('tail'), body = c.getObjectByName('body');
      body.scale.y = 1 + Math.sin(t * (petT > 0 ? 4 : 1.6)) * .04;
      tail.rotation.y = Math.sin(t * (petT > 0 ? 2.5 : .9)) * .6; tail.rotation.x = -.15;
      const want = Math.atan2(-(p.x - CAT.x), -(p.z - CAT.z)) - c.rotation.y, d = Math.hypot(p.x - CAT.x, p.z - CAT.z);
      const yaw = d < 5 ? Math.max(-.8, Math.min(.8, ((want + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI)) : Math.sin(t * .3) * .3;
      head.rotation.y += (yaw - head.rotation.y) * Math.min(1, dt * 3); head.rotation.z = petT > 0 ? Math.sin(t * 3) * .15 : 0;
      blinkT -= dt; const shut = petT > 0 || blinkT < .15; if (blinkT < 0) blinkT = 2 + Math.random() * 4;
      for (const n of ['eyeL', 'eyeR']) c.getObjectByName(n).scale.y = shut ? .15 : 1;
      if (petT > 0) {
        petT -= dt;
        if (Math.random() < dt * 3) { const h = anim.catHearts.find(q => q.life <= 0); if (h) { h.life = 1.3; h.s.position.set(CAT.x + (Math.random() - .5) * .4, .9, CAT.z + (Math.random() - .5) * .4); h.s.visible = true; } }
        if (petT <= 0 && ui.purr) ui.purr(false);
      }
      for (const h of anim.catHearts) { if (h.life <= 0) continue; h.life -= dt; h.s.position.y += dt * .6; h.s.material.opacity = Math.min(1, h.life); if (h.life <= 0) h.s.visible = false; }
    }
    const s = spotAt(walker); $('#lh-hint').textContent = s ? s.hint : 'Walk around: W A S D, drag to look';
  }
  // keep the walker inside the room, around the pedestal and the table
  function clampWalker(w) {
    const p = localOf(w);
    p.x = Math.max(-RW / 2 + .4, Math.min(RW / 2 - .4, p.x)); p.z = Math.max(-RD / 2 + .4, Math.min(RD / 2 - .4, p.z));
    for (const [cx, cz, r] of [[0, -1, 1.15], [RW / 2 - 1.4, 3, .75], [CAT.x, CAT.z, .85]]) { const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz) || 1e-3; if (d < r) { p.x = cx + dx / d * r; p.z = cz + dz / d * r; } }
    w.x = O.x + p.x; w.z = O.z + p.z;
  }
  return {
    door, tryOpen, update, clampWalker, setInside, interact: w => { const s = spotAt(w); if (s) { s.act(); return true; } return false; },
    get inside() { return inside; }, get unlocked() { return !!data; }, get name() { return data && data.name; },
    spawn: { ...W(0, RD / 2 - 1.3), y: O.y, h: 0 }, floorY: O.y, menuOpen: () => !lock.hidden || !love.hidden,
    close: () => { lock.hidden = true; love.hidden = true; }
  };
}
