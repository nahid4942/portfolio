/* The Everest expedition mini game: pure rules first (no DOM, so everest.test.mjs can play it), then the dialog. */
export const STAGES = [
  ['Base Camp', 5364, true], ['Camp I, above the Khumbu Icefall', 6065, true], ['Camp II, Western Cwm', 6400, true], ['Camp III, on the Lhotse Face', 7200, true],
  ['Camp IV, South Col', 7950, true], ['The Balcony', 8400, false], ['South Summit and Hillary Step', 8750, false], ['Summit of Everest', 8849, false]
];
export const newExpedition = () => ({ i: 0, hp: 100, energy: 100, warmth: 100, acclim: 5400, o2: 7, o2on: false, food: 12, day: 1, hour: 4, wind: 'calm', summited: false, over: null, log: ['You reach Base Camp. Acclimatise before you go high.'] });

export function act(s, action, rnd = Math.random) {
  if (s.over) return s;
  const say = t => s.log.unshift(`Day ${s.day}, ${String(s.hour).padStart(2, '0')}:00 · ${t}`);
  const alt = () => STAGES[s.i][1], camp = () => STAGES[s.i][2], clamp = v => Math.max(0, Math.min(100, v));
  const pass = h => { s.hour += h; while (s.hour >= 24) { s.hour -= 24; s.day++; s.wind = rnd() < .6 ? 'calm' : rnd() < .6 ? 'windy' : 'storm'; } };
  const hurt = (n, why) => { s.hp -= n; say(why); if (s.hp <= 0) s.over = why; };
  if (action === 'o2') { s.o2on = !s.o2on && s.o2 > 0; say(s.o2on ? 'Oxygen mask on.' : 'Oxygen off.'); return s; }
  const down = action === 'down' || (action === 'climb' && s.summited);
  if (action === 'climb' || action === 'down') {
    if (down && s.i === 0) return s;
    const from = s.i, seg = down ? from - 1 : from;   // segment number: the lower stage
    s.i += down ? -1 : 1;
    pass(seg === 0 ? 6 : seg >= 4 ? 3 : 5);
    s.energy -= (down ? 9 : 19) + (seg >= 4 ? 3 : 0) + (s.wind === 'windy' ? 8 : 0);
    s.warmth -= 6 + seg + (s.wind === 'windy' ? 10 : 0) + (s.hour < 6 || s.hour > 18 ? 8 : 0);
    say(`${down ? 'You descend to' : 'You climb to'} ${STAGES[s.i][0]} (${alt()} m).`);
    const tired = s.energy < 25 ? .15 : 0;
    if (seg === 0 && rnd() < (s.hour > 11 ? .3 : .06)) hurt(40, 'A serac collapses in the Khumbu Icefall. Cross it early in the morning.');
    if (seg === 1 && rnd() < .05 + tired) hurt(35, 'A snow bridge breaks and you fall into a crevasse.');
    if (seg === 3 && rnd() < .06 + tired) hurt(45, 'You slip on the blue ice of the Lhotse Face.');
    if (seg >= 4 && rnd() < .025 + tired + (down ? .015 : 0)) hurt(40, 'You miss a clip on the summit ridge and fall.');
    if (seg === 6 && rnd() < .4) { pass(2); s.warmth -= 14; say('A queue at the Hillary Step: two freezing hours of waiting.'); }
    if (rnd() < .03 && seg >= 1 && seg <= 3) hurt(30, 'An avalanche sweeps the slope.');
    if (s.wind === 'storm' && s.i > 1) { s.warmth -= 35; hurt(25, 'You are caught climbing in a storm.'); }
    if (s.i === STAGES.length - 1) {
      s.summited = true; say('You stand on the summit of Everest! Now get down alive: most accidents happen on the way down.');
      if (s.hour > 13 && s.hour < 23) say('It is past the 1 pm turnaround time. Darkness is coming.');
    }
  } else if (action === 'rest') {
    if (!camp()) { say('There is nowhere to sleep here.'); return s; }
    const eat = s.food > 0; if (eat) s.food--;
    pass((((s.i === 4 && !s.summited ? 23 : 4) - s.hour + 23) % 24) + 1);
    s.energy += s.i >= 4 ? 20 : eat ? 55 : 25; s.warmth += 60; s.hp += 4;
    if (s.i >= 4) say('You doze in the death zone. The body cannot recover up here.');
    else { s.acclim = Math.max(s.acclim, alt() + 250); if (eat) s.hp += 12; say(eat ? 'You melt snow, eat and sleep.' : 'You sleep hungry. You are out of food.'); }
  } else if (action === 'acclimatise') {
    if (!camp() || s.i >= 4) { say('This is too high for an acclimatisation rotation.'); return s; }
    if (s.food > 0) s.food--;
    s.acclim = Math.min(8100, Math.max(s.acclim, alt()) + 650); s.energy -= 20; pass(24);
    say(`Climb high, sleep low: your body is now used to about ${s.acclim} m.`);
    if (s.wind === 'storm') s.warmth -= 20;
  } else if (action === 'wait') {
    if (s.food > 0) s.food--; else s.energy -= 15;
    pass(24); s.energy += s.i >= 4 ? -12 : 10; say(`You wait a day. The wind is now ${s.wind}.`);
  }
  /* what altitude and cold do to you after every move */
  if (s.o2on) { s.o2 = Math.max(0, s.o2 - (action === 'climb' || action === 'down' ? .5 : 1)); if (!s.o2) { s.o2on = false; say('Your last oxygen bottle is empty.'); } }
  const over = alt() - s.acclim - 600 - (s.o2on ? 1200 : 0);
  if (over > 0 && !s.over) hurt(Math.round(over / 25), 'Altitude sickness: fluid on the lungs and a swelling brain. Go down, or acclimatise first.');
  if (alt() >= 7900 && !s.o2on && !s.over) { s.energy -= 10; hurt(12, 'The death zone without oxygen is killing you.'); }
  if (s.warmth < 15 && !s.over) hurt(10, 'Frostbite sets into your fingers and toes.');
  if (s.energy <= 0 && !s.over) hurt(18, 'Exhaustion: you sit down in the snow.');
  s.hp = clamp(s.hp); s.energy = clamp(s.energy); s.warmth = clamp(s.warmth);
  if (!s.over && s.summited && s.i === 0) { s.over = 'win'; say('Back at Base Camp. You climbed Everest and lived!'); }
  return s;
}

export function createEverest(dlg, onWin) {
  const $ = id => dlg.querySelector('#' + id), el = (tag, text) => { const e = document.createElement(tag); e.textContent = text; return e; };
  let s = newExpedition();
  function render() {
    const stats = [['❤️ Health', s.hp], ['⚡ Energy', s.energy], ['🔥 Warmth', s.warmth]];
    $('ev-stats').replaceChildren(...stats.map(([name, v]) => { const d = el('label', `${name} ${Math.round(v)}%`), m = document.createElement('meter'); Object.assign(m, { min: 0, max: 100, low: 30, high: 60, optimum: 100, value: v }); d.append(m); return d; }));
    $('ev-info').textContent = `⛰️ ${STAGES[s.i][1]} m · used to ${s.acclim} m · 🫁 ${s.o2} bottles${s.o2on ? ' (on)' : ''} · 🍲 ${s.food} meals · 🌬️ ${s.wind} · day ${s.day}, ${String(s.hour).padStart(2, '0')}:00`;
    $('ev-route').replaceChildren(...STAGES.map(([name, m], i) => { const li = el('li', `${name} · ${m} m${i === s.i ? '  ⬅ you' : ''}`); if (i === s.i) li.className = 'here'; return li; }).reverse());
    $('ev-log').replaceChildren(...s.log.slice(0, 6).map(t => el('li', t)));
    $('ev-end').textContent = !s.over ? (s.summited ? '🏁 Summit reached. Descend to Base Camp to finish.' : '') : s.over === 'win' ? '🏆 Expedition complete! +$100' : '☠️ The expedition ends: ' + s.over;
    for (const b of dlg.querySelectorAll('[data-a]')) {
      b.disabled = !!s.over || (b.dataset.a === 'down' && s.i === 0) || (b.dataset.a === 'rest' && !STAGES[s.i][2]) || (b.dataset.a === 'acclimatise' && (!STAGES[s.i][2] || s.i >= 4));
      if (b.dataset.a === 'climb') b.textContent = s.summited ? '⬇️ Descend' : '⬆️ Climb';
      if (b.dataset.a === 'down') b.hidden = s.summited;
    }
  }
  dlg.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'ev-x') return dlg.close();
    if (b.id === 'ev-new') s = newExpedition();
    else if (b.dataset.a) { const before = s.over; act(s, b.dataset.a); if (!before && s.over === 'win') onWin(); }
    render();
  });
  return { open() { render(); if (!dlg.open) dlg.showModal(); }, get isOpen() { return dlg.open; } };
}
