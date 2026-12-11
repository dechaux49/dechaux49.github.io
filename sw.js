// castawayminer.com — déménagement du jeu vers /jouer/ (v78). Ne garde rien en cache, ne répond à aucune requête.
self.addEventListener('install',()=>{self.skipWaiting();});
self.addEventListener('activate',e=>{e.waitUntil((async()=>{
  try{await self.clients.claim();}catch(_){}
  let fenetres=[];try{fenetres=await self.clients.matchAll({type:'window'});}catch(_){}
  const portee=new URL(self.registration.scope);
  for(const f of fenetres){try{const u=new URL(f.url);
    if(u.origin===portee.origin&&(u.pathname===portee.pathname||u.pathname===portee.pathname+'index.html'))await f.navigate(new URL('jouer/',portee).href);}catch(_){}}
  try{await self.registration.unregister();}catch(_){}
})());});
