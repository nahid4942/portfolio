// Vercel function behind /blog/<slug>, /sitemap.xml and /rss.xml (see vercel.json).
// Reads the same public Apps Script feed as blog.html. If that URL changes, update it here too.
const APPS_URL = 'https://script.google.com/macros/s/AKfycbw8AZmKEtGurjbcpqe0DPgAeBfL_8t5EVOtWZMo_-jjqLBpv9IFsRHVLtcIQ-wevI_j/exec';
// Vercel sets this to the production domain, so a custom domain is picked up automatically.
const SITE = 'https://' + (process.env.VERCEL_PROJECT_PRODUCTION_URL || 'portfolio-virid-ten-no6ysfddxr.vercel.app');

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const yt = u => (String(u || '').match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/) || [])[1];
const cover = p => p.image_url || (yt(p.youtube_url) ? `https://img.youtube.com/vi/${yt(p.youtube_url)}/hqdefault.jpg` : '');
const fmt = d => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' });

// The id prefix finds the post, so old links survive a title change. Same formula as postUrl() in blog.html.
export const slug = p => (p.title + ' ' + p.id.slice(0, 8)).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-/, '');
const url = p => `${SITE}/blog/${slug(p)}`;

const linkify = t => t.split(/(https?:\/\/[^\s<>"']*[^\s<>"'.,;:!?)])/)
  .map((x, i) => i % 2 ? `<a href="${esc(x)}" target="_blank" rel="noopener">${esc(x)}</a>` : esc(x)).join('');

// Posts are plain text. A heading is a short line with no closing punctuation that has text after it.
export function body(text) {
  const lines = String(text || '').split(/\r?\n/).map(l => l.trim().replace(/^:{3,}$/, ''));
  let sources = false;
  return lines.map((l, i) => {
    if (!l) return '';
    if (/^(sources|references):?$/i.test(l)) { sources = true; return `<h2>${esc(l.replace(/:$/, ''))}</h2>`; }
    const short = /\p{L}/u.test(l) && l.length <= 80 && !/[.,:;!"”)]$/.test(l) && !/https?:\/\//.test(l);
    // A short line glued to the paragraph above but not the one below is a citation, not a heading.
    const placed = i + 1 < lines.length && (!i || !lines[i - 1] || !!lines[i + 1]);
    return !sources && short && placed ? `<h2>${esc(l)}</h2>` : `<p>${linkify(l)}</p>`;
  }).join('');
}

const page = ({ title, head = '', main }) => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>${head}
<link rel="icon" href="/logo.jpg"><link rel="alternate" type="application/rss+xml" title="Blog" href="/rss.xml">
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>
:root{--ink:#0c0c0c;--mut:#667085;--line:#e6e8ec}
*{box-sizing:border-box;margin:0}
html{-webkit-text-size-adjust:100%}
body{font-family:'Plus Jakarta Sans',system-ui,sans-serif;color:var(--ink);background:#fff;line-height:1.7;overflow-wrap:break-word}
a{color:inherit}
.nav,.foot{display:flex;align-items:center;justify-content:space-between;gap:12px;max-width:1280px;margin:auto;padding:16px max(20px,env(safe-area-inset-left))}
.nav a,.foot a{text-decoration:none}
.logo{display:flex;align-items:center;gap:8px;font-weight:800;font-size:18px}
.logo img{width:34px;height:34px;border-radius:50%;border:1px solid var(--line)}
.btn{display:inline-flex;align-items:center;min-height:44px;border-radius:8px;padding:9px 16px;font-weight:600;font-size:14px;background:var(--ink);color:#fff}
article{max-width:720px;margin:auto;padding:32px 20px 64px}
h1{font-size:clamp(28px,5vw,42px);line-height:1.15;letter-spacing:-.02em}
h2{font-size:22px;line-height:1.3;margin:36px 0 10px}
.m{color:var(--mut);font-size:14px;margin:14px 0 24px}
.cv{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;border:0;border-radius:16px;margin-bottom:28px}
article p{margin-bottom:16px;font-size:17px}
.foot{border-top:1px solid var(--line);font-size:14px}
a:focus-visible{outline:2px solid #2563eb;outline-offset:2px}
</style></head><body>
<header class="nav"><a class="logo" href="/index.html"><img src="/logo.jpg" alt="">Nahid</a><a class="btn" href="/blog.html">← All posts</a></header>
<main><article>${main}</article></main>
<footer class="foot"><a href="/index.html">Portfolio</a><a href="/rss.xml">RSS feed</a></footer>
</body></html>`;

function postPage(p) {
  const v = yt(p.youtube_url), img = cover(p), t = esc(p.title), d = esc(p.excerpt);
  return page({
    title: p.title,
    head: `
<meta name="description" content="${d}"><link rel="canonical" href="${url(p)}">
<meta property="og:type" content="article"><meta property="og:title" content="${t}"><meta property="og:description" content="${d}">
<meta property="og:url" content="${url(p)}"><meta property="og:image" content="${esc(img || SITE + '/logo.jpg')}">
<meta name="twitter:card" content="${img ? 'summary_large_image' : 'summary'}">`,
    main: `<h1>${t}</h1><div class="m">${esc(p.author || 'Nahid')} • ${fmt(p.published_at)}${p.category ? ' • ' + esc(p.category) : ''}</div>`
      + (v ? `<iframe class="cv" src="https://www.youtube-nocookie.com/embed/${v}" title="${t}" allowfullscreen></iframe>`
        : img ? `<img class="cv" src="${esc(img)}" alt="">` : '')
      + body(p.content || p.excerpt),
  });
}

const sitemap = posts => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url><loc>${SITE}/</loc></url>
<url><loc>${SITE}/blog.html</loc></url>
${posts.map(p => `<url><loc>${url(p)}</loc><lastmod>${new Date(p.published_at).toISOString()}</lastmod></url>`).join('\n')}
</urlset>`;

const rss = posts => `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>Nahid · Blog</title><link>${SITE}/blog.html</link><description>Notes on code, data and the decisions they support</description>
${posts.map(p => `<item><title>${esc(p.title)}</title><link>${url(p)}</link><guid isPermaLink="false">${esc(p.id)}</guid><pubDate>${new Date(p.published_at).toUTCString()}</pubDate><description>${esc(p.excerpt)}</description></item>`).join('\n')}
</channel></rss>`;

export default async function handler(req, res) {
  const send = (status, type, text, cache = 'no-store') => {
    res.statusCode = status;
    res.setHeader('Content-Type', type + '; charset=utf-8');
    res.setHeader('Cache-Control', cache);
    res.end(text);
  };
  // Vercel's CDN answers from cache; new posts and edits show up within about 5 minutes.
  const CACHE = 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400';
  let posts;
  try {
    const d = await fetch(APPS_URL).then(r => r.json());
    if (d.error) throw new Error(d.error);
    posts = d.posts;
  } catch (e) {
    console.error('Blog feed failed:', e);
    return send(502, 'text/html', page({ title: 'Blog unavailable', main: '<h1>The blog is not loading right now</h1><p>Please try again in a minute.</p>' }));
  }
  const { feed, slug: asked = '' } = req.query;
  if (feed === 'sitemap') return send(200, 'application/xml', sitemap(posts), CACHE);
  if (feed === 'rss') return send(200, 'application/rss+xml', rss(posts), CACHE);

  const p = posts.find(x => x.id.slice(0, 8) === String(asked).slice(-8));
  if (!p) return send(404, 'text/html', page({ title: 'Post not found', main: '<h1>Post not found</h1><p>It may have been removed. <a href="/blog.html">See all posts</a></p>' }));
  if (asked !== slug(p)) {
    res.setHeader('Location', '/blog/' + slug(p));
    return send(302, 'text/plain', 'Moved');
  }
  return send(200, 'text/html', postPage(p), CACHE);
}
