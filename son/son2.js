/* =====================================================================
   SON 2.0 — moteur sonore adaptatif de Castaway Miner (couche Plateforme)
   ---------------------------------------------------------------------
   • Tout est synthétisé en direct (aucun fichier, aucune licence, hors ligne).
   • Le moteur LIT l'état du jeu (mode, run, S) et ne le modifie JAMAIS.
   • Il garde l'API de AU (hit, brk, loot, click, buy, alarm, zap, boom, step,
     startMusic, sched) : remplacement progressif (« strangler »). Si une
     erreur survient, l'ancien comportement reprend la main.
   • Musique par planète en couches verticales (intensité) + sections
     horizontales (exploration / combat), respirations de silence au calme.
   • Ambiance par lieu : ton de fond + événements rares.
   • Événements : alerte créature, télégraphe du boss (riser 1,3 s), cris de
     créatures par planète, coups en série à hauteur montante, victoire,
     défaite, blessure (son étouffé), cœur qui bat quand la vie est basse.
   • Pensé pour le haut-parleur du téléphone : pas de grave pur, les basses
     passent par leurs harmoniques.
   • N'utilise jamais Math.random (le hasard du jeu reste intact).
   ===================================================================== */
/* Rév.162 (Claude) : moteur = cumul vérifié des lots ChatGPT N169–N180 (nettoyage, chargements selon les réglages,
   réserve des alertes, admission commune, lissage des enveloppes, nappes/écho, ordonnanceur, transitions, pont).
   Choix Claude : souffle d'ambiance −6 dB (×.5) au lieu de −12/−18 dB, charlestons d'origine. À valider à l'oreille sur téléphone. */
(function(){
'use strict';
if(typeof AU!=='object'||!AU||AU.__son2)return;
const OLD={};for(const k of ['init','sched','hit','brk','loot','click','buy','alarm','zap','boom','step','moodTarget'])OLD[k]=AU[k];

/* ---------- hasard propre au son ---------- */
let seed=0x9e3779b9;
const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const rr=(a,b)=>a+(b-a)*rnd();
const mtof=m=>440*Math.pow(2,(m-69)/12);
const clamp=(x,a,b)=>x<a?a:x>b?b:x;

/* ---------- thèmes des 10 planètes ---------- */
// mode : intervalles de la gamme ; prog : degrés des accords (4 mesures) ; lead : timbre du motif
// amb : ton de fond [type, fréquence, Q, niveau] ; ev : événements d'ambiance ; voice : cri de créature [f0, formants, râpe 0..1, style]
const MODES={aeo:[0,2,3,5,7,8,10],dor:[0,2,3,5,7,9,10],phr:[0,1,3,5,7,8,10],lyd:[0,2,4,6,7,9,11],mix:[0,2,4,5,7,9,10],ion:[0,2,4,5,7,9,11],loc:[0,1,3,5,6,8,10]};
const TH=[
 {n:'Kepra-7',root:50,mode:'dor',bpm:88, prog:[0,6,3,4],lead:'tri', pad:'saw',amb:['bandpass',520,.7,.05], ev:['gust','sand','creak'],voice:[105,[600,1150,2500],.55,'rauque']},
 {n:'Vortha',root:52,mode:'aeo',bpm:76,  prog:[0,5,2,6],lead:'bell',pad:'tri',amb:['highpass',1900,.6,.035],ev:['gust','ice','shimmer'],voice:[150,[720,1500,3100],.35,'hurle']},
 {n:'Nyx',root:57,mode:'lyd',bpm:80,     prog:[0,1,0,4],lead:'sine',pad:'sine',amb:['bandpass',2800,1.4,.022],ev:['chirp','drip','shimmer'],voice:[210,[520,1700,3300],.7,'siffle']},
 {n:'Solara',root:48,mode:'phr',bpm:96,  prog:[0,1,0,6],lead:'saw', pad:'saw',amb:['bandpass',650,.7,.07], ev:['rumble','bubble','creak'],voice:[85,[480,1000,2300],.8,'rugit']},
 {n:'Abyssia',root:47,mode:'loc',bpm:66, prog:[0,1,4,1],lead:'sine',pad:'sine',amb:['bandpass',420,1.1,.06],ev:['void','creak','tick'],voice:[70,[420,900,2100],.5,'grave']},
 {n:'Aquaris',root:55,mode:'mix',bpm:90, prog:[0,6,3,4],lead:'pluck',pad:'tri',amb:['lowpass',900,.6,.05], ev:['wave','drip','chirp'],voice:[160,[650,1300,2700],.4,'claque']},
 {n:'Sylvane',root:50,mode:'aeo',bpm:100,prog:[0,5,6,4],lead:'pluck',pad:'tri',amb:['bandpass',1500,.5,.03],ev:['chirp','leaf','drip'],voice:[120,[560,1250,2600],.6,'siffle']},
 {n:'Cristallia',root:52,mode:'ion',bpm:84,prog:[0,4,5,3],lead:'bell',pad:'sine',amb:['highpass',3200,.5,.02],ev:['shimmer','ice','tick'],voice:[180,[800,1900,3600],.25,'tinte']},
 {n:'Tempestia',root:53,mode:'aeo',bpm:108,prog:[0,5,6,4],lead:'saw', pad:'saw',amb:['bandpass',1200,.4,.06],ev:['thunder','rain','gust'],voice:[95,[600,1400,2900],.9,'grésille']},
 {n:'Kronos',root:58,mode:'mix',bpm:92,  prog:[0,6,4,0],lead:'tri', pad:'saw',amb:['bandpass',380,1.4,.045],ev:['tick','void','shimmer'],voice:[135,[700,1450,3000],.45,'cliquette']}
];
const SHIP={root:50,mode:'dor',bpm:72,prog:[0,3,5,4],lead:'sine',pad:'tri',amb:['bandpass',340,1.1,.05],ev:['hum','tick'],voice:TH[0].voice};

/* ---------- écriture musicale (corrigée après audit, Rév. 100) ----------
   • Abyssia passe du locrien (tonique diminuée, instable) au mineur harmonique (sombre mais avec un vrai « chez soi »).
   • Période de 8 mesures : A (4 accords) + B (4 accords contrastés) au lieu d'une boucle de 4 mesures.
   • Mélodie écrite par règles : notes de l'accord sur les temps forts, mouvement conjoint entre, saut suivi d'un pas
     en sens inverse, phrase en arche, demi-cadence mesure 4, cadence parfaite mesure 8, répétition de la mesure 1
     (mémorisable).
   • Nappe : conduite des voix (notes communes gardées, autres voix au plus proche) au lieu d'accords plaqués qui sautent. */
MODES.hmin=[0,2,3,5,7,8,11];
TH[4].mode='hmin';
const PROG={'Kepra-7':[[0,6,3,0],[2,3,6,4]],'Vortha':[[0,5,2,6],[3,0,5,6]],'Nyx':[[0,1,0,1],[5,2,1,4]],'Solara':[[0,1,0,6],[5,1,3,6]],
 'Abyssia':[[0,5,3,4],[5,3,0,4]],'Aquaris':[[0,6,3,0],[4,6,3,6]],'Sylvane':[[0,5,6,4],[3,5,6,6]],'Cristallia':[[0,4,5,3],[3,0,3,4]],
 'Tempestia':[[0,5,6,4],[5,6,0,6]],'Kronos':[[0,6,3,0],[4,3,6,4]]};
SHIP.n='vaisseau';PROG.vaisseau=[[0,3,0,3],[6,3,2,4]];
function triad(th,deg){const sc=MODES[th.mode];return [0,2,4].map(k=>{const d=deg+k;return th.root+sc[d%7]+12*Math.floor(d/7);});}
function voiceLead(prev,pcs){ // place 3 classes de hauteur dans [55,76] au plus près de la voix précédente
 // v69 : même parcours et même choix qu'avant, sans fabriquer de texte à chaque essai (classes comparées par comptage)
 const want=new Array(12).fill(0);for(const x of pcs)want[((x%12)+12)%12]++;const got=new Array(12);
 let best=null,bc=1e9;
 for(let a=55;a<=76;a++)for(let b=a+1;b<=76;b++)for(let c=b+1;c<=Math.min(76,a+12);c++){
  got.fill(0);got[a%12]++;got[b%12]++;got[c%12]++;let ok=true;for(let i=0;i<12;i++)if(got[i]!==want[i]){ok=false;break;}if(!ok)continue;
  const cost=prev?Math.abs(a-prev[0])+Math.abs(b-prev[1])+Math.abs(c-prev[2]):Math.abs((a+c)/2-64);if(cost<bc){bc=cost;best=[a,b,c];}}
 return best||pcs.map(x=>x+12);}
function compose(th,salt){
 const sc=MODES[th.mode],pr=PROG[th.n]||PROG.vaisseau;th.prog8=pr[0].concat(pr[1]);
 th.chords=th.prog8.map(g=>triad(th,g));
 // voicings conduits (deux passages pour boucler proprement de la mesure 8 à la mesure 1)
 let v=null;for(let k=0;k<2;k++){th.voic=[];for(const ch of th.chords){v=voiceLead(v,ch);th.voic.push(v);}}
 // basse : fondamentale, au plus près de la précédente, entre 43 et 55
 let bp=th.root<46?th.root+12:th.root;th.bass=th.chords.map(ch=>{let best=null,bd=99;for(let m=43;m<=55;m++)if((m-ch[0])%12===0&&Math.abs(m-bp)<bd){bd=Math.abs(m-bp);best=m;}bp=best;return best;});
 // mélodie
 let s=(0x2545F491+salt*9973)>>>0;const r=()=>{s=(Math.imul(s,1103515245)+12345)>>>0;return s/4294967296;};
 const base=th.root+12,D2M=d=>base+sc[((d%7)+7)%7]+12*Math.floor(d/7);
 const ctDeg=b=>{const g=th.prog8[b];return [g,g+2,g+4].map(x=>((x%7)+7)%7);};
 const isCT=(d,b)=>ctDeg(b).includes(((d%7)+7)%7);
 const RHY=[[0,4,6,8,12],[0,3,6,8,12,14],[0,6,8,10,12],[0,2,4,8,12],[0,4,8,10,12,14],[0,6,8,14],[0,4,8,12],[0,2,6,8,12]];
 const pick=()=>RHY[Math.floor(r()*RHY.length)];
 const rA=pick(),rA2=pick(),rB=pick(),rB2=pick(),CAD=[0,4,8],LO=-1,HI=9;
 const near=(b,from,bias)=>{let best=from,bd=99;for(let d=LO;d<=HI;d++){if(!isCT(d,b))continue;const dd=Math.abs(d-from)+(bias&&d!==from&&Math.sign(d-from)!==bias?.6:0);if(dd<bd){bd=dd;best=d;}}return best;};
 const notes=[];let prev=near(0,2+Math.floor(r()*3),0);const start=prev;
 function bar(b,rh,bias,end){
  rh.forEach((st,i)=>{const strong=st%8===0,last=i===rh.length-1;let d;
   if(end&&last)d=end==='full'?near(b,prev>3.5?7:0,0):near(b,prev,0);
   else if(strong)d=near(b,prev+bias,bias);
   else{const nx=rh[i+1],tg=(nx!==undefined&&nx%8===0)?near(b,prev+bias,bias):prev+bias;d=prev+(tg>prev?1:tg<prev?-1:(r()<.5?1:-1));}
   const n1=notes[notes.length-1],n2=notes[notes.length-2];
   if(!strong&&n1&&n2&&Math.abs(n1.d-n2.d)>=3&&Math.sign(d-n1.d)===Math.sign(n1.d-n2.d))d=n1.d-Math.sign(n1.d-n2.d); // saut => pas en sens inverse
   d=clamp(d,LO,HI);notes.push({bar:b,st,d,len:(last?16:rh[i+1])-st,acc:strong?1:.72+.12*r()});prev=d;});}
 bar(0,rA,1);bar(1,rA2,1);prev=start;bar(2,rA,1);bar(3,CAD,-1,'half');
 prev=Math.min(HI-2,prev+2);bar(4,rB,1);bar(5,rB2,-1);prev=start;bar(6,rA,-1);bar(7,CAD,-1,'full');
 th.mel=notes.map(n=>({bar:n.bar,st:n.st,m:D2M(n.d),len:n.len,acc:n.acc}));
}
TH.forEach((t,i)=>compose(t,i+1));compose(SHIP,77);

/* ---------- état du moteur ---------- */
const E={ok:false,c:null,bus:{},buf:{},lay:{},th:null,thKey:'',I:0,It:0,sec:'explore',secWant:'explore',bpm:80,step:0,bar:0,next:0,
 breath:0,calmBars:0,lastMons:0,lastDead:0,lastHp:null,bossWas:false,bossDead:false,lostWas:false,modeWas:'',teleWas:false,
 combo:0,comboT:0,lootN:0,lootT:0,stepN:0,ambNext:0,ambOn:false,victoryT:0,lastAlarm:0,errors:0};

function ctxOK(){return !!(AU.ctx&&AU.ctx.state==='running'&&!document.hidden);}
function now(){return AU.ctx.currentTime;}
function musOK(){return ctxOK()&&META.set&&META.set.music>0;}
function sfxOK(){return ctxOK()&&META.set&&META.set.sfx>0;}

/* ---------- tampons pré-calculés (une seule fois, petits) ---------- */
function mkBuf(sec,fn){const c=AU.ctx,n=Math.floor(c.sampleRate*sec),b=c.createBuffer(1,n,c.sampleRate),d=b.getChannelData(0);fn(d,c.sampleRate,n);return b;}
function buildBuffers(){
 E.buf.noise=mkBuf(3,(d,sr,n)=>{for(let i=0;i<n;i++)d[i]=rnd()*2-1;}); // boucle de bruit (ambiances)
 E.buf.kick=mkBuf(.32,(d,sr,n)=>{let ph=0;for(let i=0;i<n;i++){const t=i/sr,f=118+190*Math.exp(-t*24);ph+=f/sr;d[i]=Math.tanh(3*Math.sin(2*Math.PI*ph))*Math.exp(-t*10)+(rnd()*2-1)*.5*Math.exp(-t*120);}});
 E.buf.snare=mkBuf(.22,(d,sr,n)=>{let lp=0;for(let i=0;i<n;i++){const t=i/sr,w=rnd()*2-1;lp+=.55*(w-lp);d[i]=((w-lp)*.8+.45*Math.sin(2*Math.PI*200*t))*Math.exp(-t*18);}});
 E.buf.hat=mkBuf(.06,(d,sr,n)=>{let p=0;for(let i=0;i<n;i++){const w=rnd()*2-1;d[i]=(w-p)*Math.exp(-i/sr*70);p=w;}});
 E.buf.thump=mkBuf(.25,(d,sr,n)=>{let ph=0;for(let i=0;i<n;i++){const t=i/sr;ph+=(130-60*t)/sr;d[i]=(Math.sin(2*Math.PI*ph)+.5*Math.sin(4*Math.PI*ph))*Math.exp(-t*22);}});
}

/* ---------- graphe : bus et couches ---------- */
function build(){
 const c=AU.ctx;if(!c||E.ok)return;
 try{
  buildBuffers();
  // couches musicales -> AU.mus (curseur musique, ducking, filtre d'ambiance)
  E.bus.mhp=c.createBiquadFilter();E.bus.mhp.type='highpass';E.bus.mhp.frequency.value=90;E.bus.mhp.Q.value=.6;const mhp2=c.createBiquadFilter();mhp2.type='highpass';mhp2.frequency.value=90;mhp2.Q.value=.6;E.bus.mhp.connect(mhp2);E.bus.mg=c.createGain();E.bus.mg.gain.value=2.1;E.bus.eq=c.createBiquadFilter();E.bus.eq.type='peaking';E.bus.eq.frequency.value=2500;E.bus.eq.Q.value=.9;E.bus.eq.gain.value=0;mhp2.connect(E.bus.eq);E.bus.eq.connect(E.bus.mg);E.bus.mg.connect(AU.mus);/* creux à 2,5 kHz en combat : les coups et les cris passent devant *//* +3,5 dB : la musique calme reste audible sur haut-parleur */
  for(const k of ['pad','lead','bass','perc','drums','osti','boss','heart']){const g=c.createGain();g.gain.value=0;g.connect(E.bus.mhp);E.lay[k]=g;}
  // ambiance -> son propre gain -> AU.sfx (curseur effets) ; baissée pendant les alertes
  E.bus.ahp=c.createBiquadFilter();E.bus.ahp.type='highpass';E.bus.ahp.frequency.value=160;E.bus.ahp.Q.value=.7;E.bus.ahp.connect(AU.sfx);
  E.bus.amb=c.createGain();E.bus.amb.gain.value=0;E.bus.amb.connect(E.bus.ahp);
  // alertes et créatures : bus prioritaire
  E.bus.chp=c.createBiquadFilter();E.bus.chp.type='highpass';E.bus.chp.frequency.value=140;E.bus.chp.Q.value=.6;const chp2=c.createBiquadFilter();chp2.type='highpass';chp2.frequency.value=140;chp2.Q.value=.6;E.bus.chp.connect(chp2);chp2.connect(AU.sfx);/* 24 dB/oct : rien sous ~120 Hz, inaudible sur téléphone et source de saturation */
  E.bus.crit=c.createGain();E.bus.crit.gain.value=1;E.bus.crit.connect(E.bus.chp);
  // compresseur maître plus ferme : les crêtes ne dépassent plus -1 dB même quand tout s'empile
  try{if(AU.comp){AU.comp.threshold.value=-12;AU.comp.ratio.value=4;AU.comp.attack.value=.003;AU.comp.release.value=.25;AU.comp.knee.value=8;/* Rév.101 : -18/12:1 écrasait le combat (6 dB de compression en moyenne) */}}catch(e){}
  E.bus.crit.gain.value=.85;
  E.next=c.currentTime+.15;E.ok=true;
  setTimeout(()=>{try{reverb();}catch(e){}},300);
 }catch(e){E.ok=false;}
}

/* ---------- briques de synthèse ---------- */
// N179 : les voix de thème seules sont retirées au changement de lieu.
function themeTrack(source,nodes,music,t,g,end,dest){const v=AU.track(source,nodes,music);
 if(music&&dest!==E.lay.heart){v.themeStart=t;v.themeGain=g.gain;v.themeEnd=end;}return v;}
function retireTheme(){const c=AU.ctx;if(!c)return;const t=c.currentTime,fade=t+.18;
 for(const v of AU.voices){if(v.themeStart===undefined||v.themeRetired)continue;
  if(v.themeStart>t){let ok=true;for(const n of v.nodes)if(typeof n.stop==='function')try{n.stop(t);}catch(_){ok=false;}
   if(ok){v.themeRetired=true;AU.release(v);}continue;}
  if(v.themeEnd<=fade)continue;const g=v.themeGain;
  if(typeof g.cancelAndHoldAtTime!=='function')continue; // secours : laisser finir sans coupure sèche
  try{g.cancelAndHoldAtTime(t);g.linearRampToValueAtTime(0,fade);}catch(_){continue;}
  v.themeRetired=true;for(const n of v.nodes)if(typeof n.stop==='function')try{n.stop(fade);}catch(_){}
 }}

function osc(type,f,t0,dur,vol,dest,opt){ // note simple : osc -> (filtre) -> gain -> (pan) -> dest
 if(!AU.allowed(opt&&opt.music?AU.mus:AU.sfx))return null;if(!budgetOK(opt||{},dest))return null;
 const c=AU.ctx,nodes=[];let o,v;
 try{o=c.createOscillator();nodes.push(o);o.type=type;o.frequency.setValueAtTime(f,t0);
  if(opt&&opt.glide)o.frequency.exponentialRampToValueAtTime(Math.max(20,opt.glide),t0+dur);
  if(opt&&opt.det)o.detune.value=opt.det;
  let last=o;
  if(opt&&opt.lp){const f2=c.createBiquadFilter();nodes.push(f2);f2.type='lowpass';f2.frequency.setValueAtTime(opt.lp,t0);if(opt.lpEnd)f2.frequency.exponentialRampToValueAtTime(opt.lpEnd,t0+dur);f2.Q.value=opt.q||.7;last.connect(f2);last=f2;}
  const g=c.createGain();nodes.push(g);const a=Math.min(opt&&opt.a!==undefined?opt.a:.008,dur*.5);
  g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(vol,t0+a);
  if(opt&&opt.sus){g.gain.setValueAtTime(vol,t0+dur-(opt.r||.2));g.gain.linearRampToValueAtTime(0,t0+dur);}
  else g.gain.exponentialRampToValueAtTime(.0001,t0+dur);
  last.connect(g);last=g;
  if(opt&&opt.pan&&c.createStereoPanner){const p=c.createStereoPanner();nodes.push(p);p.pan.value=clamp(opt.pan,-1,1);last.connect(p);last=p;}
  last.connect(dest);v=themeTrack(o,nodes,!!(opt&&opt.music),t0,g,t0+dur,dest);o.start(t0);o.stop(t0+dur+.05);return o;
 }catch(e){AU.abort(o,nodes,v);return null;}
}
function sample(buf,t0,vol,dest,opt){
 if(!buf||!AU.allowed(opt&&opt.music?AU.mus:AU.sfx))return null;if(!budgetOK(opt||{},dest))return null;
 const c=AU.ctx,nodes=[];let s,v;
 try{s=c.createBufferSource();nodes.push(s);s.buffer=buf;if(opt&&opt.rate)s.playbackRate.value=opt.rate;if(opt&&opt.loop){s.loop=true;}
  let last=s;
  if(opt&&opt.f){const f=c.createBiquadFilter();nodes.push(f);f.type=opt.ft||'bandpass';f.frequency.setValueAtTime(opt.f,t0);if(opt.fEnd)f.frequency.exponentialRampToValueAtTime(opt.fEnd,t0+(opt.dur||buf.duration));f.Q.value=opt.q||1;last.connect(f);last=f;}
  const g=c.createGain();nodes.push(g);
  if(opt&&opt.dur){const a=opt.a||.01;g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(vol,t0+a);g.gain.setTargetAtTime(0,t0+Math.max(a,opt.dur*(opt.hold||.4)),opt.dur*.25);}
  else g.gain.value=vol;
  last.connect(g);last=g;
  if(opt&&opt.pan&&c.createStereoPanner){const p=c.createStereoPanner();nodes.push(p);p.pan.value=clamp(opt.pan,-1,1);last.connect(p);last=p;}
  last.connect(dest);v=themeTrack(s,nodes,!!(opt&&opt.music),t0,g,t0+(opt&&opt.dur?Math.min(opt.dur*1.6+.1,opt.loop?Infinity:buf.duration/(opt.rate||1)):buf.duration/((opt&&opt.rate)||1)),dest);
  if(opt&&opt.loop)s.start(t0,rr(0,buf.duration*.9));else s.start(t0);
  if(opt&&opt.dur)s.stop(t0+opt.dur*1.6+.1);
  return s;
 }catch(e){AU.abort(s,nodes,v);return null;}
}

/* ---------- lecture de l'état du jeu (lecture seule) ---------- */
function G(){ // instantané minimal, jamais d'écriture
 const o={mode:'menu',planet:0,inRun:false,alive:0,garde:0,mons:0,dead:0,near:99,boss:false,bossDead:false,tele:false,hp:null,hpMax:null,deep:0,lost:false};
 try{o.mode=typeof mode==='string'?mode:'menu';o.planet=(S&&Number.isFinite(S.planet))?Math.max(0,Math.min(TH.length-1,S.planet)):0;
  if(o.mode==='run'&&typeof run!=='undefined'&&run&&!run.done){o.inRun=true;o.deep=run.deep||0;o.lost=!!run.lost;
   const ms=Array.isArray(run.mons)?run.mons:[];o.mons=ms.length;
   for(const m of ms){if(m.dead)o.dead++;else{o.alive++;const d=Math.hypot((m.x||0)-player.x,(m.y||0)-player.y);if(d<o.near)o.near=d;}}
   /* Rév.232 (v77) : un gardien de la v76 (run.ents) qui annonce sa charge, charge ou recharge compte comme une créature éveillée */
   const es=Array.isArray(run.ents)?run.ents:[];for(const e of es){if(!e||e.mort||e.t!=='gardien'||!(e.etat==='annonce'||e.etat==='charge'||e.etat==='recharge'))continue;o.garde++;o.alive++;const d=Math.hypot((e.x||0)-player.x,(e.y||0)-player.y);if(d<o.near)o.near=d;}
   if(run.boss){o.boss=!run.boss.dead;o.bossDead=!!run.boss.dead;o.bossPh=run.boss.phase|0;o.bossV70=!!run.boss.v70;}o.tele=!!run.tele;
   if(Number.isFinite(run.hp))o.hp=run.hp;if(Number.isFinite(run.hpMax))o.hpMax=run.hpMax;}
 }catch(e){}
 return o;}

/* intensité 0..1 : calme < .3 < tension < .55 < danger < .8 < boss */
function intensity(g){
 if(!g.inRun)return g.mode==='hub'?.06:.04;
 let I=.16+Math.min(.12,g.deep*.06);
 if(g.alive){I=Math.max(I,.52+.26*clamp(1-g.near/9,0,1))+.05*Math.min(3,g.alive-1);}
 if(g.boss)I=Math.max(I,.84);if(g.tele)I=1;
 if(g.hp!==null&&g.hpMax>1&&g.hp<=1)I=Math.min(1,I+.08);
 if(E.victoryT>0)I=Math.min(I,.12);
 return clamp(I,0,1);}

/* ---------- musique ---------- */
function layerTargets(){
 const I=E.I,boss=E.g&&E.g.boss,low=E.g&&E.g.hp!==null&&E.g.hpMax>1&&E.g.hp<=1;
 if(E.hushT&&now()<E.hushT)return {pad:0,lead:0,bass:0,perc:0,drums:0,osti:0,boss:0,heart:0};
 if(PST.on)return {pad:0,lead:0,bass:0,perc:0,drums:0,osti:0,boss:0,heart:low?1:0}; /* la piste du Cœur remplace la synthèse */
 return {pad:.9-.35*I,lead:I<.62?.9-.55*I:0,/* pas de mélodie en plein combat : elle se battait avec les effets */bass:I>.24?Math.min(1,(I-.24)*3):0,perc:I>.42?Math.min(1,(I-.42)*4):0,
  drums:I>.6?Math.min(1,(I-.6)*5):0,osti:I>.7?Math.min(1,(I-.7)*5):0,boss:boss?1:0,heart:low?1:0};}
function applyLayers(){const t=now(),tg=layerTargets();E.tg=tg;try{if(E.bus.eq)E.bus.eq.gain.setTargetAtTime(E.I>.5?-5:0,t,.6);}catch(e){}for(const k in E.lay){try{E.lay[k].gain.setTargetAtTime(tg[k],t,k==='drums'||k==='osti'?.35:.9);}catch(e){}}}
function on(k){return E.tg&&E.tg[k]>.01;}
/* espace : écho stéréo calé sur le tempo (3/16 à gauche, 1/4 à droite), filtré, peu coûteux */
function space(){if(E.bus.sp)return E.bus.sp;const c=AU.ctx;try{
 const inp=c.createGain(),hp=c.createBiquadFilter(),lp=c.createBiquadFilter(),dl=c.createDelay(1),dr=c.createDelay(1),fl=c.createGain(),fr=c.createGain(),pl=c.createStereoPanner(),pr=c.createStereoPanner(),out=c.createGain();
 hp.type='highpass';hp.frequency.value=300;lp.type='lowpass';lp.frequency.value=2600;inp.connect(hp);hp.connect(lp);lp.connect(dl);lp.connect(dr);
 dl.connect(fl);fl.connect(dl);dr.connect(fr);fr.connect(dr);fl.gain.value=fr.gain.value=.3;pl.pan.value=-.7;pr.pan.value=.7;dl.connect(pl);dr.connect(pr);pl.connect(out);pr.connect(out);out.gain.value=.33;out.connect(E.bus.mhp);
 E.bus.sp=inp;E.bus.spL=dl;E.bus.spR=dr;}catch(e){E.bus.sp=null;}return E.bus.sp;}
function spaceTempo(){try{if(!E.bus.spL)return;const b=60/E.bpm,t=now();E.bus.spL.delayTime.setTargetAtTime(Math.min(.95,b*.75),t,.2);E.bus.spR.delayTime.setTargetAtTime(Math.min(.95,b),t,.2);}catch(e){}}
/* voix synthétiques : deux oscillateurs désaccordés, filtre à enveloppe, vibrato retardé sur les notes longues */
function synth(o){ // {f,t,dur,vol,dest,types:[a,b],det,lp,lpPeak,a,r,vib,pan,send}
 if(!AU.allowed(AU.mus)||!budgetOK({music:1,prio:o.prio}))return;const c=AU.ctx,nodes=[],srcs=[];let v;
 try{const f=c.createBiquadFilter();nodes.push(f);f.type='lowpass';f.Q.value=.8;
  f.frequency.setValueAtTime(o.lp,o.t);if(o.lpPeak){f.frequency.linearRampToValueAtTime(o.lpPeak,o.t+Math.min(.08,o.dur*.3));f.frequency.setTargetAtTime(o.lp,o.t+.08,o.dur*.4);}
  const g=c.createGain();nodes.push(g);const A=Math.min(o.a,o.dur*.5),R=Math.min(o.r,o.dur*.6);
  const H=Math.max(A,o.dur-R),S=o.vol*(o.sus||.85);g.gain.setValueAtTime(0,o.t);if(H>A){g.gain.linearRampToValueAtTime(o.vol,o.t+A);g.gain.setValueAtTime(o.vol,o.t+Math.max(A,H-.012));g.gain.linearRampToValueAtTime(S,o.t+H);}else g.gain.linearRampToValueAtTime(S,o.t+A);g.gain.linearRampToValueAtTime(0,o.t+o.dur);
  let vib=null;if(o.vib&&o.dur>.35){vib=c.createOscillator();const vg=c.createGain();nodes.push(vib,vg);vib.frequency.value=5.2;vg.gain.setValueAtTime(0,o.t);vg.gain.linearRampToValueAtTime(o.f*.0045,o.t+Math.min(.5,o.dur*.6));vib.connect(vg);srcs.push([vib,vg]);}
  o.types.forEach((ty,i)=>{const x=c.createOscillator();nodes.push(x);x.type=ty;x.frequency.setValueAtTime(o.f,o.t);x.detune.value=(i?1:-1)*(o.det||0);if(vib)srcs[0][1].connect(x.frequency);
   const xg=c.createGain();nodes.push(xg);xg.gain.value=i?.6:1;x.connect(xg);xg.connect(f);x.start(o.t);x.stop(o.t+o.dur+.05);if(i===0)v=themeTrack(x,nodes,true,o.t,g,o.t+o.dur,o.dest);});
  f.connect(g);let last=g;if(o.pan&&c.createStereoPanner){const p=c.createStereoPanner();nodes.push(p);p.pan.value=clamp(o.pan,-1,1);g.connect(p);last=p;}
  last.connect(o.dest);if(o.send){const sp=space();if(sp){const sg=c.createGain();nodes.push(sg);sg.gain.value=o.send;last.connect(sg);sg.connect(sp);}}
  if(vib){vib.start(o.t);vib.stop(o.t+o.dur+.05);}
 }catch(e){for(const n of nodes)if(typeof n.stop==='function')try{n.stop();}catch(_){}if(v)AU.release(v);else for(const n of nodes)try{n.disconnect();}catch(_){}}}
/* ---------- instruments échantillonnés (Rév. 102) ----------
   Les grands jeux mobiles (Alto's Odyssey, Monument Valley, Candy Crush) sonnent « vrai » grâce à de vrais timbres :
   piano, cordes, cloches, harpe, réverbération longue. Les oscillateurs seuls sonnaient « standard ».
   Source : FluidR3_GM (Frank Wen, via gleitz/midi-js-soundfonts) — CC BY 3.0 : crédit obligatoire (voir son/inst/CREDITS.txt).
   Un fichier Ogg Opus par instrument (une note par case), ~1 Mo en tout, chargé à la demande, déchargé quand on change
   de planète. Tant qu'un instrument n'est pas chargé, la synthèse prend le relais (jamais de silence). */
const IMETA={"acoustic_grand_piano":{"n":[48,51,54,57,60,63,66,69,72,75,78,81,84],"s":2.2},"celesta":{"n":[60,63,66,69,72,75,78,81,84],"s":1.8},"orchestral_harp":{"n":[48,54,60,63,66,69,72,78],"s":2.0},"kalimba":{"n":[60,63,66,69,72,75,78,81,84],"s":1.4},"marimba":{"n":[48,51,54,57,60,63,66,69,72,75,78],"s":1.2},"string_ensemble_1":{"n":[48,54,60,66,72],"s":3.2},"choir_aahs":{"n":[48,54,60,66,72],"s":3.2},"flute":{"n":[60,63,66,69,72,75,78,81,84],"s":2.4},"french_horn":{"n":[48,51,54,57,60,63,66],"s":2.4},"cello":{"n":[36,39,42,45,48,51,54,57,60],"s":2.4},"pizzicato_strings":{"n":[48,54,60,66,72],"s":1.0},"timpani":{"n":[36,43,48],"s":2.0}};
const IBASE=(()=>{try{const sc=document.currentScript&&document.currentScript.src;return sc?sc.replace(/[^\/?#]+([?#].*)?$/,'')+'inst/':'son/inst/';}catch(e){return 'son/inst/';}})();
const INST={buf:{},busy:{},fail:{},keep:new Set(['celesta','orchestral_harp']),last:{}};
/* Mémoire (Rév. 104) : Web Audio stocke l'audio décodé en flottants 32 bits à la fréquence du contexte (souvent 48 kHz).
   On décode dans un OfflineAudioContext à fréquence réduite : 32 kHz pour les instruments brillants, 24 kHz pour les sombres
   (cordes, chœur, pizzicati, timbales, violoncelle, cor) — l'AudioBufferSourceNode rééchantillonne à la lecture.
   Gain : -33 % à -50 % de mémoire. Le haut-parleur d'un téléphone ne rend presque rien au-dessus de 12-16 kHz. */
const IRATE={string_ensemble_1:24000,choir_aahs:24000,pizzicato_strings:24000,timpani:24000,cello:24000,french_horn:24000};
INST.want=new Set();
// N81: only the existing director pumps this bounded optional loader.
const IJOBS=new Map(), IRETRY=new Map(), ILIMIT=2, ITIMEOUT=12000;
function iWanted(n){const v=META.set;return (!v||v.music>0)&&(INST.want.has(n)||INST.keep.has(n))||!!(v&&v.sfx>0&&INST.keep.has(n));}
function iAllowed(){try{return ctxOK()&&(!META.set||META.set.music>0||META.set.sfx>0)&&
 (typeof CM_COORD==='undefined'||!CM_COORD||typeof CM_COORD.canOptional!=='function'||CM_COORD.canOptional('F'));}catch(_){return false;}}
function decodeAt(a,rate,c0){return new Promise((ok,ko)=>{let ctx=null;try{const O=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(O&&rate&&rate<c0.sampleRate)ctx=new O(1,1,rate);}catch(e){ctx=null;}
 const c=ctx||c0;try{const p=c.decodeAudioData(a,ok,ko);if(p&&p.then)p.then(ok,ko);}catch(e){ko(e);}});}
function iCancel(j){j.cancelled=true;if(j.phase==='fetch'&&j.controller)try{j.controller.abort();}catch(_){}}
function iLive(j){return !j.cancelled&&AU.ctx===j.ctx&&j.ctx.state!=='closed'&&iWanted(j.n);}
function instLoad(n){if(!Object.prototype.hasOwnProperty.call(IMETA,n)||!iWanted(n)||INST.buf[n]||IJOBS.has(n)||IJOBS.size>=ILIMIT||!iAllowed())return;
 const t=performance.now(),retry=IRETRY.get(n);if(retry&&(retry.count>=3||retry.at>t))return;
 const j={n,ctx:AU.ctx,t,phase:'fetch',cancelled:false,timeout:false,controller:typeof AbortController==='function'?new AbortController():null};IJOBS.set(n,j);INST.busy[n]=1;
 // Promise boundary also catches a synchronous fetch failure.
 Promise.resolve().then(()=>{if(!iLive(j)||!iAllowed())return null;return fetch(IBASE+n+'.ogg',j.controller?{signal:j.controller.signal}:undefined);})
 .then(r=>{if(!r||!iLive(j))return null;if(!r.ok)throw Error('HTTP '+r.status);return r.arrayBuffer();})
 .then(a=>{if(!a||!iLive(j)||!iAllowed())return null;j.phase='decode';const rate=IRATE[n]||32000;
   // decodeAudioData may detach its input. Preserve the fallback buffer.
   return decodeAt(a.slice(0),rate,j.ctx).catch(e=>{if(!iLive(j)||!iAllowed())return null;return decodeAt(a,0,j.ctx);});})
 .then(b=>{if(b&&iLive(j)){INST.buf[n]=b;IRETRY.delete(n);delete INST.fail[n];}})
 .catch(()=>{if((!j.cancelled||j.timeout)&&iWanted(n)&&AU.ctx===j.ctx){const count=(IRETRY.get(n)?.count||0)+1;IRETRY.set(n,{count,at:performance.now()+1000*Math.pow(2,count-1)});INST.fail[n]=count;}})
 .finally(()=>{if(IJOBS.get(n)===j){IJOBS.delete(n);INST.busy[n]=0;}});
}
function instPump(){const t=performance.now();for(const j of IJOBS.values()){
 if(!iWanted(j.n)||AU.ctx!==j.ctx||j.ctx.state==='closed')iCancel(j);
 else if(j.phase==='fetch'&&!j.cancelled&&j.controller&&t-j.t>=ITIMEOUT){j.timeout=true;iCancel(j);}}
 if(!iAllowed()||IJOBS.size>=ILIMIT)return;
 for(const n of INST.want){if(IJOBS.size>=ILIMIT)break;instLoad(n);}}
/* v76 (fluidité du son) : un instrument qui n'est plus voulu n'est plus jeté tout de suite. Il reste dans une réserve
   (48 Mio, 24 Mio sur petit téléphone), les plus anciens partent en premier. Avant, chaque sortie redécodait 6 instruments
   (18,4 Mo) et chaque Cœur 11 (30,8 Mo), Rév. 200. La réserve est vidée quand la page passe en arrière-plan, et quand
   musique et effets sont coupés. Recherche : un même AudioBuffer peut être rejoué autant de fois qu'on veut (web.dev, Fieldrunners). */
INST.idle={};
function instBudget(){const v=META.set;if(v&&!(v.music>0)&&!(v.sfx>0))return 0;try{if(document.hidden)return 0;}catch(_){}return ((navigator.hardwareConcurrency||8)<=4||(navigator.deviceMemory||8)<=3?24:48)*1048576;}
function instTrim(){const t=performance.now(),idle=[];for(const n in INST.buf){if(iWanted(n)){delete INST.idle[n];continue;}if(!INST.idle[n])INST.idle[n]=t;idle.push(n);}
 idle.sort((a,b)=>INST.idle[b]-INST.idle[a]);let mem=0;const lim=instBudget();
 for(const n of idle){const x=INST.buf[n],sz=x?x.length*x.numberOfChannels*4:0;if(x&&mem+sz<=lim){mem+=sz;continue;}delete INST.buf[n];delete INST.idle[n];}}
try{document.addEventListener('visibilitychange',()=>{try{if(document.hidden)instTrim();}catch(_){}});}catch(_){}
function instWant(list){const prev=INST.want;INST.want=new Set(list);for(const n of INST.want)if(!prev.has(n)){IRETRY.delete(n);delete INST.fail[n];}
 instTrim();
 if(Object.keys(INST.last).length>300)INST.last={};instPump();}
// Network recovery grants a fresh retry budget, without starting a second scheduler.
try{window.addEventListener('online',()=>{IRETRY.clear();INST.fail={};});}catch(_){}
function instMem(){let b=0;for(const n in INST.buf){const x=INST.buf[n];b+=x.length*x.numberOfChannels*4;}return b;}
// joue la note m (MIDI) ; renvoie false si l'instrument n'est pas prêt
/* Rév. 105 — budget de voix : sur téléphone, les sources simultanées coûtent cher (gêne vers 20-30 sur un milieu de gamme,
   10-15 sur un petit téléphone). Budget musical adapté à l'appareil ; mélodie et basse passent avant nappe et décor. */
const LOWEND=(()=>{try{return (navigator.hardwareConcurrency||8)<=4||(navigator.deviceMemory||8)<=3;}catch(e){return false;}})();
const MUS_CAP=LOWEND?14:24;
function musVoices(){let n=0;for(const v of AU.voices)if(v.music)n++;return n;}
const SFX_CAP=LOWEND?22:24;
function sfxLimit(priority){return priority===2?32:priority===1?28:SFX_CAP;}
function budgetOK(o,dest){if(!o||!o.music){const cap=sfxLimit(E.bus.crit&&dest===E.bus.crit?(o&&o.alert?2:1):0),ok=AU.sfxCount()<cap;if(!ok)E.skip=(E.skip||0)+1;return ok;}const n=musVoices(),pr=o.prio===undefined?3:o.prio,ok=n<MUS_CAP-(pr<1?4:0)||(pr>=3&&n<MUS_CAP+6);if(!ok)E.skip=(E.skip||0)+1;return ok;}
const STRIP={};
function strip(n,dest,pan,rv){const k=n+'|'+(dest&&dest.__id||(dest.__id=++STRIP.__n||(STRIP.__n=1)))+'|'+Math.round(pan*4);if(STRIP[k])return STRIP[k];
 const c=AU.ctx,inp=c.createGain();let last=inp;if(c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=Math.round(pan*4)/4;inp.connect(p);last=p;}
 last.connect(dest);if(rv>0){const r=reverb();if(r){const sg=c.createGain();sg.gain.value=rv;last.connect(sg);sg.connect(r);}else E.stripNoRev=1;}
 return STRIP[k]=inp;}
function stripsReset(){for(const k in STRIP)if(k!=='__n')delete STRIP[k];}
function inst(n,m,t,dur,vol,dest,o){const b=INST.buf[n],M=IMETA[n];if(!b||!M)return false;
 if(!AU.allowed(o&&o.music?AU.mus:AU.sfx))return true;o=o||{};if(!budgetOK(o,dest))return true;
 // échantillon le plus proche ; si la même note revient vite, on alterne avec le voisin (anti « mitraillette »)
 let k=0,j=-1,d0=Infinity,d1=Infinity;for(let i=0;i<M.n.length;i++){const x=M.n[i],d=Math.abs(m-x)+(m>=x?0:.25);if(d<d0){j=k;d1=d0;k=i;d0=d;}else if(d<d1){j=i;d1=d;}}
 const key=n+':'+m,last=INST.last[key];if(last&&t-last.t<1.2&&j>=0&&d1<=3.5&&last.k===k)k=j;INST.last[key]={t,k};
 const S=ISEAT[n]||[0,.3,1],vel=o.vel===undefined?.8:o.vel;
 const rate=Math.pow(2,(m-M.n[k])/12)*Math.pow(2,rr(-5,5)/1200),rel=o.rel||.35,len=Math.min(M.s-.03,(dur+rel)*rate),c=AU.ctx,nodes=[];let src,v;
 vol*=rr(.9,1.06);t+=rr(0,.004);
 try{src=c.createBufferSource();nodes.push(src);src.buffer=b;src.playbackRate.value=rate;
  // plus on joue fort, plus c'est brillant (comme un vrai instrument) ; les instruments du fond sont plus sombres
  const f=c.createBiquadFilter();nodes.push(f);f.type='lowpass';f.Q.value=.5;f.frequency.value=Math.min(16000,(1800+11000*vel*vel)*S[2]);
  const g=c.createGain();nodes.push(g);const a=o.a||.004,end=t+len/rate;
  g.gain.setValueAtTime(0,t);
  if(o.swell){g.gain.linearRampToValueAtTime(vol*.7,t+a);g.gain.linearRampToValueAtTime(vol,t+Math.max(a+.05,dur*.5));}else g.gain.linearRampToValueAtTime(vol,t+a);
  if(end-rel>t+a){g.gain.setValueAtTime(o.swell?vol*.92:vol,Math.max(t+a+.06,Math.min(t+dur,end-rel)));}g.gain.linearRampToValueAtTime(0,end);
  src.connect(f);f.connect(g);const pan=clamp((o.pan||0)*.8+S[0],-.85,.85),rv=(o.rev===undefined?S[1]:o.rev*(S[1]/.3));
  g.connect(strip(n,dest,pan,Math.round(rv*20)/20));
  v=themeTrack(src,nodes,!!o.music,t,g,end,dest);src.start(t,k*M.s,len);src.stop(end+.05);return true;
 }catch(e){AU.abort(src,nodes,v);return true;}}
/* réverbération à convolution : réponse impulsionnelle générée (2,2 s, stéréo décorrélée, aigus qui s'éteignent vite) */
function reverb(){if(E.bus.rv!==undefined)return E.bus.rv;if(!META.set||META.set.music<=0){E.rvMuted=1;return null;}E.rvMuted=0;if(!E.rvAsk){E.rvAsk=1;setTimeout(buildReverb,1200);}return null;}
/* v2.3.0 — la réverbération ne bloque plus le jeu (défaut mesuré par ChatGPT, NEXUS 55, confirmé : calcul 53 ms + pose 67 ms
   d'un seul bloc sur un processeur ralenti 4 fois, en pleine sortie si le joueur part vite).
   1. Le CALCUL de la réponse impulsionnelle se fait dans un Worker (hors du fil principal). Secours sans Worker : par petites tranches.
      Le résultat est identique à l'ancien au bit près : même générateur, même graine de départ, et la suite aléatoire commune
      est avancée d'autant de tirages qu'avant (saut exact), donc la musique qui suit ne change pas.
   2. La POSE (créer le convolueur et lui donner la réponse) reste un seul bloc de quelques dizaines de ms : c'est le navigateur
      qui prépare la convolution sur le fil principal, on ne peut pas la découper. Elle n'a donc JAMAIS lieu pendant une sortie
      en cours : elle attend le hub, le menu, la pause ou la fin de la sortie. En attendant, le son reste sec, comme pendant la
      première seconde et demie auparavant. */
function lcgSaute(x,n){let mul=1664525,add=1013904223;x>>>=0;while(n>0){if(n&1)x=(Math.imul(mul,x)+add)>>>0;add=(Math.imul(mul,add)+add)>>>0;mul=Math.imul(mul,mul)>>>0;n=Math.floor(n/2);}return x;}
/* le calcul, écrit une seule fois : sert tel quel au Worker (son texte) et au secours par tranches */
function irTranche(st,max){const sr=st.sr,len=st.len;let s=st.s,lp=st.lp,i=st.i,n=0;
  while(st.ch<2&&n<max){const d=st.out[st.ch],fin=Math.min(len,i+(max-n));n+=fin-i;
    for(;i<fin;i++){const t=i/sr;s=(Math.imul(s,1664525)+1013904223)>>>0;const w=s/4294967296*2-1,k=.35+.6*Math.exp(-t*3);lp+=k*(w-lp);d[i]=(i<sr*.012?0:lp)*Math.exp(-t*2.9);}
    if(i===len){st.ch++;i=0;lp=0;}}
  st.s=s;st.lp=lp;st.i=i;return st.ch>=2;}
function irEtat(sr,len,s0){return {sr,len,s:s0>>>0,lp:0,i:0,ch:0,out:[new Float32Array(len),new Float32Array(len)]};}
const IR_WORKER='"use strict";'+irTranche.toString()+irEtat.toString()+'onmessage=function(e){var st=irEtat(e.data.sr,e.data.len,e.data.s0);irTranche(st,Infinity);postMessage({a:st.out[0],b:st.out[1]},[st.out[0].buffer,st.out[1].buffer]);};';
function sortieEnCours(){try{return typeof mode!=='undefined'&&mode==='run'&&typeof run!=='undefined'&&!!run&&!run.done&&!run.paused;}catch(e){return false;}}
function buildReverb(){if(E.bus.rv!==undefined||E.rvJob)return;if(!META.set||META.set.music<=0){E.rvAsk=0;E.rvMuted=1;return;}if(!AU.ctx||AU.ctx.state==='closed'||!E.bus.mhp){E.rvAsk=0;return;}let job;
  try{const c=AU.ctx,sr=c.sampleRate,len=Math.floor(sr*2.2);job=E.rvJob={c,sr,len,bus:E.bus,dest:E.bus.mhp,s0:seed,voie:'',attentes:0,t0:(typeof performance!=='undefined'?performance.now():0)};seed=lcgSaute(seed,2*len);}catch(e){E.bus.rv=null;return;}
  const valide=()=>E.rvJob===job&&AU.ctx===job.c&&job.c.state!=='closed'&&E.bus===job.bus&&E.bus.mhp===job.dest;
  const abandon=()=>{if(E.rvJob===job){E.rvJob=null;E.rvAsk=0;}};
  function pose(a,b){if(!valide()){abandon();return;}if(!META.set||META.set.music<=0){E.rvMuted=1;abandon();return;}
    if(sortieEnCours()||document.hidden||job.c.state!=='running'){job.attentes++;setTimeout(()=>pose(a,b),500);return;}
    const nodes=[];try{const c=job.c,ir=c.createBuffer(2,job.len,job.sr);ir.copyToChannel(a,0);ir.copyToChannel(b,1);
      const cv=c.createConvolver();nodes.push(cv);cv.buffer=ir;const hp=c.createBiquadFilter();nodes.push(hp);hp.type='highpass';hp.frequency.value=220;const g=c.createGain();nodes.push(g);g.gain.value=.55;
      const pd=c.createDelay(.1);nodes.push(pd);pd.delayTime.value=.025;hp.connect(pd);pd.connect(cv);cv.connect(g);if(E.stripNoRev){stripsReset();E.stripNoRev=0;}/* pré-délai 25 ms : son direct net, salle derrière */g.connect(job.dest);E.bus.rv=hp;
      E.rvInfo={voie:job.voie,attentes:job.attentes,ms:Math.round((typeof performance!=='undefined'?performance.now():0)-job.t0)};
    }catch(e){for(const x of nodes)try{x.disconnect();}catch(_){}if(valide())E.bus.rv=null;}
    if(E.rvJob===job)E.rvJob=null;}
  function tranches(){if(job.voie==='tranches')return;if(!valide()){abandon();return;}job.voie='tranches';let st;try{st=irEtat(job.sr,job.len,job.s0);}catch(e){if(valide())E.bus.rv=null;abandon();return;}
    (function suite(){if(!valide()){abandon();return;}try{if(irTranche(st,4096))pose(st.out[0],st.out[1]);else setTimeout(suite,0);}catch(e){if(valide())E.bus.rv=null;abandon();}})();}
  let url,w,timer,fini=false;
  const nettoie=()=>{if(fini)return false;fini=true;clearTimeout(timer);if(w)try{w.terminate();}catch(_){}if(url)try{URL.revokeObjectURL(url);}catch(_){}return true;};
  const secours=()=>{if(nettoie())tranches();};
  try{url=URL.createObjectURL(new Blob([IR_WORKER],{type:'text/javascript'}));w=new Worker(url);job.voie='worker';
    w.onmessage=e=>{if(fini)return;const d=e.data;if(d&&d.a instanceof Float32Array&&d.b instanceof Float32Array&&d.a.length===job.len&&d.b.length===job.len){if(nettoie())pose(d.a,d.b);}else secours();};
    w.onerror=secours;w.onmessageerror=secours;timer=setTimeout(secours,6000);
    w.postMessage({sr:job.sr,len:job.len,s0:job.s0});
  }catch(e){secours();}
}
/* orchestration par planète : [mélodie, décalage d'octave, nappe, arpège] */
const ORCH={'Kepra-7':['flute',0,'string_ensemble_1','orchestral_harp'],'Vortha':['celesta',0,'choir_aahs','orchestral_harp'],'Nyx':['kalimba',0,'choir_aahs','marimba'],
 'Solara':['cello',-12,'string_ensemble_1','pizzicato_strings'],'Abyssia':['acoustic_grand_piano',0,'choir_aahs','orchestral_harp'],'Aquaris':['kalimba',0,'string_ensemble_1','orchestral_harp'],
 'Sylvane':['marimba',0,'string_ensemble_1','kalimba'],'Cristallia':['celesta',0,'choir_aahs','orchestral_harp'],'Tempestia':['cello',-12,'string_ensemble_1','pizzicato_strings'],
 'Kronos':['french_horn',-12,'string_ensemble_1','orchestral_harp'],'vaisseau':['acoustic_grand_piano',0,'string_ensemble_1','orchestral_harp']};
const COMBAT_INST=['pizzicato_strings','timpani','french_horn'];
function orch(){return ORCH[(E.th&&E.th.n)||'vaisseau']||ORCH.vaisseau;}
/* placement façon orchestre (Rév. 103) : cordes et solistes devant (plus brillants, moins de réverb),
   cors et timbales au fond (plus sombres, plus de réverb) ; panoramique doux, jamais à fond */
const ISEAT={flute:[-.18,.22,1],celesta:[.25,.3,1],kalimba:[.15,.28,1],marimba:[.2,.26,.95],cello:[.3,.24,.9],acoustic_grand_piano:[-.1,.26,1],
 french_horn:[-.25,.42,.75],string_ensemble_1:[0,.34,.85],choir_aahs:[0,.4,.8],orchestral_harp:[.4,.36,.95],pizzicato_strings:[.35,.28,.9],timpani:[-.1,.4,.7]};
const IVOL={flute:0.561,celesta:0.51,kalimba:0.612,cello:0.612,acoustic_grand_piano:0.612,marimba:0.612,french_horn:0.51,string_ensemble_1:0.255,choir_aahs:0.228,orchestral_harp:0.459,pizzicato_strings:0.459,timpani:1.122};
const LEAD={ // timbres de la mélodie (synthèse de secours)
 tri:{types:['triangle','sine'],det:5,lp:2600,lpPeak:4200,a:.02,r:.12,vol:.105,vib:1,send:.35},
 sine:{types:['sine','triangle'],det:4,lp:3000,a:.03,r:.2,vol:.11,vib:1,send:.45},
 saw:{types:['sawtooth','square'],det:7,lp:1500,lpPeak:3200,a:.015,r:.1,vol:.05,vib:1,send:.3},
 pluck:{types:['triangle','sawtooth'],det:6,lp:900,lpPeak:3800,a:.004,r:.25,vol:.095,sus:.35,send:.3},
 bell:{types:['sine','sine'],det:3,lp:5000,a:.004,r:.6,vol:.09,sus:.4,send:.5}};
function leadNote(kind,m,t,dur,vel,pan){const L=LEAD[kind]||LEAD.tri,f=mtof(m);
 synth({f,t,dur,vol:L.vol*vel,dest:E.lay.lead,types:L.types,det:L.det,lp:L.lp,lpPeak:L.lpPeak,a:L.a,r:L.r,sus:L.sus,vib:L.vib,pan,send:L.send});
 if(kind==='bell')osc('sine',f*2.76,t,Math.min(.6,dur),.015*vel,E.lay.lead,{music:1,pan});}
function period(){return Math.floor(E.bar/8)%4;}
function longRest(){const c=Math.floor((E.bar-(E.cycleStart||0))/32);return c>0&&c%3===0&&E.bar%32<8&&E.I<.3;} /* toutes les ~3 boucles complètes (4-5 min), 8 mesures sans musique : ambiance seule */
function schedStep(t){
 const th=E.th,st=E.step%16,b8=E.bar%8,sp=60/E.bpm/4,L=E.lay,vo=th.voic[b8],P=period(),calm=E.I<.3;
 const hum=()=>rr(-.005,.007),tt=st%4===0?t:t+Math.max(0,hum()); // micro-décalages humains (pas sur les temps)
 // nappe conduite : un accord par mesure, attaque lente ; respiration : une mesure sur deux pendant la période 4 au calme
 const breath=P===3&&calm;if(longRest()&&!on('bass'))return;
 if(st===0&&on('pad')&&!(breath&&b8%2===1)){const ty=th.pad==='saw'?['sawtooth','triangle']:th.pad==='tri'?['triangle','sine']:['sine','triangle'];
  const PI=orch()[2],has=!!INST.buf[PI],barL=sp*16,sl=(IMETA[PI]||{s:3}).s;
  const L2=barL*(breath?2:1),hop=sl-1.3;
  if(has)vo.forEach((m,i)=>{const v=(IVOL[PI]||.05)*(i===2?.85:1)*(breath?.75:1)*(on('lead')&&!breath?.65:1),pp=(i-1)*.45;
   inst(PI,m,t+i*.012,Math.min(L2,sl-.5)-.1,v,L.pad,{music:1,pan:pp,a:Math.min(.6,sp*4),rel:.8,vel:.55,swell:1,prio:2});
   for(let k=1;k<4&&k*hop<L2-.4;k++)inst(PI,m,t+k*hop+i*.012,Math.min(sl-.5,L2-k*hop+.3),v*.9,L.pad,{music:1,pan:pp,a:.9,rel:.8,vel:.5,prio:2}); /* relais en fondu : la nappe tient toute la durée */});
  if(!has)vo.forEach((m,i)=>synth({f:mtof(m),t,dur:sp*16*(breath?2:1)+.5,vol:(th.pad==='saw'?.018:.03)*(i===2?.8:1)*(breath?.75:1)*(on('lead')&&!breath?.65:1),dest:L.pad,types:ty,det:7,lp:th.pad==='saw'?1200:2600,a:sp*5,r:sp*6,sus:1,pan:(i-1)*.5,send:.25}));}
 // mélodie : variations selon la période (1 : complète ; 2 : B à l'octave, autre timbre ; 3 : seulement B, contre-chant en A ; 4 : silence au calme)
 if(on('lead')&&!breath){
  const alt=th.lead==='bell'?'pluck':'bell',useB=b8>=4;
  const playMel=!(P===2&&!useB);
  if(playMel)for(const n of th.mel){if(n.bar!==b8||n.st!==st)continue;
   const oct=(P===1&&useB)?12:0,kind=(P===1&&useB)?alt:th.lead,dur=Math.min(n.len,b8===3||b8===7?16:6)*sp*.92;
   const pos=(b8*16+st)/128,expr=.82+.18*Math.sin(Math.PI*Math.min(1,pos*1.15)); /* phrase en arche : on monte vers B, on se pose à la cadence */
   const O=orch(),iname=(P===1&&useB)?O[3]:O[0],io=(P===1&&useB)?0:O[1],v=n.acc*expr*rr(.94,1.04),pan=(n.m%7-3)*.08;
   if(!inst(iname,n.m+oct+io,tt,dur,(IVOL[iname]||.1)*v,L.lead,{music:1,pan,vel:.55+.4*v,a:iname==='flute'||iname==='cello'||iname==='french_horn'?.035:.004,swell:dur>.6&&(iname==='flute'||iname==='cello'||iname==='french_horn')}))leadNote(kind,n.m+oct,tt,dur,v,pan);}
  else if(st%2===0){const k=[0,1,2,1][(st/2)%4],A=orch()[3],pn=k===0?-.4:k===2?.4:0,v=.55*rr(.85,1.05);if(!inst(A,vo[k]+12,tt,sp*2.5,(IVOL[A]||.09)*v,L.lead,{music:1,pan:pn,vel:.45+.3*v,prio:1}))leadNote('pluck',vo[k]+12,tt,sp*2.5,v,pn);} // contre-chant arpégé
 }
 // basse : fondamentale conduite + octave (harmoniques pour le téléphone)
 if(on('bass')&&st%2===0){const m=th.bass[b8]+((st===6||st===14)&&E.sec==='combat'?7:0),v=st%8===0?1:.8;
  osc('sawtooth',mtof(m),tt,sp*1.7,.048*v,L.bass,{music:1,lp:1300,lpEnd:450,a:.004});osc('square',mtof(m+12),tt,sp*1.2,.032*v,L.bass,{music:1,lp:1800,lpEnd:700,a:.004});}
 // percussions légères : charleston accentué/fantôme
 if(on('perc')){if(st%4===2)sample(E.buf.hat,tt,.18*rr(.8,1.05),L.perc,{music:1,pan:.35,prio:1});else if(st%2===1&&rnd()<.55)sample(E.buf.hat,tt,.06*rr(.6,1.1),L.perc,{music:1,pan:-.35,rate:1.4,prio:0});}
 // batterie de combat (vélocités variées, note fantôme)
 if(on('drums')){if(st===0||st===8||(st===10&&rnd()<.5))sample(E.buf.kick,t,.36*(st===0?1:rr(.85,.95)),L.drums,{music:1});
  if(st===4||st===12)sample(E.buf.snare,t,.3*rr(.92,1.02),L.drums,{music:1,pan:.08});else if(st===15&&rnd()<.3)sample(E.buf.snare,tt,.1,L.drums,{music:1,pan:.08});}
 // ostinato sur les notes de la nappe conduite
 if(on('osti')&&INST.buf.pizzicato_strings){if(st%2===0)inst('pizzicato_strings',vo[[0,1,2,1][(st/2)%4]],tt,sp*1.6,IVOL.pizzicato_strings*(st%8===0?1.1:.85),L.osti,{music:1,pan:st%4?.3:-.3,rev:.25,prio:2});}
 else if(on('osti')){const arp=[0,1,2,1,0,2,1,2];const m=vo[arp[st%8]]+12;osc('sawtooth',mtof(m),tt,sp*.8,.028*(st%4===0?1:.75),L.osti,{music:1,lp:2600,lpEnd:900,a:.003,pan:st%2?.3:-.3});}
 if(on('drums')&&(st===0||st===12)){let m=th.bass[b8];while(m>48)m-=12;while(m<36)m+=12;inst('timpani',m,t,sp*6,IVOL.timpani*(st?.7:1),L.drums,{music:1,rev:.2});}
 // couche du boss : accents cuivrés sur la fondamentale + quinte (cors quand ils sont chargés)
 if(on('boss')&&(st===0||st===6||st===10)&&inst('french_horn',th.bass[b8]+12,t,sp*2.4,IVOL.french_horn*1.2,L.boss,{music:1,a:.03,rev:.3})){inst('french_horn',th.bass[b8]+19,t,sp*2.4,IVOL.french_horn,L.boss,{music:1,a:.03,rev:.3});}else
 if(on('boss')&&(st===0||st===6||st===10)){const m=th.bass[b8]+12;osc('sawtooth',mtof(m),t,sp*2.2,.05,L.boss,{music:1,lp:500,lpEnd:1800,a:.02});osc('sawtooth',mtof(m+7),t,sp*2.2,.035,L.boss,{music:1,lp:500,lpEnd:1600,a:.02,det:7});}
 // cœur qui bat (vie basse)
 if(on('heart')&&(st===0||st===2))sample(E.buf.thump,t,st?.35:.5,L.heart,{music:1});
}
function musicTick(){
 if(!musOK()||!AU.musicOn)return;
 try{applyLayers();}catch(e){}
 if(E.bridgePending)return;
 const c=AU.ctx,horizon=c.currentTime+.55;
 while(E.next<horizon){
  const t=c.currentTime;if(E.next<t+.01){E.late=(E.late||0)+1;E.next=t+.05;if(E.next>=horizon)break;}
  if(E.step%16===0&&E.secWant!==E.sec)E.sec=E.secWant;
  else if(E.step%4===0&&E.secWant==='combat'&&E.sec!=='combat')E.sec='combat'; // danger : bascule au temps suivant
  if(E.step%4===0){const tgt=E.sec==='combat'?E.th.bpm*1.22:E.th.bpm,d=tgt-E.bpm;if(Math.abs(d)>.5){E.bpm+=clamp(d,-2.5,4);spaceTempo();}} /* carte de tempo : accélère de 4 BPM par temps au plus, ralentit doucement — plus de saut brutal */
  schedStep(E.next);
  E.next+=60/E.bpm/4;E.step++;if(E.step%16===0)E.bar++;}
}

/* ---------- ambiance ---------- */
let ambSrc=null,ambTail=null;
// N169 : arrêter les sources masquées, sans empiler des minuteries murales.
function ambRetire(t){if(ambTail)ambTail.stop(t,0);const old=ambSrc;ambSrc=null;if(old){ambTail=old;old.stop(t,.35);}}
function ambSet(th,active){
 if(!E.ok)return;const t=now();
 try{
  const key=th.n+(active?'1':'0');if(E.ambKey===key)return;
  E.bus.amb.gain.setTargetAtTime(active?1:0,t,1.2);
  ambRetire(t);if(!active){E.ambKey=key;return;}
  const c=AU.ctx,a=th.amb,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain(),lfo=c.createOscillator(),lg=c.createGain();
  const nodes=[s,f,g,lfo,lg];let v;
  const release=()=>{s.onended=null;for(const n of nodes)try{n.disconnect();}catch(_){}if(ambTail===v)ambTail=null;if(ambSrc===v){ambSrc=null;E.ambKey='';}};
  try{s.buffer=E.buf.noise;s.loop=true;f.type=a[0];f.frequency.value=a[1];f.Q.value=a[2];g.gain.value=0;g.gain.setTargetAtTime(a[3]*.6,t+.1,1.5);
  lfo.frequency.value=.05+rnd()*.06;lg.gain.value=a[3]*.21;lfo.connect(lg);lg.connect(g.gain);
  s.connect(f);f.connect(g);g.connect(E.bus.amb);
  v={stop(at,fade){try{g.gain.cancelScheduledValues(at);g.gain.setValueAtTime(g.gain.value,at);g.gain.linearRampToValueAtTime(0,at+fade+.001);}catch(_){}for(const n of [s,lfo])try{n.stop(at+fade+.02);}catch(_){}}};
  s.onended=release;s.start(t,rr(0,2));lfo.start(t);ambSrc=v;E.ambKey=key;E.ambNext=t+rr(4,9);
  }catch(e){for(const n of [s,lfo])try{n.stop();}catch(_){}release();E.ambKey='';}
 }catch(e){E.ambKey='';}
}
function ambEvent(kind,t){ // événements rares, discrets, toujours en dessous de la musique
 if(!E.bus.ev){E.bus.ev=AU.ctx.createGain();E.bus.ev.gain.value=1;E.bus.ev.connect(E.bus.amb);}
 const d=E.bus.ev,p=rr(-.8,.8),N=E.buf.noise;/* ambiance décorative atténuée */
 switch(kind){
  case 'gust':sample(N,t,.07,d,{loop:1,f:300,fEnd:1400,ft:'bandpass',q:1.2,dur:2.6,a:1.1,hold:.5,pan:p});break;
  case 'sand':sample(N,t,.03,d,{loop:1,f:5000,ft:'highpass',dur:1.6,a:.5,pan:p});break;
  case 'creak':osc('sawtooth',rr(140,220),t,1.1,.012,d,{glide:rr(110,160),lp:700,q:6,a:.3,pan:p});break;
  case 'ice':for(let i=0;i<3;i++)osc('sine',rr(2600,3800),t+i*rr(.05,.12),.25,.012,d,{pan:p});break;
  case 'shimmer':[0,4,7].forEach((k,i)=>osc('sine',mtof(E.th.root+36+k),t+i*.18,1.6,.008,d,{pan:p+i*.1}));break;
  case 'chirp':for(let i=0;i<4;i++)osc('sine',rr(3000,3600),t+i*.07,.05,.01,d,{glide:rr(3800,4400),pan:p});break;
  case 'drip':osc('sine',rr(1100,1500),t,.18,.02,d,{glide:rr(500,700),pan:p});break;
  case 'rumble':sample(N,t,.09,d,{loop:1,f:260,fEnd:600,ft:'bandpass',q:.8,dur:3,a:1.2,hold:.5,pan:p*.4});break;
  case 'bubble':for(let i=0;i<3;i++)osc('sine',rr(220,380),t+i*rr(.1,.25),.12,.025,d,{glide:rr(500,800),pan:p});break;
  case 'void':osc('sine',mtof(E.th.root+12),t,4,.015,d,{sus:1,a:1.5,r:1.8,det:rr(-15,15),pan:p});osc('sine',mtof(E.th.root+19),t+.3,3.6,.01,d,{sus:1,a:1.5,r:1.6,pan:-p});break;
  case 'tick':osc('square',rr(1800,2400),t,.03,.006,d,{lp:4000,pan:p});break;
  case 'wave':sample(N,t,.08,d,{loop:1,f:400,fEnd:900,ft:'lowpass',dur:3.4,a:1.5,hold:.45,pan:p*.5});break;
  case 'leaf':sample(N,t,.03,d,{loop:1,f:3000,ft:'bandpass',q:.6,dur:.9,a:.2,pan:p});break;
  case 'thunder':sample(N,t,.12,d,{loop:1,f:900,fEnd:180,ft:'lowpass',dur:3.5,a:.04,hold:.15,pan:p*.6});break;
  case 'rain':sample(N,t,.035,d,{loop:1,f:4500,ft:'highpass',dur:5,a:1.5,hold:.6,pan:p*.3});break;
  case 'hum':osc('sawtooth',mtof(50),t,4,.008,d,{sus:1,a:1.4,r:1.4,lp:400});osc('sawtooth',mtof(57),t,4,.006,d,{sus:1,a:1.4,r:1.4,lp:400,det:8});break;
 }
}
function ambTick(){
 if(!sfxOK()||!E.ambOn||!E.th)return;const t=now();
 if(t>=E.ambNext){
  // N184 : événements décoratifs facultatifs ; ne pas concurrencer les alertes ou le rendu.
  if(!iAllowed()){E.ambNext=t+1;return;}
  const ev=E.th.ev;ambEvent(ev[Math.floor(rnd()*ev.length)],t+.05);
  // plus d'action = moins d'événements d'ambiance (clarté du mix)
  E.ambNext=t+rr(7,15)*(1+E.I*1.5);}
}

/* ---------- événements de jeu ---------- */
function crit(){return E.ok?E.bus.crit:AU.sfx;}
function duckAmb(){try{const g=E.bus.amb.gain,t=now();g.cancelScheduledValues(t);g.setValueAtTime(Math.max(.0001,g.value),t);g.linearRampToValueAtTime(.3,t+.05);g.setTargetAtTime(E.ambOn?1:0,t+.6,.6);}catch(e){}}
function muffle(){try{const f=AU.musLP,t=now();if(!f||t-(E.mufT||0)<2.5)return;E.mufT=t;f.frequency.cancelScheduledValues(t);f.frequency.setValueAtTime(f.frequency.value,t);f.frequency.exponentialRampToValueAtTime(1400,t+.06);f.frequency.setTargetAtTime(AU.moodTarget(),t+.35,.4);AU.moodF=-1;}catch(e){}}

// alerte : deux notes descendantes (earcon), claire, sans agresser
/* ---------- sons tonaux accordés sur la musique (Rév. 101) ----------
   Erreur corrigée : bips d'alerte, butin, achat et combos avaient des hauteurs fixes ou glissantes (523 Hz, ×1,1 par coup…)
   qui sonnaient faux par-dessus la musique d'une autre tonalité. Ils prennent maintenant les notes de la gamme et de l'accord en cours. */
function keyTh(){return E.th||SHIP;}
function scaleNote(deg,oct){const th=keyTh(),sc=MODES[th.mode],d=Math.floor(deg);return th.root+12*(oct||0)+sc[((d%7)+7)%7]+12*Math.floor(d/7);}
function curChord(){const th=keyTh();return (th.voic&&th.voic[((E.bar%8)+8)%8])||[th.root+12,th.root+15,th.root+19];}
function inKey(f){const th=keyTh(),sc=MODES[th.mode];let m=69+12*Math.log2(f/440),best=m,bd=99;for(let k=-24;k<=48;k++){const d=Math.floor(k/7),n=th.root+sc[((k%7)+7)%7]+12*d;if(Math.abs(n-m)<bd){bd=Math.abs(n-m);best=n;}}return best;}
function earcon(t,hi){const d=crit(),a=scaleNote(hi?5:4,3),b=scaleNote(hi?1:0,3);if(inst('celesta',a,t,.3,.16,d,{rev:.25,alert:1})){inst('celesta',b,t+.15,.5,.16,d,{rev:.25,alert:1});return;}/* quinte -> tonique (ou 6 -> 2 pour le boss) : dans la gamme */osc('triangle',mtof(a),t,.16,.09,d,{lp:3500,alert:1});osc('triangle',mtof(b),t+.15,.24,.09,d,{lp:3500,alert:1});osc('sine',mtof(a+12),t,.1,.02,d,{alert:1});}
// riser façon Shepard : trois voix à l'octave qui montent, la plus haute s'efface, la plus basse apparaît
function riser(t,dur,vol){const d=crit();for(let k=0;k<3;k++){const f0=220*Math.pow(2,k);
  if(!AU.allowed(AU.sfx))return;if(!budgetOK({},d))break;const c=AU.ctx,nodes=[];let o,v;try{o=c.createOscillator();nodes.push(o);o.type='sawtooth';o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f0*2,t+dur);
   const lp=c.createBiquadFilter();nodes.push(lp);lp.type='lowpass';lp.frequency.setValueAtTime(600,t);lp.frequency.exponentialRampToValueAtTime(5000,t+dur);
   const g=c.createGain();nodes.push(g);const peak=vol*(k===1?1:.6);g.gain.setValueAtTime(k===0?0:peak*.5,t);g.gain.linearRampToValueAtTime(k===2?peak*.2:peak,t+dur*.8);g.gain.linearRampToValueAtTime(0,t+dur);
   o.connect(lp);lp.connect(g);g.connect(d);v=AU.track(o,nodes,false);o.start(t);o.stop(t+dur+.05);}catch(e){AU.abort(o,nodes,v);}}
 sample(E.buf.noise,t,vol*.6,d,{loop:1,f:400,fEnd:7000,ft:'bandpass',q:1.5,dur:dur,a:dur*.8,hold:.85});}

// cri de créature : source (dent de scie + souffle) -> 3 formants -> enveloppe
function creatureCry(t,kind,scale,pan){
 const v=(E.thVoice||TH[0].voice),f0=v[0]*(scale||1)*rr(.94,1.06),fm=v[1],rasp=v[2],c=AU.ctx,d=crit();
 if(!AU.allowed(AU.sfx)||!budgetOK({},d))return;
 const dur=kind==='roar'?1.15:kind==='death'?1.0:.32,vol=kind==='roar'?.5:kind==='death'?.4:.28;const nodes=[];let o,n,voice;
 try{o=c.createOscillator();nodes.push(o);o.type='sawtooth';
  if(kind==='death'){o.frequency.setValueAtTime(f0*1.6,t);o.frequency.exponentialRampToValueAtTime(f0*.55,t+dur);}
  else{o.frequency.setValueAtTime(f0*(kind==='roar'?1.5:1.25),t);o.frequency.exponentialRampToValueAtTime(f0,t+dur*.35);o.frequency.exponentialRampToValueAtTime(f0*.85,t+dur);}
  const lfo=c.createOscillator();nodes.push(lfo);lfo.frequency.value=kind==='roar'?7:11;const lg=c.createGain();nodes.push(lg);lg.gain.value=f0*.05;lfo.connect(lg);lg.connect(o.frequency);
  n=c.createBufferSource();nodes.push(n);n.buffer=E.buf.noise;n.loop=true;const ng=c.createGain();nodes.push(ng);ng.gain.value=rasp*1.2;
  const sum=c.createGain();nodes.push(sum);sum.gain.value=.5;o.connect(sum);n.connect(ng);ng.connect(sum);
  const env=c.createGain();nodes.push(env);env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(vol,t+(kind==='hurt'?.01:.06));env.gain.setTargetAtTime(0,t+dur*.55,dur*.18);
  fm.forEach((F,i)=>{const b=c.createBiquadFilter();nodes.push(b);b.type='bandpass';b.frequency.setValueAtTime(F*(kind==='death'?1.1:1),t);if(kind==='death')b.frequency.exponentialRampToValueAtTime(F*.7,t+dur);b.Q.value=4+i*2;const bg=c.createGain();nodes.push(bg);bg.gain.value=[1,.7,.4][i]*2.2;sum.connect(b);b.connect(bg);bg.connect(env);});
  let last=env;if(c.createStereoPanner){const p=c.createStereoPanner();nodes.push(p);p.pan.value=clamp(pan||0,-.9,.9);env.connect(p);last=p;}
  last.connect(d);voice=AU.track(o,nodes,false);o.start(t);lfo.start(t);n.start(t,rr(0,2));const end=t+dur*1.6;o.stop(end);lfo.stop(end);n.stop(end);
 }catch(e){for(const x of nodes)if(typeof x.stop==='function')try{x.stop();}catch(_){}AU.abort(o,nodes,voice);}
}
function impact(t,big){const d=crit();try{for(const k of ['bass','drums']){const g=E.lay[k].gain,v=g.value;g.cancelScheduledValues(t);g.setValueAtTime(v,t);g.linearRampToValueAtTime(v*.35,t+.02);g.setTargetAtTime(E.tg?E.tg[k]:v,t+.18,.12);}}catch(e){}/* les graves de la musique s'écartent sous l'impact */sample(E.buf.kick,t,big?.45:.3,d,{rate:big?1.6:1.9});sample(E.buf.noise,t,big?.5:.28,d,{loop:1,f:big?1600:2200,fEnd:350,ft:'bandpass',q:.8,dur:big?1.1:.4,a:.003,hold:.08});sample(E.buf.noise,t,big?.25:.15,d,{loop:1,f:1800,ft:'bandpass',q:1.5,dur:.12,a:.001,hold:.2});osc('triangle',big?260:320,t,big?.6:.3,big?.22:.14,d,{glide:big?150:170,lp:1800});}
function fanfare(t){E.hushT=now()+3.2;try{const th=E.th||TH[0],r=th.root+12;if(INST.buf.french_horn){[0,4,7].forEach((k,i)=>inst('french_horn',r+k-12,t+.55,2.2,.16,crit(),{a:.05,rev:.35,pan:(i-1)*.4}));[0,4,7,12,16].forEach((k,i)=>inst('celesta',r+k+12,t+i*.08,.8,.12,crit(),{rev:.3,pan:(i-2)/3}));return;}}catch(e){}try{for(const k of ['pad','lead','bass','osti','perc','drums','boss']){const g=E.lay[k].gain;g.cancelScheduledValues(t-.3);g.setTargetAtTime(0,Math.max(now(),t-.3),.12);}}catch(e){}const th=E.th||TH[0],r=th.root+12;const d=crit();[0,4,7,12,16,19].forEach((k,i)=>{osc('sawtooth',mtof(r+k),t+i*.08,1.1,.06,d,{lp:3200,lpEnd:1200,pan:(i-2.5)/3});osc('triangle',mtof(r+k),t+i*.08,1.2,.09,d,{pan:(i-2.5)/3});});
 [0,4,7,12].forEach(k=>osc('sawtooth',mtof(r+k),t+.55,2.4,.045,d,{sus:1,a:.3,r:1.4,lp:2400,det:rr(-6,6)}));}
function defeat(t){const th=E.th||TH[0],r=th.root+12,d=crit();[7,3,0,-5].forEach((k,i)=>osc('triangle',mtof(r+k),t+i*.28,.9,.06,d,{lp:2000}));}

/* ---------- boucle de pilotage (appelée par AU.sched toutes les 200 ms) ---------- */
/* pont musical entre deux lieux (Rév. 103) : glissando de harpe dans la NOUVELLE tonalité + souffle qui monte,
   puis la nouvelle musique démarre sur un premier temps — au lieu d'une coupure sèche */
// N180 : réserver le pont complet, sans dépasser les plafonds ni ajouter de minuterie.
function bridgeRoom(){const n=musVoices();return Math.min(MUS_CAP+6-n,32-n,64-AU.voices.size)>=10;}
function pumpBridge(){if(!E.bridgePending)return;
 const c=AU.ctx;if(!c||!musOK()||!AU.musicOn){E.bridgePending=false;if(c)E.next=c.currentTime+.1;return;}
 const t=c.currentTime;
 if(bridgeRoom()){E.bridgePending=false;try{bridge(E.th);return;}catch(e){}}
 else if(t<E.bridgeUntil)return;
 E.bridgePending=false;E.next=t+.1; // délai borné : le thème normal reprend sans pont
}
function bridge(th){const t=now()+.05,sc=MODES[th.mode],d=E.lay.lead||crit();
 for(let i=0;i<9;i++){const m=th.root+12+sc[i%7]+12*Math.floor(i/7);if(!inst('orchestral_harp',m,t+i*.06,.5,.12*(0.7+i*.04),d,{music:1,vel:.6,pan:-.4+i*.1}))osc('triangle',mtof(m),t+i*.06,.4,.05,d,{music:1});}
 sample(E.buf.noise,t,.05,E.lay.pad||crit(),{loop:1,f:600,fEnd:5000,ft:'bandpass',q:.7,dur:.7,a:.6,hold:.9,music:1});
 E.step=0;E.next=t+.62;}
function director(){
 const g=G();E.g=g;
 // thème : planète en mission, vaisseau ailleurs
 const th=g.inRun?TH[g.planet]:SHIP,key=g.inRun?'p'+g.planet:'ship';
 if(E.thKey!==key){const was=E.thKey;if(was)retireTheme();E.thKey=key;E.th=th;E.bridgePending=!!(was&&musOK()&&AU.musicOn);if(E.bridgePending)E.bridgeUntil=now()+.6;try{const O=ORCH[th.n]||ORCH.vaisseau;instWant([O[0],O[2],O[3]].concat(g.inRun?COMBAT_INST:[],[...INST.keep]));}catch(e){}E.thVoice=TH[g.planet].voice;E.bar=8*Math.floor(rnd()*3);E.step=0;E.cycleStart=E.bar;E.bpm=th.bpm;/* départ à une variation au hasard : on n'entend pas toujours le même début */if(AU.ctx)E.next=AU.ctx.currentTime+.1;}
 pumpBridge();
 instPump();if(E.rvMuted&&musOK())reverb();
 // intensité lissée : monte vite, redescend lentement (le danger se sent tout de suite, le calme revient en douceur)
 const It=intensity(g);E.I+=(It-E.I)*(It>E.I?.6:.08);
 E.secWant=E.I>=.5?'combat':'explore';
 if(E.victoryT>0)E.victoryT-=.2;
 if(!ctxOK())return;const t=now();
 // ambiance active sur une planète ou dans le vaisseau
 E.ambOn=g.inRun||g.mode==='hub';ambSet(th,E.ambOn&&sfxOK());
 // transitions détectées par comparaison avec l'instantané précédent
 if(g.inRun){
  if(g.dead>E.lastDead&&E.modeWas==='run'&&!E.canal){creatureCry(t+.02,'death',1,rr(-.4,.4));}
  if(g.bossDead&&!E.bossDead){AU.duck();E.victoryT=7;victoire(t+.35);}
  if(g.lost&&!E.lostWas&&!E.canal){defeat(t+.1);}
  /* Rév.232 (v77) : un gardien vient de te repérer → alerte (deux notes) + un cri de la planète, la musique bascule en combat */
  if(g.garde>(E.gardeWas|0)&&E.modeWas==='run'&&sfxOK()){AU.duck();duckAmb();earcon(t,false);creatureCry(t+.3,'roar',.9,0);E.I=Math.max(E.I,.6);E.secWant='combat';E.gardeAlertes=(E.gardeAlertes|0)+1;try{if(typeof vib==='function')vib(35);}catch(e){}}
 }
 if(E.modeWas==='run'&&g.mode==='hub'&&!E.lostWas&&sfxOK()){const r=SHIP.root+12;[0,7,12].forEach((k,i)=>osc('sine',mtof(r+k),t+.2+i*.12,1.4,.04,crit(),{pan:(i-1)*.4}));}
 E.gardeWas=g.inRun?g.garde:0;E.lastDead=g.inRun?g.dead:0;E.lastMons=g.inRun?g.mons:0;E.bossDead=g.bossDead;E.lostWas=g.lost;E.modeWas=g.mode;E.teleWas=g.tele;
 if(g.hp!==null)E.lastHp=g.hp;else E.lastHp=null;
 try{pTick(g);}catch(e){PST.on=false;}
 ambTick();
}

/* ---------- branchement sur AU (même API) ---------- */
function safe(name,fn){return function(){try{if(!E.ok)build();if(E.ok)return fn.apply(AU,arguments);}catch(e){E.errors++;if(E.errors>20)E.ok=false;}return OLD[name]&&OLD[name].apply(AU,arguments);};}
AU.init=function(){OLD.init.apply(AU,arguments);try{if(AU.ctx)build();}catch(e){}};
AU.sched=function(){try{if(!E.ok&&AU.ctx)build();if(E.ok){this.mood();director();if(!E.warm){E.warm=1;return;}musicTick();return;}}catch(e){E.errors++;if(E.errors>20)E.ok=false;}return OLD.sched.apply(AU,arguments);};
// filtre de lieu plus doux : l'intensité passe par les couches, pas par l'étouffement
AU.moodTarget=function(){try{if(typeof mode!=='undefined'&&mode==='run'&&run&&!run.done){const d=Math.max(0,Math.min(5,run.deep||0));return 9000-d*900;}return 12000;}catch(e){return 12000;}};

AU.hit=safe('hit',function(ore){
 if(!sfxOK())return;const t=now();
 // coup sur une créature ? (le jeu vient de poser m.hit=.18)
 let mon=null;try{if(typeof run!=='undefined'&&run&&Array.isArray(run.mons))for(const m of run.mons)if(!m.dead&&m.hit>=.17){mon=m;break;}}catch(e){}
 if(mon){const pan=clamp(((mon.x||0)-player.x)/6,-.8,.8);impact(t,false);creatureCry(t+.03,'hurt',1.15,pan);return;}
 // minerai : coups en série = hauteur qui monte (plafond)
 E.combo=t-E.comboT<.7?Math.min(E.combo+1,7):0;E.comboT=t;
 const base=inKey(((ORES[ore]&&ORES[ore].pitch)||440)*2),j=rr(.97,1.03),v=rr(.85,1.1);
 /* série : monte d'un degré de la gamme par coup (plafond 7), jamais entre deux notes */
 let m=base;for(let i=0;i<E.combo;i++)m=inKey(mtof(m+1.2));const p=mtof(m)/2;
 sample(E.buf.noise,t,.22*v,AU.sfx,{loop:1,f:2600*j,ft:'bandpass',q:1.4,dur:.07,a:.002,hold:.2});
 osc('triangle',p*2,t,.12,.11*v,AU.sfx);osc('sine',p*4,t,.09,.04*v,AU.sfx);
});
AU.brk=safe('brk',function(ore){
 if(!sfxOK())return;const t=now(),o=ORES[ore]||{},j=rr(.94,1.06);
 sample(E.buf.noise,t,.35,AU.sfx,{loop:1,f:1800*j,fEnd:300,ft:'lowpass',dur:.35,a:.003,hold:.15});
 osc('triangle',240*j,t,.2,.16,AU.sfx,{glide:120,lp:1500});
 if(o.glow)curChord().concat([curChord()[0]+12]).forEach((m,i)=>osc('triangle',mtof(m+12),t+i*.06,.3,.07,AU.sfx));
});
AU.loot=safe('loot',function(){
 if(!sfxOK())return;const t=now(),dense=E.lootN>0&&t-E.lootT<.25;E.lootN=t-E.lootT<1.6?Math.min(E.lootN+1,10):0;E.lootT=t;
 const ch=curChord(),up=Math.min(E.lootN,6);/* arpège de l'accord en cours, qui monte d'une note d'accord par butin enchaîné */
 const notes=[];for(let k=0;k<4;k++){if(dense&&k>0&&k<3)continue;const idx=k+up;notes.push(ch[idx%3]+12*(1+Math.floor(idx/3)));}
 notes.forEach((m,i)=>{if(!inst('celesta',m,t+i*.06,.35,.13,AU.sfx,{pan:(i-1.5)*.2,rev:.2}))osc('triangle',mtof(m),t+i*.06,.28,.09,AU.sfx,{pan:(i-1.5)*.2});});
});
AU.click=safe('click',function(){if(!sfxOK())return;const a=rr(1150,1250);if(budgetOK({},AU.sfx))AU.tone(a,.045,'sine',.05);const b=rr(560,600);if(budgetOK({},AU.sfx))AU.tone(b,.05,'triangle',.03);}); // clic doux, hauteur variée
AU.buy=safe('buy',function(){if(!sfxOK())return;const t=now();if(inst('orchestral_harp',scaleNote(4,2),t,.6,.16,AU.sfx,{rev:.25})){inst('orchestral_harp',scaleNote(7,2),t+.08,.8,.16,AU.sfx,{rev:.25});return;}[scaleNote(4,2),scaleNote(7,2)].forEach((m,i)=>{osc('triangle',mtof(m),t+i*.08,.5,.08,AU.sfx);osc('sine',mtof(m+12),t+i*.08,.3,.02,AU.sfx);});});
AU.zap=safe('zap',function(){if(!sfxOK())return;const t=now();sample(E.buf.noise,t,.25,AU.sfx,{loop:1,f:6000,fEnd:1500,ft:'bandpass',q:2,dur:.28,a:.003,hold:.2});osc('sawtooth',1800,t,.16,.035,AU.sfx,{glide:220,lp:5000});});
AU.step=safe('step',function(){ // pas discrets, un sur deux, texture selon la planète
 if(!sfxOK())return;E.stepN++;if(E.stepN%2)return;const t=now(),pl=E.thKey&&E.thKey[0]==='p'?+E.thKey.slice(1):0;
 const f=[1600,3200,1200,900,700,1800,1100,3600,1400,2400][pl]||1500;
 sample(E.buf.noise,t,.035*rr(.7,1.1),AU.sfx,{loop:1,f:f*rr(.85,1.15),ft:'bandpass',q:1.2,dur:.05,a:.002,hold:.2,pan:rr(-.15,.15)});
});
AU.alarm=safe('alarm',function(){
 if(!sfxOK())return;const t=now();const g=G();
 if(g.tele&&!E.teleWas){ // le boss prépare son attaque (1,3 s) : riser qui monte jusqu'à l'impact
  AU.duck();duckAmb();riser(t,1.25,.07);earcon(t,true);E.teleWas=true;return;}
 if(g.inRun&&g.mons>E.lastMons){ // apparition de créatures
  AU.duck();duckAmb();earcon(t,false);const n=Math.min(3,g.mons-E.lastMons);
  for(let i=0;i<n;i++)creatureCry(t+.32+i*.38,'roar',1-i*.08,(i-1)*.6);
  E.lastMons=g.mons;E.I=Math.max(E.I,.6);E.secWant='combat';try{applyLayers();}catch(e){}
  try{if(typeof vib==='function')vib(45);}catch(e){}return;}
 if(t-E.lastAlarm<.5)return;E.lastAlarm=t;earcon(t,false);
});
AU.boom=safe('boom',function(){
 if(!sfxOK())return;AU.duck();duckAmb();const t=now(),g=G();
 const hurt=g.inRun&&E.lastHp!==null&&g.hp!==null&&g.hp<E.lastHp;
 impact(t,true);
 if(hurt){muffle();osc('triangle',300,t,.25,.12,crit(),{glide:140,lp:1200});E.lastHp=g.hp;}
});
OLD.duck=AU.duck;AU.duck=function(){try{if(!E.ok)return OLD.duck.apply(AU,arguments);const t=now();if(t-(E.duckT||0)<.4)return;E.duckT=t;const g=this.duckG.gain;g.cancelScheduledValues(t);g.setValueAtTime(Math.max(.0001,g.value),t);g.linearRampToValueAtTime(.62,t+.04);g.setTargetAtTime(1,t+.25,.3);}catch(e){}};
try{document.addEventListener('pointerdown',()=>{try{if(AU.ctx&&AU.ctx.state!=='running'&&!document.hidden)AU.resume();}catch(e){}},{capture:true,passive:true});}catch(e){}
/* ---------- abonnement au canal du jeu (2.0, étape 6a) ----------
   Le directeur ci-dessus regarde l'état toutes les 200 ms et devine ce qui vient de se passer. Mesuré le 3 déc. 2026 :
   le cri de mort d'une créature partait 31 à 173 ms après sa mort (médiane 123 ms, au seuil où un son en retard se
   remarque), et la mélodie de défaite ne partait JAMAIS (la sortie est déjà close quand le directeur regarde).
   Quand le jeu annonce le fait sur son canal, le son part tout de suite. Sans canal (version plus ancienne du jeu),
   rien ne change : le directeur continue de deviner. Écouteurs feuilles : ils ne touchent pas à l'état du jeu. */
try{if(typeof CM_EV==='object'&&CM_EV&&typeof CM_EV.on==='function'){
 let criT=-1; // pas deux cris dans la même fraction de seconde (plusieurs créatures tuées par une bombe)
 CM_EV.on('creature.vaincue',()=>{try{if(!E.ok||!ctxOK())return;const t=now();if(t-criT<.09)return;criT=t;creatureCry(t+.02,'death',1,rr(-.4,.4));}catch(e){}});
 CM_EV.on('boss.vaincu',()=>{try{if(!E.ok||!ctxOK()||E.bossDead)return;E.bossDead=true;AU.duck();E.victoryT=7;victoire(now()+.35);}catch(e){}});
 CM_EV.on('sortie.fin',d=>{try{if(!d||!d.perdue||!E.ok||!ctxOK())return;defeat(now()+.1);}catch(e){}});
 E.canal=true;
}}catch(e){}

/* ---------- PISTE — musique enregistrée du Cœur (v70, Rév. 148) ----------
   « Vague de puissance » (morceau fourni par Quentin), découpée sur la barre de mesure (140 BPM, 1 mesure = 1,714 s) :
   b = phase bouclier (8 mesures en boucle) · fill = roulement d'une mesure · a = phase enragée (16 mesures en boucle) · fin = victoire.
   Resequencement horizontal : chaque changement part sur la prochaine barre, fondu à puissance égale de 60 ms (pas de trou de volume).
   Les jointures de boucle sont fondues dans le fichier (12 ms) : aucun clic. Chargée au réveil du Cœur seulement, libérée hors sortie
   (≈ 5,8 Mo décodés en 24 kHz mono). Téléphones modestes (LOWEND) : la synthèse reste seule. Si le fichier manque : synthèse, jamais de silence. */
const PM={b:[0,13.71427],fill:13.71427,a:[15.42856,42.85712],fin:42.85712,bar:60/140*4,vol:1.15};
const PST={buf:null,job:null,fail:0,cur:null,sec:'',on:false,finEnd:0,fx:{},fxJob:{},fxFail:{}};
const PBASE=IBASE.replace(/inst\/$/,'piste/');
function pOK(){return !LOWEND&&iAllowed()&&AU.allowed(AU.mus);}
// N185 : keep physical jobs accounted for until their promises settle, even after context reset.
const PJOBS=new Set(), PLIMIT=5;
function pCancel(j,timeout=false){if(j.cancelled)return;j.cancelled=true;j.timeout=timeout;if(j.phase==='fetch'&&j.controller)try{j.controller.abort();}catch(_){}}
function pCurrent(j){return AU.ctx===j.ctx&&(j.k===null?PST.job===j:PST.fxJob[j.k]===j);}
function pWanted(j){return pCurrent(j)&&j.ctx.state!=='closed'&&(j.k===null?musOK():sfxOK());}
function pLive(j){return !j.cancelled&&pWanted(j);}
function pPump(fight){const t=performance.now();for(const j of PJOBS){
 if(!fight||!pWanted(j))pCancel(j);
 else if(j.phase==='fetch'&&!j.cancelled){if(t-j.t>=ITIMEOUT)pCancel(j,true);else if(!iAllowed())pCancel(j);}
}}
function pRequest(k){if(PJOBS.size>=PLIMIT)return;const ctx=AU.ctx;
 const j={k,ctx,t:performance.now(),phase:'fetch',cancelled:false,timeout:false,controller:typeof AbortController==='function'?new AbortController():null};
 PJOBS.add(j);if(k===null)PST.job=j;else PST.fxJob[k]=j;
 Promise.resolve().then(()=>pLive(j)&&iAllowed()?fetch(PBASE+(k===null?'boss':'fx_'+k)+'.ogg',j.controller?{signal:j.controller.signal}:undefined):null)
 .then(r=>{if(!r)return null;if(!pLive(j)||!iAllowed()){if(r.body&&!r.body.locked)try{return Promise.resolve(r.body.cancel()).then(()=>null,()=>null);}catch(_){}return null;}if(!r.ok){const err=Error('HTTP '+r.status);if(r.body&&!r.body.locked)try{return Promise.resolve(r.body.cancel()).then(()=>{throw err;},()=>{throw err;});}catch(_){}throw err;}return r.arrayBuffer();})
 .then(a=>{if(!a||!pLive(j)||!iAllowed())return null;j.phase='decode';return k===null?decodeAt(a.slice(0),24000,ctx).catch(()=>pLive(j)&&iAllowed()?decodeAt(a,0,ctx):null):decodeAt(a,24000,ctx);})
 .then(b=>{if(b&&pLive(j)){if(k===null)PST.buf=b;else PST.fx[k]=b;}})
 .catch(()=>{if((!j.cancelled||j.timeout)&&pWanted(j)){if(k===null)PST.fail++;else PST.fxFail[k]=(PST.fxFail[k]||0)+1;}})
 .finally(()=>{PJOBS.delete(j);if(k===null){if(PST.job===j)PST.job=null;}else if(PST.fxJob[k]===j)delete PST.fxJob[k];});
}
function pLoad(){if(LOWEND||!iAllowed())return;
 if(pOK()&&!PST.buf&&!PST.job&&PST.fail<2)pRequest(null);
 if(sfxOK())for(const k of ['brise','renvoi','vaincu','reforme'])if(!PST.fx[k]&&!PST.fxJob[k]&&(PST.fxFail[k]||0)<2)pRequest(k);
}
try{window.addEventListener('online',()=>{PST.fail=0;PST.fxFail={};});}catch(_){}
function pCurve(up){const n=16,a=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1);a[i]=(up?Math.sin(x*Math.PI/2):Math.cos(x*Math.PI/2))*PM.vol;}return a;}
function pKill(v,at,len){if(!v)return;const c=AU.ctx;
 /* une coupure programmée dans le futur part du niveau stable (la valeur actuelle peut être 0 si la source n'a pas encore commencé) ;
    jamais d'automation pendant la courbe d'entrée [t0, t0+60 ms) : NotSupportedError (spec Web Audio) → on décale après la courbe */
 at=Math.max(at,v.t0+.07);try{const g=v.g.gain,lv=at>c.currentTime+.02?PM.vol:g.value;g.cancelScheduledValues(at);g.setValueAtTime(lv,at);g.linearRampToValueAtTime(0,at+len);}catch(e){try{v.g.gain.value=0;}catch(_){}}
 try{v.s.stop(at+len+.05);}catch(e){try{v.s.stop();}catch(_){}}}
function pStart(sec,at,fade){const c=AU.ctx,b=PST.buf;if(!b||!E.bus.mhp)return false;const s=c.createBufferSource(),g=c.createGain();s.buffer=b;
 if(sec==='b'){s.loop=true;s.loopStart=PM.b[0];s.loopEnd=PM.b[1];}else if(sec==='a'){s.loop=true;s.loopStart=PM.a[0];s.loopEnd=PM.a[1];}
 const off=sec==='b'?PM.b[0]:sec==='a'?PM.fill:PM.fin;g.gain.value=0;s.connect(g);g.connect(E.bus.mhp);
 try{if(fade>.1){g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(PM.vol,at+fade);}else g.gain.setValueCurveAtTime(pCurve(true),at,.06);}catch(e){g.gain.value=PM.vol;}
 s.onended=()=>{s.onended=null;try{s.disconnect();g.disconnect();}catch(_){}};try{s.start(at,off);}catch(e){s.onended();return false;}const old=PST.cur;PST.cur={s,g,t0:at};PST.sec=sec;if(old)pKill(old,at,.06);
 if(sec==='fin')PST.finEnd=at+(b.duration-PM.fin);return true;}
function pNextBar(){const t=now()+.08,v=PST.cur;if(!v)return t;const k=Math.ceil((t-v.t0)/PM.bar);return v.t0+Math.max(1,k)*PM.bar;}
function pGo(sec){if(!PST.buf||PST.sec===sec)return;if(!PST.on||!PST.cur){PST.on=pStart(sec,now()+.05,sec==='fin'?0:.6);return;}pStart(sec,pNextBar(),0);}
function pStop(len){const v=PST.cur;PST.cur=null;PST.sec='';PST.on=false;if(v&&AU.ctx)pKill(v,now(),len||1);}
function pFx(k,vol){const b=PST.fx[k];if(!b||!sfxOK()||!E.ok||!AU.allowed(AU.sfx)||!budgetOK({},crit()))return false;let s,v;const nodes=[];try{const c=AU.ctx;s=c.createBufferSource();nodes.push(s);const g=c.createGain();nodes.push(g);s.buffer=b;s.playbackRate.value=Math.pow(2,rr(-30,30)/1200);g.gain.value=(vol||.6)*rr(.9,1.05);s.connect(g);g.connect(crit());v=AU.track(s,nodes,false);s.start(now()+.005);return true;}catch(e){AU.abort(s,nodes,v);return false;}}
function victoire(t){if(PST.on&&PST.buf){pGo('fin');pFx('vaincu',.7);return;}fanfare(t);}
function pTick(g){if(!E.ok)return;
 if(PST.ctx!==AU.ctx){PST.ctx=AU.ctx;PST.buf=null;PST.cur=null;PST.on=false;PST.sec='';PST.fx={};PST.fail=0;PST.job=null;PST.fxJob={};PST.fxFail={};}
 const fight=g.inRun&&g.bossV70&&g.boss&&!g.lost;
 pPump(fight);if(fight){pLoad();if(pOK()&&PST.buf)pGo(g.bossPh>=2?'a':'b');}
 if(PST.on){if(PST.sec==='fin'){if(!META.set||META.set.music<=0)pStop(.1);else if(now()>PST.finEnd-.2){PST.on=false;PST.cur=null;PST.sec='';}}
  else if(!fight||!AU.allowed(AU.mus))pStop(g.lost?1.4:.8);}
 if(!PST.on&&g.mode!=='run'){PST.buf=null;PST.fx={};} /* release decoded boss tracks and FX after exit */}
try{if(typeof CM_EV==='object'&&CM_EV&&typeof CM_EV.on==='function'){
 CM_EV.on('boss.bouclier',d=>{try{if(!d||!E.ok||!ctxOK())return;if(d.etat==='enrage'&&PST.on)pGo('a');}catch(_){}});
}}catch(e){}
AU.fxPiste=k=>{try{return pFx(k,k==='reforme'?.45:k==='brise'?.7:.55);}catch(e){return false;}};
AU.__son2={LOWEND,MUS_CAP,E,TH,INST,instMem,trim:instTrim,play:(n,m,t,d,v)=>inst(n,m,t,d,v,AU.sfx,{}),version:'2.3.0',rvTest:{lcgSaute,irTranche,irEtat,IR_WORKER},piste:PST,fx:{riser,earcon,creatureCry,impact,fanfare,defeat,ambEvent,ambSet}};
/* N174 : même admission pour les appels directs historiques et modernes.
   La priorité du secours est locale à l'appel synchrone ; aucune minuterie. */
let legacyPriority=0;
for(const [name,index] of [['tone',5],['noise',4]]){
 const fn=AU[name];AU[name]=function(){const dest=arguments[index];if(dest!==this.mus&&dest!==this.rev&&this.sfxCount()>=sfxLimit(legacyPriority))return;return fn.apply(this,arguments);};
}
for(const [name,priority] of [['alarm',2],['boom',1],['zap',1]]){
 const fn=OLD[name];OLD[name]=function(){const prev=legacyPriority;legacyPriority=Math.max(prev,priority);try{return fn.apply(this,arguments);}finally{legacyPriority=prev;}};
}
})();
