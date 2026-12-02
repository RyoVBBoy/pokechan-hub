// 実際の利用者の速さ（Core Web Vitals、2026/12/02）：3つの段階の回数だけを送る・数える。画面・人・言葉は送らない。75パーセンタイルの見方
import {chromium} from 'playwright';
import path from 'node:path';
import {makeD1} from './d1mock.mjs';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
let n=0;const ok=(c,m)=>{n++;if(!c){console.error('NG',m);process.exitCode=1}};
globalThis.caches={default:{match:async()=>null,put:async()=>{}}};
const w=(await import(path.join(ROOT,'worker/dist/worker.js'))).default;
const env={DB:makeD1(),APP_TOKEN:'t',ADMIN_TOKEN:'admin-secret-123'};
const hit=async b=>(await w.fetch(new Request('https://x.dev/api/hit',{method:'POST',headers:{'content-type':'text/plain','cf-connecting-ip':'10.9.9.9'},body:typeof b==='string'?b:JSON.stringify(b)}),env,{waitUntil(){}})).status;
/* 1. サーバー：決まった形だけ */
ok(await hit({w:{l:'g',i:'n',c:'p'}})===204,'3つの段階を受ける');
for(const [lab,b] of [['ほかの項目つき',{w:{l:'g'},k:'dex'}],['知らない値',{w:{l:'fast'}}],['知らない指標',{w:{ttfb:'g'}}],['数の値',{w:{l:2400}}],['空',{w:{}}],['配列',{w:['g']}],['利用者の番号つき',{w:{l:'g'},uid:'x'}]])
  ok(await hit(b)===400,'断る：'+lab);
for(let i=0;i<7;i++)await hit({w:{l:'g'}});await hit({w:{l:'n'}});await hit({w:{l:'p'}});
const rows=(await env.DB.prepare(`SELECT k,SUM(n) AS n FROM page_hits WHERE k LIKE 'w:%' GROUP BY k`).all()).results;const get=k=>(rows.find(r=>r.k===k)||{}).n||0;
ok(get('w:l:g')===8&&get('w:l:n')===1&&get('w:l:p')===1&&get('w:i:n')===1&&get('w:c:p')===1,'段階ごとの回数だけを残す '+JSON.stringify(rows));
ok(!(await env.DB.prepare(`SELECT COUNT(*) AS c FROM page_hits WHERE k NOT LIKE 'w:%' AND substr(k,1,1)<>'_'`).first()).c,'ほかの記録（画面・人）は作らない');
/* 2. 画面：画面が隠れたときに1回だけ、段階だけを送る */
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
const pg=await (await b.newContext({locale:'ja-JP'})).newPage();const sent=[];
await pg.exposeFunction('__cwvOut',x=>sent.push(x));
await pg.addInitScript(()=>{window.__CWV_SEND=b=>window.__cwvOut(b);try{localStorage.setItem('pcstart','1')}catch(e){}});
await pg.route('**/*',r=>new URL(r.request().url()).protocol==='file:'?r.continue():r.fulfill({status:404,body:''}));
await pg.goto('file://'+path.join(ROOT,'dist/index.html')+'#/search');await pg.waitForTimeout(1500);
await pg.fill('#view input[type=search], #view input',"ガブリアス ひみつの検索語").catch(()=>{});
const hide=()=>pg.evaluate(()=>{Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true});document.dispatchEvent(new Event('visibilitychange'))});
await hide();await hide();await pg.waitForTimeout(300);
ok(sent.length===1,'画面が隠れたときに1回だけ送る '+sent.length);
const o=JSON.parse(sent[0]||'{}');
ok(Object.keys(o).join()==='w'&&Object.keys(o.w).every(k=>['l','i','c'].includes(k))&&Object.values(o.w).every(v=>['g','n','p'].includes(v))&&o.w.l,'段階だけ（LCP あり） '+sent[0]);
ok(!/ガブリアス|ひみつ|search|dex|uid|handle/.test(sent[0]||''),'画面・検索した言葉・人は送らない');
/* 3. 管理画面の見方：75%以上が良い→良い、良い＋改善が必要が75%以上→改善が必要、ほか→悪い */
const h=await pg.evaluate(()=>{const day=new Date().toISOString().slice(0,10);const R=(k,n)=>({day,k,n});
  return cwvHTML([R('w:l:g',8),R('w:l:n',1),R('w:l:p',1),R('w:i:g',5),R('w:i:n',4),R('w:i:p',1),R('w:c:g',1),R('w:c:p',9)],new Set([day]))});
ok(/LCP[\s\S]*?良い<\/span>/.test(h)&&/INP[\s\S]*?改善が必要<\/span>/.test(h)&&/CLS[\s\S]*?悪い<\/span>/.test(h),'75パーセンタイルの段階の見方');
await b.close();
console.log(process.exitCode?'cwv: NG':`cwv: OK（${n}項目）`);
