/* =====================================================================
   v76 — MODULE « actifs » : la compétence de sortie (un bouton, une recharge)
   Données : fiches « competence » (ChatGPT C3, valeurs gardées) du lot « competences ».
   Recherche : sur téléphone, un seul bouton d'action en plus, toujours au même endroit, avec un anneau qui se remplit
   pendant la recharge et un son quand il est de nouveau prêt ; une compétence qu'on choisit avant de partir (comme
   la seule arme d'un jeu de survie) plutôt qu'une barre de sorts. Un nouveau pouvoir acheté avec l'Héritage change la
   façon de jouer une sortie, pas seulement un chiffre.
   - Une seule compétence équipée, choisie à l'ORION (fenêtre Héritage). La Propulsion est offerte dès que la radio
     est réparée ; les trois autres s'apprennent avec des éclats d'Héritage.
   - Prête au début de chaque sortie. Effet, puis recharge ; tout se compte en temps de jeu (pause et page cachée
     n'avancent rien). Une demande refusée (rien à leurrer, sortie finie, pause) ne consomme rien.
   - État de la sortie : run.act76 {id, on (effet restant), cd (recharge restante), sprint, vision}. Le module « carte »
     lit seulement « vision » (gardiens) ; le noyau lit seulement « sprint » (vitesse). Rien n'est enregistré pendant la
     sortie, sauf la première utilisation (S.act76.u), qui coupe l'aide.
   - Sauvegarde : S.act76 = {k:{id:1}, eq:id, u:1}, créé seulement quand il sert ; la V75 le garde sans le lire.
   ===================================================================== */
(()=>{
const TAU=Math.PI*2,SPRINT='actif_sprint';
const fiches=()=>CM_FICHES.de('competence').slice().sort((a,b)=>a.valeurs.ordre-b.valeurs.ordre);
const fiche=id=>CM_FICHES.lit('competence',id);
const txt=(f,k)=>CM_FICHES.texte(f,k);
function etat(){const s=S.act76;return s&&typeof s==='object'&&!Array.isArray(s)?s:null;}
function apprise(id){if(id===SPRINT)return RM('radio')>=1;const s=etat();return !!(s&&s.k&&typeof s.k==='object'&&s.k[id]===1);}
function equipee(){const s=etat(),id=s&&typeof s.eq==='string'?s.eq:SPRINT;return fiche(id)&&apprise(id)?id:(apprise(SPRINT)?SPRINT:null);}
function modeSortie(){return run.boss?'coeur':run.deep?'puits':'exploration';}
const actifOk=()=>mode==='run'&&run&&!run.done&&!run.paused&&!run.ret&&run.act76;

/* ---- le bouton (écran) : mis à jour seulement quand ce qu'il montre change */
let vu=null;
function bouton(){const el=$('actBtn');if(!el)return;const a=run&&!run.done&&run.act76;let cle='x';
  if(a){const f=fiche(a.id),v=f.valeurs,s=a.on>0?'actif':a.cd>0?'recharge':'pret',p=s==='actif'?a.on/v.duree_s:s==='recharge'?1-a.cd/v.recharge_s:1;cle=a.id+'|'+s+'|'+Math.round(p*50)+'|'+Math.ceil(a.cd);
    if(cle!==vu){vu=cle;el.style.display='';el.dataset.s=s;el.style.setProperty('--p',p.toFixed(3));el.firstElementChild.textContent=v.icone;el.lastElementChild.textContent=s==='recharge'?Math.ceil(a.cd)+' s':'';el.setAttribute('aria-label',txt(f,'nom')+(s==='recharge'?' · '+Math.ceil(a.cd)+' s':''));el.setAttribute('aria-disabled',s==='pret'?'false':'true');}
    return;}
  if(cle!==vu){vu=cle;el.style.display='none';}}

/* ---- début de sortie : la compétence équipée est prête, si elle sert ici */
function sortie(){vu=null;if(!run||run.done)return false;const id=equipee(),f=id&&fiche(id);
  if(!f||!f.valeurs.modes.includes(modeSortie())){bouton();return false;}
  run.act76={id,on:0,cd:0,sprint:0,vision:1,b0:run.bombs|0};CM_ENT.cree('actif',player.x,player.y,{});bouton();
  if(!(etat()&&etat().u)){const owner=run;cmRunTimers134.defer(()=>{if(run!==owner||owner.done)return;const p=iso(player.x,player.y,TH*2.8);
    floats.push({x:p[0],y:p[1],t:-.3,priority:2,txt:f.valeurs.icone+' '+_t('Nouveau : touche le bouton rond pour ta compétence !'),c:'#8fe9ff',s:15});},1400);}
  return true;}

/* ---- cibles de l'Écho : ce qui est déjà là et déjà permis, le plus proche d'abord */
function cibles(R,max){const L=[],px=player.x,py=player.y,types=unlockedOres(),top=types[types.length-1],d=(x,y)=>Math.hypot(x-px,y-py);
  for(const o of run.ores)if(!o.dead&&!o.boss&&(o.exc||o.pure||o.geode||o.loin76||o.type===top)&&d(o.x,o.y)<=R)L.push({x:o.x,y:o.y,o,ic:'💎',k:'o'});
  if(WORLD&&Array.isArray(WORLD.pois))for(const p of WORLD.pois)if(p.t!=='passage'&&poiVisible(p)&&!poiDone(p)&&d(p.x,p.y)<=R)L.push({x:p.x,y:p.y,p,ic:POI_IC[p.t]||'❔',k:'p'});
  const IC={capsule:'🛟',mara:'🎒',relai:'📡',gardien:'👁️'};
  for(const e of run.ents||[])if(!e.mort&&IC[e.t]&&!e.ouvert&&!(e.t==='relai'&&e.actif)&&d(e.x,e.y)<=R)L.push({x:e.x,y:e.y,e,ic:IC[e.t],k:'e'});
  L.sort((a,b)=>d(a.x,a.y)-d(b.x,b.y)||a.x-b.x||a.y-b.y);return L.slice(0,max);}

/* ---- le gardien que le leurre peut détourner : le plus proche, pas déjà en train de charger */
function gardien(R){let best=null,bd=R;for(const e of run.ents||[]){if(e.mort||e.t!=='gardien'||e.etat==='annonce'||e.etat==='charge')continue;const d=Math.hypot(e.x-player.x,e.y-player.y);if(d<=bd){bd=d;best=e;}}return best;}

function dit(txt0,c){const p=iso(player.x,player.y,TH*2.6);floats.push({x:p[0],y:p[1],t:0,priority:3,txt:txt0,c:c||'#8fe9ff',s:15});}

/* ---- le joueur touche le bouton */
function active(){if(!actifOk())return false;const a=run.act76,f=fiche(a.id),v=f.valeurs;if(a.on>0||a.cd>0)return false;
  if(a.id==='actif_drone'){const g=gardien(v.portee_cases);if(!g){dit('✨ '+_t('Aucun gardien à portée.'),'#ffd27a');CM_EV.emit('joueur.bloque',{});return false;}
    /* le leurre se pose à 3 cases du gardien, sur le côté (à angle droit de la ligne gardien → héros) : il tourne la tête, et le leurre reste à l'écran */
    /* relecture ChatGPT J1 : la place trouvée doit rester sur le côté (plus de 60° de la direction du héros vu du gardien)
       et à 2,5–3,5 cases ; sinon on essaie l'autre côté ; sans place admissible, refus sans rien consommer */
    const dx=g.x-player.x,dy=g.y-player.y,l=Math.max(.01,Math.hypot(dx,dy)),nx=-dy/l,ny=dx/l,ux=-dx/l,uy=-dy/l;
    const bonne=q=>{if(!q)return false;const vx=q.x-g.x,vy=q.y-g.y,d=Math.hypot(vx,vy);return d>=2.5&&d<=3.5&&(vx*ux+vy*uy)/d<Math.cos(Math.PI/3);};
    const lib=(x,y)=>{const q=self.CM_CARTE76?CM_CARTE76.libre(x,y):null;return bonne(q)?q:null;};
    const q=lib(g.x+nx*3,g.y+ny*3)||lib(g.x-nx*3,g.y-ny*3);
    if(!q){dit('✨ '+_t('Pas de place pour le leurre ici.'),'#ffd27a');CM_EV.emit('joueur.bloque',{});return false;}
    g.leurre={x:q.x,y:q.y,tm:v.duree_s};if(g.etat==='recharge'){g.etat='retour';g.perdu=0;}CM_ENT.cree('leurre',q.x,q.y,{d:v.duree_s,fx:player.x,fy:player.y});}
  if(a.id==='actif_scanner'){const L=cibles(v.rayon_cases,v.cibles_max);for(const c of L)CM_ENT.cree('echo',c.x,c.y,{c,d:v.duree_s});
    dit(L.length?'🔎 '+L.map(c=>c.ic).join(' '):'🔎 '+_t('Rien de remarquable tout près.'));}
  if(a.id==='actif_furtivite'){a.vision=v.rayon_detection_pct/100;a.b0=run.bombs|0;}
  if(a.id===SPRINT)a.sprint=1+v.vitesse_bonus_pct/100;
  a.on=v.duree_s;a.t0=0;if(!(etat()&&etat().u)){if(!etat())S.act76={};S.act76.u=1;}
  cmPushFx({type:'ring',x:player.x,y:player.y,r:0,c:a.id==='actif_furtivite'?'170,190,255':'120,230,255',big:1});CM_EV.emit('competence.active',{id:a.id});bouton();return true;}

function fin(a){a.on=0;a.sprint=0;a.vision=1;a.cd=fiche(a.id).valeurs.recharge_s;}

/* ---- l'entité qui fait avancer le temps de la compétence (temps de jeu seulement) et dessine son effet */
CM_ENT.type('actif',{cree(e){e.mx=1;e.my=0;},
  maj(e,dt){const dx=player.x-e.x,dy=player.y-e.y;if(Math.hypot(dx,dy)>1e-4){e.mx=dx;e.my=dy;}e.x=player.x;e.y=player.y;const a=run.act76;if(!a){e.mort=true;return;}
    if(a.on>0){a.t0+=dt;
      /* le voile se rompt si on frappe ou si on lance une bombe */
      if(a.id==='actif_furtivite'&&(player.swing>0||player.swingPending||(run.bombs|0)<a.b0)){fin(a);dit('🌫️ '+_t('Voile rompu'),'#c9d2ff');bouton();return;}
      a.on-=dt;if(a.on<=0)fin(a);}
    else if(a.cd>0){a.cd-=dt;if(a.cd<=0){a.cd=0;CM_EV.emit('competence.prete',{id:a.id});}}
    bouton();}});
CM_ENT.type('echo',{cree(e,a){e.c=a.c;e.ic=a.c.ic;e.d=a.d;},maj(e){const c=e.c;if(e.age>=e.d||(c.o&&c.o.dead)||(c.e&&(c.e.mort||c.e.ouvert||(c.e.t==='relai'&&c.e.actif)))||(c.p&&(poiDone(c.p)||!poiVisible(c.p)))){e.mort=true;return;}if(c.e){e.x=c.e.x;e.y=c.e.y;}}});   // relecture J1 : une marque disparaît quand sa cible est faite
CM_ENT.type('leurre',{cree(e,a){e.d=a.d;e.fx=a.fx;e.fy=a.fy;},maj(e){if(e.age>=e.d)e.mort=true;}});

/* ---- dessins (lisibles sans la couleur : double contour noir et blanc) */
function anneau(x,y,rx,ry,c,k){cx.beginPath();cx.ellipse(x,y,rx,ry,0,0,TAU);cx.lineWidth=3.2*k;cx.strokeStyle='#101018';cx.stroke();cx.lineWidth=1.6*k;cx.strokeStyle=c;cx.stroke();}
function pastille(x,y,ic,k){cx.beginPath();cx.arc(x,y,10*k,0,TAU);cx.fillStyle='rgba(16,16,24,.82)';cx.fill();cx.lineWidth=1.4*k;cx.strokeStyle='#ffffff';cx.stroke();
  cx.font=Math.round(12*k)+'px system-ui,sans-serif';cx.textAlign='center';cx.textBaseline='middle';cx.fillText(ic,x,y+.5*k);}
cmEntDessin('actif',(e,t)=>{const a=run&&run.act76;if(!a||!(a.on>0))return;const k=TW/42,q=iso(e.x,e.y,0),x=q[0],y=q[1];
  if(a.id==='actif_scanner'&&a.t0<.9){const r=a.t0/.9,R=fiche(a.id).valeurs.rayon_cases*TW*.5*r;cx.globalAlpha=1-r;anneau(x,y,R,R*.5,'#8fe9ff',k);cx.globalAlpha=1;}
  if(a.id==='actif_furtivite'){const pu=.5+.5*Math.sin(t*3);cx.globalAlpha=.24+.1*pu;cx.fillStyle='#b8c4ff';cx.beginPath();cx.ellipse(x,y-10*k,17*k,24*k,0,0,TAU);cx.fill();cx.globalAlpha=.7;anneau(x,y,15*k,7.5*k,'#c9d2ff',k);cx.globalAlpha=1;}
  /* sprint : traînées derrière le héros, dans le sens inverse de sa course (à l'écran) */
  if(a.id===SPRINT&&player.moving){const l0=Math.hypot(e.mx,e.my)||1,b=iso(e.x-e.mx/l0,e.y-e.my/l0,0),ux0=b[0]-x,uy0=b[1]-y,ul=Math.hypot(ux0,uy0)||1,ux=ux0/ul,uy=uy0/ul,nx=-uy,ny=ux;
    cx.globalAlpha=.6;cx.lineCap='round';for(let i=0;i<3;i++){const o=(i-1)*7*k,l=(14+8*((t*9+i*.37)%1))*k,x0=x+nx*o+ux*8*k,y0=y-14*k+ny*o+uy*8*k;
      cx.beginPath();cx.moveTo(x0,y0);cx.lineTo(x0+ux*l,y0+uy*l);cx.lineWidth=3.2*k;cx.strokeStyle='#101018';cx.stroke();cx.lineWidth=1.4*k;cx.strokeStyle='#ffffff';cx.stroke();}cx.globalAlpha=1;}});
cmEntDessin('echo',(e,t)=>{const k=TW/42,q=iso(e.x,e.y,0),x=q[0],y=q[1],pu=.5+.5*Math.sin(t*4+e.n),fondu=Math.min(1,(e.d-e.age)/.6);
  cx.globalAlpha=fondu;anneau(x,y,(13+5*pu)*k,(6.5+2.5*pu)*k,'#8fe9ff',k);pastille(x,y-34*k,e.ic,k);cx.globalAlpha=1;});
cmEntDessin('leurre',(e,t)=>{const k=TW/42,r=Math.min(1,e.age/.35),X=e.fx+(e.x-e.fx)*r,Y=e.fy+(e.y-e.fy)*r,q=iso(X,Y,TH*1.4+Math.sin(t*5)*2*k),x=q[0],y=q[1],fondu=Math.min(1,(e.d-e.age)/.5);
  cx.globalAlpha=fondu;const s=iso(X,Y,0);cx.fillStyle='rgba(0,0,0,.3)';cx.beginPath();cx.ellipse(s[0],s[1],8*k,4*k,0,0,TAU);cx.fill();
  if(r>=1){const pu=(t*1.6)%1;cx.globalAlpha=fondu*(1-pu);anneau(x,y,(8+16*pu)*k,(8+16*pu)*k,'#ffe27a',k);cx.globalAlpha=fondu;}
  cx.beginPath();cx.arc(x,y,7*k,0,TAU);cx.fillStyle='#ffe27a';cx.fill();cx.lineWidth=2.4*k;cx.strokeStyle='#101018';cx.stroke();cx.lineWidth=1*k;cx.strokeStyle='#ffffff';cx.stroke();cx.globalAlpha=1;});

/* ---- à l'ORION : la section de la fenêtre Héritage */
function panneau(){const eq=equipee(),pp=S.pp|0;let h='<div class="card" id="actifs76" style="margin-top:46px"><div class="nm" style="font-size:15px">⚡ '+_t('Compétence de sortie')+'</div><div class="mu" style="margin-bottom:6px">'+_t('Un bouton rond pendant la sortie. Une seule à la fois, prête au départ ; tu peux en changer ici.')+'</div>';
  for(const f of fiches()){const v=f.valeurs,id=f.id,ok=apprise(id),on=eq===id;let b;
    if(on)b='<b style="color:var(--ok)">✓ '+_t('Équipée')+'</b>';
    else if(ok)b='<button class="btn s" onclick="cmActifEquipe76(\''+id+'\')">'+_t('Équiper')+'</button>';
    else if(id===SPRINT)b='<span class="mu">📻 '+_t('Répare la radio')+'</span>';
    else b='<button class="btn s" '+(pp<v.cout_heritage?'disabled':'')+' onclick="cmActifAchat76(\''+id+'\')">✦ '+v.cout_heritage+'</button>';
    h+='<div class="row" style="gap:8px;align-items:center;margin-top:6px;'+(on?'':'opacity:'+(ok?1:.78))+'"><div style="font-size:24px;width:32px;text-align:center">'+v.icone+'</div><div class="grow"><div class="nm">'+esc(txt(f,'nom'))+'</div><div class="mu">'+esc(txt(f,'description'))+'</div><div class="mu" style="font-size:11px">⏱️ '+v.duree_s+' s · 🔄 '+v.recharge_s+' s</div></div>'+b+'</div>';}
  return h+'</div>';}
function achat(id){const f=fiche(id);if(!f||id===SPRINT||apprise(id)||mode!=='hub')return false;const c=f.valeurs.cout_heritage;if(!isNat(S.pp)||S.pp<c)return false;
  if(!txn(()=>{S.pp-=c;if(!etat())S.act76={};const s=S.act76;if(!s.k||typeof s.k!=='object'||Array.isArray(s.k))s.k={};s.k[id]=1;s.eq=id;}))return false;cmAchat();cmVibre(30);return true;}
function equipe(id){if(!fiche(id)||!apprise(id)||mode!=='hub')return false;if(equipee()===id)return true;if(!txn(()=>{if(!etat())S.act76={};S.act76.eq=id;}))return false;AU.click();return true;}

CM_MOD.pret('actifs',{sortie,active,panneau,achat,equipe,_interne:{equipee,apprise,cibles,gardien}});
})();
