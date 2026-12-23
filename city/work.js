/* Office work: tasks, agents walking their files desk to desk, idle breaks, and the report shelf.
   The work itself is simulated: no AI is called, so no API key is needed. */
import * as THREE from 'three';
import { GRASS } from './world.js';
import { animatePerson, sitLegs, turnTo } from './people.js';

const KEY = 'city-work', CELL = .4, WORK_SECS = 8, F0 = .25;
/* who works together: each inner list works at once, then hands its files to the next one */
const STAGES = {
  bpgo: [[0], [1], [2], [3], [4, 5, 6, 7, 8, 9], [10], [11], [12], [13, 14], [15]],
  studio: [[0, 1, 2, 3], [4], [5], [6], [7], [8, 9, 10, 11]]
};

/* walking inside one room: BFS over a grid of the cells reachable from the door, then corners cut */
function navFor(r) {
  const free = (x, z) => x > -r.hx + .3 && x < r.hx - .3 && z > r.z0 + .3 && z < r.z1 - .2 && !r.obs.some(o => x > o.x0 - .22 && x < o.x1 + .22 && z > o.z0 - .22 && z < o.z1 + .22);
  const key = (i, j) => i + ',' + j, cells = new Map();
  const q = [[0, Math.round((r.z1 - .7) / CELL)]];
  while (q.length) {
    const [i, j] = q.pop(), k = key(i, j);
    if (cells.has(k) || !free(i * CELL, j * CELL)) continue;
    cells.set(k, { i, j, x: i * CELL, z: j * CELL });
    q.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
  }
  const list = [...cells.values()];
  const snap = p => list.reduce((a, c) => Math.hypot(c.x - p.x, c.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? c : a);
  const clear = (a, b) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .15); for (let t = 1; t < n; t++) if (!free(a.x + (b.x - a.x) * t / n, a.z + (b.z - a.z) * t / n)) return false; return true; };
  function path(from, to) {
    const a = snap(from), b = snap(to), prev = new Map([[key(a.i, a.j), null]]), open = [a];
    for (let h = 0; h < open.length && !prev.has(key(b.i, b.j)); h++) {
      const c = open[h];
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = cells.get(key(c.i + di, c.j + dj)); if (n && !prev.has(key(n.i, n.j))) { prev.set(key(n.i, n.j), c); open.push(n); } }
    }
    const raw = []; for (let c = b; c; c = prev.get(key(c.i, c.j))) raw.unshift(c);
    const out = [raw[0]];
    for (let k = 1; k < raw.length; k++) if (k === raw.length - 1 || !clear(out[out.length - 1], raw[k + 1])) out.push(raw[k]);
    return out;
  }
  return { path, random: () => list[Math.floor(Math.random() * list.length)] };
}

export function createWork(world, places, ws, toast) {
  const offices = places.rooms.filter(r => r.agents.length);
  const diner = places.rooms.find(r => r.kind === 'burgers');
  const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })();
  const files = saved.files || [], queue = saved.queue || [], jobs = {};
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ files, queue: [...Object.values(jobs).map(j => ({ kind: j.room.kind, task: j.task })), ...queue] })); } catch (e) {} };
  const at = (r, p) => r.W(p.x, p.z);
  const inside = (a, to) => a.room.nav.path(a.room.L(a.x, a.z), to).map(p => at(a.room, p));

  /* move an agent along world points, then call next() */
  const go = (a, pts, next, speed = 1.5) => { if (a.spot) { if (a.spot.ch) a.spot.ch.taken = null; a.spot.by = null; a.spot = null; } Object.assign(a, { path: pts, next, speed, sit: false, typing: false, wait: 0 }); };
  /* walk to a place in the agent's own office, coming back first if they are out (by the way they went) */
  const goTo = (a, to, next) => {
    if (a.away) return go(a, [...a.trail].reverse(), () => { a.away = false; goTo(a, to, next); }, 3);
    go(a, [...inside(a, to), at(a.room, to)], next);
  };
  const sidewalk = p => { const cz = Math.round(p.z / 58) * 58; return { x: p.x, z: cz + Math.sign(p.z - cz) * 20.2 }; };
  /* leave the office for another building: door, pavement, across, door */
  const leave = (a, dest, next, speed = 2.4) => {
    const r = a.room, out = at(r, { x: 0, z: r.z1 + 1.2 }), A = sidewalk(out), B = sidewalk(dest[0]);
    const vx = Math.round(B.x / 58) * 58 + (A.x < B.x ? -20.2 : 20.2);
    const pts = [...(a.away ? [] : inside(a, { x: 0, z: r.z1 - .7 })), out, A, { x: vx, z: A.z }, { x: vx, z: B.z }, B, ...dest];
    a.away = true; a.trail = [{ x: a.x, z: a.z }];
    go(a, pts, next, speed);
  };
  const atSpot = (a, p) => { const w = at(a.room, p); a.sit = !!p.sit; a.h = a.room.heading(p.dx, p.dz); a.x = w.x; a.z = w.z; };

  /* no work: relax in the lounge or café, stroll, or go out for a burger */
  const freeSpot = a => { const l = a.room.lounge.filter(s => !s.by && !(s.ch && s.ch.taken)); return l[Math.floor(Math.random() * l.length)]; };
  const claim = (a, s) => { a.spot = s; s.by = a; if (s.ch) s.ch.taken = a; };
  function relax(a) {
    a.wait = 8 + Math.random() * 20;
    if (a.away) return goTo(a, a.room.nav.random(), () => {});
    if (diner && Math.random() < .15 && offices.reduce((n, r) => n + r.agents.filter(x => x.away).length, 0) < 3) {
      const x = Math.random() * 3 - 1.5;
      return leave(a, [at(diner, { x: 0, z: diner.z1 + 1.2 }), at(diner, { x: 0, z: diner.z1 - 1 }), at(diner, { x, z: -3 })], () => { a.wait = 6 + Math.random() * 8; });
    }
    const s = Math.random() < .85 && freeSpot(a);
    if (s) { const w = a.wait; goTo(a, s, () => { atSpot(a, s); a.wait = w + 10; }); claim(a, s); }
    else goTo(a, a.room.nav.random(), () => { a.wait = 4 + Math.random() * 6; });
  }

  /* one task per office at a time */
  function add(kind, task) { queue.push({ kind, task }); pump(); save(); }
  function pump() {
    for (let i = 0; i < queue.length; i++) {
      const { kind, task } = queue[i], room = offices.find(r => r.kind === kind);
      if (room && jobs[kind]) continue;
      queue.splice(i--, 1);
      if (!room) continue;
      jobs[kind] = { room, task, stage: 0, stages: STAGES[kind] || room.agents.map((_, k) => [k]), steps: [], left: 0 };
      startStage(jobs[kind]);
    }
  }
  function startStage(j) {
    const members = j.stages[j.stage].map(k => j.room.agents[k]);
    j.left = members.length;
    for (const a of members) {
      a.job = j;
      goTo(a, a.home, () => { atSpot(a, a.home); a.typing = true; a.work = WORK_SECS; });
    }
  }
  function finished(a) {
    const j = a.job; a.typing = false;
    j.steps.push([a.name, a.skill, a.blurb]);
    const release = () => { a.file.visible = false; a.job = null; a.wait = 1; };
    a.file.visible = true;
    if (j.stage < j.stages.length - 1) {   // carry the file to the next desk
      const to = j.room.agents[j.stages[j.stage + 1][0]].home;
      return goTo(a, to, () => { release(); if (--j.left === 0) { j.stage++; startStage(j); } });
    }
    if (--j.left > 0) return release();
    // the last one walks the report to the shelf in the workspace café
    leave(a, ws.shelfRoute, () => {
      files.unshift({ office: j.room.title, task: j.task, steps: j.steps, at: new Date().toLocaleString() });
      files.length = Math.min(files.length, 30);
      delete jobs[j.room.kind]; release();
      toast(`📁 ${j.room.title} put a report on the café shelf`, '#6b4226');
      goTo(a, a.room.nav.random(), () => {});
      pump(); save(); if (dlg.open) render();
    }, 4);
  }

  /* setup: everyone starts on a break */
  for (const r of offices) {
    r.nav = navFor(r);
    for (const a of r.agents) {
      Object.assign(a, { room: r, path: [], away: false, trail: [], job: null, phase: 0, work: 0, wait: 3 + Math.random() * 20, h: 0 });
      a.file = new THREE.Mesh(new THREE.BoxGeometry(.34, .26, .07), new THREE.MeshStandardMaterial({ color: '#f4c430' }));
      a.file.position.set(0, 1.12, -.34); a.file.visible = false; a.g.add(a.file);
      const s = freeSpot(a);
      if (s) { claim(a, s); atSpot(a, s); } else { const w = at(r, r.nav.random()); Object.assign(a, { x: w.x, z: w.z, sit: false }); }
    }
  }
  pump();

  let clock = 0;
  function update(dt) {
    clock += dt;
    for (const r of offices) for (const a of r.agents) {
      let moving = false, h = a.h;
      if (a.path.length) {
        const p = a.path[0], dx = p.x - a.x, dz = p.z - a.z, d = Math.hypot(dx, dz), step = a.speed * dt;
        if (d <= step) { a.x = p.x; a.z = p.z; a.path.shift(); if (a.away) a.trail.push(p); if (!a.path.length) { const f = a.next; a.next = null; if (f) f(); } }
        else { a.x += dx / d * step; a.z += dz / d * step; h = a.h = Math.atan2(-dx, -dz); moving = true; a.phase += step * 4.2; }
      } else if (a.typing) { if ((a.work -= dt) <= 0) finished(a); }
      else if (!a.job && (a.wait -= dt) <= 0) relax(a);
      const g = a.g, floor = places.where(a.x, a.z) ? F0 : world.onSlab(a.x, a.z) ? GRASS : 0;
      g.position.set(a.x, a.sit ? floor + .48 - .72 : floor + (moving ? Math.abs(Math.sin(a.phase)) * .03 : 0), a.z);
      g.rotation.y = turnTo(g.rotation.y, h, dt);
      a.tag.position.y = a.sit ? 2.5 : 2.2;
      const t = clock * 9 + a.x;
      const arms = a.typing ? { armL: 1.2 + Math.sin(t) * .12, armR: 1.2 - Math.sin(t) * .12 } : a.file.visible ? { armL: 1, armR: 1 } : a.sit ? { armL: .5, armR: .5 } : moving ? {} : { armL: .06, armR: .06 };
      animatePerson(g, a.phase, moving ? .48 : 0, arms);
      if (a.sit) sitLegs(g);
    }
  }

  /* the task board and the shelf, in one dialog. Everything typed is shown with textContent. */
  const dlg = document.getElementById('tasks'), $ = id => document.getElementById(id), el = (tag, text) => { const e = document.createElement(tag); e.textContent = text; return e; };
  for (const r of offices) $('task-office').add(new Option(r.title, r.kind));
  let shelf = false;
  function render() {
    const rows = Object.values(jobs).map(j => `${j.room.title}: “${j.task}” (step ${j.stage + 1} of ${j.stages.length})`)
      .concat(queue.map(q => `Waiting: “${q.task}”`));
    $('task-list').replaceChildren(...(rows.length ? rows : ['No work right now. Everyone is on a break.']).map(t => el('li', t)));
    $('task-files').replaceChildren(...(!shelf ? [el('p', `${files.length} report${files.length === 1 ? '' : 's'} on the shelf in your Workspace Café.`)]
      : !files.length ? [el('p', 'The shelf is empty.')]
      : files.map(f => { const d = el('details', ''), ol = el('ol', ''); ol.append(...f.steps.map(([n, s, b]) => el('li', `${n} (${s}): ${b}`))); d.append(el('summary', `📁 ${f.office}: ${f.task}`), el('small', `${f.at} · simulated report`), ol); return d; })));
  }
  $('task-form').onsubmit = e => {
    e.preventDefault();
    const task = $('task-text').value.trim(); if (!task) return;
    add($('task-office').value, task); $('task-text').value = ''; render();
  };
  $('task-x').onclick = () => dlg.close();
  function open(atShelf, kind) {
    shelf = atShelf; if (kind && offices.some(r => r.kind === kind)) $('task-office').value = kind;
    render(); if (!dlg.open) dlg.showModal();
  }
  return { update, add, open, files, jobs, get isOpen() { return dlg.open; } };
}
