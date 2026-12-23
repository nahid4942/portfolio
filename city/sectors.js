/* Portfolio data -> city sectors.
   Every enabled section in the admin "Sections" list becomes a district, and every
   entry in it becomes a building. New entries/sections added in the admin panel
   therefore show up in the city automatically on the next visit. */

/* Building styles a sector can use. Admin can override per section (section.city). */
export const STYLES = ['office', 'glass', 'tower', 'shop', 'house'];

const PALETTE = {
  hq: '#e8483b', metrics: '#f2a61f', philosophy: '#7c5cff', projects: '#2f7de1', demos: '#ef5a3c',
  github: '#24292f', competitive: '#1f9d55', research: '#0ea5a4', data: '#8b5cf6', skills: '#f59e0b',
  testimonials: '#ec4899', courses: '#3b82f6'
};
const DEFAULT_STYLE = {
  metrics: 'tower', projects: 'office', demos: 'shop', github: 'glass', competitive: 'tower',
  research: 'tower', data: 'glass', skills: 'office', testimonials: 'house', courses: 'house', philosophy: 'office'
};
const NICE = {
  metrics: 'Analytics District', projects: 'Project Avenue', demos: 'Demo Market', github: 'GitHub District',
  competitive: 'Arena Quarter', research: 'Research Park', data: 'Data Docks', skills: 'Skill Row',
  testimonials: 'Testimonial Heights', courses: 'Campus', philosophy: 'Philosophy Square'
};
const EXTRA = ['#e11d48', '#0891b2', '#65a30d', '#c026d3', '#ea580c', '#4f46e5', '#0d9488', '#ca8a04'];

const list = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean);
const okUrl = u => /^(https?:|mailto:)/i.test(u || '') ? u : '';
const link = (label, url) => okUrl(url) ? [label, url] : null;
const clean = a => a.filter(Boolean);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = n => n >= 1000 ? (n / 1000).toFixed(n >= 1e4 ? 0 : 1) + 'k' : String(n);

/* ---- network helpers (all public APIs, called from the visitor's browser) ---- */
function getJSON(url, ms = 7000) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  return fetch(url, { signal: c.signal }).then(r => { if (!r.ok) throw Object.assign(new Error(r.status), { status: r.status }); return r.json(); })
    .finally(() => clearTimeout(t));
}
async function pool(items, n, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) { const k = i++; try { out[k] = await fn(items[k]); } catch (e) { out[k] = null; } }
  }));
  return out;
}
const cacheGet = (k, ttl) => { try { const c = JSON.parse(localStorage.getItem(k)); if (c && Date.now() - c.t < ttl) return c.v; } catch (e) {} return null; };
const cacheSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify({ t: Date.now(), v })); } catch (e) {} };

/* Commit count of a repo from one request: ask for 1 commit per page and read the
   last page number from the Link header. */
async function commitCount(full) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 7000);
  try {
    const r = await fetch(`https://api.github.com/repos/${full}/commits?per_page=1`, { signal: c.signal });
    if (r.status === 409) return 0; // empty repository
    if (!r.ok) throw new Error(r.status);
    const m = (r.headers.get('Link') || '').match(/[?&]page=(\d+)>;\s*rel="last"/);
    return m ? +m[1] : (await r.json()).length;
  } finally { clearTimeout(t); }
}

export async function loadGitHub(user, onProgress) {
  const key = 'city_gh_' + user.toLowerCase();
  const hit = cacheGet(key, 6 * 3600e3);
  if (hit) return hit;
  const u = encodeURIComponent(user);
  const [profile, repos] = await Promise.all([
    getJSON(`https://api.github.com/users/${u}`),
    getJSON(`https://api.github.com/users/${u}/repos?per_page=100&sort=pushed`)
  ]);
  const own = repos.filter(r => !r.fork).slice(0, 40);
  let done = 0;
  const counts = await pool(own, 6, async r => { const c = await commitCount(r.full_name); onProgress && onProgress(++done, own.length); return c; });
  const out = {
    profile: { login: profile.login, name: profile.name, bio: profile.bio, followers: profile.followers, following: profile.following, public_repos: profile.public_repos, html_url: profile.html_url, avatar_url: profile.avatar_url },
    repos: own.map((r, i) => ({
      name: r.name, desc: r.description, url: r.html_url, home: r.homepage, lang: r.language, stars: r.stargazers_count,
      forks: r.forks_count, size: r.size, pushed: r.pushed_at, created: r.created_at, topics: r.topics || [], commits: counts[i]
    }))
  };
  // Only cache when commit counts came through (not rate limited).
  if (out.repos.every(r => r.commits != null)) cacheSet(key, out);
  return out;
}

async function loadCF(h) {
  const [i, st] = await Promise.all([
    getJSON(`https://codeforces.com/api/user.info?handles=${encodeURIComponent(h)}`),
    getJSON(`https://codeforces.com/api/user.status?handle=${encodeURIComponent(h)}&from=1&count=200`).catch(() => ({ result: [] }))
  ]);
  const x = i.result[0], solved = new Set((st.result || []).filter(s => s.verdict === 'OK').map(s => s.problem.contestId + s.problem.index));
  return { rating: x.rating, maxRating: x.maxRating, rank: x.rank, maxRank: x.maxRank, recentSolved: solved.size };
}
async function loadLC(u) {
  const s = await getJSON(`https://leetcode-stats-api.herokuapp.com/${encodeURIComponent(u)}`);
  if (s.status && s.status !== 'success') throw new Error('lc');
  return s;
}

/* ---- section -> sector builders ---- */
const B = {
  metrics: D => D.metrics.map(m => ({
    title: m.label, sign: m.value, sub: m.sub, stats: [[m.value, m.label]], body: m.sub,
    floors: 4 + (parseFloat(String(m.value).replace(/[^\d.]/g, '')) ? clamp(Math.round(Math.log2(parseFloat(String(m.value).replace(/[^\d.]/g, '')) + 1) * 2), 2, 14) : 4)
  })),
  philosophy: D => D.site.philosophy ? [{ title: 'Personal Philosophy', sign: 'PHILOSOPHY', sub: D.site.name, body: D.site.philosophy, floors: 5, style: 'tower' }] : [],
  projects: D => D.projects.map(p => {
    const st = list(p.stack);
    return {
      title: p.title, sign: p.title, sub: p.category, image: p.thumb, tags: st, floors: clamp(3 + st.length * 2, 3, 16),
      body: [p.problem && 'Situation & task: ' + p.problem, p.action && 'Action: ' + p.action].filter(Boolean).join('\n\n'),
      stats: clean([p.impact && ['Outcome', p.impact], st.length && [st.length, 'technologies']]),
      highlight: p.impact, links: clean([link('Live demo', p.demo), link('GitHub repo', p.repo)])
    };
  }),
  demos: D => D.demos.map(d => ({
    title: d.title, sign: d.title, sub: d.type, image: d.thumb, floors: d.status ? 2 : 1,
    stats: clean([d.type && [d.type, 'platform'], d.status && ['● ' + d.status, 'status']]),
    links: clean([link('Live site', d.live), link('See demo', d.demo || d.url)])
  })),
  research: D => D.research.map(r => ({
    title: r.title, sign: r.meta || 'LAB', sub: r.meta, body: r.desc, floors: 6 + (r.paper ? 3 : 0) + (r.youtube ? 2 : 0),
    stats: clean([r.paper && ['Paper', 'published'], r.youtube && ['Video', 'talk']]),
    links: clean([link('Read paper', r.paper), link('Watch video', r.youtube)])
  })),
  data: D => D.data.filter(x => x.file || x.link).map(x => ({
    title: x.title, sign: x.title, sub: x.tag, body: x.desc, floors: 3, stats: clean([x.tag && [x.tag, 'dataset']]),
    links: clean([link('Download data', x.link), okUrl(x.file) && /^https?:/.test(x.file) ? ['Download file', x.file] : null])
  })),
  skills: D => D.skills.map(s => {
    const t = list(s.tags);
    return { title: s.cat, sign: s.cat, sub: t.length + ' skills', tags: t, floors: clamp(2 + t.length, 2, 14), stats: [[t.length, 'skills']] };
  }),
  testimonials: D => D.testimonials.map(t => ({
    title: t.name, sign: t.name, sub: [t.role, t.company].filter(Boolean).join(' · '), body: '“' + t.quote + '”', image: t.photo,
    floors: 2, stats: [['★'.repeat(clamp(t.rating | 0, 0, 5)) || '—', 'rating']]
  })),
  courses: D => D.courses.map(c => ({
    title: c.title, sign: c.kind || 'COURSE', sub: [c.kind, c.date].filter(Boolean).join(' · '), floors: c.kind === 'Certification' ? 2 : 1,
    style: c.kind === 'Award' ? 'shop' : null, stats: clean([c.kind && [c.kind, 'type'], c.date && [c.date, 'year']]),
    links: clean([link('Verify', c.url)])
  })),
  github: (D, X) => {
    const S = D.site, user = ghUser(S); if (!user) return [];
    const g = X.github, url = 'https://github.com/' + user;
    if (!g) return [{ title: user, sign: 'GITHUB', sub: 'GitHub profile', floors: 8, style: 'tower', body: 'Live repository data could not be loaded right now.', links: [['Open GitHub', url]] }];
    const p = g.profile, stars = g.repos.reduce((a, r) => a + (r.stars || 0), 0);
    const langs = {}; g.repos.forEach(r => r.lang && (langs[r.lang] = (langs[r.lang] || 0) + 1));
    const hq = {
      title: p.name || p.login, sign: 'GITHUB', sub: '@' + p.login + ' · GitHub HQ', style: 'tower', body: p.bio || 'GitHub profile headquarters.',
      floors: clamp(6 + Math.round(Math.log2(p.public_repos + 1) * 2), 8, 22), image: p.avatar_url,
      stats: [[p.public_repos, 'public repos'], [fmt(stars), 'total stars'], [p.followers, 'followers']],
      tags: Object.entries(langs).sort((a, b) => b[1] - a[1]).slice(0, 6).map(x => x[0]), links: [['Open GitHub profile', p.html_url || url]]
    };
    const repos = [...g.repos].sort((a, b) => (b.commits ?? -1) - (a.commits ?? -1) || b.size - a.size).map(r => {
      const c = r.commits;
      // Height follows commit count (log scale so one huge repo doesn't dwarf the rest).
      const floors = c != null ? clamp(1 + Math.round(Math.log2(c + 1) * 1.9), 1, 24) : clamp(Math.round(Math.log2(r.size + 2)), 1, 12);
      return {
        title: r.name, sign: r.name, sub: [r.lang, c != null ? c + ' commits' : null].filter(Boolean).join(' · '), body: r.desc || 'No description.',
        floors, tags: [r.lang, ...(r.topics || [])].filter(Boolean).slice(0, 7),
        stats: clean([[c != null ? fmt(c) : '?', 'commits'], ['★ ' + r.stars, 'stars'], [r.forks, 'forks'], r.pushed && [new Date(r.pushed).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }), 'last push']]),
        links: clean([link('Open repository', r.url), link('Homepage', r.home)])
      };
    });
    return [hq, ...repos];
  },
  competitive: (D, X) => {
    const S = D.site, out = [];
    if (S.cfUser) {
      const c = X.cf, url = 'https://codeforces.com/profile/' + encodeURIComponent(S.cfUser);
      out.push(c ? {
        title: 'Codeforces', sign: 'CODEFORCES', sub: '@' + S.cfUser + ' · ' + (c.rank || 'unrated'), floors: clamp(Math.round((c.maxRating || 800) / 120), 4, 24),
        stats: [[c.rating ?? 'Unrated', 'rating'], [c.maxRating ?? '—', 'peak rating'], [c.maxRank || '—', 'peak rank']], links: [['Open Codeforces', url]]
      } : { title: 'Codeforces', sign: 'CODEFORCES', sub: '@' + S.cfUser, floors: 6, body: 'Live stats are unavailable right now.', links: [['Open Codeforces', url]] });
    }
    if (S.lcUser) {
      const l = X.lc, url = 'https://leetcode.com/u/' + encodeURIComponent(S.lcUser);
      out.push(l ? {
        title: 'LeetCode', sign: 'LEETCODE', sub: '@' + S.lcUser, floors: clamp(Math.round(l.totalSolved / 25), 3, 24),
        stats: [[l.totalSolved, 'solved'], [l.easySolved, 'easy'], [l.mediumSolved, 'medium'], [l.hardSolved, 'hard']], links: [['Open LeetCode', url]]
      } : { title: 'LeetCode', sign: 'LEETCODE', sub: '@' + S.lcUser, floors: 6, body: 'Live stats are unavailable right now.', links: [['Open LeetCode', url]] });
    }
    return out;
  }
};

/* Custom admin sections: "Title | Description | Link" lines become buildings;
   a section with only text becomes a single building. */
function custom(s) {
  const lines = String(s.items || '').split('\n').map(l => l.split('|').map(x => x.trim())).filter(a => a[0]);
  if (lines.length) return lines.map(a => ({ title: a[0], sign: a[0], sub: s.name, body: a[1] || '', floors: 3 + Math.min(6, (a[1] || '').length / 40 | 0), links: clean([link('Open', a[2])]) }));
  if (s.body || s.image) return [{ title: s.name, sign: s.name, sub: 'Section', body: s.body, image: s.image, floors: 5, links: clean([link(s.btnText || 'Open', s.btnUrl)]) }];
  return [];
}

export const ghUser = S => (S.ghUser || '').trim() || ((S.github || '').match(/github\.com\/([\w-]+)/i) || [])[1] || '';

/* Fetch everything the city needs from live APIs (with graceful fallbacks). */
export async function loadExternal(D, status) {
  const S = D.site, X = {}, on = id => D.order.some(s => s.id === id && s.on), jobs = [];
  const u = ghUser(S);
  if (u && on('github')) jobs.push(loadGitHub(u, (a, b) => status(`Counting commits… ${a}/${b} repositories`)).then(v => X.github = v).catch(() => {}));
  if (on('competitive') && S.cfUser) jobs.push(loadCF(S.cfUser.trim()).then(v => X.cf = v).catch(() => {}));
  if (on('competitive') && S.lcUser) jobs.push(loadLC(S.lcUser.trim()).then(v => X.lc = v).catch(() => {}));
  await Promise.race([Promise.all(jobs), new Promise(r => setTimeout(r, 15000))]);
  return X;
}

export function buildSectors(D, X) {
  const S = D.site, sectors = [];
  // Downtown: always present, holds the owner's HQ and the always-on pages.
  const hq = [{
    title: S.name, sign: (S.name || 'HQ').split(' ')[0], sub: S.title, style: 'tower', floors: 14, image: S.photo,
    body: S.sub, stats: [[S.status === 'busy' ? '🔴 Busy' : '🟢 Available', 'status']],
    links: clean([S.email && ['Email', 'mailto:' + S.email], link('LinkedIn', S.linkedin), link('GitHub', S.github), S.resume && /^https?:/.test(S.resume) ? ['Resume', S.resume] : null])
  }, {
    title: 'Blog', sign: 'BLOG', sub: 'Writing & notes', style: 'shop', floors: 2, body: 'Articles, notes and stories. Open the blog to read the latest posts.', links: [['Read the blog', 'blog.html']]
  }, {
    title: 'Portfolio', sign: 'PORTFOLIO', sub: 'Classic 2D version', style: 'office', floors: 4, body: 'Prefer scrolling? The full portfolio page has every section in one place.', links: [['Open portfolio', 'index.html']]
  }, {
    title: 'Contact', sign: 'CONTACT', sub: 'Get in touch', style: 'house', floors: 2, body: 'Want to work together? Reach out through any of these channels.',
    links: clean([S.email && ['Email ' + S.email, 'mailto:' + S.email], link('LinkedIn', S.linkedin), link('GitHub', S.github)])
  }];
  sectors.push({ id: 'hq', name: 'Downtown', color: PALETTE.hq, style: 'tower', items: hq });
  // Service Center: not portfolio content, but what the car needs (fuel, coffee, a garage to swap cars).
  sectors.push({ id: 'services', name: 'Service Center', color: '#0ea5e9', style: 'shop', service: true, items: [
    { title: 'Fuel Station', service: 'fuel' }, { title: 'Drive-thru Café', service: 'cafe' }, { title: 'My Garage', service: 'garage' },
    { title: `${String(S.name || 'My').split(' ')[0]}'s Workspace Café`, service: 'workspace' }] });

  let k = 0;
  for (const s of D.order) {
    if (!s.on) continue;
    const items = s.custom ? custom(s) : B[s.id] ? B[s.id](D, X) : [];
    if (!items.length) continue;
    const color = /^#[0-9a-f]{6}$/i.test(s.color || '') ? s.color : PALETTE[s.id] || EXTRA[k++ % EXTRA.length];
    const style = STYLES.includes(s.city) ? s.city : DEFAULT_STYLE[s.id] || 'shop';
    sectors.push({ id: s.id, name: NICE[s.id] && !s.custom ? NICE[s.id] : s.name + ' District', short: s.name, color, style, items });
  }
  // Market Street: landmark buildings and the burger restaurant.
  sectors.push({ id: 'town', name: 'Market Street', color: '#d9a300', style: 'shop', items: [['City Hospital', 'hospital'], ['Bank', 'bank'], ['Super Market', 'market'], ['Hotel', 'hotel'],
    ['Barber Shop', 'barber'], ['Flower Shop', 'flowers'], ['Burger Restaurant', 'burgers'], ['Police Station', 'police']].map(([title, place]) => ({ title, place })) });
  // Maple Residences: blocks of flats and pairs of family houses (no portfolio content).
  sectors.push({ id: 'homes', name: 'Maple Residences', color: '#0f766e', style: 'house', blocks: 3,
    items: ['Maple Court', 'Rose Cottages', 'Lake View Flats', 'Palm Houses', 'Green Heights', 'Lily Cottages', 'Sunset Flats', 'Cedar Houses', 'River Side', 'Olive Cottages', 'Sky Gardens', 'Fern Houses']
      .map((title, i) => ({ title, home: i % 2 ? 'houses' : 'flats' })) });
  // Agent District: 8 blocks. Block 1 has the four offices, block 2 two large halls; the rest are fenced plots.
  sectors.push({ id: 'agents', name: 'Agent District', color: '#4f46e5', style: 'office', blocks: 8, reserve: true,
    items: [['Code Lab', 'code'], ['Data Observatory', 'data'], ['Design Studio', 'design'], ['Research Library', 'research']].map(([title, place]) => ({ title, place }))
      .concat([{ title: 'BackpackerGo Office', place: 'bpgo', hall: 1 }, { title: 'Analytics Studio', place: 'studio', hall: -1 }]) });
  sectors.forEach(sec => sec.items.forEach((it, i) => {
    it.id = sec.id + ':' + i; it.sector = sec;
    it.style = (STYLES.includes(sec.style) && sec.id !== 'hq' && !it.style) ? sec.style : (it.style || sec.style);
    it.floors = clamp(Math.round(it.floors || 3), 1, 26);
    if (it.style === 'house') it.floors = Math.min(it.floors, 2);
    if (it.style === 'shop') it.floors = Math.min(it.floors, 2);
    it.stats = it.stats || []; it.tags = it.tags || []; it.links = it.links || [];
  }));
  return sectors;
}
