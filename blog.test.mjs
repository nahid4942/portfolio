// Run: node --test blog.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import handler, { slug, body } from './api/blog.mjs';

const post = { id: '337b785e-b6db-4964-a30b-f8165f734be0', title: ': Cloud & "Local" AI?', excerpt: 'A <b> & c', content: 'Intro text.', published_at: '2026-11-16T19:11:00.000Z' };
const get = async (query, feed = { posts: [post] }) => {
  globalThis.fetch = async () => ({ json: async () => feed });
  const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(t) { this.body = t; } };
  await handler({ query }, res);
  return res;
};

test('slug is clean and ends with the id prefix', () => {
  assert.equal(slug(post), 'cloud-local-ai-337b785e');
  assert.equal(slug({ ...post, title: 'বাংলা' }), '337b785e');
});

test('headings, citations, links and escaping', () => {
  const h = body('Lead text ends.  \nCost and Economics\nBody <script>.\n\nQuoted. \nBangladesh Bank+1\n\n:::\nWhat Next?\n\nMore.\n\nSources:\nSome Doc Name\nhttps://a.com/x?a=1&b=2 (checked)');
  assert.match(h, /<h2>Cost and Economics<\/h2><p>Body &lt;script&gt;\.<\/p>/);
  assert.match(h, /<p>Bangladesh Bank\+1<\/p><h2>What Next\?<\/h2>/);
  assert.match(h, /<h2>Sources<\/h2><p>Some Doc Name<\/p><p><a href="https:\/\/a\.com\/x\?a=1&amp;b=2"/);
  assert.doesNotMatch(h, /:::/);
});

test('post page, renamed title, missing post, broken feed', async () => {
  const ok = await get({ slug: slug(post) });
  assert.equal(ok.statusCode, 200);
  assert.match(ok.body, /og:title" content=": Cloud &amp; &quot;Local&quot; AI\?"/);
  assert.match(ok.body, /17 Nov 2026/);
  const moved = await get({ slug: 'old-title-337b785e' });
  assert.deepEqual([moved.statusCode, moved.headers.Location], [302, '/blog/cloud-local-ai-337b785e']);
  assert.equal((await get({ slug: 'nope' })).statusCode, 404);
  assert.equal((await get({})).statusCode, 404);
  const down = await get({ feed: 'sitemap' }, { posts: [], error: 'quota' });
  assert.deepEqual([down.statusCode, down.headers['Cache-Control']], [502, 'no-store']);
});
