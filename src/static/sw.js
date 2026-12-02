/* Game Kid/s の Service Worker：①通知の受け取り ②オフライン（2026/12/01）
   オフライン：この版の画面の部品（index.html・app.js・app.css・アイコン）だけを版ごとの保存（gk-shell-<版>）に入れる。
   ・ページ（index.html）は通信を先に使い、つながらないときだけ保存したものを出す（新しい版をすぐ読む）
   ・名前に版の印が入った部品（assets/app.<印>.js 等）は保存を先に使う（中身が変わらないため）
   ・API（サーバー）・画像（/m/）・ほかのサイト・ログイン（/__/）は保存しない（送り先の確かめ・個人の中身を端末に残さない）
   ・新しい版を入れたら、前の版の保存を消す
   版の印と部品の一覧は tools/build.mjs が下の2つの印に入れる */
const SW_VER='__SW_VER__',SW_SHELL=__SW_SHELL__,SW_CACHE='gk-shell-'+SW_VER;
/* 入れるとき：部品を全部そろえられたときだけ新しい版にする（2026/12/02 監査：前は途中で失敗しても新しい版に切りかえ、
   古い保存を消していたので、通信が切れたまま開けなくなった）。失敗したら作りかけの保存を消して、古い版をそのまま使う */
self.addEventListener('install',e=>{e.waitUntil(caches.open(SW_CACHE).then(c=>c.addAll(SW_SHELL)).then(()=>self.skipWaiting(),err=>caches.delete(SW_CACHE).then(()=>{throw err})))});
/* この版の app.js の名前（ページの index.html がこの版のものかを見分ける） */
const SW_JS=SW_SHELL.find(f=>/^assets\/app\.[0-9a-f]+\.js$/.test(f))||'';
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('gk-shell-')&&k!==SW_CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url);if(u.origin!==self.location.origin)return;
  if(u.pathname.startsWith('/api/')||u.pathname.startsWith('/m/')||u.pathname.startsWith('/__/'))return;
  const scope=new URL(self.registration.scope);
  const rel=u.pathname.startsWith(scope.pathname)?u.pathname.slice(scope.pathname.length):u.pathname;
  /* ページを開く：通信を先に。だめなら保存した index.html */
  if(r.mode==='navigate'&&(rel===''||rel==='index.html')){
    /* 通信で読んだページは、この版の app.js を使うページのときだけ保存する（新しい版のページを古い版の保存に入れると、オフラインでは新しい app.js が無くて開けない） */
    e.respondWith(fetch(r).then(res=>{if(res.ok){const c=res.clone();c.text().then(t=>{if(SW_JS&&t.includes(SW_JS))return caches.open(SW_CACHE).then(x=>x.put('index.html',new Response(t,{headers:{'Content-Type':'text/html; charset=utf-8'}})))}).catch(()=>{})}return res})
      .catch(()=>caches.open(SW_CACHE).then(x=>x.match('index.html')).then(m=>m||Response.error())));return}
  /* 版の印が入った部品と、一覧にある部品：保存を先に */
  if(SW_SHELL.includes(rel)&&rel!==''&&rel!=='index.html'){
    e.respondWith(caches.open(SW_CACHE).then(x=>x.match(rel)).then(m=>m||fetch(r)));return}
});
/* 通知（G04・2026/12/02）：サーバーは受け取る人の印 o を入れる。この端末でいまログインしている人の印（ページが Cache Storage の
   gk-push-owner に書く）と違う・ログアウト中なら、名前・本文・行き先を出さない一般の通知にする
   （オフラインでログアウトした・ログアウトの前に届いて待っていた通知・別のタブでログアウトした、のどれでも同じ）。
   印の記録がまだ無い（前の版のページだけを開いた端末）ときは、前と同じに出す */
const SW_GENERIC={title:'Game Kid/s',body:'新しいお知らせがあります',url:'#/notif'};
const swOwner=()=>caches.open('gk-push-owner').then(c=>c.match('/__gk_push_owner')).then(r=>r?r.json():null).catch(()=>null);
self.addEventListener('push',e=>{
  let m={};try{m=e.data?e.data.json():{}}catch(_){m={body:e.data&&e.data.text()}}
  e.waitUntil(swOwner().then(rec=>{
    const mine=!m.o||!rec||(rec.o&&rec.o===m.o);
    const v=mine?{title:m.title||'Game Kid/s',body:m.body||'',url:m.url||'#/notif',tag:m.tag}:{...SW_GENERIC,tag:'gk-generic'};
    return self.registration.showNotification(v.title,{body:v.body,icon:'icon-192.png',badge:'badge-96.png',tag:v.tag||undefined,renotify:!!v.tag,data:{url:v.url}});
  }));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  const url=new URL(e.notification.data&&e.notification.data.url||'#/notif',self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{
    for(const c of cs){if('focus' in c){c.navigate?c.navigate(url).catch(()=>{}):0;return c.focus()}}
    return self.clients.openWindow(url);
  }));
});
