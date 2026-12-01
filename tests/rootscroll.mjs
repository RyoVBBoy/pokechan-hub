// ステータスバーをタップして一番上へ（2026/12/01）：ホーム画面から開いたとき（navigator.standalone / display-mode: standalone）は、
// スクロールを body の中からページそのもの（ルート）に移す。iOS のステータスバーのタップはルートのスクロールにしか効かないため。
// ここでは Chromium で「ルートがスクロールの箱になっていること」と、まわりの動き（見出し・下のメニュー・画面の固定・選ぶ画面・入力・タブの記憶）が
// 壊れていないことを確かめる。iPhone の実機でステータスバーを押したときの動きそのものは、ここでは確かめられない。
import {chromium} from 'playwright';
import path from 'node:path';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const URL0='file://'+path.join(ROOT,'dist/index.html');
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
let n=0,bad=0;const ok=(c,m)=>{n++;if(!c){bad++;console.error('NG',m)}};
const W=ms=>new Promise(r=>setTimeout(r,ms));
async function page({w=390,h=780,standalone=false,force=null,media=false}={}){
  const mob=w<700;
  const ctx=await b.newContext({viewport:{width:w,height:h},locale:'ja-JP',hasTouch:mob,isMobile:mob});
  await ctx.addInitScript(([sa,f,md])=>{if(sa)Object.defineProperty(Navigator.prototype,'standalone',{get:()=>true,configurable:true});
    /* この Chromium は CDP の display-mode のまねを受けつけないので、その1つの問い合わせだけ答えを変える */
    if(md){const mm=window.matchMedia.bind(window);window.matchMedia=q=>/display-mode:\s*standalone/.test(q)?{matches:true,media:q,onchange:null,addListener(){},removeListener(){},addEventListener(){},removeEventListener(){},dispatchEvent(){return true}}:mm(q)}
    try{if(f!=null)localStorage.setItem('pcrootscroll',f);localStorage.setItem('pctheme','dark')}catch(e){}},[standalone,force,media]);
  const pg=await ctx.newPage();pg.errs=[];pg.on('pageerror',e=>pg.errs.push(e.message));
  await pg.route(/^https?:/,r=>{const p=new URL(r.request().url()).pathname;
    const J=o=>r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(o)});
    if(p==='/api/tl')return J({notes:[],next:null});if(p==='/api/tags/trend')return J({tags:[]});return r.abort()});
  if(mob){const cdp=await ctx.newCDPSession(pg);await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:47,bottom:34,left:0,right:0}})}
  await pg.goto(URL0+'#/tools');await pg.waitForTimeout(900);
  pg.ctx=ctx;return pg}
const go=async(pg,h)=>{await pg.evaluate(h=>{location.hash=h},h);await pg.waitForTimeout(900)};
const mode=pg=>pg.evaluate(()=>({rs:document.documentElement.classList.contains('rs'),root:SCROLLER===document.scrollingElement,
  htmlY:getComputedStyle(document.documentElement).overflowY,bodyY:getComputedStyle(document.body).overflowY}));
/* ルートを下へ動かす（指の操作の代わりにホイール） */
const wheel=async(pg,dy)=>{await pg.mouse.move(pg.viewportSize().width/2,400);await pg.mouse.wheel(0,dy);await pg.waitForTimeout(450)};

/* ---- 1. ふつうのブラウザのタブ（スマホ・PC）は今までどおり body の中でスクロール ---- */
for(const w of [390,1280]){
  const pg=await page({w,h:w<700?780:900});const m=await mode(pg);
  ok(!m.rs&&!m.root&&m.bodyY==='auto'&&m.htmlY==='hidden',`${w}px ブラウザのタブ：今までどおり body の中でスクロール `+JSON.stringify(m));
  await go(pg,'#/dex');await wheel(pg,900);
  const y=await pg.evaluate(()=>({b:document.body.scrollTop,w:window.scrollY}));ok(y.b>100&&y.w===0,`${w}px ブラウザのタブ：body が動き、ページそのものは動かない `+JSON.stringify(y));
  ok(!pg.errs.length,`${w}px エラーなし `+pg.errs.join(' / '));
  await pg.ctx.close();
}

/* ---- 2. ホーム画面から開いたとき（iPhone の navigator.standalone） ---- */
{
  const pg=await page({standalone:true});const m=await mode(pg);
  ok(m.rs&&m.root&&m.htmlY==='auto'&&m.bodyY==='visible',`ホーム画面：ページそのもの（ルート）がスクロールの箱・body は箱でない `+JSON.stringify(m));
  /* body に sticky を壊す箱ができていない・横にはみ出さない */
  const bx=await pg.evaluate(()=>({x:getComputedStyle(document.body).overflowX,sw:document.scrollingElement.scrollWidth,iw:innerWidth}));
  ok(bx.x==='clip'&&bx.sw<=bx.iw,'ホーム画面：横にスクロールしない '+JSON.stringify(bx));

  /* 図鑑：下へ動かすとルートが動き、見出しは隠れ、下のメニューは画面の下に固定のまま */
  await go(pg,'#/dex');await wheel(pg,1200);
  let r=await pg.evaluate(()=>{const t=document.querySelector('.tabbar').getBoundingClientRect();
    return{y:window.scrollY,s:scrY(),body:document.body.scrollTop,hide:HD.classList.contains('hide'),sc:HD.classList.contains('sc'),tb:Math.round(innerHeight-t.bottom)}});
  ok(r.y>300&&r.s===r.y&&r.body===0,'ホーム画面：ルートが動き scrY() と同じ '+JSON.stringify(r));
  ok(r.hide&&r.sc,'ホーム画面：スクロールの合図が届く（見出しが隠れる） '+JSON.stringify(r));
  ok(r.tb===24,'ホーム画面：スクロールしても下のメニューは下から24pxのまま '+JSON.stringify(r));

  /* ステータスバーのタップの代わり：OS と同じくルートを0へ（window.scrollTo）→ サイトの合図が動いて見出しが戻る */
  await pg.evaluate(()=>window.scrollTo(0,0));await pg.waitForTimeout(300);
  r=await pg.evaluate(()=>({y:window.scrollY,s:scrY(),hide:HD.classList.contains('hide'),sc:HD.classList.contains('sc'),hdTop:Math.round(HD.getBoundingClientRect().top)}));
  ok(r.y===0&&r.s===0&&!r.hide&&!r.sc&&r.hdTop===0,'ホーム画面：ルートを一番上に戻すと、見出しも元に戻る '+JSON.stringify(r));

  /* 見出しの sticky：少しだけ下に動かしても見出しは上に張りつく */
  await wheel(pg,60);
  r=await pg.evaluate(()=>({y:window.scrollY,top:Math.round(HD.getBoundingClientRect().top)}));
  ok(r.y>0&&r.top===0,'ホーム画面：見出しはページの上に張りつく（sticky） '+JSON.stringify(r));

  /* 画面の固定：設定の画面（body.sm-lock）を開いている間はルートが止まり、閉じても位置はそのまま */
  await go(pg,'#/dex');await wheel(pg,800);const y0=await pg.evaluate(()=>scrY());
  await pg.evaluate(()=>settingsOpen());await pg.waitForTimeout(500);
  r=await pg.evaluate(()=>({lock:document.body.classList.contains('sm-lock'),ov:getComputedStyle(document.documentElement).overflowY,y:scrY()}));
  ok(r.lock&&r.ov==='hidden'&&r.y===y0,'ホーム画面：設定の画面の間はルートが止まる '+JSON.stringify(r)+' '+y0);
  await pg.mouse.move(195,120);await pg.mouse.wheel(0,600);await pg.waitForTimeout(300);
  ok(await pg.evaluate(()=>scrY())===y0,'ホーム画面：設定の画面の後ろはスクロールしない');
  await pg.evaluate(()=>settingsClose());await pg.waitForTimeout(500);
  r=await pg.evaluate(()=>({ov:getComputedStyle(document.documentElement).overflowY,y:scrY()}));
  ok(r.ov==='auto'&&r.y===y0,'ホーム画面：閉じるとスクロールでき、位置はそのまま '+JSON.stringify(r));

  /* 相性を調べるシート（body.style.overflow='hidden'）も同じ */
  await pg.evaluate(()=>openSheet());await pg.waitForTimeout(400);
  ok(await pg.evaluate(()=>getComputedStyle(document.documentElement).overflowY)==='hidden','ホーム画面：シートの間はルートが止まる');
  await pg.evaluate(()=>closeSheet());await pg.waitForTimeout(400);
  r=await pg.evaluate(()=>({ov:getComputedStyle(document.documentElement).overflowY,y:scrY()}));
  ok(r.ov==='auto'&&r.y===y0,'ホーム画面：シートを閉じると元どおり '+JSON.stringify(r));

  /* ポケモンを選ぶ画面：閉じたあと一番上へ飛ばない（前は iPhone のずれを直すためページを0に戻していた） */
  await pg.evaluate(()=>{pickMon(0,{}).then(()=>{});});await pg.waitForTimeout(500);
  await pg.evaluate(()=>{const x=document.querySelector('.mp-x');x&&x.click()});await pg.waitForTimeout(500);
  ok(await pg.evaluate(()=>scrY())===y0,'ホーム画面：ポケモンを選ぶ画面を閉じても位置はそのまま');

  /* タブの記憶：別のタブへ行って戻ると、前の位置に戻る */
  await pg.evaluate(()=>document.querySelector('.tabbar a[href="#/tools"]').click());await pg.waitForTimeout(900);
  const back=await pg.evaluate(()=>scrY());
  await pg.evaluate(()=>{const a=document.querySelector('.tabbar a[href^="#/search"],.tabbar a[href="#/dex"]');a&&a.click()});await pg.waitForTimeout(1100);
  r=await pg.evaluate(()=>({h:location.hash,y:scrY()}));
  ok(back<50&&Math.abs(r.y-y0)<=2,'ホーム画面：タブを切りかえて戻ると前の位置 '+JSON.stringify(r)+' '+y0+' '+back);

  /* 入力：書きかけの文字はスクロールで消えない */
  await go(pg,'#/dex');
  await pg.evaluate(()=>{const i=document.querySelector('#view input');if(i){i.value='ガブ';i.dispatchEvent(new Event('input'))}});await pg.waitForTimeout(300);
  await wheel(pg,300);await pg.evaluate(()=>window.scrollTo(0,0));await pg.waitForTimeout(300);
  ok(await pg.evaluate(()=>{const i=document.querySelector('#view input');return!i||i.value==='ガブ'}),'ホーム画面：入力した文字はそのまま');

  /* いろいろな画面：エラーなし・スクロールできる画面はルートが動く・下のメニューは同じ位置 */
  for(const h of ['#/','#/tools','#/team','#/calc','#/tier','#/learn','#/p/445','#/notif','#/account','#/help']){
    await go(pg,h);await pg.evaluate(()=>window.scrollTo(0,0));await wheel(pg,700);
    r=await pg.evaluate(()=>{const t=document.querySelector('.tabbar').getBoundingClientRect();const se=document.scrollingElement;
      return{can:se.scrollHeight>se.clientHeight+20,y:window.scrollY,body:document.body.scrollTop,tb:Math.round(innerHeight-t.bottom),sw:se.scrollWidth,iw:innerWidth}});
    ok((!r.can||r.y>0)&&r.body===0&&r.tb===24&&r.sw<=r.iw,`ホーム画面 ${h}：ルートで動く・下のメニューは同じ位置・横にはみ出さない `+JSON.stringify(r));
  }
  ok(!pg.errs.length,'ホーム画面：エラーなし '+pg.errs.join(' / '));
  await pg.ctx.close();
}

/* ---- 3. display-mode: standalone（Android 等のホーム画面）でも同じ／pcrootscroll で切りかえられる ---- */
{
  const pg=await page({media:true});const m=await mode(pg);
  ok(m.rs&&m.root,'display-mode: standalone でもルートでスクロール '+JSON.stringify(m));await pg.ctx.close();
}
{
  const pg=await page({standalone:true,force:'0'});const m=await mode(pg);
  ok(!m.rs&&!m.root&&m.bodyY==='auto','pcrootscroll=0 なら今までどおり '+JSON.stringify(m));await pg.ctx.close();
}
{
  const pg=await page({w:1280,h:900,force:'1'});const m=await mode(pg);
  ok(m.rs&&m.root,'pcrootscroll=1 なら PC でもルート '+JSON.stringify(m));
  await go(pg,'#/dex');await wheel(pg,900);
  const r=await pg.evaluate(()=>({y:window.scrollY,top:Math.round(HD.getBoundingClientRect().top)}));
  ok(r.y>100&&r.top===0,'PC でルート：動く・見出しは上 '+JSON.stringify(r));
  ok(!pg.errs.length,'PC でルート：エラーなし '+pg.errs.join(' / '));await pg.ctx.close();
}
await b.close();
console.log(bad?`rootscroll: NG（${bad}件）`:`rootscroll: OK（${n}項目）`);if(bad)process.exitCode=1;
