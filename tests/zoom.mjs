// ページの拡大（2026/12/01）：切りかえで元に戻せる・はじめはオフ（いままでどおり）・320px の幅で横にはみ出さない
// 200% の文字（--fsk:2）・幅320px で、横にはみ出さず「…」で切れないか（2026/12/01 から合否に使う）
import {chromium} from 'playwright';
import path from 'node:path';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const URL0='file://'+path.join(ROOT,'dist/index.html');
let n=0;const ok=(c,m)=>{n++;if(!c){console.error('NG',m);process.exitCode=1}};
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
const ctx=await b.newContext({viewport:{width:390,height:844},locale:'ja-JP',hasTouch:true,isMobile:true});
await ctx.addInitScript(()=>{try{localStorage.setItem('pcstart','1')}catch(e){}});
const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.route('**/*',r=>new URL(r.request().url()).protocol==='file:'?r.continue():r.fulfill({status:404,body:''}));
const st=()=>pg.evaluate(()=>({meta:document.querySelector('meta[name=viewport]').content,cls:document.documentElement.classList.contains('zoom-ok'),ta:getComputedStyle(document.documentElement).touchAction,bta:getComputedStyle(document.body).touchAction,ls:localStorage.getItem('pczoom')}));
await pg.goto(URL0+'#/tools');await pg.waitForFunction(()=>typeof zoomApply==='function');
let s=await st();ok(s.meta.includes('user-scalable=no')&&!s.cls&&s.ta!=='auto','はじめはいままでどおり（拡大しない） '+JSON.stringify(s));
await pg.goto(URL0+'?zoom=1#/tools');await pg.waitForFunction(()=>typeof zoomApply==='function');
s=await st();ok(!s.meta.includes('user-scalable')&&!s.meta.includes('maximum-scale')&&s.cls&&s.ta==='auto'&&s.bta==='auto'&&s.ls==='on','?zoom=1 で拡大できる '+JSON.stringify(s));
ok(!(await pg.evaluate(()=>location.search)).includes('zoom'),'アドレスから zoom を消す');
await pg.reload();await pg.waitForFunction(()=>typeof zoomApply==='function');
ok((await st()).cls,'読み直しても覚えている');
/* 設定の文字サイズのページから切りかえ */
await pg.evaluate(()=>settingsOpen('fs'));await pg.waitForSelector('#fs-zoom');
ok(await pg.$eval('#fs-zoom',e=>e.checked),'設定の切りかえがオンになっている');
await pg.click('.fs-zoom');s=await st();ok(!s.cls&&s.meta.includes('user-scalable=no')&&s.ls==='off','設定でオフにすると元に戻る '+JSON.stringify(s));
await pg.click('.fs-zoom');ok((await st()).cls,'もう一度オンにできる');
await pg.evaluate(()=>settingsClose());
/* 画像を大きく見る画面は自分の拡大のまま（画像は touch-action:none） */
ok(await pg.evaluate(()=>{const d=document.createElement('div');d.className='tw-vs';const i=document.createElement('img');d.append(i);document.body.append(d);const v=getComputedStyle(i).touchAction;d.remove();return v==='none'}),'画像の拡大の部品は今までどおり');
/* 320px の幅（拡大400%相当）で横にはみ出さない */
const routes=['#/','#/tools','#/dex','#/calc','#/team','#/messages','#/search','#/account','#/learn','#/help'];
await pg.setViewportSize({width:320,height:640});
const over=[];
for(const r of routes){await pg.evaluate(x=>{location.hash=x},r);await pg.waitForTimeout(500);
  const w=await pg.evaluate(()=>({sw:document.scrollingElement.scrollWidth,bw:document.body.scrollWidth,cw:document.documentElement.clientWidth}));
  if(Math.max(w.sw,w.bw)>w.cw+1)over.push(r+' '+JSON.stringify(w))}
ok(!over.length,'320px で横にはみ出さない '+over.join(' / '));
/* 200% の文字（記録だけ） */
const big=[];
for(const r of routes){await pg.evaluate(x=>{document.documentElement.style.setProperty('--fsk','2');location.hash=x},r);await pg.waitForTimeout(500);
  const w=await pg.evaluate(()=>({bw:document.body.scrollWidth,cw:document.documentElement.clientWidth,clip:[...document.querySelectorAll('#view *')].filter(e=>e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).overflowX==='hidden'&&e.children.length===0).length}));
  big.push(`${r}:${w.bw>w.cw+1?'横にはみ出す':'ok'}・切れる文字${w.clip}`)}
console.log('（記録）文字200%・幅320px：'+big.join(' / '));
/* 2026/12/01：10画面とも崩れなくなったので、合否にも使う（崩れたら落ちる） */
ok(big.every(x=>/:ok・切れる文字0$/.test(x)),'文字200%・幅320pxで横にはみ出さず、文字が切れない '+big.filter(x=>!/:ok・切れる文字0$/.test(x)).join(' / '));
ok(!errs.length,'エラーなし '+errs.join(' / '));
await b.close();
console.log(process.exitCode?'zoom: NG':`zoom: OK（${n}項目）`);
