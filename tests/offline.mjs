// オフライン（2026/12/01）：Service Worker が画面の部品だけを版ごとに保存し、通信がなくても図鑑・計算などが開けるか。
// API・画像は保存しない、新しい版で古い保存を消す、オフラインの知らせ、投稿は「送れた」と出さない。localhost で dist を配って確かめる
import {chromium} from 'playwright';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
let n=0;const ok=(c,m)=>{n++;if(!c){console.error('NG',m);process.exitCode=1}};
/* dist を写した場所から配る（あとで sw.js を書きかえて新しい版をまねるため） */
const DIR=fs.mkdtempSync('/tmp/gk-offline-');fs.cpSync(path.join(ROOT,'dist'),DIR,{recursive:true});
const TYPES={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.webmanifest':'application/manifest+json'};
/* DOWN：配り手が落ちた（接続を切る）。Playwright の setOffline は Service Worker の通信には効かないので、本当に届かない状態はこちらで作る */
let DOWN=false;const RQ=[];const srv=http.createServer((q,r)=>{if(DOWN){q.socket.destroy();return}RQ.push(new URL(q.url,'http://x').pathname);let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p==='/')p='/index.html';
  if(p.startsWith('/api/')){r.writeHead(200,{'Content-Type':'application/json'});r.end(JSON.stringify({notes:[],next:null}));return}
  const f=path.join(DIR,p);if(!f.startsWith(DIR)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end();return}
  /* 1回ごとに接続を閉じる（テストの配り手が接続を持ったままにして、新しい版の読み込みが止まることがあったため） */
  const buf=fs.readFileSync(f);r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream','Cache-Control':'no-cache','Content-Length':buf.length,'Connection':'close'});r.end(buf)});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));const BASE=`http://localhost:${srv.address().port}/`;
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
const ctx=await b.newContext({viewport:{width:390,height:844},locale:'ja-JP'});
await ctx.addInitScript(()=>{try{localStorage.setItem('pcstart','1')}catch(e){}});
const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.goto(BASE+'#/tools');
await pg.waitForFunction(()=>navigator.serviceWorker&&navigator.serviceWorker.ready.then(()=>true),null,{timeout:20000});
await pg.waitForFunction(async()=>(await caches.keys()).some(k=>k.startsWith('gk-shell-')),null,{timeout:20000});
await pg.reload();await pg.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:20000});
const c1=await pg.evaluate(async()=>{const ks=await caches.keys();const c=await caches.open(ks.find(k=>k.startsWith('gk-shell-')));return {ks,urls:(await c.keys()).map(r=>new URL(r.url).pathname)}});
ok(c1.ks.length===1,'保存は1つの版だけ '+JSON.stringify(c1.ks));
ok(c1.urls.some(u=>/\/assets\/app\.[0-9a-f]+\.js$/.test(u))&&c1.urls.some(u=>/app\.[0-9a-f]+\.css$/.test(u))&&c1.urls.includes('/index.html'),'画面の部品を保存 '+JSON.stringify(c1.urls));
ok(!c1.urls.some(u=>u.startsWith('/api/')||u.startsWith('/m/')),'API・画像は保存しない');
/* （順番：Playwright の通信を切るまねは Service Worker の通信にも残ることがあるので、版の入れかえは通信を切る前に確かめる） */
/* 新しい版：sw.js が変わると、新しい保存に入れかえて古い保存を消す */
const sw=fs.readFileSync(path.join(DIR,'sw.js'),'utf8');const v0=sw.match(/const SW_VER='([^']+)'/)[1];
fs.writeFileSync(path.join(DIR,'sw.js'),sw.replace(`const SW_VER='${v0}'`,`const SW_VER='${v0}x2'`));
await pg.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update()});
/* 0.5秒ごとに見る（毎フレーム caches を読むと、新しい版の入れかえが進まないことがあった） */
for(let t=0;t<40;t++){const ks=await pg.evaluate(()=>caches.keys());if(ks.length===1&&ks[0]==='gk-shell-'+v0+'x2')break;await new Promise(r=>setTimeout(r,500))}
const ks2=await pg.evaluate(()=>caches.keys());if(!(ks2.length===1))console.error('DBGRQ',RQ.slice(-12).join(' '),JSON.stringify(await pg.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();return {a:r.active&&r.active.state,i:r.installing&&r.installing.state}})));ok(ks2.length===1&&ks2[0]===`gk-shell-${v0}x2`,'新しい版で古い保存を消す '+JSON.stringify(ks2));
await pg.reload();await pg.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:20000});
/* 通信を切って開き直す */
await ctx.setOffline(true);await pg.reload();
await pg.waitForFunction(()=>document.querySelector('#view')&&document.querySelector('#view').children.length>0,null,{timeout:15000});
ok(await pg.evaluate(()=>!!document.getElementById('offline-bar')&&/オフライン/.test(document.getElementById('offline-bar').textContent)),'オフラインの知らせ');
for(const [h,sel,lab] of [['#/dex','#dl .row','図鑑'],['#/calc','#view .cv-vs, #view [data-c]','ダメージ計算'],['#/types','#view .tkb, #view button','タイプ相性'],['#/cmp/445-6','.cmp-pa','比較']]){
  await pg.evaluate(x=>{location.hash=x},h);const okk=await pg.waitForSelector(sel,{timeout:8000}).then(()=>true).catch(()=>false);ok(okk,'オフラインでも'+lab+'が開ける')}
/* 投稿・メッセージは「送れた」と出さない（通信の失敗の文で止まる） */
const r=await pg.evaluate(async()=>{try{await authFetch('/api/notes',{body:'オフラインの投稿'});return 'sent'}catch(e){return e.message}});
ok(r!=='sent'&&/通信できませんでした/.test(r),'オフラインの送信は失敗として扱う '+r);
await ctx.setOffline(false);await pg.evaluate(()=>dispatchEvent(new Event('online')));
ok(await pg.evaluate(()=>!document.getElementById('offline-bar')),'つながったら知らせを消す');
ok(await pg.evaluate(()=>{let n=0;const t0=teamSync,a0=AUTH.user;window.teamSync=()=>{n++};AUTH.user={uid:'x'};dispatchEvent(new Event('online'));window.teamSync=t0;AUTH.user=a0;return n===1}),'つながり直したら同期する（ログイン中）');
/* 2026/12/02 再点検：(1) 新しい版のページ（index.html）が届いても、まだ古い Service Worker なら古い版の保存に入れない */
{const html=fs.readFileSync(path.join(DIR,'index.html'),'utf8'),js=html.match(/assets\/app\.[0-9a-f]+\.js/)[0];
  fs.copyFileSync(path.join(DIR,js),path.join(DIR,'assets/app.ffffffffff.js'));fs.writeFileSync(path.join(DIR,'index.html'),html.replace(js,'assets/app.ffffffffff.js'));
  await pg.reload();await pg.waitForFunction(()=>document.querySelector('#view')&&document.querySelector('#view').children.length>0,null,{timeout:15000});
  const cached=await pg.evaluate(async()=>{const ks=await caches.keys();const c=await caches.open(ks[0]);const m=await c.match('index.html');return m?m.text():''});
  ok(cached.includes(js)&&!cached.includes('app.ffffffffff.js'),'新しい版のページを古い版の保存に入れない');
  DOWN=true;await ctx.setOffline(true);const p2=await ctx.newPage();const e2=[];p2.on('pageerror',e=>e2.push(e.message));p2.on('console',m=>e2.push('C:'+m.text().slice(0,150)));await p2.goto(BASE+'#/dex').catch(()=>{});
  ok(await p2.waitForSelector('#dl .row',{timeout:15000}).then(()=>true).catch(()=>false),'新しいタブで、通信なしで最初から開ける（保存した版で）');
  await p2.close();DOWN=false;await ctx.setOffline(false);
  fs.writeFileSync(path.join(DIR,'index.html'),html);fs.unlinkSync(path.join(DIR,'assets/app.ffffffffff.js'))}
/* (2) 新しい版の入れかえが途中で失敗したら（部品の1つが読めない）、古い版をそのまま使い、古い保存を消さない */
{const sw=fs.readFileSync(path.join(DIR,'sw.js'),'utf8'),v1=sw.match(/const SW_VER='([^']+)'/)[1];
  fs.writeFileSync(path.join(DIR,'sw.js'),sw.replace(`const SW_VER='${v1}'`,`const SW_VER='${v1}y3'`).replace('"logo.png"','"no-such-file.png"'));
  await pg.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();try{await r.update()}catch(e){}});
  for(let t=0;t<12;t++){await new Promise(r=>setTimeout(r,500))}
  const ks=await pg.evaluate(()=>caches.keys());
  ok(ks.length===1&&ks[0]===`gk-shell-${v1}`,'入れかえに失敗しても古い版の保存が残り、作りかけの保存は消す '+JSON.stringify(ks));
  DOWN=true;await ctx.setOffline(true);await pg.reload();
  ok(await pg.waitForFunction(()=>document.querySelector('#view')&&document.querySelector('#view').children.length>0,null,{timeout:15000}).then(()=>true).catch(()=>false),'入れかえに失敗したあとも、通信なしで開ける');
  DOWN=false;await ctx.setOffline(false)}
/* G10（2026/12/02）：(3) CSS だけが変わった新しい版のページ（app.js は同じ）を、古い版の保存に入れない（入れると、通信なしでは新しい CSS が無く見た目が崩れる） */
{const html=fs.readFileSync(path.join(DIR,'index.html'),'utf8'),css=html.match(/assets\/app\.[0-9a-f]+\.css/)[0];
  fs.copyFileSync(path.join(DIR,css),path.join(DIR,'assets/app.eeeeeeeeee.css'));fs.writeFileSync(path.join(DIR,'index.html'),html.replace(css,'assets/app.eeeeeeeeee.css'));
  await pg.reload();await pg.waitForFunction(()=>document.querySelector('#view')&&document.querySelector('#view').children.length>0,null,{timeout:15000});await new Promise(r=>setTimeout(r,600));
  const cached=await pg.evaluate(async()=>{const ks=await caches.keys();const c=await caches.open(ks.find(k=>k.startsWith('gk-shell-')));const m=await c.match('index.html');return m?m.text():''});
  ok(cached.includes(css)&&!cached.includes('app.eeeeeeeeee.css'),'G10 CSS だけが変わった新しい版のページも、古い版の保存に入れない');
  DOWN=true;await ctx.setOffline(true);const p3=await ctx.newPage();await p3.goto(BASE+'#/dex').catch(()=>{});
  const styled=await p3.waitForSelector('#dl .row',{timeout:15000}).then(()=>p3.evaluate(()=>[...document.styleSheets].some(x=>{try{return x.cssRules.length>50}catch(e){return false}}))).catch(()=>false);
  ok(styled,'G10 CSS だけの更新のあとも、通信なしで見た目（CSS）ごと開ける');
  await p3.close();DOWN=false;await ctx.setOffline(false);
  fs.writeFileSync(path.join(DIR,'index.html'),html);fs.unlinkSync(path.join(DIR,'assets/app.eeeeeeeeee.css'))}
/* (4) 部品が同じでページ（HTML・設定）だけが変わった：同じ部品を使うので保存してよい（通信なしで新しいページが開ける） */
{const html=fs.readFileSync(path.join(DIR,'index.html'),'utf8');
  fs.writeFileSync(path.join(DIR,'index.html'),html.replace('</body>','<!-- g10-html-only --></body>'));
  await pg.reload();await pg.waitForFunction(()=>document.querySelector('#view')&&document.querySelector('#view').children.length>0,null,{timeout:15000});
  let got='';for(let t=0;t<20;t++){got=await pg.evaluate(async()=>{const ks=await caches.keys();const c=await caches.open(ks.find(k=>k.startsWith('gk-shell-')));const m=await c.match('index.html');return m?m.text():''});if(got.includes('g10-html-only'))break;await new Promise(r=>setTimeout(r,200))}
  ok(got.includes('g10-html-only'),'G10 部品が同じページの更新は保存する（保存は Service Worker の処理の中で終える）');
  DOWN=true;await ctx.setOffline(true);const p4=await ctx.newPage();await p4.goto(BASE+'#/dex').catch(()=>{});
  ok(await p4.waitForSelector('#dl .row',{timeout:15000}).then(()=>true).catch(()=>false),'G10 HTML だけの更新のあとも、通信なしで開ける');
  await p4.close();DOWN=false;await ctx.setOffline(false);fs.writeFileSync(path.join(DIR,'index.html'),html)}
/* (5) 2つのタブ：新しい版に入れかわったあと、どちらのタブも通信なしで開き直せる */
{const tA=await ctx.newPage();await tA.goto(BASE+'#/dex');await tA.waitForSelector('#dl .row',{timeout:15000});
  const sw=fs.readFileSync(path.join(DIR,'sw.js'),'utf8'),v=sw.match(/const SW_VER='([^']+)'/)[1];
  fs.writeFileSync(path.join(DIR,'sw.js'),sw.replace(`const SW_VER='${v}'`,`const SW_VER='${v}z5'`));
  await pg.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update()});
  for(let t=0;t<40;t++){const ks=await pg.evaluate(()=>caches.keys());if(ks.includes('gk-shell-'+v+'z5')&&!ks.includes('gk-shell-'+v))break;await new Promise(r=>setTimeout(r,500))}
  DOWN=true;await ctx.setOffline(true);
  for(const [t,lab] of [[pg,'1つ目のタブ'],[tA,'2つ目のタブ']]){await t.reload().catch(()=>{});
    ok(await t.waitForFunction(()=>document.querySelector('#view')&&document.querySelector('#view').children.length>0,null,{timeout:15000}).then(()=>true).catch(()=>false),'G10 新しい版に入れかわったあと、'+lab+'も通信なしで開ける')}
  await tA.close();DOWN=false;await ctx.setOffline(false)}
ok(!errs.length,'エラーなし '+errs.join(' / '));
await b.close();srv.close();fs.rmSync(DIR,{recursive:true,force:true});
console.log(process.exitCode?'offline: NG':`offline: OK（${n}項目）`);
