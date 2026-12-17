/* All the game's sound, made live with the Web Audio API (no audio files):
   engine, horn, siren, crash, the world around you (city hum, wind, birds, crickets, water, the train),
   animal sounds, and a car radio with five stations of generated music and news. */

const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

export function createAudio() {
  let AC = null, master, sfx, amb, ambLP, radioBus, radioOut, noiseBuf, ready = false, muted = false;
  const st = { engine: null, horn: null, siren: null, purr: null, hum: null, wind: null, water: null, bell: null };

  function init() {
    if (ready) { if (AC.state === 'suspended') AC.resume(); return; }
    try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    master = AC.createGain(); master.gain.value = muted ? 0 : .9;
    const comp = AC.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
    master.connect(comp); comp.connect(AC.destination);
    sfx = AC.createGain(); sfx.connect(master);
    ambLP = AC.createBiquadFilter(); ambLP.type = 'lowpass'; ambLP.frequency.value = 12000;
    amb = AC.createGain(); amb.connect(ambLP); ambLP.connect(master);
    radioOut = AC.createGain(); radioOut.gain.value = 0; radioOut.connect(master);
    radioBus = AC.createGain(); radioBus.gain.value = .55;
    const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6500;   // a little "car speaker"
    radioBus.connect(lp); lp.connect(radioOut);
    const dl = AC.createDelay(1), fb = AC.createGain(), wet = AC.createGain(); dl.delayTime.value = .27; fb.gain.value = .28; wet.gain.value = .2;
    radioBus.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(lp);
    const n = AC.sampleRate * 2; noiseBuf = AC.createBuffer(1, n, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    ready = true;
    startAmbient();
  }
  const now = () => AC.currentTime;
  const noise = (loop = true) => { const s = AC.createBufferSource(); s.buffer = noiseBuf; s.loop = loop; return s; };
  const env = (g, t, a, peak, dec, sus = 0) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(Math.max(.0001, sus || .0001), t + a + dec); };
  const set = (param, v, k = .1) => param.setTargetAtTime(v, now(), k);

  /* ---------- one-shot effects ---------- */
  function tone(type, f0, f1, dur, vol, bus = sfx, t = now(), filt) {
    const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, .008, vol, dur); let last = o; if (filt) { const f = AC.createBiquadFilter(); f.type = filt[0]; f.frequency.value = filt[1]; if (filt[2]) f.Q.value = filt[2]; o.connect(f); last = f; }
    last.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + .05);
  }
  function burst(dur, vol, type, freq, q = 1, bus = sfx, t = now()) {
    const s = noise(false), f = AC.createBiquadFilter(), g = AC.createGain(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    env(g, t, .005, vol, dur); s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random() * 1.5); s.stop(t + dur + .05);
  }
  const fx = {
    crash(k) { if (!ready) return; burst(.35, Math.min(.6, .12 + k * .025), 'lowpass', 900, .7); tone('square', 120, 40, .25, .08); burst(.5, .05, 'highpass', 3500); },
    meow(vol = .3) { if (!ready) return; const t = now(), o = AC.createOscillator(), g = AC.createGain(), f = AC.createBiquadFilter(); o.type = 'sawtooth'; f.type = 'bandpass'; f.Q.value = 6;
      o.frequency.setValueAtTime(520, t); o.frequency.linearRampToValueAtTime(820, t + .18); o.frequency.linearRampToValueAtTime(470, t + .55);
      f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(1700, t + .2); f.frequency.linearRampToValueAtTime(800, t + .55);
      env(g, t, .06, vol, .55); o.connect(f); f.connect(g); g.connect(sfx); o.start(t); o.stop(t + .7); },
    bark(vol = .3) { if (!ready) return; const t = now(); for (const k of [0, .22]) { tone('sawtooth', 300, 160, .13, vol, sfx, t + k, ['bandpass', 700, 2]); burst(.1, vol * .5, 'bandpass', 900, 1.5, sfx, t + k); } },
    quack(vol = .15) { if (!ready) return; tone('sawtooth', 500, 360, .16, vol, sfx, now(), ['bandpass', 1100, 4]); },
    chime() { if (!ready) return; const t = now(); [76, 83, 88].forEach((m, i) => tone('sine', mtof(m), 0, .5, .12, sfx, t + i * .09)); },
    trainHorn(vol = .3) { if (!ready || vol < .01) return; const t = now(); for (const m of [57, 61, 64]) { const o = AC.createOscillator(), g = AC.createGain(); o.type = 'sawtooth'; o.frequency.value = mtof(m); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * .08, t + .08); g.gain.setValueAtTime(vol * .08, t + 1.1); g.gain.linearRampToValueAtTime(0, t + 1.4); const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1600; o.connect(f); f.connect(g); g.connect(amb); o.start(t); o.stop(t + 1.5); } },
    bell(vol) { if (!ready || vol < .01) return; tone('triangle', 1250, 0, .25, vol * .18, amb); tone('sine', 2500, 0, .12, vol * .05, amb); },
    pop() { if (!ready) return; tone('sine', 660, 990, .09, .12); },
    step(vol = .05) { if (!ready) return; burst(.06, vol, 'lowpass', 500, .8); }
  };

  /* ---------- continuous: engine, horn, siren, purr ---------- */
  function engine(on, speed, load) {
    if (!ready) return;
    if (!st.engine) {
      const o1 = AC.createOscillator(), o2 = AC.createOscillator(), f = AC.createBiquadFilter(), g = AC.createGain(), n = noise(), nf = AC.createBiquadFilter(), ng = AC.createGain();
      o1.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = 0; nf.type = 'bandpass'; nf.frequency.value = 400; ng.gain.value = 0;
      o1.connect(f); o2.connect(f); f.connect(g); g.connect(sfx); n.connect(nf); nf.connect(ng); ng.connect(sfx); o1.start(); o2.start(); n.start();
      st.engine = { o1, o2, f, g, ng, nf };
    }
    const e = st.engine, s = Math.abs(speed), gear = s < 8 ? s / 8 : s < 17 ? (s - 8) / 9 : (s - 17) / 20, rpm = 34 + gear * 46 + Math.min(s, 40) * .9;
    set(e.o1.frequency, rpm, .08); set(e.o2.frequency, rpm * .5, .08); set(e.f.frequency, 260 + rpm * 3 + load * 300, .1);
    set(e.g.gain, on ? .03 + load * .025 + s * .0006 : 0, .12); set(e.ng.gain, on ? Math.min(.05, s * .0018) : 0, .2); set(e.nf.frequency, 300 + s * 25, .2);
  }
  function horn(on) {
    if (!ready) return;
    if (on && !st.horn) {
      const g = AC.createGain(), f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2200; g.gain.value = 0; f.connect(g); g.connect(sfx);
      const os = [392, 494].map(fr => { const o = AC.createOscillator(); o.type = 'square'; o.frequency.value = fr; o.connect(f); o.start(); return o; });
      g.gain.linearRampToValueAtTime(.12, now() + .02); st.horn = { g, os };
    } else if (!on && st.horn) { const h = st.horn; st.horn = null; h.g.gain.setTargetAtTime(0, now(), .02); h.os.forEach(o => o.stop(now() + .15)); }
  }
  function siren(on, vol = 1) {
    if (!ready) return;
    if (on && !st.siren) { const o = AC.createOscillator(), g = AC.createGain(), f = AC.createBiquadFilter(); o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 1400; g.gain.value = 0; o.connect(f); f.connect(g); g.connect(sfx); o.start(); st.siren = { o, g }; }
    if (!st.siren) return;
    if (!on) { st.siren.o.stop(now() + .1); st.siren = null; return; }
    st.siren.o.frequency.setTargetAtTime(Math.sin(performance.now() / 1000 * Math.PI * 1.6) > 0 ? 920 : 660, now(), .02);
    st.siren.g.gain.setTargetAtTime(vol * .05, now(), .1);
  }
  function purr(on) {
    if (!ready) return;
    if (on && !st.purr) { const s = noise(), f = AC.createBiquadFilter(), g = AC.createGain(), lfo = AC.createOscillator(), lg = AC.createGain(); f.type = 'lowpass'; f.frequency.value = 160; lfo.frequency.value = 24; lg.gain.value = .06; g.gain.value = 0; lfo.connect(lg); lg.connect(g.gain); s.connect(f); f.connect(g); g.connect(sfx); s.start(); lfo.start(); st.purr = { s, g, lfo, base: 0 }; }
    if (!st.purr) return;
    if (!on) { const p = st.purr; st.purr = null; p.g.gain.cancelScheduledValues(now()); p.s.stop(now() + .3); p.lfo.stop(now() + .3); }
  }

  /* ---------- the world around you ---------- */
  function startAmbient() {
    const mk = (type, freq, q) => { const s = noise(), f = AC.createBiquadFilter(), g = AC.createGain(); f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(amb); s.start(Math.random()); return { s, f, g }; };
    st.hum = mk('lowpass', 220, .5);        // distant traffic
    st.wind = mk('bandpass', 420, .6);      // wind, stronger up the mountain
    st.water = mk('lowpass', 650, .4);      // lapping water
  }
  let birdT = 2, crickT = 1, cityT = 6, windPh = 0, lapPh = 0;
  function ambient(dt, e) {   // e: { city, night, height, water, room, inCar, speed, wild }
    if (!ready) return;
    const day = 1 - e.night, out = e.room ? 0 : 1;
    set(ambLP.frequency, e.inCar ? 1400 : 12000, .2);
    windPh += dt * .25; lapPh += dt * .9;
    set(st.hum.g.gain, out * e.city * (.035 + day * .03), .5);
    set(st.wind.g.gain, out * (.006 + e.height * .07 + (1 - e.city) * .01) * (.7 + .3 * Math.sin(windPh) * Math.sin(windPh * 1.7)), .4);
    set(st.wind.f.frequency, 300 + 260 * (.5 + .5 * Math.sin(windPh * .7)), .5);
    const wv = Math.max(0, 1 - e.water / 30);
    set(st.water.g.gain, out * wv * .05 * (.5 + .5 * Math.max(0, Math.sin(lapPh))), .15);
    if (!out) return;
    // birds by day (more in the countryside), crickets at night, the odd car horn in town
    if ((birdT -= dt) < 0) {
      birdT = (day > .5 ? 1.5 + Math.random() * (e.wild ? 3 : 7) : 99);
      if (day > .5) { const t = now(), base = 2200 + Math.random() * 1800, n = 2 + Math.floor(Math.random() * 5), v = .025 + e.wild * .03;
        for (let k = 0; k < n; k++) tone('sine', base * (1 + Math.random() * .3), base * (1.2 + Math.random() * .5), .07 + Math.random() * .06, v, amb, t + k * (.09 + Math.random() * .06)); }
    }
    if ((crickT -= dt) < 0) {
      crickT = e.night > .5 ? .5 + Math.random() * 1.6 : 99;
      if (e.night > .5) { const t = now(), f = 4200 + Math.random() * 600; for (let k = 0; k < 3; k++) tone('sine', f, 0, .035, .012 + (1 - e.city) * .012, amb, t + k * .06); }
    }
    if ((cityT -= dt) < 0) {
      cityT = 5 + Math.random() * 12;
      if (e.city > .5 && day > .3 && Math.random() < .6) { const t = now(), fr = 350 + Math.random() * 120; tone('square', fr, 0, .18 + Math.random() * .25, .012, amb, t, ['lowpass', 1200]); tone('square', fr * 1.26, 0, .18, .01, amb, t, ['lowpass', 1200]); }
    }
  }

  /* ---------- the car radio ---------- */
  const kick = t => { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + .14); env(g, t, .003, .55, .3); o.connect(g); g.connect(radioBus); o.start(t); o.stop(t + .35); };
  const snare = (t, v = .2) => { burst(.16, v, 'bandpass', 1800, .7, radioBus, t); tone('triangle', 220, 160, .08, v * .5, radioBus, t); };
  const hat = (t, v = .06, open) => burst(open ? .2 : .04, v, 'highpass', 7000, .5, radioBus, t);
  const keys = (t, m, dur, v = .07, type = 'triangle') => { tone(type, mtof(m), 0, dur, v, radioBus, t); tone('sine', mtof(m + 12), 0, dur * .6, v * .25, radioBus, t); };
  const pad = (t, ms, dur, v = .035) => ms.forEach(m => { for (const d of [-6, 6]) { const o = AC.createOscillator(), g = AC.createGain(), f = AC.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = d; f.type = 'lowpass'; f.frequency.value = 1100; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v / ms.length, t + dur * .3); g.gain.linearRampToValueAtTime(0, t + dur); o.connect(f); f.connect(g); g.connect(radioBus); o.start(t); o.stop(t + dur + .05); } });
  const bass = (t, m, dur, v = .16, type = 'triangle') => tone(type, mtof(m), 0, dur, v, radioBus, t, ['lowpass', 700]);
  const lead = (t, m, dur, v = .05) => { const o = AC.createOscillator(), g = AC.createGain(), f = AC.createBiquadFilter(), l = AC.createOscillator(), lg = AC.createGain(); o.type = 'sawtooth'; o.frequency.value = mtof(m); l.frequency.value = 5.5; lg.gain.value = 6; l.connect(lg); lg.connect(o.detune); f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = 1.2; env(g, t, .04, v, dur, v * .3); o.connect(f); f.connect(g); g.connect(radioBus); o.start(t); l.start(t); o.stop(t + dur + .1); l.stop(t + dur + .1); };
  const chordOf = (root, q) => ({ maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], '7': [0, 4, 7, 10], maj: [0, 4, 7], min: [0, 3, 7], m9: [0, 3, 7, 10, 14] }[q]).map(i => root + i);
  const pick = a => a[Math.floor(Math.random() * a.length)];

  const STATIONS = [
    { id: 'lofi', name: 'Lo-fi City', freq: '88.1', bpm: 76, swing: .14, chords: [[53, 'maj7'], [52, 'm7'], [50, 'm7'], [48, 'maj7']],
      beat(t, b, s, B, ch) {   // b = 16th index in the bar
        if (b === 0) ch.forEach((m, i) => keys(t + i * .012, m + 12, B * 2.2, .045, 'sine'));
        if (b === 10) ch.slice(1).forEach(m => keys(t, m + 12, B * 1.2, .03, 'sine'));
        if (b === 0 || b === 7 || b === 10) kick(t); if (b === 4 || b === 12) snare(t, .12); if (b % 2 === 0) hat(t, .035);
        if (b === 0) bass(t, ch[0] - 12, B * 1.8); if (b === 8) bass(t, ch[0] - 12 + 7, B * 1.4);
        if (b % 4 === 2 && Math.random() < .35) keys(t, pick(ch) + 24, B * .8, .025, 'sine');
      }, crackle: true },
    { id: 'synth', name: 'Synthwave', freq: '101.5', bpm: 104, swing: 0, chords: [[57, 'min'], [53, 'maj'], [48, 'maj'], [55, 'maj']],
      beat(t, b, s, B, ch) {
        const arp = [0, 1, 2, 1]; tone('sawtooth', mtof(ch[arp[b % 4]] + 12 + (b >= 8 ? 12 : 0)), 0, s * .9, .03, radioBus, t, ['lowpass', 2400]);
        if (b % 2 === 0) bass(t, ch[0] - 24 + (b % 4 === 2 ? 12 : 0), s * 1.6, .12, 'sawtooth');
        if (b % 8 === 0) kick(t); if (b === 4 || b === 12) snare(t, .2); hat(t, b % 2 ? .025 : .045);
        if (b === 0) pad(t, ch, B * 4, .05);
      } },
    { id: 'jazz', name: 'Jazz Café', freq: '94.7', bpm: 128, swing: .34, chords: [[48, 'm7'], [53, '7'], [58, 'maj7'], [55, '7']],
      beat(t, b, s, B, ch) {
        if (b % 4 === 0) { const walk = [ch[0], ch[1], ch[2], ch[2] + 2]; bass(t, walk[b / 4] - 12, B * .9, .2, 'sine'); }
        if (b % 4 === 0 || b % 4 === 3) hat(t, b % 4 === 0 ? .05 : .03, b === 8);
        if (b === 6 || b === 14) ch.forEach(m => keys(t, m + 12, B * .5, .035));
        if (b % 2 === 0 && Math.random() < .45) lead(t, ch[Math.floor(Math.random() * 4)] + 24 + pick([0, 2, -1]), s * (Math.random() < .5 ? 2 : 3), .04);
      } },
    { id: 'classic', name: 'Classical', freq: '90.3', bpm: 66, swing: 0, chords: [[50, 'maj'], [45, 'maj'], [47, 'min'], [42, 'min'], [43, 'maj'], [38, 'maj'], [43, 'maj'], [45, 'maj']],
      beat(t, b, s, B, ch) {
        if (b % 2 === 0) { const i = b / 2; keys(t, ch[[0, 1, 2, 1, 0, 2, 1, 2][i]] + (i >= 4 ? 24 : 12), s * 3, .045); }
        if (b === 0) { bass(t, ch[0] - 12, B * 2, .12, 'sine'); pad(t, ch.map(m => m + 12), B * 2, .03); }
      } },
    { id: 'news', name: 'City News', freq: '99.9', bpm: 60, swing: 0, chords: [[48, 'maj7'], [53, 'maj7']], news: true,
      beat(t, b, s, B, ch) { if (b === 0) pad(t, ch, B * 4, .02); } }
  ];
  let station = -1, nextT = 0, step = 0, bar = 0, timer = null, headlines = [], newsIdx = 0, sayT = 0, playing = false, crackleN = null;
  const ttsOK = () => 'speechSynthesis' in window;
  function tick() {
    if (!ready || station < 0) return;
    const S = STATIONS[station], B = 60 / S.bpm, s = B / 4, ahead = now() + .25;
    while (nextT < ahead) {
      const b = step % 16, ch = chordOf(...S.chords[bar % S.chords.length]);
      const sw = b % 2 === 1 ? S.swing * s : 0;
      if (playing) S.beat(nextT + sw, b, s, B, ch);
      nextT += s; step++; if (step % 16 === 0) bar++;
    }
  }
  function speak() {
    if (station < 0 || !STATIONS[station].news || !playing || !headlines.length) return;
    const h = headlines[newsIdx++ % headlines.length]; onNow && onNow(h);
    if (ttsOK() && !muted) { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(h); u.rate = 1.02; u.pitch = 1; u.volume = .9; speechSynthesis.speak(u); } catch (e) {} }
  }
  let onNow = null;
  function setStation(i) {
    if (!ready) return;
    station = i; step = 0; bar = 0; nextT = now() + .1;
    if (ttsOK()) try { speechSynthesis.cancel(); } catch (e) {}
    if (crackleN) { crackleN.s.stop(); crackleN = null; }
    if (i >= 0 && STATIONS[i].crackle) { const s = noise(), f = AC.createBiquadFilter(), g = AC.createGain(); f.type = 'highpass'; f.frequency.value = 3000; g.gain.value = .012; s.connect(f); f.connect(g); g.connect(radioBus); s.start(); crackleN = { s }; }
    if (!timer) timer = setInterval(() => { tick(); if (station >= 0 && STATIONS[station].news && playing && (sayT -= .05) < 0) { sayT = 9; speak(); } }, 50);
    sayT = 1.2;
    fx.pop();
  }
  const radio = {
    stations: STATIONS,
    get station() { return station; },
    next() { setStation(station + 1 >= STATIONS.length ? -1 : station + 1); return station; },
    set(i) { setStation(i); },
    /* the radio only plays in the car */
    audible(on) { if (!ready) return; const was = playing; playing = on && station >= 0; set(radioOut.gain, playing ? 1 : 0, .15); if (was && !playing && ttsOK()) try { speechSynthesis.cancel(); } catch (e) {} },
    news(list, cb) { headlines = list; onNow = cb; }
  };

  return {
    init, fx, engine, horn, siren, purr, ambient, radio,
    get ready() { return ready; },
    get muted() { return muted; },
    mute(on) { muted = on; if (ready) set(master.gain, on ? 0 : .9, .05); if (on && 'speechSynthesis' in window) try { speechSynthesis.cancel(); } catch (e) {} }
  };
}
