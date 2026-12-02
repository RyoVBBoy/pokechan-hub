/* ===================== スマホに届く通知（受け取る側） =====================
   sw.js（通知の受け取り）を登録し、利用者が「通知をオン」にしたら、サーバー（/api/me/push）に宛先を登録する。
   iPhone は「ホーム画面に追加」したアイコンから開いたときだけ通知を受け取れる（Apple の決まり）。 */
const PUSH={sub:null,ready:false};
const isIOS=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const isStandalone=(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true;
const pushSupported=()=>location.protocol==='https:'&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
/* オフライン（2026/12/01）のため、https のほか localhost（確かめる用）でも登録する。file:// では登録しない */
if(window.isSecureContext&&location.protocol!=='file:'&&'serviceWorker' in navigator)
  navigator.serviceWorker.register('sw.js').then(r=>r.pushManager?r.pushManager.getSubscription():null).then(s=>{PUSH.sub=s||null;PUSH.ready=true}).catch(()=>{PUSH.ready=true});
const u8=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0));
async function pushOn(){
  if(!AUTH.user){toast('通知を受け取るにはログインしてください');nav('#/account');return false}
  const perm=await Notification.requestPermission();
  if(perm!=='granted'){toast('通知が許可されませんでした');return false}
  try{
    const reg=await navigator.serviceWorker.ready,{key}=await authFetch('/api/push/key');
    let sub=await reg.pushManager.getSubscription();
    if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:u8(key)});
    await authFetch('/api/me/push',sub.toJSON());PUSH.sub=sub;toast('通知をオンにしました');return true;
  }catch(e){toast('通知をオンにできませんでした：'+(e.message||e));return false}
}
/* 通知をオフにする（G04・2026/12/02）：前は、サーバーから外せなくても・ブラウザで止められなくても「オフにしました」と出していた。
   いまは、ブラウザで止められたか（unsubscribe）とサーバーから外せたかを分けて知らせる。サーバーから外せなかった宛先は、
   端末だけが知る鍵を残して、つながったときに外す（pushFlushPending） */
async function pushOff(){
  const s=PUSH.sub;if(!s)return true;
  const j=s.toJSON?s.toJSON():{},ep=s.endpoint,au=j.keys&&j.keys.auth;
  let srv=false,un=false;
  try{await authFetch('/api/me/push/delete',{endpoint:ep});srv=true}catch(e){}
  try{un=(await s.unsubscribe())!==false}catch(e){un=false}
  if(!srv&&au)pushQueueUnsub(ep,au);
  if(un){PUSH.sub=null;PUSH_SYNC=''}
  if(un&&srv){toast('通知をオフにしました');return true}
  if(un){toast('この端末の通知は止めました。サーバーの登録は、つながったときに消します');return true}
  toast('通知をオフにできませんでした。電波のよいところでもう一度お試しください');return false;
}
/* ---- ログアウト・オフラインのときの守り（G04） ----
   ①サーバーから外せなかった宛先は、端末に {endpoint, auth} を残し、つながったら /api/push/unsub（ログインなし・鍵が一致するときだけ消える）で外す
   ②この端末でいまログインしている人の印（サーバーが通知に入れる o と同じ作り）を、Service Worker が読める場所（Cache Storage）に書く。
     ログアウト中・別の人の通知は、Service Worker が名前・本文を出さない一般の通知にする（オフラインでのログアウト・キューに残った通知・別のタブも同じ） */
const PUSH_PEND='pcpushunsub';
function pushQueueUnsub(ep,au){try{const a=JSON.parse(localStorage.getItem(PUSH_PEND)||'[]').filter(x=>x&&x.endpoint!==ep);a.push({endpoint:ep,auth:au});localStorage.setItem(PUSH_PEND,JSON.stringify(a.slice(-5)))}catch(e){}}
async function pushFlushPending(){
  let a=[];try{a=JSON.parse(localStorage.getItem(PUSH_PEND)||'[]')}catch(e){}
  if(!a.length||typeof COMM_API==='undefined'||!COMM_API)return;
  /* いまログインしている人がこの端末の宛先をまた使っているなら、それは消さない（登録し直しで持ち主が付けかわっている） */
  const cur=PUSH.sub&&AUTH.user?PUSH.sub.endpoint:'';
  const left=[];
  for(const x of a){if(x.endpoint===cur)continue;
    try{const r=await fetch(COMM_API+'/api/push/unsub',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(x)});if(!r.ok)left.push(x)}catch(e){left.push(x)}}
  try{left.length?localStorage.setItem(PUSH_PEND,JSON.stringify(left)):localStorage.removeItem(PUSH_PEND)}catch(e){}
}
async function pushOwnerOf(uid){const h=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('gkpush|'+uid)));return btoa(String.fromCharCode(...h)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'').slice(0,16)}
async function pushOwnerSet(uid){
  try{if(!window.caches||!window.isSecureContext)return;const c=await caches.open('gk-push-owner');
    await c.put('/__gk_push_owner',new Response(JSON.stringify({o:uid?await pushOwnerOf(uid):''}),{headers:{'Content-Type':'application/json'}}))}catch(e){}
}
/* ログアウトの前に、この端末の宛先をいまの人から外す（G04）。外せなければ①に残す。どちらでも②の印は空にする */
async function pushDetach(){
  const s=PUSH.sub;PUSH_SYNC='';
  await pushOwnerSet('');
  if(!s||!AUTH.user)return true;
  try{await authFetch('/api/me/push/delete',{endpoint:s.endpoint});return true}
  catch(e){const j=s.toJSON?s.toJSON():{};if(j.keys&&j.keys.auth)pushQueueUnsub(s.endpoint,j.keys.auth);return false}
}
window.addEventListener('online',()=>{pushFlushPending()});
setTimeout(()=>{pushFlushPending()},3000);
/* この端末で通知がオンなら、ログインしている人の宛先としてサーバーに登録し直す（2026/11/11 依頼主：自分には届くのに友人には届かない）。
   前は「オンにする」を押したときだけ登録していたので、ほかのアカウントでオンにした端末・サーバー側で消えた宛先は、画面ではオンなのに届かなかった */
let PUSH_SYNC='';
function pushResync(){
  try{if(!PUSH.sub||!window.Notification||Notification.permission!=='granted'||!AUTH.user||!AUTH.profile)return;
    const k=AUTH.user.uid+'|'+PUSH.sub.endpoint;if(PUSH_SYNC===k)return;PUSH_SYNC=k;
    authFetch('/api/me/push',PUSH.sub.toJSON()).then(()=>{try{const ep=PUSH.sub&&PUSH.sub.endpoint,a=JSON.parse(localStorage.getItem(PUSH_PEND)||'[]').filter(x=>x.endpoint!==ep);a.length?localStorage.setItem(PUSH_PEND,JSON.stringify(a)):localStorage.removeItem(PUSH_PEND)}catch(e){}}).catch(()=>{PUSH_SYNC=''})}catch(e){}
}
/* 通知の設定の欄（メニューの「設定」とお知らせの画面に出す） */
function pushRow(el,compact,list){
  if(!el)return;
  const on=PUSH.sub&&window.Notification&&Notification.permission==='granted';
  /* 左から出るメニューの設定（2026/11/10 依頼主「X の設定画面のようなリスト」）：1行＝絵・名前・右にオン/オフ（説明は使えない・ブロック中のときだけ） */
  if(list){
    const row=(sub,right,attr)=>`<${attr?'button':'div'} class="dr-row"${attr||''}>${drRowIn(I.bell,'スマホへの通知',sub,right)}</${attr?'button':'div'}>`;
    const tg=v=>`<span class="dr-tg" role="switch" aria-checked="${v}" aria-label="スマホへの通知"><i></i></span>`,bd=t=>`<span class="dr-rv">${t}</span>`;
    if(!pushSupported())el.innerHTML=row(isIOS&&!isStandalone&&location.protocol==='https:'?'Safari の共有ボタン（□に↑）→「ホーム画面に追加」で追加したアイコンから開くと使えます':'このブラウザは、スマホへの通知に対応していません',bd('使えません'));
    else if(window.Notification&&Notification.permission==='denied')el.innerHTML=row('端末（ブラウザ）の設定で、このサイトの通知を「許可」にしてください',bd('ブロック中'));
    else if(on)el.innerHTML=row('',tg(true),' data-push="off"')+`<button class="dr-row" data-push="test">${drRowIn(I.bell,'テスト通知を送る','',drChev())}</button>`;
    else el.innerHTML=row('',tg(false),' data-push="on"');
    el.onclick=async e=>{const b=e.target.closest('[data-push]');if(!b)return;b.disabled=true;
      if(b.dataset.push==='on')await pushOn();else if(b.dataset.push==='off')await pushOff();
      else{try{await authFetch('/api/me/push/test',{});toast('テスト通知を送りました')}catch(err){toast(err.message)}}
      pushRow(el,compact,list)};
    return;
  }
  const box=(t,btn)=>`<div class="push-row">${SVG(I.bell,18)}<div><div>${t}</div>${btn||''}</div></div>`;
  if(!pushSupported()){
    el.innerHTML=isIOS&&!isStandalone&&location.protocol==='https:'?box('iPhone で通知を受け取るには、Safari の<b>共有ボタン</b>（□に↑）→<b>「ホーム画面に追加」</b>を押し、追加したアイコンからこのサイトを開いてください。そこで「通知をオン」にできます。')
      :compact?'':box('このブラウザは、スマホへの通知に対応していません。');
    return;
  }
  if(window.Notification&&Notification.permission==='denied'){el.innerHTML=box('通知がブロックされています。端末（ブラウザ）の設定で、このサイトの通知を「許可」にしてください。');return}
  if(on){el.innerHTML=compact?'':box('<b>通知：オン</b>　メッセージ・いいね・フォローが届いたときに、スマホに届きます。',`<div class="push-b"><button class="btn btn-s" data-push="test">テスト通知を送る</button><button class="btn btn-s" data-push="off">オフにする</button></div>`)}
  else el.innerHTML=box('メッセージ・いいね・フォローが届いたときに、スマホに通知が届くようにできます。',`<div class="push-b"><button class="btn btn-p" data-push="on">${SVG(I.bell,16)}通知をオンにする</button></div>`);
  el.onclick=async e=>{const b=e.target.closest('[data-push]');if(!b)return;b.disabled=true;
    if(b.dataset.push==='on')await pushOn();else if(b.dataset.push==='off')await pushOff();
    else{try{await authFetch('/api/me/push/test',{});toast('テスト通知を送りました')}catch(err){toast(err.message)}}
    pushRow(el,compact)};
}

/* オフラインの知らせ（2026/12/01）：つながっていないときは画面の上に1行。図鑑・計算などは使える、投稿・メッセージ・集計は使えないと書く。
   送れなかった投稿・メッセージは書きかけとして残る（送れたと出さない） */
function offlineBar(){
  const off=navigator.onLine===false;let el=document.getElementById('offline-bar');
  if(!off){if(el)el.remove();document.documentElement.classList.remove('is-off');return}
  if(!el){el=document.createElement('div');el.id='offline-bar';el.setAttribute('role','status');document.body.prepend(el)}
  el.textContent='オフラインです。図鑑・ダメージ計算・タイプ相性・比較・育成・お気に入り・メモは使えます。投稿・メッセージ・使用率の読み込みはできません（書いたものは残ります）。';
  document.documentElement.classList.add('is-off');
}
addEventListener('online',offlineBar);addEventListener('offline',offlineBar);
/* つながり直したら、オフラインのあいだの変更（パーティ・お気に入り・戦術メモ）をすぐ合わせる（2026/12/02 監査。前は次の同期まで待った） */
addEventListener('online',()=>{if(typeof teamSync==='function'&&typeof AUTH!=='undefined'&&AUTH.user)teamSync(true)});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',offlineBar);else offlineBar();
