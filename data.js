/* Shared content store. Source of truth = the shared Apps Script backend (site-backend.gs); localStorage is a cache/offline fallback. */
const APPS_URL='https://script.google.com/macros/s/AKfycbw8FGRPFUhc2wT3VyfU44ODD2EUfkX9bIyUcTmd5E03JuHjtt_RjdlyPRw5CiA5OhIY/exec';
const ready=()=>/^https:\/\/script\.google\.com\//.test(APPS_URL);
const TOK=()=>{try{return JSON.parse(sessionStorage.getItem('pf_tok')).t}catch(e){return ''}};
const api=b=>fetch(APPS_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(b)}).then(r=>r.json());
async function fetchRemote(){if(!ready())return null;try{const r=await(await fetch(APPS_URL+'?only=portfolio')).json();if(r.portfolio&&r.portfolio.site){localStorage.setItem(KEY,JSON.stringify(r.portfolio));return load()}}catch(e){}return null}
const KEY='pf_data';
const DEF={
site:{name:'MD NAFE AMIN NAHID',title:'Computer Science Student, Business Analytics Minor',sub:'',photo:'',resume:'',status:'avail',email:'',linkedin:'https://www.linkedin.com/in/md-nafe-amin-nahid/',github:'https://github.com/nahid4942',ghUser:'',cfUser:'',lcUser:'',philosophy:'I believe code is only as powerful as the business problem it solves. My approach combines rigorous software engineering principles with data analytics to turn raw, complex data into strategic leverage.'},
order:[['metrics','Metrics Bar'],['philosophy','Personal Philosophy'],['projects','Projects & Case Studies'],['demos','Live Demos'],['github','GitHub Activity'],['competitive','Competitive Programming'],['research','Research'],['data','Data'],['skills','Skills Matrix'],['testimonials','Testimonials'],['courses','Coursework & Certifications']].map(([id,name])=>({id,name,on:true,color:''})),
metrics:[],
projects:[],
skills:[],
demos:[],
courses:[],
research:[],data:[],
testimonials:[]};
// Links typed in the admin without https:// (example.com/page) would otherwise be dropped as unsafe.
const web=u=>/^[\w-]+(\.[\w-]+)+([/?#]|$)/.test(u||'')?'https://'+u:u;
const load=()=>{try{const d=JSON.parse(localStorage.getItem(KEY));if(d){const o={...structuredClone(DEF),...d};o.demos=(o.demos||[]).map(x=>x.url&&!x.demo?{...x,demo:x.url}:x);o.demos=o.demos.map(x=>({...x,live:web(x.live),demo:web(x.demo)}));o.projects=(o.projects||[]).map(x=>({...x,demo:web(x.demo),repo:web(x.repo)}));o.order=Array.isArray(o.order)?o.order:[];DEF.order.forEach((s,i)=>{if(!o.order.some(x=>x.id===s.id))o.order.splice(Math.min(i,o.order.length),0,{...s})});return o}}catch(e){}return structuredClone(DEF)};
let _t;const save=d=>{localStorage.setItem(KEY,JSON.stringify(d));if(!ready())return;clearTimeout(_t);_t=setTimeout(async()=>{let r;try{r=await api({action:'savePortfolio',token:TOK(),portfolio:d})}catch(e){r={ok:false,error:'Network error'}}window.onsync&&window.onsync(r)},400)};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tags=s=>String(s||'').split(',').map(x=>x.trim()).filter(Boolean);
const safe=u=>/^(https?:|mailto:|data:application\/pdf|data:image\/)/i.test(u||'')?u:'#';
const hex=c=>/^#[0-9a-f]{6}$/i.test(c||'')?c:'';
const ytId=u=>{const m=String(u||'').match(/(?:youtu\.be\/|[?&]v=|embed\/|shorts\/)([\w-]{11})/);return m?m[1]:''};
const slug=s=>String(s||'data').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'data';/* Secret room: content is sealed with a password (PBKDF2 → AES-GCM). Only the ciphertext is stored; the password never is.
   Passwords are trimmed and not case-sensitive. */
const _b64e=u=>{let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)};
const _b64d=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const _pwk=async(pw,salt)=>crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:250000,hash:'SHA-256'},await crypto.subtle.importKey('raw',new TextEncoder().encode(String(pw).trim().toLowerCase()),'PBKDF2',false,['deriveKey']),{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
async function secretSeal(obj,pw,hint){const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},await _pwk(pw,salt),new TextEncoder().encode(JSON.stringify(obj)));return{v:1,salt:_b64e(salt),iv:_b64e(iv),ct:_b64e(new Uint8Array(ct)),hint:String(hint||'').slice(0,120)}}
async function secretOpen(s,pw){try{const pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:_b64d(s.iv)},await _pwk(pw,_b64d(s.salt)),_b64d(s.ct));return JSON.parse(new TextDecoder().decode(pt))}catch(e){return null}}
