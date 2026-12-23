/* My Workspace Café: a two-storey wood-and-glass café you can walk into.
   Ground floor: café with counter, barista and tables, a bakery kitchen behind a walk-up hatch, and my office.
   Stairs lead to a coworking floor and a covered roof terrace with string lights.
   Lot-local coordinates: x across the lot, +z towards the road. Floors: ground .25, upper U. */
import * as THREE from 'three';
import { Batch, M4, box, cyl, col, std, DRINKS, GRASS } from './world.js';
import { makePerson, animatePerson, sitLegs } from './people.js';
import * as T from './textures.js';

const F0 = .25, U = 3.9, X0 = -8, X1 = 8, Z0 = -12, Z1 = -2, XM = 1;
const ST = { x0: -7.8, x1: -6.4, zb: -4.5, zt: -10.6 };          // stairs: bottom at zb, top at zt

export function createWorkspace(scene, world, sv, opts = {}) {
  const lot = sv.lot, sg = lot.b > 0 ? 1 : -1;
  const W = (x, z) => ({ x: lot.ox + x * sg, z: lot.oz + z * sg });          // lot-local -> world
  const L = (x, z) => ({ x: (x - lot.ox) * sg, z: (z - lot.oz) * sg });       // world -> lot-local
  const heading = (dx, dz) => Math.atan2(-dx * sg, -dz * sg);                  // world heading facing a local direction
  const S = new Batch(), root = new THREE.Group(); scene.add(root);
  const add = (mat, geo, x, y, z, ry = 0, rx = 0, rz = 0) => S.add(mat, geo, lot.M.clone().multiply(M4(x, y, z, ry, rx, rz)));
  const mesh = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.matrixAutoUpdate = false; m.matrix.copy(lot.M.clone().multiply(M4(x, y, z, ry))); root.add(m); return m; };

  /* materials */
  const wood = col('#c98a4b'), woodDk = col('#8a5a2b'), floorW = col('#dcae74'), cream = col('#f6ead9'), pink = col('#e7a291'), pinkDk = col('#d48b79');
  const teal = col('#5f9e92'), roofM = col('#5c6470', { flatShading: true }), copper = col('#c7844a', { metalness: .5, roughness: .4 }), chrome = col('#d3d7dc', { metalness: .6, roughness: .3 });
  const leaf = col('#3f9a45', { flatShading: true }), leaf2 = col('#5cb85c', { flatShading: true }), pot = col('#c2603a'), dark = col('#2b2f36'), white = col('#fbfaf7');
  const glass = new THREE.MeshStandardMaterial({ color: '#cfe9f2', roughness: .05, metalness: .1, transparent: true, opacity: .28, depthWrite: false });
  const bulb = std('ws-bulb', { color: '#fff3c4', emissive: '#ffcf6b', emissiveIntensity: 1.2 }), lamp = std('ws-lamp', { color: '#ffe8b8', emissive: '#ffd089', emissiveIntensity: .9 });
  const screen = std('ws-scr', { color: '#0b1220', emissive: '#5ab0ff', emissiveIntensity: .7 });
  const nightMats = [bulb, lamp];

  /* ---------- shell ---------- */
  add(floorW, box(16.2, .1, 10.2), 0, F0 - .05, -7);
  // upper slab around the stair hole
  for (const [x0, x1, z0, z1] of [[ST.x1, X1, Z0, Z1], [X0, ST.x1, Z0, ST.zt], [X0, ST.x1, ST.zb, Z1]]) add(floorW, box(x1 - x0, .3, z1 - z0), (x0 + x1) / 2, U - .15, (z0 + z1) / 2);
  add(wood, box(16.4, .3, .2), 0, U - .15, Z1 + .05); add(wood, box(.2, .3, 10.2), X1 + .05, U - .15, -7); add(wood, box(.2, .3, 10.2), X0 - .05, U - .15, -7);
  // posts
  for (const x of [X0, -5, -2, XM, 4.5, X1]) for (const z of [Z1, Z0]) add(wood, box(.24, 7.3, .24), x, 3.65, z);
  for (const z of [-5.3, -8.6]) for (const x of [X0, X1]) add(wood, box(.24, 7.3, .24), x, 3.65, z);
  // glass: ground front (door gap), left side, upper front and side
  const pane = (x0, x1, z0, z1, y0, y1) => add(glass, box(Math.max(.05, x1 - x0), y1 - y0, Math.max(.05, z1 - z0)), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  pane(X0, -4.6, Z1, Z1, F0, 3.6); pane(-3, XM, Z1, Z1, F0, 3.6);
  pane(X0, X0, Z0, Z1, F0, 3.6); pane(X0, X0, Z0, Z1, U, 7.0); pane(-5, XM, Z1, Z1, U, 7.0);
  for (const x of [-6.5, -3.5, -.5]) add(wood, box(.08, 3.35, .1), x, 1.92, Z1);                 // mullions
  add(wood, box(9, .1, .12), -3.5, 1.2, Z1); add(wood, box(.1, .1, 10), X0, 1.2, -7);
  // door frame + green awning
  add(woodDk, box(.14, 3.1, .3), -4.6, 1.8, Z1); add(woodDk, box(.14, 3.1, .3), -3, 1.8, Z1); add(woodDk, box(1.74, .2, .3), -3.8, 3.3, Z1);
  add(teal, box(2.6, .08, 1.5), -3.8, 3.15, Z1 + .7, 0, .28);
  // upper front-left: wooden panel with the café sign
  add(wood, box(3, 3.1, .18), -6.5, 5.45, Z1); for (let y = 4.1; y < 7; y += .3) add(woodDk, box(3, .03, .2), -6.5, y, Z1);
  const signT = T.signTex(opts.name || 'My Workspace Café', '#3a2416', false), signM = std('ws-sign', { map: signT, emissive: '#ffffff', emissiveMap: signT, emissiveIntensity: .25 }); nightMats.push(signM);
  mesh(new THREE.PlaneGeometry(2.8, .62), signM, -6.5, 5.6, Z1 + .1);
  // back wall (both floors) and the divider between the wings
  add(wood, box(16, 7.1, .2), 0, 3.6, Z0);
  add(cream, box(15.8, 6.9, .05), 0, 3.6, Z0 + .13);
  add(cream, box(.2, 3.4, 2.4), XM, 1.95, -10.8); add(cream, box(.2, 3.4, 6.2), XM, 1.95, -5.1); add(cream, box(.2, .5, 1.4), XM, 3.35, -8.9);  // door gap z -9.6..-8.2
  pane(XM, XM, Z0, -6.6, U, 7.0); pane(XM, XM, -4.4, Z1, U, 7.0);
  // right wing ground: pink stucco with a walk-up hatch, copper pipes and wall lamps
  add(pink, box(2.4, 3.4, .22), 2.2, 1.95, Z1); add(pink, box(2, 3.4, .22), 7, 1.95, Z1);
  add(pink, box(2.6, .85, .22), 4.7, F0 + .42, Z1); add(pink, box(2.6, 1.3, .22), 4.7, 2.95, Z1);
  add(pinkDk, box(2.9, .08, .6), 4.7, 1.12, Z1 + .25)   // counter shelf
  add(pink, box(.22, 3.4, 10), X1, 1.95, -7); add(pink, box(7, 3.4, .22), 4.5, 1.95, -6);   // side wall, kitchen/office wall
  for (const z of [-3, -6, -9.5]) { add(dark, box(.25, .12, .25), X1 + .15, 2.9, z); add(lamp, box(.18, .1, .18), X1 + .15, 2.82, z); }
  add(copper, cyl(.07, .07, 3.1, 8), X1 + .2, 1.8, -4.2); add(copper, cyl(.07, .07, 2.4, 8), X1 + .2, 3.3, -5.4, 0, Math.PI / 2);
  add(copper, cyl(.07, .07, 1.6, 8), 1.6, 1.0, Z1 + .2); add(copper, cyl(.07, .07, 1.4, 8), 2.3, 1.75, Z1 + .2, 0, 0, Math.PI / 2);
  // roof: slanted, teal fascia, skylights
  add(wood, box(16.2, .45, .24), 0, 7.2, Z1); for (const x of [X0, X1]) add(wood, box(.24, .45, 10), x, 7.0, -7);
  add(roofM, box(17, .25, 11), 0, 7.3, -7, 0, -.05); add(teal, box(17.1, .32, .14), 0, 7.56, -1.48); add(teal, box(17.1, .32, .14), 0, 7.02, -12.52);
  for (const s of [-1, 1]) add(teal, box(.14, .32, 11.1), s * 8.55, 7.29, -7, 0, -.05);
  for (const [x, z] of [[-5, -4.5], [-1, -4.5], [-5, -9], [-1, -9]]) add(col('#a9c6d6', { roughness: .2 }), box(1.8, .14, 1.3), x, 7.5 - (z + 7) * -.05, z, 0, -.05);
  // planters out front
  const plant = (x, z, y = F0, big = 1) => {
    add(pot, box(.6 * big, .5 * big, .6 * big), x, y + .25 * big, z);
    for (const [dx, dy, dz, r] of [[0, .75, 0, .35], [.18, .6, .12, .28], [-.16, .62, -.1, .26]]) { const g = new THREE.IcosahedronGeometry(r * big, 0); add(dy > .7 ? leaf : leaf2, g, x + dx * big, y + dy * big, z + dz * big); }
  };
  for (const [x, z] of [[-7.4, -1.2], [-.8, -1.2], [7.4, -1.2]]) plant(x, z, GRASS, 1.2);
  add(pot, box(3.2, .5, .6), -6, GRASS + .25, -1.25); for (let k = 0; k < 6; k++) add(k % 2 ? leaf : leaf2, new THREE.IcosahedronGeometry(.3, 0), -7.3 + k * .52, GRASS + .62, -1.25);

  // the report shelf the offices deliver to, against the divider wall
  add(woodDk, box(.5, 2.2, 2), XM - .3, F0 + 1.1, -5.9);
  for (let r = 0; r < 4; r++) for (let k = 0; k < 7; k++) add(col(['#f4c430', '#2f6fd6', '#e8483b', '#3fa34d'][(r + k) % 4]), box(.12, .4, .18), XM - .56, F0 + .35 + r * .5, -6.65 + k * .25);

  /* ---------- stairs ---------- */
  const steps = 16, run = (ST.zb - ST.zt) / steps;
  for (let k = 0; k < steps; k++) { const top = F0 + (k + 1) * (U - F0) / steps; add(k % 2 ? wood : woodDk, box(ST.x1 - ST.x0, top - F0, run), (ST.x0 + ST.x1) / 2, (F0 + top) / 2, ST.zb - (k + .5) * run); }
  const sl = Math.hypot(ST.zb - ST.zt, U - F0), sa = Math.atan2(U - F0, ST.zb - ST.zt);
  add(dark, box(.06, .06, sl), ST.x1 - .05, (F0 + U) / 2 + .95, (ST.zb + ST.zt) / 2, 0, sa);
  for (let k = 0; k <= 6; k++) { const z = ST.zb - k * (ST.zb - ST.zt) / 6, y = F0 + k * (U - F0) / 6; add(dark, box(.04, .95, .04), ST.x1 - .05, y + .48, z); }
  // upstairs rail around the hole
  add(dark, box(.06, .06, ST.zb - ST.zt), ST.x1 - .05, U + .95, (ST.zb + ST.zt) / 2); add(dark, box(ST.x1 - ST.x0, .06, .06), (ST.x0 + ST.x1) / 2, U + .95, ST.zb - .05);
  for (let z = ST.zt; z <= ST.zb; z += .6) add(dark, box(.04, .95, .04), ST.x1 - .05, U + .48, z);

  /* ---------- furniture helpers ---------- */
  const chairs = [], pendants = [];
  const chair = (x, y, z, dx, dz, npc) => {   // dx,dz: local direction the sitter faces
    const ry = Math.atan2(dx, dz);
    add(woodDk, box(.46, .06, .46), x, y + .45, z, ry); for (const [a, b] of [[-.18, -.18], [.18, -.18], [-.18, .18], [.18, .18]]) add(dark, box(.04, .45, .04), x + a, y + .22, z + b);
    add(woodDk, box(.46, .5, .05), x - dx * .22, y + .72, z - dz * .22, ry);
    const w = W(x, z), ap = W(x + dx * .7, z + dz * .7), ch = { x: w.x, z: w.z, ry: heading(dx, dz), y: y + .48, chair: true, ap, lvl: y > 2 ? 1 : 0, taken: null };
    chairs.push(ch); if (npc) ch.npc = npc; return ch;
  };
  const roundTable = (x, y, z, cs) => {
    add(white, cyl(.48, .48, .05, 16), x, y + .76, z); add(dark, cyl(.05, .05, .74, 6), x, y + .38, z); add(dark, cyl(.25, .25, .03, 10), x, y + .02, z);
    cs.forEach(([dx, dz, npc]) => chair(x - dx * .82, y, z - dz * .82, dx, dz, npc));
  };
  const pendant = (x, y, z) => { add(dark, box(.02, .9, .02), x, y - .45, z); add(woodDk, cyl(.12, .3, .26, 10), x, y - 1.0, z); add(lamp, cyl(.24, .24, .02, 10), x, y - 1.14, z); pendants.push([x, z]); };
  const cup = (x, y, z) => { add(white, cyl(.05, .04, .1, 8), x, y + .05, z); add(col('#4a2c1a'), cyl(.045, .045, .01, 8), x, y + .1, z); };
  const laptop = (x, y, z, ry = 0) => { add(chrome, box(.42, .02, .3), x, y + .01, z, ry); const s = new THREE.Mesh(box(.42, .28, .02), screen); s.matrixAutoUpdate = false; s.matrix.copy(lot.M.clone().multiply(M4(x - .15 * Math.sin(ry), y + .15, z + .15 * Math.cos(ry), ry, .25))); root.add(s); };

  /* ---------- ground floor: café ---------- */
  add(woodDk, box(4.4, 1.05, .8), -1.4, F0 + .52, -9.9); add(col('#efe6d8'), box(4.6, .07, 1.0), -1.4, F0 + 1.09, -9.9);
  add(teal, box(4.4, .5, .04), -1.4, F0 + .5, -9.48);
  add(glass, box(1.2, .45, .7), -3.0, F0 + 1.35, -9.9); for (let k = 0; k < 5; k++) add(col(['#e7b46a', '#c9794d', '#f2d7a6', '#a86b3c', '#f0c27b'][k]), box(.16, .1, .16), -3.4 + k * .2, F0 + 1.18, -9.9);
  add(chrome, box(.8, .55, .5), -.2, F0 + 1.4, -10.05); add(col('#c0392b'), box(.82, .08, .52), -.2, F0 + 1.71, -10.05); add(dark, box(.12, .14, .12), -.2, F0 + 1.22, -9.78);
  for (const x of [-2.4, -1.8]) cup(x, F0 + 1.12, -9.75);
  for (const y of [1.7, 2.3]) { add(woodDk, box(4.2, .05, .32), -1.4, F0 + y, -11.7); for (let k = 0; k < 9; k++) add(k % 3 ? white : col('#7aa7a0'), cyl(.07, .06, .16, 8), -3.2 + k * .45, F0 + y + .1, -11.7); }
  const mt = T.menuBoard(DRINKS), mm = std('ws-menu', { map: mt, emissive: '#ffffff', emissiveMap: mt, emissiveIntensity: .2 }); nightMats.push(mm);
  mesh(new THREE.PlaneGeometry(2.4, 1.8), mm, -1.4, F0 + 2.75, Z0 + .2);
  roundTable(-6.2, F0, -3.3, [[1, 0, 'cup'], [-1, 0]]); roundTable(-1.4, F0, -3.3, [[1, 0], [-1, 0, 'cup']]);
  roundTable(-3.8, F0, -6.6, [[1, 0], [-1, 0], [0, 1, 'cup']]);
  for (const [x, z] of [[-6.2, -3.3], [-1.4, -3.3], [-3.8, -6.6]]) pendant(x, 3.6, z);
  add(col('#b5523b'), box(3.6, .02, 2.4), -3.8, F0 + .01, -6.6);
  plant(-.6, -7.8, F0); plant(-5.6, -11.3, F0, .9);
  for (let k = 0; k < 3; k++) { add(woodDk, box(.72, .56, .03), -5.6 + k * .75, 2.6 + (k % 2) * .4, Z0 + .17); add(col(['#f4c430', '#e8483b', '#2f6fd6'][k]), box(.6, .45, .03), -5.6 + k * .75, 2.6 + (k % 2) * .4, Z0 + .19); }   // art
  // ground: kitchen behind the hatch (closed off) with the baker
  add(white, box(5.6, 1, .7), 4.6, F0 + .5, -2.7); add(chrome, box(5.8, .05, .8), 4.6, F0 + 1.02, -2.7);
  add(chrome, box(1.2, 1.4, .8), 7.2, F0 + .7, -5.3); add(dark, box(.9, .5, .02), 7.2, F0 + .9, -4.88);
  for (let k = 0; k < 6; k++) add(col(['#e7b46a', '#c9794d', '#f2d7a6'][k % 3]), cyl(.12, .12, .1, 10), 3 + k * .6, F0 + 1.1, -2.6);
  add(lamp, box(5, .05, 2.6), 4.6, 3.55, -4);
  // ground: my office
  const ownerTex = (() => { const c = T.canvas(512, 320), g = c.getContext('2d'); g.fillStyle = '#0b1220'; g.fillRect(0, 0, 512, 320);
    g.fillStyle = '#5ab0ff'; g.font = `800 40px ${T.FONT}`; g.fillText(String(opts.owner || 'Portfolio').slice(0, 20), 28, 80);
    g.fillStyle = '#cbd5e1'; g.font = `600 24px ${T.FONT}`; g.fillText(String(opts.title || '').slice(0, 34), 28, 122);
    g.fillStyle = '#22c55e'; g.font = `600 22px monospace`; ['> build portfolio city', '> push to main', '> coffee++'].forEach((l, i) => g.fillText(l, 28, 190 + i * 36)); return T.tex(c); })();
  const ownM = std('ws-own', { map: ownerTex, emissive: '#ffffff', emissiveMap: ownerTex, emissiveIntensity: .8 });
  add(woodDk, box(2.6, .06, .9), 4.5, F0 + .75, -11.3); for (const s of [-1, 1]) add(dark, box(.06, .74, .8), 4.5 + s * 1.2, F0 + .37, -11.3);
  for (const s of [-1, 1]) { add(dark, box(.06, .3, .06), 4.5 + s * .5, F0 + .93, -11.55); mesh(new THREE.PlaneGeometry(.9, .56), ownM, 4.5 + s * .5, F0 + 1.35, -11.5, -s * .18); add(dark, box(.94, .6, .03), 4.5 + s * .5, F0 + 1.35, -11.53, -s * .18); }
  add(dark, box(.5, .02, .16), 4.5, F0 + .79, -11.05); cup(5.4, F0 + .78, -11.0);
  const officeChair = chair(4.5, F0, -10.4, 0, -1); officeChair.desk = true;
  add(woodDk, box(.4, 2.6, 2.4), 7.6, F0 + 1.3, -8.6);
  for (let r = 0; r < 4; r++) for (let k = 0; k < 9; k++) add(col(['#e8483b', '#2f6fd6', '#f4c430', '#3fa34d', '#8b5cf6', '#f2f2f2'][(r * 3 + k) % 6]), box(.25, .38, .2), 7.5, F0 + .45 + r * .6, -9.6 + k * .24);
  add(col('#e2e8f0'), box(.04, 1.1, 1.8), XM + .14, 2, -7.4); const wbT = (() => { const c = T.canvas(256, 160), g = c.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 160); g.fillStyle = '#1d4ed8'; g.font = `800 26px ${T.FONT}`; g.fillText('IDEAS', 14, 36); g.fillStyle = '#334155'; g.font = `600 17px ${T.FONT}`; ['• new project', '• blog post', '• learn more ML', '• ship it!'].forEach((l, i) => g.fillText(l, 18, 66 + i * 24)); return T.tex(c); })();
  mesh(new THREE.PlaneGeometry(1.7, 1.05), std('ws-wb', { map: wbT }), XM + .17, 2, -7.4, Math.PI / 2);
  add(col('#3b5b8c'), box(3, .02, 2.2), 4.5, F0 + .01, -9.4); plant(2, -11.3, F0, .9); pendant(4.5, 3.6, -10.6);

  /* ---------- upper floor: coworking ---------- */
  add(wood, box(6.2, .06, .8), -2.7, U + .75, -2.8); for (const x of [-5.6, -2.7, .2]) add(dark, box(.06, .74, .7), x, U + .37, -2.8);
  for (const x of [-4.8, -2.7, -.6]) { laptop(x, U + .78, -2.75); chair(x, U, -3.7, 0, 1, x === -2.7 ? 'work' : x === -.6 ? 'work' : null); }
  add(white, box(2.4, .06, 1.3), -3, U + .75, -8); for (const [a, b] of [[-1, -.5], [1, -.5], [-1, .5], [1, .5]]) add(dark, box(.06, .74, .06), -3 + a, U + .37, -8 + b);
  for (const [dx, dz] of [[1, 0], [-1, 0]]) for (const o of [-.4, .4]) chair(-3 - dx * 1.6, U, -8 + o, dx, dz);
  laptop(-3.4, U + .78, -7.9, Math.PI / 2); cup(-2.6, U + .78, -8.2);
  add(woodDk, box(3.8, 2.2, .4), -3.4, U + 1.1, -11.6); for (let r = 0; r < 3; r++) for (let k = 0; k < 13; k++) add(col(['#e8483b', '#2f6fd6', '#f4c430', '#3fa34d', '#8b5cf6'][(k + r) % 5]), box(.22, .42, .24), -5.1 + k * .27, U + .45 + r * .66, -11.55);
  add(col('#f08a24'), box(2.4, .45, .9), -.3, U + .35, -11.2); add(col('#f08a24'), box(2.4, .5, .25), -.3, U + .75, -11.6);   // sofa
  for (const [x, z] of [[-5, -2.8], [-3, -8], [-.6, -2.8]]) pendant(x, 7.0, z);
  plant(.3, -6.9, U); plant(-5.6, -6.5, U, .9);

  /* ---------- roof terrace (upper right wing) ---------- */
  add(col('#b98552'), box(6.9, .04, 9.9), 4.5, U + .02, -7);
  const railX = (x0, x1, z) => { add(wood, box(x1 - x0, .08, .12), (x0 + x1) / 2, U + 1.0, z); for (let x = x0; x <= x1; x += .25) add(wood, box(.06, 1, .06), x, U + .5, z); };
  const railZ = (z0, z1, x) => { add(wood, box(.12, .08, z1 - z0), x, U + 1.0, (z0 + z1) / 2); for (let z = z0; z <= z1; z += .25) add(wood, box(.06, 1, .06), x, U + .5, z); };
  railX(XM, X1, Z1); railZ(Z0, Z1, X1);
  add(std('ws-awn', { map: T.awningTex('#6d3fc9') }), box(4.4, .06, 2.4), 2.9, 6.25, Z1 - .9, 0, .32);
  // string lights: zig-zag wires with warm bulbs
  for (const z of [-3.4, -6.4, -9.4]) {
    for (let k = 0; k < 14; k++) {
      const t = k / 13, x = XM + .2 + t * (X1 - XM - .4), y = 6.6 - Math.sin(t * Math.PI) * .45;
      add(bulb, new THREE.SphereGeometry(.06, 6, 5), x, y - .08, z);
      if (k) { const px = XM + .2 + (k - 1) / 13 * (X1 - XM - .4), py = 6.6 - Math.sin((k - 1) / 13 * Math.PI) * .45, len = Math.hypot(x - px, y - py); add(dark, box(len, .015, .015), (x + px) / 2, (y + py) / 2, z, 0, 0, Math.atan2(y - py, x - px)); }
    }
  }
  // lounge: L sofa, coffee table, plant wall, planters along the railing
  add(col('#e07b39'), box(3.2, .45, .9), 5.8, U + .3, -11.2); add(col('#e07b39'), box(3.2, .5, .25), 5.8, U + .7, -11.6);
  add(col('#e07b39'), box(.9, .45, 2.4), 7.3, U + .3, -9.5); add(col('#e07b39'), box(.25, .5, 2.4), 7.7, U + .7, -9.5);
  for (const [x, z] of [[4.7, -11.2], [6.2, -11.2], [7.3, -9.0]]) add(col('#f4c430'), box(.45, .35, .15), x, U + .65, z + (z < -10 ? -.25 : 0));
  add(woodDk, box(1.2, .4, .8), 5.6, U + .2, -9.6); cup(5.4, U + .4, -9.5); cup(5.8, U + .4, -9.7);
  add(leaf, box(.12, 2.4, 3.2), XM + .2, U + 1.4, -10.2); for (let k = 0; k < 14; k++) add(k % 2 ? leaf2 : leaf, new THREE.IcosahedronGeometry(.22, 0), XM + .3, U + .5 + (k % 5) * .48, -11.5 + Math.floor(k / 5) * .9 + (k % 2) * .3);
  for (const [x, z] of [[2.2, -2.5], [6.6, -2.5], [7.5, -4.6], [7.5, -7.4]]) plant(x, z, U);
  roundTable(3.4, U, -5.2, [[1, 0, 'cup'], [-1, 0]]);
  S.build(root);

  /* ---------- people: barista, baker, customers, coworkers ---------- */
  const folks = [];
  const stand = (look, x, y, z, dx, dz, kind) => { const p = makePerson(look); const w = W(x, z); p.position.set(w.x, y, w.z); p.rotation.y = heading(dx, dz); root.add(p); folks.push({ g: p, kind, t: Math.random() * 6 }); return p; };
  stand({ shirt: '#6b4226', pants: '#2b2f36', skin: '#c68863', hair: '#111111', style: 'bun', shoes: '#1f1f1f' }, -1.6, F0, -10.9, 0, 1, 'barista');
  stand({ shirt: '#ffffff', pants: '#2b2f36', skin: '#f1c7a6', hair: '#6b4423', style: 'short' }, 4.4, F0, -3.4, 0, 1, 'baker');
  const looks = [{ shirt: '#ec4899', pants: '#1e3a5f', skin: '#e0ac85', hair: '#d9b26a', style: 'long' }, { shirt: '#3fa34d', pants: '#2b2f36', skin: '#7a4b2c', hair: '#111', style: 'short' },
    { shirt: '#f4c430', pants: '#3b5b8c', skin: '#f1c7a6', hair: '#8b3a1a', style: 'pony', skirt: true }, { shirt: '#2f6fd6', pants: '#111827', skin: '#c68863', hair: '#2a1b12', style: 'short' },
    { shirt: '#8b5cf6', pants: '#4b5563', skin: '#a26a45', hair: '#2a1b12', style: 'bun' }];
  let li = 0;
  for (const ch of chairs) if (ch.npc) {
    const p = makePerson(looks[li++ % looks.length]); p.position.set(ch.x, ch.y - .72, ch.z); p.rotation.y = ch.ry; root.add(p);
    animatePerson(p, 0, 0, { armL: .5, armR: ch.npc === 'cup' ? 1.3 : .9 }); sitLegs(p);
    ch.taken = p; folks.push({ g: p, kind: ch.npc, t: Math.random() * 6 });
  }

  /* ---------- collisions (per floor) ---------- */
  const lv = [[], []];
  const ob = (l, x0, z0, x1, z1) => (l === 2 ? [0, 1] : [l]).forEach(k => lv[k].push({ x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1) }));
  const t = .16;
  ob(2, X0 - t, Z0 - t, X1 + t, Z0 + t); ob(2, X0 - t, Z0, X0 + t, Z1); ob(2, X1 - t, Z0, X1 + t, Z1);            // back, left, right
  ob(0, X0, Z1 - t, -4.6, Z1 + t); ob(0, -3, Z1 - t, X1, Z1 + t); ob(1, X0, Z1 - t, X1, Z1 + t);                     // front (door on the ground floor)
  ob(0, XM - t, Z0, XM + t, -9.6); ob(0, XM - t, -8.2, XM + t, Z1); ob(1, XM - t, Z0, XM + t, -6.6); ob(1, XM - t, -4.4, XM + t, Z1);
  ob(0, XM, -6 - t, X1, Z1);                                                                                         // kitchen is staff only
  ob(0, -3.7, Z0, .9, -9.4);                                                                                         // counter + barista
  ob(0, ST.x1 - .1, Z0, ST.x1 + .08, -5.6);                                                                          // stair side wall
  ob(1, ST.x1 - .1, ST.zt, ST.x1 + .08, ST.zb + .1); ob(1, ST.x0 - .3, ST.zb - .08, ST.x1 + .08, ST.zb + .12);       // rail around the hole
  ob(0, 3.2, Z0, 5.8, -10.85); ob(0, 7.35, -9.85, X1, -7.35);                                                        // desk, bookshelf
  ob(1, -5.8, -3.2, .4, -2.3); ob(1, -4.2, -8.6, -1.8, -7.4); ob(1, -5.3, Z0, -1.5, -11.3); ob(1, -1.5, Z0, .9, -10.75);   // desk, meeting table, shelf, sofa
  ob(1, 4.2, Z0, X1, -10.7); ob(1, 6.85, -10.7, X1, -8.3); ob(1, 5.0, -10.0, 6.2, -9.2); ob(1, XM, Z0, XM + .45, -8.6);   // terrace sofa, table, plant wall
  const circles = [[0, -6.2, -3.3, .6], [0, -1.4, -3.3, .6], [0, -3.8, -6.6, .6], [1, 3.4, -5.2, .6]];
  for (const [x, z] of [[-7.4, -1.2], [-.8, -1.2], [7.4, -1.2]]) world.obstacles.circle(W(x, z).x, W(x, z).z, .5);
  for (const [x, z] of [[2.2, -2.5], [6.6, -2.5], [7.5, -4.6], [7.5, -7.4], [.3, -6.9], [-5.6, -6.5]]) circles.push([1, x, z, .45]);
  ob(0, XM - .6, -6.9, XM, -4.9);                                                                                   // report shelf
  circles.push([0, -.6, -7.8, .45], [0, -5.6, -11.3, .4], [0, 2, -11.3, .4]);
  // cars hit the whole building; people use the per-floor walls above instead
  { const a = W(X0 - .3, Z0 - .3), b = W(X1 + .3, Z1 + .3); const o = world.obstacles.box(Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z)); o.ws = true; }

  const inside = (lx, lz) => lx > X0 && lx < X1 && lz > Z0 && lz < Z1;
  const onStairs = (lx, lz) => lx > ST.x0 && lx < ST.x1 && lz > ST.zt && lz < ST.zb;
  function footY(x, z, y) {
    const p = L(x, z);
    if (!inside(p.x, p.z)) return null;
    if (onStairs(p.x, p.z)) return F0 + Math.min(1, Math.max(0, (ST.zb - p.z) / (ST.zb - ST.zt))) * (U - F0);
    return y > 2 ? U : F0;
  }
  const FR = .35;
  function collide(w) {
    const p = L(w.x, w.z); if (p.x < X0 - 1 || p.x > X1 + 1 || p.z < Z0 - 1 || p.z > Z1 + 1) return;
    const l = w.y > 2 ? 1 : 0;
    for (let it = 0; it < 2; it++) {
      for (const o of lv[l]) {
        const cx = Math.min(o.x1, Math.max(o.x0, p.x)), cz = Math.min(o.z1, Math.max(o.z0, p.z)), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
        if (d === 0) { const opts = [[p.x - o.x0, -1, 0], [o.x1 - p.x, 1, 0], [p.z - o.z0, 0, -1], [o.z1 - p.z, 0, 1]].sort((a, b) => a[0] - b[0])[0]; p.x += opts[1] * (opts[0] + FR); p.z += opts[2] * (opts[0] + FR); }
        else if (d < FR) { p.x += dx / d * (FR - d); p.z += dz / d * (FR - d); }
      }
      for (const [cl, cx, cz, r] of circles) if (cl === l) { const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz) || 1e-3; if (d < FR + r) { p.x += dx / d * (FR + r - d); p.z += dz / d * (FR + r - d); } }
    }
    const q = W(p.x, p.z); w.x = q.x; w.z = q.z;
  }
  const chairNear = (x, z, y) => chairs.find(ch => !ch.taken && Math.abs((ch.y - .48) - y) < 1 && Math.hypot(ch.x - x, ch.z - z) < 1.4);
  const counter = W(-1.4, -8.9), desk = W(4.5, -10.4), shelf = W(-.3, -5.9);
  const shelfRoute = [W(-3.8, 0), W(-3.8, -4.7), W(-1.6, -5.2), shelf];   // from the street, through the door
  function where(x, z, y) {
    const p = L(x, z); if (!inside(p.x, p.z)) return null;
    if (y > 2) return p.x > XM ? 'terrace' : 'cowork';
    return p.x > XM ? 'office' : 'cafe';
  }
  let clock = 0;
  function update(dt) {
    clock += dt;
    for (const f of folks) {
      f.t += dt;
      if (f.kind === 'barista' || f.kind === 'baker') animatePerson(f.g, 0, 0, { armL: .4 + Math.sin(f.t * 2.2) * .25, armR: .7 + Math.sin(f.t * 2.9 + 1) * .3 });
      else if (f.kind === 'work') { const a = 1.25 + Math.sin(f.t * 14) * .06; animatePerson(f.g, 0, 0, { armL: a, armR: 2.5 - a }); sitLegs(f.g); }
      else if (f.kind === 'cup') { f.g.getObjectByName('armR').rotation.x = 1.1 + Math.max(0, Math.sin(f.t * .6)) * .9; }
    }
  }
  const icon = W(-1, -7);
  return { name: opts.name, stairs: W(-7.1, -3.9), update, footY, collide, chairNear, chairs, counter, desk, shelf, shelfRoute, where, nightMats, icon, inside: (x, z) => { const p = L(x, z); return inside(p.x, p.z); } };
}
