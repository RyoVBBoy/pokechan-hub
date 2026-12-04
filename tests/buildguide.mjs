/* 図鑑の「型・育成」（2026/12/03 型ガイド、90-buildguide.js）：
   ①タブの上のおすすめの型の行 ②この型で計算＝姿・持ち物・特性・性格・能力ポイント・技をそのまま渡す（ふつうの姿・メガ）
   ③計算から戻ると型のタブと選んだ型、さらに戻ると図鑑の検索の言葉 ④形式を変えても図鑑の型のまま
   ⑤パーティに追加：そのまま写す・持ち物の重なり・メガストーン3匹目・キャンセルで変えない・保存した育成は「あなたの育成」
   ⑥320/390/768/1280 ではみ出さない・押す所44px以上・明るい色の文字の明るさの比 */
import {chromium} from 'playwright';
import {fileURLToPath} from 'url';import path from 'path';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('  NG',m)}};
const ctx=await b.newContext({locale:'ja-JP',viewport:{width:390,height:844},colorScheme:'dark'});const pg=await ctx.newPage();
const errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.route(/^https?:/,r=>r.abort());await pg.goto('file://'+root+'/dist/index.html');await pg.waitForTimeout(600);
const W=ms=>pg.waitForTimeout(ms);
const reset=()=>pg.evaluate(()=>{setFmt('single');DPF=null;team.length=0;saveTeam();CS=null;BG.sel={};BG_RET=null;try{sessionStorage.removeItem('pcdq')}catch(e){}});
const open=async no=>{await pg.evaluate(n=>{location.hash='#/p/'+n},String(no));await W(700)};
const first=no=>pg.evaluate(no=>{const p=byNo[no],g=monGuide(p,{parts:true});const e=bgEntries(p,g,DPF||FMT).find(x=>x.kind!=='mine');return e&&{title:e.title,sv:e.saved}},no);

/* ① おすすめの型の行 → 型のタブ */
await reset();await open(445);
const pk=await pg.evaluate(()=>{const b=document.querySelector('[data-bgpeek]');return b&&{t:b.innerText,h:b.getBoundingClientRect().height}});
ok(pk&&/おすすめの型/.test(pk.t)&&pk.h>=44,'タブの上におすすめの型の行 '+JSON.stringify(pk));
await pg.click('[data-bgpeek]');await W(800);
ok(await pg.evaluate(()=>document.querySelector('#seg [aria-selected="true"]').dataset.i==='4'&&!!document.querySelector('#bdpanel .bg-card')),'行を押すと型のタブのカード');
ok(await pg.evaluate(()=>document.activeElement&&document.activeElement.id==='bg-card'),'行を押すと焦点が開いた型のカードへ移る（キーボード・読み上げ）');

/* ② この型で計算（ふつうの姿・メガ） */
for(const no of [445,10058]){
  await reset();await open(no);await pg.click('#seg [data-i="4"]');await W(900);
  const s=await first(no);
  await pg.click('[data-bgcalc]');await W(800);
  const got=await pg.evaluate(()=>({h:location.hash,no:CS.a.no,form:CS.a.form,it:CS.a.item,ab:CS.a.ab,sp:CS.a.sp,up:CS.a.up,dn:CS.a.dn,mv:CS.a.moves.map(m=>m.id),lab:(document.querySelector('.cv-src')||{}).textContent||document.getElementById('view').innerText.match(/図鑑の型：[^\n]*/)?.[0]}));
  const sv=s.sv;
  ok(got.h==='#/calc'&&got.it===(sv.it&&sv.it.k)&&got.ab===(sv.ab&&sv.ab.k)&&JSON.stringify(got.sp)===JSON.stringify(sv.sp)&&got.up===sv.up&&got.dn===sv.dn,no+' 計算に型がそのまま '+JSON.stringify(got));
  ok(got.mv.every(id=>sv.mv.some(m=>m.id===id))&&got.mv.length>=1,no+' 技は型の技から');
  if(no===10058)ok(got.form===10058||got.no===10058||(got.no===445&&/ガブリアスナイト|garchompite/.test(got.it)),'メガの姿のまま（メガストーンつき） '+JSON.stringify(got));
  ok(/図鑑の型/.test(got.lab||''),no+' 出どころは「図鑑の型」 '+got.lab);
  /* ④ 形式を変えても図鑑の型のまま */
  const it0=got.it;const fb=await pg.$('[data-fmtsw="double"]');ok(!!fb,no+' 計算に形式の切りかえ');if(fb){await fb.click();await W(400)}
  ok(await pg.evaluate(it=>CS.a.item===it&&CS.a.src==='guide',it0),no+' 形式を変えても図鑑の型のまま');
}

/* ③ 戻る：計算→型のタブ→図鑑の検索 */
await reset();await pg.evaluate(()=>{location.hash='#/dex'});await W(500);
await pg.fill('#dq','ガブリアス');await W(300);
await pg.click('#dl a[href="#/p/445"]');await W(800);
await pg.click('#seg [data-i="4"]');await W(900);
const chips=await pg.$$('.bg-chip');if(chips.length>1){await chips[1].click();await W(300)}
const selI=await pg.evaluate(()=>document.querySelector('.bg-chip[aria-pressed="true"]')?.dataset.bgi);
await pg.click('[data-bgcalc]');await W(800);
await pg.goBack();await W(900);
const back=await pg.evaluate(()=>({h:location.hash,tab:document.querySelector('#seg [aria-selected="true"]')?.dataset.i,sel:document.querySelector('.bg-chip[aria-pressed="true"]')?.dataset.bgi}));
ok(back.h==='#/p/445'&&back.tab==='4'&&back.sel===selI,'計算から戻ると型のタブと選んだ型 '+JSON.stringify(back)+' '+selI);
await pg.goBack();await W(800);
ok(await pg.evaluate(()=>location.hash==='#/dex'&&document.getElementById('dq').value==='ガブリアス'),'図鑑に戻ると検索の言葉が残る');

/* ⑤ パーティに追加 */
await reset();await open(445);await pg.click('#seg [data-i="4"]');await W(900);
const s445=await first(445);
await pg.click('[data-bgparty]');await W(400);
const T1=await pg.evaluate(()=>team[0]&&team[0].set);
ok(T1&&JSON.stringify([T1.it,T1.ab,T1.mv,T1.sp,T1.up,T1.dn])===JSON.stringify([s445.sv.it,s445.sv.ab,s445.sv.mv,s445.sv.sp,s445.sv.up,s445.sv.dn])&&T1.src==='copy','型をそのままパーティに写す');
ok(await pg.evaluate(()=>/追加しました/.test(document.getElementById('bg-status').textContent)&&!!document.querySelector('#bg-status a[href^="#/edit/"]')),'追加したことと育成へのリンクを画面に書く');
await pg.click('[data-bgparty]');await W(300);
ok(await pg.evaluate(()=>team.length===1&&/もうこの型/.test(document.getElementById('bg-status').textContent)),'同じ型をもう一度押しても増えない');
/* 持ち物が重なる：キャンセルで変えない */
await pg.evaluate(it=>{team.length=0;team.push({no:6,sel:true,set:{it:{k:it,n:ITEMN[it]},mv:[],ab:null,sp:null,up:-1,dn:-1}});saveTeam()},s445.sv.it.k);
await pg.click('[data-bgparty]');await pg.waitForSelector('.xc.on .xc-no');
ok(await pg.evaluate(()=>/持ち物が重なります/.test(document.querySelector('.xc.on').innerText)),'持ち物が重なると確かめる');
await pg.click('.xc.on .xc-no');await W(250);
ok(await pg.evaluate(()=>team.length===1),'キャンセルでパーティは変わらない');
/* メガストーン3匹目 */
await reset();await open(10058);await pg.click('#seg [data-i="4"]');await W(900);
await pg.evaluate(()=>{team.length=0;
  const st=Object.keys(MEGA).filter(k=>ITEMN[k]).map(k=>[k,+Object.keys(MEGA[k])[0]]).filter(x=>x[1]&&x[1]!==445).slice(0,2);
  st.forEach(([k,no])=>team.push({no,sel:false,set:{it:{k,n:ITEMN[k]},mv:[],ab:null,sp:null,up:-1,dn:-1}}));saveTeam()});
const nStones=await pg.evaluate(()=>team.filter(x=>x.set&&megaOf(x.no,x.set.it.k)).length);
if(nStones===2){await pg.click('[data-bgparty]');await pg.waitForSelector('.xc.on');
  ok(await pg.evaluate(()=>/メガストーン/.test(document.querySelector('.xc.on').innerText)),'メガストーン3匹目は確かめる');
  await pg.click('.xc.on .xc-ok');await W(300);
  ok(await pg.evaluate(()=>{const x=team.find(t=>t.no===445);return team.length===3&&x&&megaOf(445,x.set.it.k)===10058||(x&&!!megaOf(445,x.set.it.k))}),'確かめたあとメガストーンつきで入る');}
else ok(false,'メガストーンの匹を2匹用意できない '+nStones);
/* 保存した育成は「あなたの育成」として先頭・計算はその育成 */
await reset();await pg.evaluate(()=>{team.push({no:445,sel:true,set:{it:{k:'focussash',n:ITEMN.focussash},ab:null,mv:[{n:mName(89),id:89}],sp:[0,32,0,0,2,32],up:1,dn:3,src:'manual'}});saveTeam()});
await open(445);await pg.click('#seg [data-i="4"]');await W(900);
const mine=await pg.evaluate(()=>({chip:document.querySelector('.bg-chip')?.innerText,peek:document.querySelector('[data-bgpeek]')?.innerText}));
ok(/あなたの育成|きあいのタスキ/.test(mine.chip||'')&&/あなたの育成/.test(mine.peek||''),'保存した育成が先頭 '+JSON.stringify(mine));
await pg.click('[data-bgcalc]');await W(800);
ok(await pg.evaluate(()=>CS.a.item==='focussash'&&CS.a.src==='mine'),'保存した育成で計算する');

/* ⑦ 2026/12/04：検索 → おすすめの型 → 計算 → 戻る → 検索（言葉が残る）。はじめの画面で 型の名前・持ち物・戦い方・計算のボタンが見える */
for(const [w,h] of [[320,640],[390,844]]){
  await pg.setViewportSize({width:w,height:h});await reset();
  await pg.evaluate(()=>{location.hash='#/search/'+encodeURIComponent('がぶりあす')});await W(1200);
  const res=await pg.$('#view a[href="#/p/445"]');ok(!!res,w+' 検索の結果にガブリアス');if(!res)continue;
  await res.click();await W(900);await pg.click('[data-bgpeek]');await W(900);
  const v=await pg.evaluate(()=>{const tb=document.querySelector('.tabbar'),lim=tb&&tb.getBoundingClientRect().height?tb.getBoundingClientRect().top:innerHeight;
    const fab=document.querySelector('.fabwrap .fab'),fr=fab&&fab.getBoundingClientRect();
    const seen=s=>{const e=document.querySelector(s);if(!e)return false;const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=lim&&r.height>0};
    const hitFab=fr&&fr.width?[...document.querySelectorAll('#bdpanel .bg-card .bg-t,#bdpanel .bg-card .bg-item,#bdpanel .bg-card .bg-plan p,#bdpanel .bg-card button,#bdpanel .bg-card .bg-mv,#bdpanel .bg-card dd')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>fr.left&&r.left<fr.right&&r.bottom>fr.top&&r.top<fr.bottom}).map(e=>e.className):[];
    return{name:seen('#bg-t'),item:seen('.bg-item'),plan:seen('.bg-plan p'),calc:seen('[data-bgcalc]'),hitFab,t:document.querySelector('#bg-t')?.textContent,p:document.querySelector('.bg-plan p')?.textContent,src:!!document.querySelector('#bdpanel details.bg-src:not([open])')}});
  ok(v.name&&v.item&&v.plan&&v.calc,w+' はじめの画面に型の名前・持ち物・戦い方・計算のボタン '+JSON.stringify(v));
  ok(v.t&&v.t.length<=14&&v.p&&v.p.length<=50&&!/集計から|組み合わせ/.test(v.p),w+' 名前は短く、戦い方は1行の使い方（作り方の説明ではない） '+v.t+' / '+v.p);
  ok(v.src,w+' 出どころと確かめたことは閉じた「この型の出どころ」に');
  ok(!v.hitFab.length,w+' ⚡のつまみが型のカードの文字・ボタンと重ならない '+v.hitFab.join());
  const sel=await pg.evaluate(()=>document.querySelector('.bg-chip[aria-pressed="true"]')?.dataset.bgi);
  await pg.click('[data-bgcalc]');await W(800);
  ok(await pg.evaluate(()=>location.hash==='#/calc'&&CS.a.no===445&&CS.a.src==='guide'),w+' 計算に型が入る');
  await pg.goBack();await W(900);
  ok(await pg.evaluate(s=>location.hash==='#/p/445'&&document.querySelector('#seg [aria-selected="true"]').dataset.i==='4'&&document.querySelector('.bg-chip[aria-pressed="true"]')?.dataset.bgi===s,sel),w+' 計算から戻ると同じ型');
  await pg.goBack();await W(900);
  ok(await pg.evaluate(()=>/^#\/search\//.test(location.hash)&&document.getElementById('sr-q')?.value==='がぶりあす'&&!!document.querySelector('#view a[href="#/p/445"]')),w+' 検索に戻ると言葉と結果が残る');
}
await pg.setViewportSize({width:390,height:844});
/* ⑧ メガストーンへの置きかえは、姿が変わることを書いて確かめる。保存したメガの育成はメガの姿のページに出て、元の姿のページからは道を出す */
await reset();await pg.evaluate(()=>{team.push({no:445,sel:true,set:{it:{k:'lifeorb',n:ITEMN.lifeorb},ab:null,mv:[{n:mName(89),id:89}],sp:[0,32,0,0,2,32],up:1,dn:3,src:'manual'}});saveTeam()});
await open(10058);await pg.click('#seg [data-i="4"]');await W(900);
await pg.click('[data-bgparty]');await pg.waitForSelector('.xc.on .xc-no');
const cf=await pg.evaluate(()=>document.querySelector('.xc.on').innerText);
ok(/置きかえますか/.test(cf)&&/いのちのたま/.test(cf)&&/メガガブリアス/.test(cf),'メガストーンへの置きかえは姿が変わることを書く '+cf.replace(/\n/g,' '));
await pg.click('.xc.on .xc-no');await W(250);
ok(await pg.evaluate(()=>team[0].set.it.k==='lifeorb'),'キャンセルで持ち物は変わらない');
await pg.click('[data-bgparty]');await pg.waitForSelector('.xc.on .xc-ok');await pg.click('.xc.on .xc-ok');await W(300);
ok(await pg.evaluate(()=>(megaOf(445,team[0].set.it.k)||{}).no===10058),'置きかえるとメガストーンになる');
await open(1000);await open(10058);await pg.click('#seg [data-i="4"]');await W(900);
ok(await pg.evaluate(()=>/あなたの育成/.test(document.querySelector('.bg-chip')?.innerText||document.querySelector('#bg-t')?.innerText||'')&&/メガガブリアス/.test(document.querySelector('#bdpanel .bg-spec')?.innerText||'')),'保存したメガの育成はメガの姿のページで「あなたの育成」');
await open(445);await pg.click('#seg [data-i="4"]');await W(900);
ok(await pg.evaluate(()=>!!document.querySelector('.bg-elsew a[href="#/p/10058"]')&&!/あなたの育成/.test(document.querySelector('.bg-chip')?.innerText||'')),'元の姿のページはメガの育成への道を出す');

/* ⑥ 画面の大きさ・押す所・明るい色 */
for(const [w,h] of [[320,700],[390,844],[768,1024],[1280,900]]){
  for(const cs of ['dark','light']){
    await pg.setViewportSize({width:w,height:h});await pg.emulateMedia({colorScheme:cs});
    await reset();await open(10058);await pg.click('#seg [data-i="4"]');await W(900);
    const r=await pg.evaluate(()=>{const small=[...document.querySelectorAll('#bdpanel .bg-src>summary,#bdpanel .bg-elsew a,#bdpanel .bg-acts button,#bdpanel .bg-chip,[data-bgpeek],#bdpanel .bg-mv')].filter(e=>e.getBoundingClientRect().height&&e.getBoundingClientRect().height<44).map(e=>e.className);
      const over=document.body.scrollWidth>innerWidth+1||[...document.querySelectorAll('#bdpanel .bg-card *')].some(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>innerWidth+1&&!e.closest('.bg-chips')});
      const L=c=>{const m=c.match(/[\d.]+/g).map(Number);const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(m[0])+.7152*f(m[1])+.0722*f(m[2])};
      const bgOf=e=>{for(;e;e=e.parentElement){const c=getComputedStyle(e).backgroundColor;const a=c.match(/[\d.]+/g);if(a&&(a.length<4||+a[3]>.9))return c}return getComputedStyle(document.body).backgroundColor};
      const low=[...document.querySelectorAll('#bdpanel .bg-t,#bdpanel .bg-sp,#bdpanel .bg-src>summary,#bdpanel .bg-plan,#bdpanel .bg-reg,#bdpanel .bg-rg,#bdpanel .gsm-v,#bdpanel .bg-spec dd')].map(e=>{const a=L(getComputedStyle(e).color),b=L(bgOf(e));return [e.className,(Math.max(a,b)+.05)/(Math.min(a,b)+.05)]}).filter(x=>x[1]<4.5);
      return{small,over,low}});
    ok(!r.small.length,`${w}px ${cs}：押す所が44px以上 `+r.small.join());
    ok(!r.over,`${w}px ${cs}：はみ出さない`);
    ok(!r.low.length,`${w}px ${cs}：文字の明るさの比4.5以上 `+JSON.stringify(r.low));
  }
}
await pg.emulateMedia({colorScheme:'dark'});
ok(!errs.length,'ページのエラーなし '+errs.join(' / '));
console.log(`buildguide: ${n-fail}/${n}`);await b.close();if(fail)process.exit(1);
