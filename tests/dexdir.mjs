/* 図鑑の見本3匹の3つのデザインの方向（92-dexdir.js、?dxdir=a|b|c。承認前の試作）
   4幅×明暗×文字1/2倍×3匹：見本の部分がはみ出さない・文字の明るさの比4.5以上（タイプの札は全画面共通の部品なので別）・押す所・主な役割は1〜3個・エラーなし。
   390px：形式の切りかえ・型のタブへ・計算へ。何も選んでいないときは前の見本のまま。
   ページ全体のはみ出し（要素ごと）・明るさの比・押す所44px・形式の切りかえ・計算・型のタブへ・ほかの役割 */
import {chromium} from 'playwright';
import {fileURLToPath} from 'url';import path from 'path';
const dist=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','dist');
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('NG',m)}};
/* A+（?dxdir=a）だけの確認 */
async function apChecks(pg,tag,W,th,fs,no){
 const r=await pg.evaluate(no=>{const roles=[...document.querySelectorAll('.dxa-roles>ul>li b')].map(x=>x.textContent);
  const kpi=[...document.querySelectorAll('.dxa-kpi dt')].map(x=>x.textContent);
  /* 見出しは | の区切りのところだけで折り返す（言葉の途中で改行しない） */
  const h=document.querySelector('.dxd-hl .jwrap'),ys=[];const tw=document.createTreeWalker(h,NodeFilter.SHOW_TEXT);let n,pos=0;const cuts=new Set();
  while(n=tw.nextNode()){for(let i=0;i<n.length;i++){const rg=document.createRange();rg.setStart(n,i);rg.setEnd(n,i+1);const R=rg.getBoundingClientRect();ys.push([pos,Math.round(R.top)]);pos++}cuts.add(pos)}
  const bad=ys.filter((x,i)=>i&&x[1]>ys[i-1][1]+4&&!cuts.has(x[0])).map(x=>x[0]);
  /* ⚡のつまみと重ならない */
  const dk=document.querySelector('.fabwrap.dock .fab');let ov=[];
  if(dk&&getComputedStyle(dk).display!=='none'){const D=dk.getBoundingClientRect();if(D.width)ov=[...document.querySelectorAll('.dxd-h *,.dxd-o *')].filter(e=>{const R=e.getBoundingClientRect();return R.width&&R.right>D.left&&R.left<D.right&&R.bottom>D.top&&R.top<D.bottom}).map(e=>String(e.className&&e.className.baseVal!==undefined?e.className.baseVal:e.className)||e.tagName).slice(0,4)}
  const hd=document.querySelector('#hdr h1');
  /* A++：空の上の帯がない（名前が見えている間は帯が隠れて場所をとらない）・戻るは名前の行に */
  const H=document.getElementById('hdr'),bk=document.querySelector('#view .dxa-back'),hb=document.querySelector('#hdr [data-back]');
  const top=Math.round(document.querySelector('.dxd-h').getBoundingClientRect().top);
  const kOrder=(()=>{const k=document.querySelector('.dxa-hero .dxa-kpi'),f=document.querySelector('.dxa-hero .dxc-fig');return !!(k&&f&&(k.compareDocumentPosition(f)&Node.DOCUMENT_POSITION_FOLLOWING))})();
  const kpiY=Math.round((document.querySelector('.dxa-kpi dd')||{getBoundingClientRect:()=>({bottom:9999})}).getBoundingClientRect().bottom);
  const tb=document.querySelector('.tabbar'),fold=tb&&getComputedStyle(tb).display!=='none'?tb.getBoundingClientRect().top:innerHeight;
  return {hdVis:getComputedStyle(H).visibility,top,bk:!!bk&&bk.getBoundingClientRect().width>=44&&bk.getAttribute('href')===(hb?hb.getAttribute('href'):bk.getAttribute('href')),kOrder,kpiY,fold:Math.round(fold),pv:!!document.querySelector('.dxa-pvr .dxa-prov summary'),roles,kpi,bad,ov,hdOp:hd?getComputedStyle(hd).opacity:'1',nameN:document.querySelector('.dxd-nm h2').textContent}},no);
 ok(!r.roles.includes('高速先制'),tag+' A+：高速先制を使わない '+r.roles);
 ok(r.kpi.includes('最速の素早さ')&&r.kpi.includes('先制技'),tag+' A+：素早さと先制技を別に '+r.kpi);
 if(fs===1&&W<1000)ok(!r.bad.length,tag+' A+：見出しを言葉の途中で折り返さない '+r.bad);
 ok(!r.ov.length,tag+' A+：⚡のつまみと重ならない '+r.ov);
 ok(r.hdVis==='hidden'&&r.top<40,tag+' A++：名前が見えている間は上の帯が場所をとらない '+r.hdVis+' '+r.top);
 ok(r.bk,tag+' A++：戻るボタンが名前の行にあり、上の帯と同じ戻り先・44px');
 ok(r.kOrder,tag+' A++：数字（合計・素早さ・先制技）を図の前に');
 ok(r.pv,tag+' A++：出どころは型の表の1行');
 if(fs===1&&W>=390&&W<700)ok(r.kpiY<=r.fold,tag+' A++：数字が最初の画面に入る '+r.kpiY+'/'+r.fold);
 ok(r.hdOp==='0',tag+' A+：名前が見えている間は上の帯の題名を出さない '+r.hdOp);
 if(W===390&&fs===1){
  await pg.evaluate(()=>{const S=document.scrollingElement;S.scrollTop=600;document.body.scrollTop=600});await pg.waitForTimeout(500);
  ok(await pg.evaluate(()=>getComputedStyle(document.querySelector('#hdr h1')).opacity)==='1',tag+' A+：名前が隠れたら上の帯に題名');
  ok(await pg.evaluate(()=>getComputedStyle(document.getElementById('hdr')).visibility)==='visible',tag+' A++：名前が隠れたら上の帯（戻る）が出る');
  await pg.evaluate(()=>{document.scrollingElement.scrollTop=0;document.body.scrollTop=0});await pg.waitForTimeout(300);
 }
 if((W===390||W===1280)&&fs===1){
  /* キーボード：Tab で戻る→形式→なぜ？→計算 の順に届き、焦点の部品が上の帯・タブ・下のメニュー・⚡に隠れない（WCAG 2.4.11） */
  await pg.evaluate(()=>{document.activeElement&&document.activeElement.blur();document.scrollingElement.scrollTop=0;document.body.scrollTop=0});
  const seen=[],hidden=[];
  for(let i=0;i<40;i++){await pg.keyboard.press('Tab');const x=await pg.evaluate(()=>{const e=document.activeElement;if(!e||e===document.body)return null;
    const k=e.matches('.dxa-back')?'back':e.matches('[data-dxf]')?'fmt':e.closest('.dxa-why')?'why':e.matches('[data-dxacalc]')?'calc':null;if(!k)return {k:null};
    const R=e.getBoundingClientRect(),cov=['#hdr','#seg','.tabbar','.fabwrap.dock .fab'].map(s=>document.querySelector(s)).filter(o=>o&&getComputedStyle(o).visibility!=='hidden'&&getComputedStyle(o).display!=='none'&&!o.contains(e)).some(o=>{const Q=o.getBoundingClientRect();return Q.width&&R.top<Q.bottom-1&&R.bottom>Q.top+1&&R.left<Q.right&&R.right>Q.left&&(Math.min(R.bottom,Q.bottom)-Math.max(R.top,Q.top))>=R.height-1});
    const fv=getComputedStyle(e).outlineStyle!=='none'||getComputedStyle(e).boxShadow!=='none';
    return {k,cov,fv,inV:R.top>=0&&R.bottom<=innerHeight}});
   if(x&&x.k&&!seen.includes(x.k)){seen.push(x.k);if(x.cov||!x.fv)hidden.push(x)}if(seen.includes('calc'))break}
  ok(['back','fmt','why','calc'].every((k,i)=>seen.indexOf(k)===i),tag+' A++：Tab の順（戻る→形式→なぜ？→計算） '+seen);
  ok(!hidden.length,tag+' A++：焦点の印が見え、ほかの部品に隠れない '+JSON.stringify(hidden));
  await pg.evaluate(()=>{document.activeElement&&document.activeElement.blur();document.scrollingElement.scrollTop=0;document.body.scrollTop=0});
 }
 if(W===390&&th==='dark'&&fs===1){
  /* 型の受けわたし：表示した型と同じ中身が計算に入る・出どころが分かる */
  if(!/#\/p\//.test(await pg.evaluate(()=>location.hash))){await pg.goBack();await pg.waitForTimeout(900)}
  const shown=await pg.evaluate(()=>{const b=document.querySelector('[data-dxacalc]');return {sig:b.dataset.dxacalc,title:document.getElementById('dxa-bt').textContent,item:document.querySelector('.dxa-it dd').textContent,src:document.querySelector('.dxa-prov summary b').textContent}});
  await pg.click('[data-dxacalc]');await pg.waitForTimeout(900);
  const got=await pg.evaluate(()=>({h:location.hash,it:CS.a.item,ab:CS.a.ab,sp:CS.a.sp.join('.'),up:CS.a.up,dn:CS.a.dn,mv:CS.a.moves.map(m=>m.id),lab:(document.querySelector('.cv-src')||{}).textContent||''}));
  const [kind,title,it,ab,mv,sp,up,dn]=shown.sig.split('|');
  ok(/#\/calc/.test(got.h)&&got.it===it&&got.ab===ab&&got.sp===sp&&String(got.up)===up&&String(got.dn)===dn,tag+' A+：持ち物・特性・能力ポイント・性格がそのまま '+JSON.stringify([shown.sig,got]));
  const atk=mv.split('.').filter(Boolean).map(Number);ok(got.mv.every(id=>atk.includes(id)),tag+' A+：技は型の技だけ '+got.mv);
  ok(got.lab.includes(title),tag+' A+：計算の画面に型の名前 '+got.lab);
  ok(shown.src.length>0&&shown.item.length>0,tag+' A+：出どころと持ち物を出す');
  /* 中身が変わった型は送らない */
  await pg.goBack();await pg.waitForTimeout(900);
  ok(await pg.evaluate(()=>document.querySelector('#seg [data-i="0"]').getAttribute('aria-selected')==='true'),tag+' A+：計算から戻ると概要');
  await pg.evaluate(()=>{document.querySelector('[data-dxacalc]').dataset.dxacalc='x|y'});await pg.click('[data-dxacalc]');await pg.waitForTimeout(500);
  ok(/#\/p\//.test(await pg.evaluate(()=>location.hash)),tag+' A+：中身の違う型は計算に送らない');
 }
}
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
  return {out:[...new Set(out)].slice(0,5),lo:[...new Set(lo)].slice(0,5),sm:[...new Set(sm)].slice(0,5),roles:document.querySelectorAll('.dxd-roles>ul>li,.dxd-roles-t>span,.dxa-roles>ul>li').length}});
 ok(!errs.length,tag+' error '+errs[0]);ok(!r.out.length,tag+' はみ出し '+r.out);ok(!r.lo.length,tag+' 明るさ '+r.lo);ok(!r.sm.length,tag+' 小さい '+r.sm);ok(r.roles>=1&&r.roles<=3,tag+' 役割の数 '+r.roles);
 if(d==='a')await apChecks(pg,tag,W,th,fs,no);
 if(W===390&&th==='dark'&&fs===1){
    await pg.click('.dxd-h [data-dxf="double"]');await pg.waitForTimeout(400);
  const a=await pg.evaluate(()=>({p:document.querySelector('.dxd-h [data-dxf="double"]').getAttribute('aria-pressed'),k:(document.querySelector('.dxl,.dxb,.dxa-b')||{}).textContent||''}));
  ok(a.p==='true'&&/ダブル|あなた/.test(a.k)||a.p==='true'&&d!=='c'&&a.k.length>0,tag+' 形式 '+JSON.stringify(a));
  await pg.click('.dxd-h [data-dxf="single"]');await pg.waitForTimeout(300);
  await pg.click('.dxd-o [data-dpgo="4"]');await pg.waitForTimeout(400);
  ok(await pg.evaluate(()=>document.querySelector('#seg [data-i="4"]').getAttribute('aria-selected')==='true'),tag+' 型のタブへ');
  await pg.click('#seg [data-i="0"]');await pg.waitForTimeout(400);
  await pg.click('.dxd-o [data-dxcalc],.dxd-o [data-dxacalc]');await pg.waitForTimeout(800);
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
