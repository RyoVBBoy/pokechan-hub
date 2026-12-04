/* 図鑑のページ：見本の3匹（91-dexref.js、2026/12/04 製品仕様 v1 §2・§3・§4・§6）
   ①並び：名前 → 形式とレギュレーション → 6つのタブ（すぐ下） → 見出し。見出しは仕様の文
   ②主役の図が役割ごと：ガブリアス＝種族値のレーダー（数字6つ）・マリルリ＝ちからもちの前後（112→224・102→204）・ペリッパー＝雨の関係図（相手にも効く）
   ③役割・特性・型がそろう（ペリッパー：天候の役・計算の型の特性はどれも あめふらし・型の名前に「あめ始動」）
   ④最初の画面（320/390/430）：名前・形式・タブ、390/430 では見出しも
   ⑤ページ全体（6つのタブすべて）× 320/390/430/1280 × 暗い/明るい × 文字1倍/2倍：はみ出さない（下のメニューは別に記録）・文字の明るさの比4.5以上・押す所44px以上
   ⑥形式の切りかえは全タブ共通（概要の型・型タブ）、タブの中の形式の切りかえは隠す。⑦能力ポイントのほかの案（RC）は型タブで開ける。⑧「おすすめの型で計算」は計算へ
   ⑨見本の3匹以外・英語・メガの姿は前のまま  ⑩文字2倍の320pxではタブを横に送れ、選んだタブが見える  ⑪動きを減らす設定 */
import {chromium} from 'playwright';
import {fileURLToPath} from 'url';import path from 'path';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('  NG',m)}};
const ctx=await b.newContext({locale:'ja-JP',viewport:{width:390,height:844},colorScheme:'dark',hasTouch:true});const pg=await ctx.newPage();
const errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.route(/^https?:/,r=>r.abort());await pg.goto('file://'+root+'/dist/index.html');await pg.waitForTimeout(600);
const W=ms=>pg.waitForTimeout(ms);
const open=async no=>{await pg.evaluate(()=>{location.hash='#/p/1'});await W(250);await pg.evaluate(n=>{location.hash='#/p/'+n},String(no));await W(700)};
const HEAD={445:'火力と速さ。その両方を武器に。',184:'種族値だけでは、測れない強さ。',279:'雨を呼び、仲間の力を引き出す。'};
const box=s=>pg.evaluate(s=>{const e=document.querySelector(s);if(!e)return null;const q=e.getBoundingClientRect();return{t:q.top,b:q.bottom,h:q.height}},s);

/* ①② */
for(const no of [445,184,279]){await open(no);
  const [nmB,f,sg,h]=[await box('.ph-nm h2'),await box('.dxf'),await box('#seg'),await box('.dxo-h')];
  ok(nmB&&f&&sg&&h&&nmB.b<=f.t&&f.b<=sg.t&&sg.t-f.b<=16&&sg.b<=h.t,no+' 並び：名前→形式→タブ（すぐ下）→見出し '+JSON.stringify({nmB,f,sg,h}));
  const r=await pg.evaluate(()=>({h:document.querySelector('.dxo-h')?.textContent,reg:document.querySelector('.dxf-reg')?.textContent||'',
    tags:[...document.querySelectorAll('.dxo-tags li')].map(e=>[e.className,e.firstChild.textContent]),
    radar:document.querySelectorAll('.dxr-radar .dxr-nums dd').length,svg:document.querySelector('.dxr-radar svg')?.getAttribute('aria-label')||'',
    pw:document.querySelector('.dxp')?.innerText||'',wx:document.querySelector('.dxw')?.innerText||'',cards:document.querySelectorAll('#view .dxr-can,#view .dp-prof').length}));
  ok(r.h===HEAD[no],no+' 見出しは仕様の文 '+r.h);ok(/M-D/.test(r.reg),no+' レギュレーションの札 '+r.reg);
  ok(!r.cards,no+' タブの上に前のカード・数字の欄を出さない');
  const main=r.tags.filter(t=>/is-main/.test(t[0])).map(t=>t[1]);
  if(no===445){ok(r.radar===6&&/攻撃130/.test(r.svg)&&/素早さ102/.test(r.svg)&&/255/.test(r.svg),'ガブリアス：0〜255のレーダーと数字6つ '+r.svg);ok(!r.pw&&!r.wx,'ガブリアス：ほかの図は出さない');ok(main.includes('物理'),'ガブリアスの役割に物理 '+main)}
  if(no===184){ok(/112[\s\S]*224/.test(r.pw)&&/102[\s\S]*204/.test(r.pw)&&/最終ダメージではありません/.test(r.pw)&&/攻撃種族値152/.test(r.pw),'マリルリ：ちからもちの前後（112→224・102→204・最終ダメージではない） '+r.pw.slice(0,200));ok(!r.radar&&!r.wx,'マリルリ：ほかの図は出さない');ok(main.includes('物理'),'マリルリの役割に物理 '+main)}
  if(no===279){ok(/あめふらし/.test(r.wx)&&/あめ/.test(r.wx)&&/相手にも/.test(r.wx)&&/ぼうふう/.test(r.wx)&&/ノーてんき|エアロック/.test(r.wx),'ペリッパー：雨の関係図（相手にも・ぼうふう・効かなくなるとき） '+r.wx.slice(0,200));ok(!r.radar&&!r.pw,'ペリッパー：ほかの図は出さない');ok(main.includes('天候フィールド'),'ペリッパーの役割に天候 '+main)}
  ok(await pg.evaluate(()=>!document.querySelector('#ovpanel .dp-intro')),no+' 前の「どんなポケモン？」は出さない');
}
/* ③ ペリッパー：役割・特性・型 */
await open(279);
for(const f of ['single','double']){const r=await pg.evaluate(f=>{const p=byNo[279],g=monGuide(p,{parts:true});return bgEntries(p,g,f).filter(e=>e.kind==='calc').map(e=>[e.title,e.saved.ab&&e.saved.ab.k])},f);
  ok(r.length&&r.every(([t,k])=>k==='drizzle'&&/あめ始動/.test(t)),'ペリッパー '+f+'：計算の型はどれも あめふらし・名前に「あめ始動」 '+JSON.stringify(r))}
ok(/あめ始動/.test(await pg.evaluate(()=>document.querySelector('[data-bgpeek]')?.getAttribute('aria-label')||'')),'ペリッパー：概要のおすすめの型も「あめ始動」');
ok(await pg.evaluate(()=>bgRoleName({ab:{k:'drizzle',n:''},mv:[]},['みず','ひこう'])==='あめ始動役'),'天気を変える特性の型は「あめ始動役」');

/* ④ */
for(const [w,h] of [[320,640],[390,844],[430,932]])for(const no of [445,184,279]){await pg.setViewportSize({width:w,height:h});await open(no);
  const r=await pg.evaluate(()=>{const tb=document.querySelector('.tabbar'),lim=tb&&getComputedStyle(tb).display!=='none'?tb.getBoundingClientRect().top:innerHeight;
    const vis=s=>{const e=document.querySelector(s);if(!e)return false;const q=e.getBoundingClientRect();return q.height>0&&q.top>=0&&q.bottom<=lim};
    return{nm:vis('.ph-nm h2'),fmt:vis('.dxf'),seg:vis('#seg'),h:vis('.dxo-h')}});
  ok(r.nm&&r.fmt&&r.seg&&(w===320||r.h),`${no} ${w}px：最初の画面に名前・形式・タブ${w===320?'':'・見出し'} `+JSON.stringify(r));
}
/* ⑤ ページ全体 */
const NAV=[];
for(const [w,h] of [[320,640],[390,844],[430,932],[1280,900]])for(const cs of ['dark','light'])for(const fs of [1,2]){
  await pg.setViewportSize({width:w,height:h});await pg.emulateMedia({colorScheme:cs});
  for(const no of [445,184,279]){await open(no);
    await pg.evaluate(f=>document.documentElement.style.setProperty('--fsk',f),fs);await W(150);
    for(const t of [0,1,2,3,4,5]){await pg.evaluate(t=>document.querySelector(`#seg [data-i="${t}"]`).click(),t);await W(t===0?150:350);
      if(t===0)await pg.evaluate(()=>document.querySelectorAll('#ovpanel details').forEach(d=>d.open=true));
      const r=await pg.evaluate(t=>{
        const inScroll=e=>{for(let a=e.parentElement;a&&a!==document.body;a=a.parentElement){const o=getComputedStyle(a).overflowX;if(/auto|scroll/.test(o)){const q=a.getBoundingClientRect();if(q.left>=-1&&q.right<=innerWidth+1)return true}}return false};
        const over=[],nav=[];for(const e of document.querySelectorAll('#view *,.tabbar *')){const q=e.getBoundingClientRect();if(!q.width||!q.height||e.closest('[hidden]'))continue;
          if((q.right>innerWidth+1||q.left<-1)&&!inScroll(e))(e.closest('.tabbar')?nav:over).push((typeof e.className==='string'&&e.className||e.tagName)+':'+Math.round(q.left)+'-'+Math.round(q.right))}
        const L=c=>{const m=c.match(/[\d.]+/g).map(Number);const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(m[0])+.7152*f(m[1])+.0722*f(m[2])};
        const bgOf=e=>{for(;e;e=e.parentElement){const c=getComputedStyle(e).backgroundColor;const a=c.match(/[\d.]+/g);if(a&&(a.length<4||+a[3]>.9))return c}return getComputedStyle(document.body).backgroundColor};
        const low=t?[]:[...document.querySelectorAll('.dxf-seg button,.dxf-reg,.dxo-h,.dxo-plan,.dxo-tags li,.dxo-tl,.dxo-st,.dxo-tt,.dxo-tc,.dxo-in,.dxo-cau,.dxr-fig figcaption,.dxp-t,.dxp-l,.dxp-b b,.dxw-n b,.dxw-n span,.dxw-t,.dxw-v,.dxw-who i,.dxr-nums dt,.dxr-nums dd,.dxr-dl,.dxr-fn,.dxr-sn,.dxr-sv,.dxr-tp,.dxo-go .btn')].map(e=>{const a=L(getComputedStyle(e).color),bb=L(bgOf(e));return [e.className||e.tagName,+((Math.max(a,bb)+.05)/(Math.min(a,bb)+.05)).toFixed(2)]}).filter(x=>x[1]<4.5);
        const small=[...document.querySelectorAll('.dxf-seg button,#seg button,.dxo-go .btn,[data-bgpeek],.dxo-ev>summary')].filter(e=>{const q=e.getBoundingClientRect();return q.height&&!e.closest('[hidden]')&&(q.height<44||q.width<44)}).map(e=>e.textContent.trim().slice(0,8)+Math.round(e.getBoundingClientRect().height));
        return{over:[...new Set(over)].slice(0,4),nav:[...new Set(nav)].length,sw:document.body.scrollWidth-innerWidth,low,small}},t);
      const tag=`${no} ${w}px ${cs} 文字×${fs} タブ${t}`;
      ok(!r.over.length&&r.sw<=0,tag+'：はみ出さない '+r.over+' sw+'+r.sw);if(t===0){ok(!r.low.length,tag+'：文字の明るさの比4.5以上 '+JSON.stringify(r.low));ok(!r.small.length,tag+'：押す所44px以上 '+r.small)}
      if(r.nav)NAV.push(`${w}px×${fs}`);
    }
  }
  await pg.evaluate(()=>document.documentElement.style.removeProperty('--fsk'));
}
console.log('  （記録）下のメニュー（全画面共通・変えるには承認が要る）が画面の幅に入りきらない：'+(NAV.length?[...new Set(NAV)].join('、'):'なし'));
await pg.setViewportSize({width:390,height:844});await pg.emulateMedia({colorScheme:'dark'});

/* ⑥ 形式は全タブ共通 */
await open(279);
await pg.click('[data-dxf="double"]');await W(400);
ok(await pg.evaluate(()=>/ダブル/.test(document.querySelector('[data-bgpeek]')?.innerText||'')&&document.querySelector('[data-dxf="double"]').getAttribute('aria-pressed')==='true'),'形式をダブルにすると概要のおすすめの型もダブル');
await pg.evaluate(()=>document.querySelector('#seg [data-i="4"]').click());await W(400);
ok(await pg.evaluate(()=>DPF==='double'&&/ダブル/.test(document.querySelector('#bdpanel')?.innerText||'')&&getComputedStyle(document.querySelector('#bdpanel .bg-fmt')).display==='none'),'型タブもダブル・タブの中の形式の切りかえは隠す');
await pg.evaluate(()=>document.querySelector('[data-dxf="single"]').click());await W(400);
ok(await pg.evaluate(()=>DPF==='single'&&/シングル/.test(document.querySelector('#bdpanel')?.innerText||'')),'型タブを開いたまま形式を変えると型タブも変わる');
/* ⑦ 能力ポイントのほかの案（RC の bcApAlts） */
const ap=await pg.evaluate(async()=>{const d=document.querySelector('#bdpanel details[data-apalt]');if(!d)return 'なし';d.open=true;await new Promise(r=>setTimeout(r,1500));return d.querySelector('.apalt-b')?.innerText||''});
ok(ap!=='なし'&&ap.length>10&&!/計算中/.test(ap),'能力ポイントのほかの案を開ける '+ap.slice(0,80));
/* ⑧ 計算へ */
await pg.evaluate(()=>document.querySelector('#seg [data-i="0"]').click());await W(300);
await pg.evaluate(()=>document.querySelector('[data-dxcalc]').click());await W(700);
ok(await pg.evaluate(()=>/^#\/calc/.test(location.hash)),'「おすすめの型で計算」で計算の画面へ '+await pg.evaluate(()=>location.hash));

/* ⑨ */
for(const no of [6,10058,149]){await open(no);ok(await pg.evaluate(()=>!document.querySelector('.dxf,.dxo')&&!!document.querySelector('.dp-prof')&&!!document.querySelector('#bg-peek')),no+' 見本の3匹以外は前のまま')}
const megas=await pg.evaluate(()=>megasOf(445).map(m=>m.no));for(const no of megas){await open(no);ok(await pg.evaluate(()=>!document.querySelector('.dxf,.dxo')&&!!document.querySelector('.dp-prof')),no+' メガの姿は前のまま')}
await pg.evaluate(()=>localStorage.setItem('pclang','en'));await pg.reload();await W(600);await open(445);
ok(await pg.evaluate(()=>!document.querySelector('.dxf,.dxo')&&!!document.querySelector('.dp-prof')),'英語のときは前のまま（文が日本語だけのため）');
await pg.evaluate(()=>localStorage.setItem('pclang','ja'));await pg.reload();await W(600);

/* ⑩ */
await pg.setViewportSize({width:320,height:640});await open(445);
await pg.evaluate(()=>document.documentElement.style.setProperty('--fsk',2));await W(300);
await pg.evaluate(()=>document.querySelector('#seg [data-i="5"]').click());await W(400);
const sc=await pg.evaluate(()=>{const s=document.getElementById('seg'),b=s.querySelector('[data-i="5"]').getBoundingClientRect(),q=s.getBoundingClientRect();return{scr:s.classList.contains('dp-seg-scr'),in:b.left>=q.left-1&&b.right<=q.right+1}});
ok(sc.scr&&sc.in,'文字2倍の320px：タブは横に送れ、選んだタブ（対策）が見える '+JSON.stringify(sc));
await pg.evaluate(()=>document.documentElement.style.removeProperty('--fsk'));await pg.setViewportSize({width:390,height:844});await open(445);
ok(await pg.evaluate(()=>!document.getElementById('seg').classList.contains('dp-seg-scr')),'ふつうの文字では6つのタブは横一列のまま');

/* ⑪ */
await pg.emulateMedia({reducedMotion:'reduce'});await open(184);
ok(await pg.evaluate(()=>getComputedStyle(document.querySelector('.dxp-tr i')).animationName==='none'),'動きを減らす設定では棒が動かない');
await pg.emulateMedia({reducedMotion:'no-preference'});await open(184);
ok(await pg.evaluate(()=>getComputedStyle(document.querySelector('.dxp-tr i')).animationName==='dxrGrow'),'ふつうは棒が伸びる（0.3秒）');

ok(!errs.length,'ページのエラーなし '+errs.join(' / '));
console.log(`dexref: ${n-fail}/${n}`);await b.close();if(fail)process.exit(1);
