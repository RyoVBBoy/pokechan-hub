/* 図鑑：Game Kid/s のデザインシステムで作る案（96-dexsys.js、?dxdir=s。別のブランチだけ）
   見本のページ（ガブリアス・メガ・メガZ・マリルリ・ペリッパー）：
   ① 役わりで並べ方が変わる（物理/特殊で攻める・積む・天気を作る）。最初に「ひとこと＋強み・気をつけること」、使用率の順位は最初の画面に出さない
   ② 根拠の札：どの強み・気をつけること・見出しにも札（事実／過去の集計／組み立てた型／計算）。押した先がページの中にある
   ③ 決めることの数字：持ち物の比べ（集計の割合・スカーフの素早さ・先に動かれる数）・積んだあとの実数値・天気の仲間
   ④ 計算への受けわたし：型のボタン＝画面の型そのまま、積んだあと＝ランク、持ち物ボタン＝持ち物だけ入れかえ
   ⑤ 幅320/390/1280×明暗：はみ出しなし・明るさの比4.5以上・押す所44px以上（文の中のリンクは24px以上）・文字12px以上・エラーなし。1280は右の列に目次と札の説明
   ⑥ 中身が入ったあとに画面がずれない（CLS 0.1 未満。サイト全体の起動のずれは数えない） */
import {chromium} from 'playwright';
import {fileURLToPath} from 'url';import path from 'path';
const dist=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','dist');
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('NG',m)}};
const open=async(no,W,th,fmt)=>{const pg=await b.newPage({viewport:{width:W,height:W===320?640:W<700?844:900},locale:'ja-JP',colorScheme:th,isMobile:W<700,hasTouch:W<700});
  const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
  await pg.addInitScript(([th,f])=>{localStorage.setItem('pctoolsguide','1');localStorage.setItem('pchowto','{"all":1}');localStorage.setItem('pcdxdir','s');localStorage.setItem('pctheme',th);if(f)localStorage.setItem('pcfmt',f);
    window.__ls=[];window.__t0=0;
    new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__ls.push([e.startTime,e.value])}).observe({type:'layout-shift',buffered:true});
    new MutationObserver(()=>{if(!window.__t0&&document.querySelector('#view .dxd-h'))window.__t0=performance.now()}).observe(document,{childList:true,subtree:true})},[th,fmt||'']);
  await pg.route(/^https?:/,r=>r.abort());await pg.goto('file://'+dist+'/index.html#/p/'+no);
  await pg.waitForSelector('#ovpanel .ds-x',{timeout:20000}).catch(()=>{});await pg.waitForTimeout(500);return {pg,errs}};
const PAGES=['445','10058','10309','184','279'];
const ARCH={'445':'attacker','10058':'setup','10309':'attacker','184':'setup','279':'weather'};
/* ①〜③ 中身 */
for(const no of PAGES)for(const fmt of ['single','double']){
  const {pg,errs}=await open(no,390,'light',fmt);
  const r=await pg.evaluate(()=>{const X=document.querySelector('#ovpanel .ds-x');if(!X)return null;
    const M=dxuCur(),A=dsArch(M),H=document.getElementById('ds-hero');
    const secs=[...X.querySelectorAll(':scope section[id], :scope > div[id]')].map(e=>e.id);
    const pts=[...H.querySelectorAll('.ds-pl a')].map(a=>({h:a.getAttribute('href'),ev:(a.querySelector('.ds-ev')||{}).dataset?a.querySelector('.ds-ev').dataset.ev:null,t:a.querySelector('.ds-ptt').textContent}));
    const heads=[...X.querySelectorAll('.ds-hh')].map(h=>({t:h.querySelector('h2').textContent,n:h.querySelectorAll('.ds-ev').length}));
    const evOk=[...X.querySelectorAll('.ds-ev')].every(e=>DS_EV[e.dataset.ev]&&e.textContent.trim()===DS_EV[e.dataset.ev][0]);
    const out={arch:X.dataset.arch,k:A.k,side:dsSide(M.sv),head:H.querySelector('.ds-head').textContent,heroTxt:H.innerText,
      pts,heads,evOk,secs,order:(DS_ORDER[A.k]||[]).map(k=>DS_TOC[k][0]),
      heroY:H.getBoundingClientRect().top,buildY:(document.getElementById('ds-build')||{getBoundingClientRect:()=>({top:-1})}).getBoundingClientRect().top,
      past:(document.getElementById('ds-past')||{}).innerText||'',targets:pts.every(p=>!p.h||document.querySelector(p.h)),txt:X.innerText};
    const dec=document.getElementById('ds-dec');out.decTitle=dec?dec.querySelector('h2').textContent:'';
    if(A.k==='attacker'&&M.row&&!M.p.base){const L=M.row.it.filter(([k,v])=>v>=10&&ITEM_GUIDE[k]).slice(0,2);
      const tbl=dec&&dec.querySelector('.ds-cmp');
      out.item={want:L.map(([k,v])=>({n:ITEMN[k],p:dxuPct(v),sp:k==='choicescarf'?Math.floor(M.spe*1.5):M.spe})).map(c=>({...c,f:M.mu.filter(x=>x.ospe>c.sp).length})),
        cols:tbl?[...tbl.querySelectorAll('thead th')].slice(1).map(th=>th.childNodes[0].textContent):[],
        rows:tbl?[...tbl.querySelectorAll('tbody tr')].map(tr=>[...tr.querySelectorAll('td')].map(td=>td.innerText.replace(/\s+/g,''))):[]}}
    if(A.k==='setup'&&dec&&dec.querySelector('.ds-flow')){const k=DS_STK[A.su.k],hp=A.ab==='huge-power'||A.ab==='pure-power',base=M.st[k],two=hp&&k===1?base*2:base;
      out.flow={want:[base,...(hp&&k===1?[two]:[]),Math.floor(two*dsMul(A.su.st))],got:[...dec.querySelectorAll('.ds-flow:not(.ds-flow-hp) .ds-num')].map(e=>+e.textContent),
        hp:A.su.id===187?[M.st[0],M.st[0]-Math.floor(M.st[0]/2)]:null,hpGot:[...dec.querySelectorAll('.ds-flow-hp .ds-num')].map(e=>+e.textContent),st:A.su.st}}
    if(A.k==='weather'){const gain=WX_GAIN[A.w]||[];out.wx={w:A.w,chips:[...dec.querySelectorAll('.ds-chips a')].map(a=>{const q=byNo[+a.getAttribute('href').split('/').pop()];const abs=q.base?[q.ab]:(ABD[q.no]||[]).map(x=>x[0]);const reg=bgReg(q.base?byNo[q.base]:q);return abs.some(x=>gain.includes(x))&&reg&&reg.st==='ok'}),
      mates:[...dec.querySelectorAll('.ds-mates a')].map(a=>+a.getAttribute('href').split('/').pop()),tm:(M.row&&M.row.tm||[]).slice(0,6).map(([id])=>kdIdNo(M.f,id)).filter(Boolean)}}
    return out});
  const k=`${no} ${fmt}`;
  ok(r,`${k}：概要が出る`);if(!r)continue;
  ok(r.k===r.arch&&(r.k===ARCH[no]||(no==='10058'&&fmt==='double'&&r.k==='attacker')),`${k}：役わり（${r.k}）`);
  if(no==='10309')ok(r.side===3&&/特攻/.test(r.head)&&!/物理/.test(r.heroTxt),`${k}：特殊で攻める型は「特攻」で書く（${r.head}）`);
  ok(r.heroY>=0&&r.buildY>r.heroY,`${k}：ひとこと・強みが型より上`);
  ok(!/\d+位|使用率/.test(r.heroTxt),`${k}：最初の部分に使用率の順位を出さない`);
  ok(r.pts.length>=3&&r.pts.every(p=>p.ev),`${k}：強み・気をつけることのすべてに根拠の札（${r.pts.length}）`);
  ok(r.targets,`${k}：強み・気をつけることの押した先がページの中にある`);
  ok(r.heads.length>=5&&r.heads.every(h=>h.n>=1),`${k}：見出しに根拠の札 ${r.heads.filter(h=>!h.n).map(h=>h.t).join(',')}`);
  ok(r.evOk,`${k}：札の文字は4種類の名前だけ`);
  const want=r.order.filter(id=>r.secs.includes(id));
  ok(want.length>=6&&want.every((id,i)=>i===0||r.secs.indexOf(id)>r.secs.indexOf(want[i-1])),`${k}：役わりごとの並び（${r.secs.join(',')}）`);
  ok(/M[-‑]C/.test(r.past)&&/2026年10月/.test(r.past),`${k}：使用データは「過去の集計」の段に、いつの集計かつき`);
  if(no==='10058'||no==='10309')ok(r.decTitle==='どの姿にするか',`${k}：メガの姿のページは姿の比べ（${r.decTitle}）`);
  if(r.item){ok(r.item.cols.length===2&&r.item.cols.every((c,i)=>c===r.item.want[i].n),`${k}：持ち物の比べ＝集計の上位2つ（${r.item.cols}）`);
    ok(r.item.rows[0].every((c,i)=>c===r.item.want[i].p),`${k}：持ち物の割合が集計と同じ（${r.item.rows[0]}）`);
    ok(r.item.rows[2].every((c,i)=>c===String(r.item.want[i].sp)),`${k}：素早さ（スカーフは1.5倍）（${r.item.rows[2]}）`);
    ok(r.item.rows[3].every((c,i)=>c.startsWith(r.item.want[i].f+'匹')),`${k}：先に動かれる数を数え直して同じ（${r.item.rows[3]}）`)}
  if(r.flow){ok(JSON.stringify(r.flow.want)===JSON.stringify(r.flow.got),`${k}：積んだあとの実数値（${r.flow.got}/${r.flow.want}）`);
    if(r.flow.hp)ok(JSON.stringify(r.flow.hp)===JSON.stringify(r.flow.hpGot),`${k}：はらだいこのHP（${r.flow.hpGot}）`)}
  if(r.wx){ok(r.wx.chips.length>0&&r.wx.chips.every(Boolean),`${k}：天気で得をする特性を持ち、いまのレギュレーションで使えるポケモンだけ（${r.wx.chips.length}）`);
    ok(r.wx.mates.every((x,i)=>x===r.wx.tm[i]),`${k}：一緒に使われた仲間は集計の順（${r.wx.mates}）`)}
  ok(!errs.length,`${k}：エラーなし ${errs.join('|').slice(0,200)}`);
  await pg.close();
}
/* ④ 計算への受けわたし */
{
  const {pg,errs}=await open('445',390,'dark');
  const go=async no=>{await pg.goto('file://'+dist+'/index.html#/p/'+no);await pg.waitForSelector('#ovpanel .ds-x',{timeout:20000});await pg.waitForTimeout(300)};
  const got=()=>pg.evaluate(()=>({h:location.hash,item:CS.a.item,ab:CS.a.ab,sp:CS.a.sp.join('.'),up:CS.a.up,dn:CS.a.dn,mv:CS.a.moves.map(m=>m.n).join(','),src:CS.a.src,stg:JSON.stringify(CS.a.stg||{})}));
  for(const no of PAGES){
    await go(no);
    const want=await pg.evaluate(()=>{const M=dxuCur(),c=savedToCalc(M.base,M.sv);return {item:c.item||'',ab:c.ab||'',sp:M.sv.sp.join('.'),up:M.sv.up,dn:M.sv.dn,mv:c.moves.filter(m=>!m.prot&&m.pow>0).map(m=>m.n).join(',')}});
    await pg.evaluate(()=>document.querySelector('#ds-build .du-btn').click());await pg.waitForTimeout(400);
    const a=await got();
    ok(a.h==='#/calc'&&a.item===want.item&&a.ab===want.ab&&a.sp===want.sp&&a.up===want.up&&a.dn===want.dn&&a.mv===want.mv&&a.src==='guide',`${no}：型をそのまま計算へ ${JSON.stringify(a)} / ${JSON.stringify(want)}`);
    ok(!/[1-6]/.test(a.stg),`${no}：型のボタンはランクを上げない（${a.stg}）`);
    await pg.goBack();await pg.waitForSelector('#ovpanel .ds-x',{timeout:20000});await pg.waitForTimeout(300);
    ok(await pg.evaluate(()=>document.querySelector('#seg [aria-selected=true]').textContent.trim()==='概要'),`${no}：計算から戻ると概要`);
    const su=await pg.evaluate(()=>{const A=dsArch(dxuCur());return A.k==='setup'?{k:A.su.k,st:A.su.st}:null});
    if(su){await pg.evaluate(()=>document.querySelector('#ovpanel [data-dscalc=setup]').click());await pg.waitForTimeout(400);
      const s=await got();const g=JSON.parse(s.stg);
      ok(s.h==='#/calc'&&g[su.k]===su.st&&s.item===want.item&&s.mv===want.mv&&s.sp===want.sp,`${no}：積んだあと（${su.k}+${su.st}）で計算へ ${JSON.stringify(s)}`);
      await pg.goBack();await pg.waitForSelector('#ovpanel .ds-x',{timeout:20000});await pg.waitForTimeout(300)}
    const its=await pg.evaluate(()=>[...document.querySelectorAll('#ds-dec [data-dscalc^="item:"]')].map(x=>x.dataset.dscalc.slice(5)));
    for(const it of its){await pg.evaluate(k=>document.querySelector(`#ds-dec [data-dscalc="item:${k}"]`).click(),it);await pg.waitForTimeout(400);
      const s=await got();ok(s.h==='#/calc'&&s.item===it&&s.mv===want.mv&&s.sp===want.sp&&s.up===want.up&&s.ab===want.ab,`${no}：持ち物（${it}）だけ入れかえて計算へ ${JSON.stringify(s)}`);
      await pg.goBack();await pg.waitForSelector('#ovpanel .ds-x',{timeout:20000});await pg.waitForTimeout(300)}
  }
  ok(!errs.length,`受けわたし：エラーなし ${errs.join('|').slice(0,200)}`);await pg.close();
}
/* ⑤⑥ 見た目の決まり・ずれ */
for(const no of PAGES)for(const W of [320,390,1280])for(const th of ['dark','light']){
  const {pg,errs}=await open(no,W,th);
  const m=await pg.evaluate(()=>{
    const X=document.querySelector('#ovpanel .ds-x'),H=document.querySelector('#view .dxd-h'),vr=document.getElementById('view').getBoundingClientRect();
    const lum=c=>{const a=c.match(/[\d.]+/g);if(!a)return null;const [r,g,b]=a.slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return {L:.2126*r+.7152*g+.0722*b,a:a[3]===undefined?1:+a[3]}};
    const bgOf=el=>{for(let e=el;e;e=e.parentElement){const cs=getComputedStyle(e);if(cs.backgroundImage!=='none'&&e!==document.body)return null;const l=lum(cs.backgroundColor);if(l&&l.a>.85)return l.L}return lum(getComputedStyle(document.body).backgroundColor).L};
    const low=[],small=[],out=[],tiny=[],inl=[];
    for(const el of [...H.querySelectorAll('*'),...X.querySelectorAll('*')]){
      if(el.closest('details:not([open])')&&!el.closest('summary'))continue;if(el.closest('.du-rest0,svg'))continue;
      const R=el.getBoundingClientRect();if(!R.width||!R.height)continue;
      if(R.right>vr.right+1||R.left<vr.left-1)out.push(el.className||el.tagName);
      if(![...el.childNodes].some(t=>t.nodeType===3&&t.textContent.trim()))continue;
      const cs=getComputedStyle(el);if(cs.visibility==='hidden'||+cs.opacity<.5)continue;
      const bg=bgOf(el);const fs=parseFloat(cs.fontSize);if(fs<12)tiny.push(el.textContent.trim().slice(0,10)+':'+fs);
      if(bg==null)continue;/* 色の帯（グラデーション）の上の文字は目で確かめる */
      const f=lum(cs.color).L,cr=(Math.max(f,bg)+.05)/(Math.min(f,bg)+.05);
      if(cr<4.5)low.push(el.textContent.trim().slice(0,14)+':'+cr.toFixed(2))}
    for(const el of [...X.querySelectorAll('a,button,summary'),...H.querySelectorAll('a,button')]){if(el.closest('details:not([open])')&&!el.matches('summary'))continue;if(el.closest('.du-rest0'))continue;
      const R=el.getBoundingClientRect();if(!R.width)continue;
      const inline=!!el.closest('.du-fn,.du-src,.du-srcl2,.du-warn,.ds-basis,p');
      if(inline){if(R.height<23.5&&el.closest('.ds-basis'))inl.push(el.textContent.trim().slice(0,12)+':'+Math.round(R.height));continue}
      if(R.height<43.5||R.width<43.5)small.push((el.textContent||el.getAttribute('aria-label')||'').trim().slice(0,12)+':'+Math.round(R.width)+'x'+Math.round(R.height))}
    const toc=document.getElementById('ds-toc'),tools=document.getElementById('pcs-tools');
    const shift=window.__ls.filter(([t])=>t>window.__t0+50).reduce((a,[,v])=>a+v,0);
    return {sw:document.documentElement.scrollWidth,iw:innerWidth,low,small,out,tiny,inl,shift,
      toc:!!toc&&toc.getBoundingClientRect().width>0,tocN:toc?toc.querySelectorAll('a').length:0,leg:toc?toc.querySelectorAll('.ds-leg li').length:0,tools:tools?tools.getBoundingClientRect().height:0,
      tocDead:toc?[...toc.querySelectorAll('a')].filter(a=>!document.querySelector(a.getAttribute('href'))).length:0};
  });
  const k=`${no} ${W} ${th}`;
  ok(m.sw<=m.iw,`${k}：はみ出しなし（${m.sw}）`);ok(!m.out.length,`${k}：中身が画面の外に出ない ${m.out.slice(0,4).join(',')}`);
  ok(!m.low.length,`${k}：明るさの比4.5以上 ${m.low.slice(0,4).join(' ')}`);
  ok(!m.small.length,`${k}：押す所44px以上 ${m.small.slice(0,4).join(' ')}`);
  ok(!m.inl.length,`${k}：文の中のリンクも24px以上 ${m.inl.join(' ')}`);
  ok(!m.tiny.length,`${k}：文字12px以上 ${m.tiny.slice(0,4).join(' ')}`);
  ok(m.shift<0.1,`${k}：中身が入ったあとに画面がずれない（${m.shift.toFixed(3)}）`);
  if(W===1280){ok(m.toc&&m.tocN>=6&&!m.tocDead,`${k}：右の列に目次（${m.tocN}・切れたリンク${m.tocDead}）`);ok(m.leg===4,`${k}：右の列に根拠の札の説明4つ（${m.leg}）`);ok(m.tools===0,`${k}：右の列に「すぐ使う」を重ねない`)}
  ok(!errs.length,`${k}：エラーなし ${errs.join('|').slice(0,200)}`);
  await pg.close();
}
/* ほかの案に影響しない：?dxdir=u のページに案Sの部品が出ない */
{
  const pg=await b.newPage({viewport:{width:1280,height:900},locale:'ja-JP'});
  await pg.addInitScript(()=>{localStorage.setItem('pctoolsguide','1');localStorage.setItem('pchowto','{"all":1}');localStorage.setItem('pcdxdir','u')});
  await pg.route(/^https?:/,r=>r.abort());await pg.goto('file://'+dist+'/index.html#/p/445');await pg.waitForSelector('#ovpanel .du-x',{timeout:20000});await pg.waitForTimeout(400);
  const u=await pg.evaluate(()=>({s:!!document.querySelector('.ds-x,#ds-toc'),utoc:!!document.getElementById('du-toc'),tools:document.getElementById('pcs-tools').getBoundingClientRect().height}));
  ok(!u.s&&u.utoc&&u.tools>0,`案U はそのまま（${JSON.stringify(u)}）`);await pg.close();
}
await b.close();
console.log(`dexsys: ${n-fail}/${n} OK`);if(fail)process.exit(1);
