/* Auth + storage: shared Apps Script backend (site-backend.gs). APPS_URL lives in data.js. */
window.onsync=r=>{if(r.ok)toast('Synced to server');else if(/Session/.test(r.error||'')){sessionStorage.clear();location.reload()}else toast(r.error||'Sync failed')};
const $=s=>document.querySelector(s);let D=load(),view='site',ed=null,sed=null;
const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('on');setTimeout(()=>t.classList.remove('on'),2000)};
const tok=()=>{const t=JSON.parse(sessionStorage.getItem('pf_tok')||'null');return t&&t.exp>Date.now()};
$('#lf').onsubmit=async e=>{e.preventDefault();const le=$('#le');if(!ready()){le.textContent='Set APPS_URL in data.js first.';return}le.textContent='Signing in…';try{const r=await api({action:'login',email:$('#em').value.trim(),password:$('#pw').value});if(r.ok){sessionStorage.setItem('pf_tok',JSON.stringify({t:r.token,exp:Date.now()+216e5}));le.textContent='';start()}else le.textContent=r.error||'Wrong email or password.'}catch(x){le.textContent='Network error. Try again.'}};
const shrink=(f,w)=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>{const s=Math.min(1,w/i.width),c=document.createElement('canvas');c.width=i.width*s;c.height=i.height*s;c.getContext('2d').drawImage(i,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',.8))};i.onerror=rej;i.src=URL.createObjectURL(f)});
const rd=f=>new Promise(r=>{const x=new FileReader();x.onload=()=>r(x.result);x.readAsDataURL(f)});
// Field: [key,label,type,opts]. Types: t text, a area, i image, u url, s select, n rating, d date, p pdf
const M={
metrics:{n:'Metrics',one:'metric',title:'label',sub:'value',f:[['value','Value (e.g. 40%)'],['label','Label'],['sub','Subtitle']]},
projects:{n:'Projects',one:'project',title:'title',sub:'category',f:[['title','Project title'],['thumb','Thumbnail','i'],['category','Category tag'],['problem','Problem description (Situation & Task)','a'],['stack','Tech stack tags (comma separated)'],['action','Implementation details','a'],['impact','Business impact metrics'],['demo','Live demo URL','u'],['repo','GitHub repo URL','u']]},
skills:{n:'Skills',one:'category',title:'cat',sub:'tags',f:[['cat','Category name'],['tags','Skill tags (comma separated)','a']]},
research:{n:'Research',one:'research item',title:'title',sub:'meta',f:[['title','Title'],['meta','Venue / year tag (optional)'],['desc','Description','a'],['youtube','YouTube video link (watch, youtu.be or Shorts)','u'],['paper','Research paper link','u']]},
data:{n:'Data',one:'dataset',title:'title',sub:'tag',f:[['title','Title'],['tag','Details tag (e.g. 1,200 rows · CSV)'],['desc','Description','a'],['file','Upload CSV file','c'],['link','Or CSV link (Drive, GitHub raw, etc.)','u']]},
demos:{n:'Live Demos',one:'demo',title:'title',sub:'type',f:[['title','Title'],['thumb','Card picture','i'],['type','Platform / type','s',['Website','Web App','Tableau','Power BI','Colab','Kaggle','Other']],['live','"Live Site" button link','u'],['demo','"See Demo" button link','u'],['status','Status tag (e.g. Live)']]},
courses:{n:'Coursework & Certs',one:'entry',title:'title',sub:'kind',f:[['title','Title'],['kind','Type','s',['Course','Certification','Award']],['date','Date'],['url','Verification link','u']]},
testimonials:{n:'Testimonials',one:'testimonial',title:'name',sub:'role',f:[['quote','Quote','a'],['name','Author name'],['role','Title'],['company','Company'],['photo','Headshot','i'],['rating','Rating (1-5)','n']]}};
const CS=[['name','Section title'],['body','Text','a'],['image','Picture','i'],['layout','Layout','s',[['text','Picture on top'],['split','Picture beside text']]],['items','Cards (optional): one per line as Title | Description | Link','a'],['btnText','Button label'],['btnUrl','Button link','u']];
const CITY=[['','City: auto'],['office','City: offices'],['glass','City: glass towers'],['tower','City: skyscrapers'],['shop','City: shops'],['house','City: houses']];
const TABS=[['site','Site Settings'],['sections','Sections'],...Object.entries(M).map(([k,v])=>[k,v.n])];
const fld=(k,l,t,o,v)=>{const id='f_'+k;v=v??'';
 if(t==='a')return`<label for="${id}">${l}</label><textarea id="${id}" data-k="${k}">${esc(v)}</textarea>`;
 if(t==='s')return`<label for="${id}">${l}</label><select id="${id}" data-k="${k}">${o.map(x=>`<option value="${x[0]??x}" ${(x[0]??x)==v?'selected':''}>${x[1]??x}</option>`).join('')}</select>`;
 if(t==='i'||t==='p'||t==='c')return`<label>${l} <span class="hint">${t==='p'?'PDF, max 1.5 MB':t==='c'?'CSV, max 1.5 MB':'upload an image'}</span></label><input type="hidden" id="${id}" data-k="${k}" value="${esc(v)}"><input type="file" accept="${t==='p'?'application/pdf':t==='c'?'.csv,text/csv':'image/*'}" data-for="${id}" data-t="${t}">${t==='i'?`<img class="prev" id="${id}_p" src="${esc(safe(v))}" ${v?'':'hidden'} alt="">`:`<span class="hint" id="${id}_p">${v?'File uploaded':'No file yet'}</span>`}`;
 return`<label for="${id}">${l}</label><input id="${id}" data-k="${k}" ${t==='n'?'type="number" min="1" max="5"':t==='d'?'type="date"':''} value="${esc(v)}">`};
const rows=(arr,m)=>arr.map((x,i)=>`<div class="row" draggable="true" data-i="${i}"><span class="h" title="Drag to reorder">⠿</span><div class="t"><b>${esc(x[m.title])||'(untitled)'}</b><span>${esc(String(x[m.sub]??'').slice(0,70))}</span></div><button class="btn s sm" data-e="${i}">Edit</button><button class="btn d sm" data-x="${i}">Delete</button></div>`).join('')||'<p class="hint" style="padding:16px 0">Nothing here yet.</p>';
function render(){document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('on',b.dataset.v===view));const m=$('#main');
 if(view==='site'){const S=D.site;m.innerHTML=`<div class="panel"><div class="top"><h2>Site Settings</h2></div>
 <div class="two"><div>${fld('name','Profile name','t','',S.name)}</div><div>${fld('title','Title','t','',S.title)}</div></div>
 ${fld('sub','Bio / subheadline','a','',S.sub)}${fld('philosophy','Personal philosophy','a','',S.philosophy)}
 <div class="two"><div>${fld('photo','Profile image','i','',S.photo)}</div><div>${fld('resume','Resume file','p','',S.resume)}</div></div>
 ${fld('status','Status pill','s',[['avail','🟢 Available for Internships'],['busy','🔴 Busy / Working']],S.status)}
 <div class="two"><div>${fld('email','Contact email','t','',S.email)}</div><div>${fld('linkedin','LinkedIn URL','u','',S.linkedin)}</div></div>${fld('github','GitHub URL','u','',S.github)}
 <h3 style="margin:22px 0 0;font-size:15px">Coding profiles <span class="hint">usernames only (not links). Leave blank to hide that card. Sections are toggled under "Sections".</span></h3>
 <div class="two"><div>${fld('ghUser','GitHub username','t','',S.ghUser)}</div><div>${fld('cfUser','Codeforces handle','t','',S.cfUser)}</div></div>${fld('lcUser','LeetCode username','t','',S.lcUser)}
 <div style="margin-top:20px"><button class="btn" id="ss">Save settings</button></div></div>`}
 else if(view==='sections'){
  if(sed!==null){const x=sed===-1?{layout:'text'}:D.order[sed];m.innerHTML=`<div class="panel"><div class="top"><h2>${sed===-1?'New':'Edit'} section</h2></div>${CS.map(f=>fld(f[0],f[1],f[2],f[3],x[f[0]])).join('')}<div style="margin-top:20px;display:flex;gap:8px"><button class="btn" id="ssv">Save</button><button class="btn s" id="scx">Cancel</button></div></div>`}
  else{m.innerHTML=`<div class="panel"><div class="top"><h2>Sections</h2><button class="btn" id="addsec">Add section</button></div><p class="hint">Drag to reorder. Toggle to show or hide. Pick a color to highlight a section on the site. Every visible section is also a district in the <a href="city.html" target="_blank" rel="noopener">3D city</a>: its entries become buildings, and the dropdown picks their building style. The highlight color is also the district color.</p><div id="lst">${D.order.map((s,i)=>`<div class="row" draggable="true" data-i="${i}"><span class="h">⠿</span><div class="t"><b>${esc(s.name)}</b><span>${s.custom?'Custom section':'Built-in'}</span></div><select class="cs" data-city="${i}" title="Building style in the 3D city" aria-label="3D city building style">${CITY.map(([v,l])=>`<option value="${v}" ${(s.city||'')===v?'selected':''}>${l}</option>`).join('')}</select><input type="color" class="cp ${hex(s.color)?'':'off'}" data-c="${i}" value="${hex(s.color)||'#6366f1'}" title="Highlight color" aria-label="Highlight color"><button class="btn s sm" data-cx="${i}" ${hex(s.color)?'':'hidden'}>No color</button>${s.custom?`<button class="btn s sm" data-se="${i}">Edit</button><button class="btn d sm" data-sd="${i}">Delete</button>`:''}<label class="tg" style="margin:0"><input type="checkbox" data-on="${i}" ${s.on?'checked':''}><i></i></label></div>`).join('')}</div></div>`;dnd(D.order)}}
 else{const k=view,c=M[k];
  if(ed!==null){const x=ed===-1?{}:D[k][ed];m.innerHTML=`<div class="panel"><div class="top"><h2>${ed===-1?'New':'Edit'} ${c.one}</h2></div>${c.f.map(f=>fld(f[0],f[1],f[2],f[3],x[f[0]])).join('')}<div style="margin-top:20px;display:flex;gap:8px"><button class="btn" id="sv">Save</button><button class="btn s" id="cx">Cancel</button></div></div>`}
  else{m.innerHTML=`<div class="panel"><div class="top"><h2>${c.n} (${D[k].length})</h2><button class="btn" id="add">Add ${c.one}</button></div><div id="lst">${rows(D[k],c)}</div></div>`;dnd(D[k])}}}
function dnd(arr){let from=null;const L=$('#lst');if(!L)return;
 L.ondragstart=e=>{const r=e.target.closest('.row');if(r){from=+r.dataset.i;e.dataTransfer.effectAllowed='move'}};
 L.ondragover=e=>{e.preventDefault();L.querySelectorAll('.over').forEach(x=>x.classList.remove('over'));e.target.closest('.row')?.classList.add('over')};
 L.ondrop=e=>{e.preventDefault();const r=e.target.closest('.row');if(r&&from!==null){const to=+r.dataset.i;arr.splice(to,0,arr.splice(from,1)[0]);save(D);render();toast('Order saved')}from=null}}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const k=view;
 if(b.dataset.v){view=b.dataset.v;ed=null;sed=null;render()}
 else if(b.id==='addsec'){sed=-1;render()}else if(b.id==='scx'){sed=null;render()}
 else if(b.dataset.se!==undefined){sed=+b.dataset.se;render()}
 else if(b.dataset.cx!==undefined){D.order[+b.dataset.cx].color='';save(D);render();toast('Highlight removed')}
 else if(b.dataset.sd!==undefined){if(confirm('Delete this section? This cannot be undone.')){D.order.splice(+b.dataset.sd,1);save(D);render();toast('Deleted')}}
 else if(b.id==='ssv'){const x={};document.querySelectorAll('#main [data-k]').forEach(i=>x[i.dataset.k]=i.value.trim());if(!x.name){toast('Add a section title');return}
  if(sed===-1)D.order.push({id:'c_'+Date.now().toString(36),on:true,color:'',custom:true,...x});else Object.assign(D.order[sed],x);sed=null;save(D);render();toast('Saved')}
 else if(b.id==='add'){ed=-1;render()}else if(b.id==='cx'){ed=null;render()}
 else if(b.dataset.e!==undefined){ed=+b.dataset.e;render()}
 else if(b.dataset.x!==undefined){if(confirm('Delete this item? This cannot be undone.')){D[k].splice(+b.dataset.x,1);save(D);render();toast('Deleted')}}
 else if(b.id==='sv'){const x={};document.querySelectorAll('#main [data-k]').forEach(i=>x[i.dataset.k]=i.dataset.k==='rating'?Math.min(5,Math.max(1,+i.value||5)):i.value.trim());ed===-1?D[k].push(x):D[k][ed]=x;ed=null;save(D);render();toast('Saved')}
 else if(b.id==='ss'){document.querySelectorAll('#main [data-k]').forEach(i=>D.site[i.dataset.k]=i.value.trim());save(D);toast('Saved')}
 else if(b.id==='out'){sessionStorage.clear();location.reload()}});
document.addEventListener('change',async e=>{const t=e.target;
 if(t.dataset.c!==undefined){D.order[+t.dataset.c].color=t.value;save(D);render();toast('Highlight color set');return}
 if(t.dataset.city!==undefined){D.order[+t.dataset.city].city=t.value;save(D);toast('City style saved');return}
 if(t.dataset.on!==undefined){D.order[+t.dataset.on].on=t.checked;save(D);toast(t.checked?'Section shown':'Section hidden');return}
 if(!t.dataset.for||!t.files[0])return;const f=t.files[0],h=document.getElementById(t.dataset.for),p=document.getElementById(t.dataset.for+'_p');
 try{const pdf=t.dataset.t==='p',csv=t.dataset.t==='c',raw=pdf||csv;if(raw&&f.size>1.5e6)return toast('File too large (max 1.5 MB)');toast('Uploading…');const u=raw?await rd(f):await shrink(f,700);const r=await api({action:'upload',token:TOK(),name:f.name,type:pdf?'application/pdf':csv?'text/csv':'image/jpeg',data:u.split(',')[1]});if(!r.ok)throw new Error(r.error);h.value=r.url;if(raw)p.textContent='Uploaded: '+f.name;else{p.src=u;p.hidden=false}toast('Uploaded. Press Save.')}catch(x){toast(/Session/.test(x.message)?'Session expired':'Upload failed')}});
function start(){$('#login').hidden=true;$('#app').hidden=false;$('#nav').innerHTML='<h1><img src="logo.jpg" alt=""><span>Portfolio admin</span></h1>'+TABS.map(t=>`<button data-v="${t[0]}">${t[1]}</button>`).join('')+'<a class="navlink" href="city.html" target="_blank" rel="noopener">Open 3D city ↗</a><button id="out">Sign out</button>';render();pull()}
async function pull(){if(!ready())return;try{const r=await api({action:'list',token:TOK()});if(r.ok&&r.portfolio&&r.portfolio.site){localStorage.setItem(KEY,JSON.stringify(r.portfolio));D=load();render()}else if(!r.ok)window.onsync(r)}catch(e){toast('Offline: showing cached data')}}
if(tok())start();