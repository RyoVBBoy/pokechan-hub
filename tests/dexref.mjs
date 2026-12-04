/* 図鑑のページ：ひと目でわかるカード（91-dexref.js、2026/12/04 見本：ガブリアス・マリルリ・ペリッパー）
   ①役割の名前がデータに合う（ペリッパー＝あめの始動役・マリルリ＝攻撃2倍・ガブリアス＝物理アタッカー）、型の名前もあめ始動役
   ②幅320/390/430/1280×暗い・明るい×文字の大きさ1倍・2倍：はみ出さない・文字の明るさの比4.5以上・押す所44px以上
   ③390px・文字1倍：名前・役割・おすすめの型（持ち物）が最初の画面（下のメニューより上）に見える
   ④見本の3匹以外・英語・メガの姿は前のまま（数字の3つの欄）  ⑤動きを減らす設定では棒が動かない  ⑥能力の棒は読み上げの文つき */
import {chromium} from 'playwright';
import {fileURLToPath} from 'url';import path from 'path';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('  NG',m)}};
const ctx=await b.newContext({locale:'ja-JP',viewport:{width:390,height:844},colorScheme:'dark',hasTouch:true});const pg=await ctx.newPage();
const errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.route(/^https?:/,r=>r.abort());await pg.goto('file://'+root+'/dist/index.html');await pg.waitForTimeout(600);
const W=ms=>pg.waitForTimeout(ms);
const open=async no=>{await pg.evaluate(n=>{location.hash='#/p/'+n},String(no));await W(700)};
const EXP={445:/物理アタッカー/,184:/攻撃が2倍/,279:/あめを降らせる始動役/};

/* ① */
for(const no of [445,184,279]){await open(1);await open(no);
  const r=await pg.evaluate(()=>({t:document.querySelector('.dxr-t')?.textContent,can:[...document.querySelectorAll('.dxr-can b')].map(e=>e.textContent),st:[...document.querySelectorAll('.dxr-st')].map(e=>e.getAttribute('aria-label')),def:document.querySelector('.dxr-2')?.innerText||''}));
  ok(EXP[no].test(r.t||''),no+' 役割 '+r.t);
  ok(r.st.length===6&&r.st.every(x=>/匹中\d+位/.test(x||'')),no+' 能力の棒に読み上げの文 '+r.st[0]);
  if(no===279){ok(r.can.includes('おいかぜ')&&r.can.includes('とんぼがえり'),'ペリッパーのできること '+r.can);ok(/×4[\s\S]*でんき/.test(r.def)&&/効かない[\s\S]*じめん/.test(r.def),'ペリッパーの相性')}
  if(no===184){ok(r.can.includes('アクアジェット'),'マリルリのできること '+r.can);ok(/上位\d+%で、|ちからもちの2倍で比べると上位/.test(r.st[1]),'マリルリの攻撃は2倍で比べた位置も '+r.st[1])}
  if(no===445)ok(/×4[\s\S]*こおり/.test(r.def)&&/効かない[\s\S]*でんき/.test(r.def),'ガブリアスの相性');
  ok(await pg.evaluate(()=>!document.querySelector('#ovpanel .dp-intro')),no+' 概要の「どんなポケモン？」はカードと重ねない');
}
ok(await pg.evaluate(()=>bgRoleName({ab:{k:'drizzle',n:''},mv:[]},['みず','ひこう'])==='あめ始動役'),'天気を変える特性の型は「あめ始動役」');

/* ③ */
for(const no of [445,184,279]){await open(1);await open(no);
  const r=await pg.evaluate(()=>{const tb=document.querySelector('.tabbar'),lim=tb&&getComputedStyle(tb).display!=='none'?tb.getBoundingClientRect().top:innerHeight;
    const vis=s=>{const e=document.querySelector(s);if(!e)return false;const q=e.getBoundingClientRect();return q.height>0&&q.top>=0&&q.bottom<=lim};
    return{nm:vis('.ph-nm h2'),role:vis('.dxr-t'),peek:vis('[data-bgpeek]'),it:(document.querySelector('[data-bgpeek]')?.getAttribute('aria-label')||'')}});
  ok(r.nm&&r.role&&r.peek&&/持ち物/.test(r.it),no+' 390px：名前・役割・おすすめの型が最初の画面に '+JSON.stringify(r));
}

/* ② */
for(const [w,h] of [[320,640],[390,844],[430,932],[1280,900]])for(const cs of ['dark','light'])for(const fs of [1,2]){
  await pg.setViewportSize({width:w,height:h});await pg.emulateMedia({colorScheme:cs});
  for(const no of [445,184,279]){await open(1);await open(no);
    await pg.evaluate(f=>document.documentElement.style.setProperty('--fsk',f),fs);await W(150);
    const r=await pg.evaluate(()=>{
      const overE=[...document.querySelectorAll('.dxr,.dxr *')].filter(e=>{const q=e.getBoundingClientRect();return q.width&&(q.right>innerWidth+1||q.left<-1)}).slice(0,3).map(e=>e.className+':'+Math.round(e.getBoundingClientRect().left)+'-'+Math.round(e.getBoundingClientRect().right)+' sx'+document.body.scrollLeft),over=overE.length?overE.join(' '):'';
      const L=c=>{const m=c.match(/[\d.]+/g).map(Number);const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(m[0])+.7152*f(m[1])+.0722*f(m[2])};
      const bgOf=e=>{for(;e;e=e.parentElement){const c=getComputedStyle(e).backgroundColor;const a=c.match(/[\d.]+/g);if(a&&(a.length<4||+a[3]>.9))return c}return getComputedStyle(document.body).backgroundColor};
      const low=[...document.querySelectorAll('.dxr-k,.dxr-t,.dxr-d,.dxr-can b,.dxr-can span,.dxr-h,.dxr-h small,.dxr-sn,.dxr-sv,.dxr-tp,.dxr-dl,.dxr-fn,.dxr-src,.dxr-by')].map(e=>{const a=L(getComputedStyle(e).color),bb=L(bgOf(e));return [e.className,+((Math.max(a,bb)+.05)/(Math.min(a,bb)+.05)).toFixed(2)]}).filter(x=>x[1]<4.5);
      /* 文の中のリンク（.dxr-d a）は WCAG 2.5.8 の「文の中」の例外なので数えない */
      const small=[...document.querySelectorAll('.dxr-can li,[data-bgpeek]')].filter(e=>{const q=e.getBoundingClientRect();return q.height&&q.height<44}).map(e=>e.tagName+'.'+e.className);
      return{over,low,small}});
    const tag=`${no} ${w}px ${cs} 文字×${fs}`;
    ok(!r.over,tag+'：はみ出さない '+r.over);ok(!r.low.length,tag+'：文字の明るさの比4.5以上 '+JSON.stringify(r.low));ok(!r.small.length,tag+'：押す所の大きさ '+r.small);
  }
  await pg.evaluate(()=>document.documentElement.style.removeProperty('--fsk'));
}
await pg.setViewportSize({width:390,height:844});await pg.emulateMedia({colorScheme:'dark'});

/* ④ */
for(const no of [6,10058,149]){await open(1);await open(no);ok(await pg.evaluate(()=>!document.querySelector('.dxr')&&!!document.querySelector('.dp-prof')),no+' 見本の3匹以外は前のまま')}
await pg.evaluate(()=>localStorage.setItem('pclang','en'));await pg.reload();await W(600);await open(445);
ok(await pg.evaluate(()=>!document.querySelector('.dxr')&&!!document.querySelector('.dp-prof')),'英語のときは前のまま（文が日本語だけのため）');
await pg.evaluate(()=>localStorage.setItem('pclang','ja'));await pg.reload();await W(600);

/* ⑤ */
await pg.emulateMedia({reducedMotion:'reduce'});await open(1);await open(445);
ok(await pg.evaluate(()=>getComputedStyle(document.querySelector('.dxr-f')).animationName==='none'),'動きを減らす設定では棒が動かない');
await pg.emulateMedia({reducedMotion:'no-preference'});await open(1);await open(445);
ok(await pg.evaluate(()=>getComputedStyle(document.querySelector('.dxr-f')).animationName==='dxrGrow'),'ふつうは棒が伸びる');

ok(!errs.length,'ページのエラーなし '+errs.join(' / '));
console.log(`dexref: ${n-fail}/${n}`);await b.close();if(fail)process.exit(1);
