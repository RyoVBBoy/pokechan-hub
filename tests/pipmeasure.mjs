// G09（T47〜T50）：PiP の動画を本物の部品で作り、実際の再生で1枚あたりの秒数を測る（VideoEncoder と録画の両方）／作り直しの競合／読めない動画を準備完了にしない
// mp4-muxer は公開のサイトと同じ版（5.2.1）を、手元の写し（MUX_PATH）に差しかえる。ない環境では VideoEncoder の測定を飛ばす（飛ばしたと書く）
import {chromium} from 'playwright';
import path from 'node:path';
import fs from 'node:fs';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const URL0='file://'+path.join(ROOT,'dist/index.html');
const MUX=process.env.MUX_PATH||'/tmp/mux/package/build/mp4-muxer.js';
let n=0,skip=[];const fail=m=>{console.error('NG',m);process.exitCode=1};const ok=(c,m)=>{n++;if(!c)fail(m)};
const b=await chromium.launch({...(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{}),args:['--autoplay-policy=no-user-gesture-required']});
const ctx=await b.newContext({viewport:{width:390,height:844},locale:'ja-JP'});
if(fs.existsSync(MUX))await ctx.route(/cdn\.jsdelivr\.net\/npm\/mp4-muxer/,r=>r.fulfill({body:fs.readFileSync(MUX),contentType:'application/javascript'}));
else skip.push('mp4-muxer の写しがない（'+MUX+'）');
const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.goto(URL0+'#/pip');await pg.waitForTimeout(700);
await pg.evaluate(()=>{clearTimeout(pipT);pipSchedule=()=>{};team.length=0;team.push({no:445},{no:479});PIP.mode='build';PIP.ball=true});
/* 動画を作って、実際に再生した速さから1枚あたりの秒数を測る */
const measure=(path,sec)=>pg.evaluate(async([path,sec])=>{
  PIP.cfg.sec=sec;PIP.pages=pipBuildPages();if(!PIP.cv){PIP.cv=document.createElement('canvas');PIP.cv.width=PIP_W;PIP.cv.height=PIP_H}
  let r;try{r=path==='wc'?await pipEncodeWC(PIP.gen):await pipEncodeRec(PIP.gen)}catch(e){return{err:e.message}}
  const v=document.createElement('video');v.muted=true;v.playsInline=true;document.body.appendChild(v);
  v.src=URL.createObjectURL(r.blob);
  const ld=await new Promise(res=>{v.onloadedmetadata=()=>res(true);v.onerror=()=>res(false);setTimeout(()=>res(false),8000)});if(!ld)return{err:'読めない動画'};
  /* 録画の webm は長さが書かれていないことがあるので、いちばん後ろへ動かして長さを出す */
  if(!isFinite(v.duration)){await new Promise(res=>{v.ontimeupdate=()=>{v.ontimeupdate=null;res()};v.currentTime=1e7});v.currentTime=0;await new Promise(r=>setTimeout(r,200))}
  const dur=v.duration,pages=PIP.pages.length;
  v.playbackRate=r.rate;await v.play();await new Promise(r=>setTimeout(r,300));
  const c0=v.currentTime,t0=performance.now();await new Promise(r=>setTimeout(r,2500));const c1=v.currentTime,t1=performance.now();
  v.pause();v.remove();
  const speed=(c1-c0)/((t1-t0)/1000);             /* 実際に進んだ動画の秒 ÷ 経った秒 */
  return{rate:r.rate,dur,pages,speed,perPage:(dur/pages)/speed}},[path,sec]);
for(const p of ['wc','rec'])for(const sec of [4,6,8,10]){
  const m=await measure(p,sec);
  if(m.err){skip.push(`${p==='wc'?'VideoEncoder':'録画'}・${sec}秒：${m.err}`);continue}
  ok(m.pages>=2,`${p}・${sec}秒：2枚以上のカード`);
  ok(Math.abs(m.perPage-sec)/sec<.12,`${p==='wc'?'VideoEncoder':'録画（再生速度 1/間隔）'}・${sec}秒：実際の再生で1枚あたり ${m.perPage.toFixed(2)}秒（長さ ${m.dur.toFixed(2)}秒・速さ ${m.speed.toFixed(3)}倍）`);
  console.log(`測定 ${p==='wc'?'VideoEncoder':'録画'} ${sec}秒：1枚あたり ${m.perPage.toFixed(2)}秒（動画 ${m.dur.toFixed(2)}秒・${m.pages}枚・再生速度の設定 ${m.rate.toFixed(3)}・実測の速さ ${m.speed.toFixed(3)}）`);
}
/* 作り直しの競合（T49）：設定を2回続けて変えると、最後の設定の動画だけが残る */
const race=await pg.evaluate(async()=>{
  const seen=[];const real=pipEncodeWC;
  pipEncodeWC=async g=>{seen.push(['start',g,PIP.cfg.sec]);await new Promise(r=>setTimeout(r,300));pipStaleCheck(g);const x=await real(g);seen.push(['end',g,PIP.cfg.sec]);return x};
  PIP.sig='';PIP.cfg.sec=4;const a=pipBuild();await new Promise(r=>setTimeout(r,50));PIP.cfg.sec=8;const c=pipBuild();
  await Promise.all([a,c]);pipEncodeWC=real;
  return{state:PIP.state,sig:PIP.sig,gen:PIP.gen,seen,dur:PIP.vid&&PIP.vid.duration,pages:PIP.pages.length}});
ok(race.state==='ready'&&/,8\]$/.test(race.sig),'続けて変えると、最後の設定（8秒）の動画が残る '+JSON.stringify(race).slice(0,200));
ok(!race.seen.some(x=>x[0]==='end'&&x[1]===race.gen-1),'古い作り直しは途中で止まり、最後まで作らない '+JSON.stringify(race.seen));
ok(race.seen.filter(x=>x[0]==='start').length===2&&race.seen.findIndex(x=>x[1]===race.gen&&x[0]==='start')>race.seen.findIndex(x=>x[1]===race.gen-1&&x[0]==='start'),'2つの作り直しは同時にキャンバスを使わない（前が止まってから次が始まる）');
if(!skip.some(s=>/VideoEncoder/.test(s)))ok(Math.abs(race.dur-race.pages*8)<.6,'残った動画の長さが8秒×枚数（'+race.dur+'）');
/* 読めない動画（T50）：時間切れ・エラーを「準備できました」にしない */
const bad=await pg.evaluate(async()=>{const real=pipEncodeWC;pipEncodeWC=async()=>({blob:new Blob(['not a video'],{type:'video/mp4'}),rate:1});
  PIP.sig='';PIP.cfg.sec=6;await pipBuild();pipEncodeWC=real;return{state:PIP.state,err:PIP.err}});
ok(bad.state==='fail'&&/読み込めません/.test(bad.err),'読めない動画は失敗として出す（'+JSON.stringify(bad)+'）');
/* T51：iPhone のホーム画面から開いたときだけ、PiP が開かないことがある理由と代わりの方法を出す（端末の実機ではなく、端末の名乗りと standalone をまねて確かめる） */
for(const [lab,ua,sa,want] of [['iPhone・ホーム画面','Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',true,true],
  ['iPhone・Safari のタブ','Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',false,false],['パソコン',undefined,false,false]]){
  const c2=await b.newContext({viewport:{width:390,height:844},locale:'ja-JP',...(ua?{userAgent:ua}:{})});
  await c2.addInitScript(sa=>{try{Object.defineProperty(navigator,'standalone',{get:()=>sa})}catch(e){}},sa);
  const p2=await c2.newPage();await p2.goto(URL0+'#/pip');await p2.waitForTimeout(700);
  await p2.evaluate(()=>{PIPV='battle';pipView()});await p2.waitForTimeout(200);
  const t=await p2.evaluate(()=>(document.getElementById('pip-ios')||{}).textContent||'');
  ok(want?/iOS の不具合/.test(t)&&/Safari のタブ/.test(t):!t,lab+'：PiP の制限の説明は'+(want?'出す':'出さない')+'（'+t.slice(0,30)+'）');
  await c2.close();
}
ok(errs.length===0,'画面のエラー '+errs.join('|'));
await b.close();
if(skip.length)console.log('飛ばした測定：'+skip.join('／'));
console.log(process.exitCode?'pipmeasure: NG':'pipmeasure: OK（'+n+'項目）');
