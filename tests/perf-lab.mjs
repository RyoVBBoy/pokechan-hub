// 実験室での速さの記録（2026/12/01 監査）。合否には使わない（機械によって変わる）。スマホ幅・CPU 4倍遅く・通信なし（file://）
// LCP・CLS・長いタスクの合計（TBT の近い値）・画面の切りかえの時間・JS の大きさ
import {chromium} from 'playwright';
import path from 'node:path';
import fs from 'node:fs';
import zlib from 'node:zlib';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
const out=[];
for(const route of ['#/','#/dex','#/calc','#/team']){
  const ctx=await b.newContext({viewport:{width:390,height:844},locale:'ja-JP',isMobile:true,hasTouch:true});
  await ctx.addInitScript(()=>{try{localStorage.setItem('pcstart','1')}catch(e){}
    window.__lcp=0;window.__cls=0;window.__lt=0;
    new PerformanceObserver(l=>{for(const e of l.getEntries())window.__lcp=e.startTime}).observe({type:'largest-contentful-paint',buffered:true});
    new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__cls+=e.value}).observe({type:'layout-shift',buffered:true});
    new PerformanceObserver(l=>{for(const e of l.getEntries())window.__lt+=Math.max(0,e.duration-50)}).observe({type:'longtask',buffered:true})});
  const pg=await ctx.newPage();await pg.route('**/*',r=>new URL(r.request().url()).protocol==='file:'?r.continue():r.fulfill({status:404,body:''}));
  const cdp=await ctx.newCDPSession(pg);await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
  await pg.goto('file://'+path.join(ROOT,'dist/index.html')+route);await pg.waitForTimeout(4000);
  const m=await pg.evaluate(()=>({lcp:Math.round(window.__lcp),cls:+window.__cls.toFixed(3),tbt:Math.round(window.__lt)}));
  /* 画面の切りかえ（ツール → 図鑑）：押してから #view が描き終わるまで */
  const t=await pg.evaluate(async()=>{const t0=performance.now();location.hash='#/tools';await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return Math.round(performance.now()-t0)});
  out.push(`${route} LCP ${m.lcp}ms・CLS ${m.cls}・長いタスク ${m.tbt}ms・ツールへの切りかえ ${t}ms`);
  await ctx.close();
}
const js=fs.readdirSync(path.join(ROOT,'dist/assets')).filter(f=>/^app\..*\.js$/.test(f))[0];const buf=fs.readFileSync(path.join(ROOT,'dist/assets',js));
out.push(`JS ${Math.round(buf.length/1024)}KB（gzip ${Math.round(zlib.gzipSync(buf).length/1024)}KB・brotli ${Math.round(zlib.brotliCompressSync(buf).length/1024)}KB）`);
console.log('perf-lab（記録・CPU 4倍遅く）：\n  '+out.join('\n  '));
await b.close();
