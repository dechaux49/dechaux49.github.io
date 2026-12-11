/* =====================================================================
   v76 — MODULE « esquive » : la glissade (chantier 8)
   Données : fiche « esquive_glissade » (ChatGPT D6, variante A choisie par Quentin : 0,36 s, 1,4 case, recharge 1,2 s).
   Recherche (10 déc. 2026) :
   - l'invulnérabilité commence dès l'appui et s'arrête avant la fin du geste : la fin de la glissade reste un risque,
     c'est ce qui en fait un choix et pas un réflexe gratuit ;
   - un bouton fixe peut être manqué sur un écran tactile : le bouton est gros, toujours au même endroit, et un appui
     un peu trop tôt (moins de 0,25 s avant la fin de la recharge) est gardé puis joué dès que possible ;
   - une glissade qui remplace la marche abîme le jeu : la recharge (1,2 s) ne commence qu'à la fin du geste ;
   - traînée de vitesse : des copies pâles du héros derrière lui, sans rien créer à chaque image.
   - mesuré : en glissant sans arrêt, un héros lent irait 45 % plus vite qu'en marchant, et la glissade remplacerait la
     marche (l'oxygène est le temps de la sortie). Le bouton n'existe donc que s'il y a un danger : créature vivante,
     tir, combat de Cœur, gardien proche ou qui attaque, foudre annoncée tout près ; il reste 4 s après. Un bouton qui
     n'apparaît que quand il sert charge moins l'écran, et son arrivée est elle-même un signal.
   Direction : celle de la marche ; à l'arrêt, à l'opposé du danger le plus proche ; sinon là où le héros regarde.
   Si le chemin est bouché, on essaie les deux directions voisines, puis les deux suivantes ; sans place : refus, rien
   n'est consommé.
   État de la sortie : run.esq76 {t (temps écoulé, −1 = au repos), cd, al (alerte restante), i0, i1, ux, uy, d, k, dir, tamp, evite}.
   Le noyau lit seulement t, i0, i1 (cmInvincible76). Le dessin lit player.esq76 (inclinaison, étirement, fantômes).
   Sauvegarde : S.esq76 = {u:1} après la première glissade (coupe l'aide) ; la V75 le garde sans le lire.
   ===================================================================== */
(()=>{
const fiche=()=>CM_FICHES.lit('esquive','esquive_glissade');
const txt=k=>{const f=fiche();return f?CM_FICHES.texte(f,k):'';};
/* les 8 directions du héros, dans l'ordre de cmWalkDirection (E, SE, S, SO, O, NO, N, NE), en cases du monde */
const U=[];for(let i=0;i<8;i++){const a=i*Math.PI/4,c=Math.cos(a),s=Math.sin(a),x=(c+2*s)/2,y=(2*s-c)/2,l=Math.hypot(x,y);U.push([x/l,y/l]);}
const D={a:0,rot:0,sx:1,sy:1,gx:[0,0,0],gy:[0,0,0],ga:[0,0,0]};/* ce que le dessin lit ; un seul objet, jamais recréé */
const pret=()=>mode==='run'&&run&&!run.done&&!run.paused&&!run.ret&&run.esq76;
function dans(x,y){return x>=MONDE0+.6&&y>=MONDE0+.6&&x<=MONDE1-.6&&y<=MONDE1-.6;}
/* même règle que la marche : une case bouchée tout près de l'ORION se quitte en s'en éloignant */
function libre(x,y,d0){if(!dans(x,y))return false;if(!blocked(x,y))return true;const d=Math.hypot(x-SHIP.x,y-SHIP.y);return d<2.3&&d>d0;}
/* distance réellement libre dans une direction, par pas de la fiche */
function portee(dir,v){const u=U[dir],pas=v.pas_collision_cases,d0=Math.hypot(player.x-SHIP.x,player.y-SHIP.y);let d=0;
  while(d+pas<=v.distance_cases+1e-9){const n=d+pas;if(!libre(player.x+u[0]*n,player.y+u[1]*n,d0))break;d=n;}return d;}
/* le danger le plus proche : créature vivante, tir en vol, gardien réveillé, zone d'un Cœur annoncée */
function danger(R){let bx=0,by=0,bd=R,vu=false;const voit=(x,y)=>{const d=Math.hypot(x-player.x,y-player.y);if(d<bd&&d>.01){bd=d;bx=x;by=y;vu=true;}};
  if(run.mons)for(const m of run.mons)if(!m.dead)voit(m.x,m.y);
  if(run.shots)for(const b of run.shots)if(b.life>0)voit(b.x,b.y);
  if(run.lz&&Number.isFinite(run.lz.x))voit(run.lz.x,run.lz.y); /* v77 : à l'arrêt sous une foudre annoncée, la glissade s'en éloigne */
  if(run.ents)for(const e of run.ents)if(!e.mort&&e.t==='gardien'&&(e.etat==='annonce'||e.etat==='charge'||e.etat==='poursuite'))voit(e.x,e.y);
  const b=run.boss;if(b&&!b.dead){if(b.salve76&&Array.isArray(b.salve76.Z))for(const z of b.salve76.Z)if(z&&Number.isFinite(z.x)&&Number.isFinite(z.y))voit(z.x,z.y);if(Array.isArray(b.balls))for(const f of b.balls)if(f&&!f.done&&Number.isFinite(f.tx))voit(f.tx,f.ty);}
  return vu?[bx,by]:null;}
/* y a-t-il un danger en ce moment ? (c'est lui qui fait exister le bouton) */
function alerte(v){const b=run.boss;if(b&&!b.dead)return true;
  if(run.mons)for(const m of run.mons)if(!m.dead)return true;
  if(run.shots)for(const b of run.shots)if(b.life>0)return true; /* v77 (D6-R1 ChatGPT) : un tir éteint n'est plus un danger */
  const R=v.alerte_cases;if(run.lz&&Math.hypot(run.lz.x-player.x,run.lz.y-player.y)<R/2)return true;
  if(run.ents)for(const e of run.ents)if(!e.mort&&e.t==='gardien'&&(e.etat==='annonce'||e.etat==='charge'||Math.hypot(e.x-player.x,e.y-player.y)<R))return true;
  return false;}
function profil(v,x){const P=v.profil,n=P.length-1,q=clamp(x,0,1)*n,i=Math.min(n-1,Math.floor(q));return P[i]+(P[i+1]-P[i])*(q-i);}

/* ---- le bouton (écran) : mis à jour seulement quand ce qu'il montre change */
let vu=null;
function bouton(){const el=$('esqBtn');if(!el)return;const e=run&&!run.done&&run.esq76,f=e&&fiche();let cle=-1;
  if(f&&(e.al>0||e.t>=0)){const v=f.valeurs,n=e.t>=0?1:e.cd>0?2:0,p=n===1?1-e.t/v.duree_s:n===2?1-e.cd/v.recharge_s:1;cle=n*100+Math.round(p*40);
    if(cle!==vu){if(vu===null||vu===-1){el.classList.remove('arrive');void el.offsetWidth;el.classList.add('arrive');el.firstElementChild.textContent=v.icone;el.setAttribute('aria-label',txt('bouton'));}
      vu=cle;el.style.display='';el.dataset.s=n===1?'actif':n===2?'recharge':'pret';el.style.setProperty('--p',p.toFixed(3));el.setAttribute('aria-disabled',n===0?'false':'true');}
    return;}
  if(cle!==vu){vu=cle;el.style.display='none';}}

/* ---- début de sortie */
function sortie(){vu=null;player.esq76=null;if(!run||run.done)return false;const f=fiche();
  if(!f||run.tuto){run.esq76=null;bouton();return false;}const v=f.valeurs;
  run.esq76={t:-1,cd:0,al:0,aide:0,i0:v.invulnerabilite_debut_s,i1:v.invulnerabilite_fin_s,ux:0,uy:0,d:0,k:0,dir:2,tamp:0,evite:0,n:0};bouton();
  return true;}

function dit(t,c){const p=iso(player.x,player.y,TH*2.6);floats.push({x:p[0],y:p[1],t:0,priority:3,txt:t,c:c||'#ffe27a',s:15});}

/* ---- départ de la glissade */
function lance(){const e=run.esq76,v=fiche().valeurs;let base;
  if(player.moving&&Number.isInteger(player.walkDir))base=player.walkDir;
  else{const g=danger(v.danger_cases);if(g)base=cmWalkDirection(player.x-g[0],player.y-g[1]);else base=Number.isInteger(player.walkDir)?player.walkDir:2;}
  base=((base%8)+8)%8;let dir=-1,d=0;
  for(const o of [0,1,-1,2,-2]){const k=(base+o+8)%8,r=portee(k,v);if(r>=v.distance_cases-1e-6){dir=k;d=r;break;}if(r>d){dir=k;d=r;}}
  if(dir<0||d<v.distance_min_cases){dit('» '+txt('bloque'));CM_EV.emit('joueur.bloque',{});return false;}
  const u=U[dir];e.t=0;e.k=0;e.ux=u[0];e.uy=u[1];e.d=d;e.dir=dir;e.evite=0;e.tamp=0;e.n++;
  /* la glissade interrompt le minage ; une marche déjà lancée continue après, si sa destination est encore devant */
  cmCancelSwing57();resetMiningContact(true);pending=0;STEER_SIDE=0;target=null;run.goWreck=false;
  if(moveTo&&((moveTo[0]-player.x)*u[0]+(moveTo[1]-player.y)*u[1])<=d)moveTo=null;
  if(!(S.esq76&&S.esq76.u))S.esq76={u:1};
  if(META.set.fx)for(let i=0;i<5;i++)cmPushPart({x:player.x+rnd(-.15,.15),y:player.y+rnd(-.15,.15),z:2,vx:-u[0]*rnd(.3,1),vy:-u[1]*rnd(.3,1),vz:rnd(6,14),life:.7,c:'rgba('+PL().ground2.map(q=>Math.round(Math.min(255,q*1.25)))+',.5)',r:3,smoke:1});
  CM_EV.emit('joueur.esquive',{dir});bouton();return true;}

/* ---- le joueur touche le bouton */
function demande(){if(!pret()||!fiche())return false;const e=run.esq76,v=fiche().valeurs;if(e.t>=0||!(e.al>0))return false;
  if(e.cd>0){if(e.cd<=v.tampon_s)e.tamp=1;return false;}
  return lance();}

/* ---- une image de jeu : vrai = la glissade déplace le héros (la marche et le minage attendent) */
function pas(dt){const e=run&&run.esq76;if(!e)return false;const f=fiche();if(!f)return false;const v=f.valeurs;
  const avant=e.al>0;e.al=alerte(v)?v.alerte_reste_s:Math.max(0,e.al-dt); /* v77 (D6-R2 ChatGPT) : les 4 s comptent aussi pendant la glissade */
  if(e.t<0){
    /* première fois que le bouton apparaît dans la vie du joueur : une ligne d'aide, une seule fois par sortie */
    if(!avant&&e.al>0&&!e.aide&&!(S.esq76&&S.esq76.u)){e.aide=1;const p=iso(player.x,player.y,TH*3.4);floats.push({x:p[0],y:p[1],t:-.2,priority:2,still:true,life:3.2,txt:txt('aide'),c:'#ffe27a',s:13});}
    if(e.cd>0){e.cd=Math.max(0,e.cd-dt);if(e.cd===0&&e.tamp){e.tamp=0;if(e.al>0&&!run.done&&!run.paused)lance();}} /* v77 (D6-R3) : jamais sur une sortie finie ou en pause */bouton();return e.t>=0;}
  const T=v.duree_s;e.t=Math.min(T,e.t+dt);const k=profil(v,e.t/T),stp=(k-e.k)*e.d;e.k=k;let fin=e.t>=T;
  if(stp>0){const px0=player.x,py0=player.y,nx=px0+e.ux*stp,ny=py0+e.uy*stp,d0=Math.hypot(px0-SHIP.x,py0-SHIP.y);
    if(cmStepPath58(px0,py0,nx,ny,(x,y)=>libre(x,y,d0))){player.x=nx;player.y=ny;cmHeroTravel58(player,stp);}else fin=true;/* un obstacle apparu en route : la glissade s'arrête là */}
  player.moving=true;player.walkDir=e.dir;{const sdx=e.ux-e.uy;if(Math.abs(sdx)>1e-6)player.face=sdx>0?1:-1;}
  if(fin){e.t=-1;e.cd=v.recharge_s;player.esq76=null;player.moving=false;if(moveTo&&((moveTo[0]-player.x)*e.ux+(moveTo[1]-player.y)*e.uy)<=0)moveTo=null;bouton();return true;}
  /* dessin : inclinaison, étirement, trois copies pâles derrière */
  const s=Math.sin(Math.PI*e.t/T),fait=e.k*e.d,p0=iso(player.x,player.y);D.a=s;D.rot=v.inclinaison_deg*Math.PI/180*s;D.sx=1+v.etirement_pct/100*s;D.sy=1-v.ecrasement_pct/100*s;
  for(let i=0;i<3;i++){const g=Math.min(fait,(i+1)*v.fantomes_ecart_cases),q=iso(player.x-e.ux*g,player.y-e.uy*g);D.gx[i]=q[0]-p0[0];D.gy[i]=q[1]-p0[1];D.ga[i]=g>.02&&META.set.fx?v.fantomes[i]*s:0;}
  player.esq76=D;bouton();return true;}

/* ---- une attaque a traversé le héros pendant l'invulnérabilité : on le dit une fois par glissade */
function evite(){const e=run&&run.esq76;if(!e||e.evite)return;e.evite=1;dit('✨ '+txt('evite'),'#8fe9ff');CM_EV.emit('esquive.reussie',{});}

CM_MOD.pret('esquive',{sortie,demande,pas,evite,_interne:{U,portee,danger,alerte,profil,D}});
})();
