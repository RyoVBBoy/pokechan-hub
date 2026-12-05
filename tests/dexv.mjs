/* 図鑑：入口としての概要（案V、96-dexv.js、?dxdir=v。別のブランチだけ）
   見本のページ（ガブリアス・メガ・メガZ・マリルリ・ペリッパー）：
   ① 3つの層（知る・使う・調べる）の順。最初の画面（390×844）に 役わりの一文・弱点のタイプ・おすすめの型・計算のボタン
   ② そのポケモンだけの図：ガブリアス＝姿の比べ（種族値はデータと同じ）／マリルリ＝112→224→896・HP 207→104／ペリッパー＝雨と仲間（メガはメガの特性で）
   ③ 出どころは札をくり返さず、まとまりごとの1行と「前提」のたたみ（前提の文は消さない）。使用率の順位は最初の層に出さない
   ④ 計算への受けわたし：型のボタン・帯の「計算」・右の列（PC）＝画面の型そのまま、積んだあと＝ランク、スカーフ＝持ち物だけ、あめ＝天気だけ、苦手な相手＝相手の型
   ⑤ 幅320/390/1280×明暗：はみ出しなし・明るさの比4.5以上・押す所44px以上（文の中は24px）・文字12px以上・ずれ0.1未満・エラーなし
   ⑥ ほかの案（U・S）は変わらない */
import {chromium} from 'playwright';
import {fileURLToPath} from 'url';import path from 'path';
const dist=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','dist');
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('NG',m)}};
const open=async(no,W,th,fmt,dir='v')=>{const pg=await b.newPage({viewport:{width:W,height:W===320?640:W<700?844:900},locale:'ja-JP',colorScheme:th,isMobile:W<700,hasTouch:W<700});
  const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
  await pg.addInitScript(([th,f,d])=>{localStorage.setItem('pctoolsguide','1');localStorage.setItem('pchowto','{"all":1}');localStorage.setItem('pcdxdir',d);localStorage.setItem('pctheme',th);if(f)localStorage.setItem('pcfmt',f);
    window.__ls=[];window.__t0=0;
    new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__ls.push([e.startTime,e.value])}).observe({type:'layout-shift',buffered:true});
    new MutationObserver(()=>{if(!window.__t0&&document.querySelector('#view .dxd-h'))window.__t0=performance.now()}).observe(document,{childList:true,subtree:true})},[th,fmt||'',dir]);
  await pg.route(/^https?:/,r=>r.abort());await pg.goto('file://'+dist+'/index.html#/p/'+no);
  await pg.waitForSelector('#ovpanel .du-x',{timeout:20000}).catch(()=>{});await pg.waitForTimeout(500);return {pg,errs}};
const PAGES=['445','10058','10309','184','279'];
const SIG={'445':'forms','10058':'forms','10309':'forms','184':'power','279':'rain'};
/* ①〜③ 中身 */
for(const no of PAGES)for(const fmt of ['single','double']){
  const {pg,errs}=await open(no,390,'light',fmt);
  const r=await pg.evaluate(()=>{const X=document.querySelector('#ovpanel .dvx-x');if(!X)return null;
    const M=dxuCur(),A=dsArch(M),q=M.form||M.p,y=s=>{const e=X.querySelector(s);return e?e.getBoundingClientRect():null};
    const know=document.getElementById('dvx-know'),use=X.querySelector('.dvx-use'),ex=X.querySelector('.dvx-ex');
    const out={arch:X.dataset.arch,k:A.k,kind:dvxSigKind(M,A),head:X.querySelector('.dvx-head').textContent,headWant:dsHeadline(M,A).replace(/<[^>]+>/g,''),
      order:[know,use,ex].every(Boolean)&&know.compareDocumentPosition(use)&4&&use.compareDocumentPosition(ex)&4,
      knowTxt:[...know.querySelectorAll('*')].filter(e=>!e.closest('.dvx-prov')&&[...e.childNodes].some(t=>t.nodeType===3)).map(e=>[...e.childNodes].filter(t=>t.nodeType===3).map(t=>t.textContent).join('')).join(' '),role:y('.dvx-role'),q:y('.dvx-q'),qc:y('.dvx-qc'),qb:y('.dvx-qbn'),
      wk:[...X.querySelectorAll('.dvx-tc li:not(.dvx-tcx) span')].map(e=>e.textContent),wkWant:monDef(q).filter(x=>x.m>=2).sort((a,b)=>b.m-a.m).slice(0,4).map(x=>x.t),
      S:X.querySelectorAll('.dvx-sw-g').length,W:X.querySelectorAll('.dvx-sw-b').length,
      badges:X.querySelectorAll('.ds-ev').length,prov:[...X.querySelectorAll('.dvx-prov')].map(e=>({d:e.tagName==='DETAILS',li:e.querySelectorAll('li').length,t:e.textContent})),
      tabs:[...X.querySelectorAll('.dvx-rows > li > button[data-dpgo]')].map(e=>+e.dataset.dpgo),
      folds:[...X.querySelectorAll('.dvx-fold')].map(e=>({id:e.id,open:e.open})),
      past:(document.getElementById('dvx-f-past')||{}).textContent||'',
      quickHref:(X.querySelector('.dvx-qbn')||{}).getAttribute?X.querySelector('.dvx-qbn').getAttribute('href'):'',build:!!document.getElementById('dvx-build'),
      dup:X.querySelectorAll('.dvx-b-calc').length};
    if(out.kind==='forms'){out.forms=[...X.querySelectorAll('.dvx-fc')].map(a=>({no:+a.getAttribute('href').split('/').pop(),cur:a.getAttribute('aria-current'),v:[...a.querySelectorAll('.dvx-fcb b')].map(e=>+e.textContent)}));
      out.formsWant=M.forms.map(({q})=>({no:q.no,cur:q.no===M.p.no?'page':'false',v:[q.s[1],q.s[3],q.s[5]]}));out.pills=!!X.querySelector('.dvx-forms.fam-pills')}
    if(out.kind==='power'){const k=DS_STK[A.su.k],base=M.st[k],hp=A.ab==='huge-power'||A.ab==='pure-power',two=hp&&k===1?base*2:base;
      out.pow={got:[...X.querySelectorAll('.dvx-pow li:not(.dvx-ref) .dvx-pwv')].map(e=>+e.textContent),want:[base,...(hp&&k===1?[two]:[]),Math.floor(two*dsMul(A.su.st))],
        ref:+((X.querySelector('.dvx-ref .dvx-pwv')||{}).textContent||0),refWant:Math.max(...M.mu.map(x=>x.op.o&&x.op.o.st?x.op.o.st[k]:0)),
        hp:[...X.querySelectorAll('.dvx-cost .ds-num')].map(e=>+e.textContent),hpWant:A.su.id===187?[M.st[0],M.st[0]-Math.floor(M.st[0]/2)]:[]}}
    if(out.kind==='rain'){const gain=WX_GAIN[A.w]||[];
      out.rain={w:A.w,mates:[...X.querySelectorAll('.dvx-mates a')].map(a=>{const x=byNo[+a.getAttribute('href').split('/').pop()];const abs=x.base?[x.ab]:(ABD[x.no]||[]).map(z=>z[0]);
        return {n:x.n,mega:!!x.base,chips:[...a.querySelectorAll('.dvx-gain')].map(e=>e.textContent),hasGain:abs.some(z=>gain.includes(z)),water:x.t.includes('みず')}}),
        want:(M.row.tm||[]).map(([id])=>dvxMateForm(M.f,id)).filter(Boolean).slice(0,3).map(x=>x.n)}}
    return out});
  const k=`${no} ${fmt}`;
  ok(r,`${k}：概要が出る`);if(!r)continue;
  ok(r.k===r.arch&&r.kind===SIG[no],`${k}：役わり（${r.k}）・図の種類（${r.kind}）`);
  ok(r.order,`${k}：知る → 使う → 調べる の順`);
  ok(r.head===r.headWant,`${k}：役わりの一文（${r.head}）`);
  ok(r.role&&r.role.top>=0&&r.qc&&r.qc.bottom<=844&&r.qb.bottom<=844,`${k}：最初の画面に 役わり・おすすめの型・計算（計算の下端 ${r.qc&&Math.round(r.qc.bottom)}）`);
  ok(JSON.stringify(r.wk)===JSON.stringify(r.wkWant),`${k}：弱点のタイプ（${r.wk}）`);
  ok(r.quickHref==='#dvx-build'&&r.build&&r.dup===1,`${k}：帯の「おすすめの型」は型のカードへ、型の計算ボタンは1つ`);
  ok(r.S>=1&&r.S<=2&&r.W>=1&&r.W<=2,`${k}：強み・弱みは2つまで（${r.S}・${r.W}）`);
  ok(!/\d+位|使用率/.test(r.knowTxt.replace(/過去の使用率 [\d.]+%|過去の集計の上位外/g,'')),`${k}：知る層に順位を出さない（姿のカードの使用率だけ）`);
  ok(r.badges===0,`${k}：根拠の札をくり返さない（${r.badges}）`);
  ok(r.prov.length>=3&&r.prov.filter(p=>p.d).every(p=>p.li>=1),`${k}：まとまりごとの出どころ（${r.prov.length}）・前提は消さない`);
  ok(r.prov.some(p=>/M[-‑]C/.test(p.t)&&/2026年10月/.test(p.t)),`${k}：集計はいつのものか書く`);
  ok(JSON.stringify(r.tabs)==='[1,2,3,4,5]',`${k}：今あるタブへの行（${r.tabs}）`);
  ok(r.folds.length>=2&&r.folds.every(f=>!f.open)&&/M[-‑]C/.test(r.past),`${k}：くわしい分析はたたむ（${r.folds.map(f=>f.id)}）`);
  if(r.forms){ok(r.pills&&JSON.stringify(r.forms)===JSON.stringify(r.formsWant),`${k}：姿のカード＝データの種族値 ${JSON.stringify(r.forms)}`)}
  if(r.pow){ok(JSON.stringify(r.pow.got)===JSON.stringify(r.pow.want),`${k}：ちからの流れ（${r.pow.got}/${r.pow.want}）`);
    ok(r.pow.ref===r.pow.refWant,`${k}：参考の相手の最大値（${r.pow.ref}/${r.pow.refWant}）`);
    ok(JSON.stringify(r.pow.hp)===JSON.stringify(r.pow.hpWant),`${k}：はらだいこのHP（${r.pow.hp}）`)}
  if(r.rain){ok(r.rain.mates.length>0&&JSON.stringify(r.rain.mates.map(m=>m.n))===JSON.stringify(r.rain.want),`${k}：仲間は集計の順（メガはメガの姿）${r.rain.mates.map(m=>m.n)}`);
    ok(r.rain.mates.every(m=>m.chips.some(c=>/すいすい|すなかき|ようりょくそ|ゆきかき|サンパワー|すなのちから|あめうけざら|かんそうはだ|うるおいボディ/.test(c))===m.hasGain&&m.chips.includes('みず技1.5倍')===m.water),`${k}：仲間の得は特性・タイプと合う ${JSON.stringify(r.rain.mates)}`)}
  ok(!errs.length,`${k}：エラーなし ${errs.join('|').slice(0,200)}`);
  await pg.close();
}
/* メガラグラージ：すいすいはメガの特性（前の案では元の姿にまとめて「変わらない」に見えた） */
{
  const {pg}=await open('279',390,'light','single');
  const m=await pg.evaluate(()=>{const x=dvxMateForm('single','swampertmega');return x?{n:x.n,ab:x.ab}:null});
  ok(m&&/メガラグラージ/.test(m.n)&&m.ab==='swift-swim',`メガの仲間はメガの姿に（${JSON.stringify(m)}）`);await pg.close();
}
/* ④ 計算への受けわたし */
{
  const {pg,errs}=await open('445',390,'dark');
  const go=async no=>{await pg.goto('file://'+dist+'/index.html#/p/'+no);await pg.waitForSelector('#ovpanel .dvx-x',{timeout:20000});await pg.waitForTimeout(300)};
  const back=async()=>{await pg.goBack();await pg.waitForSelector('#ovpanel .dvx-x',{timeout:20000});await pg.waitForTimeout(300)};
  const got=()=>pg.evaluate(()=>({h:location.hash,no:CS.a.no,item:CS.a.item,ab:CS.a.ab,sp:CS.a.sp.join('.'),up:CS.a.up,dn:CS.a.dn,mv:CS.a.moves.map(m=>m.n).join(','),src:CS.a.src,stg:JSON.stringify(CS.a.stg||{}),wx:CS.weather||'',d:CS.d&&CS.d.no}));
  const same=(a,w)=>a.h==='#/calc'&&a.item===w.item&&a.ab===w.ab&&a.sp===w.sp&&a.up===w.up&&a.dn===w.dn&&a.mv===w.mv;
  for(const no of PAGES){
    await go(no);
    const want=await pg.evaluate(()=>{const M=dxuCur(),c=savedToCalc(M.base,M.sv),A=dsArch(M);return {item:c.item||'',ab:c.ab||'',sp:M.sv.sp.join('.'),up:M.sv.up,dn:M.sv.dn,mv:c.moves.filter(m=>!m.prot&&m.pow>0).map(m=>m.n).join(','),
      alt:(dvxAlt(M,A)||{}).k||null,su:A.k==='setup'?{k:A.su.k,st:A.su.st}:null,w:A.w||null,
      op:M.lose.slice().sort((a,b)=>a.op.rank-b.op.rank).slice(0,1).map(x=>({key:x.op.key,no:x.op.no}))[0]||null}});
    for(const sel of ['.dvx-b-calc','.dvx-qc']){
      await pg.evaluate(s=>document.querySelector('#ovpanel '+s).click(),sel);await pg.waitForTimeout(400);
      const a=await got();
      ok(same(a,want)&&a.src==='guide'&&!/[1-6]/.test(a.stg),`${no}：${sel==='.dvx-qc'?'帯の「計算」':'型のボタン'}＝型そのまま（ランクは上げない）${JSON.stringify(a)}`);
      await back()}
    ok(await pg.evaluate(()=>document.querySelector('#seg [aria-selected=true]').textContent.trim()==='概要'),`${no}：計算から戻ると概要`);
    if(want.alt){await pg.evaluate(()=>document.querySelector('#ovpanel .dvx-b-alt').click());await pg.waitForTimeout(400);
      const a=await got(),g=JSON.parse(a.stg);
      if(want.alt==='setup')ok(same(a,want)&&g[want.su.k]===want.su.st,`${no}：積んだあと（${want.su.k}+${want.su.st}）＝ランクだけ足す ${JSON.stringify(a)}`);
      else if(want.alt.startsWith('item:'))ok(a.h==='#/calc'&&a.item===want.alt.slice(5)&&a.mv===want.mv&&a.sp===want.sp&&a.ab===want.ab&&a.up===want.up,`${no}：持ち物だけ入れかえ（${want.alt}）${JSON.stringify(a)}`);
      else if(want.alt.startsWith('wx:'))ok(same(a,want)&&a.wx===want.w&&!/[1-6]/.test(a.stg),`${no}：天気（${want.w}）だけ足す ${JSON.stringify(a)}`);
      await back()}
    ok(no!=='279'||want.alt==='wx:rain',`${no}：ペリッパーの2つ目の計算は「あめの中」`);
    ok(no!=='184'||want.alt==='setup',`${no}：マリルリの2つ目の計算は「積んだあと」`);
    if(want.op){await pg.evaluate(k=>document.querySelector(`#dvx-th [data-ducalc="op:${k}"]`).click(),want.op.key);await pg.waitForTimeout(400);
      const a=await got();ok(same(a,want)&&a.d===want.op.no,`${no}：苦手な相手（${want.op.key}）を受ける側にして計算 ${JSON.stringify(a)}`);await back()}
  }
  ok(!errs.length,`受けわたし：エラーなし ${errs.join('|').slice(0,200)}`);await pg.close();
}
/* PC：右の列の「この型で使う」は本文と同じ受けわたし */
for(const no of ['445','184','279']){
  const {pg,errs}=await open(no,1280,'dark');
  const want=await pg.evaluate(()=>{const M=dxuCur(),c=savedToCalc(M.base,M.sv);return {item:c.item||'',mv:c.moves.filter(m=>!m.prot&&m.pow>0).map(m=>m.n).join(','),sp:M.sv.sp.join('.')}});
  const s=await pg.evaluate(()=>{const t=document.getElementById('dvx-side');return t?{n:t.querySelectorAll('[data-dvxp]').length,alt:!!t.querySelector('[data-dvxp=alt]'),dead:[...t.querySelectorAll('.dvx-sdl a')].filter(a=>!document.querySelector(a.getAttribute('href'))).length,
    tools:document.getElementById('pcs-tools').getBoundingClientRect().height,top:t.getBoundingClientRect().top}:null});
  ok(s&&s.n>=2&&!s.dead&&s.tools===0&&s.top<900,`${no} 1280：右の列に「この型で使う」（${JSON.stringify(s)}）`);
  await pg.evaluate(()=>document.querySelector('#dvx-side [data-dvxp=calc]').click());await pg.waitForTimeout(400);
  const a=await pg.evaluate(()=>({h:location.hash,item:CS.a.item,mv:CS.a.moves.map(m=>m.n).join(','),sp:CS.a.sp.join('.')}));
  ok(a.h==='#/calc'&&a.item===want.item&&a.mv===want.mv&&a.sp===want.sp,`${no} 1280：右の列の計算＝本文と同じ ${JSON.stringify(a)}`);
  await pg.goBack();await pg.waitForSelector('#ovpanel .dvx-x',{timeout:20000});await pg.waitForTimeout(300);
  ok(await pg.evaluate(()=>!!document.getElementById('dvx-side')),`${no} 1280：戻っても右の列がある`);
  ok(!errs.length,`${no} 1280：エラーなし ${errs.join('|').slice(0,200)}`);await pg.close();
}
/* ⑤ 見た目の決まり・ずれ */
for(const no of PAGES)for(const W of [320,390,1280])for(const th of ['dark','light']){
  const {pg,errs}=await open(no,W,th);
  const m=await pg.evaluate(()=>{
    const X=document.querySelector('#ovpanel .dvx-x'),H=document.querySelector('#view .dxd-h'),vr=document.getElementById('view').getBoundingClientRect();
    const lum=c=>{const f=/^color\(srgb/.test(c),a=c.replace(/^color\(srgb/,'').match(/[\d.]+/g);if(!a)return null;const [r,g,b]=a.slice(0,3).map(v=>{v=f?+v:v/255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return {L:.2126*r+.7152*g+.0722*b,a:a[3]===undefined?1:+a[3]}};
    const bgOf=el=>{for(let e=el;e;e=e.parentElement){const cs=getComputedStyle(e);if(cs.backgroundImage!=='none'&&e!==document.body)return null;const l=lum(cs.backgroundColor);if(l&&l.a>.85)return l.L}return lum(getComputedStyle(document.body).backgroundColor).L};
    const low=[],small=[],out=[],tiny=[],inl=[];
    const side=document.getElementById('dvx-side');
    for(const el of [...H.querySelectorAll('*'),...X.querySelectorAll('*'),...(side?side.querySelectorAll('*'):[])]){
      if(el.closest('details:not([open])')&&!el.closest('summary'))continue;if(el.closest('svg'))continue;
      const R=el.getBoundingClientRect();if(!R.width||!R.height)continue;
      if(!el.closest('#dvx-side')&&(R.right>vr.right+1||R.left<vr.left-1))out.push(el.className||el.tagName);
      if(![...el.childNodes].some(t=>t.nodeType===3&&t.textContent.trim()))continue;
      const cs=getComputedStyle(el);if(cs.visibility==='hidden'||+cs.opacity<.5)continue;
      const fs=parseFloat(cs.fontSize);if(fs<12)tiny.push(el.textContent.trim().slice(0,10)+':'+fs);
      const bg=bgOf(el);if(bg==null)continue;/* 色の帯（グラデーション）の上の文字は目で確かめる */
      const f=lum(cs.color).L,cr=(Math.max(f,bg)+.05)/(Math.min(f,bg)+.05);
      if(cr<4.5)low.push(el.textContent.trim().slice(0,14)+':'+cr.toFixed(2))}
    for(const el of [...X.querySelectorAll('a,button,summary'),...H.querySelectorAll('a,button'),...(side?side.querySelectorAll('a,button'):[])]){if(el.closest('details:not([open])')&&!el.matches('summary'))continue;
      const R=el.getBoundingClientRect();if(!R.width)continue;
      const inline=!!el.closest('.du-fn,.du-src,.du-srcl2,.du-warn,p');
      if(inline){if(R.height<23.5)inl.push(el.textContent.trim().slice(0,12)+':'+Math.round(R.height));continue}
      if(R.height<43.5||R.width<43.5)small.push((el.textContent||el.getAttribute('aria-label')||'').trim().slice(0,12)+':'+Math.round(R.width)+'x'+Math.round(R.height))}
    const shift=window.__ls.filter(([t])=>t>window.__t0+50).reduce((a,[,v])=>a+v,0);
    return {sw:document.documentElement.scrollWidth,iw:innerWidth,low,small,out,tiny,inl,shift}});
  const k=`${no} ${W} ${th}`;
  ok(m.sw<=m.iw,`${k}：はみ出しなし（${m.sw}）`);ok(!m.out.length,`${k}：中身が画面の外に出ない ${m.out.slice(0,4).join(',')}`);
  ok(!m.low.length,`${k}：明るさの比4.5以上 ${m.low.slice(0,4).join(' ')}`);
  ok(!m.small.length,`${k}：押す所44px以上 ${m.small.slice(0,4).join(' ')}`);
  ok(!m.inl.length,`${k}：文の中のリンクも24px以上 ${m.inl.join(' ')}`);
  ok(!m.tiny.length,`${k}：文字12px以上 ${m.tiny.slice(0,4).join(' ')}`);
  ok(m.shift<0.1,`${k}：中身が入ったあとに画面がずれない（${m.shift.toFixed(3)}）`);
  ok(!errs.length,`${k}：エラーなし ${errs.join('|').slice(0,200)}`);
  await pg.close();
}
/* ⑥ ほかの案に影響しない */
for(const d of ['u','s']){
  const {pg}=await open('445',1280,'dark','',d);
  const u=await pg.evaluate(()=>({v:!!document.querySelector('.dvx-x,#dvx-side'),x:!!document.querySelector(document.querySelector('#ovpanel .ds-x')?'#ds-toc':'#du-toc')}));
  ok(!u.v&&u.x,`案${d.toUpperCase()} はそのまま（${JSON.stringify(u)}）`);await pg.close();
}
await b.close();
console.log(`dexv: ${n-fail}/${n} OK`);if(fail)process.exit(1);
