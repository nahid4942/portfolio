// node city/everest.test.mjs : the climb must be winnable with care and deadly without it
import assert from 'node:assert';
import { newExpedition, act, STAGES } from './everest.js';
let seed = 1; const rnd = () => (seed = seed * 48271 % 2147483647) / 2147483647;
function play(choose) { const s = newExpedition(); for (let n = 0; n < 200 && !s.over; n++) act(s, choose(s), rnd); return s; }
const careful = s => {
  if (!s.summited && s.acclim < 7700 && s.i === 2) return 'acclimatise';
  if (s.i >= 3 && !s.o2on && s.o2 > 0) return 'o2';
  const camp = STAGES[s.i][2];
  if (s.i === 4 && !s.summited) return s.hour >= 22 || s.hour < 3 ? (s.wind === 'storm' ? 'wait' : 'climb') : 'rest';
  if (s.wind === 'storm' && camp) return 'wait';
  if (camp && s.i < 4 && (s.energy < 75 || s.warmth < 65 || (s.i === 0 && s.hour !== 4))) return 'rest';
  if (s.i === 4 && s.energy < 40) return 'rest';
  return 'climb';
};
const rate = f => { let w = 0; for (let k = 0; k < 2000; k++) if (play(f).over === 'win') w++; return w / 2000; };
const good = rate(careful), reckless = rate(() => 'climb');
console.log({ careful: good, reckless });
assert(good > .25 && good < .85, 'careful climbing should win sometimes, not always');
assert(reckless < .01, 'rushing the mountain must not work');
