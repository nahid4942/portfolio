/* Parked cars. Each is its own model, so any of them can be driven away. */
import { makeCar } from './world.js';

export function createParked(scene, world) {
  const add = p => {
    const m = makeCar(p.color, { type: p.type }); m.position.set(p.x, p.y, p.z); m.rotation.y = p.h; scene.add(m);
    const along = Math.abs(Math.sin(p.h)) > .7, hx = along ? 2.3 : .9, hz = along ? .9 : 2.3;
    return { ...p, m, ob: world.obstacles.box(p.x - hx, p.z - hz, p.x + hx, p.z + hz) };
  };
  const list = world.parked.map(add);
  let tick = 0;
  return {
    list,
    near: (x, z, d = 3.2) => list.reduce((best, c) => { const k = Math.hypot(c.x - x, c.z - z); return k < d && (!best || k < Math.hypot(best.x - x, best.z - z)) ? c : best; }, null),
    /* take the parked car c and leave `left` where the player's last car stands */
    swap(c, left) {
      scene.remove(c.m); c.ob.off = true;
      list.splice(list.indexOf(c), 1, add(left));
      return c;
    },
    update(f, dt) { if ((tick -= dt) > 0) return; tick = .5; for (const c of list) c.m.visible = Math.hypot(c.x - f.x, c.z - f.z) < 170; }
  };
}
