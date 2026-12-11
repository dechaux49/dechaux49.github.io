/* =====================================================================
   Castaway Miner — rendu réaliste (héros articulé, Kepra-7, LUMI, effets)
   Chargé après le jeu : remplace certaines fonctions de dessin si les
   images sont prêtes, sinon le jeu garde ses dessins d'origine.
   ===================================================================== */
/* Lot30 : portée commune, privée, aux modules IIFE du rendu. */
(function(){
const CM_BLANK_IMG='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
function cmDropSceneImage(im){try{if(im)im.src=CM_BLANK_IMG;}catch(e){}}
(function(){
'use strict';
const SRC=document.currentScript&&document.currentScript.src;
const BASE=SRC?SRC.replace(/[^\/?#]+([?#].*)?$/,''):'real/';

/* ---------- 1. images ---------- */
const NAMES=['lumi2','ship_broken','ship_scaff','ship_worn','ship_new','ground2','pick','cactus','v_lumi-blank','n-mfront','n-mback','n2-ffront','n2-fback'];
for(const p of ['hero-y','hero-z'])for(const q of ['torso','legN','legF','nU','nF','fU','fF'])NAMES.push(p+'-'+q);
const FAM={roche:['v_rock0','v_rock1','v_rock2','v_rock3'],fer:['v_iron0','v_iron1','v_iron2','v_iron3'],cuivre:['v_copper0','v_copper1','v_copper2'],rubis:['v_ruby0','v_ruby1','v_ruby2']};
for(const k of ['glace','argent','saphir','cryonite','ambre','amethyste','sporedor','luminite','obsidienne','soufre','magmatite','plasmite','ardoise','iridium','ether','neant','sable','perle','nacre','abyssite','tourbe','jade','seve','chlorite'])FAM[k]=['o_'+k];
for(const k in FAM)NAMES.push(...FAM[k]);
const IM={};let left=NAMES.length,READY=false,FAILED=false;
/* Rév.155 (lots ChatGPT N164/N165/N166) : avant, une seule image ratée (réseau) bloquait READY pour toute la session.
   Maintenant chaque image ratée est réessayée : 2 s, 4 s, 8 s… (60 s au plus, avec un peu de hasard), 6 essais en vol au plus,
   et tout de suite à l'événement « online » (indice seulement : navigator.onLine n'est pas fiable, MDN). READY = toutes les images chargées. */
/* Rév.171 : le pré-décodage des images du héros (Rév.170, cmWarm170) est retiré : sur 5 essais, 1 seul montrait le gain (62→2 décodages), les 4 autres 53–65 décodages comme sans lui (cache de décodage du navigateur vidé avant usage). */
const RT70={wait:[],fly:0,fails:0};
function load70(n,k){const i=new Image();i.decoding='async';IM[n]=i;let fin=false;
  /* Rév.160 (lot ChatGPT N167, vérifié dans le jeu) : une requête bloquée, sans réponse ni erreur, n'était jamais relancée → délai maximal 20 s par tentative */
  const fail=()=>{if(fin)return;fin=true;clearTimeout(to);i.onload=i.onerror=null;try{i.removeAttribute('src');}catch(e){}if(k)RT70.fly--;FAILED=true;RT70.fails++;RT70.wait.push([n,k+1,Date.now()+Math.min(60000,2000*2**Math.min(k,5))*(.75+Math.random()*.5)]);rt70Pump();};
  const to=setTimeout(fail,20000);
  i.onload=()=>{if(fin)return;fin=true;clearTimeout(to);if(k)RT70.fly--;if(--left===0){READY=true;FAILED=false;try{if(typeof mode!=='undefined'&&mode==='hub'&&typeof renderHub==='function')renderHub();}catch(e){}}rt70Pump();};
  i.onerror=fail;
  i.src=BASE+n+'.webp';}
let rt70T=0;
function rt70Pump(){clearTimeout(rt70T);if(!RT70.wait.length)return;const now=Date.now();let soon=Infinity;
  for(let j=0;j<RT70.wait.length&&RT70.fly<6;){const w=RT70.wait[j];if(w[2]<=now){RT70.wait.splice(j,1);RT70.fly++;load70(w[0],w[1]);}else{soon=Math.min(soon,w[2]);j++;}}
  if(RT70.wait.length&&soon<Infinity)rt70T=setTimeout(rt70Pump,Math.max(200,soon-now));}
window.addEventListener('online',()=>{for(const w of RT70.wait)w[2]=0;rt70Pump();});
for(const n of NAMES)load70(n,0);
window.REAL={get ready(){return READY;},IM,RT70};

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,x)=>a+(b-a)*x;
const EIO=x=>x<.5?2*x*x:1-Math.pow(-2*x+2,2)/2,EIN3=x=>x*x*x,EOUT=x=>1-(1-x)*(1-x);
const kepra=()=>{try{return S&&Math.min(S.planet,PLANETS.length-1)===0;}catch(e){return false;}};

/* ---------- 2. géométrie des personnages (coordonnées des images d'origine) ---------- */
const HEROS={
 m:{p:'hero-y',H:615,W:252,fsh:[203,150],fel:[222,228],fhd:[236,312],nsh:[62,150],nel:[46,255],nhd:[52,345],nHip:[95,312],fHip:[152,308],cx:122,front:'n-mfront'},
 f:{p:'hero-z',H:620,W:248,fsh:[198,142],fel:[210,238],fhd:[224,322],nsh:[58,140],nel:[36,235],nhd:[36,322],nHip:[98,302],fHip:[160,300],cx:125,front:'n2-ffront'}};
const PICK={grip:[165,385],grip2:[350,385],head:[950,385],W:1062,H:768};
const HH=250,OW=600,OH=560,OX=300,OY=500;   // repère interne : héros de 250 unités

/* ---------- 3. skins : recoloration de la combinaison ---------- */
const SKC={};
// Keep the equipped and crew costumes; shop previews live until the next non-shop render.
let cmSkinEquipped=null,cmSkinShop=null;
function cmTrimSkins(){
  const equipped=META.skin||'nasa',shop=mode==='hub'&&tab==='shop'&&shopTab==='style';
  if(equipped===cmSkinEquipped&&shop===cmSkinShop)return;
  cmSkinEquipped=equipped;cmSkinShop=shop;
  if(shop)return;
  for(const key in SKC){const id=key.slice(key.lastIndexOf('|')+1);if(id!==equipped&&id!=='c_noe'&&id!=='c_lina'&&id!=='c_ada'){const c=SKC[key];delete SKC[key];if(c instanceof HTMLCanvasElement){c.width=0;c.height=0;}}}
}
function hexRGB(h){h=String(h||'#fff').replace('#','');if(h.length===3)h=h.split('').map(c=>c+c).join('');const n=parseInt(h,16);return[(n>>16)&255,(n>>8)&255,n&255];}
// FIFO admission; current rendered image is never retired during its synchronous draw.
const CM_SKIN_PIXELS=6*1048576;
function cmSkinRoom(pixels){if(!Number.isFinite(pixels)||pixels<=0||pixels>2*1048576)return false;let used=0;const keys=Object.keys(SKC);for(const k of keys){const c=SKC[k];if(c instanceof HTMLCanvasElement)used+=c.width*c.height;}
  for(const k of keys){if(used+pixels<=CM_SKIN_PIXELS)break;const c=SKC[k];if(!(c instanceof HTMLCanvasElement))continue;used-=c.width*c.height;delete SKC[k];cmRetireSurface(c);}return used+pixels<=CM_SKIN_PIXELS;}
function skinImg(name,skinId){
  cmTrimSkins();
  const im=IM[name];if(!skinId||skinId==='nasa'||!im||!im.width)return im;
  const key=name+'|'+skinId;if(SKC[key]!==undefined){const cached=SKC[key];if(typeof cached==='number'){if(performance.now()<cached)return im;delete SKC[key];}else{if(cmStaticReady164(cached))return cached;delete SKC[key];cmRetireSurface(cached);}}
  let sk=null;try{sk=SKINS.find(z=>z.id===skinId);}catch(e){}
  if(!sk||!cmSkinRoom(im.width*im.height))return im;
  let c=null;try{
    c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');if(!g||g.isContextLost?.())throw Error('skin context unavailable');g.drawImage(im,0,0);
    const d=g.getImageData(0,0,c.width,c.height),a=d.data,S1=hexRGB(sk.suit),A1=hexRGB(sk.acc);
    if(sk.motif){cmMotif77(d,c.width,c.height,sk,name);g.putImageData(d,0,0);cmStaticWatch164(c,g);SKC[key]=c;return c;}
    for(let i=0;i<a.length;i+=4){if(a[i+3]<8)continue;const r=a[i],gg=a[i+1],b=a[i+2],mx=Math.max(r,gg,b),mn=Math.min(r,gg,b),v=mx/255,s=mx?(mx-mn)/mx:0;
      let h=0;if(mx!==mn){if(mx===r)h=((gg-b)/(mx-mn))%6;else if(mx===gg)h=(b-r)/(mx-mn)+2;else h=(r-gg)/(mx-mn)+4;h*=60;if(h<0)h+=360;}
      let T=null,w=0;
      if(s<.24&&v>.42){T=S1;w=clamp((.24-s)/.12,0,1)*clamp((v-.42)/.15,0,1);}          // tissu blanc
      else if(h>4&&h<42&&s>.38&&v>.25){T=A1;w=clamp((s-.38)/.15,0,1);}                  // plaques orange
      if(!T)continue;const L=(r*.3+gg*.59+b*.11)/255,f=Math.min(1.6,L/.78);
      a[i]=lerp(r,clamp(T[0]*f,0,255),w);a[i+1]=lerp(gg,clamp(T[1]*f,0,255),w);a[i+2]=lerp(b,clamp(T[2]*f,0,255),w);}
    g.putImageData(d,0,0);cmStaticWatch164(c,g);SKC[key]=c;return c;
  }catch(e){if(c){c.width=0;c.height=0;}SKC[key]=performance.now()+1000;return im;}
}

/* v77 — TENUES À MOTIFS : seule la combinaison (tissu clair et plaques orange) change ; la tête est épargnée
   (le haut de l'image : 20 % pour le corps entier, 38 % pour le buste articulé). Motifs calculés, aucune image ajoutée.
   Bruit à valeurs (grille tirée d'un germe fixe, lissée) : le même motif à chaque ouverture du jeu. */
function cmBruit77(sc,seed){const R=n=>{let x=Math.sin(n*12.9898+seed*78.233)*43758.5453;return x-Math.floor(x);};
  return (x,y)=>{const gx=x/sc,gy=y/sc,i=Math.floor(gx),j=Math.floor(gy),fx=gx-i,fy=gy-j,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy),h=(a,b)=>R(a*157+b*313);
    return (h(i,j)*(1-u)+h(i+1,j)*u)*(1-v)+(h(i,j+1)*(1-u)+h(i+1,j+1)*u)*v;};}
const CM_MOTIF77={
  camo:(x,y,N)=>N.a(x,y)>.55?[74,90,48]:N.b(x,y)>.6?[138,122,74]:[107,122,68],
  tigre:(x,y,N)=>Math.sin(y*.5+x*.22+N.a(x,y)*6)>.5?[26,20,16]:[255,138,26],
  arcenciel:(x,y,N,H)=>{const h=((y/H)*6)%6,c=1,X=1-Math.abs(h%2-1),k=[[c,X,0],[X,c,0],[0,c,X],[0,X,c],[X,0,c],[c,0,X]][Math.floor(h)%6];return k.map(t=>76+179*t);},
  chrome:(x,y)=>{const t=Math.sin(x*.14+y*.04)*.5+.5;return [92+152*t,100+148*t,112+143*t];},
  lave:(x,y,N)=>Math.abs(N.a(x,y)-.5)<.05?[255,200,80]:[36,22,15],
  arcade:(x,y)=>((Math.floor(x/7)+Math.floor(y/7))%2===0)?[48,224,255]:[255,58,208],
  cosmos:(x,y,N)=>N.c(x,y)>.93?[255,255,255]:[26*(.7+.6*N.b(x,y)),22*(.7+.6*N.b(x,y)),96*(.7+.6*N.b(x,y))],
  or:(x,y)=>{const t=Math.sin(x*.1-y*.06)*.5+.5;return [168+87*t,120+106*t,26+96*t];},
  pyjama:(x)=>Math.floor(x/5)%2===0?[106,160,255]:[244,248,255],
  banane:(x,y,N)=>N.c(x,y)>.82?[106,58,16]:[255,224,42]};
function cmMotif77(d,W,H,sk,name){const a=d.data,f=CM_MOTIF77[sk.motif];if(!f)return;const A1=hexRGB(sk.acc);
  const N={a:cmBruit77(14,1),b:cmBruit77(9,2),c:cmBruit77(2.2,6)};let top=H,bot=0;
  for(let y=0;y<H;y++){for(let x=0;x<W;x++)if(a[(y*W+x)*4+3]>8){if(y<top)top=y;bot=y;break;}}
  if(bot<=top)return;const frac=/torso/.test(name)?.38:/^h_|^n2?-/.test(name)?.20:0,cut=top+frac*(bot-top),bh=bot-top+1;
  for(let y=0;y<H;y++){const corps=frac?Math.min(1,Math.max(0,(y-cut)/6)):1;if(corps<=0)continue;
    for(let x=0;x<W;x++){const i=(y*W+x)*4;if(a[i+3]<8)continue;const r=a[i],gg=a[i+1],b=a[i+2],mx=Math.max(r,gg,b),mn=Math.min(r,gg,b),v=mx/255,s=mx?(mx-mn)/mx:0;
      let h=0;if(mx!==mn){if(mx===r)h=((gg-b)/(mx-mn))%6;else if(mx===gg)h=(b-r)/(mx-mn)+2;else h=(r-gg)/(mx-mn)+4;h*=60;if(h<0)h+=360;}
      const tissu=clamp((.42-s)/.12,0,1)*clamp((v-.30)/.12,0,1)*((h<60||s<.12)?1:0)*corps;
      const plaque=(1-tissu)*clamp((s-.42)/.12,0,1)*((h>4&&h<40)?1:0)*clamp((v-.22)/.1,0,1)*corps;
      if(tissu<=0&&plaque<=0)continue;const L=(r*.3+gg*.59+b*.11)/255,k=Math.min(1.5,.35+L);
      let T=null,w=0;if(tissu>0){T=f(x,y-top,N,bh);w=tissu;}else{T=A1;w=plaque;}
      a[i]=lerp(r,clamp(T[0]*k,0,255),w);a[i+1]=lerp(gg,clamp(T[1]*k,0,255),w);a[i+2]=lerp(b,clamp(T[2]*k,0,255),w);}}}

/* ---------- 4. animation : ressorts + images clés ---------- */
function spring(st,k,target,dt,stiff,damp){const J=st.J,V=st.V;if(J[k]===undefined){J[k]=target;V[k]=0;}if(damp===undefined)damp=2*Math.sqrt(stiff);
  const n=Math.max(1,Math.ceil(dt/.008)),h=dt/n;for(let i=0;i<n;i++){V[k]+=(stiff*(target-J[k])-damp*V[k])*h;J[k]+=V[k]*h;}return J[k];}
// coup de pioche du jeu : l'impact tombe à la moitié du geste (comme doStrike)
//      p     poingX poingY manche accroupi buste  jambeAv jambeAr
const KF=[
 [0.00,   28, -128,   0.50,   2,   0.05,  -0.16, 0.22, EIO],
 [0.34,  -24, -246,  -3.80,  -7,  -0.19,  -0.22, 0.28, EOUT],
 [0.40,  -28, -250,  -3.95,  -8,  -0.21,  -0.22, 0.28, EIN3],
 [0.50,   54, -110,   0.70,  24,   0.32,  -0.36, 0.44, EOUT],
 [0.62,   50, -114,   0.88,  20,   0.26,  -0.34, 0.42, EIO],
 [1.00,   28, -128,   0.50,   2,   0.05,  -0.16, 0.22, null]];
function swingPose(p){let i=0;while(i<KF.length-2&&p>=KF[i+1][0])i++;const A=KF[i],B=KF[i+1];const x=A[8]((p-A[0])/(B[0]-A[0]));
  const arc=Math.sin(x*Math.PI)*((i===0)?-10:(i===2)?-26:0);
  return{gx:lerp(A[1],B[1],x)+arc*.4,gy:lerp(A[2],B[2],x)+arc,hd:lerp(A[3],B[3],x),drop:lerp(A[4],B[4],x),lean:lerp(A[5],B[5],x),legN:lerp(A[6],B[6],x),legF:lerp(A[7],B[7],x)};}
function ik2(S0,T0,l1,l2){const dx=T0[0]-S0[0],dy=T0[1]-S0[1];const d=clamp(Math.hypot(dx,dy),Math.abs(l1-l2)+.5,l1+l2-.3);const base=Math.atan2(dy,dx);
  const off=Math.acos(clamp((l1*l1+d*d-l2*l2)/(2*l1*d),-1,1));
  // Only the selected elbow needs its x coordinate and distal angle. Preserve the tie-break.
  const a=base+off,b=base-off,ay=S0[1]+Math.sin(a)*l1,by=S0[1]+Math.sin(b)*l1,first=ay>by,a1=first?a:b;
  const E=[S0[0]+Math.cos(a1)*l1,first?ay:by];return{a1,E,a2:Math.atan2(T0[1]-E[1],T0[0]-E[0])};}   // coude vers le bas
const STATES=new Map();
function cmHeroSurfaceDrop(st){if(st?.OC){cmRetireSurface(st.OC);st.OC=null;st.g=null;st.R=0;}}
function cmDropHeroState(key){cmHeroSurfaceDrop(STATES.get(key));STATES.delete(key);}
// Limit the sum of secondary articulation buffers; animation state is preserved.
function cmHeroSurfaceRoom(owner,pixels){let used=0;for(const st of STATES.values())if(st!==owner&&st.OC)used+=st.OC.width*st.OC.height;
  for(const st of STATES.values()){if(used+pixels<=4*1048576)break;if(st===owner||!st.OC)continue;used-=st.OC.width*st.OC.height;cmHeroSurfaceDrop(st);}}

window.cmReleaseHeroRun=()=>{cmDropHeroState('player');cmDropHeroState('Fplayer');};
function stateFor(a,key){const owned=key==='player'||key==='Fplayer';let st=STATES.get(key);if(st&&owned&&st.owner!==a){cmDropHeroState(key);st=null;}if(!st){st={J:{},V:{},walkPh:0,last:null,lt:null,OC:null,g:null,R:0,owner:owned?a:null};STATES.set(key,st);if(STATES.size>40)cmDropHeroState(STATES.keys().next().value);}return st;}

/* ---------- 5. le héros ---------- */
// Lot34: immutable skeleton geometry; dynamic joint pose and matrix transforms remain unchanged.
const cmHeroGeometry=new WeakMap();
function cmHeroGeom(P){let v=cmHeroGeometry.get(P);if(v)return v;
  const sc=HH/P.H,ox=-P.W*sc*.48,oy=-P.H*sc,S=(x,y)=>[ox+x*sc,oy+y*sc];
  const hipC=S((P.nHip[0]+P.fHip[0])/2,(P.nHip[1]+P.fHip[1])/2),legLen=(P.H-P.nHip[1])*sc;
  const L1=Math.hypot(P.fel[0]-P.fsh[0],P.fel[1]-P.fsh[1])*sc,L2=Math.hypot(P.fhd[0]-P.fel[0],P.fhd[1]-P.fel[1])*sc*1.05;
  const r1=Math.atan2(P.fel[1]-P.fsh[1],P.fel[0]-P.fsh[0]),r2=Math.atan2(P.fhd[1]-P.fel[1],P.fhd[0]-P.fel[0]);
  const n1=Math.hypot(P.nel[0]-P.nsh[0],P.nel[1]-P.nsh[1])*sc,n2=Math.hypot(P.nhd[0]-P.nel[0],P.nhd[1]-P.nel[1])*sc;
  const nr1=Math.atan2(P.nel[1]-P.nsh[1],P.nel[0]-P.nsh[0]),nr2=Math.atan2(P.nhd[1]-P.nel[1],P.nhd[0]-P.nel[0]);
  v={sc,ox,oy,S,hipC,legLen,L1,L2,r1,r2,n1,n2,nr1,nr2};cmHeroGeometry.set(P,v);return v;}
function drawHeroR(a,t,skinId,scale){
  const P=HEROS[(typeof FEM==='function'&&FEM())?'f':'m'];
  const k=scale||TW/60,targetH=(scale?52:62)*k,u=targetH/HH;
  const s0=a.sx!==undefined?[a.sx,a.sy]:iso(a.x,a.y);
  const isPl=(typeof player!=='undefined'&&a===player);
  const st=stateFor(a,isPl?'player':'k'+Math.round(k*10)+'|'+(a.sx!==undefined?'s':'w'));
  const dt=st.lt===null?0:clamp(t-st.lt,0,.05);st.lt=t;
  // offscreen à la bonne résolution
  const dpr=(typeof DPR!=='undefined'?DPR:1),want=clamp(u*dpr,.15,2.2),R=st.OC&&want<=st.R&&want>=st.R-1/16?st.R:Math.min(2.2,Math.ceil(want*32)/32);
  if(st.OC&&(!st.g||st.g.isContextLost?.())){cmRetireSurface(st.OC);st.OC=null;st.g=null;st.R=0;}
  if(!st.OC||st.R!==R){st.OC=st.OC||document.createElement('canvas');const w=Math.ceil(OW*R),h=Math.ceil(OH*R);cmHeroSurfaceRoom(st,w*h);if(st.OC.width!==w)st.OC.width=w;if(st.OC.height!==h)st.OC.height=h;st.g=st.OC.getContext('2d');st.R=R;}
  if(!st.g||st.g.isContextLost?.()){cmRetireSurface(st.OC);st.OC=null;st.g=null;st.R=0;throw Error('hero context unavailable');}
  const g=st.g,J=st.J;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,st.OC.width,st.OC.height);g.setTransform(R,0,0,R,R*OX,R*OY);
  // marche
  const moving=!!a.moving;
  if(a.x!==undefined){const fallback=st.last&&moving?Math.hypot(a.x-st.last[0],a.y-st.last[1]):0;st.walkPh+=cmHeroDelta58(a,st,isPl,fallback)*3.6;if(st.last){st.last[0]=a.x;st.last[1]=a.y;}else st.last=[a.x,a.y];}
  if(moving&&a.x===undefined)st.walkPh+=dt*9;
  const tool=a.tool||(typeof curTool==='function'?curTool():{id:'pioche'});const ranged=!!tool.beam;
  const swingP=(a.swing>0&&a.swingDur)?clamp(1-a.swing/a.swingDur,0,1):-1;
  const ready=isPl&&!moving&&typeof target!=='undefined'&&target&&!target.dead&&!ranged;
  const mining=swingP>=0&&!ranged,poseMine=mining||ready;
  const jet=isPl||a.sx!==undefined?(typeof GL==='function'&&GL('jetpack')>=1):false;
  const s=Math.sin(st.walkPh),c=Math.cos(st.walkPh),breath=Math.sin(t*2.3);
  const T={legN:-.03+.02*Math.sin(t*.8),legF:.05,drop:.6*breath,lean:.015*Math.sin(t*.8),sway:1.5*Math.sin(t*.8),
    gx:40,gy:-124,fhd:1.48,nsh:1.62+.03*breath,nel:-.12,liftN:0,liftF:0,tilt:0,hover:0};
  if(moving&&!jet){T.legN=-.42*s;T.legF=.42*s;T.liftN=Math.max(0,-c)*9;T.liftF=Math.max(0,c)*9;T.drop=-Math.abs(c)*5+3;T.lean=.06;T.tilt=.03*s;T.sway=0;
    T.nsh=1.62+.28*s;T.nel=-.2-.22*Math.max(0,s);T.gx=40+4*s;T.gy=-126+2*Math.abs(c);T.fhd=1.40-.12*s;}
  if(jet){T.hover=14+3*Math.sin(t*3.1);if(moving){T.legN=.18;T.legF=.32;T.lean=.14;T.liftN=4;T.liftF=2;T.sway=0;}else{T.legN=.06;T.legF=.14;}}
  if(ranged){T.gx=70;T.gy=-150;T.fhd=-.05;if(a.swing>0)T.lean=-.04;}
  if(poseMine){const kf=swingPose(mining?swingP:0);T.gx=kf.gx;T.gy=kf.gy;T.fhd=kf.hd;T.drop=kf.drop;T.lean=kf.lean;if(!jet){T.legN=kf.legN;T.legF=kf.legF;}T.sway=0;T.tilt=mining&&swingP>.48&&swingP<.66?.03:0;}
  const sf=moving?260:140;for(const q of ['legN','legF','liftN','liftF','tilt','sway','hover'])spring(st,q,T[q],dt,sf);
  spring(st,'drop',T.drop,dt,poseMine?900:200,poseMine?38:undefined);spring(st,'lean',T.lean,dt,poseMine?600:120,poseMine?36:undefined);
  for(const q of ['gx','gy','fhd']){if(mining){J[q]=T[q];st.V[q]=0;}else spring(st,q,T[q],dt,ready?260:110);}
  spring(st,'nsh',T.nsh,dt,320);spring(st,'nel',T.nel,dt,320);
  if(poseMine||ranged){J.ik=Math.min(1,(J.ik||0)+dt*6);st.V.ik=0;}else spring(st,'ik',0,dt,200);
  // géométrie
  const {sc,ox,oy,S,hipC,legLen,L1,L2,r1,r2,n1,n2,nr1,nr2}=cmHeroGeom(P),drop=J.drop-J.hover;
  const sq=clamp((legLen-J.drop)/legLen,.82,1.08);
  const IMG=n=>skinImg(n,skinId);
  function leg(n,hip,an,lift){const h=S(hip[0],hip[1]);g.save();try{g.translate(h[0]+J.sway*.5,h[1]+drop-lift);g.rotate(an);g.scale(1,sq);g.drawImage(IMG(n),-hip[0]*sc,-hip[1]*sc,P.W*sc,P.H*sc);}finally{g.restore();}}
  const upper=new DOMMatrix().translate(hipC[0]+J.sway,hipC[1]+drop).rotate((J.lean+J.tilt)*57.3).scale(1,1+.012*breath).translate(-hipC[0],-hipC[1]);
  const tp=(x,y)=>{const q=upper.transformPoint(new DOMPoint(x,y));return[q.x,q.y];};
  const fS=tp(...S(P.fsh[0],P.fsh[1]));
  const fF=tp(J.gx,J.gy-J.hover),sol=ik2(fS,fF,L1,L2),a1=sol.a1,a2=sol.a2,fE=sol.E;
  const hd=J.fhd,psc=HH/949*.40,hdir=[Math.cos(hd),Math.sin(hd)];
  const G2=[fF[0]+hdir[0]*(PICK.grip2[0]-PICK.grip[0])*psc,fF[1]+hdir[1]*(PICK.grip2[0]-PICK.grip[0])*psc];
  const realPick=(tool.id==='pioche'||tool.id==='t1');
  function drawToolR(){g.save();try{g.translate(fF[0],fF[1]);g.rotate(hd);
    if(realPick){if(tool.id==='t1')g.filter='saturate(.25) brightness(1.05)';if(mining&&swingP>.42&&swingP<.6){g.shadowColor='#5ff';g.shadowBlur=(typeof GFX!=='undefined'&&GFX.q>1)?18:0;}
      g.drawImage(IM.pick,-PICK.grip[0]*psc,-PICK.grip[1]*psc,PICK.W*psc,PICK.H*psc);g.filter='none';}
    else if(typeof drawTool==='function'){const prev=cx;cx=g;try{g.rotate(0);drawTool(tool,250/47*1.05,t,a.swing>0);}catch(e){}finally{cx=prev;}}
    }finally{g.restore();}}
  function farUpper(){g.save();try{g.translate(fS[0],fS[1]);g.rotate(a1-r1);g.drawImage(IMG(P.p+'-fU'),-P.fsh[0]*sc,-P.fsh[1]*sc,P.W*sc,P.H*sc);}finally{g.restore();}}
  function farLower(){drawToolR();g.save();try{g.translate(fE[0],fE[1]);g.rotate(a2-r2);g.drawImage(IMG(P.p+'-fF'),-P.fel[0]*sc,-P.fel[1]*sc,P.W*sc,P.H*sc);}finally{g.restore();}}
  const nS=tp(...S(P.nsh[0],P.nsh[1]));
  let b1=J.nsh,b2=J.nsh+J.nel;
  if(J.ik>.01){const so=ik2(nS,ranged?[fF[0]+hdir[0]*20,fF[1]+hdir[1]*20]:G2,n1,n2),w=clamp(J.ik,0,1);const da=(x,y)=>{let q=y-x;while(q>Math.PI)q-=2*Math.PI;while(q<-Math.PI)q+=2*Math.PI;return x+q;};b1=lerp(b1,da(b1,so.a1),w);b2=lerp(b2,da(b2,so.a2),w);}
  const nE=[nS[0]+Math.cos(b1)*n1,nS[1]+Math.sin(b1)*n1];
  // jetpack (derrière le dos)
  if(jet){const jb=tp(...S(P.p==='hero-y'?40:36,170));for(const dx of [-9,9]){g.save();try{g.translate(jb[0]+dx,jb[1]);
      const fl=moving?1:.55,len=(26+10*Math.sin(t*31+dx))*fl;const fg=g.createLinearGradient(0,40,0,40+len);fg.addColorStop(0,'rgba(190,240,255,.95)');fg.addColorStop(.35,'rgba(90,170,255,.8)');fg.addColorStop(1,'rgba(60,90,255,0)');
      g.fillStyle=fg;g.beginPath();g.moveTo(-6,40);g.quadraticCurveTo(0,40+len*1.2,6,40);g.fill();
      const bg=g.createLinearGradient(-8,0,8,0);bg.addColorStop(0,'#3d4350');bg.addColorStop(.5,'#9aa3b5');bg.addColorStop(1,'#2a2e38');g.fillStyle=bg;g.fillRect(-8,-6,16,46);g.fillStyle='#d8682a';g.fillRect(-8,4,16,5);g.fillStyle='#1c1f26';g.fillRect(-6,38,12,5);}finally{g.restore();}}}
  leg(P.p+'-legF',P.fHip,J.legF,J.liftF);
  const front=fF[1]>fS[1]+6&&fF[0]>fS[0]-38;
  farUpper();if(!front)farLower();
  leg(P.p+'-legN',P.nHip,J.legN,J.liftN);
  g.save();try{g.setTransform(new DOMMatrix([R,0,0,R,R*OX,R*OY]).multiply(upper));g.drawImage(IMG(P.p+'-torso'),ox,oy,P.W*sc,P.H*sc);}finally{g.restore();}
  if(front)farLower();
  g.save();try{g.translate(nE[0],nE[1]);g.rotate(b2-nr2);g.drawImage(IMG(P.p+'-nF'),-P.nel[0]*sc,-P.nel[1]*sc,P.W*sc,P.H*sc);}finally{g.restore();}
  g.save();try{g.translate(nS[0],nS[1]);g.rotate(b1-nr1);g.drawImage(IMG(P.p+'-nU'),-P.nsh[0]*sc,-P.nsh[1]*sc,P.W*sc,P.H*sc);}finally{g.restore();}
  // bouclier énergétique
  if(typeof GL==='function'&&GL('shield')>=1&&(isPl||a.sx!==undefined)){g.save();try{g.strokeStyle='rgba(111,227,255,'+(.22+.08*Math.sin(t*3))+')';g.lineWidth=4;g.beginPath();g.ellipse(0,-130-J.hover,95,150,0,0,7);g.stroke();}finally{g.restore();}}
  // demi-tour en volume
  let face=a.face||1;
  // Lot147: the articulated fallback must show the swing rather than the
  // static frontal sprite during a turn. Lock the side to the strike origin.
  if(isPl&&mining){
    const aim=a.swingAim;
    if(st.artStrikeAim!==aim||st.artStrikeFace===undefined){
      const valid=aim&&[aim.x,aim.y,aim.fromX,aim.fromY].every(Number.isFinite);
      const dx=valid?(aim.x-aim.fromX)-(aim.y-aim.fromY):0;
      st.artStrikeFace=Math.abs(dx)>1e-6?(dx<0?-1:1):(face<0?-1:1);
      st.artStrikeAim=aim;
    }
    face=st.artStrikeFace;J.yaw=face*45;st.V.yaw=0;
  }else{st.artStrikeAim=undefined;st.artStrikeFace=undefined;spring(st,'yaw',face*45,dt,55,2*Math.sqrt(55)*1.05);}
  /* v76 glissade : l'héroïne (dessin articulé) se penche et s'étire comme le héros.
     v77 : et, comme lui, trois copies lumineuses derrière elle (même image du moment, aucune image créée). */
  const E76h=isPl&&a.esq76&&Number.isFinite(a.esq76.rot)?a.esq76:null;
  const passe=(gx,gy,al)=>{cx.save();try{cx.translate(s0[0]+gx,s0[1]+gy);cx.globalAlpha*=(a.alpha===undefined?1:a.alpha)*al;if(al<1)cx.globalCompositeOperation='lighter';
  if(al===1){const hv=clamp(J.hover/14,0,1),sr=targetH*.27*(1-.3*hv),sg=hv===0?cmHeroGradient64('rest',sr):cx.createRadialGradient(0,0,1,0,0,sr);if(hv!==0){sg.addColorStop(0,'rgba(0,0,0,'+(.5-.2*hv)+')');sg.addColorStop(1,'rgba(0,0,0,0)');}cx.fillStyle=sg;cx.beginPath();cx.ellipse(0,0,sr,sr*.32,0,0,7);cx.fill();}
  if(E76h){cx.rotate(-((a.face||1)>=0?1:-1)*E76h.rot);cx.scale(E76h.sx,E76h.sy);}
  cx.scale(u,u);
  const ay=Math.abs(J.yaw),fw=clamp((24-ay)/12,0,1);
  const drawFront=al=>{const im=IMG(P.front);if(!im||!im.width)return;const fh=HH*.985,w=im.width*fh/im.height;const sx=.82+.18*Math.cos(J.yaw*Math.PI/90);
    cx.save();try{cx.globalAlpha*=al;cx.translate(0,J.drop*.5-J.hover);cx.scale(sx,1);
    if(realPick){cx.save();try{cx.translate(-w/2+(J.yaw>=0?.92:.08)*w,-fh*.47);cx.rotate(1.5);if(tool.id==='t1')cx.filter='saturate(.25) brightness(1.05)';cx.drawImage(IM.pick,-PICK.grip[0]*psc,-PICK.grip[1]*psc,PICK.W*psc,PICK.H*psc);}finally{cx.restore();}}
    cx.drawImage(im,-w/2,-fh,w,fh);
    // The full frontal sprite has no articulated tool layer; draw the equipped tool explicitly.
    if(!realPick&&typeof drawTool==='function'){cx.save();try{cx.translate(-w/2+(J.yaw>=0?.86:.14)*w,-fh*.47);cx.scale(J.yaw>=0?1:-1,1);cx.rotate(ranged?-.12:.75);drawTool(tool,HH/47*1.05,t,a.swing>0);}finally{cx.restore();}}
    }finally{cx.restore();}};
  const cyl=ox+P.cx*sc,RR=P.W*sc*.5;
  if(fw>=.5){drawFront(1);if(fw<1)blitYaw(st,J.yaw,cyl,RR,1-fw);}else{blitYaw(st,J.yaw,cyl,RR,1);if(fw>0)drawFront(fw);}
  }finally{cx.restore();}};
  if(E76h&&Array.isArray(E76h.ga))for(let i=2;i>=0;i--){const g=E76h.ga[i];if(g>0&&Number.isFinite(E76h.gx[i])&&Number.isFinite(E76h.gy[i]))passe(E76h.gx[i],E76h.gy[i],g);}
  passe(0,0,1);
  // traces de pas
  if(isPl&&moving&&!jet&&typeof T!=='undefined'){const ph=Math.floor(st.walkPh/Math.PI);if(ph!==st.lastStep){st.lastStep=ph;PRINTS.push({x:a.x,y:a.y,t:t,side:ph%2?1:-1,f:face});if(PRINTS.length>40)PRINTS.shift();}}
}

/* ---------- 5b. héros image par image (planches du stagiaire) ---------- */
const HF={"ref": 280, "A20": [102.0, 296, 0.87], "A21": [124.0, 293, 0.87], "A22": [99.0, 284, 0.87], "A23": [102.0, 282, 0.87], "A24": [108.0, 286, 0.87], "A25": [106.0, 273, 0.87], "A26": [90.0, 217, 0.87], "A32": [175.0, 269, 0.87], "A33": [147.0, 289, 0.87], "W00": [88.1, 290, 1], "W01": [88.1, 290, 1], "W02": [88.1, 290, 1], "W03": [88.1, 290, 1], "W04": [88.1, 290, 1], "W05": [88.1, 290, 1], "W06": [88.1, 290, 1], "W07": [88.1, 290, 1], "W08": [88.1, 290, 1], "W09": [88.1, 290, 1], "W10": [88.1, 290, 1], "W11": [88.1, 290, 1], "W12": [88.1, 290, 1], "W13": [88.1, 290, 1], "W14": [88.1, 290, 1], "B00": [96.0, 286, 1], "B01": [96.0, 286, 1], "B02": [96.0, 286, 1], "B03": [96.0, 286, 1], "B04": [96.0, 286, 1], "B05": [96.0, 286, 1], "B06": [96.0, 286, 1], "B07": [96.0, 286, 1], "B08": [96.0, 286, 1], "B09": [96.0, 286, 1], "B10": [96.0, 286, 1], "B11": [96.0, 286, 1], "B12": [96.0, 286, 1], "B13": [96.0, 286, 1], "B14": [96.0, 286, 1], "I00": [125.3, 294, 0.82], "I01": [125.3, 294, 0.82], "I02": [125.3, 294, 0.82], "I03": [125.3, 294, 0.82], "I04": [125.3, 294, 0.82], "I05": [125.3, 294, 0.82], "I06": [125.3, 294, 0.82], "I07": [125.3, 294, 0.82], "I08": [125.3, 294, 0.82], "I09": [125.3, 294, 0.82], "I10": [125.3, 294, 0.82], "I11": [125.3, 294, 0.82], "I12": [125.3, 294, 0.82], "I13": [125.3, 294, 0.82], "I14": [125.3, 294, 0.82], "I15": [125.3, 294, 0.82], "I16": [125.3, 294, 0.82], "I17": [125.3, 294, 0.82], "I18": [125.3, 294, 0.82], "I19": [125.3, 294, 0.82], "I20": [125.3, 294, 0.82], "I21": [125.3, 294, 0.82], "I22": [125.3, 294, 0.82], "I23": [125.3, 294, 0.82], "P00": [83.6, 293, 1], "P01": [83.6, 293, 1], "P02": [83.6, 293, 1], "P03": [83.6, 293, 1], "P04": [83.6, 293, 1], "P05": [83.6, 293, 1], "P06": [83.6, 293, 1], "P07": [83.6, 293, 1], "P08": [83.6, 293, 1], "P09": [83.6, 293, 1], "P10": [83.6, 293, 1], "P11": [83.6, 293, 1], "P12": [83.6, 293, 1], "P13": [83.6, 293, 1], "P14": [83.6, 293, 1], "F00": [83.6, 303, 1], "F01": [83.6, 303, 1], "F02": [83.6, 303, 1], "F03": [83.6, 303, 1], "F04": [83.6, 303, 1], "F05": [83.6, 303, 1], "F06": [83.6, 303, 1], "F07": [83.6, 303, 1], "F08": [83.6, 303, 1], "F09": [83.6, 303, 1], "F10": [83.6, 303, 1], "F11": [83.6, 303, 1], "F12": [83.6, 303, 1], "F13": [83.6, 303, 1], "F14": [83.6, 303, 1], "D00": [71.5, 288, 1], "D01": [71.5, 288, 1], "D02": [71.5, 288, 1], "D03": [71.5, 288, 1], "D04": [71.5, 288, 1], "D05": [71.5, 288, 1], "D06": [71.5, 288, 1], "D07": [71.5, 288, 1], "D08": [71.5, 288, 1], "D09": [71.5, 288, 1], "D10": [71.5, 288, 1], "D11": [71.5, 288, 1], "D12": [71.5, 288, 1], "D13": [71.5, 288, 1], "D14": [71.5, 288, 1]};for(const [d,m] of [['m_SE',[100,300,1]],['m_NE',[100,300,1]],['m_N',[100,300,1]],['p_N',[190,395,1]],['p_SE',[190,395,1]],['p_S',[190,395,1]],['p_E',[190,395,1]],['r_S',[100,300,1]]])for(let i=0;i<15;i++)HF[d+'_'+String(i).padStart(2,'0')]=m;
// Prewarm only the frame families used by the current rendering mode. IM remains the sole image owner.
const HFN=Object.keys(HF).filter(k=>k!=='ref');
const cmHeroGroups={common:{names:HFN.filter(n=>/^[PF]\d+$/.test(n))},modern:{names:HFN.filter(n=>n.includes('_'))},legacy:{names:HFN.filter(n=>/^[ABWID]\d+$/.test(n))}};
// Lot33: bound outstanding hero image requests. No new timer or image owner.
const CM_HERO_INFLIGHT_MAX=6;let cmHeroInflight=0,cmHeroPumping=false,cmHeroPreferred=cmHeroGroups.modern,cmHeroOnlineP6=0;
// N208: each request owns one slot, including timeouts and late events.
function cmHeroLoad(g,n){
  let i=null,done=false,to=0;const key='h_'+n,onlineAtStart=cmHeroOnlineP6;cmHeroInflight++;
  const settle=ok=>{if(done)return;done=true;clearTimeout(to);if(i)i.onload=i.onerror=null;cmHeroInflight--;
    if(ok){g.left--;}else{if(i&&IM[key]===i){delete IM[key];try{i.removeAttribute('src');}catch(e){}}
      if(onlineAtStart!==cmHeroOnlineP6)g.retry.push(n);else g.failed.add(n);}cmHeroPump();};
  try{const old=IM[key];i=new Image();i.decoding='async';IM[key]=i;
    if(old instanceof HTMLImageElement)cmDropSceneImage(old);
    i.onload=()=>settle(true);i.onerror=()=>settle(false);
    to=setTimeout(()=>settle(!!(i.complete&&i.naturalWidth)),20000);i.src=BASE+key+'.webp';
  }catch(e){settle(false);}
}
function cmHeroPump(){
  if(cmHeroPumping)return;cmHeroPumping=true;
  try{while(cmHeroInflight<CM_HERO_INFLIGHT_MAX){
    const other=cmHeroPreferred===cmHeroGroups.modern?cmHeroGroups.legacy:cmHeroGroups.modern;
    let g=cmHeroGroups.common;if(!(g.started&&(g.retry.length||g.next<g.names.length))){g=cmHeroPreferred;if(!(g.started&&(g.retry.length||g.next<g.names.length))){g=other;if(!(g.started&&(g.retry.length||g.next<g.names.length)))g=null;}}
    if(!g)break;const n=g.retry.length?g.retry.shift():g.names[g.next++];cmHeroLoad(g,n);
  }}finally{cmHeroPumping=false;}
}
function cmHeroWarm(g){
  if(!g.started){g.started=true;g.left=g.names.length;g.failed=new Set();g.next=0;g.retry=[];}
  return g.left===0&&g.failed.size===0;
}
// Failed frames may be absent from the offline cache. Retry only failed requests after reconnect.
window.addEventListener('online',()=>{cmHeroOnlineP6++;for(const g of Object.values(cmHeroGroups)){
  if(!g.started||!g.failed.size)continue;
  for(const n of g.failed)g.retry.push(n);g.failed.clear();
}cmHeroPump();});
function cmHeroFramesReady(a){
  const tool=(a&&a.tool)||(typeof curTool==='function'?curTool():{id:'pioche'});
  const modern=!window.HERO_OLD; // v53.2 : le héros de référence garde son identité quel que soit l’outil
  cmHeroPreferred=modern?cmHeroGroups.modern:cmHeroGroups.legacy;
  const common=cmHeroWarm(cmHeroGroups.common);
  const primary=cmHeroWarm(cmHeroPreferred);
  const oldWalk=modern&&window.WALK_OLD?cmHeroWarm(cmHeroGroups.legacy):true;
  cmHeroPump();return common&&primary&&oldWalk;
}
// Start the current family before the first draw; female/articulated modes do not need these frames.
try{if(!(typeof FEM==='function'&&FEM())&&!(META.set&&(META.set.real===false||META.set.fbf===false)))cmHeroFramesReady(null);}catch(e){}
const HF_WALK=Array.from({length:15},(_,i)=>'W'+String(i).padStart(2,'0'));
/* nouveau modèle (vidéo validée) : 8 directions, 15 images par direction ; null = pas encore livré */
const HD=k=>Array.from({length:15},(_,i)=>k+String(i).padStart(2,'0'));
const HDIR={E:[HD('P'),1],W:[HD('P'),-1],S:[HD('F'),1],SE:null,SW:null,N:[HD('D'),1],NE:[HD('D'),1],NW:[HD('D'),1]};
const DIRN=['E','SE','S','SW','W','NW','N','NE'];
/* v45 : animations issues de la vidéo de référence (découpage ChatGPT) — utilisées avec la pioche */
const HD2=k=>Array.from({length:15},(_,i)=>k+'_'+String(i).padStart(2,'0'));
const HDIRP={E:[HD('P'),1],W:[HD('P'),-1],S:[HD('F'),1],SE:[HD2('m_SE'),1],SW:[HD2('m_SE'),-1],N:[HD2('m_N'),1],NE:[HD2('m_NE'),1],NW:[HD2('m_NE'),-1]};
function mineDir(a,isPl){const tg=isPl&&a.swing>0&&a.swingAim?a.swingAim:isPl&&typeof target!=='undefined'&&target&&!target.dead?target:null;
  if(tg&&a.x!==undefined){/* Lot141: keep the original attack heading through wind-up and recovery, even after forced movement. */const locked=isPl&&a.swing>0&&tg===a.swingAim&&Number.isFinite(tg.fromX)&&Number.isFinite(tg.fromY);const p=iso(locked?tg.fromX:a.x,locked?tg.fromY:a.y),q=iso(tg.x,tg.y),dx=q[0]-p[0],dy=q[1]-p[1],f=dx<0?-1:1;if(dy>0&&Math.abs(dx)<dy*.6)return ['p_S',f];if(dy>Math.abs(dx)*.25)return ['p_SE',f];if(dy<-Math.abs(dx)*.6)return ['p_N',f];return ['p_E',f];}
  return ['p_SE',(a.face||1)>=0?1:-1];}
const HF_BACK=Array.from({length:15},(_,i)=>'B'+String(i).padStart(2,'0'));const HF_IDLE=Array.from({length:24},(_,i)=>'I'+String(i).padStart(2,'0'));
function hfMine(p){return p<.15?'A25':p<.30?'A21':p<.42?'A20':p<.50?'A22':p<.62?'A23':p<.80?'A24':'A25';}
const HTOOL={"A20": [22, 65, 0.22], "A21": [28, 75, 0.16], "A22": [221, 185, -2.85], "A23": [217, 180, -2.97], "A25": [218, 178, -2.9], "W00": [130.0, 185.0, -2.854], "W01": [136.8, 175.9, -2.909], "W02": [142.6, 165.7, -3.041], "W03": [148.9, 157.5, -3.085], "W04": [152.3, 153.4, 3.085], "W05": [154.9, 155.8, 3.068], "W06": [149.0, 157.8, 3.096], "W07": [141.6, 160.7, -3.081], "W08": [132.6, 163.7, -3.048], "W09": [127.0, 167.6, -3.009], "W10": [125.3, 173.7, -2.915], "W11": [123.6, 176.7, 2.7], "W12": [126.9, 167.5, 3.051], "W13": [129.2, 172.1, -3.075], "W14": [134.6, 169.1, 2.537], "B00": [150.9, 187.1, -3.036], "B01": [159.6, 173.3, -3.059], "B02": [167.6, 158.8, 3.046], "B03": [171.8, 148.3, 2.865], "B04": [172.6, 156.7, 2.946], "B05": [173.8, 155.8, 2.91], "B06": [172.1, 144.8, 2.721], "B07": [168.0, 151.2, 2.862], "B08": [159.6, 169.2, -3.05], "B09": [154.3, 161.9, 3.074], "B10": [145.6, 171.9, -3.061], "B11": [138.2, 182.0, -3.027], "B12": [139.4, 191.9, -2.9], "B13": [140.5, 198.2, -2.876], "B14": [144.2, 198.4, -2.875], "I00": [206.1, 202.0, -2.527], "I01": [208.7, 212.1, -2.477], "I02": [209.6, 208.3, -2.501], "I03": [210.2, 205.5, -2.521], "I04": [209.7, 200.9, -2.561], "I05": [210.0, 195.9, -2.647], "I06": [209.7, 191.9, -2.679], "I07": [208.2, 188.1, -2.709], "I08": [208.0, 185.7, -2.746], "I09": [207.4, 183.8, -2.76], "I10": [207.3, 182.7, -2.819], "I11": [207.4, 182.8, -2.825], "I12": [207.5, 182.4, -2.84], "I13": [208.3, 183.1, -2.838], "I14": [209.1, 184.4, -2.831], "I15": [210.0, 185.4, -2.824], "I16": [211.1, 186.3, -2.825], "I17": [211.9, 188.0, -2.817], "I18": [212.0, 189.5, -2.754], "I19": [211.3, 190.6, -2.741], "I20": [211.1, 191.8, -2.729], "I21": [210.9, 194.0, -2.702], "I22": [210.2, 196.5, -2.679], "I23": [209.1, 199.4, -2.651], "P00": [184.0, 150.1, 2.857], "P01": [183.8, 145.3, 2.791], "P02": [183.5, 140.6, 2.727], "P03": [180.2, 148.8, 2.723], "P04": [170.9, 158.7, 2.781], "P05": [154.7, 173.0, 2.931], "P06": [143.5, 182.3, 3.074], "P07": [137.5, 186.8, -3.105], "P08": [124.1, 189.1, -2.962], "P09": [113.7, 189.1, -2.85], "P10": [107.7, 190.3, -2.778], "P11": [105.9, 192.8, -2.756], "P12": [107.3, 192.8, -2.778], "P13": [114.0, 189.1, -2.884], "P14": [149.0, 169.6, 3.085], "F00": [50.7, 228.6, -1.831], "F01": [56.1, 215.3, -1.968], "F02": [53.0, 212.7, -1.889], "F03": [39.7, 209.9, -2.03], "F04": [33.3, 212.0, -1.931], "F05": [40.7, 214.4, -2.052], "F06": [39.1, 216.0, -1.982], "F07": [29.9, 219.3, -1.762], "F08": [2.8, 215.3, -1.059], "F09": [8.1, 213.0, -1.1], "F10": [15.3, 213.1, -1.182], "F11": [15.8, 211.6, -1.193], "F12": [17.3, 209.3, -1.154], "F13": [19.3, 208.4, -1.197], "F14": [14.9, 206.4, -1.103], "D00": [147.7, 104.6, 1.818], "D01": [145.1, 101.5, 1.767], "D02": [145.8, 104.1, 1.781], "D03": [152.3, 104.5, 1.81], "D04": [159.4, 106.8, 1.953], "D05": [157.4, 128.3, 2.126], "D06": [165.4, 134.4, 2.387], "D07": [172.0, 136.1, 2.432], "D08": [174.4, 150.5, 2.596], "D09": [176.2, 156.1, 2.663], "D10": [176.6, 156.8, 2.68], "D11": [172.0, 155.2, 2.698], "D12": [166.4, 149.0, 2.673], "D13": [160.7, 136.1, 2.552], "D14": [154.1, 115.8, 2.287]},TOOLA={t1:[.3,.42,80],t2:[.06,.5,66],t3:[.06,.5,60],t4:[.06,.5,62],t5:[.06,.5,74],t6:[.06,.5,64]},TOOLI={};
function toolImg(id){const i=img70(TOOLI,id,BASE+'tool_'+id+'.webp');return i.complete&&i.naturalWidth?i:null;}
function erasedImg(n){const k='h_'+n+'_e';const i=img70(IM,k,BASE+k+'.webp');return i.complete&&i.naturalWidth?k:null;}
function cmHeroDelta58(a,st,isPl,fallback){if(!isPl||!Number.isFinite(a.travel58))return fallback;const d=Number.isFinite(st.travel58)?Math.max(0,a.travel58-st.travel58):0;st.travel58=a.travel58;return d;}
// CORE walking selector: reuse V57's canonical sprite sequences, no duplicate tables.
function cmCoreWalkFrame(dir,phase){const seq=HDIRP[DIRN[dir]][0];return seq[Math.floor(phase*seq.length/(2*Math.PI))%seq.length];}
// CORE mining frame contract; V57 retains target resolution and heading.
function cmCoreMineFrame(prefix,phase){return prefix+'_'+String(Math.min(14,Math.floor(phase*15))).padStart(2,'0');}
/* v70 — outil en main sur les images filmées (Rév. 151).
   Les 150 images du héros moderne (marche, minage, repos) existent aussi sans la pioche filmée (h_*_t.webp, effacée par SAM 2 + LaMa).
   HT70[n] = [tête x,y, bout du manche x,y, main x,y, hauteur du héros] dans les pixels de l'image, ou null quand l'outil est caché.
   Règle (leçon A24, carnet) : tant que les 150 images ne sont pas toutes chargées, ou si l'icône de l'outil manque, on dessine
   l'image d'origine avec sa pioche — jamais le héros articulé, jamais une image à moitié prête. La pioche de base garde les images filmées. */
/* Rév.158 : 36 points de prise ramenés sur le gant (ils tombaient sur le manche effacé, jusqu'à 49 px du corps) */
const HT70={"r_S_00":[139.6,135.1,45.4,168.6,83.1,155.2,282,0.32],"r_S_01":[154.8,132.1,63.5,172.8,100.0,156.5,282,0.32],"r_S_02":[168.0,142.2,78.4,186.6,114.2,168.8,282,0.32],"r_S_03":[194.4,163.5,94.9,173.0,134.7,169.2,282,0.32],"r_S_04":[188.1,186.8,95.4,149.3,132.5,164.3,282,0.32],"r_S_05":[186.8,188.9,97.0,144.9,132.9,162.5,282,0.32],"r_S_06":[191.2,178.5,94.4,153.6,133.1,163.6,282,0.32],"r_S_07":[190.0,177.6,92.8,154.2,131.7,163.6,282,0.32],"r_S_08":[191.2,178.5,94.4,153.6,133.1,163.6,282,0.32],"r_S_09":[186.8,188.9,97.0,144.9,132.9,162.5,282,0.32],"r_S_10":[188.1,186.8,95.4,149.3,132.5,164.3,282,0.32],"r_S_11":[194.4,163.5,94.9,173.0,134.7,169.2,282,0.32],"r_S_12":[167.5,142.2,82.9,195.5,116.7,174.2,282,0.32],"r_S_13":[140.2,138.1,48.2,177.1,85.0,161.5,282,0.32],"r_S_14":[139.6,135.1,45.4,168.6,83.1,155.2,282,0.32],"p_S_00":[194.5,159.0,211.8,216.5,211.8,216.5,282],"p_S_01":[166.9,143.4,202.4,191.7,202.4,191.7,283],"p_S_02":[152.0,136.2,196.8,176.2,196.8,176.2,290],"p_S_03":[150.5,136.4,196.7,174.6,196.7,174.6,312],"p_S_04":[149.4,137.9,200.9,168.6,200.9,168.6,314],"p_S_05":[157.8,139.8,211.1,167.3,211.1,167.3,314],"p_S_06":[167.3,140.3,217.9,172.5,217.9,172.5,314],"p_S_07":[169.4,140.4,218.8,174.5,218.8,174.5,306],"p_S_08":[282.1,191.8,222.4,197.8,222.4,197.8,275],"p_S_09":[274.7,202.6,228.9,241.3,228.9,241.3,273],"p_S_10":[292.2,194.7,246.9,233.9,247.0,247.0,273],"p_S_11":[308.0,184.8,264.8,226.4,248.6,242.4,273],"p_S_12":[342.8,216.5,282.8,219.0,246.2,234.8,279],"p_S_13":[334.4,188.4,282.8,219.0,249.3,238.0,279],"p_S_14":[305.3,163.3,282.8,219.0,233.1,230.4,279],"p_SE_00":[302.8,241.4,249.0,268.0,236.0,268.0,271],"p_SE_01":[271.0,196.0,240.6,247.7,234.0,248.1,271],"p_SE_02":[229.2,167.5,232.2,227.5,232.2,227.5,271],"p_SE_03":[188.4,158.8,223.8,207.2,223.8,207.2,277],"p_SE_04":[170.1,145.8,198.5,198.6,198.5,198.6,281],"p_SE_05":[168.3,145.1,199.2,196.5,199.2,196.5,300],"p_SE_06":[163.5,143.7,201.4,190.2,201.4,190.2,306],"p_SE_07":[159.4,143.4,203.6,183.9,203.6,183.9,306],"p_SE_08":[158.2,143.4,204.4,181.8,204.4,181.8,304],"p_SE_09":[227.1,145.9,208.2,202.9,208.2,202.9,275],"p_SE_10":[275.9,248.6,216.0,245.0,216.0,245.0,270],"p_SE_11":[277.8,282.0,220.0,265.9,220.0,265.9,269],"p_SE_12":[277.8,282.8,220.3,265.7,220.3,265.7,268],"p_SE_13":[277.9,282.7,220.7,264.4,220.7,264.4,269],"p_SE_14":[278.4,280.1,220.9,263.0,220.9,263.0,270],"p_E_00":[283.0,259.0,223.7,267.9,226.8,261.2,269],"p_E_01":[265.1,251.9,211.3,278.3,211.3,278.3,272],"p_E_02":[254.1,226.7,218.8,275.2,218.8,275.2,275],"p_E_03":[242.6,182.5,240.1,242.4,232.5,235.7,277],"p_E_04":[203.4,148.9,238.6,197.5,238.6,197.5,306],"p_E_05":[160.9,133.2,212.3,164.2,212.3,164.2,306],"p_E_06":[135.3,110.5,179.8,150.8,179.8,150.8,306],"p_E_07":[168.1,101.0,181.8,159.4,181.8,159.4,306],"p_E_08":[224.0,140.7,223.8,200.7,223.8,200.7,306],"p_E_09":[272.6,195.4,228.8,236.3,235.3,228.5,306],"p_E_10":[280.0,233.6,233.8,272.0,222.1,276.8,269],"p_E_11":[293.5,275.9,233.7,271.4,233.7,271.4,266],"p_E_12":[293.1,275.1,233.4,270.1,233.4,270.1,266],"p_E_13":[293.0,270.9,233.1,268.4,233.1,268.4,268],"p_E_14":[293.0,266.2,233.0,266.2,233.0,266.2,271],"p_N_00":[292.3,183.6,233.2,194.2,233.2,194.2,286],"p_N_01":[288.8,171.9,233.2,194.2,233.2,194.2,286],"p_N_02":[251.9,137.5,233.7,194.7,233.7,194.7,287],"p_N_03":[249.0,137.2,234.9,195.5,234.9,195.5,300],"p_N_04":[247.6,137.2,235.4,196.0,235.4,196.0,311],"p_N_05":[249.6,138.2,240.3,197.4,240.3,197.4,310],"p_N_06":[259.0,158.3,236.1,213.8,232.2,205.2,295],"p_N_07":[270.3,219.8,214.4,241.6,214.4,241.6,279],"p_N_08":[261.9,252.1,201.9,254.6,201.9,254.6,277],"p_N_09":[262.8,253.4,202.8,253.7,202.8,253.7,276],"p_N_10":[260.6,258.1,201.2,249.4,201.2,249.4,275],"p_N_11":[254.3,262.2,196.6,245.8,196.6,245.8,276],"p_N_12":[254.2,264.3,196.5,247.7,196.5,247.7,278],"p_N_13":[257.0,266.0,198.9,251.0,198.9,251.0,278],"p_N_14":[257.5,267.0,199.3,252.5,199.3,252.5,275],"P00":[142.3,178.7,82.3,178.7,82.3,178.7,283],"P01":[159.4,164.5,100.3,174.5,100.3,174.5,284],"P02":[167.3,163.0,108.3,173.9,108.3,173.9,282],"P03":[164.7,168.0,105.5,177.8,105.5,177.8,276],"P04":[158.7,176.5,98.9,181.0,98.9,181.0,273],"P05":[148.0,185.8,88.2,181.6,88.2,181.6,273],"P06":[135.3,194.0,76.3,183.0,76.3,183.0,273],"P07":[130.1,200.3,72.1,185.1,72.1,185.1,274],"P08":[128.9,202.8,72.1,183.3,72.1,183.3,287],"P09":[120.9,204.3,66.0,180.2,66.0,180.2,291],"P10":[108.2,206.8,55.1,178.8,55.1,178.8,284],"P11":[99.5,207.8,48.6,176.1,48.6,176.1,282],"P12":[103.0,209.8,53.4,176.1,53.4,176.1,287],"P13":[113.6,211.0,62.4,179.8,62.4,179.8,287],"P14":[126.1,200.9,69.5,181.1,69.5,181.1,286],"F00":[47.5,165.4,62.9,107.4,62.9,107.4,288],"F01":[49.5,170.6,65.3,112.7,65.3,112.7,299],"F02":[49.5,170.6,65.3,112.7,65.3,112.7,293],"F03":[45.3,166.3,62.5,108.8,62.5,108.8,297],"F04":[34.7,161.4,50.8,103.6,50.8,103.6,301],"F05":[26.2,163.8,36.0,104.6,36.0,104.6,294],"F06":[24.0,166.7,30.0,107.0,37.0,107.0,291],"F07":[24.0,166.7,30.0,107.0,43.9,111.6,290],"F08":[25.3,163.5,32.4,103.9,38.2,96.4,288],"F09":[29.1,152.4,39.1,93.3,39.1,93.3,293],"F10":[32.9,141.2,45.8,82.6,45.8,82.6,288],"F11":[34.2,136.5,47.8,78.0,47.8,78.0,294],"F12":[34.1,133.6,47.1,75.0,47.1,75.0,294],"F13":[36.0,137.3,49.1,78.7,49.1,78.7,291],"F14":[41.8,151.4,56.0,93.1,56.0,93.1,287],"m_SE_00":[166.4,174.6,107.0,183.1,107.0,183.1,282],"m_SE_01":[164.3,151.8,124.1,196.3,115.0,195.9,284],"m_SE_02":[166.6,148.5,129.3,195.5,116.0,196.1,285],"m_SE_03":[164.9,141.6,131.3,191.3,113.0,191.0,283],"m_SE_04":[172.5,148.8,121.8,180.8,109.0,181.0,284],"m_SE_05":[182.4,143.0,129.4,171.0,131.2,149.0,291],"m_SE_06":[189.5,130.2,145.0,170.5,141.5,158.1,288],"m_SE_07":[187.9,128.0,145.7,170.7,139.5,148.1,286],"m_SE_08":[188.8,128.8,145.4,170.3,145.4,170.3,290],"m_SE_09":[190.7,133.4,142.8,169.5,142.8,169.5,290],"m_SE_10":[191.2,138.4,139.8,169.3,139.8,169.3,290],"m_SE_11":[190.9,139.4,139.0,169.5,121.7,149.5,291],"m_SE_12":[196.6,189.9,139.3,171.8,123.0,175.4,291],"m_SE_13":[186.8,211.3,139.7,174.1,117.1,165.3,284],"m_SE_14":[169.3,172.4,109.3,172.9,109.3,172.9,283],"m_NE_00":[164.9,191.7,104.9,189.2,104.9,189.2,282],"m_NE_01":[164.5,187.6,104.6,185.9,104.6,185.9,281],"m_NE_02":[162.1,191.5,102.3,187.2,102.3,187.2,275],"m_NE_03":[157.6,200.4,98.4,190.8,98.4,190.8,273],"m_NE_04":[152.7,209.3,94.5,194.4,94.5,194.4,271],"m_NE_05":[150.7,209.5,92.4,195.5,92.4,195.5,272],"m_NE_06":[147.9,202.4,88.4,195.1,88.4,195.1,275],"m_NE_07":[152.1,192.6,92.1,192.7,92.1,192.7,281],"m_NE_08":[163.9,186.2,104.0,189.3,104.0,189.3,283],"m_NE_09":[165.5,187.4,105.5,188.7,105.5,188.7,282],"m_NE_10":[157.6,193.7,97.7,189.9,97.7,189.9,277],"m_NE_11":[149.1,201.9,89.8,192.3,89.8,192.3,275],"m_NE_12":[147.2,210.4,88.3,198.8,88.3,198.8,272],"m_NE_13":[153.4,214.7,94.3,204.3,94.3,204.3,273],"m_NE_14":[160.3,206.1,100.8,198.9,100.8,198.9,277],"m_N_00":[162.8,202.1,168.0,142.3,158.3,135.9,283],"m_N_01":[163.6,203.1,166.6,143.2,166.6,143.2,283],"m_N_02":[164.3,204.0,165.2,144.0,165.2,144.0,283],"m_N_03":[165.1,204.9,163.8,144.9,163.8,144.9,283],"m_N_04":[165.8,205.6,162.5,145.7,155.0,146.1,283],"m_N_05":[166.6,206.3,161.1,146.6,154.0,147.2,283],"m_N_06":[167.4,207.0,159.7,147.4,159.7,147.4,283],"m_N_07":[168.1,207.5,158.3,148.3,151.0,147.9,280],"m_N_08":[168.5,213.8,161.5,154.2,151.0,155.2,286],"m_N_09":[168.0,223.7,165.8,163.8,151.0,164.0,292],"m_N_10":[167.7,231.2,168.5,171.2,151.0,171.0,293],"m_N_11":[169.5,234.0,170.5,174.0,152.0,174.0,289],"m_N_12":[173.4,231.5,171.5,171.5,155.0,172.1,290],"m_N_13":[174.4,223.7,171.0,163.8,157.1,167.5,291],"m_N_14":[168.7,211.5,169.5,151.5,158.0,153.3,276]};
/* [icône, prise, pointe, pistolet?, diagonale visible de l'icône]. Taille FIXE par rapport au héros (285 px de haut dans les images) :
   150 px de diagonale pour les outils longs (taille de la pioche filmée entière), 88 px pour les outils pistolet. Seul l'angle suit le geste. */
const TK70={t1:['pioche_b',[34,113],[64,22],0,144.2],t2:['foreuse',[81,72],[9,43],1,157.7],t3:['marteau_b',[32,114],[66,20],0,133.6],t4:['blaster',[97,90],[8,60],1,148.3],t5:['chalumeau_b',[72,75],[14,9],1,150.9],t6:['blaster_v',[90,90],[10,65],1,150.2]};
// N208: reconnect retries failed frames only; live requests retain their ownership.
const HTQ70={started:false,next:0,busy:0,ok:0,failed:new Set(),retry:[],pumping:false,names:Object.keys(HT70),ico:{}};
function ht70Pump(){if(HTQ70.pumping)return;HTQ70.pumping=true;
  try{while(HTQ70.busy<4&&(HTQ70.retry.length||HTQ70.next<HTQ70.names.length)){
    const n=HTQ70.retry.length?HTQ70.retry.shift():HTQ70.names[HTQ70.next++],k='h_'+n+'_t';
    if(IM[k]&&IM[k].complete&&IM[k].naturalWidth){HTQ70.ok++;continue;}
    let i=null,done=false,to=0;const onlineAtStart=cmHeroOnlineP6;HTQ70.busy++;
    const settle=ok=>{if(done)return;done=true;clearTimeout(to);if(i)i.onload=i.onerror=null;HTQ70.busy--;
      if(ok){HTQ70.ok++;}else{if(i&&IM[k]===i){delete IM[k];try{i.removeAttribute('src');}catch(e){}}
        if(onlineAtStart!==cmHeroOnlineP6)HTQ70.retry.push(n);else HTQ70.failed.add(n);}ht70Pump();};
    try{i=new Image();i.decoding='async';IM[k]=i;i.onload=()=>settle(true);i.onerror=()=>settle(false);
      to=setTimeout(()=>settle(!!(i.complete&&i.naturalWidth)),20000);i.src=BASE+k+'.webp';}catch(e){settle(false);}
  }}finally{HTQ70.pumping=false;}}
function ht70Ready(){if(!HTQ70.started){HTQ70.started=true;ht70Pump();}return HTQ70.ok===HTQ70.names.length&&HTQ70.failed.size===0;}
window.addEventListener('online',()=>{if(!HTQ70.started)return;for(const n of HTQ70.failed)HTQ70.retry.push(n);HTQ70.failed.clear();ht70Pump();});
/* Rév.155 (N164 B) : une image d'outil ratée était gardée en cache pour toujours. img70 la recrée après 2 s, 4 s, 8 s… (60 s max). */
function img70(C,k,src){let i=C[k];if(i&&i._e70&&Date.now()>=i._n70){const e=i._e70;i=null;C[k]=null;i=mk70(C,k,src);i._t70=e;}if(!i)i=mk70(C,k,src);return i;}
function mk70(C,k,src){const i=new Image();i.decoding='async';i._t70=0;const err=()=>{if(i._e70)return;clearTimeout(i._to70);i.onerror=i.onload=null;i._e70=(i._t70||0)+1;i._n70=Date.now()+Math.min(60000,2000*2**Math.min(i._e70-1,5));};i.onerror=err;i.onload=()=>clearTimeout(i._to70);i._to70=setTimeout(()=>{if(!(i.complete&&i.naturalWidth))err();},20000);/* Rév.160 : requête bloquée = échec après 20 s */i.src=src;C[k]=i;return i;}
window.REAL.img70=img70;/* diagnostic des tests */
window.addEventListener('online',()=>{for(const C of [TOOLI,IM,HTQ70.ico])for(const k in C){const i=C[k];if(i&&i._e70)i._n70=0;}});
function ico70(f){const i=img70(HTQ70.ico,f,BASE+'outils/'+f+'.webp');return i.complete&&i.naturalWidth?i:null;}
function drawTool70(sp,K,ti,m,q){const g0=K[1],t0=K[2],fr=sp.length>7?sp[7]:0;let vx=t0[0]-g0[0],vy=t0[1]-g0[1];const gx=g0[0]+vx*fr,gy=g0[1]+vy*fr; /* fr : la main tient l'outil plus haut sur le manche (repos) */const Li=Math.hypot(vx,vy)||1;
  const hx=sp[0],hy=sp[1],bx=sp[4],by=sp[5],dx=hx-sp[2],dy=hy-sp[3];let ang,flip=false;const s=(K[3]?88:150)/K[4];
  if(K[3]){flip=dx>0;if(flip)vx=-vx;let va=Math.atan2(dy,Math.abs(dx));va=Math.max(-.61,Math.min(.61,va));const tx=Math.cos(va)*(flip?1:-1),ty=Math.sin(va);ang=Math.atan2(ty,tx)-Math.atan2(vy,vx);}
  else ang=Math.atan2(dy,dx)-Math.atan2(vy,vx);
  if(!Number.isFinite(s)||!Number.isFinite(ang))return;
  cx.save();try{cx.translate((bx-m[0])*q,(by-m[1])*q);cx.rotate(ang);cx.scale(s,s);if(flip)cx.scale(-1,1);cx.drawImage(ti,-gx,-gy,ti.width*128/ti.naturalWidth,ti.height*128/ti.naturalHeight);}finally{cx.restore();}}
function drawHeroF(a,t,skinId,scale){
  const k=scale||TW/60,targetH=(scale?52:62)*k*1.08,u=targetH/HF.ref;
  const s0=a.sx!==undefined?[a.sx,a.sy]:iso(a.x,a.y);
  const isPl=(typeof player!=='undefined'&&a===player);
  const st=stateFor(a,'F'+(isPl?'player':'k'+Math.round(k*10)+'|'+(a.sx!==undefined?'s':'w')));
  const dt=st.lt===null?0:clamp(t-st.lt,0,.05);st.lt=t;
  const moving=!!a.moving;
  if(a.x!==undefined){if(st.last){const wx=a.x-st.last[0],wy=a.y-st.last[1],dist=cmHeroDelta58(a,st,isPl,moving?Math.hypot(wx,wy):0);if((moving||isPl)&&dist>.004){st.dir=isPl&&Number.isInteger(a.walkDir)&&a.walkDir>=0&&a.walkDir<8?a.walkDir:cmWalkDirection(wx,wy);if(isPl&&Number.isFinite(a.travel58))st.up=spring(st,'up',st.dir>=5?1:0,dt,40)>.5;else if(Math.abs(wx+wy)>.002)st.up=spring(st,'up',wx+wy<0?1:0,dt,40)>.5;}st.walkPh+=dist*3.2;st.last[0]=a.x;st.last[1]=a.y;}else{cmHeroDelta58(a,st,isPl,0);st.last=[a.x,a.y];if(isPl&&Number.isInteger(a.walkDir)&&a.walkDir>=0&&a.walkDir<8){st.dir=a.walkDir;st.up=st.dir>=5;st.J.up=st.up?1:0;st.V.up=0;}}}
  if(moving&&a.x===undefined)st.walkPh+=dt*8;
  const tool=a.tool||(typeof curTool==='function'?curTool():{id:'pioche'});const ranged=!!tool.beam;
  const swingP=(a.swing>0&&a.swingDur)?clamp(1-a.swing/a.swingDur,0,1):-1;
  const ready=isPl&&!moving&&typeof target!=='undefined'&&target&&!target.dead&&!ranged;
  const jet=isPl||a.sx!==undefined?(typeof GL==='function'&&GL('jetpack')>=1):false;
  let n,faceO=0;const tid0=tool.id||'pioche';
  const NP=!window.HERO_OLD;
  // Lot142: retain the last observed aim as the resting heading, without
  // overriding actual movement or the legacy animation mode.
  if(NP&&isPl&&!moving&&!ranged&&!window.WALK_OLD&&(swingP>=0||ready)){
    const aim=swingP>=0?a.swingAim:target;
    if(aim){const locked=swingP>=0&&Number.isFinite(aim.fromX)&&Number.isFinite(aim.fromY);
      const dx=aim.x-(locked?aim.fromX:a.x),dy=aim.y-(locked?aim.fromY:a.y);
      if(Number.isFinite(dx)&&Number.isFinite(dy)&&(dx!==0||dy!==0))st.dir=cmWalkDirection(dx,dy);
    }
  }
  if(swingP>=0&&!ranged){if(NP){const md=mineDir(a,isPl);n=cmCoreMineFrame(md[0],swingP);faceO=md[1];}else n=hfMine(swingP);}
  else if(moving&&!jet&&NP&&!window.WALK_OLD&&Number.isFinite(st.walkPh)&&st.walkPh>=0&&Number.isInteger(st.dir||0)&&(st.dir||0)>=0&&(st.dir||0)<8){n=cmCoreWalkFrame(st.dir||0,st.walkPh);faceO=HDIRP[DIRN[st.dir||0]][1];}
  else if(moving&&!jet){const nd=!window.WALK_OLD?((NP?HDIRP:HDIR)[DIRN[st.dir||0]]||(st.dir===1||st.dir===3?HDIR.S:null)):null;if(nd){const seq=nd[0];n=seq[Math.floor(st.walkPh*seq.length/(2*Math.PI))%seq.length];faceO=nd[1];}else{const seq=st.up?HF_BACK:HF_WALK;n=seq[Math.floor(st.walkPh*seq.length/(2*Math.PI))%seq.length];}}
  else if(ready){if(NP){const md=mineDir(a,isPl);n=cmCoreMineFrame(md[0],0);faceO=md[1];}else n='A25';}
  // Lot62: use existing directional poses for jetpack hover, not a walk cycle in the air.
  else if(jet&&isPl&&!window.WALK_OLD&&Number.isInteger(st.dir)&&st.dir>=0&&st.dir<8&&(NP||tid0!=='pioche')){const nd=(NP?HDIRP:HDIR)[DIRN[st.dir]]||HDIR.S;n=nd[0][0];faceO=!NP&&(st.dir===3||st.dir===5)?-1:nd[1];}
  // Lot140: on foot, keep the last valid heading when stopping. The directional
  // first frame is a pose, not a walk cycle; mining and jetpack still have priority.
  else if(NP&&isPl&&!jet&&!moving&&!window.WALK_OLD&&Number.isInteger(st.dir)&&st.dir>=0&&st.dir<8){const nd=HDIRP[DIRN[st.dir]];n=nd[0][0];faceO=nd[1];}
  else if(NP)n='r_S_'+String(Math.floor(t*8)%15).padStart(2,'0');
  else{const q=Math.floor(t*12)%46,j=q<24?q:46-q;n=HF_IDLE[Math.min(23,j)];}
  // Lot63 (mode HERO_OLD seulement) : A24 n’a pas d’ancrage d’outil ; v53.2 : le héros de référence n’échange jamais son outil.
  const tid=tool.id||'pioche';if(!NP&&tid!=='pioche'&&n==='A24')n='A25';
  const ti=!NP&&tid!=='pioche'&&HTOOL[n]?toolImg(tid):null,swap=ti&&erasedImg(n);if(!NP&&tid!=='pioche'&&!swap)return false;
  let t70=null;if(NP&&tid!=='pioche'&&TK70[tid]&&Object.prototype.hasOwnProperty.call(HT70,n)&&ht70Ready()){const sp=HT70[n],ti=sp?ico70(TK70[tid][0]):null;if(!sp||ti)t70={sp,ti,K:TK70[tid]};}
  const im=skinImg(t70?('h_'+n+'_t'):swap?('h_'+n+'_e'):('h_'+n),skinId);if(!im||!im.width)return false;
  const hover=jet?(14+3*Math.sin(t*3.1))*k/2.2:0,breath=(!moving&&swingP<0)?Math.sin(t*2.3)*.6:0;
  const face=faceO||((a.face||1)>=0?1:-1);
  cx.save();try{cx.translate(s0[0],s0[1]);cx.globalAlpha*=a.alpha===undefined?1:a.alpha;
  {const hv=clamp(hover/(6*k),0,1),sr=targetH*.27*(1-.3*hv),sg=hv===0?cmHeroGradient64('rest',sr):cx.createRadialGradient(0,0,1,0,0,sr);if(hv!==0){sg.addColorStop(0,'rgba(0,0,0,'+(.5-.2*hv)+')');sg.addColorStop(1,'rgba(0,0,0,0)');}cx.fillStyle=sg;cx.beginPath();cx.ellipse(0,0,sr,sr*.32,0,0,7);cx.fill();}
  if(isPl&&typeof mode!=='undefined'&&mode==='run'){const rr=targetH*.3,pu=.5+.5*Math.sin(t*3);cx.save();try{cx.strokeStyle='rgba(111,227,255,'+(.35+.2*pu)+')';cx.lineWidth=Math.max(1.5,targetH*.018);cx.beginPath();cx.ellipse(0,0,rr,rr*.34,0,0,7);cx.stroke();const lg=cmHeroGradient64('glow',targetH*.6,-targetH*.45);cx.fillStyle=lg;cx.beginPath();cx.arc(0,-targetH*.45,targetH*.6,0,7);cx.fill();}finally{cx.restore();}}
  /* v76 glissade (module « esquive ») : trois copies pâles derrière le héros, puis le héros penché en arrière et étiré.
     Sans glissade (a.esq76 absent), rien ne change. Les copies reprennent l'image du moment : aucune image créée. */
  const E76=isPl&&a.esq76&&Number.isFinite(a.esq76.rot)?a.esq76:null;
  if(E76){const m=HF[n],q=m[2]||1;for(let i=2;i>=0;i--){const al=E76.ga[i];if(!(al>0))continue;cx.save();try{cx.globalAlpha*=al;cx.globalCompositeOperation='lighter';cx.translate(E76.gx[i],E76.gy[i]-hover);cx.rotate(-face*E76.rot);cx.scale(face*u*E76.sx,u*E76.sy);cx.drawImage(im,-m[0]*q,-m[1]*q,im.width*q,im.height*q);}finally{cx.restore();}}}
  cx.translate(0,-hover+breath);if(E76){cx.rotate(-face*E76.rot);cx.scale(E76.sx,E76.sy);}cx.scale(face*u,u);
  if(jet){for(const dx of [-24,-8]){const fl=moving?1:.55,len=(70+26*Math.sin(t*31+dx))*fl,x0=dx*(st.up?-1:1),y0=-150;
    const fg=cx.createLinearGradient(0,y0,0,y0+len);fg.addColorStop(0,'rgba(190,240,255,.95)');fg.addColorStop(.35,'rgba(90,170,255,.8)');fg.addColorStop(1,'rgba(60,90,255,0)');
    cx.fillStyle=fg;cx.beginPath();cx.moveTo(x0-13,y0);cx.quadraticCurveTo(x0,y0+len*1.2,x0+13,y0);cx.fill();}}
  const m=HF[n],q=m[2]||1,back70=/^(m_N|p_N|m_NE)/.test(n);/* Rév.164 : de dos, l'outil est tenu devant le héros, donc caché par son corps → dessiné avant lui */
  if(back70&&t70&&t70.sp&&t70.ti)drawTool70(t70.sp,t70.K,t70.ti,m,q);
  cx.drawImage(im,-m[0]*q,-m[1]*q,im.width*q,im.height*q);
  if(!back70&&t70&&t70.sp&&t70.ti)drawTool70(t70.sp,t70.K,t70.ti,m,q);
  if(swap){const h=HTOOL[n],A=TOOLA[tid]||[.03,.5,70],tw=A[2]*q*1.25,th2=tw*ti.height/ti.width;cx.save();try{cx.translate((h[0]-m[0])*q,(h[1]-m[1])*q);
    {const L=58*q,g=cx.createLinearGradient(0,-3*q,0,3*q);cx.save();try{cx.rotate(h[2]);g.addColorStop(0,'#5b6270');g.addColorStop(.5,'#2a2e36');g.addColorStop(1,'#14161b');cx.fillStyle=g;cx.fillRect(-4*q,-3.2*q,L,6.4*q);}finally{cx.restore();}}cx.rotate(h[2]+Math.PI);if(Math.cos(h[2]+Math.PI)<0)cx.scale(1,-1);cx.drawImage(ti,-A[0]*tw,-A[1]*th2,tw,th2);}finally{cx.restore();}}
  if(typeof GL==='function'&&GL('shield')>=1&&(isPl||a.sx!==undefined)){cx.strokeStyle='rgba(111,227,255,'+(.22+.08*Math.sin(t*3))+')';cx.lineWidth=8;cx.beginPath();cx.ellipse(0,-140,110,170,0,0,7);cx.stroke();}
  }finally{cx.restore();}
  if(isPl&&moving&&!jet){const ph=Math.floor(st.walkPh/Math.PI);if(ph!==st.lastStep){st.lastStep=ph;PRINTS.push({x:a.x,y:a.y,t:t,side:ph%2?1:-1,f:face});if(PRINTS.length>40)PRINTS.shift();}}
  return true;
}
function blitYaw(st,yaw,cyl,R,AL){const OC=st.OC,K=st.R,ay=Math.abs(yaw),D=(Math.min(45,ay)-45)*Math.PI/180,fade=clamp((yaw+6)/12,0,1);
  const parts=fade>=.5?[[1,1]].concat(fade<1?[[-1,1-fade]]:[]):[[-1,1]].concat(fade>0?[[1,fade]]:[]);
  for(const [dir,al] of parts){cx.save();try{cx.globalAlpha*=al*AL;cx.scale(dir,1);
    if(Math.abs(D)<.003)cx.drawImage(OC,-OX,-OY,OW,OH);
    else{const step=6,N=OW/step,cosD=Math.cos(D);const map=v=>{if(v>=-1&&v<=1){const th=Math.asin(v)+D;return th<-Math.PI/2?null:R*Math.sin(th);}return R*v*cosD;};
      let pb=map((-OX-cyl)/R);for(let i=0;i<N;i++){const xa=-OX+i*step,xb=xa+step,pa=pb;pb=map((xb-cyl)/R);if(pa===null||pb===null||pb<=pa)continue;
        cx.drawImage(OC,i*step*K,0,step*K,OH*K,cyl+pa,-OY,pb-pa+.8,OH);}}
    }finally{cx.restore();}}}

/* ---------- 6. minerais de Kepra-7 ---------- */
const CR=new WeakMap();
function cracks(o){let c=CR.get(o);if(c)return c;c=[];let sd=Math.floor((o.seed||.5)*99991);const Rn=()=>{sd=(sd*9301+49297)%233280;return sd/233280;};
  for(let i=0;i<5;i++){const pts=[[.5+(Rn()-.5)*.24,.38+(Rn()-.5)*.24]];let an=Rn()*6.28;for(let j=0;j<5;j++){an+=(Rn()-.5)*1.2;const l=.08+Rn()*.08,q=pts[pts.length-1];pts.push([q[0]+Math.cos(an)*l,q[1]+Math.sin(an)*l*.8]);}c.push(pts);}CR.set(o,c);return c;}
// Lot 29: one bounded vector-path slot; the source image is still drawn each frame.
// This keeps animated/replaced source images, clipping and the existing scratch owner intact.
// Lot33: bounded multi-ore vector slots, within the existing scratch owner.
const CM_CRACK_SLOT_LIMIT=16,cmCrackSlots=new Map();
let cmCrackPaths={o:null,w:0,h:0,dark:[],light:[]};
function cmClearCrackPaths(){cmCrackSlots.clear();cmCrackPaths={o:null,w:0,h:0,dark:[],light:[]};}
window.cmResetOrePaths=cmClearCrackPaths;
function cmOrePaths(o,cw,ch,stage){
  if(typeof Path2D!=='function')return null;
  let c=cmCrackSlots.get(o);
  if(c){cmCrackSlots.delete(o);cmCrackSlots.set(o,c);}
  else{if(cmCrackSlots.size>=CM_CRACK_SLOT_LIMIT)cmCrackSlots.delete(cmCrackSlots.keys().next().value);
    c={o,w:0,h:0,dark:[],light:[]};cmCrackSlots.set(o,c);}
  cmCrackPaths=c;
  if(c.w!==cw||c.h!==ch){c.w=cw;c.h=ch;c.dark.length=c.light.length=0;return null;}
  try{const cr=cracks(o);for(let i=c.dark.length;i<stage;i++){
    const pts=cr[i],a=new Path2D(),b=new Path2D();
    for(let j=0;j<pts.length;j++){const x=pts[j][0]*cw,y=pts[j][1]*ch;
      if(j){a.lineTo(x,y);b.lineTo(x+1,y+1);}else{a.moveTo(x,y);b.moveTo(x+1,y+1);}}
    c.dark.push(a);c.light.push(b);
  }}catch(e){cmCrackSlots.delete(o);cmCrackPaths={o:null,w:0,h:0,dark:[],light:[]};return null;}
  return c;
}
const OCR=document.createElement('canvas');OCR.width=OCR.height=0;const ocg=OCR.getContext('2d');let CM_SCRATCH=null;try{if(CM_COORD){CM_SCRATCH=CM_AGM_LIB.createCanvasOwner({agm:CM_COORD.agm,canvas:OCR,context:ocg,report:CM_COORD.signal});CM_AGM_LIB.bindCanvasRecovery({canvas:OCR,context:ocg,owner:CM_SCRATCH,report:CM_COORD.signal});}}catch(e){CM_SCRATCH=null;}
const cmResize=(w,h)=>{if(!CM_ENGINE.scratch(w,h))return false;
  // Reuse a bucketed buffer. drawOreR clears and copies only the logical subrectangle.
  let bw=Math.max(OCR.width,Math.ceil(w/32)*32),bh=Math.max(OCR.height,Math.ceil(h/32)*32);
  if(!CM_ENGINE.scratch(bw,bh)){bw=w;bh=h;}
  if(CM_SCRATCH){if(CM_SCRATCH.resize(bw,bh))return true;return (bw!==w||bh!==h)&&CM_SCRATCH.resize(w,h);}
  if(OCR.width!==bw)OCR.width=bw;if(OCR.height!==bh)OCR.height=bh;return true;};
window.cmReleaseOreScratch=()=>{cmClearCrackPaths();if(CM_SCRATCH)return CM_SCRATCH.close();OCR.width=OCR.height=0;return true;};
const QFAM={"fer": {"n": ["q_fer0", "q_fer1", "q_fer2", "q_fer5", "q_fer6", "q_fer8", "q_fer9"], "x": "q_fer9", "g": "q_fer8"}, "cuivre": {"n": ["q_cuivre0", "q_cuivre1", "q_cuivre3", "q_cuivre4", "q_cuivre5"], "x": "q_cuivre2", "g": "q_cuivre8"}, "rubis": {"n": ["q_rubis0", "q_rubis1", "q_rubis3", "q_rubis4", "q_rubis5"], "x": "q_rubis6", "g": "q_rubis9"}, "or": {"n": ["q_or0", "q_or1", "q_or2", "q_or3", "q_or4", "q_or5"], "x": "q_or6", "g": "q_or7"}, "obs": {"n": ["q_obs0", "q_obs1", "q_obs2", "q_obs3", "q_obs4", "q_obs7"], "x": "q_obs8", "g": "q_obs10"}, "blanc": {"n": ["q_blanc0", "q_blanc1", "q_blanc3", "q_blanc4", "q_blanc5"], "x": "q_blanc6", "g": "q_blanc8"}, "ame": {"n": ["q_ame0", "q_ame1", "q_ame3", "q_ame4", "q_ame5"], "x": "q_ame6", "g": "q_ame9"}, "eme": {"n": ["q_eme0", "q_eme1", "q_eme3", "q_eme4", "q_eme6"], "x": "q_eme7", "g": "q_eme9"}, "bleu": {"n": ["q_bleu0", "q_bleu1", "q_bleu3", "q_bleu4", "q_bleu5"], "x": "q_bleu6", "g": "q_bleu9"}, "glace": {"n": ["q_glace1", "q_glace2", "q_glace3", "q_glace4", "q_glace5"], "x": "q_glace7", "g": "q_glace8"}, "cryo": {"n": ["q_glace6", "q_glace7"], "x": "q_glace7", "g": "q_glace8"}, "ambre": {"n": ["q_ambre1", "q_ambre2", "q_ambre3", "q_ambre4", "q_ambre5"], "x": "q_ambre7", "g": "q_ambre8"}, "soufre": {"n": ["q_soufre1", "q_soufre2", "q_soufre3", "q_soufre4", "q_soufre5"], "x": "q_soufre7", "g": "q_soufre8"}, "magma": {"n": ["q_magma1", "q_magma2", "q_magma3", "q_magma4", "q_magma5"], "x": "q_magma7", "g": "q_magma8"}, "neant": {"n": ["q_neant2", "q_neant3", "q_neant4", "q_neant5", "q_neant6", "q_neant7"], "x": "q_neant7", "g": "q_neant8"}, "perle": {"n": ["q_perle1", "q_perle5", "q_perle6", "q_perle7"], "x": "q_perle7", "g": "q_perle8"}, "nacre": {"n": ["q_perle2", "q_perle3", "q_perle4"], "x": "q_perle4", "g": "q_perle8"}, "argent": {"n": ["q_argent1", "q_argent2", "q_argent3", "q_argent4", "q_argent5"], "x": "q_argent7", "g": "q_argent8"}, "lumin": {"n": ["q_lumin2", "q_lumin3", "q_lumin4", "q_lumin5", "q_lumin6", "q_lumin7"], "x": "q_lumin7", "g": "q_lumin8"}, "plasm": {"n": ["q_plasm2", "q_plasm3", "q_plasm4", "q_plasm5", "q_plasm6", "q_plasm7"], "x": "q_plasm7", "g": "q_plasm8"}, "ardoise": {"n": ["q_ardoise1", "q_ardoise2", "q_ardoise3", "q_ardoise4", "q_ardoise5"], "x": "q_ardoise7", "g": "q_ardoise8"}, "irid": {"n": ["q_irid1", "q_irid2", "q_irid3", "q_irid4", "q_irid5"], "x": "q_irid7", "g": "q_irid8"}, "ether": {"n": ["q_ether2", "q_ether3", "q_ether4", "q_ether5", "q_ether6", "q_ether7"], "x": "q_ether7", "g": "q_ether8"}, "sable": {"n": ["q_sable1", "q_sable2", "q_sable3", "q_sable4", "q_sable5"], "x": "q_sable7", "g": "q_sable8"}, "abyss": {"n": ["q_abyss2", "q_abyss3", "q_abyss4", "q_abyss5", "q_abyss6", "q_abyss7"], "x": "q_abyss7", "g": "q_abyss8"}, "tourbe": {"n": ["q_tourbe1", "q_tourbe2", "q_tourbe3", "q_tourbe4", "q_tourbe5"], "x": "q_tourbe7", "g": "q_tourbe8"}, "chlor": {"n": ["q_chlor2", "q_chlor3", "q_chlor4", "q_chlor5", "q_chlor6", "q_chlor7"], "x": "q_chlor7", "g": "q_chlor8"}, "opale": {"n": ["q_opale2", "q_opale3", "q_opale4", "q_opale5", "q_opale6", "q_opale7"], "x": "q_opale7", "g": "q_opale8"}, "prisme": {"n": ["q_prisme2", "q_prisme3", "q_prisme4", "q_prisme5", "q_prisme6", "q_prisme7"], "x": "q_prisme7", "g": "q_prisme8"}, "diam": {"n": ["q_diam2", "q_diam3", "q_diam4", "q_diam5", "q_diam6", "q_diam7"], "x": "q_diam7", "g": "q_diam8"}, "basalte": {"n": ["q_basalte1", "q_basalte2", "q_basalte3", "q_basalte4", "q_basalte5"], "x": "q_basalte7", "g": "q_basalte8"}, "tung": {"n": ["q_tung2", "q_tung3", "q_tung4", "q_tung5", "q_tung6", "q_tung7"], "x": "q_tung7", "g": "q_tung8"}, "orag": {"n": ["q_orag2", "q_orag3", "q_orag4", "q_orag5", "q_orag6", "q_orag7"], "x": "q_orag7", "g": "q_orag8"}, "rego": {"n": ["q_rego1", "q_rego2", "q_rego3", "q_rego4", "q_rego5"], "x": "q_rego7", "g": "q_rego8"}, "plat": {"n": ["q_plat2", "q_plat3", "q_plat4", "q_plat5", "q_plat6", "q_plat7"], "x": "q_plat7", "g": "q_plat8"}, "helium": {"n": ["q_helium2", "q_helium3", "q_helium4", "q_helium5", "q_helium6", "q_helium7"], "x": "q_helium7", "g": "q_helium8"}, "stell": {"n": ["q_stell2", "q_stell3", "q_stell4", "q_stell5", "q_stell6", "q_stell7"], "x": "q_stell7", "g": "q_stell8"}},QMAP={"fer": "fer", "cuivre": "cuivre", "rubis": "rubis", "sporedor": "or", "obsidienne": "obs", "quartz": "blanc", "amethyste": "ame", "jade": "eme", "saphir": "bleu", "foudrite": "bleu", "glace": "glace", "cryonite": "cryo", "ambre": "ambre", "seve": "ambre", "soufre": "soufre", "magmatite": "magma", "neant": "neant", "perle": "perle", "nacre": "nacre", "argent": "argent", "luminite": "lumin", "plasmite": "plasm", "ardoise": "ardoise", "iridium": "irid", "ether": "ether", "sable": "sable", "abyssite": "abyss", "tourbe": "tourbe", "chlorite": "chlor", "opale": "opale", "prisme": "prisme", "diamant": "diam", "basalte": "basalte", "tungstene": "tung", "orageon": "orag", "regolithe": "rego", "platine": "plat", "helium": "helium", "stellium": "stell"},QI={};function qImg(n){if(!QI[n]){const i=new Image();i.decoding='async';i.src=BASE+n+'.webp';QI[n]=i;}const i=QI[n];return i.complete&&i.naturalWidth?i:null;}
function oreSprite(o){const q=QFAM[QMAP[o.type]];if(q){const n=o.geode?q.g:o.exc?q.x:q.n[Math.floor((o.seed||0)*997)%q.n.length];const i=qImg(n);if(i)return i;}const f=FAM[o.type];if(!f)return null;return IM[f[Math.floor((o.seed||0)*997)%f.length]];}
// Advanced ore variants are warmed only for the current planet by cmSceneImages.
const cmOreColors=new WeakMap();
function cmOreColor(TT){let c=cmOreColors.get(TT);if(!c||c.c!==TT.c||c.c2!==TT.c2){const rgb=h2r(TT.c);c={c:TT.c,c2:TT.c2,rgb,rc:rgb.map(v=>Math.round(v*.6+255*.4)).join(',')};cmOreColors.set(TT,c);}return c;}
// Lot34: normalized radial shadows; no new surface or scheduler. Context owns a bounded palette.
let cmShadowCtx=null;const cmShadowGradients=new Map(),CM_SHADOW_MAX=48;
// Lot67: protect exact proportional profiles from the high-cardinality dynamic cache.
const cmShadowProportional67=new Map(),CM_SHADOW_PROPORTIONAL_MAX67=16;
// Lot138: last exact numeric shadow profile per existing cache; no extra gradient.
const cmShadowLast138=[{ratio:0,a:0,g:null},{ratio:0,a:0,g:null}];
// Lot64: exact local-space gradients, two entries, no additional surface.
const cmHeroGrad64={ctx:null,rest:null,glow:null};
function cmHeroGradient64(kind,r,y=0){
  if(cmHeroGrad64.ctx!==cx){cmHeroGrad64.ctx=cx;cmHeroGrad64.rest=cmHeroGrad64.glow=null;}
  const old=cmHeroGrad64[kind];if(old&&old.r===r&&old.y===y)return old.g;
  const g=cx.createRadialGradient(0,y,1,0,y,r);g.addColorStop(0,kind==='rest'?'rgba(0,0,0,0.5)':'rgba(255,240,200,.10)');g.addColorStop(1,kind==='rest'?'rgba(0,0,0,0)':'rgba(255,240,200,0)');
  cmHeroGrad64[kind]={r,y,g};return g;
}
// Lot68: two exact local-space pulse profiles; share only identical geometry and alpha.
const cmMonGlow68={ctx:null,m3:null,m7:null};
function cmClearMonGlow68(){cmMonGlow68.ctx=null;cmMonGlow68.m3=cmMonGlow68.m7=null;}
function cmMonPulse68(kind,r,y,a){
  if(cmMonGlow68.ctx!==cx){cmClearMonGlow68();cmMonGlow68.ctx=cx;}
  const key=kind===7?'m7':'m3',old=cmMonGlow68[key];if(old&&old.r===r&&old.y===y&&old.a===a)return old.g;
  const gc=kind===7?'190,110,255':'140,190,255',g=cx.createRadialGradient(0,y,1,0,y,r);g.addColorStop(0,'rgba('+gc+','+a+')');g.addColorStop(1,'rgba('+gc+',0)');cmMonGlow68[key]={r,y,a,g};return g;
}
function cmClearShadows(){cmClearDecorGlow150();cmShadowLast138[0].g=cmShadowLast138[1].g=null;cmClearMonGlow68();cmShadowGradients.clear();cmShadowProportional67.clear();cmShadowCtx=null;cmHeroGrad64.ctx=null;cmHeroGrad64.rest=cmHeroGrad64.glow=null;cmPoiGlow65.ctx=null;cmPoiGlow65.ruin=cmPoiGlow65.wreck=null;}
function cmShadow(X,Y,inner,rx,ry,a,proportional=false){
  if(cmShadowCtx!==cx){cmClearShadows();cmShadowCtx=cx;}
  if(!Number.isFinite(X)||!Number.isFinite(Y)||!Number.isFinite(rx)||rx<=0||!Number.isFinite(ry)||ry<0||!Number.isFinite(inner)||inner<0){const g=cx.createRadialGradient(X,Y,inner,X,Y,rx);g.addColorStop(0,'rgba(0,0,0,'+a+')');g.addColorStop(1,'rgba(0,0,0,0)');cx.fillStyle=g;cx.beginPath();cx.ellipse(X,Y,rx,ry,0,0,7);cx.fill();return;}
  const ratio=inner/rx,last=cmShadowLast138[proportional?1:0];let g;
  if(last.g&&last.ratio===ratio&&last.a===a&&typeof a==='number')g=last.g;
  else{const key=ratio+'|'+a,cache=proportional?cmShadowProportional67:cmShadowGradients,limit=proportional?CM_SHADOW_PROPORTIONAL_MAX67:CM_SHADOW_MAX;g=cache.get(key);
    if(!g){g=cx.createRadialGradient(0,0,ratio,0,0,1);g.addColorStop(0,'rgba(0,0,0,'+a+')');g.addColorStop(1,'rgba(0,0,0,0)');if(cache.size>=limit)cache.delete(cache.keys().next().value);cache.set(key,g);}
    last.ratio=ratio;last.a=a;last.g=g;}
  cx.beginPath();cx.ellipse(X,Y,rx,ry,0,0,7);cx.save();try{cx.translate(X,Y);cx.scale(rx,rx);cx.fillStyle=g;cx.fill();}finally{cx.restore();}
}
function drawOreR(o,t,im){
  const TT=ORES[o.type],s=iso(o.x,o.y),k=TW/60,col=cmOreColor(TT);
  const sc=(o.sc===undefined?1:o.sc)*TT.sz,w=TW*.88*sc,h=w*im.height/im.width,X=s[0]+(o.shake>0?Math.sin(t*80)*o.shake*5:0),Y=s[1]+TH*.16;
  const flip=(o.seed*13)%1>.5;
  {cmShadow(X+w*.1,Y-2,w*.05,w*.62,w*.22,.5,true);}
  if(TT.glow||o.type==='rubis'){const gc=col.rgb,pu=(.18+.12*Math.sin(t*3+o.seed*9))*(.6+.6*(TT.glow||.5)),gg=cx.createRadialGradient(X,Y-h*.2,1,X,Y-h*.2,w*.75);gg.addColorStop(0,'rgba('+gc+','+pu+')');gg.addColorStop(1,'rgba('+gc+',0)');cx.fillStyle=gg;cx.beginPath();cx.ellipse(X,Y-h*.2,w*.75,w*.3,0,0,7);cx.fill();}
  if(!o.boss){const rc=col.rc,pr=.5+.5*Math.sin(t*2.2+o.seed*17);cx.strokeStyle='rgba('+rc+','+(.6+.3*pr)+')';cx.lineWidth=2.2*k;cx.beginPath();cx.ellipse(X,Y-2,w*.5,w*.18,0,0,7);cx.stroke();cx.fillStyle='rgba('+rc+','+(.1+.06*pr)+')';cx.fill();}
  const dmg=o.max?1-o.hp/o.max:0,stage=Math.min(5,Math.ceil(dmg*5));
  let src=im,sw=im.width,sh=im.height;
  if(stage>0){const cw=Math.ceil(w*(typeof DPR!=='undefined'?DPR:1)),ch=Math.ceil(h*(typeof DPR!=='undefined'?DPR:1));if(CM_ENGINE.scratch(cw,ch)&&cmResize(cw,ch)){ocg.globalCompositeOperation='source-over';ocg.clearRect(0,0,cw,ch);ocg.drawImage(im,0,0,cw,ch);ocg.globalCompositeOperation='source-atop';
    const paths=cmOrePaths(o,cw,ch,stage),cr=paths?null:cracks(o),lw=Math.max(1.2,cw/60);ocg.lineCap='round';ocg.lineJoin='round';
    const highlight=TT.glow>.3?(col.highlightP3===undefined?(col.highlightP3='rgba('+h2r(TT.c2)+',.8)'):col.highlightP3):o.type==='cuivre'?'rgba(120,255,220,.6)':'rgba(255,230,190,.45)';
    for(let i=0;i<stage;i++){ocg.strokeStyle='rgba(15,8,5,.85)';ocg.lineWidth=lw*1.6;
      if(paths)ocg.stroke(paths.dark[i]);else{const p=cr[i];ocg.beginPath();p.forEach((q,j)=>j?ocg.lineTo(q[0]*cw,q[1]*ch):ocg.moveTo(q[0]*cw,q[1]*ch));ocg.stroke();}
      ocg.strokeStyle=highlight;ocg.lineWidth=lw*.6;
      if(paths)ocg.stroke(paths.light[i]);else{const p=cr[i];ocg.beginPath();p.forEach((q,j)=>j?ocg.lineTo(q[0]*cw+1,q[1]*ch+1):ocg.moveTo(q[0]*cw+1,q[1]*ch+1));ocg.stroke();}}
    ocg.globalCompositeOperation='source-over';src=OCR;sw=cw;sh=ch;}}
  cx.save();try{cx.translate(X,Y);if(flip)cx.scale(-1,1);cx.drawImage(src,0,0,sw,sh,-w/2,-h,w,h);
  if(o.shake>.1){cx.globalCompositeOperation='lighter';cx.globalAlpha=Math.min(.5,(o.shake-.1)*4);cx.drawImage(src,0,0,sw,sh,-w/2,-h,w,h);cx.globalAlpha=1;cx.globalCompositeOperation='source-over';}
  }finally{cx.restore();}
  const top=Y-h;
  if(o.exc){const pu=.5+.5*Math.sin(t*4),gg=cx.createRadialGradient(X,Y-h*.6,2,X,Y-h*.6,w*1.2);gg.addColorStop(0,'rgba(255,215,90,'+(.35+.25*pu)+')');gg.addColorStop(1,'rgba(255,180,40,0)');cx.globalCompositeOperation='lighter';cx.fillStyle=gg;cx.beginPath();cx.arc(X,Y-h*.6,w*1.2,0,7);cx.fill();cx.globalCompositeOperation='source-over';cx.fillStyle='#ffd23f';cx.font='900 '+Math.round(16*k)+'px system-ui';cx.textAlign='center';cx.fillText('!',X,top-TH*.5-pu*4);}
  if(o.geode){for(let q=0;q<5;q++){const an=t*2+q*1.26;cx.fillStyle='hsla('+((t*120+q*72)%360)+',100%,70%,.95)';cx.beginPath();cx.arc(X+Math.cos(an)*w*.4,Y-h*.55+Math.sin(an)*w*.2,2.6*k,0,7);cx.fill();}}
  if(o.pure){cx.fillStyle='rgba(255,255,255,'+(.5+.5*Math.sin(t*8+o.seed*20))+')';const sx2=X+Math.cos(t*2+o.seed*6)*w*.25,sy2=top+4*k;cx.beginPath();cx.moveTo(sx2,sy2-5*k);cx.lineTo(sx2+1.5*k,sy2);cx.lineTo(sx2,sy2+5*k);cx.lineTo(sx2-1.5*k,sy2);cx.fill();}
  if(Math.sin(t*2.6+o.seed*40)>.9){const gx=X+Math.cos(o.seed*9)*w*.15,gy=top+h*.15,gl=6*k*(Math.sin(t*2.6+o.seed*40)-.9)*10;cx.strokeStyle='rgba(255,255,255,.95)';cx.lineWidth=1.3;cx.beginPath();cx.moveTo(gx-gl,gy);cx.lineTo(gx+gl,gy);cx.moveTo(gx,gy-gl);cx.lineTo(gx,gy+gl);cx.stroke();}
  if(META.set.cb&&typeof oreGlyph==='function'){const gl=oreGlyph(o.type);if(gl){cx.font='900 '+Math.round(13*k)+'px system-ui';cx.textAlign='center';cx.textBaseline='middle';cx.lineWidth=3;cx.strokeStyle='rgba(0,0,0,.85)';cx.strokeText(gl,X,top-TH*.2);cx.fillStyle='#fff';cx.fillText(gl,X,top-TH*.2);cx.textBaseline='alphabetic';}}
  if(dmg>0){const bw=w*.7;cx.fillStyle='rgba(0,0,0,.65)';cx.fillRect(X-bw/2,top-TH*.45,bw,5);cx.fillStyle=TT.c;cx.fillRect(X-bw/2,top-TH*.45,bw*Math.max(0,o.hp/o.max),5);}
  if(typeof target!=='undefined'&&target===o){
    if(typeof L==='function'&&L('zone')&&typeof zoneR==='function'){const Rz=zoneR();cx.strokeStyle='rgba(255,215,120,.45)';cx.lineWidth=2;cx.setLineDash([7,6]);cx.beginPath();cx.ellipse(s[0],s[1],Rz*TW/Math.SQRT2,Rz*TH/Math.SQRT2,0,0,7);cx.stroke();cx.setLineDash([]);}
    const p=.5+.5*Math.sin(t*5);cx.strokeStyle='rgba(255,240,200,'+(.45+.35*p)+')';cx.lineWidth=2.4;cx.setLineDash([8,6]);cx.lineDashOffset=-t*26;cx.beginPath();cx.ellipse(X,Y-2,w*.62+p*3,w*.24+p*1.5,0,0,7);cx.stroke();cx.setLineDash([]);cx.lineDashOffset=0;}
}

/* ---------- 7. LUMI ---------- */
// Only derived canvases are owned here: never resize an original HTMLImageElement.
const LTC=Object.create(null);let cmLumiSource=null,cmLumiRetry=Object.create(null);
function cmClearDerived(cache){for(const k in cache){const c=cache[k];delete cache[k];if(c instanceof HTMLCanvasElement){c.width=0;c.height=0;}}}
function cmLumiColor(col){return col==='127,246,255'||(typeof LUMIS!=='undefined'&&LUMIS.some(z=>z.c===col));}
function lumiTint(col){const base=IM['lumi2'];if(!base||!base.width)return null;
  if(cmLumiSource!==base){cmClearDerived(LTC);cmLumiRetry=Object.create(null);cmLumiSource=base;}
  if(LTC[col]){const cached=LTC[col];if(cached===base)return base;if(cmStaticReady164(cached))return cached;delete LTC[col];cmRetireSurface(cached);}
  if(!cmLumiColor(col)||performance.now()<(cmLumiRetry[col]||0))return base;
  const [tr,tg,tb]=col.split(',').map(Number);if(Math.abs(tr-127)+Math.abs(tg-246)+Math.abs(tb-255)<30)return base;
  // Only derived surfaces count here, not the original texture. Limit transient duplication too.
  const pixels=base.width*base.height;if(!Number.isFinite(pixels)||pixels<=0||pixels>2*1048576||base.width>4096||base.height>4096)return base;
  let used=0;for(const k in LTC){const c=LTC[k];if(c!==base&&c instanceof HTMLCanvasElement)used+=c.width*c.height;}
  for(const k in LTC){if(used+pixels<=2*1048576)break;const c=LTC[k];if(c===base||!(c instanceof HTMLCanvasElement))continue;used-=c.width*c.height;delete LTC[k];cmRetireSurface(c);}
  if(used+pixels>2*1048576)return base;
  let c=null;try{
    c=document.createElement('canvas');c.width=base.width;c.height=base.height;const g=c.getContext('2d');if(!g||g.isContextLost?.())throw Error('LUMI context unavailable');g.drawImage(base,0,0);
    const d=g.getImageData(0,0,c.width,c.height),a=d.data;
    for(let i=0;i<a.length;i+=4){if(a[i+3]<10)continue;const r=a[i],gg=a[i+1],b=a[i+2],mx=Math.max(r,gg,b),mn=Math.min(r,gg,b);
      if(b>r+25&&mx>60&&(mx-mn)/mx>.25){const L=(r*.3+gg*.59+b*.11)/200,w=Math.min(1,((mx-mn)/mx-.25)/.25);
        a[i]=r+(Math.min(255,tr*L)-r)*w;a[i+1]=gg+(Math.min(255,tg*L)-gg)*w;a[i+2]=b+(Math.min(255,tb*L)-b)*w;}}
    g.putImageData(d,0,0);cmStaticWatch164(c,g);delete cmLumiRetry[col];LTC[col]=c;return c;}catch(e){if(c)cmRetireSurface(c);cmLumiRetry[col]=performance.now()+1000;return base;}}
/* v70 LUMI en 3D : vue de profil quand il se déplace de côté, de dos quand il monte, de face sinon (visage dessiné). */
const LUMIV70={side:null,back:null,px:null,py:null,pt:0,vx:0,vy:0,view:'front',hold:0};window.LUMIV70=LUMIV70;
function lumiView70(n){const k=n==='side'?'side':'back';if(!LUMIV70[k]){const i=new Image();i.decoding='async';i.src=BASE+'lumi_'+k+'.webp';LUMIV70[k]=i;}const i=LUMIV70[k];return i.complete&&i.naturalWidth?i:null;}
function lumiPick70(x,y,t){const V=LUMIV70;try{if(typeof lumi!=='undefined'&&lumi&&Number.isFinite(lumi.x)){x=(lumi.x-lumi.y)*40;y=(lumi.x+lumi.y)*20;}}catch(e){}if(V.px!==null){const dt=t-V.pt;if(dt>0&&dt<.3){const a=Math.min(1,dt*8);V.vx+=((x-V.px)/dt-V.vx)*a;V.vy+=((y-V.py)/dt-V.vy)*a;}}V.px=x;V.py=y;V.pt=t;
  let want='front';const ax=Math.abs(V.vx),ay=Math.abs(V.vy);if(ax>45&&ax>ay*1.1)want=V.vx>0?'right':'left';else if(V.vy<-45&&ay>ax)want='back';
  if(want!==V.view){V.hold+=1;if(V.hold>4){V.view=want;V.hold=0;}}else V.hold=0;return V.view;}
function drawLumiR(x,y,k,t){
  let col0='127,246,255';try{col0=LC();}catch(e){}
  try{const v=(typeof mode!=='undefined'&&mode==='run')?lumiPick70(x,y,t):'front';if(v!=='front'){const im2=lumiView70(v==='back'?'back':'side');if(im2){const h=31*k*1.15,w=im2.width*h/im2.height;
    const g0=cx.createRadialGradient(x,y,1,x,y,18*k);g0.addColorStop(0,'rgba(120,230,255,.2)');g0.addColorStop(1,'rgba(120,230,255,0)');cx.fillStyle=g0;cx.beginPath();cx.arc(x,y,18*k,0,7);cx.fill();
    cx.save();try{cx.translate(x,y+Math.sin(t*2.2)*1.2*k);if(v==='left')cx.scale(-1,1);cx.rotate((v==='back'?0:.08)+Math.sin(t*1.7)*.04);cx.drawImage(im2,-w/2,-h/2,w,h);}finally{cx.restore();}return;}}}catch(e){}
  const im=lumiTint(col0);if(!im||!im.width)return ORIG.drawLumiS(x,y,k,t);
  const h=31*k,w=im.width*h/im.height,kk=h/im.height;let mood='happy';
  try{if(typeof run!=='undefined'&&run&&!run.done&&run.boss&&!run.boss.dead)mood='angry';if(typeof run!=='undefined'&&run&&!run.done&&run.total&&run.t/run.total<.3)mood='worry';if(lumi&&lumi.say>0)mood='joy';}catch(e){}try{if(window.LUMIM&&performance.now()<LUMIM.until)mood=LUMIM.m;}catch(e){}
  const g0=cx.createRadialGradient(x,y,1,x,y,18*k);g0.addColorStop(0,'rgba(120,230,255,.2)');g0.addColorStop(1,'rgba(120,230,255,0)');cx.fillStyle=g0;cx.beginPath();cx.arc(x,y,18*k,0,7);cx.fill();
  cx.save();try{cx.translate(x,y+Math.sin(t*2.2)*1.2*k);cx.rotate(Math.sin(t*1.7)*.06+(mood==='worry'?Math.sin(t*9)*.04:0));cx.drawImage(im,-w/2,-h/2,w,h);
  let col='127,246,255';try{col=LC();}catch(e){}
  const SX=149.2,SY=119.8,R=67.5;const P=(fx,fy)=>[(SX+fx*R-im.width/2)*kk,(SY+fy*R-im.height/2)*kk],u=R*kk;
  cx.strokeStyle=cx.fillStyle='rgb('+col+')';cx.shadowColor='rgb('+col+')';cx.shadowBlur=(typeof GFX!=='undefined'&&GFX.q>1)?6:0;cx.lineWidth=Math.max(1,.075*u);cx.lineCap='round';
  const blink=(t%3.7)<.12,look=Math.sin(t*.7)*.06;
  for(const sx of [-.36,.36]){const [ox,oy]=P(sx+look,-.08);
    if(mood==='joy'){cx.beginPath();cx.arc(ox,oy+.05*u,.18*u,Math.PI+.3,-.3);cx.stroke();}
    else if(mood==='wow'){cx.beginPath();cx.arc(ox,oy,.22*u,0,7);cx.stroke();cx.beginPath();cx.arc(ox,oy,.09*u,0,7);cx.fill();const sp=.5+.5*Math.sin(t*12);cx.globalAlpha*=.6+.4*sp;cx.beginPath();cx.moveTo(ox+.12*u,oy-.3*u);cx.lineTo(ox+.12*u,oy-.16*u);cx.moveTo(ox+.05*u,oy-.23*u);cx.lineTo(ox+.19*u,oy-.23*u);cx.stroke();cx.globalAlpha/=(.6+.4*sp);}
    else if(mood==='angry'){cx.beginPath();cx.ellipse(ox,oy+.05*u,.16*u,.12*u,0,0,7);cx.fill();const [bx,by]=P(sx,-.36);cx.beginPath();cx.moveTo(bx-.2*u,by+(sx<0?-.1:.1)*u);cx.lineTo(bx+.2*u,by+(sx<0?.1:-.1)*u);cx.stroke();}
    else if(mood==='sad'){cx.beginPath();cx.arc(ox,oy-.02*u,.16*u,.3,Math.PI-.3);cx.stroke();const [bx,by]=P(sx,-.38);cx.beginPath();cx.moveTo(bx-.18*u,by+(sx<0?.08:-.08)*u);cx.lineTo(bx+.18*u,by+(sx<0?-.08:.08)*u);cx.stroke();}
    else if(mood==='worry'){cx.beginPath();cx.ellipse(ox,oy+.04*u,.15*u,.19*u,0,0,7);cx.fill();const [bx,by]=P(sx,-.42);cx.beginPath();cx.moveTo(bx-.18*u,by+(sx<0?-.06:.06)*u);cx.lineTo(bx+.18*u,by+(sx<0?.06:-.06)*u);cx.stroke();}
    else if(blink){cx.beginPath();cx.moveTo(ox-.18*u,oy);cx.lineTo(ox+.18*u,oy);cx.stroke();}
    else{cx.beginPath();cx.ellipse(ox,oy,.17*u,.21*u,0,0,7);cx.fill();}}
  const [mx,my]=P(look,.34);cx.beginPath();if(mood==='wow'){cx.ellipse(mx,my,.1*u,.13*u,0,0,7);}else if(mood==='worry'||mood==='sad')cx.arc(mx,my+.16*u,.17*u,Math.PI+.4,-.4);else if(mood==='angry'){cx.moveTo(mx-.18*u,my+.02*u);cx.lineTo(mx+.18*u,my+.02*u);}else cx.arc(mx,my-.08*u,.2*u,.25,Math.PI-.25);cx.stroke();
  }finally{cx.restore();}
}

/* ---------- 8. sol, rochers, cactus ---------- */
let PAT=null;
// Transform belongs to the terrain pattern; weak keys do not retain retired patterns.
const cmConfiguredTerrainPatterns=new WeakSet();
const GRI={},GRP={};
// P4: fallback records own their staging canvases, not the original texture.
function cmFallbackDrop55(o){if(o){o.pattern=null;cmStageFree55(o.stage);o.stage=null;}}
function cmFallbackRelease55(keep=-1){if(keep!==0){const old=PAT;PAT=null;cmFallbackDrop55(old);}for(const k in GRP){if(Number(k)!==keep){const old=GRP[k];delete GRP[k];cmFallbackDrop55(old);}}}
function cmFallbackPattern55(ctx,img,pi=null){let o=pi===null?PAT:GRP[pi];if(o&&o.ctx!==ctx){try{CM_GROUND53.release();}catch(_){}cmFallbackDrop55(o);if(pi===null)PAT=null;else delete GRP[pi];o=null;}
 if(o&&o.img===img&&o.pattern&&!o.stage){if(o.restageAt195===undefined)o.restageAt195=performance.now()+1500;cmRestageTry195(o,img);}
 if(!o||o.img!==img){if(img&&typeof img.complete==='boolean'&&(!img.complete||!img.naturalWidth))return o?o.pattern:null;const s=cmStagePattern55(ctx,img);if(!s.pattern){cmStageFree55(s.stage);return o?o.pattern:null;}if(o){try{CM_GROUND53.release();}catch(_){}cmFallbackDrop55(o);}o={ctx,img,pattern:s.pattern,stage:s.stage};if(pi===null)PAT=o;else GRP[pi]=o;}return o.pattern;}
function pIdx(){try{return S.planet;}catch(e){return 0;}}
function grImg(i){if(!GRI[i]){const im=new Image();im.decoding='async';im.src=BASE+'gr'+i+'.webp';GRI[i]=im;}return GRI[i];}
/* Un propriétaire actif du motif, pas de deuxième cache. Le registre AGM porte les baux. */
let terrainOwner=null;
function cmTerrainRelease(trim=false){
 const o=terrainOwner;terrainOwner=null;
 try{CM_GROUND53.release();}catch(e){}
 cmFallbackRelease55();
 if(o){o.pattern=null;o.lease=null;cmStageFree55(o.stage);o.stage=null;o.port.close();}
 if(trim&&CM_COORD)CM_COORD.agm.trimIdleTerrain(10);
}
window.cmTerrainRelease=cmTerrainRelease;
// v55 — Chromium bascule un canevas accéléré vers le processeur dès qu'on y peint un grand motif issu d'une image décodée
// (histogramme Blink.Canvas.GPUFallbackToCPU, cas « grand motif »). Mesuré sur le vrai paquet : une bascule par image.
// Le motif passe donc par un canevas intermédiaire, qui reste sur la carte graphique. Une seule surface à la fois.
function cmStagePattern55(ctx,img){
 let c=null;
 // P4 revision: a lost context can return a blank pattern without throwing.
 try{if(ctx.isContextLost?.())return {pattern:null,stage:null};const w=img.naturalWidth||img.width,h=img.naturalHeight||img.height;if(!cmStageOn55()||!(w>0&&h>0)||w*h>4194304){const pattern=ctx.createPattern(img,'repeat');return {pattern:ctx.isContextLost?.()?null:pattern,stage:null};}
  c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{alpha:true});if(!g||g.isContextLost?.())throw 0;g.drawImage(img,0,0);
  if(g.isContextLost?.()||ctx.isContextLost?.())throw 0;const pat=ctx.createPattern(c,'repeat');if(!pat||g.isContextLost?.()||ctx.isContextLost?.())throw 0;return {pattern:pat,stage:c};
 }catch(e){cmStageFree55(c);try{if(ctx.isContextLost?.())return {pattern:null,stage:null};const pattern=ctx.createPattern(img,'repeat');return {pattern:ctx.isContextLost?.()?null:pattern,stage:null};}catch(_){return {pattern:null,stage:null};}}
}
// NO GO v55 : sur le banc, le motif intermédiaire supprime la bascule mais triple le temps d'image (114 ms contre 30) et casse le cache sol. Laboratoire seulement (CM_STAGE55=true), mesure téléphone requise.
/* v57 : mesuré sur téléphone (Galaxy S24 FE, 1/12) : 60 i/s en pleine qualité avec le motif intermédiaire, contre 6–15 i/s sans → activé par défaut ; META.set.stage57===false le coupe (réglage), CM_STAGE55===false aussi (labo). *//* Rév.207 (7/12) : le réglage « Essai » resté sur Non chez Quentin causait la chute à 4 i/s (motif tiré de l'image). La copie est désormais toujours active ; seul le laboratoire (CM_STAGE55===false) peut la couper. L'ancien choix enregistré est effacé. */function cmStageOn55(){try{return window.CM_STAGE55!==false;}catch(e){return true;}}
try{if(typeof META!=='undefined'&&META&&META.set&&'stage57' in META.set){delete META.set.stage57;}}catch(e){}
window.cmStageReset55=function(){try{cmTerrainRelease();}catch(e){}};
/* v57 : après un passage en arrière-plan, Android peut retirer les ressources de la carte graphique ; sur téléphone (vidéo du 1/12, 12 h 49),
   le jeu revenait lent alors que le sol passait par la puce graphique. On reconstruit tous les motifs et surfaces dérivés à neuf. */
window.CM_REBUILD57={n:0};
window.cmGpuRebuild57=function(){CM_REBUILD57.n++;try{cmTerrainRelease();}catch(e){}try{if(window.CM_GROUND53)CM_GROUND53.release();}catch(e){}};
function cmStageFree55(c){try{if(c){c.width=0;c.height=0;}}catch(e){}}
/* Rév.195 : le motif du sol doit passer par une copie intermédiaire (v57 : 60 i/s avec, 6–15 sans, S24 FE). Si la copie
   a échoué, le motif vient directement de l'image : Chromium retire alors l'accélération de la toile qui le peint. On retente
   la copie après 1,5 s puis 3 s (deux essais au plus par motif), seulement en sortie, page visible, copie autorisée et image
   complète de taille raisonnable. Si l'essai rate, on garde le motif actuel (rien ne s'aggrave). */
const CM_STAGE195={tries:0,ok:0,fail:0,last:''};
function cmStageable195(img){try{const w=img&&(img.naturalWidth||img.width),h=img&&(img.naturalHeight||img.height);return cmStageOn55()&&w>0&&h>0&&w*h<=4194304&&(typeof img.complete!=='boolean'||img.complete);}catch(_){return false;}}
function cmRestageTry195(o,img){try{if(!o||o.stage||!o.pattern||(o.restage195|0)>=2)return false;const now=performance.now();if(now<(o.restageAt195||0))return false;
  if(document.hidden||mode!=='run'||!run||run.paused||run.done||!cmStageable195(img)||o.ctx.isContextLost?.())return false;
  o.restage195=(o.restage195|0)+1;CM_STAGE195.tries++;const st=cmStagePattern55(o.ctx,img);
  if(st.pattern&&st.stage){o.pattern=st.pattern;o.stage=st.stage;CM_STAGE195.ok++;CM_STAGE195.last='copie';try{CM_GROUND53.release();}catch(_){}try{CM_EV.journal('STAGE195',{ok:1,n:o.restage195});}catch(_){}return true;}
  cmStageFree55(st.stage);o.restageAt195=now+3000;CM_STAGE195.fail++;CM_STAGE195.last='raté';try{CM_EV.journal('STAGE195',{ok:0,n:o.restage195});}catch(_){}return false;}catch(_){return false;}}
let cmTerrainSrc195='aucun';
window.cmTerrainSource195=()=>cmTerrainSrc195;
window.CM_STAGE195=CM_STAGE195;
/* Rév.195 : refaire tout de suite la copie du motif courant (renouvellement), sans passer par le sol de secours. */
window.cmTerrainRestage195=function(){try{const o=terrainOwner;let done=false;
  if(o&&o.pattern&&o.lease?.valid()&&cmStageable195(o.lease.value)&&!o.ctx.isContextLost?.()){const st=cmStagePattern55(o.ctx,o.lease.value);
    /* Rév.202 (constat ChatGPT C08) : n'accepter qu'une vraie copie ; un motif direct pris sur l'image remplacerait une bonne copie par le chemin lent. */if(st.pattern&&st.stage){const old=o.stage;o.pattern=st.pattern;o.stage=st.stage;cmStageFree55(old);o.restage195=0;o.restageAt195=performance.now()+1500;done=true;}else cmStageFree55(st.stage);}
  try{cmFallbackRelease55();}catch(_){}
  try{CM_GROUND53.release();}catch(_){}
  return done;}catch(_){return false;}};
function cmTerrainPattern(pi){
 if(!CM_COORD||!CM_TERRAIN)return null;
 if(terrainOwner&&(terrainOwner.pi!==pi||terrainOwner.ctx!==cx||!terrainOwner.port.valid()||cx.isContextLost?.()===true))cmTerrainRelease();
 if(cx.isContextLost?.()===true)return null;
 if(!terrainOwner){
   const port=CM_COORD.agm.GM.A.open({planet:pi});if(!port)return null;
   const o={pi,ctx:cx,port,pattern:null,lease:null,pending:false,next:0,attempts:0,poison:false};
   if(!port.own(()=>{o.pattern=null;cmStageFree55(o.stage);o.stage=null;return !o.poison;})){port.close();return null;}
   terrainOwner=o;
 }
 const o=terrainOwner;
 if(o.pattern&&o.lease?.valid()){cmRestageTry195(o,o.lease.value);return o.pattern;}
 if(o.pending||o.attempts>=3||performance.now()<o.next)return null;
 o.pending=true;o.attempts++;o.next=performance.now()+1500;
 let request;try{request=CM_TERRAIN.requestTerrain(o.port,'gr'+pi);}catch(e){o.pending=false;return null;}
 Promise.resolve(request).then(l=>{
   if(!l)return;
   let accepted=false;
   try{if(terrainOwner!==o||!o.port.valid()||o.ctx!==cx||cx.isContextLost?.()===true)return;
     const st=cmStagePattern55(o.ctx,l.value),pat=st.pattern;if(!pat){cmStageFree55(st.stage);throw Error('pattern');}cmStageFree55(o.stage);o.stage=st.stage;o.lease=l;o.pattern=pat;o.restage195=0;o.restageAt195=performance.now()+1500;accepted=true;
   }catch(e){}finally{if(!accepted)try{l.release();}catch(e){}}
 }).catch(()=>{}).finally(()=>{o.pending=false;});
 return null;
}
/* v53.4 — Sol en cache défilant. Mesuré sur Canvas accéléré : relief + motif + cratères = la moitié du temps d'une image (deux
   passes plein écran + tracés). Ces trois couches sont statiques : on les garde dans une surface à la taille de l'écran (+ marge),
   recopiée 1:1 au pixel entier ; quand la caméra sort de la marge, la surface défile et seules les bandes découvertes sont redessinées.
   Même code de dessin, mêmes pixels (à un demi-pixel d'écran près en position). Repli immédiat sur le dessin direct au moindre doute. */
// CORE terrain pass: shared relief projection; caller owns canvas state and pattern.
function cmCoreTerrainRelief(g,terr,o,x0=-6,cote=N+12,coupe=false){g.transform(TW/2,TH/2,-TW/2,TH/2,o[0],o[1]);g.imageSmoothingEnabled=true;if(coupe){g.beginPath();g.rect(0,0,N,N);g.clip();}g.drawImage(terr,x0,x0,cote,cote);}
/* v76 : sol du pourtour (hors du cœur historique) : relief à part (terrCanvasLoin) + même texture, posé AVANT le cœur.
   Quand il est posé, le relief du cœur est coupé à son carré (son bord fondu ne recouvre pas le pourtour).
   Seulement quand la vue sort du cœur (cmVueHorsCoeur76) : près de l'ORION, rien ne change et rien n'est fabriqué. */
function cmSolLoin76(g,pat,o){g.save();try{cmCoreTerrainRelief(g,terrCanvasLoin(),o,MONDE0-6,MONDE1-MONDE0+12);g.globalAlpha=.92;g.fillStyle=pat;g.fillRect(MONDE0,MONDE0,MONDE1-MONDE0,MONDE1-MONDE0);g.globalAlpha=1;return true;}catch(e){try{CM_EV.journal('SOL_LOIN',e);}catch(_){}return false;}finally{g.restore();}}
const cmHors76=()=>typeof cmVueHorsCoeur76==='function'&&cmVueHorsCoeur76();
const CM_GROUND53=(()=>{let c=null,g=null,key='',stable=0,ax=0,ay=0,valid=false,off=false,retryAt=0,tw=0,th=0,st={blit:0,scroll:0,full:0,direct:0,failures:0};
  const MCSS=48;
  function release(){if(c)cmRetireSurface(c);c=null;g=null;valid=false;key='';stable=0;}
  // Une panne de surface ne doit pas désactiver le cache pour le reste de la session.
  function fail(){release();retryAt=performance.now()+2000;st.failures++;st.direct++;return false;}
  function paint(pat,terr,pi,clipRects,Mp){ // dessine relief + motif + cratères dans la surface, caméra = ancre
    const hors76=cmHors76();const pcx=cx,px=cam.x,py=cam.y;cam.x=ax;cam.y=ay;cx=g;
    try{g.save();try{g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='source-over';g.globalAlpha=1;
        if(clipRects){g.beginPath();for(const r of clipRects)g.rect(r[0],r[1],r[2],r[3]);g.clip();}
        g.setTransform(DPR,0,0,DPR,Mp,Mp);const o=iso(0,0);
        const loin76=hors76&&cmSolLoin76(g,pat,o);
        g.save();try{cmCoreTerrainRelief(g,terr,o,-6,N+12,loin76);
          g.globalAlpha=.92;g.fillStyle=pat;g.fillRect(0,0,N,N);g.globalAlpha=1;}finally{g.restore();}
        const p=PL(),m=TW*3+Mp/DPR+2,C193=window.CM_CULL193,v193=C193?C193.view(clipRects):null;for(const cr of WORLD.craters){if(!inView(cr.x,cr.y,m))continue;const q=iso(cr.x,cr.y);/* Rév.193 : seulement les cratères qui touchent les bandes à refaire */if(C193&&!C193.hit(v193,q[0],q[1],cr.r*TW*.5*1.4,cr.r*TH*.5*1.4)){C193.n.crSkip++;continue;}if(C193)C193.n.cr++;drawCrater(q,cr.r*TW*.5,cr.r*TH*.5,cr,p);}
      }finally{g.restore();}
    }finally{cx=pcx;cam.x=px;cam.y=py;}
  }
  /* true = sol (relief, motif, cratères) posé sur l'écran depuis le cache ; false = l'appelant dessine comme avant. */
  function draw(pat,terr,pi){
    if(off||mode!=='run'||!run||!WORLD||!WORLD.craters){if(c)release();return false;}
    if(performance.now()<retryAt){st.direct++;return false;}
    const T=cx.getTransform();if(T.b!==0||T.c!==0||Math.abs(T.a-DPR)>1e-4||Math.abs(T.d-DPR)>1e-4||!Number.isFinite(T.e+T.f)){st.direct++;return false;}
    const Mp=Math.round(MCSS*DPR),CW=cv.width+2*Mp,CH=cv.height+2*Mp;
    // Le zoom converge sans jamais s'arrêter exactement : stable = à moins de 0,002 px par case de la valeur mémorisée.
    const k=[W,H,DPR,camSY,pi,CW,CH,cmHors76()?1:0].join('|'); /* v76 : le cache est refait quand la vue entre dans le pourtour ou en sort */
    // v55 : pendant le zoom d'entrée, le cache est construit UNE fois à la taille finale et affiché agrandi (≤ 15 %).
    // Avant : sol redessiné entièrement à chaque image pendant ~2 s (≈ 110 ms/image sur le banc). Après convergence : chemin exact inchangé.
    const TWt=(typeof BTW==='number'?BTW:56)*(window.ZRUN||1.22);
    if(Math.abs(TW-TWt)>.002&&Math.abs(TW-tw)>.002){
      const s=TW/TWt;if(!(s>1&&s<=1.15)||window.CM_ZOOMCACHE55===false){st.direct++;return false;}
      const fresh=()=>!valid||key!==k||Math.abs(tw-TWt)>.002||c.__pat!==pat||c.__terr!==terr||c.__cr!==WORLD.craters||c.__w!==WORLD;
      const build=()=>{const sTW=TW,sTH=TH;TW=TWt;TH=TWt/2;try{
          if(!c){c=document.createElement('canvas');const owner=c;const invalidate=()=>{if(c===owner){valid=false;stable=0;}};c.addEventListener('contextlost',invalidate);c.addEventListener('contextrestored',invalidate);}
          if(c.width!==CW)c.width=CW;if(c.height!==CH)c.height=CH;g=c.getContext('2d');if(!g||!cmSurfaceReady(c))return false;
          c.__pat=pat;c.__terr=terr;c.__cr=WORLD.craters;c.__w=WORLD;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,CW,CH);ax=cam.x;ay=cam.y;paint(pat,terr,pi,null,Mp);
          tw=TWt;th=TWt/2;key=k;valid=true;stable=3;st.full++;return true;}finally{TW=sTW;TH=sTH;}};
      const place=()=>{const ox=((ax-cam.x)-(ay-cam.y))*TW/2*DPR,oy=((ax-cam.x)+(ay-cam.y))*TH/2*DPR;
        return [T.e+DPR*W/2*(1-s)-Mp*s+ox,T.f+DPR*H*camSY*(1-s)-Mp*s+oy];};
      try{if(fresh()&&!build())return fail();let [dx,dy]=place();
        if(dx>T.e-1||dy>T.f-1||dx+CW*s<T.e+cv.width+1||dy+CH*s<T.f+cv.height+1){if(!build())return fail();[dx,dy]=place();}
        cx.save();try{cx.setTransform(1,0,0,1,0,0);cx.imageSmoothingEnabled=true;cx.drawImage(c,dx,dy,CW*s,CH*s);}finally{cx.restore();}
      }catch(e){return fail();}
      st.scaled=(st.scaled||0)+1;return true;}
    if(Math.abs(TW-tw)>.002||Math.abs(TH-th)>.002){tw=TW;th=TH;key='';}
    if(k!==key||c&&(c.__pat!==pat||c.__terr!==terr||c.__cr!==WORLD.craters||c.__w!==WORLD)){key=k;stable=0;valid=false;if(c){c.__pat=pat;c.__terr=terr;c.__cr=WORLD.craters;c.__w=WORLD;}}
    if(!valid){if(++stable<3){st.direct++;return false;} // zoom ou redimensionnement en cours : dessin direct, pas de reconstruction en boucle
      try{if(!c){c=document.createElement('canvas');const owner=c;const invalidate=()=>{if(c===owner){valid=false;stable=0;}};c.addEventListener('contextlost',invalidate);c.addEventListener('contextrestored',invalidate);}if(c.width!==CW)c.width=CW;if(c.height!==CH)c.height=CH;g=c.getContext('2d');if(!g||!cmSurfaceReady(c))return fail();
        c.__pat=pat;c.__terr=terr;c.__cr=WORLD.craters;c.__w=WORLD;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,CW,CH);ax=cam.x;ay=cam.y;paint(pat,terr,pi,null,Mp);valid=true;st.full++;}
      catch(e){return fail();}}
    if(!cmSurfaceReady(c))return fail();
    // décalage exact de l'ancre vers la caméra courante, en pixels d'écran entiers
    let sx=Math.round(-((cam.x-ax)-(cam.y-ay))*tw/2*DPR),sy=Math.round(-((cam.x-ax)+(cam.y-ay))*th/2*DPR);
    if(Math.abs(sx)>Mp||Math.abs(sy)>Mp){
      try{if(Math.abs(sx)>=CW||Math.abs(sy)>=CH){g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,CW,CH);ax=cam.x;ay=cam.y;paint(pat,terr,pi,null,Mp);st.full++;}
        else{g.save();try{g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='copy';g.imageSmoothingEnabled=false;g.drawImage(c,sx,sy);}finally{g.restore();}
          // nouvelle ancre = déplacement d'un nombre entier de pixels : les bandes neuves se raccordent exactement à l'ancien contenu
          const u=-2*sx/(DPR*tw),v=-2*sy/(DPR*th);ax+=(u+v)/2;ay+=(v-u)/2;
          const R=[];if(sx>0)R.push([0,0,sx,CH]);else if(sx<0)R.push([CW+sx,0,-sx,CH]);if(sy>0)R.push([0,0,CW,sy]);else if(sy<0)R.push([0,CH+sy,CW,-sy]);
          paint(pat,terr,pi,R,Mp);st.scroll++;}
        sx=Math.round(-((cam.x-ax)-(cam.y-ay))*tw/2*DPR);sy=Math.round(-((cam.x-ax)+(cam.y-ay))*th/2*DPR);
      }catch(e){return fail();}}
    cx.save();try{cx.setTransform(1,0,0,1,0,0);cx.imageSmoothingEnabled=false;cx.drawImage(c,Math.round(T.e)+sx-Mp,Math.round(T.f)+sy-Mp);}finally{cx.restore();}
    st.blit++;return true;}
  return Object.freeze({draw(pat,terr,pi){try{return draw(pat,terr,pi);}catch(e){return fail();}},release,begin(){retryAt=0;},configure(on){off=!on;if(off)release();else retryAt=0;return !off;},info:()=>({on:!off,valid,bytes:c?c.width*c.height*4:0,...st})});})();
window.CM_GROUND53=CM_GROUND53;
function drawGroundR(t){
  cmSceneImages(pIdx());
  cmSceneWarm(performance.now());
  CM_DECOR48.warm(pIdx(),LACS[pIdx()],performance.now(),!document.hidden&&mode==='run'&&!!run&&!run.paused&&!run.done&&GFX.fpsA>=45);
  cmDerivedScope(pIdx());
  const pi=pIdx();let pat;
  if(CM_COORD&&typeof CM_TERRAIN!=='undefined'&&CM_TERRAIN){pat=cmTerrainPattern(pi);if(!pat){if(pi===0)pat=cmFallbackPattern55(cx,IM.ground2);else{cmTerrainSrc195='aucun';return ORIG.drawGround(t);}}}
  else{const gi=grImg(pi);if(GRP[pi]||gi.complete&&gi.naturalWidth)pat=cmFallbackPattern55(cx,gi,pi);else if(pi===0)pat=cmFallbackPattern55(cx,IM.ground2);else return ORIG.drawGround(t);}
  if(!pat){cmTerrainSrc195='aucun';return ORIG.drawGround(t);}
  {const o=terrainOwner;if(o&&o.pattern===pat)cmTerrainSrc195=o.stage?'copie':'image';else{const f=PAT&&PAT.pattern===pat?PAT:GRP[pi]&&GRP[pi].pattern===pat?GRP[pi]:null;cmTerrainSrc195=f?(f.stage?'secours-copie':'secours-image'):'?';}}
  // Retire the emergency ground only when a replacement is actually usable.
  if(PAT&&pat!==PAT.pattern){try{CM_GROUND53.release();}catch(_){}const old=PAT;PAT=null;cmFallbackDrop55(old);}
  const terr=terrCanvas(),o=iso(0,0);
  if(!cmConfiguredTerrainPatterns.has(pat)){try{pat.setTransform(new DOMMatrix().scale(6/1024));cmConfiguredTerrainPatterns.add(pat);}catch(e){}}
  let cached=false;try{cached=CM_GROUND53.draw(pat,terr,pi);}catch(e){cached=false;try{CM_GROUND53.release();}catch(_){}}
  if(!cached){const loin76=cmHors76()&&cmSolLoin76(cx,pat,o);cx.save();try{cmCoreTerrainRelief(cx,terr,o,-6,N+12,loin76);
  cx.globalAlpha=.92;cx.fillStyle=pat;cx.fillRect(0,0,N,N);cx.globalAlpha=1;}finally{try{cx.restore();}catch(e){if(terrainOwner){terrainOwner.poison=true;cmTerrainRelease();}throw e;}}}
  window.CM_GROUND_HAS_CRATERS=cached;try{ORIG.drawGround(t,true);}finally{window.CM_GROUND_HAS_CRATERS=false;}
  // traces de pas
  for(const p of PRINTS){const a=clamp(1-(t-p.t)/5,0,1);if(a<=0)continue;const q=iso(p.x,p.y),k=TW/60;const m=(Math.abs(p.side)*2.5+3)*k+2;if(!cmFxOnscreen(q,q,m))continue;cx.save();cx.globalAlpha=a*.4;cx.fillStyle='#3a1608';cx.translate(q[0]+p.side*2.5*k,q[1]);cx.beginPath();cx.ellipse(0,0,3*k,1.5*k,0,0,7);cx.fill();cx.restore();}
  while(PRINTS.length&&t-PRINTS[0].t>5)PRINTS.shift();
}

/* ---------- décor fondu dans le sol (pour ne pas le confondre avec les minerais) ---------- */
const DIMC=Object.create(null),cmDimRetry=new Map();let cmDerivedPlanet=-1;
// Lot103: a restored derived surface has lost its pixels even when its context is healthy.
// Weak keys and a shared listener do not retain retired canvases.
const cmDerivedInvalid103=new WeakSet();
function cmDerivedInvalidate103(e){cmDerivedInvalid103.add(e.currentTarget);}
function cmDerivedWatch103(c){c.addEventListener('contextlost',cmDerivedInvalidate103);c.addEventListener('contextrestored',cmDerivedInvalidate103);}
function cmDerivedReady103(c){return !cmDerivedInvalid103.has(c)&&cmSurfaceReady(c);}

function cmDerivedScope(pi){if(pi===cmDerivedPlanet)return;cmClearDerived(DIMC);cmClearDerived(BTC);cmDimRetry.clear();cmDerivedPlanet=pi;}
function dimImg(im,key){if(!im||!im.width)return im;const pi=pIdx();cmDerivedScope(pi);const K=key+'|'+pi;if(DIMC[K]){if(cmDerivedReady103(DIMC[K]))return DIMC[K];cmRetireSurface(DIMC[K]);delete DIMC[K];}
  if(performance.now()<(cmDimRetry.get(K)||0))return im;
  const pixels=im.width*im.height;let used=0;for(const k in DIMC)used+=DIMC[k].width*DIMC[k].height;
  if(!Number.isFinite(pixels)||pixels<=0||pixels+used>4*1048576)return im;
  let c=null;try{c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');if(!g||g.isContextLost?.())throw Error('decor context unavailable');
  try{g.filter='saturate(.5) brightness(.68) contrast(.85)';}catch(e){}g.drawImage(im,0,0);g.filter='none';
  try{const G=PL().ground;g.globalCompositeOperation='source-atop';g.fillStyle='rgba('+G[0]+','+G[1]+','+G[2]+',.28)';g.fillRect(0,0,c.width,c.height);
    const lg=g.createLinearGradient(0,c.height*.55,0,c.height);lg.addColorStop(0,'rgba('+G[0]+','+G[1]+','+G[2]+',0)');lg.addColorStop(1,'rgba('+(G[0]*.6|0)+','+(G[1]*.6|0)+','+(G[2]*.6|0)+',.55)');g.fillStyle=lg;g.fillRect(0,0,c.width,c.height);}catch(e){}
  cmDerivedWatch103(c);DIMC[K]=c;cmDimRetry.delete(K);return c;}catch(e){if(c)cmRetireSurface(c);if(cmDimRetry.size>=64)cmDimRetry.delete(cmDimRetry.keys().next().value);cmDimRetry.set(K,performance.now()+1000);return im;}}

/* ---------- rochers de décor réalistes des planètes 6 à 10 (planche C5) ---------- */
const RKI={};function rkImg(n){if(!RKI[n]){const i=new Image();i.decoding='async';i.src=BASE+n+'.webp';RKI[n]=i;}const i=RKI[n];return i.complete&&i.naturalWidth?i:null;}
function drawRockC5(o){const pi=pIdx();if(pi<5||pi>9)return false;const v=Math.floor(((o.x*7+o.y*13)*97)%6)|0,im=rkImg('rk'+pi+'_'+v);if(!CM_ENGINE.image(im))return false;
  const q=iso(o.x,o.y),r=TW*o.s*.5,w=r*2.5,h=w*im.height/im.width;
  cmShadow(q[0]+r*.2,q[1]+2,r*.1,r*1.3,r*.55,.4,true);
  cx.drawImage(dimImg(im,im.src),q[0]-w/2,q[1]+r*.3-h*.92,w,h*.92);return true;}
function drawRockR(o){const q=iso(o.x,o.y),r=TW*o.s*.5,f=FAM.roche,im=IM[f[Math.floor((o.x*7+o.y*13)*97)%f.length|0]||f[0]];if(!CM_ENGINE.image(im))return false;const w=r*2.3,h=w*im.height/im.width;
  cmShadow(q[0]+r*.2,q[1]+2,r*.1,r*1.3,r*.55,.4,true);
  cx.drawImage(dimImg(im,im.src),q[0]-w/2,q[1]+r*.25-h*.92,w,h*.92);return true;}
function drawCactusR(o,t){const im=IM.cactus;if(!CM_ENGINE.image(im))return false;const s=iso(o.x,o.y),h=TH*1.6*o.h*1.7,w=im.width*h/im.height,sw=Math.sin(t*1.5+o.seed*10)*.03;
  cmShadow(s[0]+w*.15,s[1],1,w*.5,w*.18,.35);
  cx.save();try{cx.translate(s[0],s[1]+h*.03);cx.rotate(sw);cx.drawImage(im,-w/2,-h,w,h);}finally{cx.restore();}}

/* ---------- 9. effets : éclats, fin de filon, flèche de retour ---------- */
const PRINTS=[],FX=[],cmChunkProjectionP2=[0,0];let cmChunkRun=null,cmChunkFloor=null;
window.cmReleaseOreFX=()=>{FX.length=0;PRINTS.length=0;cmChunkRun=null;cmChunkFloor=null;};
function cmChunkSync(){if(mode!=='run'||!run||run.done||!META.set.fx){window.cmReleaseOreFX();return false;}if(cmChunkRun!==run||cmChunkFloor!==run.ores){FX.length=0;PRINTS.length=0;cmChunkRun=run;cmChunkFloor=run.ores;}return true;}
function chunkBurst(o){if(!cmChunkSync()||run.paused)return;const im=oreSprite(o);if(!CM_ENGINE.image(im))return;const limit=GFX.q>1?160:60,n=GFX.q>1?10:5;if(FX.length+n>limit)FX.splice(0,FX.length+n-limit);for(let i=0;i<n;i++){const sw=im.width*(.18+Math.random()*.16),sh=im.height*(.18+Math.random()*.16);
  FX.push({x:o.x,y:o.y,z:TH*.5,vx:(Math.random()-.5)*3.4,vy:(Math.random()-.5)*3.4,vz:120+Math.random()*170,rot:Math.random()*6,vr:(Math.random()-.5)*14,life:1.1,im,sx:Math.random()*(im.width-sw),sy:Math.random()*(im.height-sh),sw,sh,diagP2:Math.hypot(sw,sh)});}}
function oreFX(o,crit,contact=o){if(!META.set.fx)return;const n=crit?10:5;
  for(let i=0;i<n;i++){if(o.type==='cuivre')cmPushPart({x:o.x,y:o.y,z:TH*.5,vx:rnd(-.8,.8),vy:rnd(-.8,.8),vz:rnd(10,30),life:.9,c:'rgba(70,210,180,.6)',r:rnd(3,5),smoke:1});
    else if(o.type==='rubis')cmPushPart({x:contact.x,y:contact.y,z:TH*.7,vx:rnd(-2.4,2.4),vy:rnd(-2.4,2.4),vz:rnd(80,200),life:rnd(.3,.6),c:'#ff5a78',r:1,spark:1});
    else if(o.type==='fer')cmPushPart({x:contact.x,y:contact.y,z:TH*.7,vx:rnd(-3.6,3.6),vy:rnd(-3.6,3.6),vz:rnd(100,260),life:rnd(.2,.4),c:'#ffe0a0',r:1,spark:1});
    else cmPushPart({x:o.x,y:o.y,z:TH*.4,vx:rnd(-.7,.7),vy:rnd(-.7,.7),vz:rnd(8,24),life:.8,c:'rgba(160,150,140,.5)',r:rnd(3,5),smoke:1});}}
function drawFX(dt){const k=TW/60;
  cmChunkSync();const limit=GFX.q>1?160:60;if(FX.length>limit)FX.splice(0,FX.length-limit);if(!Number.isFinite(dt)||dt<0)dt=0;
  for(const p of FX){p.life-=dt;if(p.life<=0||!CM_ENGINE.image(p.im)){p.life=0;continue;}p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vz-=520*dt;if(p.z<0){p.z=0;p.vz*=-.25;p.vx*=.5;p.vy*=.5;p.vr*=.4;}p.rot+=p.vr*dt;
    const q=cmIsoInto132(cmChunkProjectionP2,p.x,p.y,p.z),sc=TW*.5/p.im.width*1.6,margin=p.diagP2*sc*.5+2;if(q[0]+margin<0||q[0]-margin>W||q[1]+margin<0||q[1]-margin>H)continue;cx.save();try{cx.globalAlpha=clamp(p.life*2,0,1);cx.translate(q[0],q[1]);cx.rotate(p.rot);cx.drawImage(p.im,p.sx,p.sy,p.sw,p.sh,-p.sw*sc/2,-p.sh*sc/2,p.sw*sc,p.sh*sc);}finally{cx.restore();}}
  let live=0;for(let i=0;i<FX.length;i++)if(!(FX[i].life<=0))FX[live++]=FX[i];FX.length=live;
  // flèche vers l'ORION quand l'oxygène baisse
  try{if(mode==='run'&&run&&!run.done&&run.total&&run.t/run.total<.35){const a0=iso(player.x,player.y,TH*1.2),b0=iso(SHIP.x,SHIP.y),an=Math.atan2(b0[1]-a0[1],b0[0]-a0[0]),d=Math.hypot(b0[0]-a0[0],b0[1]-a0[1]);
    if(d>TW*2.2){const pu=.5+.5*Math.sin(T*6),rx=a0[0]+Math.cos(an)*TW*1.3,ry=a0[1]+Math.sin(an)*TW*1.3;cx.save();try{cx.translate(rx,ry);cx.rotate(an);cx.globalAlpha=.6+.4*pu;cx.fillStyle='#6ff';cx.shadowColor='#6ff';cx.shadowBlur=(typeof GFX!=='undefined'&&GFX.q>1)?12:0;cx.beginPath();cx.moveTo(14*k,0);cx.lineTo(-7*k,-8*k);cx.lineTo(-2*k,0);cx.lineTo(-7*k,8*k);cx.closePath();cx.fill();}finally{cx.restore();}
      cx.save();try{cx.font='800 '+Math.round(11*k)+'px system-ui';cx.textAlign='center';cx.fillStyle='rgba(120,255,255,'+(.6+.4*pu)+')';cx.fillText('ORION',rx,ry-12*k);}finally{cx.restore();}}}}catch(e){}
}

/* ---------- 10. branchement ---------- */

/* ---------- ORION réaliste en 4 états ---------- */
function shipState(){let rep=0,tot=1;try{rep=(S.parts||[]).length;tot=PL().parts.length;}catch(e){}const pr=rep/tot;return pr<=0?['ship_broken',null,0]:pr<.6?['ship_scaff',null,0]:pr<1?['ship_worn',null,0]:['ship_new',null,0];}
const SHIPFADE={cur:null,prev:null,t0:0};
function drawShipR(t){
  const s=iso(SHIP.x,SHIP.y),k=TW/60,st=shipState()[0];
  const im=IM[st];if(!CM_ENGINE.image(im))return false;
  if(SHIPFADE.cur!==st){SHIPFADE.prev=CM_ENGINE.image(IM[SHIPFADE.cur])?SHIPFADE.cur:null;SHIPFADE.cur=st;SHIPFADE.t0=t;}
  if(SHIPFADE.prev&&!CM_ENGINE.image(IM[SHIPFADE.prev]))SHIPFADE.prev=null;
  const w=235*k,h=w*im.height/im.width;
  cx.save();try{cx.translate(s[0],s[1]);
  cx.fillStyle='rgba(0,0,0,.38)';cx.beginPath();cx.ellipse(-6*k,10*k,100*k,30*k,-.42,0,7);cx.fill();
  const dx=-w*.5,dy=-h*.70;
  const fa=SHIPFADE.prev?clamp((t-SHIPFADE.t0)/1.2,0,1):1;
  if(fa<1&&IM[SHIPFADE.prev]){cx.globalAlpha=1-fa;cx.drawImage(IM[SHIPFADE.prev],dx,dy,w,h);}
  cx.globalAlpha=fa;cx.drawImage(im,dx,dy,w,h);cx.globalAlpha=1;
  if(st==='ship_new'||st==='ship_worn'){const g=cx.createRadialGradient(w*.36,-h*.47,1,w*.36,-h*.47,34*k);g.addColorStop(0,'rgba(120,230,255,'+(.35+.15*Math.sin(t*6))+')');g.addColorStop(1,'rgba(120,230,255,0)');cx.fillStyle=g;cx.beginPath();cx.arc(w*.36,-h*.47,34*k,0,7);cx.fill();}
  if(st==='ship_broken'||st==='ship_scaff'){for(let i=0;i<3;i++){const ph=(t*.35+i/3)%1,x=-w*.06+Math.sin(i*2.1)*8*k,y=-h*.48-ph*60*k;cx.fillStyle='rgba(60,60,64,'+(.35*(1-ph))+')';cx.beginPath();cx.arc(x+ph*14*k,y,(6+ph*16)*k,0,7);cx.fill();}}
  }finally{cx.restore();}return true;
}

/* ---------- décors de chaque planète (images du stagiaire) ---------- */
const DEC={0:[['cactus','a275_1','a275_3'],['a275_0','a275_2']],1:[['a275_4','a275_6','a275_7'],['a275_5']],2:[['b618_0','b618_1'],[]],3:[['b618_3'],['b618_2']],4:[['b618_4','b618_5'],[]],5:[['b618_7'],['b618_6']],6:[['55b0_0'],['55b0_1']],7:[['55b0_3'],['55b0_2']],8:[['55b0_4'],['55b0_5']],9:[['55b0_6'],['55b0_7']]};
const DI={};function decImg(n){if(n==='cactus')return IM.cactus;if(!DI[n]){const im=new Image();im.decoding='async';im.src=BASE+'d_'+n+'.webp';DI[n]=im;}return DI[n];}
// Lot149: one visual amplitude per rendered frame, never a reference to a run.
let cmDecorMotion149=0,cmDecorBudget150=0;
// Lot152: five normalized gradient profiles, a maximum of eight small ground halos per rendered frame.
const cmDecorGlow150={ctx:null,lava:null,crystal:null,storm:null,ice:null,gold:null};
// Lot152: select at most eight loaded common decorations before depth-ordered drawing.
// Fixed storage, cleared even on frame failure; no previous world retained.
const cmDecorSelected152=Array(8).fill(null),cmDecorScores152=new Float64Array(8),cmDecorProjection152=[0,0];
let cmDecorCount152=0,cmDecorSelecting152=false,cmDecorCut153=Infinity;
// Fade near the eighth/ninth rank boundary, without keeping any world objects between frames.
function cmDecorWeight153(o){if(!cmDecorSelecting152)return 1;const j=cmDecorSelected152.indexOf(o);if(j<0)return 0;const a=Math.max(0,Math.min(1,(cmDecorCut153-cmDecorScores152[j])/.012));return a*a*(3-2*a);}
const cmGlowPlanet152=pi=>pi===1||pi===3||pi===7||pi===8||pi===9;
function cmDecorFinish152(){cmDecorSelected152.fill(null);cmDecorCount152=0;cmDecorSelecting152=false;cmDecorCut153=Infinity;}
window.cmFinishDecorSelection152=cmDecorFinish152;
function cmDecorEarlier152(a,b){return a.x<b.x||(a.x===b.x&&(a.y<b.y||(a.y===b.y&&((a.seed||0)<(b.seed||0)||((a.seed||0)===(b.seed||0)&&(a.h||1)<(b.h||1))))));}
window.cmSelectDecor152=function(ordered){
  cmDecorFinish152();const pi=pIdx(),D=DEC[pi];
  if(!READY||!D||!cmGlowPlanet152(pi)||cmDecorBudget150<=0||cmDecorMotion149<=0||!(W>0&&H>0))return;
  cmDecorSelecting152=true;
  for(const entry of ordered){if(entry.kind!==1)continue;const o=entry.o;if(!o||!Number.isFinite(o.x)||!Number.isFinite(o.y))continue;
    const seed=o.seed||0,r=(seed*9301+49297)%1;if(D[1].length&&r<.14)continue;
    const n=D[0][Math.floor((seed*7.77%1)*D[0].length)%D[0].length],im=DI[n];
    if(!CM_ENGINE.image(im))continue;
    const h=34*(TW/60)*(.75+.5*(o.h||1)),w=h*im.width/im.height,rx=Math.min(w*.8,TW*.65),ry=Math.min(h*.25,TH*.45);
    cmIsoInto132(cmDecorProjection152,o.x,o.y,0);const x=cmDecorProjection152[0],y=cmDecorProjection152[1];
    if(!(Number.isFinite(x)&&Number.isFinite(y)&&rx>0&&ry>0&&x+rx>0&&x-rx<W&&y+ry>0&&y-ry<H))continue;
    const dx=(x-W/2)/W,dy=(y-H/2)/H,score=dx*dx+dy*dy;
    // Lot154: strictly worse candidates cannot enter the top eight; preserve the ninth score.
    if(cmDecorCount152===8&&score>cmDecorScores152[7]){cmDecorCut153=Math.min(cmDecorCut153,score);continue;}
    let j=0;while(j<cmDecorCount152&&(cmDecorScores152[j]<score||(cmDecorScores152[j]===score&&!cmDecorEarlier152(o,cmDecorSelected152[j]))))j++;
    if(j>=8){cmDecorCut153=Math.min(cmDecorCut153,score);continue;}
    if(cmDecorCount152<8)cmDecorCount152++;else cmDecorCut153=Math.min(cmDecorCut153,cmDecorScores152[7]);
    for(let k=cmDecorCount152-1;k>j;k--){cmDecorSelected152[k]=cmDecorSelected152[k-1];cmDecorScores152[k]=cmDecorScores152[k-1];}
    cmDecorSelected152[j]=o;cmDecorScores152[j]=score;
  }
};
function cmClearDecorGlow150(){cmDecorGlow150.ctx=null;cmDecorGlow150.lava=cmDecorGlow150.crystal=cmDecorGlow150.storm=cmDecorGlow150.ice=cmDecorGlow150.gold=null;}
function cmDrawDecorGlow150(pi,q,w,h,t,seed,weight=1){
  if(!(weight>0))return;
  if(cmDecorBudget150<=0||cmDecorMotion149<=0||!cmGlowPlanet152(pi)||!Number.isFinite(t)||!Number.isFinite(w)||w<=0||!Number.isFinite(h)||h<=0||!Number.isFinite(q[0])||!Number.isFinite(q[1]))return;
  const rx=Math.min(w*.8,TW*.65),ry=Math.min(h*.25,TH*.45);
  if(!(rx>0&&ry>0)||q[0]+rx<0||q[0]-rx>W||q[1]+ry<0||q[1]-ry>H)return;
  // Smooth attenuation at viewport edges; no global flash, no additional RNG.
  const e=Math.max(0,Math.min(1,(q[0]+rx)/(2*rx),(W-q[0]+rx)/(2*rx),(q[1]+ry)/(2*ry),(H-q[1]+ry)/(2*ry)));
  if(e<=0)return;
  const edge=e*e*(3-2*e);
  const pulse=.5+.5*Math.sin(t*(pi===3?1.4:pi===7?.9:pi===8?.65:pi===1?.55:.75)+(Number.isFinite(seed)?seed:0)*12);
  const key=pi===3?'lava':pi===7?'crystal':pi===8?'storm':pi===1?'ice':'gold';
  if(cmDecorGlow150.ctx!==cx){cmClearDecorGlow150();cmDecorGlow150.ctx=cx;}
  let g=cmDecorGlow150[key];
  if(!g){g=cx.createRadialGradient(0,0,0,0,0,1);const rgb=pi===3?'255,112,35':pi===7?'180,150,255':pi===8?'105,180,255':pi===1?'150,220,255':'255,210,100';g.addColorStop(0,'rgba('+rgb+',.24)');g.addColorStop(1,'rgba('+rgb+',0)');cmDecorGlow150[key]=g;}
  cmDecorBudget150--;
  cx.save();try{cx.translate(q[0],q[1]);cx.scale(rx,ry);cx.globalAlpha*=weight*cmDecorMotion149*edge*(pi===8?.42+.28*pulse:pi===1||pi===9?.35+.30*pulse:.35+.65*pulse);cx.fillStyle=g;cx.fillRect(-1,-1,2,2);}finally{cx.restore();}
}
window.cmResetDecorMotion149=function(){cmDecorFinish152();cmDecorMotion149=0;cmDecorBudget150=0;};
window.cmStepDecorMotion149=function(dt){
  cmDecorFinish152();const pi=pIdx(),fps=GFX.fpsA;cmDecorBudget150=0;
  if(mode!=='run'||!run||run.done||run.paused||document.hidden||META.set.fx===false||window.RMOT||GFX.q<=1||!Number.isFinite(fps)||fps<=38||(pi<1||pi>9)){cmDecorMotion149=0;return;}
  if(!Number.isFinite(dt)||dt<=0)return;
  const x=Math.max(0,Math.min(1,(fps-45)/7)),target=x*x*(3-2*x);
  const step=Math.min(dt,.05)*(target>cmDecorMotion149?3:5);
  cmDecorMotion149+=Math.max(-step,Math.min(step,target-cmDecorMotion149));
  if(cmGlowPlanet152(pi))cmDecorBudget150=8;
};
function drawDecorR(o,t){const pi=pIdx(),D=DEC[pi];if(!D)return false;
  const r=((o.seed||0)*9301+49297)%1,rare=D[1].length&&r<.14,list=rare?D[1]:D[0],n=list[Math.floor(((o.seed||0)*7.77%1)*list.length)%list.length];
  if(n==='cactus')return drawCactusR(o,t)!==false;
  const im=decImg(n);if(!CM_ENGINE.image(im))return false;
  const q=iso(o.x,o.y),k=TW/60,h=(rare?62:34)*k*(.75+.5*(o.h||1)),w=h*im.width/im.height;
  cmShadow(q[0],q[1],1,w*.5,w*.17,.42);
  if(!rare)cmDrawDecorGlow150(pi,q,w,h,t,o.seed,cmDecorWeight153(o));
  cx.save();try{if((o.seed||0)*13%1<.5){cx.translate(q[0],0);cx.scale(-1,1);cx.translate(-q[0],0);}
    // Lot148: subtle, ground-anchored sway on common organic scenery only.
    // No new textures, particles, timers, or simulation RNG calls.
    if(!rare&&cmDecorMotion149>0&&Number.isFinite(t)){
      const amp=pi===2?.025:pi===4?.035:pi===5?.018:pi===6?.045:0;
      if(amp){const anchor=q[1]+h*.06,sw=amp*cmDecorMotion149*Math.sin(t*1.5+(o.seed||0)*10);cx.translate(0,anchor);cx.transform(1,0,sw,1,0,0);cx.translate(0,-anchor);}
    }
    cx.drawImage(dimImg(im,n),q[0]-w/2,q[1]-h*.94,w,h);}finally{cx.restore();}return true;}

/* ---------- créatures réalistes (10 planètes) ---------- */
const MFY={m5_4:.86,m6_4:.9,m9_4:.78};
const MONF={0:[5,[1,0,2,0],4,34],1:[6,[1,0,2,0],4,42],2:[7,[1,0,2,0],4,40,1],3:[8,[1,0,2,0],4,36],4:[9,[1,0,2,0],4,40],5:[0,[0,1,2,3],4],6:[1,[0,1,2,3],4],7:[2,[1,3,2,3],4],8:[3,[1,2,3,2],4],9:[4,[0,1,2,3],4]};const MI={};
function monImg(r,c){const n='m'+r+'_'+c;if(!MI[n]){const i=new Image();i.decoding='async';i.src=BASE+n+'.webp';MI[n]=i;}const i=MI[n];return i.complete&&i.naturalWidth?i:null;}
// Monster frames are prewarmed by cmSceneImages for the active planet only.
function drawMonR(m,t){const pet=cmPetPlanet61(m.petPlanet),F=MONF[pet===null?pIdx():pet];if(!F)return false;
  const att=(m.lunge||0)>.15,c=att?F[2]:F[1][Math.floor(t*5+m.seed*7)%F[1].length],im=monImg(F[0],c);if(!CM_ENGINE.image(im))return false;
  const q=iso(m.x,m.y),k=TW/60*1.35*(.35+.65*m.sc),face=player.x-m.x-(player.y-m.y)>0?1:-1,NEW=F[0]>=5,r0=NEW?monImg(F[0],0):null,h=NEW?F[3]*k*(CM_ENGINE.image(r0)?im.height/r0.height:1):(F[0]===2?46:F[0]===3?38:30)*k,w=h*im.width/im.height,bob=Math.sin(t*6+m.seed*9)*1.2*k,fly=F[0]===3||F[4],fy=MFY['m'+F[0]+'_'+c]||.96;
  cx.save();try{cx.translate(q[0],q[1]);
  {cmShadow(0,0,1,w*.5,w*.18,.5);}
  if(F[0]===3||F[0]===7){const g=cmMonPulse68(F[0],w*.7,-h*.5,.25+.15*Math.sin(t*9));cx.fillStyle=g;cx.beginPath();cx.arc(0,-h*.5,w*.7,0,7);cx.fill();}
  cx.scale(-face,1);cx.translate((m.lunge||0)*8*k,fly?-6*k+bob:bob*.3);
  cx.drawImage(im,-w/2,-h*fy,w,h);
  if(m.hit>0){cx.globalAlpha=Math.min(1,m.hit*3)*.6;cx.globalCompositeOperation='lighter';cx.drawImage(im,-w/2,-h*fy,w,h);cx.globalCompositeOperation='source-over';cx.globalAlpha=1;}
  }finally{cx.restore();}
  if(pet!==null)return true;
  const bw=34*k;cx.fillStyle='rgba(0,0,0,.7)';cx.fillRect(q[0]-bw/2,q[1]-h-6*k,bw,5);cx.fillStyle='#ff5050';cx.fillRect(q[0]-bw/2,q[1]-h-6*k,bw*Math.max(0,m.hp/m.max),5);
  if(target===m){cx.strokeStyle='rgba(255,80,80,'+(.5+.4*Math.sin(t*8))+')';cx.lineWidth=2;cx.setLineDash([5,4]);cx.beginPath();cx.ellipse(q[0],q[1],Math.max(20*k,w*.45),9*k,0,0,7);cx.stroke();cx.setLineDash([]);}
  return true;}

function monTele(m,t){try{if(!m||m.dead||typeof player==='undefined')return;const clock=m.spit?m.sh:m.atk;if(!Number.isFinite(clock)||clock>.45)return;const dx=player.x-m.x,dy=player.y-m.y,lim=m.spit?7:.85;if(Math.abs(dx)>lim+.001||Math.abs(dy)>lim+.001)return;const d=Math.hypot(dx,dy);if(!Number.isFinite(d)||d>lim)return;
  const q=iso(m.x,m.y),k=TW/60,p=1-Math.max(0,clock)/.45;
  cx.save();try{cx.strokeStyle=m.spit?'rgba(210,115,255,'+(.35+.55*p)+')':'rgba(255,60,60,'+(.35+.55*p)+')';cx.lineWidth=2.5*k;cx.beginPath();cx.ellipse(q[0],q[1],(10+12*p)*k,(4.5+5*p)*k,0,0,7);cx.stroke();
  cx.font='900 '+(14*k)+'px system-ui';cx.textAlign='center';cx.fillStyle=m.spit?'rgba(225,160,255,'+(.5+.5*p)+')':'rgba(255,80,80,'+(.5+.5*p)+')';cx.strokeStyle='rgba(0,0,0,.7)';cx.lineWidth=3*k;const y=q[1]-46*k-6*p*k;cx.strokeText('!',q[0],y);cx.fillText('!',q[0],y);}finally{cx.restore();}}catch(e){}}

/* ---------- lieux d'exploration, Cœur de planète, capsule (planche B) ---------- */
const PIM={};function poiImg(n){if(!PIM[n]){const i=new Image();i.decoding='async';i.src=BASE+'poi_'+n+'.webp';PIM[n]=i;}const i=PIM[n];return i.complete&&i.naturalWidth?i:null;}
['batiment','grotte','cache','ruines','special','passage','coeur','capsule'].forEach(poiImg);
const POIW={batiment:[84,.93],grotte:[78,.9],cache:[54,.84],ruines:[86,.9],special:[48,.95],passage:[74,.9]};
function shadowE(X,Y,rx,ry,a){cmShadow(X,Y,1,rx,ry,a);}
// Lot65: translated local gradients, exact original capsule beacon; two slots only.
const cmPoiGlow65={ctx:null,ruin:null,wreck:null};
function cmPoiGlow(kind,x,y,k,r){
  if(cmPoiGlow65.ctx!==cx){cmPoiGlow65.ctx=cx;cmPoiGlow65.ruin=cmPoiGlow65.wreck=null;}
  let slot=cmPoiGlow65[kind];if(!slot||slot.r!==r){const g=cx.createRadialGradient(0,0,1,0,0,r);g.addColorStop(0,kind==='wreck'?'rgba(255,80,80,.5)':'rgba(140,240,255,.55)');g.addColorStop(1,kind==='wreck'?'rgba(255,80,80,0)':'rgba(140,240,255,0)');slot=cmPoiGlow65[kind]={r,g};}
  cx.save();try{cx.translate(x,y);cx.fillStyle=slot.g;cx.beginPath();cx.arc(0,0,r,0,7);cx.fill();}finally{cx.restore();}
}
function cmRuinPulse65(X,top,w,h,k,t){
  // Reprise du cristal flottant historique : animation visuelle uniquement.
  const y=top+h*.23+Math.sin(t*2)*3*k;
  cx.save();try{cmPoiGlow('ruin',X,y,k,12*k);cx.fillStyle='#e8fbff';cx.beginPath();cx.moveTo(X,y-4*k);cx.lineTo(X+3*k,y);cx.lineTo(X,y+4*k);cx.lineTo(X-3*k,y);cx.closePath();cx.fill();}finally{cx.restore();}
}
/* Rév.182 : « ? » lumineux des lieux non découverts. Avant : texte + flou d'ombre redessinés 4 fois par image (les deux
   opérations les plus chères du dessin 2D). Maintenant dessiné une fois dans une petite image à la finesse de l'écran, puis
   réutilisé ; le scintillement passe par l'opacité (le flou suit l'opacité du texte, comme avant). */
const QM182=new Map();
function cmQMark182(k){try{const sc=cx.getTransform().a;if(!(sc>0)||!(k>0))return null;const fs=Math.round(14*k),bl=8*k,key=fs+'|'+Math.round(bl*4)+'|'+Math.round(sc*64);
  const old=QM182.get(key);if(old){if(typeof cmStaticReady164!=='function'||(cmStaticReady164(old.c)&&cmStaticReady164(old.c2)))return old;QM182.delete(key);}
  if(QM182.size>=12){for(const v of QM182.values()){v.c.width=v.c.height=0;v.c2.width=v.c2.height=0;}QM182.clear();}
  const pad=Math.ceil(bl/sc*2.2+2),w=Math.ceil(fs*1.1)+2*pad,h=Math.ceil(fs*1.35)+2*pad,c=document.createElement('canvas');
  c.width=Math.max(1,Math.ceil(w*sc));c.height=Math.max(1,Math.ceil(h*sc));const g=c.getContext('2d');if(!g||g.isContextLost?.())return null;
  const sx=c.width/w,c2=document.createElement('canvas');c2.width=c.width;c2.height=c.height;const g2=c2.getContext('2d');if(!g2||g2.isContextLost?.())return null;
  /* halo seul : le texte est dessiné hors de l'image, seule son ombre y tombe (décalage en pixels de l'appareil) */
  g.setTransform(sx,0,0,c.height/h,0,0);g.font='900 '+fs+'px system-ui';g.textAlign='center';g.fillStyle='#fff';g.shadowColor='rgba(150,230,255,.9)';g.shadowBlur=bl;g.shadowOffsetX=10000*sx;g.fillText('?',w/2-10000,pad+fs);
  /* « ? » seul, sans halo */
  g2.setTransform(sx,0,0,c.height/h,0,0);g2.font=g.font;g2.textAlign='center';g2.fillStyle='#fff';g2.fillText('?',w/2,pad+fs);
  if(typeof cmStaticWatch164==='function'){cmStaticWatch164(c,g);cmStaticWatch164(c2,g2);}const m={c,c2,w,h,ox:w/2,oy:pad+fs};QM182.set(key,m);return m;}catch(e){return null;}}
function drawPOIR(p,t){if((p.t==='cache'||p.t==='passage')&&!poiVisible(p))return true;
  const W=POIW[p.t];if(!W)return false;const im=poiImg(p.t);if(!CM_ENGINE.image(im))return false;
  const q=iso(p.x,p.y),k=TW/60,X=q[0],Y=q[1],done=poiDone(p),w=W[0]*k,h=w*im.height/im.width,top=Y-h*W[1];
  shadowE(X,Y+2*k,w*.55,w*.22,.45);
  cx.save();try{if(done&&p.t!=='passage')cx.globalAlpha=.8;else if(p.t==='passage')cx.globalAlpha=.85+.15*Math.sin(t*3);
  cx.drawImage(im,X-w/2,top,w,h);}finally{cx.restore();}
  if(p.t==='ruines'&&!done)cmRuinPulse65(X,top,w,h,k,t);
  if(p.t==='cache'&&!done){const a=.5+.5*Math.sin(t*4);cx.strokeStyle='rgba(111,227,255,'+a+')';cx.lineWidth=2*k;cx.beginPath();cx.ellipse(X,Y,w*.52,w*.22,0,0,7);cx.stroke();}
  if(done&&p.t!=='passage'){cx.fillStyle='rgba(98,224,162,.95)';cx.font='900 '+Math.round(13*k)+'px system-ui';cx.textAlign='center';cx.fillText('✓',X+w*.42,top+14*k);}
  else if(!done&&poiVisible(p)&&p.t!=='passage'){cx.font='900 '+Math.round(14*k)+'px system-ui';cx.textAlign='center';cx.lineWidth=3.5*k;cx.strokeStyle='rgba(0,0,0,.75)';cx.strokeText('?',X,top-4*k);const qa=.7+.3*Math.sin(t*3),qm=(typeof GFX!=='undefined'&&GFX.q>1)?cmQMark182(k):null;if(qm){cx.save();try{cx.globalAlpha*=qa;cx.drawImage(qm.c,X-qm.ox,top-4*k-qm.oy,qm.w,qm.h);cx.drawImage(qm.c2,X-qm.ox,top-4*k-qm.oy,qm.w,qm.h);}finally{cx.restore();}}else{cx.fillStyle='rgba(255,255,255,'+qa+')';cx.shadowColor='rgba(150,230,255,.9)';cx.shadowBlur=(typeof GFX!=='undefined'&&GFX.q>1)?8*k:0;cx.fillText('?',X,top-4*k);cx.shadowBlur=0;}}
  return true;}
function drawWreckR(w,t){const im=poiImg('capsule');if(!CM_ENGINE.image(im))return false;
  const s=iso(w.x,w.y),k=TW/60,done=S.story.wrecks[S.planet],ww=64*k,h=ww*im.height/im.width,top=s[1]-h*.88;
  shadowE(s[0],s[1]+3*k,ww*.58,ww*.22,.45);cx.drawImage(im,s[0]-ww/2,top,ww,h);
  if(!done){const on=Math.sin(t*5)>0,bx=s[0]+ww*.1,by=top+h*.12;cx.fillStyle=on?'#ff4d4d':'#401010';cx.beginPath();cx.arc(bx,by,2.6*k,0,7);cx.fill();
    if(on)cmPoiGlow('wreck',bx,by,k,20*k);
    if(mode==='run'){const p=iso(w.x,w.y,TH*2.5);cx.font='800 13px system-ui';cx.textAlign='center';cx.lineWidth=3;cx.strokeStyle='rgba(0,0,0,.7)';cx.strokeText(_t('📓 Épave'),p[0],p[1]);cx.fillStyle='#ffe2a8';cx.fillText(_t('📓 Épave'),p[0],p[1]);}}
  return true;}
/* Cœur de planète : une seule image, teintée selon la planète (préparée une fois) */
const BHUE=[[-8,1.05],[175,.9],[245,1.1],[0,1.1],[255,.55],[150,1],[85,1],[190,1],[215,1],[25,1.15]],BTC=Object.create(null);
function bossImg(){const im=poiImg('coeur');if(!CM_ENGINE.image(im))return null;const p=pIdx(),key=p;cmDerivedScope(p);if(BTC[key]){if(cmDerivedReady103(BTC[key]))return BTC[key];cmRetireSurface(BTC[key]);delete BTC[key];}
  const pixels=im.width*im.height;if(!Number.isFinite(pixels)||pixels<=0||pixels>2*1048576||im.width>4096||im.height>4096)return im;
  let c=null;try{c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d'),H=BHUE[p]||[0,1];if(!g||g.isContextLost?.())throw Error('boss context unavailable');
  try{g.filter='hue-rotate('+H[0]+'deg) saturate('+H[1]+')';}catch(e){}g.drawImage(im,0,0);cmDerivedWatch103(c);BTC[key]=c;return c;}catch(e){cmRetireSurface(c);return im;}}
function drawBossR(o,t){const im=bossImg();if(!CM_ENGINE.image(im))return false;const T=ORES[o.type],s=iso(o.x,o.y),k=TW/60,sh=o.shake>0?Math.sin(t*80)*o.shake*5:0;
  const sc=(o.sc===undefined?1:o.sc)*T.sz*2.3,r=TW*.36*sc,w=r*2.5,h=w*im.height/im.width,X=s[0]+sh,Y=s[1],pul=.5+.5*Math.sin(t*3);
  {const gg=cx.createRadialGradient(X,Y-h*.45,2,X,Y-h*.45,r*2.2);gg.addColorStop(0,'rgba(255,60,60,'+(.22+.2*pul+(run&&run.tele?.25:0))+')');gg.addColorStop(1,'rgba(255,60,60,0)');cx.fillStyle=gg;cx.beginPath();cx.arc(X,Y-h*.45,r*2.2,0,7);cx.fill();}
  shadowE(X+r*.1,Y+3,r*1.4,r*.6,.5);
  const br=1+.03*Math.sin(t*2.2);cx.save();try{cx.translate(X,Y);cx.scale(br,br);cx.drawImage(im,-w/2,-h*.92,w,h);
  if(o.shake>.1||run&&run.bossHit>0){cx.globalAlpha=Math.min(.5,Math.max(o.shake-.1,(run.bossHit||0))*4);cx.globalCompositeOperation='lighter';cx.drawImage(im,-w/2,-h*.92,w,h);cx.globalCompositeOperation='source-over';cx.globalAlpha=1;}
  }finally{cx.restore();}
  const by=Y-h*.55,ey=r*.07*(run&&run.tele?1.7:1);cx.fillStyle='#ff3030';cx.shadowColor='#ff2020';cx.shadowBlur=(typeof GFX!=='undefined'&&GFX.q>1)?8*k:0;cx.beginPath();cx.ellipse(X-r*.22,by,r*.08,ey,0,0,7);cx.ellipse(X+r*.22,by,r*.08,ey,0,0,7);cx.fill();cx.shadowBlur=0;
  if(target&&target===o){cx.strokeStyle='rgba(255,255,255,'+(.5+.4*Math.sin(t*8))+')';cx.lineWidth=2;cx.setLineDash([5,4]);cx.beginPath();cx.ellipse(X,Y,r*1.25,r*.62,0,0,7);cx.stroke();cx.setLineDash([]);}
  return true;}

/* ---------- lac animé de Nyx Prime (planche DEV69, 8 images) ---------- */
const LACS={};
/* v70 : Cristallia, Tempestia et Kronos réutilisent une série existante, recolorée une seule fois au chargement (en attendant leurs propres images). */
const LAC_DERIVE70={7:[1,'hue-rotate(55deg) saturate(.75) brightness(1.12)'],8:[4,'hue-rotate(-62deg) saturate(.8) brightness(.98)'],9:[3,'hue-rotate(34deg) saturate(1.05) brightness(1.28)']};
// N163 laboratoire : une série possède huit emplacements et ses callbacks.
function lacDerive70(src,filter,arr,i){const out={complete:false,naturalWidth:0,width:0,height:0};arr[i]=out;
  const cancel=()=>{src.removeEventListener('load',done);src.removeEventListener('error',cancel);};out.cancel=cancel;
  const done=()=>{cancel();if(arr[i]!==out||!src.complete||!src.naturalWidth)return;let c;try{c=document.createElement('canvas');c.width=src.naturalWidth;c.height=src.naturalHeight;const g=c.getContext('2d');if(!g||g.isContextLost?.())throw Error('lake context unavailable');g.filter=filter;g.drawImage(src,0,0);
    c.complete=true;c.naturalWidth=c.width;c.naturalHeight=c.height;arr[i]=c;}catch(e){if(c)cmRetireSurface(c);}};
  if(src.complete&&src.naturalWidth)done();else{src.addEventListener('load',done,{once:true});src.addEventListener('error',cancel,{once:true});}}
function lacSet(p){const dv=LAC_DERIVE70[p];if(!dv&&(p<1||p>6))return null;if(!LACS[p]){LACS[p]=[];
  if(dv){const base=lacSet(dv[0]);for(let i=0;i<8;i++)lacDerive70(base[i],dv[1],LACS[p],i);}
  else for(let i=0;i<8;i++){const im=new Image();im.decoding='async';im.src=BASE+'lac'+p+'_'+i+'.webp';LACS[p].push(im);}}
  return LACS[p];}
function lacRelease70(p){const a=LACS[p];if(!a)return;delete LACS[p];for(let i=0;i<a.length;i++){const im=a[i];a[i]=null;if(!im)continue;if(im.cancel)im.cancel();else if(im instanceof HTMLCanvasElement)cmRetireSurface(im);else cmDropSceneImage(im);}a.length=0;}
function lacScope70(p){const source=LAC_DERIVE70[p]?.[0];const stale=n=>Number(n)!==p&&Number(n)!==source;
  // Invalidate derived callbacks before retiring source images.
  for(const n in LACS)if(LAC_DERIVE70[n]&&stale(n))lacRelease70(n);
  for(const n in LACS)if(stale(n))lacRelease70(n);}
// Lot48: optional single-page atlas for the eight lake animation frames.
// This owner never schedules a frame, changes animation time, or changes quality.
const CM_DECOR48=(()=>{
 const PAD=2, MAX_AXIS=2048, MAX_PIXELS=2*1048576;
 let enabled=false,page=null,blocked=false,next=0,stats={builds:0,copies:0,draws:0,fallbacks:0,failures:0,releases:0};
 function release(){if(page){CM_SPRITE50.release();try{cmRetireSurface(page.canvas);}catch(_){}page=null;stats.releases++;}next=0;}
 function configure(v){release();blocked=false;enabled=v===true;return enabled;}
 function layout(images){
  if(!images||images.length!==8)return null;
  for(let i=0;i<8;i++){if(!images[i])return null;}
  const w=images[0].naturalWidth,h=images[0].naturalHeight;
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<=0||h<=0||!images.every(i=>i.complete&&i.naturalWidth===w&&i.naturalHeight===h&&i.width===w&&i.height===h))return null;
  const cw=w+2*PAD,ch=h+2*PAD;let best=null;
  for(const cols of [1,2,4,8]){const width=cw*cols,height=ch*(8/cols);if(width>MAX_AXIS||height>MAX_AXIS||width*height>MAX_PIXELS)continue;
   if(!best||Math.max(width,height)<Math.max(best.width,best.height))best={width,height,cols,w,h,cw,ch};}
  if(!best)return null;
  best.rects=Array.from({length:8},(_,f)=>({x:(f%best.cols)*cw+PAD,y:Math.floor(f/best.cols)*ch+PAD,w,h}));return best;
 }
 function fail(){stats.failures++;release();blocked=true;}
 function warm(p,images,now,healthy){
  if(!enabled)return;
  if(page&&(page.planet!==p||page.images!==images)){release();blocked=false;}
  if(blocked||!healthy||!Number.isFinite(now)||!images)return;
  if(page&&page.g.isContextLost?.()){fail();return;}
  if((page&&page.count===8)||now<next||!cmOptionalRender76())return;
  if(!page){if(now<next)return;next=now+1000;const plan=layout(images);if(!plan)return;
   // Extra surface is charged to the existing global Canvas census, never a new quality owner.
   try{if(typeof cmCanvasBytes==='function'&&cmCanvasBytes().bytes+plan.width*plan.height*4>48*1048576)return;}catch(_){return;}
   let canvas;try{canvas=document.createElement('canvas');canvas.width=plan.width;canvas.height=plan.height;const g=canvas.getContext('2d');if(!g||g.isContextLost?.())throw Error('atlas context');g.imageSmoothingEnabled=false;
    page={planet:p,images,plan,canvas,g,count:0};stats.builds++;next=now+100;
   }catch(e){if(canvas)cmRetireSurface(canvas);fail();}return;}
  if(page.count===8||now<next)return;
  const {plan,g,count}=page,im=images[count],{x,y,w,h}=plan.rects[count];
  if(!im||!im.complete||im.naturalWidth!==w||im.naturalHeight!==h||im.width!==w||im.height!==h){fail();return;}
  try{g.drawImage(im,x,y); // exact-size copy; extend edges to avoid sampling adjacent frames
   g.drawImage(im,0,0,1,h,x-PAD,y,PAD,h);g.drawImage(im,w-1,0,1,h,x+w,y,PAD,h);
   g.drawImage(im,0,0,w,1,x,y-PAD,w,PAD);g.drawImage(im,0,h-1,w,1,x,y+h,w,PAD);
   g.drawImage(im,0,0,1,1,x-PAD,y-PAD,PAD,PAD);g.drawImage(im,w-1,0,1,1,x+w,y-PAD,PAD,PAD);
   g.drawImage(im,0,h-1,1,1,x-PAD,y+h,PAD,PAD);g.drawImage(im,w-1,h-1,1,1,x+w,y+h,PAD,PAD);
   page.count++;stats.copies++;next=now+100;
  }catch(e){fail();}
 }
 function draw(g,p,images,f,x,y,w,h){
  if(!enabled)return false;
  const a=page;
  if(!a||a.planet!==p||a.images!==images||a.count!==8){stats.fallbacks++;return false;}
  if(a.g.isContextLost?.()){fail();stats.fallbacks++;return false;}
  const r=a.plan.rects[f];if(!r){stats.fallbacks++;return false;}
  try{g.drawImage(a.canvas,r.x,r.y,r.w,r.h,x,y,w,h);stats.draws++;return true;}catch(e){fail();stats.fallbacks++;return false;}
 }
 function info(){return {enabled,blocked,planet:page?.planet??null,ready:page?.count===8,copied:page?.count??0,bytes:page?page.plan.width*page.plan.height*4:0,size:page?[page.plan.width,page.plan.height]:null,...stats};}
 function textureKey(p,images,im){return enabled&&page&&page.planet===p&&page.images===images&&page.count===8&&!page.g.isContextLost?.()?page.canvas:im;}
 function gpuPage(p,images){return enabled&&page&&page.planet===p&&page.images===images&&page.count===8&&!page.g.isContextLost?.()?page:null;}
 return {configure,release,warm,draw,info,layout,textureKey,gpuPage};
})();
window.CM_DECOR48=Object.freeze({configure:CM_DECOR48.configure,info:CM_DECOR48.info});
window.cmReleaseDecor48=CM_DECOR48.release;
window.addEventListener('pagehide',CM_DECOR48.release);
document.addEventListener('visibilitychange',()=>{if(document.hidden)CM_DECOR48.release();});

// Experimental single-atlas sprite backend. OFF; no new RAF, no gameplay ownership.
const CM_SPRITE50=(()=>{
 const CAP=128,STRIDE=8,MAX_PIXELS=2097152,MAX_BYTES=24*1048576;
 const VS=`attribute vec2 a_quad; attribute vec4 a_rect; attribute vec4 a_uv; uniform vec2 u_size; varying highp vec2 v_uv; void main(){vec2 p=a_rect.xy+a_quad*a_rect.zw;gl_Position=vec4(p.x/u_size.x*2.0-1.0,1.0-p.y/u_size.y*2.0,0.0,1.0);v_uv=mix(a_uv.xy,a_uv.zw,a_quad);}`;
 const FS=`precision highp float; uniform sampler2D u_tex; varying highp vec2 v_uv; void main(){gl_FragColor=texture2D(u_tex,v_uv);}`;
 let enabled=false,blocked=false,s=null;const stats={attempts:0,commits:0,sprites:0,drawCalls:0,uploads:0,fallbacks:0,failures:0,releases:0};
 function release(){if(!s)return;const a=s;s=null;a.canvas.removeEventListener('webglcontextlost',a.lost);try{const g=a.g;if(g){for(const x of a.buffers)g.deleteBuffer(x);if(a.tex)g.deleteTexture(a.tex);if(a.program)g.deleteProgram(a.program);if(!a.shared)g.getExtension('WEBGL_lose_context')?.loseContext();}}catch(_){}try{if(a.shared)CM_GPU56.release('sprites');else cmRetireSurface(a.canvas);}catch(_){}stats.releases++;}
 function configure(v){release();blocked=false;enabled=v===true&&(CM_GPU56.active()||!window.CM_LIGHT46?.info()?.enabled);return enabled;}
 function fail(){stats.failures++;blocked=true;if(CM_GPU56.active())CM_GPU56.invalidate('sprite failure');release();return false;}
 function init(w,h,page){const shared=CM_GPU56.active(),lease=shared?CM_GPU56.acquire('sprites',w,h):null,canvas=lease?lease.canvas:document.createElement('canvas');if(!shared){canvas.width=w;canvas.height=h;}s={canvas,g:null,buffers:[],tex:null,program:null,page:null,bytes:0,shared};
  const a=s,g=lease?lease.gl:canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:true});if(!g)throw Error('WebGL unavailable');a.g=g;
  a.lost=()=>{if(s===a){blocked=true;release();}};canvas.addEventListener('webglcontextlost',a.lost,{once:true});const ext=g.getExtension('ANGLE_instanced_arrays');if(!ext)throw Error('instancing unavailable');a.ext=ext;
  if(Math.max(w,h,page.canvas.width,page.canvas.height)>g.getParameter(g.MAX_TEXTURE_SIZE))throw Error('texture size');
  const p=g.createProgram();if(!p)throw Error('program');a.program=p;
  for(const [type,src] of [[g.VERTEX_SHADER,VS],[g.FRAGMENT_SHADER,FS]]){const sh=g.createShader(type);if(!sh)throw Error('shader');try{g.shaderSource(sh,src);g.compileShader(sh);if(!g.getShaderParameter(sh,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(sh));g.attachShader(p,sh);}finally{g.deleteShader(sh);}}
  g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));g.useProgram(p);
  a.q=g.getAttribLocation(p,'a_quad');a.r=g.getAttribLocation(p,'a_rect');a.u=g.getAttribLocation(p,'a_uv');a.size=g.getUniformLocation(p,'u_size');const sampler=g.getUniformLocation(p,'u_tex');if(Math.min(a.q,a.r,a.u)<0||a.size===null||sampler===null)throw Error('locations');g.uniform1i(sampler,0);
  for(let i=0;i<2;i++){const b=g.createBuffer();if(!b)throw Error('buffer');a.buffers.push(b);}g.bindBuffer(g.ARRAY_BUFFER,a.buffers[0]);g.bufferData(g.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,0,1,1,0,1,1]),g.STATIC_DRAW);
  a.data=new Float32Array(CAP*STRIDE);g.bindBuffer(g.ARRAY_BUFFER,a.buffers[1]);g.bufferData(g.ARRAY_BUFFER,a.data.byteLength,g.DYNAMIC_DRAW);
  a.tex=g.createTexture();if(!a.tex)throw Error('texture');g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,a.tex);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,page.canvas);a.page=page;a.bytes=4*(w*h+page.canvas.width*page.canvas.height)+a.data.byteLength+48;stats.uploads++;
  g.disable(g.DEPTH_TEST);g.disable(g.CULL_FACE);g.disable(g.SCISSOR_TEST);g.disable(g.DITHER);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);g.clearColor(0,0,0,0);if(g.getError()!==g.NO_ERROR||g.isContextLost())throw Error('initialization');return a;
 }
 function attempt(ctx,refs,values,count){if(!enabled||blocked||count<2||document.hidden)return false;stats.attempts++;
  // Experimental backend is exclusive with the separate light prototype to limit context pressure.
  const page=CM_DECOR48.gpuPage(refs[0].p,refs[0].images);if(!CM_GPU56.active()&&window.CM_LIGHT46?.info()?.enabled){release();stats.fallbacks++;return false;}if(!page||count>CAP){stats.fallbacks++;return false;}
  for(let i=0;i<count;i++){const r=refs[i];if(CM_DECOR48.gpuPage(r.p,r.images)!==page||!page.plan.rects[r.f]){stats.fallbacks++;return false;}}
  const w=ctx.canvas.width,h=ctx.canvas.height,m=ctx.getTransform(),bytes=4*(w*h+page.canvas.width*page.canvas.height)+CAP*STRIDE*4+48;
  if(ctx.globalCompositeOperation!=='source-over'||ctx.globalAlpha!==1||ctx.shadowBlur||ctx.shadowOffsetX||ctx.shadowOffsetY||ctx.filter!=='none'||m.b!==0||m.c!==0||m.a<=0||m.d<=0||![m.a,m.d,m.e,m.f].every(Number.isFinite)||ctx.imageSmoothingQuality==='high'||w<=0||h<=0||w*h>MAX_PIXELS||bytes>MAX_BYTES){stats.fallbacks++;return false;}
  // Existing context has no custom clip in lake pass. Never use this API for another pass without review.
  try{if(s&&((!s.shared&&(s.canvas.width!==w||s.canvas.height!==h))||s.page!==page))release();if(!s){if(typeof cmCanvasBytes==='function'&&cmCanvasBytes().bytes+bytes>48*1048576){stats.fallbacks++;return false;}init(w,h,page);}const a=s,g=a.g;if(a.shared)CM_GPU56.acquire('sprites',w,h);if(g.isContextLost())return fail();
   for(let i=0;i<count;i++){const k=i*5,d=i*STRIDE,r=page.plan.rects[refs[i].f],flip=values[k+4]===1;
    a.data[d]=(values[k]-values[k+2]/2)*m.a+m.e;a.data[d+1]=values[k+1]*m.d+m.f;a.data[d+2]=values[k+2]*m.a;a.data[d+3]=values[k+3]*m.d;
    a.data[d+4]=(r.x+(flip?r.w:0))/page.canvas.width;a.data[d+5]=r.y/page.canvas.height;a.data[d+6]=(r.x+(flip?0:r.w))/page.canvas.width;a.data[d+7]=(r.y+r.h)/page.canvas.height;
   }
   g.viewport(0,0,w,h);g.disable(g.SCISSOR_TEST);g.disable(g.DEPTH_TEST);g.disable(g.CULL_FACE);g.disable(g.DITHER);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);g.useProgram(a.program);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,a.tex);g.uniform2f(a.size,w,h);g.bindBuffer(g.ARRAY_BUFFER,a.buffers[0]);g.enableVertexAttribArray(a.q);g.vertexAttribPointer(a.q,2,g.FLOAT,false,0,0);a.ext.vertexAttribDivisorANGLE(a.q,0);const filter=ctx.imageSmoothingEnabled?g.LINEAR:g.NEAREST;g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,filter);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,filter);g.bindBuffer(g.ARRAY_BUFFER,a.buffers[1]);g.bufferSubData(g.ARRAY_BUFFER,0,a.data.subarray(0,count*STRIDE));for(const [loc,offset] of [[a.r,0],[a.u,16]]){g.enableVertexAttribArray(loc);g.vertexAttribPointer(loc,4,g.FLOAT,false,32,offset);a.ext.vertexAttribDivisorANGLE(loc,1);}try{a.ext.drawArraysInstancedANGLE(g.TRIANGLES,0,6,count);stats.drawCalls++;}finally{for(const loc of [a.q,a.r,a.u]){a.ext.vertexAttribDivisorANGLE(loc,0);g.disableVertexAttribArray(loc);}}
   // Experimental validation: synchronous getError may cost performance; never claim speed from call count.
   if(g.getError()!==g.NO_ERROR||g.isContextLost())return fail();
  }catch(_){return fail();}
  // Commit outside fallback catch: never replay over a possibly partially committed destination.
  ctx.save();try{ctx.setTransform(1,0,0,1,0,0);if(s.shared)ctx.drawImage(s.canvas,0,s.canvas.height-h,w,h,0,0,w,h);else ctx.drawImage(s.canvas,0,0);}finally{ctx.restore();}stats.commits++;stats.sprites+=count;return true;
 }
 function info(){return {enabled,blocked,bytes:s?.bytes||0,capacity:CAP,...stats};}
 return {configure,release,attempt,info};
})();
window.CM_SPRITE50=Object.freeze({configure:CM_SPRITE50.configure,info:CM_SPRITE50.info});
window.addEventListener('pagehide',CM_SPRITE50.release);document.addEventListener('visibilitychange',()=>{if(document.hidden)CM_SPRITE50.release();});

// Ordered lake sprite command buffer. No timers, sorting or new simulation owner.
const CM_COMMAND49=(()=>{
 const CAP=128,STRIDE=5;let enabled=false,active=false,count=0,ctx=null,values=null,refs=null;
 const stats={passes:0,submitted:0,replayed:0,flushes:0,groups:0,overflows:0,aborted:0,peak:0};
 function clear(){if(refs)for(let i=0;i<count;i++){refs[i].p=null;refs[i].images=null;refs[i].im=null;}count=0;}
 function abort(){if(active){stats.aborted++;clear();active=false;ctx=null;}}
 function configure(v){abort();enabled=v===true;if(!enabled)CM_SPRITE50.release();if(enabled){values=new Float64Array(CAP*STRIDE);refs=Array.from({length:CAP},()=>({p:null,images:null,f:0,im:null}));}else{values=null;refs=null;}return enabled;}
 function begin(g){if(!enabled||active||!g)return false;ctx=g;active=true;stats.passes++;return true;}
 function flush(){if(!active||!count)return;stats.flushes++;
  try{if(CM_SPRITE50.attempt(ctx,refs,values,count)){stats.replayed+=count;stats.groups++;return;}for(let i=0;i<count;){const key=CM_DECOR48.textureKey(refs[i].p,refs[i].images,refs[i].im);let end=i+1;while(end<count&&CM_DECOR48.textureKey(refs[end].p,refs[end].images,refs[end].im)===key)end++;stats.groups++;
   // Backend boundary: contiguous texture runs only; never reorder translucent sprites.
   for(;i<end;i++){const r=refs[i],k=i*STRIDE;cmLakePaint49(ctx,r.p,r.images,r.f,r.im,values[k],values[k+1],values[k+2],values[k+3],values[k+4]===1);stats.replayed++;}}}
  finally{clear();}
 }
 function submit(g,p,images,f,im,x,y,w,h,flip){if(!active||g!==ctx)return false;
  if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0){flush();return false;}
  if(count===CAP){stats.overflows++;flush();}
  const k=count*STRIDE;values[k]=x;values[k+1]=y;values[k+2]=w;values[k+3]=h;values[k+4]=flip?1:0;
  const slot=refs[count++];slot.p=p;slot.images=images;slot.f=f;slot.im=im;stats.submitted++;stats.peak=Math.max(stats.peak,count);return true;
 }
 function end(){if(!active)return;try{flush();}finally{active=false;ctx=null;clear();}}
 function info(){return {enabled,active,count,capacity:CAP,numericBytes:values?.byteLength||0,retainedRefs:refs?refs.filter(r=>r.im!==null).length:0,...stats};}
 return {configure,begin,submit,flush,end,abort,info};
})();
window.CM_COMMAND49=Object.freeze({configure:CM_COMMAND49.configure,info:CM_COMMAND49.info});
window.cmLakeBegin49=CM_COMMAND49.begin;window.cmLakeFlush49=CM_COMMAND49.flush;window.cmLakeEnd49=CM_COMMAND49.end;window.cmLakeAbort49=CM_COMMAND49.abort;
window.addEventListener('pagehide',CM_COMMAND49.abort);
document.addEventListener('visibilitychange',()=>{if(document.hidden)CM_COMMAND49.abort();});
function cmLakePaint49(g,p,L,f,im,centerX,y,w,h,flip){g.save();try{if(flip){g.translate(centerX,0);g.scale(-1,1);g.translate(-centerX,0);}if(!CM_DECOR48.draw(g,p,L,f,centerX-w/2,y,w,h))g.drawImage(im,centerX-w/2,y,w,h);}finally{g.restore();}}

function drawLakeR(pl,q,rx,ry,t){const p=pIdx(),L=lacSet(p);if(!L)return false;const f=Math.floor(t*4+(pl.seed||0)*8)%8,im=L[f];if(!im.complete||!im.naturalWidth)return false;
  const w=rx*2.55,h=w*im.height/im.width,flip=!!(((pl.x*3+pl.y*7)|0)%2),y=q[1]-h*.5;
  /* Rév.193 : lac entièrement hors de la toile → rien à dessiner (compté comme fait, l'appelant ne repasse pas au dessin procédural) */
  const C193=window.CM_CULL193;if(C193){if(!C193.hit(C193.view(null),q[0],q[1],w*.5,h*.5)){C193.n.lakeSkip++;return true;}C193.n.lake++;}
  if(!CM_COMMAND49.submit(cx,p,L,f,im,q[0],y,w,h,flip))cmLakePaint49(cx,p,L,f,im,q[0],y,w,h,flip);return true;}
window.drawLakeR=drawLakeR;
// Existing caches remain the owners. Retire only images exclusive to a previous world.
let cmImagePlanet=-1,cmImagePet=null,cmSceneWarmQueue=[],cmSceneWarmAt=0;
// Lot35: background prewarm only. Visible assets still use their original immediate demand path.
// Share the hero loader's admission pressure; never queue or delay a required draw.
// N76: optional prewarming shares AGM admission; demand rendering is unchanged.
function cmOptionalRender76(){try{return !CM_COORD||typeof CM_COORD.canOptional!=='function'||CM_COORD.canOptional('A');}catch(_){return false;}}
function cmSceneWarm(now){
  if(!cmSceneWarmQueue.length||!Number.isFinite(now)||document.hidden||mode==='cine'||mode==='tx'||(mode==='run'&&(!run||run.paused||run.done)))return;
  if(now<cmSceneWarmAt||GFX.fpsA<45||!cmOptionalRender76())return;
  let busy=cmHeroInflight;
  for(const cache of [QI,MI])for(const k in cache){if(!cache[k].complete)busy++;}
  if(busy>=6)return;
  cmSceneWarmAt=now+120;
  let admitted=0;
  while(cmSceneWarmQueue.length&&admitted<Math.min(2,6-busy)){
    const item=cmSceneWarmQueue.shift();
    if(item[0]===0){if(QI[item[1]])continue;qImg(item[1]);}
    else{if(MI['m'+item[1]+'_'+item[2]])continue;monImg(item[1],item[2]);}
    admitted++;
  }
}
/* v53.1 (Claude) : depuis Chromium 148 (ImageSrcsetReselection), une <img> SANS source reste inscrite comme écouteur de fenêtre du document, même détachée, et n'est jamais ramassée ; retirer src clouait chaque image abandonnée (≈ 257 nœuds par changement de planète). On lui donne une source vide d'1 pixel : l'image décodée est libérée et l'écouteur désinscrit. */
function cmSceneImages(p){
  if(!Number.isInteger(p)||p<0||p>=10)return;
  const pet=cmPetPlanet61(typeof S!=='undefined'&&S?S.pet:null),changed=cmImagePlanet!==p;
  if(!changed&&cmImagePet===pet)return;
  cmImagePet=pet;if(changed){CM_DECOR48.release();cmImagePlanet=p;cmDerivedScope(p);cmClearCrackPaths();cmClearShadows();}
  const oreNames=new Set();for(const k of PLANETS[p]?.ores||[]){const q=QFAM[QMAP[k]];if(q){for(const n of q.n)oreNames.add(n);oreNames.add(q.x);oreNames.add(q.g);}}
  for(const n in QI)if(!oreNames.has(n)){const im=QI[n];delete QI[n];cmDropSceneImage(im);}
  cmFallbackRelease55(p);
  for(const n in GRI)if(Number(n)!==p){const im=GRI[n];delete GRI[n];cmDropSceneImage(im);}
  cmSceneWarmQueue=Array.from(oreNames,n=>[0,n]);cmSceneWarmAt=0;
  const d=DEC[p],f=MONF[p],pf=pet===null?null:MONF[pet],decor=d?d.flat():[],monster=f?'m'+f[0]+'_':'',companion=pf?'m'+pf[0]+'_':'';
  for(const n in DI)if(!decor.includes(n)){const im=DI[n];delete DI[n];cmDropSceneImage(im);}
  for(const n in RKI)if(!n.startsWith('rk'+p+'_')){const im=RKI[n];delete RKI[n];cmDropSceneImage(im);}
  for(const n in MI)if(!(monster&&n.startsWith(monster))&&!(companion&&n.startsWith(companion))){const im=MI[n];delete MI[n];cmDropSceneImage(im);}
  lacScope70(p);
  for(const family of [f,pf]){if(!family)continue;const frames=new Set([...family[1],...(family===f?[family[2]]:[]),...(family[0]>=5?[0]:[])]);for(const c of frames)cmSceneWarmQueue.push([1,family[0],c]);if(pf===f)break;}
}
window.cmSceneImages=cmSceneImages;
cmSceneImages(pIdx());
const ORIG={};
function hook(){
  if(typeof drawAstro!=='function'||typeof drawOre!=='function'){setTimeout(hook,200);return;}
  for(const n of ['drawAstro','drawOre','drawGround','drawRock','drawPlant','drawLumiS','hitOre','breakOre','drawLights','drawShip','drawMon','drawPOI','drawWreck'])ORIG[n]=window[n];
  window.drawMon=function(m,t){let r;if(READY){try{if(drawMonR(m,t)){monTele(m,t);return;}}catch(e){console.error(e);}}r=ORIG.drawMon.apply(this,arguments);monTele(m,t);return r;};
  window.drawPOI=function(p,t){if(READY){try{if(drawPOIR(p,t))return;}catch(e){console.error(e);}}return ORIG.drawPOI.apply(this,arguments);};
  window.drawWreck=function(w,t){if(READY){try{if(drawWreckR(w,t))return;}catch(e){console.error(e);}}return ORIG.drawWreck.apply(this,arguments);};
  window.drawShip=function(t){if(READY&&!(META.set&&META.set.real===false)){try{if(drawShipR(t)!==false)return;}catch(e){console.error(e);}}return ORIG.drawShip.apply(this,arguments);};
  window.drawAstro=function(a,t,skinId,scale){if(!READY||(typeof META!=='undefined'&&META.set&&META.set.real===false))return ORIG.drawAstro.apply(this,arguments);try{if(!(typeof FEM==='function'&&FEM())&&!(META.set&&META.set.fbf===false)&&cmHeroFramesReady(a)){const ok=drawHeroF(a,t,skinId,scale);if(ok!==false){if(typeof player!=='undefined'&&a===player)window.CM_HPATH='images';return;}}if(typeof player!=='undefined'&&a===player)window.CM_HPATH='articulé';return drawHeroR(a,t,skinId,scale);}catch(e){console.error(e);return ORIG.drawAstro.apply(this,arguments);}};
  window.drawOre=function(o,t){if(!CM_ENGINE.geometry(o,o&&ORES[o.type],t,TW,TH))return;if(READY&&o.boss){try{if(drawBossR(o,t))return;}catch(e){console.error(e);}}if(READY&&!o.boss){const im=oreSprite(o);if(im&&CM_ENGINE.image(im)){try{return drawOreR(o,t,im);}catch(e){console.error(e);}}}return ORIG.drawOre.apply(this,arguments);};
  window.drawGround=function(t){if(READY&&pIdx()<10){try{return drawGroundR(t);}catch(e){console.error(e);}}return ORIG.drawGround.apply(this,arguments);};
  window.drawRock=function(o){if(READY){try{if(kepra()){if(drawRockR(o))return;}else if(drawRockC5(o))return;}catch(e){}}return ORIG.drawRock.apply(this,arguments);};
  window.drawPlant=function(o,t){if(READY){try{if(drawDecorR(o,t))return;}catch(e){console.error(e);}}return ORIG.drawPlant.apply(this,arguments);};
  window.drawLumiS=function(x,y,k,t){if(READY){try{return drawLumiR(x,y,k,t);}catch(e){console.error(e);}}return ORIG.drawLumiS.apply(this,arguments);};
  window.hitOre=function(o,dmg,src,contactAim=null){const alive=o&&!o.dead,fl=floats.length;const r=ORIG.hitOre.apply(this,arguments);if(r===false)return r;
    if(alive&&READY)try{const crit=floats.slice(fl).some(f=>f.crit||f.txt==='CRITIQUE !');if(FAM[o.type])oreFX(o,crit,cmOreContact144(o,src,contactAim));if(crit){shake=Math.max(shake,5);if(typeof vib==='function')vib(18);}else if(typeof vib==='function'&&src==='pioche')vib(6);}catch(e){}
    return r;};
  window.breakOre=function(o,src){const was=o&&!o.dead;const r=ORIG.breakOre.apply(this,arguments);
    if(was&&o.dead&&READY&&FAM[o.type]&&META.set.fx)try{chunkBurst(o);shake=Math.max(shake,3);if(typeof vib==='function')vib(14);}catch(e){}return r;};
  if(typeof gemHTML==='function'){ORIG.gemHTML=gemHTML;const st=document.createElement('style');st.textContent='.gemi{display:inline-block;width:1.35em;height:1.35em;object-fit:contain;vertical-align:-.32em;margin:0 .18em 0 0;filter:drop-shadow(0 1px 2px rgba(0,0,0,.6))}';document.head.appendChild(st);
    window.gemHTML=function(r){if(READY&&FAM[r]&&!(META.set&&META.set.cb))return '<img class="gemi" alt="" src="'+BASE+FAM[r][0]+'.webp">';return ORIG.gemHTML.apply(this,arguments);};}
  /* v68 : adresse de l'image réaliste d'un minerai (celle de la sortie), pour la soute. null si aucune ou si le mode daltonisme est actif. */
  window.cmOreImg68=function(r){try{if(!READY||(typeof META!=='undefined'&&META.set&&META.set.cb))return null;const f=FAM[r];if(f)return BASE+f[0]+'.webp';const q=QFAM[QMAP[r]];return q&&q.n&&q.n[0]?BASE+q.n[0]+'.webp':null;}catch(e){return null;}};
  window.drawLights=function(pl,t,dt=0){try{if(READY)drawFX(Number.isFinite(dt)&&dt>=0?Math.min(.05,dt):0);}catch(e){}return ORIG.drawLights.apply(this,arguments);};
}
hook();

/* ---------- carte galactique : cubes réalistes des planètes ---------- */
for(let i=0;i<10;i++){const im=new Image();im.src=BASE+'pc_'+i+'.webp';}
function hookSphere(){if(typeof sphere!=='function'){setTimeout(hookSphere,200);return;}const o=sphere;window.sphere=function(P,unk){try{const i=PLANETS.indexOf(P);if(!unk&&i>=0&&i<10)return 'background:url('+BASE+'pg_'+i+'.webp) center/cover no-repeat;box-shadow:0 0 14px rgba(120,180,255,.35);border-radius:50%;border:0';}catch(e){}return o.apply(this,arguments);};}
hookSphere();
})();

/* ---------- v48 : effets d'impact / fracture / poussière (planches ChatGPT CM_V7 + fumée CM_V6), superposés ---------- */
(function(){try{const mq=matchMedia('(prefers-reduced-motion: reduce)');window.RMOT=mq.matches;mq.addEventListener&&mq.addEventListener('change',e=>{window.RMOT=e.matches;});}catch(e){window.RMOT=false;}
  // One wall-clock cadence producer (cmCadence); never infer load from hitstop-adjusted simulation dt.
  const low=()=>!!window.RMOT||GFX.q===1||GFX.fpsA<40;window.FX_LOW=low;
  const PN=['kepra','vortha','nyx','solara','abyssia','aquaris','sylvane','cristallia','tempestia','kronos'],FXI={},FXL=[],FB=(()=>{try{const sc=[...document.scripts].find(x=>/realiste\.js/.test(x.src));return sc?sc.src.replace(/[^\/?#]+([?#].*)?$/,''):'real/';}catch(e){return 'real/';}})();
  function fimg(n){if(!FXI[n]){const i=new Image();i.decoding='async';i.src=FB+'fxp_'+n+'.webp';FXI[n]=i;}const i=FXI[n];return i.complete&&i.naturalWidth?i:null;}
  function pn(){let k=0;try{k=S.planet||0;}catch(e){}return PN[Math.max(0,Math.min(PN.length-1,k))];}
  // Same owner as V50; retire old scene effects before any new draw or spawn.
  let cmFxRun=null,cmFxPlanet=null,cmFxFloor=null;
  // Lot32: no independent interval producers. Service optional sprite assets and ambient effects on the existing frame.
  let cmFxServiceLast=null,cmFxWarmAt=0,cmFxAmbAt=0,cmFxWarmIdx=0,cmFxWarmNames=[];
  function cmFxServiceReset(){cmFxServiceLast=null;cmFxWarmAt=0;cmFxAmbAt=0;cmFxWarmIdx=0;cmFxWarmNames.length=0;}
  function cmFxService(now){
    if(!Number.isFinite(now)||document.hidden||run.paused){cmFxServiceLast=null;return;}
    if(cmFxServiceLast===null||now<cmFxServiceLast||now-cmFxServiceLast>2000){cmFxServiceLast=now;cmFxWarmAt=now+500;cmFxAmbAt=now+2600;return;}
    cmFxServiceLast=now;
    if(now>=cmFxWarmAt&&cmFxWarmIdx<cmFxWarmNames.length){cmFxWarmAt=now+150;if(!low()&&FXL.length<2){while(cmFxWarmIdx<cmFxWarmNames.length){const n=cmFxWarmNames[cmFxWarmIdx++];if(!FXI[n]){fimg(n);break;}}}}
    if(now>=cmFxAmbAt){cmFxAmbAt=now+2600;if(!low()){let n=0;for(const f of FXL)if(f.n.startsWith('amb'))n++;if(n<2){const a=Math.random()*6.28,d=2+Math.random()*3;window.fxSpawn('amb',player.x+Math.cos(a)*d,player.y+Math.sin(a)*d);}}}
  }
  // Lot135: explicit session teardown, independent of the next render. Keep reusable image cache.
  function cmFxReleaseRun135(){FXL.length=0;cmFxRun=null;cmFxFloor=null;cmFxServiceReset();}
  window.cmReleaseFxRun135=cmFxReleaseRun135;
  function cmFxSync(){
    const active=typeof mode!=='undefined'&&mode==='run'&&typeof run!=='undefined'&&run&&!run.done&&!(META&&META.set&&META.set.fx===false);
    if(!active){cmFxReleaseRun135();return false;}
    const P=pn();
    if(cmFxRun!==run||cmFxPlanet!==P||cmFxFloor!==run.deep){FXL.length=0;cmFxRun=run;cmFxFloor=run.deep;cmFxServiceReset();cmFxWarmNames=[P+'_fracture',P+'_impact',P+'_combat',P+'_energie','amb'+(1+Math.max(0,PN.indexOf(P))),'fumee'];}
    if(cmFxPlanet!==P){cmFxPlanet=P;const amb='amb'+(1+PN.indexOf(P));for(const n in FXI)if(n!=='fumee'&&n!==amb&&!n.startsWith(P+'_')){const im=FXI[n];delete FXI[n];cmDropSceneImage(im);}}
    return true;
  }
  window.fxSpawn=function(kind,x,y){if(!cmFxSync()||run.paused||!Number.isFinite(x)||!Number.isFinite(y))return;if(typeof META!=='undefined'&&META.set&&META.set.fx===false)return;if(low()&&kind==='amb')return;const MX=low()?5:10;while(FXL.length>=MX)FXL.shift();const P=pn();
    if(kind==='break'){FXL.push({n:'fumee',w:192,h:128,x,y,t:0,fps:30,sc:1.5,a:.75,add:false,r:0});
      FXL.push({n:P+'_fracture',w:128,h:96,x,y,t:0,fps:28,sc:2.6,a:1,add:P!=='cristallia',r:0});
      if(!low())FXL.push({n:P+'_fracture',w:128,h:96,x,y,t:.03,fps:28,sc:1.7,a:1,add:P!=='cristallia',r:Math.random()*6.28});}
    else if(kind==='combat')FXL.push({n:P+'_combat',w:128,h:96,x,y,t:0,fps:30,sc:1.8,a:1,add:P!=='cristallia',r:Math.random()*6.28});
    else if(kind==='energie'){FXL.push({n:P+'_energie',w:128,h:96,x,y,t:0,fps:26,sc:2.8,a:1,add:P!=='cristallia',r:0});if(!low())FXL.push({n:P+'_energie',w:128,h:96,x,y,t:.05,fps:26,sc:1.6,a:1,add:P!=='cristallia',r:Math.random()*6.28});}
    else if(kind==='amb'){const k=1+Math.max(0,PN.indexOf(P));FXL.push({n:'amb'+k,w:192,h:128,x,y,t:0,fps:14,sc:1.6+Math.random(),a:.55,add:k===4||(k>=6&&k!==8),r:0});}
    else FXL.push({n:P+'_impact',w:128,h:96,x,y,t:0,fps:30,sc:2.1,a:1,add:P!=='cristallia',r:Math.random()*6.28});while(FXL.length>MX)FXL.shift();};
  window.drawFXP=function(dt,now=performance.now()){if(!cmFxSync()||!Number.isFinite(dt)||dt<0)return;try{cmFxService(now);}catch(e){}const LW=low(),mx=LW?5:10;if(FXL.length>mx)FXL.splice(0,FXL.length-mx);if(!FXL.length||typeof iso!=='function')return;try{const k=(typeof TW!=='undefined'?TW:56)/56;
    for(let i=FXL.length-1;i>=0;i--){const f=FXL[i];f.t+=dt;const im=fimg(f.n);if(!im){if(f.t>1.5)FXL.splice(i,1);continue;}
      const nf=Math.max(1,Math.round(im.naturalWidth/f.w)),fr=Math.floor(f.t*f.fps);if(fr>=nf){FXL.splice(i,1);continue;}if(fr<0)continue;if(typeof inView==='function'&&typeof TW!=='undefined'&&!inView(f.x,f.y,TW*3))continue;
      const q=iso(f.x,f.y,(typeof TH!=='undefined'?TH:28)*.5),w=f.w*f.sc*k*.6,h=f.h*f.sc*k*.6;
      if(!cmFxOnscreen(q,q,Math.hypot(w,h)*.5+2))continue;cx.save();try{cx.globalAlpha=f.a;if(f.add)cx.globalCompositeOperation='lighter';cx.translate(q[0],q[1]);if(f.r)cx.rotate(f.r);
      cx.drawImage(im,fr*f.w,0,f.w,f.h,-w/2,-h/2,w,h);if(f.add&&!LW){cx.drawImage(im,fr*f.w,0,f.w,f.h,-w/2,-h/2,w,h);}}finally{cx.restore();}}}catch(e){FXL.length=0;}};

})();

/* ---------- v48 : humeur de LUMI, ambiance lumineuse de fin d'oxygène, sons d'ambiance par planète ---------- */
window.lumiMood=function(m,sec){window.LUMIM={m:m,until:performance.now()+(sec||2.5)*1000};};
// Lot40: keep only the last gradient per mood layer; match the original rounded stop,
// geometry and actual context transform. No extra surface or scheduler.
const cmMood40=new WeakMap();
function cmMoodGradient40(slot,g,w,h,stop){
  const m=g.getTransform();let slots=cmMood40.get(g);if(!slots){slots=[null,null];cmMood40.set(g,slots);}const c=slots[slot];
  if(c&&c.w===w&&c.h===h&&c.stop===stop&&c.a===m.a&&c.b===m.b&&c.c===m.c&&c.d===m.d&&c.e===m.e&&c.f===m.f)return c.gradient;
  const inner=slot===0?.25:.3,outer=slot===0?.75:.7;
  const gradient=g.createRadialGradient(w/2,h*.5,Math.min(w,h)*inner,w/2,h*.5,Math.max(w,h)*outer);
  gradient.addColorStop(0,slot===0?'rgba(5,4,15,0)':'rgba(255,40,30,0)');gradient.addColorStop(1,stop);
  slots[slot]={w,h,stop,a:m.a,b:m.b,c:m.c,d:m.d,e:m.e,f:m.f,gradient};return gradient;
}
window.drawMood=function(dt){try{if(typeof mode==='undefined'||mode!=='run'||typeof run==='undefined'||!run||run.done||!run.total)return;if(META&&META.set&&META.set.fx===false)return;
  const pc=Math.max(0,Math.min(1,run.t/run.total));if(pc>.55)return;const W2=typeof W!=='undefined'?W:cx.canvas.width,H2=typeof H!=='undefined'?H:cx.canvas.height;
  const dark=(.55-pc)/.55*.34,g=cmMoodGradient40(0,cx,W2,H2,'rgba(5,4,15,'+dark.toFixed(3)+')');cx.save();try{cx.fillStyle=g;cx.fillRect(0,0,W2,H2);
  if(pc<.18){const a=(.06+.07*(.5+.5*Math.sin(performance.now()/180)))*(1-pc/.18);const r=cmMoodGradient40(1,cx,W2,H2,'rgba(255,40,30,'+a.toFixed(3)+')');cx.fillStyle=r;cx.fillRect(0,0,W2,H2);}
  }finally{cx.restore();}}catch(e){}};
(function(){let on=null,owner=null,iv=null,retryAt=0,pageAway=false;
  const P=[['bandpass',520,.6,.10,.07],['highpass',2600,.6,.05,.18],['lowpass',260,.7,.09,.05],['lowpass',150,.8,.15,.08],['lowpass',80,1,.15,.03],['lowpass',650,.7,.11,.11],['bandpass',1600,1,.05,.25]];
  function want(){return !pageAway&&!document.hidden&&typeof mode!=='undefined'&&mode==='run'&&typeof run!=='undefined'&&run&&!run.done&&typeof S!=='undefined'&&S&&typeof AU!=='undefined'&&AU.ctx&&AU.ctx.state==='running'&&AU.sfx&&!(AU.__son2&&AU.__son2.E&&AU.__son2.E.ok)?S.planet:null;} /* 2.0 : le moteur Son 2.0 gère les ambiances (sinon doublon grave + bips toutes les 1,6 s) */
  function stop(){if(iv!==null){clearInterval(iv);iv=null;}on=null;if(owner&&owner.snapshot().active){try{owner.stop();}catch(_){}}}
  window.cmAmbienceStop=stop;
  function start(pl){
    // Optional ambience only. Core AU music/SFX remain available if AGM is absent or denies admission.
    if(typeof CM_COORD==='undefined'||!CM_COORD||typeof CM_AGM_LIB==='undefined'||typeof CM_AGM_LIB.createAudioOwner!=='function')return;
    if(!CM_COORD.agm.canLocal('audio'))return;
    if(!owner)owner=CM_AGM_LIB.createAudioOwner({agm:CM_COORD.agm,report:CM_COORD.signal});
    if(owner.snapshot().blocked||owner.snapshot().active)return;
    const c=AU.ctx,q=P[Math.min(P.length-1,Math.max(0,pl))]||P[0];
    const ok=owner.start(c,4,(b,own)=>{const d=b.getChannelData(0),len=d.length;let l=0;for(let i=0;i<len;i++){l=(l+.02*(Math.random()*2-1))/1.02;d[i]=l*3.5;}
      const src=c.createBufferSource(),startSrc=own(src,true);src.buffer=b;src.loop=true;
      const f=own(c.createBiquadFilter());f.type=q[0];f.frequency.value=q[1];f.Q.value=q[2];
      const g=own(c.createGain());g.gain.value=0;g.gain.linearRampToValueAtTime(q[3],c.currentTime+1.2);
      const lfo=c.createOscillator(),startLfo=own(lfo,true),lg=own(c.createGain());lfo.frequency.value=q[4];lg.gain.value=q[3]*.55;lfo.connect(lg);lg.connect(g.gain);
      src.connect(f);f.connect(g);g.connect(AU.sfx);startSrc();startLfo();});
    if(!ok){retryAt=performance.now()+5000;return;}on=pl;
    iv=setInterval(()=>{try{if(want()!==pl||on!==pl){stop();return;}if(Math.random()<.5)return;if(pl===3)AU.noise(.07,.06,900,'bandpass');else if(pl===1)AU.tone(2600+Math.random()*1400,.07,'triangle',.025);else if(pl===6)AU.tone(2800+Math.random()*900,.12,'sine',.02,3500);else if(pl===5)AU.noise(.9,.03,500,'lowpass');}catch(e){}},1600);
  }
  // Reuse V50's existing poll; never introduce a second scheduler or delayed stop.
  setInterval(()=>{try{const pl=want();if(pl===null){if(on!==null)stop();return;}if(on!==pl){stop();if(performance.now()>=retryAt)start(pl);}}catch(e){stop();retryAt=performance.now()+5000;}},500);
  window.addEventListener('pagehide',()=>{pageAway=true;stop();});
  window.addEventListener('pageshow',()=>{pageAway=false;});
})();

/* ---------- v48 : spirale animée (planche ChatGPT CM_V15, détourée) dans le portail ---------- */
(function hookPortal(){if(typeof window.drawGatePortal!=='function'){setTimeout(hookPortal,300);return;}
  const o=window.drawGatePortal,FBp=(()=>{try{const sc=[...document.scripts].find(x=>/realiste\.js/.test(x.src));return sc?sc.src.replace(/[^\/?#]+([?#].*)?$/,''):'real/';}catch(e){return 'real/';}})(),im=new Image();im.decoding='async';im.src=FBp+'fxp_spirale.webp';
  window.drawGatePortal=function(gx,gy,t){o.apply(this,arguments);try{if(!im.complete||!im.naturalWidth)return;const q=iso(gx,gy),k=TW/60,X=q[0],Y=q[1]-26*k,n=Math.max(1,Math.round(im.naturalWidth/96)),f=Math.floor(t*12)%n,w=34*k,h=48*k;
    cx.save();cx.globalCompositeOperation='lighter';cx.globalAlpha=.85;cx.beginPath();cx.ellipse(X,Y,17*k,24*k,0,0,7);cx.clip();cx.drawImage(im,f*96,0,96,104,X-w/2,Y-h/2,w,h);cx.restore();}catch(e){}};})();
})();

/* v70 : LUMI triste après une sortie perdue */
try{if(typeof CM_EV!=='undefined')CM_EV.on('sortie.fin',d=>{if(d&&d.perdue&&window.lumiMood)window.lumiMood('sad',5);});}catch(e){}
