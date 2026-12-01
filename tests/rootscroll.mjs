// ステータスバーをタップして一番上へ（2026/12/01）：iPhone・iPad（iOS の WebKit）では、スクロールを body の中からページそのもの（ルート）に移す。
// iOS のステータスバーのタップは、ルートのスクロールにしか効かないため（ルートがスクロールの箱なら、OS がそのまま一番上へ戻す）。
// ・ホーム画面から開いたとき：いつも ／ Safari のタブ：RS_SAFARI_TAB（00-start.js）が true のとき、または ?rootscroll=1 で開いた端末
// ・Android・パソコンは今までどおり body の中
// ここで確かめること（自動）：どの端末でどちらになるか・ルートがスクロールの箱か・まわりの動き（見出し・下のメニュー・画面の固定・
//   キーボードでページが動いたときの戻し・選ぶ画面・戻る/進む・タブの記憶・入力・引っぱって更新）・Safari のアドレスバーが縮むときのまね
// ここで確かめられないこと：iPhone の実機でステータスバーを押したときの動き・本物の Safari のアドレスバーの動き（実機で確かめる）
// BROWSER=webkit で WebKit（Linux 版。iPhone の Safari そのものではない）でも流せる（CDP を使う項目は飛ばす）
import {chromium,webkit} from 'playwright';
import path from 'node:path';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const URL0='file://'+path.join(ROOT,'dist/index.html');
const WK=process.env.BROWSER==='webkit';
const b=WK?await webkit.launch():await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
let n=0,bad=0,skip=0;const ok=(c,m)=>{n++;if(!c){bad++;console.error('NG',m)}};
const UA={
  iphone:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',
  ipad:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15',
  android:'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  desktop:null};
async function page({w=390,h=780,dev='iphone',standalone=false,media=false,force=null,q='',hash='#/tools',inset=34}={}){
  const mob=w<700;
  const o={viewport:{width:w,height:h},locale:'ja-JP',hasTouch:mob||dev==='ipad'};
  if(!WK)o.isMobile=mob;if(UA[dev])o.userAgent=UA[dev];
  const ctx=await b.newContext(o);
  await ctx.addInitScript(([sa,f,md,dev])=>{
    if(sa)Object.defineProperty(Navigator.prototype,'standalone',{get:()=>true,configurable:true});
    if(dev==='ipad'){Object.defineProperty(Navigator.prototype,'platform',{get:()=>'MacIntel',configurable:true});Object.defineProperty(Navigator.prototype,'maxTouchPoints',{get:()=>5,configurable:true})}
    /* CDP の display-mode のまねはこの Chromium で効かないので、その1つの問い合わせだけ答えを変える */
    if(md){const mm=window.matchMedia.bind(window);window.matchMedia=q=>/display-mode:\s*standalone/.test(q)?{matches:true,media:q,onchange:null,addListener(){},removeListener(){},addEventListener(){},removeEventListener(){},dispatchEvent(){return true}}:mm(q)}
    try{if(f!=null&&!sessionStorage.getItem('rs-set')){localStorage.setItem('pcrootscroll',f);sessionStorage.setItem('rs-set','1')}
      /* 同じ値なら書かない：読み直しの直前に書くと、Chromium では前のページで保存した値が消えることがある（テストの道具の都合。サイトの動きではない） */
      if(localStorage.getItem('pctheme')!=='dark')localStorage.setItem('pctheme','dark')}catch(e){}},[standalone,force,media,dev]);
  const pg=await ctx.newPage();pg.errs=[];pg.on('pageerror',e=>pg.errs.push(e.message));
  await pg.route(/^https?:/,r=>{const p=new URL(r.request().url()).pathname;
    const J=o=>r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(o)});
    if(p==='/api/tl')return J({notes:[],next:null});if(p==='/api/tags/trend')return J({tags:[]});return r.abort()});
  if(!WK&&mob){pg.cdp=await ctx.newCDPSession(pg);await pg.cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:47,bottom:inset,left:0,right:0}})}
  await pg.goto(URL0+q+hash);await pg.waitForTimeout(900);
  pg.ctx=ctx;return pg}
const go=async(pg,h)=>{await pg.evaluate(h=>{location.hash=h},h);await pg.waitForTimeout(650)};
const mode=pg=>pg.evaluate(()=>({rs:document.documentElement.classList.contains('rs'),root:SCROLLER===document.scrollingElement,
  htmlY:getComputedStyle(document.documentElement).overflowY,bodyY:getComputedStyle(document.body).overflowY}));
const isBody=m=>!m.rs&&!m.root&&m.bodyY==='auto'&&m.htmlY==='hidden',isRoot=m=>m.rs&&m.root&&m.htmlY==='auto'&&m.bodyY==='visible';
/* 下へ動かす：Chromium はホイールの操作（指の代わり）。WebKit（Linux 版・タッチあり）はホイールの操作でページが動かないので、
   SCROLLER を直接動かす（スクロールの箱と合図は確かめられるが、指の操作そのものではない） */
const wheel=async(pg,dy)=>{if(WK)await pg.evaluate(dy=>SCROLLER.scrollBy(0,dy),dy);else{await pg.mouse.move(pg.viewportSize().width/2,400);await pg.mouse.wheel(0,dy)}await pg.waitForTimeout(450)};
const Y=pg=>pg.evaluate(()=>scrY());

/* ---- 1. どの端末でどちらになるか ---- */
for(const [lab,opt,want] of [
  ['iPhone の Safari のタブ（RS_SAFARI_TAB=false のあいだ）',{dev:'iphone'},'body'],
  ['iPhone のホーム画面（navigator.standalone）',{dev:'iphone',standalone:true},'root'],
  ['iPhone のホーム画面（display-mode）',{dev:'iphone',media:true},'root'],
  ['iPad（MacIntel＋タッチ）のホーム画面',{dev:'ipad',w:820,h:1180,media:true},'root'],
  ['Android のタブ',{dev:'android'},'body'],
  ['Android のホーム画面（今までどおり）',{dev:'android',media:true},'body'],
  ['パソコン',{dev:'desktop',w:1280,h:900},'body'],
  ['パソコン（ホーム画面のアプリ＝display-mode でも今までどおり）',{dev:'desktop',w:1280,h:900,media:true},'body'],
  ['iPhone のホーム画面でも pcrootscroll=0 なら body',{dev:'iphone',standalone:true,force:'0'},'body'],
]){const pg=await page(opt);const m=await mode(pg);ok(want==='root'?isRoot(m):isBody(m),`${lab} → ${want} `+JSON.stringify(m));
  ok(!pg.errs.length,lab+'：エラーなし '+pg.errs.join(' / '));await pg.ctx.close()}

/* ?rootscroll=1 で Safari のタブでも使える（端末に覚え、アドレスからは消す）・?rootscroll=auto で元に戻す */
{const pg=await page({dev:'iphone',q:'?rootscroll=1'});let m=await mode(pg);
  const u=await pg.evaluate(()=>({s:location.search,h:location.hash,f:localStorage.getItem('pcrootscroll')}));
  ok(isRoot(m)&&u.s===''&&u.h==='#/tools'&&u.f==='1','?rootscroll=1：ルートになり、アドレスから消え、端末に覚える '+JSON.stringify([m,u]));
  /* 読み直したあとも同じになることは、ここでは確かめない：Chromium の file:// では読み直しの直後に、前のページで保存した値がまれに見えない
     （テストの道具の都合。サイトに何もしない空のページでは起きず、起動の前に localStorage に書くと起きた）。
     「覚えた値（pcrootscroll=1）で開くとルートになる」ことは下の Safari のタブの確かめ（force:'1'）で確かめている */
  await pg.goto(URL0+'?rootscroll=auto#/dex');await pg.waitForTimeout(800);m=await mode(pg);
  ok(isBody(m)&&await pg.evaluate(()=>localStorage.getItem('pcrootscroll')===null&&location.search===''),'?rootscroll=auto：元の決め方（Safari のタブは body）に戻る');
  await pg.ctx.close()}

/* ---- 2. ルートでスクロールするときの動き（Safari のタブ＝?rootscroll=1 と、ホーム画面） ---- */
for(const [lab,opt] of [['Safari のタブ',{dev:'iphone',force:'1',inset:0}],['ホーム画面',{dev:'iphone',standalone:true}]]){
  const pg=await page(opt);ok(isRoot(await mode(pg)),lab+'：ルート');
  const tbGap=opt.inset===0?8:24;
  const bx=await pg.evaluate(()=>({x:getComputedStyle(document.body).overflowX,sw:document.scrollingElement.scrollWidth,iw:innerWidth,sr:history.scrollRestoration}));
  ok(bx.x==='clip'&&bx.sw<=bx.iw,lab+'：横にスクロールしない '+JSON.stringify(bx));
  ok(bx.sr==='manual',lab+'：戻る・進むの位置はルーターが決める（scrollRestoration=manual）');

  /* 図鑑：下へ動かすとルートが動き、見出しは隠れ、下のメニューは固定のまま */
  await go(pg,'#/dex');await wheel(pg,1200);
  let r=await pg.evaluate(()=>{const t=document.querySelector('.tabbar').getBoundingClientRect();
    return{y:window.scrollY,s:scrY(),body:document.body.scrollTop,hide:HD.classList.contains('hide'),sc:HD.classList.contains('sc'),tb:Math.round(innerHeight-t.bottom)}});
  ok(r.y>300&&r.s===r.y&&r.body===0,lab+'：ルートが動き scrY() と同じ '+JSON.stringify(r));
  ok(r.hide&&r.sc,lab+'：スクロールの合図が届く（見出しが隠れる） '+JSON.stringify(r));
  if(!WK)ok(r.tb===tbGap,lab+`：スクロールしても下のメニューは下から${tbGap}px `+JSON.stringify(r));

  /* ステータスバーのタップで OS がすること（ルートを0へ）の代わりに window.scrollTo(0,0)。押した動きそのものは実機でしか確かめられない */
  await pg.evaluate(()=>window.scrollTo(0,0));await pg.waitForTimeout(300);
  r=await pg.evaluate(()=>({y:window.scrollY,s:scrY(),hide:HD.classList.contains('hide'),sc:HD.classList.contains('sc'),hdTop:Math.round(HD.getBoundingClientRect().top)}));
  ok(r.y===0&&r.s===0&&!r.hide&&!r.sc&&r.hdTop===0,lab+'：ルートを一番上に戻すと、見出しも元に戻る '+JSON.stringify(r));
  await wheel(pg,60);
  r=await pg.evaluate(()=>({y:window.scrollY,top:Math.round(HD.getBoundingClientRect().top)}));
  ok(r.y>0&&r.top===0,lab+'：見出しはページの上に張りつく（sticky） '+JSON.stringify(r));

  /* 画面の固定：設定の画面（body.sm-lock）を開いている間はルートが止まる。
     開いている間にページが動いても（iPhone はキーボードを出すとページを動かす）、閉じたら元の位置に戻る */
  await go(pg,'#/dex');await wheel(pg,800);const y0=await Y(pg);
  ok(y0>300,lab+'：この先の「位置はそのまま」を確かめるため、ページが下に動いている '+y0);
  await pg.evaluate(()=>settingsOpen());await pg.waitForTimeout(500);
  r=await pg.evaluate(()=>({lock:document.body.classList.contains('sm-lock'),ov:getComputedStyle(document.documentElement).overflowY,y:scrY()}));
  ok(r.lock&&r.ov==='hidden'&&r.y===y0,lab+'：設定の画面の間はルートが止まる '+JSON.stringify(r)+' '+y0);
  await pg.mouse.move(195,120);await pg.mouse.wheel(0,600);await pg.waitForTimeout(300);
  ok(await Y(pg)===y0,lab+'：設定の画面の後ろはスクロールしない');
  await pg.evaluate(()=>{document.scrollingElement.scrollTop+=240});await pg.waitForTimeout(100);
  await pg.evaluate(()=>settingsClose());await pg.waitForTimeout(500);
  r=await pg.evaluate(()=>({ov:getComputedStyle(document.documentElement).overflowY,y:scrY()}));
  ok(r.ov==='auto'&&r.y===y0,lab+'：閉じるとスクロールでき、キーボードで動いた分も元の位置に戻る '+JSON.stringify(r)+' '+y0);

  /* 相性を調べるシート（body.style.overflow='hidden'）も同じ */
  await pg.evaluate(()=>openSheet());await pg.waitForTimeout(400);
  ok(await pg.evaluate(()=>getComputedStyle(document.documentElement).overflowY)==='hidden',lab+'：シートの間はルートが止まる');
  await pg.evaluate(()=>{document.scrollingElement.scrollTop+=180});
  await pg.evaluate(()=>closeSheet());await pg.waitForTimeout(400);
  r=await pg.evaluate(()=>({ov:getComputedStyle(document.documentElement).overflowY,y:scrY()}));
  ok(r.ov==='auto'&&r.y===y0,lab+'：シートを閉じると元どおり '+JSON.stringify(r));

  /* 止めている間に別の画面へ移ったときは、元の位置に戻さない（移った先の位置のまま） */
  await pg.evaluate(()=>settingsOpen());await pg.waitForTimeout(400);
  await pg.evaluate(()=>{settingsClose();nav('#/learn','fwd')});await pg.waitForTimeout(900);
  ok(await pg.evaluate(()=>location.hash)==='#/learn'&&await Y(pg)===0,lab+'：閉じてすぐ別の画面へ移ったら、その画面の一番上');
  await pg.evaluate(()=>history.back());await pg.waitForTimeout(1100);

  /* 戻るで前の位置 → ポケモンを選ぶ画面：キーボードでページが動いても、閉じたら元の位置 */
  r={h:await pg.evaluate(()=>location.hash),y:await Y(pg)};
  ok(r.h==='#/dex'&&Math.abs(r.y-y0)<=2,lab+'：戻るで前の位置に戻る（scrollMem） '+JSON.stringify(r)+' '+y0);
  await pg.evaluate(()=>{pickMon(0,{}).then(()=>{})});await pg.waitForTimeout(500);
  await pg.evaluate(()=>{const q=document.getElementById('mp-q');q&&q.focus();document.scrollingElement.scrollTop+=200});await pg.waitForTimeout(100);
  await pg.evaluate(()=>{const x=document.querySelector('.mp-x');x&&x.click()});await pg.waitForTimeout(500);
  ok(Math.abs(await Y(pg)-y0)<=2,lab+'：ポケモンを選ぶ画面を閉じても位置はそのまま');

  /* 名前で絞り込める選ぶ欄（74-sselect.js）も同じ：ダメージ計算 */
  await go(pg,'#/calc');await pg.evaluate(()=>scrTo(0,0));await wheel(pg,500);const yc=await Y(pg);
  const opened=await pg.evaluate(()=>{const b=[...document.querySelectorAll('.ss-btn')].find(x=>x.offsetParent);if(!b)return false;b.click();return true});
  if(opened){await pg.waitForTimeout(400);
    await pg.evaluate(()=>{const q=document.querySelector('.ssheet .ss-q');q&&q.focus();document.scrollingElement.scrollTop+=200});await pg.waitForTimeout(100);
    await pg.evaluate(()=>{const x=document.querySelector('.ssheet .mp-x');x&&x.click()});await pg.waitForTimeout(500);
    ok(Math.abs(await Y(pg)-yc)<=2,lab+'：名前で探す選ぶ欄を閉じても位置はそのまま '+(await Y(pg))+' '+yc)}else ok(false,lab+'：ダメージ計算に名前で探す選ぶ欄がある');

  /* タブの記憶：別のタブへ行って戻ると、前の位置 */
  await go(pg,'#/dex');await pg.evaluate(y=>scrTo(0,y),y0);await pg.waitForTimeout(200);
  await pg.evaluate(()=>document.querySelector('.tabbar a[href="#/tools"]').click());await pg.waitForTimeout(900);
  const top2=await Y(pg),toolsH=await pg.evaluate(()=>location.hash);
  await pg.evaluate(()=>{const a=document.querySelector('.tabbar a[href="#/dex"],.tabbar a[href^="#/search"]');a&&a.click()});await pg.waitForTimeout(1100);
  r={h:await pg.evaluate(()=>location.hash),y:await Y(pg)};
  ok(toolsH==='#/calc'&&Math.abs(top2-yc)<=2&&r.h==='#/dex'&&Math.abs(r.y-y0)<=2,lab+'：タブを切りかえると、それぞれのタブの最後の画面と位置に戻る '+JSON.stringify(r)+' '+y0+' ツール='+toolsH+' '+top2+'/'+yc);
  /* いるタブをもう一度押すと一番上へ（今までの動き） */
  await pg.evaluate(()=>{const a=document.querySelector('.tabbar a[aria-current=page]');a&&a.click()});await pg.waitForTimeout(1200);
  ok(await Y(pg)===0,lab+'：いるタブをもう一度押すと一番上');

  /* 書きかけの入力：設定の画面を開いて閉じても・一番上に戻っても消えない */
  await pg.evaluate(()=>{const i=document.querySelector('#view input');if(i){i.value='ガブ';i.dispatchEvent(new Event('input'))}});await pg.waitForTimeout(300);
  await wheel(pg,300);await pg.evaluate(()=>settingsOpen());await pg.waitForTimeout(300);await pg.evaluate(()=>settingsClose());await pg.waitForTimeout(300);
  await pg.evaluate(()=>window.scrollTo(0,0));await pg.waitForTimeout(300);
  ok(await pg.evaluate(()=>{const i=document.querySelector('#view input');return!!i&&i.value==='ガブ'}),lab+'：入力した文字はそのまま');

  /* 引っぱって更新（ホームの一番上で下に引く）：ルートでも動く */
  if(!WK){await go(pg,'#/');await pg.evaluate(()=>{scrTo(0,0);window.__ptr=0;tlReload=async()=>{window.__ptr++}});
    const T=(type,y)=>pg.cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:195,y}]});
    await T('touchStart',300);for(let y=310;y<=520;y+=15)await T('touchMove',y);await T('touchEnd');await pg.waitForTimeout(900);
    ok(await pg.evaluate(()=>window.__ptr)===1,lab+'：ホームの一番上で下に引くと読み直す')}else skip++;

  /* いろいろな画面：エラーなし・ルートで動く・下のメニューは同じ位置・横にはみ出さない */
  /* いろいろな画面は、スクロールのしくみが同じなので Safari のタブだけで見る（公開の時間を短くするため。ホーム画面は上の画面で見ている） */
  if(opt.standalone){ok(!pg.errs.length,lab+'：エラーなし '+pg.errs.join(' / '));await pg.ctx.close();continue}
  for(const h of ['#/','#/tools','#/team','#/calc','#/tier','#/learn','#/p/445','#/notif','#/account','#/help','#/messages']){
    await go(pg,h);await pg.evaluate(()=>window.scrollTo(0,0));await wheel(pg,700);
    r=await pg.evaluate(()=>{const t=document.querySelector('.tabbar').getBoundingClientRect();const se=document.scrollingElement;
      return{can:se.scrollHeight>se.clientHeight+20,y:window.scrollY,body:document.body.scrollTop,tb:Math.round(innerHeight-t.bottom),sw:se.scrollWidth,iw:innerWidth}});
    ok((!r.can||r.y>0)&&r.body===0&&(WK||r.tb===tbGap)&&r.sw<=r.iw,`${lab} ${h}：ルートで動く・下のメニューは同じ位置・横にはみ出さない `+JSON.stringify(r));
  }
  ok(!pg.errs.length,lab+'：エラーなし '+pg.errs.join(' / '));
  await pg.ctx.close();
}

/* ---- 3. Safari のアドレスバーが縮む／戻るときのまね（Chromium だけ）----
   iPhone の Safari のタブでは、ページを下へ動かすとアドレスバーが縮み、画面が縦に長くなり、下の余白（safe-area-inset-bottom）が 0→34px になる。
   ここではその2つを同時に起こして、下のメニューがいつも画面の中・ホームバーの上にあり、位置の変化がなめらか（0.25秒）か確かめる。本物の Safari の動きは実機で確かめる */
if(!WK){
  const pg=await page({dev:'iphone',force:'1',w:390,h:664,inset:0});
  await go(pg,'#/dex');await wheel(pg,600);
  const bar=()=>pg.evaluate(()=>{const t=document.querySelector('.tabbar').getBoundingClientRect();
    return{H:innerHeight,gap:+(innerHeight-t.bottom).toFixed(1),top:Math.round(t.top),app:parseFloat(getComputedStyle(document.querySelector('.app')).paddingBottom)}});
  const r0=await bar();ok(r0.gap===8,'アドレスバーが出ているとき：メニューは下から8px '+JSON.stringify(r0));
  /* 縮む：画面 664→745px、余白 0→34px */
  await pg.setViewportSize({width:390,height:745});await pg.cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:47,bottom:34,left:0,right:0}});
  await pg.waitForTimeout(90);const mid=await bar();await pg.waitForTimeout(450);const r1=await bar();
  ok(mid.gap>8.5&&mid.gap<23.5&&mid.top+53<=mid.H,'縮む途中：メニューは画面の中で、8→24px の途中（いっぺんに飛ばない） '+JSON.stringify(mid));
  ok(r1.gap===24&&r1.H===745,'縮んだあと：メニューはホームバーの上（下から24px） '+JSON.stringify(r1));
  ok(r1.app>=r1.H-r1.top,'縮んだあと：ページの終わりはメニューに隠れない '+JSON.stringify(r1));
  const ys=await Y(pg);ok(ys>300,'縮んでもスクロールの位置は変わらない '+ys);
  /* 戻る：画面 745→664px、余白 34→0px */
  await pg.setViewportSize({width:390,height:664});await pg.cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:47,bottom:0,left:0,right:0}});
  await pg.waitForTimeout(500);const r2=await bar();ok(r2.gap===8,'アドレスバーが戻ると：メニューは下から8px '+JSON.stringify(r2));
  ok(!pg.errs.length,'アドレスバーのまね：エラーなし '+pg.errs.join(' / '));
  await pg.ctx.close();
  /* 動きを減らす設定では、なめらかにせずすぐ切りかえる */
  const ctx=await b.newContext({viewport:{width:390,height:664},hasTouch:true,isMobile:true,userAgent:UA.iphone,locale:'ja-JP',reducedMotion:'reduce'});
  await ctx.addInitScript(()=>{try{localStorage.setItem('pcrootscroll','1')}catch(e){}});
  const p2=await ctx.newPage();await p2.route(/^https?:/,r=>r.abort());await p2.goto(URL0+'#/dex');await p2.waitForTimeout(700);
  ok(await p2.evaluate(()=>getComputedStyle(document.querySelector('.tabbar')).transitionProperty)!=='bottom','動きを減らす設定：メニューの位置は動かさずに切りかえる');
  await ctx.close();
}else skip++;

await b.close();
console.log(bad?`rootscroll${WK?'（webkit）':''}: NG（${bad}件）`:`rootscroll${WK?'（webkit）':''}: OK（${n}項目${skip?`・Chromium だけの確認 ${skip}つを飛ばした`:''}）`);if(bad)process.exitCode=1;
