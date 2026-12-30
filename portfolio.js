let D=load(),S=D.site;const A=['','★','★★','★★★','★★★★','★★★★★'];
const ini=n=>esc((n||'?').trim()[0]||'?').toUpperCase();
const av=(u,n)=>`<span class="av" style="${u?`background-image:url('${esc(safe(u))}')`:''}">${u?'':ini(n)}</span>`;
const R={
metrics:()=>D.metrics.length&&`<div class="g g3" id="analytics">${D.metrics.map(m=>`<div class="card m"><b>${esc(m.value)}</b><span>${esc(m.label)}</span><p>${esc(m.sub)}</p></div>`).join('')}</div>`,
philosophy:()=>S.philosophy&&`<div class="card phil" id="about"><h2>Philosophy</h2><p>${esc(S.philosophy)}</p></div>`,
projects:()=>D.projects.length&&`<div id="projects"><h2 style="padding:8px 4px 0">Featured projects</h2><div class="g g2">${D.projects.map(p=>`<article class="card proj"><div class="th" style="${p.thumb?`background-image:url('${esc(safe(p.thumb))}')`:''}"></div><span class="pill">${esc(p.category)}</span><h3>${esc(p.title)}</h3><dl><dt>Situation &amp; Task</dt><dd>${esc(p.problem)}</dd><dt>Tech stack</dt><dd class="tg">${tags(p.stack).map(t=>`<span class="pill">${esc(t)}</span>`).join('')}</dd><dt>Action</dt><dd>${esc(p.action)}</dd></dl>${p.impact?`<div class="imp">Outcome: ${esc(p.impact)}</div>`:''}<div class="tg" style="margin-top:14px">${p.demo?`<a class="btn d" href="${esc(safe(p.demo))}" target="_blank" rel="noopener">Live demo</a>`:''}${p.repo?`<a class="btn" href="${esc(safe(p.repo))}" target="_blank" rel="noopener">GitHub</a>`:''}</div></article>`).join('')}</div></div>`,
demos:()=>D.demos.length&&`<div><h2 style="padding:8px 4px 0">Live demos &amp; artifacts</h2><div class="g g3">${D.demos.map(d=>{const live=d.live,demo=d.demo||d.url;return`<article class="card dm"><div class="im" style="${d.thumb?`background-image:url('${esc(safe(d.thumb))}')`:''}"><span class="pill">${esc(d.type)}</span>${d.status?`<span class="pill l">● ${esc(d.status)}</span>`:''}</div><div class="bd"><h3>${esc(d.title)}</h3><div class="acts">${live?`<a class="btn d" href="${esc(safe(live))}" target="_blank" rel="noopener">Live Site</a>`:''}${demo?`<a class="btn" href="${esc(safe(demo))}" target="_blank" rel="noopener">See Demo</a>`:''}</div></div></article>`}).join('')}</div></div>`,
research:()=>D.research.length&&`<div id="research"><h2 style="padding:8px 4px 0">Research</h2><div class="g g2">${D.research.map(r=>{const id=ytId(r.youtube);return`<article class="card rs">${id?`<div class="vid"><iframe src="https://www.youtube-nocookie.com/embed/${id}" title="${esc(r.title)}" loading="lazy" allow="accelerometer; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`:''}${r.meta?`<span class="pill">${esc(r.meta)}</span>`:''}<h3>${esc(r.title)}</h3>${r.desc?`<p>${esc(r.desc)}</p>`:''}${r.paper?`<div class="acts"><a class="btn d" href="${esc(safe(r.paper))}" target="_blank" rel="noopener">Read Paper ↗</a></div>`:''}</article>`}).join('')}</div></div>`,
data:()=>{const L=D.data.filter(x=>x.file||x.link);return L.length&&`<div id="data"><h2 style="padding:8px 4px 0">Data</h2><div class="g g3">${L.map(x=>`<article class="card dt">${x.tag?`<span class="pill">${esc(x.tag)}</span>`:''}<h3>${esc(x.title)}</h3>${x.desc?`<p>${esc(x.desc)}</p>`:''}<a class="btn d" href="${esc(safe(x.file||x.link))}" download="${esc(slug(x.title))}.csv" target="_blank" rel="noopener">⬇ Download Data</a></article>`).join('')}</div></div>`},
github:()=>S.ghUser&&`<div id="github"><h2 style="padding:8px 4px 0">GitHub activity</h2><div class="card gh" id="ghbox"><p class="hint">Loading…</p></div></div>`,
competitive:()=>(S.cfUser||S.lcUser)&&`<div id="competitive"><h2 style="padding:8px 4px 0">Competitive programming</h2><div class="g ${S.cfUser&&S.lcUser?'g2':''}">${S.cfUser?`<div class="card gh"><span class="pill">Codeforces</span><div id="cfbox"><p class="hint">Loading…</p></div></div>`:''}${S.lcUser?`<div class="card gh"><span class="pill">LeetCode</span><div id="lcbox"><p class="hint">Loading…</p></div></div>`:''}</div></div>`,
skills:()=>D.skills.length&&`<div id="skills"><h2 style="padding:8px 4px 0">Skills</h2><div class="g g2">${D.skills.map(s=>`<div class="card"><h3 style="font-size:17px;margin-bottom:12px">${esc(s.cat)}</h3><div class="tg">${tags(s.tags).map(t=>`<span class="pill">${esc(t)}</span>`).join('')}</div></div>`).join('')}</div></div>`,
testimonials:()=>D.testimonials.length&&D.testimonials.map(t=>`<div class="card q"><span class="star">${A[Math.min(5,Math.max(0,t.rating|0))]}</span><p>“${esc(t.quote)}”</p><div class="by">${av(t.photo,t.name)}<div><b>${esc(t.name)}</b><small>${esc(t.role)}${t.company?' · '+esc(t.company):''}</small></div></div></div>`).join(''),
courses:()=>D.courses.length&&`<div class="card"><h2>Coursework, certifications &amp; awards</h2>${D.courses.map(c=>`<div class="cl"><span>${c.url?`<a href="${esc(safe(c.url))}" target="_blank" rel="noopener"><b>${esc(c.title)} ↗</b></a>`:`<b>${esc(c.title)}</b>`}<br><small>${esc(c.kind)}</small></span><small>${esc(c.date)}</small></div>`).join('')}</div>`};


/* GitHub + Codeforces + LeetCode live stats (public APIs, fetched in the visitor's browser) */
const J=u=>fetch(u).then(r=>{if(!r.ok)throw new Error(r.status);return r.json()});
const memo={},once=(k,f)=>memo[k]||(memo[k]=f());
const ago=t=>{const s=(Date.now()-t)/1e3;return s<3600?Math.max(1,s/60|0)+' min ago':s<86400?(s/3600|0)+' h ago':s<2592e3?(s/86400|0)+' days ago':new Date(t).toLocaleDateString()};
const stat=(v,l)=>`<div class="stt"><b>${esc(v)}</b><span>${esc(l)}</span></div>`;
const encU=u=>encodeURIComponent(String(u||'').trim());
const loadErr=(el,url,name)=>{el.innerHTML=`<p class="hint">Live stats are unavailable right now.</p><a class="btn" href="${esc(safe(url))}" target="_blank" rel="noopener">Open ${esc(name)} ↗</a>`};
async function hydGH(){const raw=(S.ghUser||'').trim(),el=document.getElementById('ghbox');if(!raw||!el)return;const u=encU(raw),url='https://github.com/'+u;
 try{const [p,rp,ev]=await once('gh'+u,()=>Promise.all([J(`https://api.github.com/users/${u}`),J(`https://api.github.com/users/${u}/repos?per_page=100&sort=pushed`),J(`https://api.github.com/users/${u}/events/public?per_page=100`).catch(()=>[])]));
  const own=rp.filter(r=>!r.fork),stars=own.reduce((a,r)=>a+r.stargazers_count,0),top=[...own].sort((a,b)=>b.stargazers_count-a.stargazers_count)[0];
  const lg={};own.forEach(r=>{if(r.language)lg[r.language]=(lg[r.language]||0)+1});const langs=Object.entries(lg).sort((a,b)=>b[1]-a[1]).slice(0,5).map(x=>x[0]);
  const last=rp[0],pe=ev.find(e=>e.type==='PushEvent'),msg=pe&&pe.payload&&pe.payload.commits&&pe.payload.commits.length?pe.payload.commits[pe.payload.commits.length-1].message.split('\n')[0]:'';
  const when=pe?new Date(pe.created_at).getTime():last?new Date(last.pushed_at).getTime():0,repo=pe?pe.repo.name.split('/').pop():last?last.name:'';
  el.innerHTML=`<div class="stg">${stat(p.public_repos,'Public repos')}${stat(stars,'Total stars')}${stat(p.followers,'Followers')}${top&&top.stargazers_count?stat('★ '+top.stargazers_count,'Peak repo: '+top.name):''}</div>
  ${when?`<div class="lp"><span class="pill">Latest push</span><b>${esc(repo)}</b>${msg?`<span class="mut">“${esc(msg.slice(0,90))}”</span>`:''}<small>${ago(when)}</small></div>`:''}
  ${langs.length?`<div class="tg">${langs.map(l=>`<span class="pill">${esc(l)}</span>`).join('')}</div>`:''}
  <div class="chart"><img src="https://ghchart.rshah.org/${u}" alt="GitHub contribution graph" loading="lazy" onerror="this.parentNode.hidden=true"></div>
  <a class="btn" href="${esc(url)}" target="_blank" rel="noopener">View GitHub ↗</a>`}
 catch(e){loadErr(el,url,'GitHub')}}
async function hydCF(){const raw=(S.cfUser||'').trim(),el=document.getElementById('cfbox');if(!raw||!el)return;const u=encU(raw),url='https://codeforces.com/profile/'+u;
 try{const [i,st]=await once('cf'+u,()=>Promise.all([J(`https://codeforces.com/api/user.info?handles=${u}`),J(`https://codeforces.com/api/user.status?handle=${u}&from=1&count=50`).catch(()=>({result:[]}))]));
  const x=i.result[0],ok=(st.result||[]).find(s=>s.verdict==='OK'),last=(st.result||[])[0];
  el.innerHTML=`<div class="stg">${stat(x.rating??'Unrated','Current rating')}${stat(x.maxRating??'—','Peak rating')}${stat(x.rank||'—','Rank')}${stat(x.maxRank||'—','Peak rank')}</div>
  ${last?`<div class="lp"><span class="pill">Latest submission</span><b>${esc(last.problem.name)}</b><span class="mut">${esc((last.verdict||'').replace(/_/g,' ').toLowerCase())}</span><small>${ago(last.creationTimeSeconds*1e3)}</small></div>`:''}
  ${ok&&ok!==last?`<div class="lp"><span class="pill">Latest solved</span><b>${esc(ok.problem.name)}</b><small>${ago(ok.creationTimeSeconds*1e3)}</small></div>`:''}
  <a class="btn" href="${esc(url)}" target="_blank" rel="noopener">View Codeforces ↗</a>`}
 catch(e){loadErr(el,url,'Codeforces')}}
async function hydLC(){const raw=(S.lcUser||'').trim(),el=document.getElementById('lcbox');if(!raw||!el)return;const u=encU(raw),url='https://leetcode.com/u/'+u;
 try{const [s,c,ac]=await once('lc'+u,()=>Promise.all([J(`https://leetcode-stats-api.herokuapp.com/${u}`),J(`https://alfa-leetcode-api.onrender.com/${u}/contest`).catch(()=>null),J(`https://alfa-leetcode-api.onrender.com/${u}/acSubmission?limit=1`).catch(()=>null)]));
  if(s.status&&s.status!=='success')throw 0;
  const hist=(c&&c.contestParticipation||[]).map(h=>h.rating).filter(Number.isFinite),peak=hist.length?Math.round(Math.max(...hist)):null,cur=c&&c.contestRating?Math.round(c.contestRating):null;
  const sub=ac&&ac.submission&&ac.submission[0];
  el.innerHTML=`<div class="stg">${stat(s.totalSolved,'Problems solved')}${stat(s.hardSolved,'Hard')}${cur?stat(cur,'Contest rating'):stat(s.mediumSolved,'Medium')}${peak?stat(peak,'Peak contest rating'):stat(s.easySolved,'Easy')}</div>
  ${sub?`<div class="lp"><span class="pill">Latest accepted</span><b>${esc(sub.title)}</b>${sub.timestamp?`<small>${ago(sub.timestamp*1e3)}</small>`:''}</div>`:''}
  <a class="btn" href="${esc(url)}" target="_blank" rel="noopener">View LeetCode ↗</a>`}
 catch(e){loadErr(el,url,'LeetCode')}}
const hyd=()=>{hydGH();hydCF();hydLC()};

/* Custom sections added from the admin panel */
const cust=s=>{
 const items=String(s.items||'').split('\n').map(l=>l.split('|').map(x=>x.trim())).filter(a=>a[0]);
 const sp=s.layout==='split'&&s.image;
 const main=(s.body||s.image||s.btnText&&s.btnUrl)?`<div class="card cs ${sp?'split':''}" id="${esc(s.id)}">${s.image?`<div class="th" style="background-image:url('${esc(safe(s.image))}')"></div>`:''}<div class="cb"><h2>${esc(s.name)}</h2>${s.body?`<p class="cbody">${esc(s.body)}</p>`:''}${s.btnText&&s.btnUrl?`<a class="btn d" href="${esc(safe(s.btnUrl))}" target="_blank" rel="noopener">${esc(s.btnText)}</a>`:''}</div></div>`:`<h2 id="${esc(s.id)}" style="padding:8px 4px 0">${esc(s.name)}</h2>`;
 const cards=items.length?`<div class="g g3">${items.map(a=>{const inner=`<h3>${esc(a[0])}</h3>${a[1]?`<p>${esc(a[1])}</p>`:''}${a[2]?'<span class="go">Open ↗</span>':''}`;return a[2]?`<a class="card ci" href="${esc(safe(a[2]))}" target="_blank" rel="noopener">${inner}</a>`:`<div class="card ci">${inner}</div>`}).join('')}</div>`:'';
 return main+cards};

const section=s=>{const h=s.custom?cust(s):R[s.id]&&R[s.id]();if(!h)return'';const c=hex(s.color);return`<section class="sec"${c?` data-hl style="--hl:${c}"`:''}>${h}</section>`};

function draw(){const busy=S.status==='busy';
document.title=S.name+' · Portfolio';
const $app=document.getElementById('app');
$app.innerHTML=`<header class="card nav">${av(S.photo||'logo.jpg',S.name)}<b>${esc(S.name)}</b><span class="pill st ${busy?'busy':''}">${busy?'🔴 Busy / Working':'🟢 Available for Internships / Roles'}</span><nav><a href="#projects">Projects</a><a href="#analytics">Analytics</a><a href="#skills">Skills</a><a href="#about">About</a><a href="blog.html">Blog</a><a href="city.html">3D City</a><a href="#contact">Contact</a></nav></header>
<section class="card hero"><p class="sub" style="margin:0 0 18px;font-weight:600;color:var(--ink)">${esc(S.title)}</p><h1>Bridging Code, Analytics, &amp; Business Strategy.</h1><p class="sub">${esc(S.sub)}</p><div class="row"><a class="btn d" href="#projects">View Projects</a><a class="btn" href="city.html">Explore the 3D City</a><a class="btn" href="#contact">Contact Me</a></div></section>`
+D.order.filter(s=>s.on).map(section).join('')
+`<footer class="card ct" id="contact"><h2>Get in touch</h2><div class="row">${S.email?`<a class="btn d" href="mailto:${esc(S.email)}">✉ Email</a>`:''}<a class="btn" href="${esc(safe(S.linkedin))}" target="_blank" rel="noopener">LinkedIn</a><a class="btn" href="${esc(safe(S.github))}" target="_blank" rel="noopener">GitHub</a><a class="btn" href="blog.html">Read my blog</a>${S.resume?`<a class="btn" href="${esc(safe(S.resume))}" download="resume.pdf">Resume PDF</a>`:''}</div><p class="cp"><span id="hx">©</span> ${new Date().getFullYear()} ${esc(S.name)}. All rights reserved.</p></footer>`;
$app.querySelectorAll('a[href^="#"]').forEach(a=>{if(!document.getElementById(a.getAttribute('href').slice(1)))a.remove()});
(()=>{let n=0,t;document.getElementById('hx').onclick=()=>{n++;clearTimeout(t);t=setTimeout(()=>n=0,900);if(n>=3)location.href='portfolioadmin.html'}})();hyd();}
draw();fetchRemote().then(d=>{if(d){D=d;S=D.site;draw()}});