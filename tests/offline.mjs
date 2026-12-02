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
const RQ=[];const srv=http.createServer((q,r)=>{RQ.push(new URL(q.url,'http://x').pathname);let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p==='/')p='/index.html';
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
ok(!errs.length,'エラーなし '+errs.join(' / '));
await b.close();srv.close();fs.rmSync(DIR,{recursive:true,force:true});
console.log(process.exitCode?'offline: NG':`offline: OK（${n}項目）`);
