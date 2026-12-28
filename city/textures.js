/* Procedural canvas textures: facades, signs, garage doors and the big info screens. */
import * as THREE from 'three';

export const FONT = '"Plus Jakarta Sans", system-ui, -apple-system, "Segoe UI", sans-serif';
let ANISO = 4;
export const setAniso = a => { ANISO = a; };

export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export function tex(c, repeat) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };

/* ---------- facades (one tile = one window module of one floor) ---------- */
export function facade(kind) {
  const c = canvas(128, 128), g = c.getContext('2d');
  if (kind === 'office') {           // white building, wide blue glass band per floor
    g.fillStyle = '#f4f4f1'; g.fillRect(0, 0, 128, 128);
    const gr = g.createLinearGradient(0, 26, 0, 104); gr.addColorStop(0, '#a9c7e6'); gr.addColorStop(1, '#5f86b3');
    g.fillStyle = gr; g.fillRect(0, 26, 128, 76);
    g.fillStyle = '#e9ecef'; g.fillRect(62, 26, 4, 76); g.fillRect(0, 26, 3, 76);
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(10, 100); g.lineTo(44, 28); g.lineTo(58, 28); g.lineTo(24, 100); g.fill();
    g.fillStyle = '#d7dadd'; g.fillRect(0, 104, 128, 3);
  } else if (kind === 'glass') {     // black frame, dark blue glass grid
    g.fillStyle = '#25282e'; g.fillRect(0, 0, 128, 128);
    const gr = g.createLinearGradient(0, 0, 128, 128); gr.addColorStop(0, '#5b6f86'); gr.addColorStop(1, '#2f3c4c');
    g.fillStyle = gr; g.fillRect(5, 8, 56, 112); g.fillRect(67, 8, 56, 112);
    g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(5, 8, 56, 30); g.fillRect(67, 8, 56, 30);
  } else if (kind === 'tower') {     // white with tall windows (hotel / hospital look)
    g.fillStyle = '#f6f6f3'; g.fillRect(0, 0, 128, 128);
    const gr = g.createLinearGradient(0, 12, 0, 112); gr.addColorStop(0, '#b8d3ee'); gr.addColorStop(1, '#6a93c2');
    g.fillStyle = gr; g.fillRect(14, 14, 44, 96); g.fillRect(70, 14, 44, 96);
    g.fillStyle = '#ffffff'; g.fillRect(35, 14, 2, 96); g.fillRect(91, 14, 2, 96);
    g.fillStyle = '#dcdedf'; g.fillRect(0, 118, 128, 4);
  }
  const t = tex(c, true); return t;
}

/* one floor of an apartment front, three bays wide: [colour map, night glow]. The wall is white so instances can tint it. */
export function flats(style) {
  const c = canvas(256, 128), g = c.getContext('2d'), e = canvas(256, 128), eg = e.getContext('2d');
  g.fillStyle = '#f7f5f0'; g.fillRect(0, 0, 256, 128);
  eg.fillStyle = '#000'; eg.fillRect(0, 0, 256, 128);
  g.fillStyle = 'rgba(0,0,0,.05)'; for (let y = 8; y < 120; y += 14) g.fillRect(0, y, 256, 2);   // render courses
  g.fillStyle = '#d8d4cc'; g.fillRect(0, 116, 256, 12); g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, 114, 256, 2);   // floor slab and its shadow
  const pane = (x, y, w, h, lit) => {
    g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x - 3, y - 2, w + 9, h + 9);
    g.fillStyle = '#ffffff'; g.fillRect(x - 4, y - 4, w + 8, h + 8);
    const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, '#6f93b8'); gr.addColorStop(1, '#22364e');
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.moveTo(x, y + h * .7); g.lineTo(x + w * .6, y); g.lineTo(x + w * .85, y); g.lineTo(x, y + h); g.fill();
    g.fillStyle = '#eef0f2'; g.fillRect(x + w / 2 - 1.5, y, 3, h); g.fillRect(x, y + h * .28, w, 2);
    g.fillStyle = '#b9b4aa'; g.fillRect(x - 7, y + h + 4, w + 14, 5);   // sill
    if (lit) { eg.fillStyle = lit; eg.fillRect(x, y, w, h); }
  };
  for (let i = 0; i < 3; i++) {
    const x = i * 85.3, lit = (i + style) % 3 === 0 ? '#ffd38a' : (i + style) % 3 === 1 && style ? '#cfe2ff' : null;
    if (style === 0) pane(x + 20, 30, 46, 62, lit);
    else if (style === 1) pane(x + 9, 26, 68, 72, lit);
    else { pane(x + 13, 22, 24, 78, lit); pane(x + 49, 22, 24, 78, i === 1 ? '#ffd38a' : null); }
    if (style === 0 && i !== 1) { g.fillStyle = '#c9ced3'; g.fillRect(x + 30, 100, 24, 12); g.fillStyle = '#7d848c'; for (let k = 0; k < 4; k++) g.fillRect(x + 33 + k * 5, 102, 2, 8); }   // air conditioner
  }
  return [tex(c), tex(e)];
}

export function garageTex() {
  const c = canvas(128, 128), g = c.getContext('2d');
  g.fillStyle = '#eceef0'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) { g.fillStyle = '#c3c8ce'; g.fillRect(0, y + 13, 128, 3); g.fillStyle = '#fafbfc'; g.fillRect(0, y, 128, 2); }
  g.fillStyle = '#9aa1a9'; g.fillRect(56, 108, 16, 4);
  return tex(c);
}

export function awningTex(color) {
  const c = canvas(128, 32), g = c.getContext('2d');
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : color; g.fillRect(i * 16, 0, 16, 32); }
  return tex(c);
}

export function helipadTex() {
  const c = canvas(256, 256), g = c.getContext('2d');
  g.fillStyle = '#2f6fd6'; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = 12; g.beginPath(); g.arc(128, 128, 96, 0, 7); g.stroke();
  g.fillStyle = '#fff'; g.font = `800 130px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('H', 128, 136);
  return tex(c);
}

export function solarTex() {
  const c = canvas(128, 128), g = c.getContext('2d');
  g.fillStyle = '#1d2f5a'; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#6f86b8'; g.lineWidth = 2;
  for (let i = 0; i <= 128; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); }
  return tex(c);
}

/* ---------- signs ---------- */
function fit(g, text, weight, max, size) {
  let s = size; g.font = `${weight} ${s}px ${FONT}`;
  while (g.measureText(text).width > max && s > 10) { s -= 2; g.font = `${weight} ${s}px ${FONT}`; }
  return s;
}
/* A storefront sign like "FOOD MARKET": colored plate, white bold letters. */
const signs = new Map();
export function signTex(text, color, light) {
  const key = `${text}|${color}|${light}`; if (signs.has(key)) return signs.get(key);
  const c = canvas(384, 84), g = c.getContext('2d'); g.scale(.75, .75);
  const label = String(text || '').toUpperCase().slice(0, 28);
  g.fillStyle = light ? '#ffffff' : color; rr(g, 0, 0, 512, 112, 14); g.fill();
  g.fillStyle = light ? color : '#ffffff';
  fit(g, label, 800, 470, 66);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, 256, 60);
  const made = tex(c); signs.set(key, made); return made;
}

export function pylonTex(name, color) {
  const c = canvas(128, 512), g = c.getContext('2d');
  g.fillStyle = color; g.fillRect(0, 0, 128, 512);
  g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, 0, 128, 18); g.fillRect(0, 494, 128, 18);
  g.save(); g.translate(64, 256); g.rotate(-Math.PI / 2);
  g.fillStyle = '#fff'; const label = name.toUpperCase(); fit(g, label, 800, 460, 64);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, 0, 4); g.restore();
  return tex(c);
}

export function labelSprite(name, color) {
  const c = canvas(512, 128), g = c.getContext('2d');
  const label = name.toUpperCase();
  g.font = `800 56px ${FONT}`; const w = Math.min(500, g.measureText(label).width + 60);
  g.fillStyle = color; rr(g, 256 - w / 2, 18, w, 92, 46); g.fill();
  g.fillStyle = '#fff'; fit(g, label, 800, w - 50, 56); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, 256, 66);
  const m = new THREE.SpriteMaterial({ map: tex(c), depthTest: false, transparent: true });
  const s = new THREE.Sprite(m); s.scale.set(40, 10, 1); s.renderOrder = 10; return s;
}

/* ---------- the big screens ---------- */
export const SW = 1024, SH = 576;

function wrap(g, text, maxW, maxLines) {
  const out = [];
  for (const para of String(text || '').split('\n')) {
    if (!para.trim()) { if (out.length) out.push(''); continue; }
    let line = '';
    for (const w of para.split(/\s+/)) {
      const t = line ? line + ' ' + w : w;
      if (g.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t;
    }
    out.push(line);
  }
  while (out.length && out[out.length - 1] === '') out.pop();
  if (out.length > maxLines) { out.length = maxLines; out[maxLines - 1] = out[maxLines - 1].replace(/\s*\S*$/, '') + ' …'; }
  return out;
}

function base(g, color) {
  const gr = g.createLinearGradient(0, 0, SW, SH); gr.addColorStop(0, '#0d1424'); gr.addColorStop(1, '#131b2e');
  g.fillStyle = gr; g.fillRect(0, 0, SW, SH);
  g.fillStyle = color; g.fillRect(0, 0, SW, 10);
  // faint pixel grid, makes it read as an LED screen
  g.fillStyle = 'rgba(255,255,255,.025)'; for (let x = 0; x < SW; x += 8) g.fillRect(x, 0, 1, SH);
}

export function drawIdle(c, sector) {
  const g = c.getContext('2d'); base(g, sector.color);
  g.fillStyle = sector.color; g.globalAlpha = .9; rr(g, 64, 180, 896, 120, 18); g.fill(); g.globalAlpha = 1;
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  fit(g, sector.name.toUpperCase(), 800, 840, 72); g.fillText(sector.name.toUpperCase(), 512, 242);
  g.fillStyle = '#9fb0c9'; g.font = `600 38px ${FONT}`; g.fillText('Drive up to the garage door to view', 512, 380);
  g.fillStyle = '#5d6d86'; g.font = `600 28px ${FONT}`; g.fillText(sector.items.length + (sector.items.length === 1 ? ' building' : ' buildings') + ' in this district', 512, 440);
}

export function drawItem(c, it) {
  const g = c.getContext('2d'), col = it.sector.color; base(g, col);
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  // sector pill
  g.font = `700 24px ${FONT}`; const pill = it.sector.name.toUpperCase(); const pw = g.measureText(pill).width + 36;
  g.fillStyle = col; rr(g, 48, 40, pw, 44, 22); g.fill(); g.fillStyle = '#fff'; g.fillText(pill, 66, 70);
  // title + subtitle
  g.fillStyle = '#ffffff'; g.font = `800 60px ${FONT}`;
  const tl = wrap(g, it.title, 920, 2); tl.forEach((l, i) => g.fillText(l, 48, 156 + i * 64));
  let y = 156 + (tl.length - 1) * 64 + 46;
  if (it.sub) { g.fillStyle = '#9fb0c9'; g.font = `600 30px ${FONT}`; g.fillText(wrap(g, it.sub, 920, 1)[0], 48, y); y += 22; }
  // stats
  const st = it.stats.slice(0, 4);
  if (st.length) {
    y += 18; const bw = (928 - (st.length - 1) * 16) / st.length;
    st.forEach(([v, l], i) => {
      const x = 48 + i * (bw + 16);
      g.fillStyle = 'rgba(255,255,255,.07)'; rr(g, x, y, bw, 104, 14); g.fill();
      g.fillStyle = '#fff'; fit(g, String(v), 800, bw - 32, 44); g.fillText(String(v), x + 16, y + 54);
      g.fillStyle = '#8fa1bb'; g.font = `600 22px ${FONT}`; g.fillText(wrap(g, String(l), bw - 32, 1)[0], x + 16, y + 88);
    });
    y += 128;
  }
  // body
  const room = SH - y - (it.tags.length ? 96 : 52) - (it.links.length ? 30 : 0);
  if (it.body && room > 40) {
    g.fillStyle = '#d6deea'; g.font = `500 27px ${FONT}`;
    wrap(g, it.body, 928, Math.max(1, room / 36 | 0)).forEach((l, i) => g.fillText(l, 48, y + 20 + i * 36));
  }
  // tags
  if (it.tags.length) {
    let x = 48; const ty = SH - (it.links.length ? 118 : 84); g.font = `700 22px ${FONT}`;
    for (const t of it.tags.slice(0, 8)) {
      const w = g.measureText(t).width + 30; if (x + w > 976) break;
      g.strokeStyle = col; g.lineWidth = 2; rr(g, x, ty, w, 40, 20); g.stroke(); g.fillStyle = '#fff'; g.fillText(t, x + 15, ty + 28); x += w + 10;
    }
  }
  if (it.links.length) {
    g.fillStyle = col; g.font = `800 26px ${FONT}`; g.fillText('Press E  →  ' + it.links[0][0] + ' ↗', 48, SH - 40);
  }
}

/* ---------- night ---------- */
/* Emissive map for facades: 4x4 window modules with a random mix of lit and dark windows.
   Used with texture.repeat = 1/4 so the pattern doesn't repeat every module. */
export function litWindows(kind, seed = 1) {
  const c = canvas(512, 512), g = c.getContext('2d');
  let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512);
  const warm = ['#ffd58a', '#ffe7b0', '#fff2d0', '#ffc76b', '#cfe6ff'];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const x = i * 128, y = j * 128, lit = r() < .55, c2 = warm[r() * warm.length | 0];
    const rects = kind === 'office' ? [[3, 26, 59, 76], [66, 26, 59, 76]] : kind === 'glass' ? [[5, 8, 56, 112], [67, 8, 56, 112]] : [[14, 14, 44, 96], [70, 14, 44, 96]];
    for (const [a, b, w, h] of rects) {
      if (!(lit || r() < .2)) continue;
      g.fillStyle = c2; g.globalAlpha = .55 + r() * .45; g.fillRect(x + a, y + b, w, h);
    }
    g.globalAlpha = 1;
  }
  const t = tex(c, true); t.repeat.set(.25, .25); return t;
}
export function glowTex() {
  const c = canvas(128, 128), g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,220,150,1)'); gr.addColorStop(.4, 'rgba(255,200,120,.45)'); gr.addColorStop(1, 'rgba(255,190,110,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return tex(c);
}
export function parkingSign() {
  const c = canvas(256, 256), g = c.getContext('2d');
  g.fillStyle = '#1d5fd1'; rr(g, 6, 6, 244, 244, 30); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 10; rr(g, 20, 20, 216, 216, 22); g.stroke();
  g.fillStyle = '#fff'; g.font = `800 180px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', 128, 140);
  return tex(c);
}
export function menuBoard(drinks) {
  const c = canvas(512, 384), g = c.getContext('2d');
  g.fillStyle = '#2b1b12'; g.fillRect(0, 0, 512, 384); g.strokeStyle = '#c89b6d'; g.lineWidth = 8; g.strokeRect(8, 8, 496, 368);
  g.fillStyle = '#f5e6d3'; g.font = `800 44px ${FONT}`; g.textAlign = 'center'; g.fillText('☕ MENU', 256, 66);
  g.textAlign = 'left'; g.font = `600 30px ${FONT}`;
  drinks.forEach((d, i) => { g.fillStyle = '#f5e6d3'; g.fillText(d.emoji + ' ' + d.name, 40, 130 + i * 58); g.fillStyle = '#c89b6d'; g.textAlign = 'right'; g.fillText(d.price ? '$' + d.price : d.short, 472, 130 + i * 58); g.textAlign = 'left'; });
  return tex(c);
}
export function starsTex() {
  const c = canvas(32, 32), g = c.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); return tex(c);
}

/* ---------- people, trains, secret room ---------- */
export const heartPath = (g, x, y, s) => {   // heart centred on x,y with width ~2s
  g.beginPath(); g.moveTo(x, y + s * .9);
  g.bezierCurveTo(x - s * 1.3, y + s * .1, x - s * .9, y - s * 1.0, x, y - s * .35);
  g.bezierCurveTo(x + s * .9, y - s * 1.0, x + s * 1.3, y + s * .1, x, y + s * .9); g.closePath();
};
let _heartSprite = null;
export function heartSprite() {   // a lone heart on a transparent background
  if (_heartSprite) return _heartSprite;
  const c = canvas(128, 128), g = c.getContext('2d');
  g.fillStyle = '#ff3d7f'; heartPath(g, 64, 66, 50); g.fill();
  g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.ellipse(44, 44, 12, 8, -.6, 0, 7); g.fill();
  return (_heartSprite = tex(c));
}
export function heartTex() {
  const c = canvas(128, 128), g = c.getContext('2d');
  g.fillStyle = '#2a1420'; rr(g, 4, 4, 120, 120, 22); g.fill();
  g.fillStyle = '#ff5c8a'; heartPath(g, 64, 66, 34); g.fill();
  return tex(c);
}
/* speech bubble for pedestrians shouting at the driver */
export function bubble(c, text, color = '#111827') {
  const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
  g.font = `800 34px ${FONT}`; const w = Math.min(c.width - 8, g.measureText(text).width + 44);
  g.fillStyle = '#ffffff'; rr(g, (c.width - w) / 2, 4, w, 66, 22); g.fill();
  g.beginPath(); g.moveTo(c.width / 2 - 12, 68); g.lineTo(c.width / 2, 92); g.lineTo(c.width / 2 + 12, 68); g.fill();
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; fit(g, text, 800, w - 30, 34); g.fillText(text, c.width / 2, 38);
}
/* a speech bubble that wraps up to three lines (co-workers chatting) */
export function chatBubble(c, text, color = '#111827') {
  const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
  g.font = `700 30px ${FONT}`;
  const words = String(text).split(' '), lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > c.width - 60 && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur);
  const L = lines.slice(0, 3), lh = 36, h = L.length * lh + 26, w = Math.min(c.width - 8, Math.max(...L.map(l => g.measureText(l).width)) + 44), y0 = c.height - 26 - h;
  g.fillStyle = '#ffffff'; rr(g, (c.width - w) / 2, y0, w, h, 22); g.fill();
  g.fillStyle = color; g.fillRect((c.width - w) / 2 + 14, y0 + 8, 6, h - 16);
  g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(c.width / 2 - 12, y0 + h - 1); g.lineTo(c.width / 2, c.height - 4); g.lineTo(c.width / 2 + 12, y0 + h - 1); g.fill();
  g.fillStyle = '#111827'; g.textAlign = 'center'; g.textBaseline = 'middle';
  L.forEach((l, i) => g.fillText(l, c.width / 2 + 6, y0 + 13 + lh / 2 + i * lh));
}
export function trainTex(color) {
  const c = canvas(512, 128), g = c.getContext('2d');
  g.fillStyle = '#f3f4f6'; g.fillRect(0, 0, 512, 128);
  g.fillStyle = color; g.fillRect(0, 92, 512, 14); g.fillRect(0, 110, 512, 4);
  g.fillStyle = '#1b2430'; for (let x = 18; x < 500; x += 62) { rr(g, x, 24, 46, 50, 6); g.fill(); }
  g.fillStyle = '#3a4656'; g.fillRect(240, 20, 32, 72);
  return tex(c);
}
export function trainLit() {
  const c = canvas(512, 128), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#ffe2a8';
  for (let x = 18; x < 500; x += 62) { rr(g, x, 24, 46, 50, 6); g.fill(); }
  return tex(c);
}
/* Secret room: a hand-written-looking letter */
export function letterTex(title, name, body, from) {
  const c = canvas(1024, 1280), g = c.getContext('2d');
  g.fillStyle = '#fff8f1'; g.fillRect(0, 0, 1024, 1280);
  g.strokeStyle = '#f3c6d3'; g.lineWidth = 3; for (let y = 300; y < 1200; y += 56) { g.beginPath(); g.moveTo(80, y); g.lineTo(944, y); g.stroke(); }
  g.fillStyle = '#ff5c8a'; heartPath(g, 512, 92, 40); g.fill();
  g.fillStyle = '#9d174d'; g.textAlign = 'center'; g.font = `800 64px ${FONT}`; fit(g, title || 'For you', 800, 880, 64); g.fillText(title || 'For you', 512, 200);
  g.font = `italic 600 40px Georgia, serif`; g.fillStyle = '#be185d'; g.fillText('Dear ' + (name || 'love') + ',', 512, 262);
  g.textAlign = 'left'; g.fillStyle = '#3b0a22'; g.font = `500 34px Georgia, serif`;
  const lines = wrap(g, body || '', 840, 16); lines.forEach((l, i) => g.fillText(l, 92, 340 + i * 56));
  g.textAlign = 'right'; g.font = `italic 600 40px Georgia, serif`; g.fillStyle = '#be185d'; g.fillText('Forever yours, ' + (from || ''), 940, 1236);
  return tex(c);
}
export function photoTex(img, caption) {
  const c = canvas(512, 600), g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 600);
  if (img) {
    const s = Math.max(456 / img.width, 456 / img.height), w = img.width * s, h = img.height * s;
    g.save(); g.beginPath(); g.rect(28, 28, 456, 456); g.clip(); g.drawImage(img, 28 + (456 - w) / 2, 28 + (456 - h) / 2, w, h); g.restore();
  } else { g.fillStyle = '#fde2ea'; g.fillRect(28, 28, 456, 456); g.fillStyle = '#ff5c8a'; heartPath(g, 256, 256, 90); g.fill(); }
  g.fillStyle = '#9d174d'; g.textAlign = 'center'; g.font = `italic 600 34px Georgia, serif`; fit(g, caption || '', 800, 460, 34); g.fillText(caption || '', 256, 548);
  return tex(c);
}
export function memoryTex(items) {
  const c = canvas(1024, 1024), g = c.getContext('2d');
  g.fillStyle = '#fff0f5'; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = '#9d174d'; g.textAlign = 'center'; g.font = `800 56px ${FONT}`; g.fillText('Our story', 512, 88);
  g.strokeStyle = '#ff8fb1'; g.lineWidth = 6; g.beginPath(); g.moveTo(150, 140); g.lineTo(150, 990); g.stroke();
  const list = items.slice(0, 7), step = Math.min(124, 840 / Math.max(1, list.length));
  list.forEach(([d, t], i) => {
    const y = 170 + i * step;
    g.fillStyle = '#ff5c8a'; heartPath(g, 150, y + 20, 18); g.fill();
    g.textAlign = 'left'; g.fillStyle = '#be185d'; g.font = `800 32px ${FONT}`; g.fillText(d, 200, y + 16);
    g.fillStyle = '#3b0a22'; g.font = `500 28px Georgia, serif`; wrap(g, t, 760, 2).forEach((l, k) => g.fillText(l, 200, y + 56 + k * 34));
  });
  return tex(c);
}
