/* =====================================================================
   v76 — MODULE « nuage » : sauvegarde de la partie dans le Google Drive du joueur (dossier caché du jeu)
   Chargé à la demande (menu ouvert, ou sauvegarde automatique active). La connexion est dans plateforme/23y_nuage.js.
   Règles (recommandations de Google pour la sauvegarde en ligne des jeux) :
   - Le jeu n'écrase JAMAIS une partie sans le dire. Le Drive n'est remplacé sans question que s'il n'a pas bougé
     depuis la dernière synchronisation de CE téléphone. Sinon (autre téléphone, nouvelle installation) : le joueur choisit,
     avec le résumé des deux parties sous les yeux.
   - Avant de remplacer la partie du téléphone : copie de secours (celle de l'import, « Copie avant remplacement »).
     Avant de remplacer celle du Drive après un choix : la partie du Drive est gardée sur le téléphone
     (Réglages › Récupération › « Copie Google Drive remplacée »).
   - Jamais pendant une sortie, jamais si l'écriture est en pause, jamais pendant une autre opération de sauvegarde.
   - Le fichier envoyé est l'enveloppe exacte de la sauvegarde ({v:1,S,M}) ; le résumé (planète, sorties, étoiles,
     empreinte) voyage à côté, dans les propriétés du fichier, pour décider sans tout télécharger.
   ===================================================================== */
(()=>{
const FICHIER='castaway_sauvegarde.json',API='https://www.googleapis.com/drive/v3/files',UP='https://www.googleapis.com/upload/drive/v3/files',COPIE='cm_nuage_copie';
const AUTO_MS=10*60000;let occupe=false,choixOuvert=0,tic=null;
const enAttente=()=>choixOuvert&&Date.now()-choixOuvert<10*60000;   // une question posée ou en file d'attente (oubliée au bout de 10 min)
const N=()=>CM_NUAGE.etat();
const hex=a=>Array.from(a,x=>x.toString(16).padStart(2,'0')).join('');
/* empreinte de la PROGRESSION : la sauvegarde sans ses horodatages (S._t, S.last, S.drT changent sans que l'on joue),
   clés triées. Deux parties de même empreinte sont la même partie. */
const VOLATILS=['_t','last','drT'];
function canon(v){if(Array.isArray(v))return '['+v.map(canon).join(',')+']';if(v&&typeof v==='object')return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canon(v[k])).join(',')+'}';return JSON.stringify(v===undefined?null:v);}
async function empreinte(env){const S0=Object.assign({},env.S);for(const k of VOLATILS)delete S0[k];
  const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canon({v:env.v,S:S0,M:env.M})));return hex(new Uint8Array(b).slice(0,12));}
const libre=()=>(mode==='hub'||mode==='menu')&&saveCanWrite()&&!CM_TX85.busy();
function resume(e){const s=e&&e.S||{},m=e&&e.M||{};return {planete:String(Number.isInteger(s.planet)?s.planet:0),sorties:String(s.runs|0),etoiles:String(Math.max(0,Math.floor(+m.stars||0))),sv:String(s.sv|0),ver:String(cmVer76()||'').slice(0,20)};}

/* ---- décision, sans effet : quoi faire avec la partie du téléphone (empreinte hL, dernière synchro base) et celle du Drive (R) */
function decide(hL,base,R,neuf){const Rh=R&&R.appProperties&&R.appProperties.h;
  if(!R||!Rh)return 'envoyer';
  if(Rh===hL)return 'egal';
  if(neuf)return 'proposer';                 // partie neuve sur ce téléphone, une partie existe sur le Drive
  if(base&&Rh===base)return 'envoyer';        // le Drive n'a pas bougé depuis notre dernière synchro
  if(base&&hL===base)return 'proposer';       // ce téléphone n'a pas bougé, le Drive oui (autre appareil)
  return 'conflit';}                           // les deux ont bougé, ou première synchro de ce téléphone

/* ---- accès au Drive */
function erreur(code,msg){const e=new Error(msg||('http '+code));e.code=code;return e;}
async function appel(url,opt){const j=CM_NUAGE.jeton();if(!j)throw erreur(401,'jeton');
  let r;try{r=await fetch(url,Object.assign({},opt,{headers:Object.assign({Authorization:'Bearer '+j},opt&&opt.headers||{})}));}catch(e){throw erreur(0,'reseau');}
  if(r.status===401){CM_NUAGE.oublieJeton();CM_NUAGE.note({besoin:true});throw erreur(401);}
  if(!r.ok)throw erreur(r.status);return r;}
async function distant(){const q=new URLSearchParams({spaces:'appDataFolder',q:"name='"+FICHIER+"' and trashed=false",fields:'files(id,modifiedTime,appProperties)',orderBy:'modifiedTime desc',pageSize:'5'});
  const d=await (await appel(API+'?'+q.toString())).json();const f=d&&Array.isArray(d.files)?d.files[0]:null;return f&&typeof f.id==='string'?f:null;}
async function telecharge(id){const t=await (await appel(API+'/'+encodeURIComponent(id)+'?alt=media')).text();let e=null;try{e=JSON.parse(t);}catch(_){}
  if(!e||e.v!==1||!e.S||typeof e.S!=='object'||!e.M||typeof e.M!=='object'||!cmImportShape119(e))throw erreur(422,'contenu');return {t,e};}
async function envoie(txt,env,h,id){const meta={appProperties:Object.assign(resume(env),{h,t:String(Date.now())})};if(!id){meta.name=FICHIER;meta.parents=['appDataFolder'];}
  const a=new Uint8Array(12);crypto.getRandomValues(a);const bd='cm76'+hex(a);
  const corps='--'+bd+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(meta)+'\r\n--'+bd+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+txt+'\r\n--'+bd+'--\r\n';
  const url=(id?UP+'/'+encodeURIComponent(id):UP)+'?uploadType=multipart&fields=id,modifiedTime,appProperties';
  const f=await (await appel(url,{method:id?'PATCH':'POST',headers:{'Content-Type':'multipart/related; boundary='+bd},body:corps})).json();
  if(!f||typeof f.id!=='string'||!f.appProperties||f.appProperties.h!==h)throw erreur(502,'envoi');return f;}

/* ---- la partie du téléphone, telle qu'elle est écrite sur le disque */
function local(){if(!save())return null;const t=localStorage.getItem(KEY+'_env');if(!t)return null;try{const e=JSON.parse(t);return e&&e.v===1?{t,e}:null;}catch(_){return null;}}

/* ---- synchronisation. interactif = demandée par le joueur (messages) ; sinon automatique (silencieuse) */
async function synchro(interactif){if(occupe||enAttente())return 'occupe';
  if(!CM_NUAGE.jeton()){if(interactif)menu();return 'connexion';}
  if(!libre()){if(interactif)toast(_t('Sauvegarde Google Drive : réessaie depuis la base.'));return 'attente';}
  occupe=true;
  try{const L=local();if(!L)return 'attente';const hL=await empreinte(L.e);const R=await distant();const o=N();
    const d=decide(hL,o.base,R,!hasGame());
    if(d==='egal'){CM_NUAGE.note({base:hL,fid:R.id,t:Date.now()});if(interactif)toast(_t('Partie à jour sur Google Drive ✓'));return d;}
    if(d==='envoyer'){if(!libre())return 'attente';const f=await envoie(L.t,L.e,hL,R&&R.id);CM_NUAGE.note({base:hL,fid:f.id,t:Date.now()});if(interactif)toast(_t('Partie sauvegardée sur Google Drive ✓'));return d;}
    if(!libre())return 'attente';
    occupe=false;choix(d,L,hL,R);return d;
  }catch(e){CM_EV.journal('NUAGE_ERREUR',{name:'Nuage'+(e&&e.code|0)});
    if(interactif)toast(e&&e.code===401?_t('Google Drive : reconnecte-toi.'):_t('Google Drive ne répond pas. Ta partie reste sur ce téléphone.'));return 'erreur';}
  finally{occupe=false;}}

function carte(titre,r,date){const p=PLANETS[Math.min(PLANETS.length-1,Math.max(0,parseInt(r.planete,10)||0))];
  return '<div class="set" style="display:block;text-align:left"><b>'+titre+'</b><br>🪐 '+_t(p.n)+' · 🚀 '+(parseInt(r.sorties,10)||0)+' '+_t('sorties')+' · ★ '+(parseInt(r.etoiles,10)||0)+(date?'<br><span class="mu">'+date+'</span>':'')+'</div>';}
const quand=t=>{const n=parseInt(t,10);if(!(n>0))return '';try{return new Date(n).toLocaleString(LANG,{dateStyle:'medium',timeStyle:'short'});}catch(e){return new Date(n).toLocaleString();}};

/* ---- le joueur choisit entre la partie du téléphone et celle du Drive */
/* La question passe par la file des fenêtres du jeu : elle ne recouvre jamais une autre fenêtre, et n'est jamais recouverte.
   À l'écran titre, sans fenêtre ouverte, elle s'affiche tout de suite (nouvelle installation). */
function choix(d,L,hL,R){choixOuvert=Date.now();const ouvre=()=>question(d,L,hL,R);
  if(mode==='menu'&&!$('modal').classList.contains('show'))ouvre();else enqueue(ouvre);}
function question(d,L,hL,R){choixOuvert=Date.now();const rl=resume(L.e),rr=R.appProperties||{};
  const ttr=d==='proposer'?_t('Une partie existe sur ton Google Drive'):_t('Deux parties différentes');
  const txt=d==='proposer'?_t('Tu peux la reprendre ici. La partie de ce téléphone sera gardée en copie de secours.'):_t('Ce téléphone et ton Google Drive n’ont pas la même partie. Laquelle veux-tu garder ? L’autre sera gardée en copie de secours.');
  modal('<div style="font-size:36px">☁️</div><div class="nm">'+ttr+'</div><p class="mu">'+txt+'</p>'+carte('📱 '+_t('Sur ce téléphone'),rl,quand(Date.now()))+carte('☁️ '+_t('Sur Google Drive'),rr,quand(rr.t)),
    [[_t('Reprendre celle du Drive'),()=>{choixOuvert=0;reprend(R);}],[_t('Garder ce téléphone'),()=>{choixOuvert=0;garde(R);}],[_t('Plus tard'),()=>{choixOuvert=0;},'back']]);}
async function reprend(R){if(occupe)return;occupe=true;
  try{const D=await telecharge(R.id);if(!libre()){toast(_t('Sauvegarde Google Drive : réessaie depuis la base.'));return;}
    const ok=cmApplySave76({S:D.e.S,META:D.e.M},'Impossible de reprendre la partie du Drive.','Partie reprise depuis Google Drive ✓');
    if(ok)CM_NUAGE.note({base:R.appProperties.h,fid:R.id,t:Date.now()});
  }catch(e){CM_EV.journal('NUAGE_ERREUR',{name:'Reprise'+(e&&e.code|0)});toast(_t('Impossible de reprendre la partie du Drive.'));}
  finally{occupe=false;}}
async function garde(R){if(occupe)return;occupe=true;
  try{const D=await telecharge(R.id);try{localStorage.setItem(COPIE,D.t);}catch(e){CM_EV.journal('NUAGE_COPIE',{name:'Nuage'});toast(_t('Mémoire pleine : la partie du Drive n’a pas été remplacée.'));return;}
    if(!libre()){toast(_t('Sauvegarde Google Drive : réessaie depuis la base.'));return;}
    const L=local();if(!L)return;const hL=await empreinte(L.e);const f=await envoie(L.t,L.e,hL,R.id);CM_NUAGE.note({base:hL,fid:f.id,t:Date.now()});toast(_t('Partie sauvegardée sur Google Drive ✓'));
  }catch(e){CM_EV.journal('NUAGE_ERREUR',{name:'Garde'+(e&&e.code|0)});toast(_t('Google Drive ne répond pas. Ta partie reste sur ce téléphone.'));}
  finally{occupe=false;}}

/* ---- reprise demandée depuis le menu (toujours avec confirmation) */
async function reprendDepuisMenu(){if(occupe)return;if(!libre()){toast(_t('Sauvegarde Google Drive : réessaie depuis la base.'));return;}
  let R=null;try{R=await distant();}catch(e){toast(_t('Google Drive ne répond pas. Ta partie reste sur ce téléphone.'));return;}
  if(!R||!R.appProperties){toast(_t('Aucune partie sur ton Google Drive.'));return;}
  const L=local();if(!L)return;choix('proposer',L,await empreinte(L.e),R);}

function deconnecte(){const j=CM_NUAGE.jeton();CM_NUAGE.oublieJeton();CM_NUAGE.note({lie:false,auto:false,base:null,fid:null,t:0,besoin:false});
  if(j){try{fetch('https://oauth2.googleapis.com/revoke',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'token='+encodeURIComponent(j)}).catch(()=>{});}catch(e){}}
  toast(_t('Google Drive déconnecté. Ta partie reste sur ce téléphone.'));}

/* ---- menu (Réglages › Sauvegarde Google Drive) */
function menu(){const o=N(),j=CM_NUAGE.jeton();let html='<div style="font-size:36px">☁️</div><div class="nm">'+_t('Sauvegarde Google Drive')+'</div>',b;
  if(!o.lie){html+='<p class="mu">'+_t('Copie ta partie dans ton compte Google, dans un dossier caché réservé au jeu. Si tu changes de téléphone, tu la retrouves.')+'</p>';
    b=[[_t('Connecter Google Drive'),()=>{CM_NUAGE.note({auto:true});CM_NUAGE.connecte(false);}],[_t('Fermer'),null,'back']];}
  else if(!j){html+='<p class="mu">'+_t('La connexion à Google Drive a expiré.')+'</p>'+(o.t?'<p class="mu">'+_t('Dernière sauvegarde :')+' '+quand(o.t)+'</p>':'');
    b=[[_t('Reconnecter'),()=>CM_NUAGE.connecte(false)],[_t('Déconnecter'),deconnecte],[_t('Fermer'),null,'back']];}
  else{html+='<p class="mu">'+(o.t?_t('Dernière sauvegarde :')+' '+quand(o.t):_t('Pas encore de sauvegarde sur Google Drive.'))+'</p><p class="mu">'+_t('Sauvegarde automatique :')+' '+(o.auto?_t('Oui'):_t('Non'))+'</p>';
    b=[[_t('Sauvegarder maintenant'),()=>synchro(true)],[_t('Reprendre la partie du Drive'),reprendDepuisMenu],[o.auto?_t('Automatique : non'):_t('Automatique : oui'),()=>{CM_NUAGE.note({auto:!o.auto});menu();}],[_t('Déconnecter'),deconnecte],[_t('Fermer'),null,'back']];}
  modal(html,b);}

/* ---- automatique : au démarrage, toutes les 10 minutes à la base, et quand le jeu passe en arrière-plan */
function auto(){const o=N();return o.auto&&o.lie&&!!CM_NUAGE.jeton();}
function demarre(){if(tic)return;
  tic=setInterval(()=>{if(auto()&&libre()&&Date.now()-(N().t||0)>AUTO_MS)synchro(false);},30000);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&auto()&&libre())synchro(false);});
  let r=CM_NUAGE.dernierRetour();if(r&&r.jeux)r=null; /* v77 : un retour des classements ne concerne pas Drive */
  if(r&&r.ok&&!r.silencieux){try{sessionStorage.removeItem('cm_nuage_retour');}catch(e){}toast(_t('Google Drive connecté ✓'));setTimeout(()=>synchro(true),1500);}
  else{if(r&&!r.ok&&!r.silencieux){try{sessionStorage.removeItem('cm_nuage_retour');}catch(e){}toast(_t('Connexion à Google Drive annulée.'));}if(auto())setTimeout(()=>synchro(false),3000);}}

CM_MOD.pret('nuage',{menu,synchro,decide,demarre,_interne:{empreinte,resume,distant,FICHIER,COPIE}});
})();
