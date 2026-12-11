/* =====================================================================
   v77 — MODULE « classement » : classements mondiaux par Google Play Jeux
   Chargé à la demande (menu ouvert, ou retour de Google après « Se connecter »). La connexion est dans plateforme/23y_nuage.js
   (même identifiant que la sauvegarde Drive, permission « games » demandée à part, seulement si le joueur le choisit).
   - Trois classements : meilleur butin en une sortie, progression (planète atteinte + Odyssées), plus longue série de coups.
   - Les scores viennent des records déjà gardés par le jeu (S.recs, planète, Odyssées) : rien de nouveau n'est mesuré.
   - Un score n'est envoyé que s'il dépasse le dernier envoyé (noté sur ce téléphone) ; jamais pendant une sortie.
   - Aucun serveur du développeur : Google classe les joueurs et affiche leur nom Play Jeux.
   - Rien n'est actif tant que CM_CLASSEMENT_IDS (noyau/00d_nuage_reglage.js) est vide.
   ===================================================================== */
(()=>{
const API='https://games.googleapis.com/games/v1/leaderboards/';
const NOMS={butin:()=>_t('Meilleur butin en une sortie'),rang:()=>_t('Le plus loin dans l’espace'),combo:()=>_t('Plus longue série de coups')};
const ICO={butin:'🎒',rang:'🚀',combo:'⛏️'};
let occupe=false,ouvert=0;
const ids=()=>Object.keys(CM_CLASSEMENT_IDS).filter(k=>/^[A-Za-z0-9_-]{6,40}$/.test(CM_CLASSEMENT_IDS[k]||''));
const jeton=()=>CM_NUAGE.jeton(CM_NUAGE.JEUX);
/* ---- les scores du joueur, tirés de ce que le jeu garde déjà */
function scores(){const r=S&&S.recs&&typeof S.recs==='object'?S.recs:{};let butin=0,combo=0;
  for(const k in r){const v=r[k];if(v&&typeof v==='object'){if(Number.isFinite(v.tot))butin=Math.max(butin,Math.floor(v.tot));if(Number.isFinite(v.combo))combo=Math.max(combo,Math.floor(v.combo));}}
  const rang=Math.max(0,((META&&META.ng)|0)*100+(HOMEP()|0)+1);return {butin,rang,combo};}
const envoyes=()=>{const c=CM_NUAGE.etat().cl;return c&&typeof c==='object'?c:{};};
function aEnvoyer(){const s=scores(),e=envoyes(),out={};for(const k of ids())if(s[k]>0&&s[k]>(e[k]|0))out[k]=s[k];return out;}
/* ---- appels à Google */
function erreur(code,msg){const e=new Error(msg||('http '+code));e.code=code;return e;}
async function appel(url,opt){const j=jeton();if(!j)throw erreur(401,'jeton');let r;
  try{r=await fetch(url,Object.assign({},opt,{headers:Object.assign({Authorization:'Bearer '+j},opt&&opt.headers||{})}));}catch(e){throw erreur(0,'reseau');}
  if(r.status===401){CM_NUAGE.oublieJeton();throw erreur(401);}if(!r.ok)throw erreur(r.status);return r.json();}
async function envoie(){if(occupe||!jeton()||!(mode==='hub'||mode==='menu'))return 0;const a=aEnvoyer(),ks=Object.keys(a);if(!ks.length)return 0;occupe=true;let n=0;
  try{for(const k of ks){const q=new URLSearchParams({score:String(a[k]),language:(typeof LANG==='string'?LANG:'fr')});
      await appel(API+encodeURIComponent(CM_CLASSEMENT_IDS[k])+'/scores?'+q.toString(),{method:'POST'});
      CM_NUAGE.note({cl:Object.assign(envoyes(),{[k]:a[k]})});n++;}}
  catch(e){try{CM_EV.journal('CLASSEMENT_ENVOI',{name:'Classement',message:String(e.code||e.message)});}catch(_){}}
  finally{occupe=false;}return n;}
async function lit(k){const id=encodeURIComponent(CM_CLASSEMENT_IDS[k]);
  const top=await appel(API+id+'/scores/PUBLIC?timeSpan=ALL_TIME&maxResults=5');
  let moi=top&&top.playerScore||null;
  if(!moi){try{const w=await appel(API+id+'/window/PUBLIC?timeSpan=ALL_TIME&maxResults=1&returnTopIfAbsent=false');moi=w&&w.playerScore||null;}catch(_){}}
  const it=(top&&Array.isArray(top.items)?top.items:[]).slice(0,5).map(x=>({rang:String(x.formattedScoreRank||x.scoreRank||''),nom:String(x.player&&x.player.displayName||'?').slice(0,24),score:String(x.formattedScore||x.scoreValue||'')}));
  return {it,moi:moi?{rang:String(moi.formattedScoreRank||moi.scoreRank||''),score:String(moi.formattedScore||moi.scoreValue||'')}:null};}
/* ---- écran */
function ligne(r,moi){return '<div class="row" style="justify-content:space-between;gap:8px;padding:3px 0;'+(moi?'color:#ffd23f;font-weight:800':'')+'"><span>'+esc(r.rang)+'. '+esc(r.nom)+'</span><b>'+esc(r.score)+'</b></div>';}
function corps(data){let h='';for(const k of ids()){const d=data&&data[k];h+='<div class="card" style="text-align:left;margin-top:8px"><div class="nm" style="font-size:14px">'+ICO[k]+' '+NOMS[k]()+'</div>';
    if(!d)h+='<div class="mu">'+_t('Chargement…')+'</div>';else if(d.err)h+='<div class="mu">'+_t('Classement indisponible pour l’instant.')+'</div>';
    else{h+=d.it.length?d.it.map(r=>ligne(r,false)).join(''):'<div class="mu">'+_t('Personne pour l’instant : sois le premier !')+'</div>';if(d.moi)h+=ligne({rang:d.moi.rang,nom:_t('Toi'),score:d.moi.score},true);}
    h+='</div>';}return h;}
async function menu(){if(!cmClassementActif77())return;const t=Date.now();ouvert=t;
  if(!jeton()){const relie=CM_NUAGE.etat().jeux;
    modal('<div style="font-size:36px">🏆</div><div class="nm">'+_t('Classements mondiaux')+'</div><p class="mu">'+_t('Compare tes records à ceux des joueurs du monde entier, avec ton nom Google Play Jeux. Seuls tes records sont envoyés.')+'</p>',
      [[relie?_t('Reconnecter'):_t('Se connecter avec Google'),()=>CM_NUAGE.connecte(false,true)],[_t('Fermer'),null,'back']]);return;}
  await envoie();const data={};const rend=()=>{if(ouvert!==t)return;const el=document.querySelector('#modal.show .cm-cl77');if(el)el.innerHTML=corps(data);};
  modal('<div style="font-size:36px">🏆</div><div class="nm">'+_t('Classements mondiaux')+'</div><div class="cm-cl77" style="max-height:52vh;overflow:auto">'+corps(data)+'</div>',[[_t('Fermer'),()=>{ouvert=0;},'back']]);
  for(const k of ids()){try{data[k]=await lit(k);}catch(e){data[k]={err:1};if(e.code===401){ouvert=0;break;}}rend();}}
function demarre(){const r=CM_NUAGE.dernierRetour();if(r&&r.jeux){try{sessionStorage.removeItem('cm_nuage_retour');}catch(e){}
    if(r.ok){if(!r.silencieux)toast(_t('Classements mondiaux reliés ✓'));setTimeout(()=>{envoie().then(()=>{if(!r.silencieux)menu();});},1200);}
    else if(!r.silencieux)toast(_t('Connexion aux classements annulée.'));}
  setInterval(()=>{if(jeton()&&Object.keys(aEnvoyer()).length)envoie();},60000);}
CM_MOD.pret('classement',{menu,demarre,envoie,_interne:{scores,aEnvoyer,lit,ids}});
})();
