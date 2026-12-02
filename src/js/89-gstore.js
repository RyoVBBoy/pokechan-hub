/* ===================== ゲームごとの保存（2026/12/01、多ゲームの段取り2・5） =====================
   お気に入り・履歴・パーティ・メモを、ゲームごとに分けて保存する共通の部品。
   ・ポケモンチャンピオンズは前からの保存のまま（pcfavs・pcmonrecent・pcteams・pcmemo と /api/me/favs 等）。前の版の画面・端末と食い違わない
   ・ほかのゲームは端末の鍵 gk.<ゲーム>.<種類>（{鍵:{v,at}}）、ログイン中はサーバー /api/me/gdata?game=&kind=（1つずつ at の新しいほう）
   ・アカウントを変えると gk.* をすべて消す（33-sync.js の userLocalReset）
   ゲームのモジュールは gsGet/gsSet/gsList だけを使い、ポケモンの番号の形などは自分で決める */
const GS_KINDS=['favs','hist','teams','memo'];
const gsKey=(game,kind)=>'gk.'+game+'.'+kind;
function gsAll(game,kind){try{const o=JSON.parse(localStorage.getItem(gsKey(game,kind))||'{}');return o&&typeof o==='object'&&!Array.isArray(o)?o:{}}catch(e){return {}}}
function gsSave(game,kind,o){try{localStorage.setItem(gsKey(game,kind),JSON.stringify(o));return true}catch(e){if(typeof storeWarn==='function')storeWarn();return false}}
const gsGet=(game,kind,id)=>{const e=gsAll(game,kind)[id];return e?e.v:undefined};
const gsList=(game,kind)=>Object.entries(gsAll(game,kind)).filter(([,e])=>e&&e.v!=null).sort((a,b)=>(b[1].at||0)-(a[1].at||0)).map(([id,e])=>({id,v:e.v,at:e.at}));
/* 値を変える（null で外す。外したことも at つきで残し、ほかの端末に伝わる）。保存できなければ false */
function gsSet(game,kind,id,v){
  if(game==='pokechamp'||!GS_KINDS.includes(kind))throw new Error('gsSet: '+game+'/'+kind);
  const o=gsAll(game,kind);o[id]={v:v===undefined?null:v,at:Date.now()};const ok=gsSave(game,kind,o);gsSoon(game,kind);return ok;
}
/* サーバーと合わせる：読んで、1つずつ新しいほうを残し、こちらが新しいものを送る */
const GS_T={};
function gsSoon(game,kind){if(typeof AUTH==='undefined'||!AUTH.user)return;const k=game+'/'+kind;clearTimeout(GS_T[k]);GS_T[k]=setTimeout(()=>gsSync(game,kind),1200)}
async function gsSync(game,kind){
  if(typeof AUTH==='undefined'||!AUTH.user)return true;
  const who=AUTH.user.uid;let j;
  try{j=await authFetch(`/api/me/gdata?game=${encodeURIComponent(game)}&kind=${encodeURIComponent(kind)}`)}catch(e){return false}
  if(!AUTH.user||AUTH.user.uid!==who)return false; /* 途中で人が切りかわったら書かない */
  const s=j.items||{},l=gsAll(game,kind);let ch=false;
  for(const [id,e] of Object.entries(s))if(e&&(!l[id]||(e.at||0)>(l[id].at||0))){l[id]=e;ch=true}
  if(ch)gsSave(game,kind,l);
  const up={};for(const [id,e] of Object.entries(l))if(!s[id]||(e.at||0)>(s[id].at||0))up[id]=e;
  if(!Object.keys(up).length)return true;
  try{await authFetch(`/api/me/gdata?game=${encodeURIComponent(game)}&kind=${encodeURIComponent(kind)}`,{items:up});return true}catch(e){return false}
}
/* アカウントを変えたとき：ゲームごとの端末の保存をすべて消す */
function gsReset(){try{Object.keys(localStorage).filter(k=>k.startsWith('gk.')).forEach(k=>localStorage.removeItem(k))}catch(e){}}
