/* 図鑑の見本3匹の3つのデザインの方向（92-dexdir.js、?dxdir=a|b|c。承認前の試作）
   4幅×明暗×文字1/2倍×3匹：見本の部分がはみ出さない・文字の明るさの比4.5以上（タイプの札は全画面共通の部品なので別）・押す所・主な役割は1〜3個・エラーなし。
   390px：形式の切りかえ・型のタブへ・計算へ。何も選んでいないときは前の見本のまま。
   ページ全体のはみ出し（要素ごと）・明るさの比・押す所44px・形式の切りかえ・計算・型のタブへ・ほかの役割 */
import {chromium} from 'playwright';
import {fileURLToPath} from 'url';import path from 'path';
const dist=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','dist');
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('NG',m)}};
for(const d of ['a','b','c'])for(const W of [320,390,430,1280])for(const th of ['dark','light'])for(const fs of [1,2])for(const no of ['445','184','279']){
 const pg=await b.newPage({viewport:{width:W,height:W<700?844:900},locale:'ja-JP',colorScheme:th,isMobile:W<700,hasTouch:W<700});
 const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
 await pg.addInitScript(d=>{localStorage.setItem('pctoolsguide','1');localStorage.setItem('pchowto','{"all":1}');localStorage.setItem('pcdxdir',d)},d);
 await pg.route(/^https?:/,r=>r.abort());await pg.goto('file://'+dist+'/index.html#/p/'+no);await pg.waitForTimeout(1300);
 if(fs!==1){await pg.evaluate(f=>document.documentElement.style.setProperty('--fsk',f),fs);await pg.waitForTimeout(200)}
 const tag=`${d} ${no} ${W} ${th} fs${fs}`;
 const r=await pg.evaluate(()=>{const V=document.getElementById('view'),vr=V.getBoundingClientRect(),out=[],lo=[],sm=[];
  const lum=c=>{const m=c.match(/[\d.]+/g);if(!m)return null;const k=/^color\(/.test(c)?1:255;const [r,g,b]=m.slice(0,3).map(v=>{v/=k;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return {L:.2126*r+.7152*g+.0722*b,a:m[3]===undefined?1:+m[3]}};
  const bgOf=el=>{for(let e=el;e;e=e.parentElement){const c=getComputedStyle(e).backgroundColor;const l=lum(c);if(l&&l.a>.9)return l.L}return lum(getComputedStyle(document.body).backgroundColor).L};
  for(const el of V.querySelectorAll('.dxd-h *,.dxd-o *')){if(el.closest('details:not([open])')&&!el.matches('summary')&&!el.closest('summary'))continue;const R=el.getBoundingClientRect();if(!R.width)continue;
   if(R.right>vr.right+1||R.left<vr.left-1)out.push(el.className||el.tagName);
   if(el.childNodes.length&&[...el.childNodes].some(t=>t.nodeType===3&&t.textContent.trim())){if(el.closest('.chip'))continue;const cs=getComputedStyle(el);if(cs.visibility==='hidden'||+cs.opacity<.5||el.closest('.dxo-sr'))continue;const f=lum(cs.color);if(!f)continue;const bg=bgOf(el);const cr=(Math.max(f.L,bg)+.05)/(Math.min(f.L,bg)+.05);if(cr<4.5)lo.push((el.className||el.tagName)+':'+cr.toFixed(2)+':'+el.textContent.trim().slice(0,8))}}
  for(const el of V.querySelectorAll('.dxd-h a,.dxd-h button,.dxd-o button,.dxd-o summary,.dxd-o .dxl-m')){if(el.closest('details:not([open])')&&!el.matches('summary'))continue;if(el.closest('.dxo-rest'))continue;const R=el.getBoundingClientRect();if(!R.width)continue;if(R.height<38||R.width<44)sm.push((el.className||el.tagName)+':'+Math.round(R.width)+'x'+Math.round(R.height)+':'+el.textContent.trim().slice(0,6))}
  return {out:[...new Set(out)].slice(0,5),lo:[...new Set(lo)].slice(0,5),sm:[...new Set(sm)].slice(0,5),roles:document.querySelectorAll('.dxd-roles>ul>li,.dxd-roles-t>span').length}});
 ok(!errs.length,tag+' error '+errs[0]);ok(!r.out.length,tag+' はみ出し '+r.out);ok(!r.lo.length,tag+' 明るさ '+r.lo);ok(!r.sm.length,tag+' 小さい '+r.sm);ok(r.roles>=1&&r.roles<=3,tag+' 役割の数 '+r.roles);
 if(W===390&&th==='dark'&&fs===1){
  const before=await pg.evaluate(()=>document.querySelector('.dxl-t,.dxb-t').textContent);
  await pg.click('.dxd-h [data-dxf="double"]');await pg.waitForTimeout(400);
  const a=await pg.evaluate(()=>({p:document.querySelector('.dxd-h [data-dxf="double"]').getAttribute('aria-pressed'),k:(document.querySelector('.dxl,.dxb')||{}).textContent||''}));
  ok(a.p==='true'&&/ダブル|あなた/.test(a.k)||a.p==='true'&&d!=='c'&&a.k.length>0,tag+' 形式 '+JSON.stringify(a));
  await pg.click('.dxd-h [data-dxf="single"]');await pg.waitForTimeout(300);
  await pg.click('.dxd-o [data-dpgo="4"]');await pg.waitForTimeout(400);
  ok(await pg.evaluate(()=>document.querySelector('#seg [data-i="4"]').getAttribute('aria-selected')==='true'),tag+' 型のタブへ');
  await pg.click('#seg [data-i="0"]');await pg.waitForTimeout(400);
  await pg.click('.dxd-o [data-dxcalc]');await pg.waitForTimeout(800);
  ok(/#\/calc/.test(await pg.evaluate(()=>location.hash)),tag+' 計算へ '+await pg.evaluate(()=>location.hash));
 }
 await pg.close()}
{const pg=await b.newPage({viewport:{width:390,height:844},locale:'ja-JP'});await pg.route(/^https?:/,r=>r.abort());
 await pg.goto('file://'+dist+'/index.html#/p/445');await pg.waitForTimeout(1200);
 ok(await pg.evaluate(()=>!document.querySelector('.dxd-h')&&!!document.querySelector('.dxo-h')),'何も選んでいないときは前の見本のまま');
 await pg.goto('file://'+dist+'/index.html?dxdir=b#/p/9');await pg.waitForTimeout(1200);
 ok(await pg.evaluate(()=>!document.querySelector('.dxd-h')&&localStorage.getItem('pcdxdir')==='b'),'見本以外のポケモンは変わらない');
 await pg.goto('file://'+dist+'/index.html?dxdir=off#/p/445');await pg.waitForTimeout(1200);
 ok(await pg.evaluate(()=>!document.querySelector('.dxd-h')&&localStorage.getItem('pcdxdir')===null),'?dxdir=off で元に戻る');await pg.close()}
await b.close();console.log(`checks ${n} fail ${fail}`);process.exit(fail?1:0);
