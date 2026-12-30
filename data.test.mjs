// Run: node data.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const store = {};
const ctx = vm.createContext({ structuredClone, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } } });
vm.runInContext(readFileSync(new URL('./data.js', import.meta.url), 'utf8') + ';globalThis.T={web,load,safe}', ctx);
const { web, load, safe } = ctx.T;

assert.equal(web('example.vercel.app'), 'https://example.vercel.app');
assert.equal(web('example.com/a?b=1'), 'https://example.com/a?b=1');
assert.equal(web('https://example.com'), 'https://example.com');
assert.equal(web(''), '');
assert.equal(safe(web('javascript:alert(1)')), '#');
assert.equal(safe(web('javascript:a.b/c')), '#');

store.pf_data = JSON.stringify({ demos: [{ live: 'a.app', demo: '' }, { url: 'b.app' }], projects: [{ repo: 'github.com/x/y' }] });
const d = load();
assert.equal(d.demos[0].live, 'https://a.app');
assert.equal(d.demos[1].demo, 'https://b.app');
assert.equal(d.projects[0].repo, 'https://github.com/x/y');

// Before the live content arrives, visitors must not see sample claims.
delete store.pf_data;
const blank = load();
for (const k of ['metrics', 'projects', 'skills', 'demos', 'courses', 'testimonials']) assert.equal(blank[k].length, 0, k);
console.log('data ok');
