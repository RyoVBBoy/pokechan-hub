// データの総点検（2026/12/02）：図鑑・覚える技・特性・持ち物・メガシンカ・出典の日付・英語の名前が、互いに食い違っていないか
import {chromium} from 'playwright';
import path from 'node:path';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
let n=0;const ok=(c,m)=>{n++;if(!c){console.error('NG',m);process.exitCode=1}};
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
const pg=await (await b.newContext({locale:'ja-JP'})).newPage();
await pg.route('**/*',r=>new URL(r.request().url()).protocol==='file:'?r.continue():r.fulfill({status:404,body:''}));
/* 英語の名前は、英語の画面のときに 98-i18n.js が足すものも含めて見る */
await pg.addInitScript(()=>{try{localStorage.setItem('pclang','en')}catch(e){}});
await pg.goto('file://'+path.join(ROOT,'dist/index.html')+'#/');await pg.waitForFunction(()=>typeof P!=='undefined'&&typeof LSD!=='undefined');
const R=await pg.evaluate(()=>{const bad={};const add=(k,v)=>{(bad[k]=bad[k]||[]).push(v)};
  const TS=new Set(T);
  for(const p of P){
    if(!p.n||!Number.isInteger(p.no))add('名前・番号',p.no);
    if(!p.t.length||p.t.length>2||p.t.some(t=>!TS.has(t))||new Set(p.t).size!==p.t.length)add('タイプ',p.n);
    if(p.s.length!==6||p.s.some(v=>!Number.isInteger(v)||v<1||v>255))add('種族値',p.n);
    if(p.bst!==p.s.reduce((a,b)=>a+b,0))add('合計種族値',p.n);
    const ab=ABD[p.no];if(!ab||!ab.length)add('特性なし',p.n);else ab.forEach(([k])=>{if(!ABN[k])add('特性の名前がない',p.n+':'+k)});
    const ls=lsOf(p);if(!ls.length)add('覚える技なし',p.n);ls.forEach(id=>{if(!MD[id]&&!MV[id]&&id!==182)add('覚える技が技の表にない',p.n+':'+id)})}
  const nos=new Set(P.map(p=>p.no));
  for(const m of MEGAP){
    if(!nos.has(m.base))add('メガの元の姿がない',m.n);
    if(!m.stone||!ITEMN[m.stone])add('メガストーンの名前がない',m.n+':'+m.stone);
    if(!ABN[m.ab])add('メガの特性の名前がない',m.n+':'+m.ab);
    if(m.s.length!==6||m.bst!==m.s.reduce((a,b)=>a+b,0))add('メガの種族値',m.n);
    if(m.t.some(t=>!TS.has(t)))add('メガのタイプ',m.n)}
  const stones=new Set(MEGAP.map(m=>m.stone));
  if(typeof CH_ITEMS!=='undefined')for(const k of [...CH_ITEMS]){if(!ITEMN[k])add('持ち物の名前がない',k);if(typeof ITEM_GUIDE!=='undefined'&&!ITEM_GUIDE[k])add('持ち物の説明がない',k)}
  /* 出典の日付・確認の段階 */
  for(const [k,v] of Object.entries(SRC)){if(v.date&&!/^\d{4}\/\d{2}\/\d{2}$/.test(v.date))add('出典の日付の形',k);if(v.lv&&!LV[v.lv])add('出典の確認の段階',k)}
  /* 英語の名前（02-names.js、PokeAPI から作った表） */
  const en=typeof NAMES!=='undefined'&&NAMES.en||{};
  const enP=en.p||{},enA=en.a||{},enI=en.i||{},enM=en.m||{};
  const missP=P.filter(p=>!enP[p.no]&&!enP[p.dno]&&!enP[String(p.no)]).map(p=>p.n);
  const missA=[...new Set(P.flatMap(p=>(ABD[p.no]||[]).map(([k])=>k)))].filter(k=>!enA[k]);
  const missI=(typeof CH_ITEMS!=='undefined'?[...CH_ITEMS]:[]).filter(k=>!enI[k]);
  const missM=[...new Set(P.flatMap(p=>lsOf(p)))].filter(id=>!enM[id]&&!enM[String(id)]);
  return {bad,counts:{p:P.length,mega:MEGAP.length,stones:stones.size,items:typeof CH_ITEMS!=='undefined'?CH_ITEMS.size:0},en:{keys:Object.keys(en),missP,missA,missI,missM}}});
for(const [k,v] of Object.entries(R.bad))ok(false,k+'：'+v.slice(0,12).join('、')+(v.length>12?` ほか${v.length-12}`:''));
ok(R.counts.p===264&&R.counts.mega===82&&R.counts.stones===81&&R.counts.items===85,'数（ポケモン264・メガ82・メガストーン81・持ち物85） '+JSON.stringify(R.counts));
console.log('（記録）英語の名前の表：'+R.en.keys.join(',')+' ／ ない：ポケモン'+R.en.missP.length+'・特性'+R.en.missA.length+'・持ち物'+R.en.missI.length+'・技'+R.en.missM.length);
ok(!R.en.missP.length&&!R.en.missA.length&&!R.en.missI.length&&!R.en.missM.length,'英語の名前がそろっている（ポケモン・特性・持ち物・技） '+JSON.stringify({p:R.en.missP.slice(0,10),a:R.en.missA.slice(0,10),i:R.en.missI.slice(0,10),m:R.en.missM.slice(0,10)}));
if(false)console.log('（記録）英語の名前がないもの：'+JSON.stringify({p:R.en.missP.slice(0,10),a:R.en.missA.slice(0,10),i:R.en.missI.slice(0,10),m:R.en.missM.slice(0,10)}));
await b.close();
console.log(process.exitCode?'data-audit: NG':`data-audit: OK（${n}項目）`);
