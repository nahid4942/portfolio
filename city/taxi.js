/* Taxi jobs: only in the taxi. A passenger waves from the curb; stop next to them, then drive them to
   the building they ask for. Fare depends on distance, with a tip for a quick, smooth ride. */
import * as THREE from 'three';
import { makePerson, animatePerson } from './people.js';
import { rng, P } from './world.js';

export function createTaxi(scene, world, hooks) {
  const r = rng(Date.now() & 0xffff);
  const beam = (c) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 40, 20, 1, true), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .28, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); m.visible = false; scene.add(m); return m; };
  const pickBeam = beam('#22c55e'), dropBeam = beam('#f4c430');
  let rider = null, job = null, on = false, clock = 0;

  const destinations = () => [
    ...world.buildings.map(b => ({ name: b.it.title, where: b.it.sector.name, x: b.doorPoint.x, z: b.doorPoint.z })),
    ...world.services.map(s => ({ name: s.label, where: 'Service Center', x: s.road.x, z: s.road.z })),
    ...world.spaces.filter(s => s.view || s.lake).slice(0, 1).concat(world.spaces.filter(s => s.lake).slice(0, 1)).map(s => ({ name: s.view ? 'the Summit Viewpoint' : 'the Lakeside', where: 'the countryside east of town', x: s.x, z: s.z }))
  ];
  // a spot on a sidewalk edge, next to the road
  function curbSpot(nearX, nearZ) {
    for (let k = 0; k < 40; k++) {
      const bl = world.blocks[Math.floor(r() * world.blocks.length)], side = Math.floor(r() * 4), t = (r() - .5) * 30;
      const [nx, nz] = [[0, -1], [1, 0], [0, 1], [-1, 0]][side];
      const x = bl.x + nx * 21.2 + (nz ? t : 0) * 1, z = bl.z + nz * 21.2 + (nx ? t : 0);
      const d = Math.hypot(x - nearX, z - nearZ);
      if (d > 70 && d < 320) return { x, z, h: Math.atan2(-nx, -nz) * 1 + 0, nx, nz };
    }
    const bl = world.blocks[0]; return { x: bl.x, z: bl.z - 21.2, h: 0, nx: 0, nz: -1 };
  }
  function newJob(car) {
    const spot = curbSpot(car.x, car.z), look = { shirt: ['#e8483b', '#2f6fd6', '#8b5cf6', '#0ea5a4', '#f08a24'][Math.floor(r() * 5)], pants: '#2b2f36', skin: ['#f1c7a6', '#c68863', '#7a4b2c'][Math.floor(r() * 3)], hair: '#2a1b12', long: r() < .5 };
    if (rider) scene.remove(rider);
    rider = makePerson(look); rider.position.set(spot.x, .18, spot.z); rider.rotation.y = Math.atan2(spot.nx, spot.nz) + Math.PI; scene.add(rider);
    const opts = destinations().filter(d => Math.hypot(d.x - spot.x, d.z - spot.z) > 90);
    const dest = opts.length ? opts[Math.floor(r() * opts.length)] : destinations()[0];
    job = { st: 'pickup', spot, dest, t: 0, hits: 0 };
    pickBeam.position.set(spot.x, 20, spot.z); pickBeam.visible = true; dropBeam.visible = false;
  }
  function stop(msg) {
    on = false; job = null; pickBeam.visible = dropBeam.visible = false;
    if (rider) { scene.remove(rider); rider = null; }
    hooks.panel(''); if (msg) hooks.toast(msg, '#334155');
  }
  function toggle(car) {
    if (on) { stop(job && job.st === 'ride' ? '🚕 Off duty. Your passenger got out, unhappy.' : '🚕 Off duty'); return; }
    if (!hooks.isTaxi()) { hooks.toast('🚕 Taxi jobs need a taxi: pick one in My Garage or press V', '#d97706'); return; }
    on = true; newJob(car); hooks.toast('🚕 On duty! Follow the <b style="color:#22c55e">green beam</b> to your first passenger', '#16a34a');
  }
  const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  function update(dt, car, onFoot) {
    clock += dt;
    if (!on || !job) return;
    if (!hooks.isTaxi()) { stop('🚕 Off duty: you left the taxi business'); return; }
    job.t += dt;
    const slow = Math.abs(car.v) < 1;
    if (job.st === 'pickup') {
      animatePerson(rider, clock * 3, 0, { armR: 2.6 + Math.sin(clock * 6) * .3, armL: 0 });   // waving
      const d = Math.hypot(car.x - job.spot.x, car.z - job.spot.z);
      hooks.panel(`🚕 Pick up the passenger · <b>${Math.round(d)} m</b>`);
      if (d < 7.5 && slow && !onFoot) {
        job.st = 'board'; job.bt = 0;
      }
    } else if (job.st === 'board') {   // passenger walks to the car and gets in
      job.bt += dt;
      const dx = car.x - rider.position.x, dz = car.z - rider.position.z, d = Math.hypot(dx, dz);
      rider.rotation.y = Math.atan2(-dx, -dz); animatePerson(rider, clock * 5, .5);
      if (d > 1.6) { rider.position.x += dx / d * 2.2 * dt; rider.position.z += dz / d * 2.2 * dt; }
      if (d < 1.8 || job.bt > 4) {
        rider.visible = false; pickBeam.visible = false;
        job.st = 'ride'; job.t = 0; job.dist = Math.abs(job.dest.x - car.x) + Math.abs(job.dest.z - car.z); job.limit = job.dist / 8 + 25;
        dropBeam.position.set(job.dest.x, 20, job.dest.z); dropBeam.visible = true;
        hooks.toast(`🧍 "Hi! Take me to <b>${job.dest.name}</b> please. It's in ${job.dest.where}."`, '#0f766e');
      }
      if (Math.abs(car.v) > 3) { job.st = 'pickup'; }
    } else if (job.st === 'ride') {
      const d = Math.hypot(car.x - job.dest.x, car.z - job.dest.z), left = job.limit - job.t;
      hooks.panel(`🚕 To <b>${job.dest.name}</b> · ${Math.round(d)} m · <span class="${left < 0 ? 'late' : ''}">${left < 0 ? 'late ' + fmt(-left) : fmt(left)}</span>`);
      if (d < 9 && slow) {
        const base = 15 + job.dist * .12, tip = left > 0 ? base * .3 * Math.min(1, left / job.limit * 2) : 0, fare = Math.max(10, Math.round(base + tip - job.hits * 3));
        const stars = Math.max(1, Math.min(5, 5 - job.hits - (left < 0 ? 2 : 0)));
        hooks.pay(fare, `🚕 Fare paid: <b>+$${fare}</b> ${'★'.repeat(stars)}${'☆'.repeat(5 - stars)}`);
        rider.position.set(car.x + Math.cos(car.h) * 2.2, .18, car.z - Math.sin(car.h) * 2.2); rider.visible = true; job.st = 'leave'; job.t = 0; dropBeam.visible = false;
      }
    } else if (job.st === 'leave') {
      animatePerson(rider, clock * 5, .5); rider.position.x += Math.sin(rider.rotation.y) * -1.4 * dt; rider.position.z += Math.cos(rider.rotation.y) * -1.4 * dt;
      hooks.panel('🚕 Looking for the next fare…');
      if (job.t > 3) newJob(car);
    }
  }
  return {
    toggle, update, stop, get on() { return on; }, get riding() { return job && job.st === 'ride'; },
    bump() { if (job && job.st === 'ride') job.hits++; },
    flee() { if (job && job.st === 'ride') { stop('🧍 Your passenger jumped out and ran away!'); } },
    marker() { return !job ? null : job.st === 'ride' ? { x: job.dest.x, z: job.dest.z, c: '#f4c430' } : job.st === 'leave' ? null : { x: job.spot.x, z: job.spot.z, c: '#22c55e' }; }
  };
}
