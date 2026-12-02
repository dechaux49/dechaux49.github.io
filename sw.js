// Service worker : le jeu marche sans Internet, et se met à jour tout seul dès qu'une nouvelle version est en ligne.
// v52 : le cœur du jeu (page, AGM, rendu, cinématiques, 8 dictionnaires, manifeste, icônes) est précaché en entier et vérifié ;
//       une réponse en erreur (404/500) n'est jamais mise en cache ; une mise à jour partielle n'est jamais installée ;
//       seuls les anciens caches du jeu sont supprimés ; l'origine est comparée exactement ; les écritures de cache sont attendues.
// v52c (DRT47) : les scripts précachés sont EXACTEMENT ceux que la page référence (adresses estampillées ?v=empreinte au build),
//       donc une page nouvelle ne tourne jamais avec un ancien script : une adresse nouvelle est absente du cache et vient du réseau.
const CACHE='mineur-v57-312e2c34';
const CORE=['./','./manifest.json','./icon-192.png','./icon-512.png','./icon-maskable-512.png',
  './i18n/en.js','./i18n/es.js','./i18n/de.js','./i18n/pt.js','./i18n/id.js','./i18n/ja.js','./i18n/hi.js','./i18n/ur.js'];
const SCRIPTS_FALLBACK=['./agm-chatgpt.js','./real/realiste.js','./cinematiques/cinematiques-hd.js'];
const FILES=['./index.html'].concat(CORE,SCRIPTS_FALLBACK); // liste de référence (tests) ; l'installation lit la page pour les scripts
// Scripts référencés par la page (balises <script src="…"> statiques, même origine, sans code dynamique)
const pageScripts=t=>{const out=[];const re=/<script[^>]*\ssrc="([^"']+)"/g;let m;while((m=re.exec(t))){const u=m[1];if(/^[a-z][a-z0-9+.-]*:|^\/\//i.test(u))continue;out.push('./'+u.replace(/^\.?\//,''));}return out;};
const okRes=r=>!!(r&&r.ok&&r.status===200&&r.type!=='opaque');
const isJsUrl=u=>/\.js(\?|$)/.test(u);
const bodyText=async res=>{try{const c=typeof res.clone==='function'?res.clone():res;if(typeof c.text==='function')return await c.text();if(typeof c.body==='string')return c.body;}catch(_){}return null;};
const okBody=async(req,res)=>{ // un script servi en HTML (page d'erreur en 200) n'est jamais gardé
  if(!isJsUrl(req.url))return true;let ct='';try{ct=String((res.headers&&res.headers.get&&res.headers.get('content-type'))||'').toLowerCase();}catch(_){ct='';}if(ct.includes('html'))return false;
  const b=await bodyText(res);if(typeof b!=='string')return false;const t=b.slice(0,200).trimStart().toLowerCase();return !(t.startsWith('<!doctype')||t.startsWith('<html'));};
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(CACHE).then(async c=>{
  // Chaque fichier est vérifié avant d'être gardé : si un seul manque, l'installation échoue et l'ancienne version reste en place.
  const get=async f=>{const req=new Request(f,{cache:'reload'});const res=await fetch(req);if(!okRes(res)||!(await okBody(req,res)))throw new Error('precache '+f+' '+(res&&res.status));return res;};
  const page=await get('./index.html');let scripts=null;try{const t=await bodyText(page);if(typeof t==='string'){const l=pageScripts(t);if(l.length)scripts=l;}}catch(_){scripts=null;}
  await c.put('./index.html',page);
  for(const f of CORE.concat(scripts||SCRIPTS_FALLBACK)){await c.put(f,await get(f));}
}));});
// À l'activation, seuls les anciens caches DU JEU (mineur-vN) sont supprimés ; un autre cache de la même origine est laissé intact.
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE&&/^mineur-v\d+(-[0-9a-f]+)?$/.test(k)).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
const keep=(e,p)=>{try{e.waitUntil(p);}catch(_){}};
// Page nouvelle venue du réseau : ses scripts sont rafraîchis dans le cache AVANT de la servir (jamais page B + script A),
// puis la page est gardée. Si la page n'a pas changé, rien n'est retéléchargé.
// A page is published only after all referenced scripts are available and verified.
// Never overwrite an existing script URL with different content: old pages may still use it.
const scriptRefs=t=>{const refs=pageScripts(t);return Array.from(new Set(refs.length?refs:SCRIPTS_FALLBACK));};
async function refreshPage(req,res){const c=await caches.open(CACHE),t=await bodyText(res);
 if(typeof t!=='string')throw Error('page unreadable');const old=(await c.match(req))||(await c.match('./index.html')),ot=old?await bodyText(old):null;
 const staged=[];for(const f of scriptRefs(t)){const previous=await c.match(f),valid=previous&&okRes(previous)&&await okBody({url:f},previous);
  if(ot===t&&valid)continue;const r=await fetch(new Request(f,{cache:'reload'}));if(!okRes(r)||!(await okBody({url:f},r)))throw Error('page dependency '+f);
  if(valid){const a=await bodyText(previous),b=await bodyText(r);if(typeof a!=='string'||typeof b!=='string'||a!==b)throw Error('changed immutable URL '+f);}else staged.push([f,r]);}
 for(const [f,r] of staged)await c.put(f,r);
 await c.put(req,res.clone());}
let pageQueue=Promise.resolve();
function publishPage(req,res){const job=pageQueue.then(()=>refreshPage(req,res));pageQueue=job.catch(()=>{});return job;}
const currentMatch=async(req,opts)=>(await caches.open(CACHE)).match(req,opts);
async function fallbackPage(req){const c=await caches.open(CACHE),p=(await c.match(req))||(await c.match('./index.html'));if(!okRes(p))return Response.error();const t=await bodyText(p);if(typeof t!=='string')return Response.error();for(const f of scriptRefs(t)){const r=await c.match(f);if(!okRes(r)||!(await okBody({url:f},r)))return Response.error();}return p;}
self.addEventListener('fetch',e=>{const req=e.request;if(req.method!=='GET')return;
  let origin='';try{origin=new URL(req.url).origin;}catch(_){const m=/^([a-z][a-z0-9+.-]*:\/\/[^\/?#]+)/i.exec(String(req.url));if(!m)return;origin=m[1].toLowerCase();}
  if(origin!==self.location.origin)return; // jamais d'autre site (facturation, pages externes), comparaison exacte
  if(/\.(mp4|webm)(\?|$)/.test(req.url)||req.headers.has('range'))return; // vidéos : lues en streaming, jamais mises en cache
  const isPage=req.mode==='navigate'||req.url.endsWith('/')||req.url.endsWith('.html');
  const opts=/\/i18n\/[a-z]+\.js(\?|$)/.test(req.url)?{ignoreSearch:true}:undefined; // dictionnaires : l'empreinte ?v= ne change pas le fichier précaché
  if(isPage){// Le shell du jeu seul bénéficie du repli index.html. Une autre page garde sa propre URL.
    let gamePage=false;try{const u=new URL(req.url),base=new URL(self.registration?.scope||self.location.origin+'/');gamePage=u.pathname===base.pathname||u.pathname===new URL('index.html',base).pathname;}catch(_){gamePage=/\/(index\.html)?(\?|$)/.test(req.url);}
    if(!gamePage){const exact=async()=>await currentMatch(req)||Response.error();e.respondWith(fetch(req,{cache:'no-store'}).then(async r=>{if(!okRes(r))return r;try{await (await caches.open(CACHE)).put(req,r.clone());}catch(_){}return r;}).catch(exact));return;}
    e.respondWith(fetch(req,{cache:'no-store'}).then(async res=>{if(!okRes(res))return fallbackPage(req);await publishPage(req,res);return res;}).catch(()=>fallbackPage(req)));return;}
  e.respondWith(currentMatch(req,opts).then(r=>r||(opts?currentMatch(req.url.split('?')[0]):undefined)).then(r=>r||fetch(req).then(async res=>{if(okRes(res)){if(!(await okBody(req,res)))return Response.error();const copy=res.clone();keep(e,caches.open(CACHE).then(c=>c.put(req,copy)).catch(()=>{}));}return res;})));});
