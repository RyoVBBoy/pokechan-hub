// 流行の集計の新しさ（2026/12/01 監査）：読めたときは「いつ・どこから」、前の集計は「何日前」と古さの注意、もう一度読む、使用率でない代わりの一覧はそう書く
import {chromium} from 'playwright';
import path from 'node:path';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const URL0='file://'+path.join(ROOT,'dist/index.html');
let n=0;const ok=(c,m)=>{n++;if(!c){console.error('NG',m);process.exitCode=1}};
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
async function open(init,online){
  const ctx=await b.newContext({viewport:{width:390,height:844},locale:'ja-JP'});
  await ctx.addInitScript(init||(()=>{}));await ctx.addInitScript(()=>{try{localStorage.setItem('pcstart','1')}catch(e){}});
  const pg=await ctx.newPage();pg.errs=[];pg.on('pageerror',e=>pg.errs.push(e.message));pg.hits=0;
  await pg.route('**/*',r=>{const u=new URL(r.request().url());if(u.protocol==='file:')return r.continue();pg.hits++;
    if(online&&online(u))return r.fulfill(online(u));return r.fulfill({status:503,body:''})});
  return pg;
}
/* 1. 読めない・前の集計もない：合計種族値の一覧で、使用率ではないと書く・もう一度読む */
{const pg=await open();await pg.goto(URL0+'#/meta');await pg.waitForSelector('.fbk,[data-meta-retry]',{timeout:30000});
  const t=await pg.$eval('#view',e=>e.textContent);
  ok(t.includes('使用率の順位ではありません')&&!!await pg.$('[data-meta-retry]'),'代わりの一覧は使用率でないと書き、もう一度読むボタン');
  const h0=pg.hits;await pg.click('[data-meta-retry]');await pg.waitForTimeout(800);
  ok(pg.hits>h0,'もう一度読むで、本当に読み直す '+h0+'→'+pg.hits);
  ok(!pg.errs.length,'エラーなし '+pg.errs.join('/'))}
/* 2. 前の集計（20日前）：日付・何日前・古いと書く */
{const pg=await open(()=>{try{localStorage.setItem('pcmetalastsingle',JSON.stringify({at:Date.now()-20*864e5,r:[[445,1],[727,2]],t:[]}))}catch(e){}});
  await pg.goto(URL0+'#/meta');await pg.waitForSelector('.fbk',{timeout:30000});
  const t=await pg.$eval('.fbk',e=>e.textContent);
  ok(/20日前/.test(t)&&t.includes('古い集計'),'前の集計は何日前と古さを書く '+t)}
/* 3. 端末に覚えた一覧を使ったときの取得日は、そのとき読んだ時刻（いまではない） */
{const pg=await open(()=>{try{localStorage.setItem('pcidx',JSON.stringify({t:Date.now()-5*36e5,v:{garchomp:'Garchomp'}}))}catch(e){}});
  await pg.goto(URL0+'#/');await pg.waitForFunction(()=>typeof liveInit==='function');
  const d=await pg.evaluate(async()=>{await liveInit();return Date.now()-LIVE.at.getTime()});
  ok(d>4.9*36e5&&d<5.1*36e5,'取得日は覚えたときの時刻 '+Math.round(d/36e5)+'時間前')}
await b.close();
console.log(process.exitCode?'freshness: NG':`freshness: OK（${n}項目）`);
