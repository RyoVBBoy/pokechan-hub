/* Game Kid/s の Service Worker：①通知の受け取り ②オフライン（2026/12/01）
   オフライン：この版の画面の部品（index.html・app.js・app.css・アイコン）だけを版ごとの保存（gk-shell-<版>）に入れる。
   ・ページ（index.html）は通信を先に使い、つながらないときだけ保存したものを出す（新しい版をすぐ読む）
   ・名前に版の印が入った部品（assets/app.<印>.js 等）は保存を先に使う（中身が変わらないため）
   ・API（サーバー）・画像（/m/）・ほかのサイト・ログイン（/__/）は保存しない（送り先の確かめ・個人の中身を端末に残さない）
   ・新しい版を入れたら、前の版の保存を消す
   __SW_VER__・__SW_SHELL__ は tools/build.mjs が入れる */
const SW_VER='__SW_VER__',SW_SHELL=__SW_SHELL__,SW_CACHE='gk-shell-'+SW_VER;
self.addEventListener('install',e=>{e.waitUntil(caches.open(SW_CACHE).then(c=>c.addAll(SW_SHELL)).catch(()=>{}).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('gk-shell-')&&k!==SW_CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url);if(u.origin!==self.location.origin)return;
  if(u.pathname.startsWith('/api/')||u.pathname.startsWith('/m/')||u.pathname.startsWith('/__/'))return;
  const scope=new URL(self.registration.scope);
  const rel=u.pathname.startsWith(scope.pathname)?u.pathname.slice(scope.pathname.length):u.pathname;
  /* ページを開く：通信を先に。だめなら保存した index.html */
  if(r.mode==='navigate'&&(rel===''||rel==='index.html')){
    e.respondWith(fetch(r).then(res=>{if(res.ok){const c=res.clone();caches.open(SW_CACHE).then(x=>x.put('index.html',c)).catch(()=>{})}return res})
      .catch(()=>caches.open(SW_CACHE).then(x=>x.match('index.html')).then(m=>m||Response.error())));return}
  /* 版の印が入った部品と、一覧にある部品：保存を先に */
  if(SW_SHELL.includes(rel)&&rel!==''&&rel!=='index.html'){
    e.respondWith(caches.open(SW_CACHE).then(x=>x.match(rel)).then(m=>m||fetch(r)));return}
});
self.addEventListener('push',e=>{
  let m={};try{m=e.data?e.data.json():{}}catch(_){m={body:e.data&&e.data.text()}}
  const title=m.title||'Game Kid/s';
  e.waitUntil(self.registration.showNotification(title,{body:m.body||'',icon:'icon-192.png',badge:'badge-96.png',tag:m.tag||undefined,renotify:!!m.tag,data:{url:m.url||'#/notif'}}));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  const url=new URL(e.notification.data&&e.notification.data.url||'#/notif',self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{
    for(const c of cs){if('focus' in c){c.navigate?c.navigate(url).catch(()=>{}):0;return c.focus()}}
    return self.clients.openWindow(url);
  }));
});
