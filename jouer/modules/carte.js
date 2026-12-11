/* =====================================================================
   v76 — MODULE « carte » : ce qui peuple la grande carte pendant une sortie
   Chargé à la demande (à la base). Sans lui : la grande carte existe (sol, décor) mais reste vide de relais et de gardiens.
   Données : fiches « zone » (10 cartes) et « gardien » (10) de ChatGPT (C4). Leurs coordonnées supposent une carte 80×80
   centrée en 40,40 : ici le cœur historique garde ses coordonnées, on retire donc 20 à x et à y.
   - RELAIS (3 par planète) : balises à découvrir à pied, l'une après l'autre en s'éloignant. Un relais activé devient une
     destination de départ depuis l'ORION, si la salle de téléportation a le niveau du relais (1, 2 ou 3).
     Recherche : des points de voyage rapide peu nombreux, gagnés en marchant, gardent l'intérêt du trajet.
   - FILONS DU POURTOUR (2 par planète) : quelques blocs purs des meilleurs minerais déjà débloqués, loin de l'ORION.
     Tirage à part (aucun Math.random) : les sorties près de l'ORION restent celles de la V75.
   - GARDIEN (1 par planète, près d'un filon) : il fait sa ronde et ne réagit que s'il VOIT le héros (portée, cône,
     pas d'obstacle entre les deux). Vu assez longtemps : alerte, puis une charge en ligne droite annoncée au sol,
     figée à l'annonce. Hors de sa vue, l'annonce est annulée et il retourne à sa ronde. Il ne poursuit pas à travers
     la carte. Touché : une perte d'oxygène, la même que pour une salve de Cœur. On ne peut pas le détruire.
   (Dans une entité, « t » est le nom de son type : le minuteur du gardien s'appelle donc « tm ».)
   ===================================================================== */
(()=>{
const SLUG=['kepra7','vortha','nyx_prime','solara','abyssia','aquaris','sylvane','cristallia','tempestia','kronos'],TAU=Math.PI*2,DEC=20,P=[0,0];
const slug=()=>SLUG[Math.min(Math.max(S.planet|0,0),9)];
const carte=()=>CM_FICHES.lit('zone','carte_'+slug()),ficheG=()=>CM_FICHES.lit('gardien','gardien_'+slug());
function point(id){const c=carte();if(!c)return null;for(const p of c.valeurs.points)if(p.id===id)return {x:p.x_cases-DEC,y:p.y_cases-DEC};return null;}
const dansCarte=(x,y)=>x>MONDE0+1&&y>MONDE0+1&&x<MONDE1-1&&y<MONDE1-1;
/* place libre la plus proche du point voulu (recherche en anneaux, toujours la même pour un même monde) */
function libre(x,y){const ok=(a,b)=>dansCarte(a,b)&&!blocked(a,b)&&!nearHull(a,b);if(ok(x,y))return {x,y};
  for(let r=1;r<=5;r++)for(let k=0;k<8*r;k++){const a=k*TAU/(8*r),X=Math.round(x+Math.cos(a)*r-.5)+.5,Y=Math.round(y+Math.sin(a)*r-.5)+.5;if(ok(X,Y))return {x:X,y:Y};}return null;}
function relaisActifs(){const o=S.relais&&S.relais[S.planet];return o&&typeof o==='object'&&!Array.isArray(o)?o:{};}

/* ---- destinations de départ depuis l'ORION (ajoutées après les destinations historiques) */
function destinations(){const out=[],c=carte(),niv=RM('teleport'),R=relaisActifs();if(!c||niv<1)return out;
  for(let k=1;k<=3;k++){if(!R[k]||niv<k)continue;const p=point('relai_'+k),q=p&&libre(p.x,p.y);if(q)out.push({n:'📡 '+CM_FICHES.texte(c,'relais')+' '+k+' · '+zoneName(q.x,q.y),x:q.x,y:q.y,relai:k});}
  return out;}

/* ---- début d'une sortie ordinaire : relais, filons du pourtour, gardien */
/* une fois par monde : le décor (rochers, plantes) est retiré autour des relais et des filons, pour qu'on les voie */
function degage(){if(!WORLD||WORLD.carte76===S.planet)return;WORLD.carte76=S.planet;const pts=[];for(const id of ['relai_1','relai_2','relai_3','filon_gardien','filon_peripherie']){const p=point(id);if(p)pts.push(p);}
  const loin=o=>!pts.some(p=>Math.hypot(o.x-p.x,o.y-p.y)<1.9),a=WORLD.rocks.length+WORLD.plants.length;WORLD.rocks=WORLD.rocks.filter(loin);WORLD.plants=WORLD.plants.filter(loin);
  if(WORLD.rocks.length+WORLD.plants.length!==a)CM_SCENE57.clear();}
function sortie(){const c=carte();if(!c||!run||run.boss||run.deep)return false;degage();
  for(let k=1;k<=3;k++){const p=point('relai_'+k),q=p&&libre(p.x,p.y);if(q)CM_ENT.cree('relai',q.x,q.y,{k});}
  const types=unlockedOres(),r=rng(90000+(S.runs|0)*7919+(S.planet|0)*131),pris=new Set();for(const o of run.ores)pris.add(o.x+'|'+o.y);
  const filon=(id,n,purs)=>{const p=point(id);if(!p)return null;let fait=0;
    for(const d of [[0,0],[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]){if(fait>=n)break;const x=Math.round(p.x+d[0]-.5)+.5,y=Math.round(p.y+d[1]-.5)+.5;
      if(!dansCarte(x,y)||blocked(x,y)||pris.has(x+'|'+y))continue;const type=types[Math.max(0,types.length-1-(fait%2))],pure=fait<purs,max=oreHP(type)*(pure?1.5:1);
      run.ores.push({x,y,type,hp:max,max,seed:r(),shake:0,sc:0,pure,geode:false,loin76:1});pris.add(x+'|'+y);fait++;}
    return p;};
  const fg=filon('filon_gardien',5,2);filon('filon_peripherie',6,3);
  const g=ficheG();if(g&&fg){const q=libre(fg.x+1.5,fg.y+1.5);if(q)CM_ENT.cree('gardien',q.x,q.y,g);}
  CM_ENT.cree('memoire77',player.x,player.y,{});
  return true;}
/* v77 — MÉMOIRE DES FILONS : un filon du pourtour vu de près (6 cases) est retenu pour cette planète (S.memf77) ;
   aux sorties suivantes, une flèche le montre (rendu/06_rendu_iso.js, cmGuides77). Rien d'autre n'est révélé. */
function memoire(){if(!S.memf77||typeof S.memf77!=='object'||Array.isArray(S.memf77))S.memf77={};const L=Array.isArray(S.memf77[S.planet])?S.memf77[S.planet]:(S.memf77[S.planet]=[]);return L;}
CM_ENT.type('memoire77',{cree(e){e.t0=0;},maj(e,dt){e.t0-=dt;if(e.t0>0)return;e.t0=.5;e.x=player.x;e.y=player.y;
    for(const o of run.ores){if(!o.loin76||o.dead||Math.hypot(o.x-player.x,o.y-player.y)>6)continue;const L=memoire();if(L.length>=4||L.some(p=>Math.hypot(p[0]-o.x,p[1]-o.y)<3))continue;
      L.push([Math.round(o.x*10)/10,Math.round(o.y*10)/10]);const p=iso(o.x,o.y,TH*2);floats.push({x:p[0],y:p[1],t:0,priority:2,txt:'🧭 '+_t('Filon retenu : LUMI t’y guidera'),c:'#ffe27a',s:14});}}});

/* ---- relais */
CM_ENT.type('relai',{cree(e,a){e.k=a.k;e.actif=!!relaisActifs()[a.k];e.eclat=0;},
  maj(e,dt){if(e.eclat>0)e.eclat-=dt;if(e.actif||Math.hypot(player.x-e.x,player.y-e.y)>1.25)return;e.actif=true;e.eclat=1.2;
    if(!S.relais||typeof S.relais!=='object'||Array.isArray(S.relais))S.relais={};(S.relais[S.planet]||(S.relais[S.planet]={}))[e.k]=1;
    const p=iso(e.x,e.y,TH*2.4);floats.push({x:p[0],y:p[1],t:0,priority:3,txt:'📡 '+_t('Relais activé'),c:'#8fe9ff',s:17});cmPushFx({type:'ring',x:e.x,y:e.y,r:0,c:'120,230,255',big:1});
    cmMessage(RM('teleport')>=e.k?_t('📡 Relais activé : tu peux y commencer une sortie depuis l’ORION.'):_t('📡 Relais activé. Améliore la salle de téléportation de l’ORION pour y commencer une sortie.'));CM_EV.emit('passage.emprunte',{});}});

/* ---- gardien */
/* v76 — dix gardiens, dix manières (texte « comportement » des fiches C4 de ChatGPT) :
   ronde : « cercle » autour du filon, « aller_retour » entre deux repères, « veille » sur place en balayant du regard ;
   attaque : « charge » (il fonce, comme avant), « onde » (un anneau autour de lui), « trait » (un jet en ligne vers toi),
   « cone » (un éventail devant lui). Toutes s'annoncent au sol avant de frapper ; seule la charge le déplace. */
const MANIERE={kepra7:['cercle','charge'],vortha:['veille','charge'],nyx_prime:['cercle','charge'],solara:['veille','cone'],abyssia:['cercle','onde'],
  aquaris:['aller_retour','cone'],sylvane:['veille','trait'],cristallia:['veille','trait'],tempestia:['aller_retour','trait'],kronos:['veille','onde']};
const maniere=()=>MANIERE[slug()]||['cercle','charge'];
const vision=()=>{const a=run&&run.act76,f=a&&a.vision;return Number.isFinite(f)&&f>0&&f<=1?f:1;};
function pas(e,tx,ty,d){const dx=tx-e.x,dy=ty-e.y,l=Math.hypot(dx,dy);if(l<1e-6)return true;const k=Math.min(1,d/l),nx=e.x+dx*k,ny=e.y+dy*k;if(!dansCarte(nx,ny)||blocked(nx,ny))return true;e.x=nx;e.y=ny;e.dir=Math.atan2(dy,dx);return k>=1;}
/* zone d'un coup sur place : anneau de 2,6 cases, jet de 0,55 case de demi-largeur jusqu'au point visé, éventail de ±35° */
function dans(e,x,y){const dx=x-e.ox,dy=y-e.oy,d=Math.hypot(dx,dy);if(e.forme==='onde')return d<=2.6;
  const vx=e.cx-e.ox,vy=e.cy-e.oy,l=Math.max(.01,Math.hypot(vx,vy));if(e.forme==='cone'){if(d>l)return false;if(d<.3)return true;const c=(dx*vx+dy*vy)/(d*l);return c>=Math.cos(35*Math.PI/180);}
  const t=(dx*vx+dy*vy)/l;if(t<0||t>l)return false;return Math.abs((dx*vy-dy*vx)/l)<=.55;}
function blesse(px,py){const perte=Math.round(Math.max(2,ST.o2()*.08)*10)/10;run.t=Math.max(0,run.t-perte);shake=Math.max(shake,6);
  const p=iso(px,py,TH*2);floats.push({x:p[0],y:p[1],t:0,priority:3,txt:'−'+perte.toLocaleString(LANG,{minimumFractionDigits:1,maximumFractionDigits:1})+' s',c:'#ff8a7a',s:16});cmPushFx({type:'ring',x:px,y:py,r:0,c:'255,140,110',big:1});}
function vise(e,v){e.forme=e.coup||'charge';const dx=player.x-e.x,dy=player.y-e.y,l=Math.max(.01,Math.hypot(dx,dy)),L=Math.min(v.portee_vision_cases+1.5,l+1.4);e.dir=Math.atan2(dy,dx);e.cx=e.x+dx/l*L;e.cy=e.y+dy/l*L;e.ox=e.x;e.oy=e.y;e.etat='annonce';e.tm=0;e.vu=0;}
CM_ENT.type('gardien',{cree(e,f){e.v=f.valeurs;e.hx=e.x;e.hy=e.y;const m=maniere();e.ronde=m[0];e.coup=m[1];e.etat='ronde';e.ang=0;e.vu=0;e.perdu=0;e.tm=0;e.dit=0;e.cx=e.x;e.cy=e.y;e.ox=e.x;e.oy=e.y;e.touche=false;},
  maj(e,dt){const v=e.v,px=player.x,py=player.y;if(Math.hypot(px-e.hx,py-e.hy)>v.portee_vision_cases+10&&e.etat==='ronde')return;   // endormi loin du héros
    /* v76 (module « actifs ») : un leurre de LUMI attire son regard ; le Voile spectral raccourcit sa vue tant qu'il ne t'a pas repéré */
    if(e.leurre){e.leurre.tm-=dt;if(e.leurre.tm>0){e.dir=Math.atan2(e.leurre.y-e.y,e.leurre.x-e.x);e.vu=Math.max(0,e.vu-dt*2);return;}e.leurre=null;}
    const libre=e.etat==='ronde'||e.etat==='retour',vue=v.portee_vision_cases*(libre?vision():1);
    const voit=CM_ENT.voit(e,px,py,vue,v.champ_vision_deg*Math.PI/360);if(e.dit>0)e.dit-=dt;if(e.trace>0)e.trace-=dt;
    if(e.etat==='ronde'||e.etat==='retour'){
      if(e.etat==='ronde'){e.ang+=dt*.5;const R=v.rayon_patrouille_cases*.8;
        if(e.ronde==='veille'){if(e.base===undefined)e.base=e.dir;if(Math.hypot(e.x-e.hx,e.y-e.hy)>.3)pas(e,e.hx,e.hy,1.3*dt);else e.dir=e.base+Math.sin(e.ang*.9)*1.1;}
        else if(e.ronde==='aller_retour'){const s=Math.sin(e.ang*.8);pas(e,e.hx+s*R*1.3,e.hy-s*R*.4,1.3*dt);}
        else pas(e,e.hx+Math.cos(e.ang)*R,e.hy+Math.sin(e.ang)*R,1.3*dt);}
      else if(pas(e,e.hx,e.hy,2.2*dt)||Math.hypot(e.x-e.hx,e.y-e.hy)<.4)e.etat='ronde';
      e.vu=voit?e.vu+dt:Math.max(0,e.vu-dt*2);
      if(e.vu>=v.confirmation_detection_s){vise(e,v);if(e.dit<=0){e.dit=6;const p=iso(e.x,e.y,TH*2.6);floats.push({x:p[0],y:p[1],t:0,priority:3,txt:'❗ '+_t('Un gardien t’a repéré !'),c:'#ffd23f',s:15});CM_EV.emit('boss.charge',{});}}
      return;}
    e.tm+=dt;
    if(e.etat==='annonce'){if(e.tm<v.annonce_attaque_s)return;if(!voit){e.etat='recharge';e.tm=v.recharge_attaque_s;e.perdu=v.perte_cible_s;return;}
      if(e.forme!=='charge'){/* coup sur place : il touche si tu es encore dans la zone annoncée */if(!run.done&&dans(e,px,py)&&!cmInvincible76())blesse(px,py);e.trace=.3;e.etat='recharge';e.tm=0;e.perdu=0;return;}
      e.etat='charge';e.tm=0;e.touche=false;return;}
    if(e.etat==='charge'){const fini=pas(e,e.cx,e.cy,9*dt);
      if(!e.touche&&!run.done&&Math.hypot(px-e.x,py-e.y)<.75&&!cmInvincible76()){e.touche=true;blesse(px,py);}
      if(fini||e.tm>1.2){e.etat='recharge';e.tm=0;e.perdu=0;}return;}
    /* recharge : il regarde vers le héros s'il le voit ; sinon il finit par l'oublier */
    if(voit){e.perdu=0;e.dir=Math.atan2(py-e.y,px-e.x);}else e.perdu+=dt;
    if(e.tm>=v.recharge_attaque_s){if(voit)vise(e,v);else if(e.perdu>=v.perte_cible_s)e.etat='retour';}}});

/* ---- dessins */
function trace(pts){cx.beginPath();for(let i=0;i<pts.length;i++){cmIsoInto132(P,pts[i][0],pts[i][1]);if(i)cx.lineTo(P[0],P[1]);else cx.moveTo(P[0],P[1]);}cx.closePath();}
/* v77 : objets modernisés (rendus 3D de outils/sprites77, 6 px par k ; point au sol = ancre). Image absente : ancien dessin. */
const SP77={relai_off:[75,321,0,-283.2],relai_on:[75,321,0,-283.2],capsule:[141,156,-54.4,-151.4,1],capsule_ouverte:[141,156,-54.4,-151.4,1],gardien:[86,96,0,0,1.2],gardien_alerte:[86,96,0,0,1.2],mara:[46,134,0,0,1.15]},IM77={};
function sprite77(n,x,y,k){const a=SP77[n];if(!a)return null;let i=IM77[n];if(!i){i=new Image();i.decoding='async';i.src='real/c77_'+n+'.webp';IM77[n]=i;}if(!i.complete||!i.naturalWidth)return null;
  const s=k/6*(a[4]||1);cx.drawImage(i,x-a[0]*s,y-a[1]*s,i.naturalWidth*s,i.naturalHeight*s);return a.length>2?[x+a[2]*s,y+a[3]*s]:[x,y];}
function badge77(x,y,k,txt,on){const w=13*k,h=11*k;cx.globalAlpha=.85;cx.fillStyle='#0d1418';cx.beginPath();cx.roundRect(x-w/2,y-h/2,w,h,3*k);cx.fill();cx.globalAlpha=1;cx.lineWidth=1.2*k;cx.strokeStyle=on?'#4fdcff':'#8a949c';cx.stroke();
  cx.font='800 '+Math.round(8.5*k)+'px system-ui,sans-serif';cx.textAlign='center';cx.textBaseline='middle';cx.fillStyle=on?'#bff3ff':'#d6dbe0';cx.fillText(txt,x,y+.5*k);}
cmEntDessin('memoire77',()=>{});
cmEntDessin('relai',(e,t)=>{const k=TW/42,q=iso(e.x,e.y,0),x=q[0],y=q[1],h=46*k,on=e.actif;
  cx.fillStyle='rgba(0,0,0,.35)';cx.beginPath();cx.ellipse(x,y,13*k,6.5*k,0,0,TAU);cx.fill();
  {const p=sprite77(on?'relai_on':'relai_off',x,y,k);if(p){if(on){const a=.35+.25*Math.sin(t*2+e.n);cx.save();cx.globalCompositeOperation='lighter';cx.globalAlpha=a;cx.strokeStyle='#5fe3ff';cx.lineWidth=2*k;for(const r of [9,15]){cx.beginPath();cx.ellipse(p[0],p[1],r*k,r*.55*k,0,0,TAU);cx.stroke();}cx.restore();}badge77(x,p[1]-14*k,k,String(e.k),on);return;}}
  cx.fillStyle=on?'#2c5d6e':'#4a4a52';cx.strokeStyle='#101018';cx.lineWidth=2*k;cx.beginPath();cx.moveTo(x-7*k,y);cx.lineTo(x+7*k,y);cx.lineTo(x+3*k,y-h);cx.lineTo(x-3*k,y-h);cx.closePath();cx.fill();cx.stroke();
  cx.beginPath();cx.arc(x,y-h-5*k,6*k,0,TAU);cx.fillStyle=on?'#8fe9ff':'#8a8a92';cx.fill();cx.stroke();cx.lineWidth=1.2*k;cx.strokeStyle='#ffffff';cx.stroke();
  if(on){const a=.35+.25*Math.sin(t*2+e.n);cx.globalAlpha=a;cx.strokeStyle='#8fe9ff';cx.lineWidth=2*k;for(const r of [11,17]){cx.beginPath();cx.arc(x,y-h-5*k,r*k,-2.4,-.75);cx.stroke();}cx.globalAlpha=1;}
  cx.font='700 '+Math.round(11*k)+'px system-ui,sans-serif';cx.textAlign='center';cx.textBaseline='middle';cx.fillStyle='#101018';cx.fillText(String(e.k),x,y-h-4.5*k);});
cmEntDessin('gardien',(e,t)=>{const v=e.v,k=TW/40,demi=v.champ_vision_deg*Math.PI/360,R=v.portee_vision_cases*(e.etat==='ronde'||e.etat==='retour'?vision():1);
  /* ce qu'il regarde : un cône au sol (contour double, lisible sans la couleur) */
  if(e.etat==='ronde'||e.etat==='retour'||e.etat==='recharge'){const pts=[[e.x,e.y]];for(let i=0;i<=12;i++){const a=e.dir-demi+2*demi*i/12;pts.push([e.x+Math.cos(a)*R,e.y+Math.sin(a)*R]);}
    trace(pts);cx.globalAlpha=.10+.25*Math.min(1,e.vu/Math.max(.01,v.confirmation_detection_s));cx.fillStyle='#ffd23f';cx.fill();cx.globalAlpha=.22;cx.lineWidth=3.5*k;cx.strokeStyle='#ffd23f';cx.stroke();cx.globalAlpha=.75;cx.lineWidth=1*k;cx.strokeStyle='#fff3c4';cx.stroke();cx.globalAlpha=1;}
  /* charge annoncée : un couloir au sol, figé, qui se remplit */
  if((e.etat==='annonce'||e.trace>0)&&e.forme&&e.forme!=='charge'){const f=e.etat==='annonce'?Math.min(1,e.tm/v.annonce_attaque_s):1,zone=q=>{const P=[];
      if(e.forme==='onde'){for(let i=0;i<=24;i++){const a=i*TAU/24;P.push([e.ox+Math.cos(a)*2.6*q,e.oy+Math.sin(a)*2.6*q]);}}
      else if(e.forme==='cone'){const a0=Math.atan2(e.cy-e.oy,e.cx-e.ox),L=Math.hypot(e.cx-e.ox,e.cy-e.oy)*q;P.push([e.ox,e.oy]);for(let i=0;i<=10;i++){const a=a0-35*Math.PI/180+70*Math.PI/180*i/10;P.push([e.ox+Math.cos(a)*L,e.oy+Math.sin(a)*L]);}}
      else{const dx=e.cx-e.ox,dy=e.cy-e.oy,l=Math.max(.01,Math.hypot(dx,dy)),ux=dx/l,uy=dy/l,nx=-uy*.55,ny=ux*.55;P.push([e.ox+nx,e.oy+ny],[e.ox+ux*l*q+nx,e.oy+uy*l*q+ny],[e.ox+ux*l*q-nx,e.oy+uy*l*q-ny],[e.ox-nx,e.oy-ny]);}
      return P;};
    const col=e.etat==='annonce'?'#ff8a5a':'#ffffff',al=e.etat==='annonce'?1:Math.max(0,e.trace/.3);
    trace(zone(1));cx.globalAlpha=.28*al;cx.fillStyle=col;cx.fill();trace(zone(Math.max(.05,f)));cx.globalAlpha=(.3+.3*f)*al;cx.fill();cx.globalAlpha=al;
    trace(zone(1));cx.globalAlpha*=.35;cx.lineWidth=4*k;cx.strokeStyle='#ff7a4a';cx.stroke();cx.globalAlpha=Math.min(1,cx.globalAlpha/.35);cx.lineWidth=1.3*k;cx.strokeStyle='#ffd2b8';cx.stroke();cx.globalAlpha=1;}
  else if(e.etat==='annonce'||e.etat==='charge'){const dx=e.cx-e.ox,dy=e.cy-e.oy,l=Math.max(.01,Math.hypot(dx,dy)),ux=dx/l,uy=dy/l,nx=-uy*.55,ny=ux*.55,f=e.etat==='charge'?1:Math.min(1,e.tm/v.annonce_attaque_s);
    const couloir=q=>[[e.ox+nx,e.oy+ny],[e.ox+ux*l*q+nx,e.oy+uy*l*q+ny],[e.ox+ux*l*q-nx,e.oy+uy*l*q-ny],[e.ox-nx,e.oy-ny]];
    trace(couloir(1));cx.globalAlpha=.28;cx.fillStyle='#ff8a5a';cx.fill();trace(couloir(Math.max(.05,f)));cx.globalAlpha=.3+.3*f;cx.fill();cx.globalAlpha=1;
    trace(couloir(1));cx.globalAlpha*=.35;cx.lineWidth=4*k;cx.strokeStyle='#ff7a4a';cx.stroke();cx.globalAlpha=Math.min(1,cx.globalAlpha/.35);cx.lineWidth=1.3*k;cx.strokeStyle='#ffd2b8';cx.stroke();}
  /* le corps : une sentinelle qui flotte, avec un œil tourné vers où elle regarde */
  const q=iso(e.x,e.y,TH*.9+Math.sin(t*2.2+e.n)*2.5*k),x=q[0],y=q[1],s=iso(e.x,e.y,0);
  cx.fillStyle='rgba(0,0,0,.35)';cx.beginPath();cx.ellipse(s[0],s[1],12*k,6*k,0,0,TAU);cx.fill();
  const fache=e.etat==='annonce'||e.etat==='charge';if(!sprite77(fache?'gardien_alerte':'gardien',x,y,TW/42)){
  cx.beginPath();cx.moveTo(x,y-17*k);cx.lineTo(x+13*k,y);cx.lineTo(x,y+15*k);cx.lineTo(x-13*k,y);cx.closePath();cx.fillStyle=fache?'#7a2f22':'#3a3350';cx.fill();cx.globalAlpha*=.35;cx.lineWidth=4*k;cx.strokeStyle='#ff7a4a';cx.stroke();cx.globalAlpha=Math.min(1,cx.globalAlpha/.35);cx.lineWidth=1.3*k;cx.strokeStyle='#ffd2b8';cx.stroke();}
  const ex=x+(Math.cos(e.dir)-Math.sin(e.dir))*4*k,ey=y+(Math.cos(e.dir)+Math.sin(e.dir))*2*k;{const col=e.etat==='ronde'||e.etat==='retour'?'#ffd23f':'#ff5a3c';cx.save();cx.globalCompositeOperation='lighter';const gr=cx.createRadialGradient(ex,ey,0,ex,ey,9*k);gr.addColorStop(0,col);gr.addColorStop(1,'rgba(0,0,0,0)');cx.globalAlpha=.55;cx.fillStyle=gr;cx.beginPath();cx.arc(ex,ey,9*k,0,TAU);cx.fill();cx.restore();
    cx.beginPath();cx.arc(ex,ey,4.2*k,0,TAU);cx.fillStyle='#0d0c12';cx.fill();cx.beginPath();cx.arc(ex,ey,3*k,0,TAU);cx.fillStyle=col;cx.fill();cx.beginPath();cx.arc(ex-1*k,ey-1*k,1*k,0,TAU);cx.fillStyle='#fff';cx.fill();}
  const signe=e.etat==='annonce'||e.etat==='charge'?'!':e.vu>0?'?':'';if(signe){cx.font='900 '+Math.round(18*k)+'px system-ui,sans-serif';cx.textAlign='center';cx.textBaseline='alphabetic';cx.lineWidth=4*k;cx.strokeStyle='#101018';cx.strokeText(signe,x,y-23*k);cx.fillStyle='#ffffff';cx.fillText(signe,x,y-23*k);}});

/* le module se déclare prêt dans le dernier fichier (20_equipage.js), qui complète la sortie avec les capsules */
self.CM_CARTE76={sortie,destinations,point,libre,dansCarte,carte,SLUG,sprite77};
})();
/* =====================================================================
   v76 — MODULE « carte », suite : capsules de secours et histoires de l'équipage (Noé, Ada)
   Données : fiches « survivant » (10, ChatGPT C1) et « arc » (2) du lot « survivants ».
   Recherche : pas d'escorte (les joueurs détestent protéger un personnage jusqu'à la base) ; comme dans les jeux de
   survie où l'on libère des survivants, la personne secourue rejoint l'ORION d'elle-même. Récit sur téléphone :
   des répliques courtes, en petits morceaux, lisibles sans le son, une petite histoire par personnage.
   - CAPSULES : une par planète, au point « capsule » de la carte (fiches C4). Elle émet (balise qui pulse lentement,
     aucun clignotement rapide) ; LUMI prévient quand on approche. On l'ouvre en marchant dessus : la personne rejoint
     l'ORION, sa fenêtre s'affiche au retour à la base. Une seule fois par planète.
     Noé (Kepra-7), Ada (Vortha) et Lina (Nyx) sont les membres d'équipage de la V75 : leur capsule n'apparaît que si
     leur appel radio n'a pas encore été traité et qu'ils ne sont pas déjà à bord (jamais deux fois, jamais deux
     récompenses) ; secourus ici, leur appel radio n'est plus proposé. Les 7 autres sont des passagers, sans bonus.
   - HISTOIRES : trois chapitres pour Noé et trois pour Ada, montrés à l'ORION au fil des sorties. Le dernier chapitre
     d'Ada demande d'aller chercher le sac de sa mère sur Kepra-7. Récompense : un souvenir dans l'album.
   ===================================================================== */
(()=>{
const C=CM_CARTE76,TAU=Math.PI*2,EQ={noe:{p:0,ev:'epave'},ada:{p:1,ev:'ada'},lina:{p:2,ev:'lina'}};
const survivant=()=>CM_FICHES.lit('survivant','survivant_'+C.SLUG[Math.min(Math.max(S.planet|0,0),9)]);
const txt=(f,k)=>CM_FICHES.texte(f,k);
function histoire(f){return Object.keys(f.textes).filter(k=>/^histoire(_\d+)?$/.test(k)).sort().map(k=>txt(f,k)).join(' ');}
function etat(){if(!S.rescapes||typeof S.rescapes!=='object'||Array.isArray(S.rescapes))S.rescapes={};return S.rescapes;}
function arcs(){if(!S.arcs||typeof S.arcs!=='object'||Array.isArray(S.arcs))S.arcs={};return S.arcs;}

/* ---- la capsule de cette planète doit-elle être là ? */
function capsuleAttendue(){const f=survivant();if(!f||S.runs<3||(S.rescapes&&S.rescapes[S.planet]))return null;
  const id=f.valeurs.id_equipage_v75;if(id){const e=EQ[id];if(!e||S.crew.includes(id)||S.evDone.includes(e.ev))return null;}
  return f;}
function capsules(){if(!run||run.boss||run.deep)return;const f=capsuleAttendue();
  if(f){const p=C.point('capsule'),q=p&&C.libre(p.x,p.y);if(q)CM_ENT.cree('capsule',q.x,q.y,{f});}
  const a=S.arcs&&S.arcs.ada;if(a&&a.c===2&&!a.trouve){const fa=CM_FICHES.lit('arc','arc_ada'),site=fa&&fa.valeurs.chapitres[1].site;
    if(site&&S.planet===site.planete){const q=C.libre(site.x_cases-20,site.y_cases-20);if(q)CM_ENT.cree('mara',q.x,q.y,{});}}}
function sortie(){const r=C.sortie();try{capsules();}catch(e){CM_EV.journal('CARTE_ERREUR',e);}return r;}

/* ---- ouverture d'une capsule (pendant la sortie) ; la fenêtre attend le retour à la base */
function secourir(e){const f=e.f,id=f.valeurs.id_equipage_v75,nom=txt(f,'nom'),pl=S.planet;
  etat()[pl]=1;S.karma=(S.karma|0)+1;let rejoint=false;if(id&&CREW[id]&&!S.crew.includes(id)){S.crew.push(id);rejoint=true;}
  albumAdd('🛟',nom+' · '+PL().n);run.loot.push('🛟 '+nom);
  const p=iso(e.x,e.y,TH*2.4);floats.push({x:p[0],y:p[1],t:0,priority:3,txt:'🛟 '+nom+' !',c:'#ffe27a',s:17});cmPushFx({type:'ring',x:e.x,y:e.y,r:0,c:'255,226,122',big:1});CM_EV.emit('lieu.decouvert',{type:'capsule'});
  save();
  const h=histoire(f),rep=txt(f,'replique_sauvetage'),bonus=rejoint?'<div class="card">'+CREW[id].i+' '+_t('Rejoint l’équipage :')+' '+CREW[id].d+'</div>':'<div class="card">🚀 '+_t('Voyagera avec toi jusqu’à la Terre.')+'</div>';
  cmFile(()=>cmFenetre('<div style="font-size:40px">🛟</div><div class="nm" style="font-size:17px">'+nom+'</div><div class="mu" style="margin-bottom:6px">📍 '+PL().n+'</div>'+(h?'<p class="mu">'+h+'</p>':'')+(rep?'<p style="font-style:italic">« '+rep+' »</p>':'')+bonus,[[_t('Bienvenue à bord !'),null]]));}
CM_ENT.type('capsule',{cree(e,a){e.f=a.f;e.ouvert=false;e.dit=false;},
  maj(e){if(e.ouvert)return;const d=Math.hypot(player.x-e.x,player.y-e.y);
    if(!e.dit&&d<9){e.dit=true;const p=iso(player.x,player.y,TH*2.6);floats.push({x:p[0],y:p[1],t:0,priority:2,txt:_t('📡 Signal de détresse tout près !'),c:'#8fe9ff',s:15});}
    if(d<1.25){e.ouvert=true;secourir(e);}}});

/* ---- le sac de Mara (chapitre 2 → 3 de l'histoire d'Ada) */
CM_ENT.type('mara',{cree(e){e.pris=false;},maj(e){if(e.pris||Math.hypot(player.x-e.x,player.y-e.y)>1.25)return;e.pris=true;const a=arcs().ada;if(!a||a.trouve)return;a.trouve=1;
  const p=iso(e.x,e.y,TH*2.4);floats.push({x:p[0],y:p[1],t:0,priority:3,txt:_t('🎒 Le sac de Mara'),c:'#ffe27a',s:17});run.loot.push(_t('🎒 Le sac de Mara'));cmPushFx({type:'ring',x:e.x,y:e.y,r:0,c:'255,226,122',big:1});CM_EV.emit('lieu.decouvert',{type:'sac'});save();e.mort=true;}});

/* ---- histoires de l'équipage, à l'ORION : au plus une fenêtre à la fois */
let attente=null;
function prochain(id){const f=CM_FICHES.lit('arc','arc_'+id);if(!f||!crewOn(id))return null;const a=arcs()[id];if(!a)return {f,init:true};
  const ch=f.valeurs.chapitres[a.c];if(!ch)return null;if(ch.declencheur==='site'?!a.trouve:S.runs-(a.r|0)<ch.sorties_min)return null;return {f,ch,n:a.c};}
/* une fenêtre déjà en attente bloque les suivantes ; si la file du jeu l'a abandonnée (purge, autre partie), elle expire au bout de 30 s */
function hub(){if(attente&&attente.owner===S&&Date.now()-attente.t<30000)return;for(const id of ['noe','ada']){const q=prochain(id);if(!q)continue;
    if(q.init){const r=narrativeCommit(['arcs'],[],()=>{arcs()[id]={c:0,r:S.runs};});if(!r.ok)return;continue;}
    const t={owner:S,id,t:Date.now()};attente=t;cmFile(()=>{if(attente!==t)return;attente=null;if(S!==t.owner||mode!=='hub')return;const q2=prochain(id);if(!q2||q2.init)return;const f=q2.f,ch=q2.ch;
      const lignes=(ch.lignes_si_ada&&crewOn('ada')?ch.lignes_si_ada:ch.lignes).map(k=>txt(f,k)),al=ch.album;
      const c=narrativeCommit(['arcs'],['album'],()=>{const a=arcs()[id];a.c=q2.n+1;a.r=S.runs;if(al)albumAdd(al.icone,txt(f,al.texte));});if(!c.ok)return;
      cmFenetre('<div style="font-size:40px">'+CREW[id].i+'</div><div class="nm" style="font-size:17px">'+CREW[id].n+' · '+txt(f,ch.titre)+'</div>'+lignes.map(l=>'<p class="mu" style="font-style:italic;text-align:left">« '+l+' »</p>').join('')+(ch.site?'<div class="card">📍 '+_t('Repère ajouté sur Kepra-7.')+'</div>':'')+(al?'<div class="card">📸 '+_t('Ajouté à l’album')+'</div>':''),[[_t('Continuer'),null]]);});
    return;}}

/* ---- dessins */
cmEntDessin('capsule',(e,t)=>{const k=TW/42,q=iso(e.x,e.y,0),x=q[0],y=q[1],pu=.5+.5*Math.sin(t*2.6+e.n);
  if(!e.ouvert){cx.globalAlpha=.25+.25*pu;cx.strokeStyle='#8fe9ff';cx.lineWidth=2*k;cx.beginPath();cx.ellipse(x,y,(14+8*pu)*k,(7+4*pu)*k,0,0,TAU);cx.stroke();cx.globalAlpha=1;}
  {const p=C.sprite77(e.ouvert?'capsule_ouverte':'capsule',x,y,k);if(p){if(!e.ouvert){cx.save();cx.globalCompositeOperation='lighter';const r=(4+3*pu)*k,gr=cx.createRadialGradient(p[0],p[1],0,p[0],p[1],r*2);gr.addColorStop(0,'rgba(255,80,50,'+(.5+.4*pu)+')');gr.addColorStop(1,'rgba(255,40,20,0)');cx.fillStyle=gr;cx.beginPath();cx.arc(p[0],p[1],r*2,0,TAU);cx.fill();cx.restore();}return;}}
  cx.fillStyle='rgba(0,0,0,.35)';cx.beginPath();cx.ellipse(x,y+1*k,15*k,6*k,0,0,TAU);cx.fill();
  cx.beginPath();cx.ellipse(x,y-6*k,15*k,8*k,-.25,0,TAU);cx.fillStyle='#d9dde3';cx.fill();cx.lineWidth=2*k;cx.strokeStyle='#101018';cx.stroke();
  cx.beginPath();cx.ellipse(x+4*k,y-8*k,6*k,4*k,-.25,0,TAU);cx.fillStyle=e.ouvert?'#2a2f3a':'#5ab8e8';cx.fill();cx.lineWidth=1.2*k;cx.stroke();
  cx.fillStyle='#e8643c';cx.fillRect(x-11*k,y-7*k,5*k,3*k);
  cx.beginPath();cx.moveTo(x-6*k,y-12*k);cx.lineTo(x-6*k,y-26*k);cx.strokeStyle='#101018';cx.lineWidth=1.6*k;cx.stroke();
  cx.beginPath();cx.arc(x-6*k,y-28*k,3.2*k,0,TAU);cx.fillStyle=e.ouvert?'#6a6a72':'rgba(255,90,60,'+(.55+.45*pu)+')';cx.fill();cx.lineWidth=1.2*k;cx.strokeStyle='#ffffff';cx.stroke();});
cmEntDessin('mara',(e,t)=>{const k=TW/42,q=iso(e.x,e.y,0),x=q[0],y=q[1],pu=.5+.5*Math.sin(t*2.2);
  cx.globalAlpha=.25+.25*pu;cx.strokeStyle='#ffe27a';cx.lineWidth=2*k;cx.beginPath();cx.ellipse(x,y,(12+6*pu)*k,(6+3*pu)*k,0,0,TAU);cx.stroke();cx.globalAlpha=1;
  cx.fillStyle='rgba(0,0,0,.35)';cx.beginPath();cx.ellipse(x,y+1*k,11*k,5*k,0,0,TAU);cx.fill();
  if(C.sprite77('mara',x,y,k))return;
  cx.beginPath();cx.moveTo(x-9*k,y);cx.quadraticCurveTo(x-10*k,y-14*k,x,y-15*k);cx.quadraticCurveTo(x+10*k,y-14*k,x+9*k,y);cx.closePath();cx.fillStyle='#8a5a32';cx.fill();cx.lineWidth=2*k;cx.strokeStyle='#101018';cx.stroke();
  cx.fillStyle='#c79a5a';cx.fillRect(x-5*k,y-9*k,10*k,4*k);
  cx.beginPath();cx.moveTo(x+12*k,y);cx.lineTo(x+12*k,y-24*k);cx.strokeStyle='#101018';cx.lineWidth=1.6*k;cx.stroke();cx.beginPath();cx.moveTo(x+12*k,y-24*k);cx.lineTo(x+21*k,y-20*k);cx.lineTo(x+12*k,y-16*k);cx.closePath();cx.fillStyle='#ffe27a';cx.fill();cx.lineWidth=1*k;cx.stroke();});

CM_MOD.pret('carte',{sortie,destinations:C.destinations,hub,_interne:Object.assign({capsuleAttendue,prochain,oublie:()=>{attente=null;}},{point:C.point,libre:C.libre,SLUG:C.SLUG})});
})();
