// 速さの比べ方（2026/12/01 監査、前後を同じ条件で比べる）。合否には使わない。
// ・操作の時間＝Event Timing API の 'event'（押してから次の描画まで。INP と同じ測り方の実験室の値）。下のメニューのタブを押す
// ・起動＝読み込み開始から最初の画面ができるまで（route の終わり）と、JS の読み込み・実行の時間
// 条件：幅390・スマホ・CPU 4倍遅く・file://（通信なし）。同じ操作を N 回して中央値
import {chromium} from 'playwright';
import path from 'node:path';
const ROOT=process.env.PERF_ROOT||path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const N=+process.env.PERF_N||5,RATE=+process.env.PERF_CPU||4;
const med=a=>{const s=[...a].sort((x,y)=>x-y);return s[Math.floor(s.length/2)]};
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
const res={start:[],heap:[],taps:{},sw:{}};
for(let run=0;run<N;run++){
  const ctx=await b.newContext({viewport:{width:390,height:844},locale:'ja-JP',isMobile:true,hasTouch:true});
  await ctx.addInitScript(()=>{try{localStorage.setItem('pcstart','1');localStorage.setItem('pchowto','{"all":1}')}catch(e){}
    window.__ev=[];window.__rt=[];
    /* 画面の切りかえの時間：押した時刻（event.timeStamp）から、route() が描き終わったあとの最初のフレームまで */
    addEventListener('click',e=>{window.__tc=e.timeStamp},true);
    addEventListener('DOMContentLoaded',()=>{const r0=window.route;if(typeof r0!=='function')return;
      window.route=function(...a){const out=r0.apply(this,a);const tc=window.__tc;if(tc!=null){window.__tc=null;requestAnimationFrame(()=>requestAnimationFrame(t=>window.__rt.push(Math.round(performance.now()-tc))))}return out}});new PerformanceObserver(l=>{for(const e of l.getEntries())if(e.name==='click'||e.name==='pointerup'||e.name==='pointerdown')window.__ev.push({n:e.name,d:e.duration,t:e.startTime,p:e.processingEnd-e.processingStart})}).observe({type:'event',durationThreshold:16,buffered:true})});
  const pg=await ctx.newPage();await pg.route('**/*',r=>new URL(r.request().url()).protocol==='file:'?r.continue():r.fulfill({status:404,body:''}));
  const cdp=await ctx.newCDPSession(pg);await cdp.send('Emulation.setCPUThrottlingRate',{rate:RATE});
  const t0=Date.now();await pg.goto('file://'+path.join(ROOT,'dist/index.html')+'#/tools');
  await pg.waitForFunction(()=>document.querySelector('#view')&&document.querySelector('#view').children.length>0);
  res.start.push(await pg.evaluate(()=>Math.round(performance.now())));
  await pg.waitForTimeout(2500);
  for(const k of ['dex','team','tools','','search']){
    const sel=`.tabbar .tb[data-k="${k}"]`;if(!await pg.$(sel))continue;
    const n0=await pg.evaluate(()=>[window.__ev.length,window.__rt.length]);
    await pg.click(sel);await pg.waitForTimeout(1500);
    const d=await pg.evaluate(([n,m])=>{const e=window.__ev.slice(n).filter(x=>x.n==='click'||x.n==='pointerup');return [e.length?Math.max(...e.map(x=>x.d)):0,window.__rt[m]||0]},n0);
    (res.taps[k||'home']=res.taps[k||'home']||[]).push(d[0]);(res.sw[k||'home']=res.sw[k||'home']||[]).push(d[1]);
  }
  /* 画面の中のリンクを押す（重い画面：図鑑の一覧・ダメージ計算・ポケモンのページ・パーティ・タイムライン） */
  for(const h of ['#/dex','#/calc','#/p/445','#/team','#/tl','#/tools']){
    const n0=await pg.evaluate(()=>[window.__ev.length,window.__rt.length]);
    await pg.evaluate(h=>{const a=document.createElement('a');a.href=h;a.id='perf-a';a.textContent='x';a.style.cssText='position:fixed;left:150px;top:300px;z-index:99999;padding:10px;background:#888';document.body.append(a)},h);
    await pg.click('#perf-a');await pg.evaluate(()=>document.getElementById('perf-a')?.remove());await pg.waitForTimeout(1800);
    const d=await pg.evaluate(([n,m])=>{const e=window.__ev.slice(n).filter(x=>x.n==='click'||x.n==='pointerup');return [e.length?Math.max(...e.map(x=>x.d)):0,window.__rt[m]||0]},n0);
    (res.taps['link '+h]=res.taps['link '+h]||[]).push(d[0]);(res.sw['link '+h]=res.sw['link '+h]||[]).push(d[1]);
  }
  const m=await cdp.send('Runtime.getHeapUsage').catch(()=>null);if(m)res.heap.push(Math.round(m.usedSize/1048576));
  await ctx.close();
}
await b.close();
const out={cpu:RATE+'x',runs:N,start_ms:med(res.start),heap_mb:med(res.heap),inp_like_ms:Object.fromEntries(Object.entries(res.taps).map(([k,v])=>[k,med(v)])),switch_ms:Object.fromEntries(Object.entries(res.sw).map(([k,v])=>[k,med(v)]))};
console.log('perf-bench '+JSON.stringify(out));
