// ポケモン比較のレーダーと棒（2026/12/01 監査）：150より大きい値を切らない・小さい値を持ち上げない・2匹で同じ目盛り・明るい表示でも見える色
import {chromium} from 'playwright';
import path from 'node:path';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const URL0='file://'+path.join(ROOT,'dist/index.html');
let n=0;const fail=m=>{console.error('NG',m);process.exitCode=1};const ok=(c,m)=>{n++;if(!c)fail(m)};
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
for(const theme of ['dark','light']){
  const ctx=await b.newContext({viewport:{width:390,height:844},locale:'ja-JP'});
  await ctx.addInitScript(t=>{try{localStorage.setItem('pcstart','1');localStorage.setItem('pctheme',t)}catch(e){}},theme);
  const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));
  await pg.route('**/*',r=>new URL(r.request().url()).protocol==='file:'?r.continue():r.fulfill({status:404,body:''}));
  await pg.goto(URL0+'#/');await pg.waitForFunction(()=>typeof P!=='undefined'&&P.length>100);
  /* HPがいちばん高いポケモンと、どれかの能力がいちばん低いポケモン */
  const [hi,lo]=await pg.evaluate(()=>{const h=[...P].sort((a,b)=>b.s[0]-a.s[0])[0],l=[...P].sort((a,b)=>Math.min(...a.s)-Math.min(...b.s))[0];return [h.no,l.no]});
  await pg.evaluate(([a,c])=>{location.hash='#/cmp/'+a+'-'+c},[hi,lo]);
  await pg.waitForSelector('.cmp-pa');
  const r=await pg.evaluate(([a,c])=>{
    const A=byNo[a],B=byNo[c],ref=cmpScale(A,B);
    const pts=s=>document.querySelector(s).getAttribute('points').split(' ').map(p=>p.split(',').map(Number)).map(([x,y])=>Math.hypot(x,y));
    const pa=pts('.cmp-pa'),pb=pts('.cmp-pb');
    const exp=p=>AXO.map(si=>80*p.s[si]/ref);
    const cs=getComputedStyle(document.querySelector('.cmp-pa')),cb=getComputedStyle(document.querySelector('.cmp-pb'));
    const bars=[...document.querySelectorAll('.cr .bar i')].map(i=>parseFloat(i.style.width));
    return {ref,maxA:Math.max(...A.s),pa,pb,ea:exp(A),eb:exp(B),sa:cs.stroke,sb:cb.stroke,dash:cb.strokeDasharray,bg:getComputedStyle(document.body).backgroundColor,bars,
      hpA:A.s[0],hpB:B.s[0],sc:document.querySelector('.cmp-sc').textContent};
  },[hi,lo]);
  ok(r.ref>=r.maxA&&r.ref%50===0,`目盛りは最大値以上（${r.ref}・${r.maxA}）`);
  ok(r.pa.every((v,i)=>Math.abs(v-r.ea[i])<0.2)&&r.pb.every((v,i)=>Math.abs(v-r.eb[i])<0.2),'レーダーは値どおりの長さ（切らない・持ち上げない）');
  ok(r.maxA>150?Math.max(...r.pa)>80*150/r.ref+1:true,'150より大きい値は150より外に出る');
  ok(r.sc.includes(String(r.ref)),'目盛りの数を書く '+r.sc);
  ok(r.sa!==r.bg&&r.sa!=='rgb(255, 255, 255)'||theme==='dark','明るい表示で A の線が白くない '+r.sa);
  ok(r.dash&&r.dash!=='none','B は破線 '+r.dash);
  ok(r.bars.every(w=>w<=100)&&Math.abs(r.bars[0]-Math.round(r.hpA/Math.max(255,r.maxA)*100))<=1,'HPの棒は目盛り（255か最大値）に対する割合 '+r.bars[0]);
  ok(!errs.length,'エラーなし '+errs.join(' / '));
  await ctx.close();
}
/* 手で書いた匹数（ページの説明・データの出典）が、図鑑のデータの匹数とずれていないか */
{const ctx=await b.newContext({locale:'ja-JP'});const pg=await ctx.newPage();
  await pg.route('**/*',r=>new URL(r.request().url()).protocol==='file:'?r.continue():r.fulfill({status:404,body:''}));
  await pg.goto(URL0+'#/');await pg.waitForFunction(()=>typeof P!=='undefined'&&P.length>100);
  const r=await pg.evaluate(()=>({n:P.length,desc:document.querySelector('meta[name=description]').content,src:Object.values(SRC).map(x=>x.note||'').join(' ')}));
  const nums=t=>[...t.matchAll(/収録ポケモン(\d+)匹/g)].map(m=>+m[1]);
  ok(nums(r.desc).length&&nums(r.desc).every(x=>x===r.n),`ページの説明の匹数が図鑑と同じ（${nums(r.desc)}・${r.n}）`);
  ok(nums(r.src).every(x=>x===r.n),`データの出典の匹数が図鑑と同じ（${nums(r.src)}・${r.n}）`);
  await ctx.close()}
await b.close();
console.log(process.exitCode?'compare: NG':`compare: OK（${n}項目）`);
