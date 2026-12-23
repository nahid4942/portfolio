/* The café job: collect each order at the Workspace Café counter and carry it to the customer who asked. */
import * as THREE from 'three';
import { DRINKS } from './world.js';

const CUPS = 6, PAY = 8, TIP = 5, BONUS = 15, FAIR = 25;   // FAIR: seconds after which there is no tip

export function createServer(scene, ws, hooks) {
  const seats = ws.chairs.filter(c => c.npc);
  const marker = new THREE.Mesh(new THREE.ConeGeometry(.18, .4, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#22c55e', toneMapped: false }));
  marker.visible = false; scene.add(marker);
  let job = null, t = 0;
  const level = y => y > 2 ? 1 : 0;
  const atCounter = w => !level(w.y) && Math.hypot(w.x - ws.counter.x, w.z - ws.counter.z) < 1.6;
  const atSeat = w => level(w.y) === job.seat.lvl && Math.hypot(w.x - job.seat.x, w.z - job.seat.z) < 1.7;
  function order() {
    const others = seats.filter(s => s !== job.seat);
    Object.assign(job, { seat: others[Math.floor(Math.random() * others.length)], drink: DRINKS[Math.floor(Math.random() * DRINKS.length)], carrying: false, age: 0 });
  }
  function stop(msg) {
    if (!job) return;
    if (job.carrying) job.walker.cup = null;
    job = null; marker.visible = false; hooks.panel(''); if (msg) hooks.toast(msg, '#6b4226');
  }
  return {
    get on() { return !!job; }, get job() { return job; }, stop,
    start(w) { job = { n: 0, walker: w, seat: null }; order(); hooks.toast('🧑‍🍳 Shift started. Collect the order at the counter (E)', '#6b4226'); },
    hint(w) {
      if (!job) return '';
      if (!job.carrying) return atCounter(w) ? `🫱 Press E to pick up the ${job.drink.name}` : '';
      return atSeat(w) ? `🍽️ Press E to serve the ${job.drink.name}` : '';
    },
    /* true when E was used for the job */
    interact(w) {
      if (!job) return false;
      if (!job.carrying) {
        if (!atCounter(w)) return false;
        job.carrying = true; w.cup = job.drink; return true;
      }
      if (!atSeat(w)) return false;
      w.cup = null; job.carrying = false; job.n++;
      const got = PAY + Math.round(TIP * Math.max(0, 1 - job.age / FAIR)), last = job.n >= CUPS;
      hooks.pay(got + (last ? BONUS : 0), last ? `🏁 Shift done! +$${got} and a $${BONUS} bonus` : `${job.drink.emoji} Served: +$${got}`);
      if (last) stop(); else order();
      return true;
    },
    update(dt, w) {
      if (!job) return;
      if (!w.active || w.room || w.train || Math.hypot(w.x - ws.counter.x, w.z - ws.counter.z) > 18) { stop('🧑‍🍳 You left the café, so your shift ended'); return; }
      t += dt; job.age += dt;
      const s = job.seat, c = ws.counter, carry = job.carrying;
      marker.visible = true;
      marker.position.set(carry ? s.x : c.x, (carry ? s.y + 1.6 : 2.6) + Math.sin(t * 4) * .1, carry ? s.z : c.z);
      const todo = carry ? `Serve the ${job.drink.name} to the <b>green arrow</b>${s.lvl ? ' upstairs' : ''}` : `Collect a ${job.drink.name} at the counter`;
      hooks.panel(`${job.drink.emoji} ${todo} · ${job.n}/${CUPS}`);
    }
  };
}
