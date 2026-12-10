/* =====================================================================
   v76 — MODULE « coeurs » : le combat du Cœur d'une planète, en trois formes
   Chargé à la demande (à la base, dès qu'un Cœur peut être affronté). Sans lui, le combat de la V75 tourne tel quel.
   Toutes les valeurs viennent des fiches (lot « coeurs ») : une fiche « equilibrage » par planète, deux fiches
   « attaque » (motifs A et B) par forme. Conception et calibrage : ChatGPT (C2, D4). Recherche : une attaque juste
   s'annonce avant de frapper, par la forme et pas seulement par la couleur, sans clignotement rapide.
   - FORCE RÉELLE : la vie du Cœur est fixée à l'entrée d'après la force du joueur (dégâts par seconde, hors bonus
     passagers), avec un exposant < 1 : être plus fort raccourcit vraiment le combat. Jamais recalculée ensuite.
   - TROIS FORMES : 20 % / 30 % / 50 % de la vie ; 2 / 3 / 4 pylônes ; bouclier ouvert 10 / 9 / 8 s. Un coup ne
     déborde jamais d'une forme sur la suivante. Entre deux formes : 0,6 s sans attaque.
   - COLÈRE (0 à 100) : +20 par pylône détruit, +150 × la part de vie de la forme retirée. Un joueur qui ne frappe
     pas ne l'énerve pas. À 100, et au moins 3 s après la salve précédente : une salve. Une salve « pour apprendre »
     au début de chaque forme.
   - SALVE ANNONCÉE : des zones dessinées au sol, figées à l'annonce (aucune poursuite), puis un impact unique.
     Avant d'annoncer, le jeu vérifie qu'un chemin de sortie existe avec la vraie vitesse du héros et les vrais
     obstacles ; sinon il essaie l'autre motif, sinon il attend. Une seule perte d'oxygène par salve (formule V75).
   ===================================================================== */
(()=>{
const SLUG=['kepra7','vortha','nyx','solara','abyssia','aquaris','sylvane','cristallia','tempestia','kronos'],TAU=Math.PI*2,P=[0,0];
const equil=b=>CM_FICHES.lit('equilibrage','equilibrage_'+b.slug76).valeurs;
/* v76 : nom, surnom et répliques de chaque Cœur (fiches « coeur » de ChatGPT, C1) ; un timbre sonore par Cœur (son_charge des attaques) */
const fiche=b=>CM_FICHES.lit('coeur','coeur_'+b.slug76);
function dit(b,cle){const f=fiche(b),t=f&&CM_FICHES.texte(f,cle);if(!t)return;try{const p=iso(b.x,b.y,TH*3.2);floats.push({x:p[0],y:p[1],t:0,priority:3,txt:'« '+t+' »',c:'#ffe9c2',s:15,still:true,life:4});}catch(e){}}
const attaque=(b,m)=>CM_FICHES.lit('attaque','attaque_'+b.slug76+'_'+b.forme+'_'+(m?'b':'a'));
const pylones=()=>{let n=0;for(const o of run.ores)if(o.pylon&&!o.dead)n++;return n;};
const libre=(x,y)=>!blocked(x,y);

/* ---- entrée dans le combat : vrai si le combat v76 est en place (sinon le Cœur reste celui de la V75) */
function debut(b){const slug=SLUG[Math.min(Math.max(S.planet|0,0),9)],E=CM_FICHES.lit('equilibrage','equilibrage_'+slug);if(!E)return false;
  for(let f=1;f<=3;f++)for(const m of 'ab')if(!CM_FICHES.lit('attaque','attaque_'+slug+'_'+f+'_'+m))return false;
  const v=E.valeurs,sv=run.surch;let D;run.surch=false;try{D=ST.dmg()/ST.cd()*cmBossMul70(b.type);}finally{run.surch=sv;}
  const Dref=v.dps_reference;if(!(D>0)||!(Dref>0))return false;
  const total=Math.round(Math.max(v.pv_plancher_ore_multiple*oreHP(b.type),v.duree_reference_frappe_s*Dref*Math.pow(clamp(D/Dref,.005,200),v.exposant_adaptation)*NGM()));
  if(!Number.isFinite(total)||total<3)return false;
  const h1=Math.max(1,Math.round(total*v.part_forme_pct[0]/100)),h2=Math.max(1,Math.round(total*v.part_forme_pct[1]/100));
  b.hp=b.max=total;b.slug76=slug;b.forme=1;b.seuils76=[total-h1,total-h1-h2,0];b.pvForme76=[h1,h2,total-h1-h2];
  b.np76=v.pylones[0];b.fen76=v.fenetres_s[0];b.colere=0;b.dern76=v.recharge_s-1.2;b.pedago76=true;b.trans76=0;b.vague76=false;b.salve76=null;b.alt76=0;b.pyl76=-1;b.diff76=0;b.salves76=0;
  b.phase=1;b.v76=1;return true;}

/* ---- géométrie : zones figées à l'annonce. P = position du héros, u = direction Cœur → héros, n = perpendiculaire */
function zones(b,v){let ux=player.x-b.x,uy=player.y-b.y;const d=Math.hypot(ux,uy);if(d<.1){ux=1;uy=0;}else{ux/=d;uy/=d;}const nx=-uy,ny=ux,g=v.geometrie,out=[];
  for(const o of v.offsets_centres_uv_cases){const x=player.x+o[0]*ux+o[1]*nx,y=player.y+o[0]*uy+o[1]*ny;
    if(v.forme_zone==='ligne')out.push({k:'l',x,y,ux,uy,L:g.demi_longueur_cases,W:g.demi_largeur_cases});
    else if(v.forme_zone==='cone')out.push({k:'o',x:x-g.origine_recul_cases*ux,y:y-g.origine_recul_cases*uy,ux,uy,len:g.longueur_cases,demi:g.demi_angle_deg*Math.PI/180});
    else if(v.forme_zone==='anneau')out.push({k:'a',x,y,ri:g.rayon_interieur_cases,re:g.rayon_exterieur_cases});
    else out.push({k:'c',x,y,r:g.rayon_cases});}
  return out;}
function dans(z,x,y,m){const dx=x-z.x,dy=y-z.y,d=Math.hypot(dx,dy);
  if(z.k==='c')return d<=z.r+m;
  if(z.k==='a')return d>=z.ri-m&&d<=z.re+m;
  if(z.k==='l')return Math.abs(dx*z.ux+dy*z.uy)<=z.L+m&&Math.abs(-dx*z.uy+dy*z.ux)<=z.W+m;
  if(d<=m)return true;if(d>z.len+m)return false;
  return Math.abs(Math.atan2(-dx*z.uy+dy*z.ux,dx*z.ux+dy*z.uy))<=z.demi+(m>0?Math.asin(Math.min(1,m/d)):0);}
const touche=(Z,x,y,m)=>{for(const z of Z)if(dans(z,x,y,m))return true;return false;};
/* un point sûr est-il atteignable avant l'impact ? (24 directions, pas de 0,1 case, réserve de réaction, marge autour des zones) */
function sortie(Z,d,v){const px=player.x,py=player.y,ge=v.garde_evasion||{},m=ge.marge_collision_cases||.1;if(!touche(Z,px,py,m))return true;
  const portee=Math.max(0,curSpeed()*(d-(ge.reaction_reserve_s||.18)));
  for(let r=.1;r<=portee+1e-9;r+=.1)for(let k=0;k<24;k++){const a=k*TAU/24,x=px+Math.cos(a)*r,y=py+Math.sin(a)*r;
    if(x<.6||y<.6||x>N-.6||y>N-.6||touche(Z,x,y,m))continue;if(cmStepPath58(px,py,x,y,libre,false))return true;}
  return false;}

function annonce(b){for(const m of [b.alt76,1-b.alt76]){const f=attaque(b,m);if(!f)continue;const v=f.valeurs,Z=zones(b,v);if(!sortie(Z,v.annonce_s,v))continue;
    b.salve76={Z,t:0,d:v.annonce_s,c:v.couleur_annonce,min:v.degats_o2_min_s,pct:v.degats_o2_base_pct,id:f.id};b.alt76=1-m;b.salves76++;
    if(b.pedago76)b.pedago76=false;else b.colere=0;CM_EV.emit('coeur.annonce',{planete:b.slug76});return true;}
  return false;}
function impact(b,s){const hit=!run.done&&touche(s.Z,player.x,player.y,0)&&!cmInvincible76(),perte=hit?Math.round(Math.max(s.min,ST.o2()*s.pct/100)*10)/10:0;
  if(hit){run.t=Math.max(0,run.t-perte);run.bossTouche70=(run.bossTouche70||0)+1;}
  b.salve76=null;b.dern76=0;b.trace76={Z:s.Z,t:.28,c:s.c};CM_EV.emit('boss.impact',{x:hit?player.x:s.Z[0].x,y:hit?player.y:s.Z[0].y,touche:hit,perte,renvoi:false});CM_EV.emit('coeur.impact',{planete:b.slug76});}
const colere=(b,q)=>{b.colere=Math.min(100,Math.max(0,b.colere+q));};

/* ---- un coup vient d'être porté (la vie est déjà retirée) : colère, et arrêt net au seuil de la forme */
function coup(b,dmg){const i=b.forme-1,v=equil(b),seuil=b.seuils76[i];let retire=dmg;if(b.hp<seuil)retire=Math.max(0,dmg-(seuil-b.hp));
  colere(b,v.colere_degats_part_max_pct*retire/b.pvForme76[i]);
  if(b.forme<3&&b.hp<=seuil){b.hp=seuil;b.forme++;b.phase=2;b.colere=0;b.salve76=null;b.trans76=v.transition_s;b.vague76=true;b.pedago76=true;b.dern76=v.recharge_s-.6;
    b.np76=v.pylones[b.forme-1];b.fen76=v.fenetres_s[b.forme-1];b.shield=true;b.win=0;b.diff76=0;
    CM_EV.emit('boss.bouclier',{etat:'enrage',x:b.x,y:b.y,n:0});
    try{const p=iso(b.x,b.y,TH*2.4);floats.push({x:p[0],y:p[1],t:0,priority:3,txt:'◆'.repeat(b.forme)+'◇'.repeat(3-b.forme),c:'#ffd23f',s:20});}catch(e){}dit(b,'replique_forme'+b.forme);}
  else if(b.forme===3&&b.hp<=0&&!b.fin76){b.fin76=1;dit(b,'replique_defaite');}}

/* ---- une image de simulation */
function tick(b,dt){const t0=CM_BUDGET.debut();try{const v=equil(b);
    /* première image du combat : son nom et son surnom en titre au-dessus de lui (le cadre du haut garde le nom court), puis sa première réplique */
    if(!b.nom76){b.nom76=1;const f=fiche(b),n=f&&CM_FICHES.texte(f,'nom');if(n){try{const p=iso(b.x,b.y,TH*4.4);floats.push({x:p[0],y:p[1],t:0,priority:3,txt:n,c:'#ffd23f',s:17,still:true,life:4});}catch(e){}}dit(b,'replique_eveil');}
    if(b.trace76){b.trace76.t-=dt;if(b.trace76.t<=0)b.trace76=null;}
    if(b.trans76>0){b.trans76-=dt;if(b.trans76>0)return;}
    if(b.vague76){b.vague76=false;run.ores=run.ores.filter(o=>!o.pylon);bossPylons70();b.pyl76=pylones();}
    const viv=pylones();if(b.pyl76>=0&&viv<b.pyl76)colere(b,(b.pyl76-viv)*v.colere_par_pylone_pct);b.pyl76=viv;
    if(b.shield){if(viv===0){b.shield=false;b.win=b.fen76;CM_EV.emit('boss.bouclier',{etat:'brise',x:b.x,y:b.y,n:0});}}
    else{b.win-=dt;if(b.win<=0){b.shield=true;b.win=0;run.ores=run.ores.filter(o=>!(o.pylon&&o.dead));bossPylons70();b.pyl76=pylones();CM_EV.emit('boss.bouclier',{etat:'reforme',x:b.x,y:b.y,n:0});}}
    b.dern76+=dt;const s=b.salve76;
    if(s){s.t+=dt;if(s.t>=s.d)impact(b,s);}
    else if((b.pedago76||b.colere>=v.colere_seuil_pct)&&b.dern76>=v.recharge_s){b.diff76-=dt;if(b.diff76<=0&&!annonce(b))b.diff76=.5;}
  }finally{CM_BUDGET.fin('coeurs',t0);}}

/* ---- dessin au sol : double contour sombre et clair, remplissage qui grandit avec l'annonce, triangle d'alerte au centre */
function contour(z,k,trou){const pt=(x,y,i)=>{cmIsoInto132(P,x,y);if(i)cx.lineTo(P[0],P[1]);else cx.moveTo(P[0],P[1]);};
  if(z.k==='l'){const L=z.L*k,W=z.W*k,nx=-z.uy,ny=z.ux;pt(z.x+z.ux*L+nx*W,z.y+z.uy*L+ny*W,0);pt(z.x+z.ux*L-nx*W,z.y+z.uy*L-ny*W,1);pt(z.x-z.ux*L-nx*W,z.y-z.uy*L-ny*W,1);pt(z.x-z.ux*L+nx*W,z.y-z.uy*L+ny*W,1);cx.closePath();return;}
  if(z.k==='o'){const a0=Math.atan2(z.uy,z.ux);pt(z.x,z.y,0);for(let i=0;i<=10;i++){const a=a0-z.demi+2*z.demi*i/10;pt(z.x+Math.cos(a)*z.len*k,z.y+Math.sin(a)*z.len*k,1);}cx.closePath();return;}
  const r=z.k==='a'?(trou?z.ri:z.ri+(z.re-z.ri)*k):z.r*k;for(let i=0;i<24;i++){const a=i*TAU/24;pt(z.x+Math.cos(a)*r,z.y+Math.sin(a)*r,i);}cx.closePath();}
function forme(z,k){cx.beginPath();contour(z,k,false);if(z.k==='a')contour(z,k,true);}
/* deux passes : dessus=false → remplissages, sous les personnages (le héros reste visible) ;
   dessus=true → contours et triangles, par-dessus tout (un rocher ou l'ORION ne cache jamais le bord d'une zone) */
function dessine(b,dessus){const t0=CM_BUDGET.debut();try{const s=b.salve76,tr=b.trace76;if(!s&&!(tr&&!dessus))return;cx.save();cx.lineJoin='round';
    if(tr&&!dessus){cx.globalAlpha=Math.max(0,tr.t/.28)*.55;cx.fillStyle='#ffffff';for(const z of tr.Z){forme(z,1);cx.fill('evenodd');}}
    if(s){const k=Math.min(1,s.t/s.d),w=Math.max(1.5,TW/40);
      for(const z of s.Z){
        if(!dessus){cx.globalAlpha=.30;cx.fillStyle=s.c;forme(z,1);cx.fill('evenodd');cx.globalAlpha=.35+.35*k;forme(z,Math.max(.05,k));cx.fill('evenodd');continue;}
        cx.globalAlpha=1;forme(z,1);cx.lineWidth=w*3;cx.strokeStyle='#101018';cx.stroke();cx.lineWidth=w*1.2;cx.strokeStyle='#ffffff';cx.stroke();
        cx.globalAlpha=.9;forme(z,Math.max(.05,k));cx.lineWidth=w;cx.strokeStyle=s.c;cx.stroke();cx.globalAlpha=1;
        const mx=z.k==='o'?z.x+z.ux*z.len*.55:z.x+(z.k==='a'?(z.ri+z.re)/2:0),my=z.k==='o'?z.y+z.uy*z.len*.55:z.y;cmIsoInto132(P,mx,my);const q=TW/8;
        cx.beginPath();cx.moveTo(P[0],P[1]-q);cx.lineTo(P[0]+q*.9,P[1]+q*.6);cx.lineTo(P[0]-q*.9,P[1]+q*.6);cx.closePath();cx.fillStyle='#101018';cx.fill();cx.lineWidth=w;cx.strokeStyle='#ffffff';cx.stroke();}}
    cx.restore();}finally{CM_BUDGET.fin('coeurs',t0);}}

CM_MOD.pret('coeurs',{debut,tick,coup,dessine,_interne:{zones,dans,sortie,SLUG}});
})();
