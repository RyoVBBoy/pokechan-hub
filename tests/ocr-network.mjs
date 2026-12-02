// 画像から取り込む（OCR）の通信を実際に見る（2026/12/01 監査）：画像はどこにも送らず、通信は文字を読む部品（jsdelivr）を読むだけか。
// 部品をこの機械に用意したときだけ動く：OCR_DIR=<tesseract.js・tesseract.js-core・@tesseract.js-data/jpn・eng を npm で入れたフォルダ>
// （CI では部品を落とせないので、run.mjs には入れていない。手で流した結果は docs/audit/product-audit-ledger.md に書く）
import {chromium} from 'playwright';
import path from 'node:path';
import fs from 'node:fs';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const OCR=process.env.OCR_DIR;if(!OCR){console.log('ocr-network: とばした（OCR_DIR がない）');process.exit(0)}
let n=0;const ok=(c,m)=>{n++;if(!c){console.error('NG',m);process.exitCode=1}};
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
/* 取り込む画像：ゲームの画面に似せた文字（名前と数字）を描いて PNG にする */
const pp=await b.newPage({viewport:{width:1067,height:599}});
await pp.setContent(`<body style="margin:0;background:#1b2340;color:#fff;font:600 28px sans-serif"><div style="padding:40px">ガブリアス<br>183 182 115 100 105 169<br>じしん　げきりん</div></body>`);
const png=await pp.screenshot();await pp.close();const pngB64=png.toString('base64').slice(100,160);
const ctx=await b.newContext({viewport:{width:390,height:844},locale:'ja-JP'});
await ctx.addInitScript(()=>{try{localStorage.setItem('pcstart','1')}catch(e){}});
const pg=await ctx.newPage();const reqs=[];const errs=[];pg.on('pageerror',e=>errs.push(e.message));
ctx.on('request',r=>{const u=new URL(r.url());if(u.protocol!=='file:'&&u.protocol!=='blob:'&&u.protocol!=='data:')reqs.push({m:r.method(),h:u.host,p:u.pathname,body:(r.postData()||'').slice(0,4000)})});
await ctx.route('**/*',r=>{const u=new URL(r.request().url());if(u.protocol==='file:')return r.continue();
  if(u.host==='cdn.jsdelivr.net'){const m=u.pathname.match(/^\/npm\/((?:@[^/]+\/)?[^@/]+)@[^/]+\/(.*)$/);const f=m&&path.join(OCR,'node_modules',m[1],m[2]);
    if(f&&fs.existsSync(f))return r.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*','Content-Type':f.endsWith('.js')?'text/javascript':f.endsWith('.wasm')?'application/wasm':'application/octet-stream'},body:fs.readFileSync(f)})}
  return r.fulfill({status:404,body:''})});
await pg.goto('file://'+path.join(ROOT,'dist/index.html')+'#/import');
const fi=await pg.waitForSelector('input[type=file]',{state:'attached',timeout:15000});
/* 画面の種類の判定は画素で見るので、描いた画像では通らない。ここだけ「能力画面」とみなし、文字の読み取りそのもの（Tesseract）と通信を本物で動かす */
await pg.evaluate(()=>{screenKind=()=>'ability'});
await fi.setInputFiles({name:'shot.png',mimeType:'image/png',buffer:png});
await pg.waitForFunction(()=>(typeof EV_LOG!=='undefined'?EV_LOG:[]).some(e=>/import_(ok|ng)/.test(JSON.stringify(e))),null,{timeout:240000}).catch(()=>{});
const done=await pg.evaluate(()=>JSON.stringify(typeof EV_LOG!=='undefined'?EV_LOG:[]));
ok(/import_(ok|ng)/.test(done),'読み取りが終わる '+done.slice(0,200));console.log('（記録）結果：'+done+'・画面：'+(await pg.$eval('#view',e=>e.textContent.replace(/\s+/g,' ').slice(0,160))));
/* 文字の形（Google Fonts）はどの画面でも読むページの見た目の部品なので除く。画像を送らないことは下の2つで見る */
const hosts=[...new Set(reqs.map(r=>r.h))].filter(h=>!/^fonts\.(googleapis|gstatic)\.com$/.test(h));
ok(hosts.length>0&&hosts.every(h=>h==='cdn.jsdelivr.net'),'通信は文字を読む部品（jsdelivr）だけ '+JSON.stringify(hosts));
ok(reqs.every(r=>r.m==='GET'),'送る通信（POST 等）はない '+JSON.stringify(reqs.filter(r=>r.m!=='GET').map(r=>r.m+' '+r.h+r.p)));
ok(!reqs.some(r=>r.body.includes(pngB64)||r.p.includes('api')),'画像の中身を送っていない');
console.log('（記録）通信 '+reqs.length+'件：'+[...new Set(reqs.map(r=>r.p.replace(/^\/npm\//,'').split('/')[0]))].join(', '));
ok(!errs.length,'エラーなし '+errs.join(' / '));
await b.close();
console.log(process.exitCode?'ocr-network: NG':`ocr-network: OK（${n}項目）`);
