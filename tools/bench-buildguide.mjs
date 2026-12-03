/* 図鑑の「型・育成」の作業ベンチマーク（2026/12/03 Phase 1）。
   同じ作業を、前の版（基準）と新しい版で同じ手順の決まりで行い、タップ数・スクロール画面数・入れ直す項目・正しくできたかを数える。
   使い方：node tools/bench-buildguide.mjs <dist のフォルダ> [名前]   （CHROMIUM=/opt/pw-browsers/chromium）
   時間はブラウザの自動操作の時間ではなく、操作の回数から見積もる（タップ1.1秒・1画面のスクロール0.9秒・名前を打つ2.5秒・1項目の入れ直し4秒）。
   本物の人の時間ではない（iPhone と人での確かめは別）。 */
import {chromium} from 'playwright';
import path from 'path';
const dist=path.resolve(process.argv[2]||'dist'),label=process.argv[3]||path.basename(dist);
const W=+(process.env.BW||390),H=+(process.env.BH||844);
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
const ctx=await b.newContext({locale:'ja-JP',viewport:{width:W,height:H},hasTouch:true,isMobile:W<700,colorScheme:'dark'});
const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.route(/^https?:/,r=>r.abort());
await pg.goto('file://'+dist+'/index.html');await pg.waitForTimeout(700);
await pg.evaluate(()=>{try{localStorage.setItem('pchowto','{"all":1}')}catch(e){}});
const T={tap:1.1,scroll:0.9,type:2.5,field:4};
const est=r=>+(r.taps*T.tap+r.scrolls*T.scroll+r.typed*T.type+(r.reentry||0)*T.field).toFixed(1);
const sleep=ms=>pg.waitForTimeout(ms);
/* 画面の中（下のメニューより上）に見えているか */
const visible=async(re)=>pg.evaluate(src=>{const re=new RegExp(src);const bar=document.querySelector('.tabbar');const bot=bar&&bar.getBoundingClientRect().height?bar.getBoundingClientRect().top:innerHeight;
  const w=document.createTreeWalker(document.getElementById('view')||document.body,NodeFilter.SHOW_TEXT);let n;
  while(n=w.nextNode()){if(!re.test(n.textContent))continue;const el=n.parentElement;if(el.closest('[hidden]')||el.closest('details:not([open])>:not(summary)'))continue;const r=el.getBoundingClientRect();if(r.height&&r.top>=0&&r.bottom<=bot)return true}return false},re.source);
const scr=async()=>pg.evaluate(()=>{const s=(typeof SCROLLER!=='undefined'&&SCROLLER)||document.body;s.scrollBy?s.scrollBy(0,innerHeight*0.8):scrollBy(0,innerHeight*0.8)});
/* ボタンまでのスクロール回数（0.8画面ずつ） */
const reach=async sel=>pg.evaluate(([sel,H])=>{const e=document.querySelector(sel);if(!e)return -1;const bar=document.querySelector('.tabbar');const bot=bar&&bar.getBoundingClientRect().height?bar.getBoundingClientRect().top:innerHeight;const r=e.getBoundingClientRect();return r.bottom<=bot?0:Math.ceil((r.bottom-bot)/(H*0.8))},[sel,H]);
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
async function reset(){await pg.evaluate(()=>{team.length=0;saveTeam();CS=null;dq={q:'',type:'',sort:'no',role:''};try{sessionStorage.clear()}catch(e){}});await pg.evaluate(()=>{location.hash='#/'});await sleep(400)}
/* 1. 型と持ち物を見つける（図鑑で名前を打つ→ポケモン→必要なら型のタブ→スクロール） */
async function findTask(no,want){
  await reset();const r={taps:1,scrolls:0,typed:1,wrong:0};
  await pg.evaluate(()=>{location.hash='#/dex'});await sleep(400);
  const base=await pg.evaluate(no=>byNo[no].base||no,no);
  await pg.fill('#dq',await pg.evaluate(no=>byNo[no].n,base));await sleep(250);
  await pg.click(`#dl a[href="#/p/${base}"]`);r.taps++;await sleep(700);
  if(base!==no){await pg.click(`.fam-pills a[href="#/p/${no}"]`);r.taps++;await sleep(800)}
  for(let k=0;k<14;k++){
    if(await visible(want))return {...r,ok:true};
    const tab=await pg.$('#seg [data-i="4"][aria-selected="false"]');
    if(tab){await tab.click();r.taps++;await sleep(900);continue}
    await scr();r.scrolls++;await sleep(250);
  }
  return {...r,ok:false};
}
/* 新しい版：おすすめの型の行（タブの上）を押すと型のカードが開く */
async function openCard(r){if(!(await pg.$('[data-bgcalc]'))&&(await pg.$('[data-bgpeek]'))){await pg.click('[data-bgpeek]');r.taps++;await sleep(800)}}
async function sets(no){return pg.evaluate(no=>{const p=byNo[no];const g=monGuide(p,{parts:true});return g.sets.filter(s=>(s.fmt||'single')==='single').map(s=>({title:s.title,item:ITEMN[s.item]||s.item,why:s.why,ab:s.ab,it:s.item,mv:s.moves,sp:s.sp,up:s.up,dn:s.dn}))},no)}
/* 3. この型で計算：画面に「この型で計算」があれば押す。無ければ、ツールから計算を開き、ポケモンを選び、違う項目を入れ直す（数える） */
async function calcTask(no,s0){
  const r={taps:0,scrolls:0,typed:0,wrong:0,reentry:0};
  await openCard(r);
  const btn=await pg.$('[data-bgcalc]');
  if(btn){r.scrolls+=await reach('[data-bgcalc]');await btn.scrollIntoViewIfNeeded();await btn.click();r.taps++;await sleep(800);
    const got=await pg.evaluate(()=>({no:CS.a.no,form:CS.a.form,item:CS.a.item,ab:CS.a.ab,mv:CS.a.moves.map(m=>m.id),sp:CS.a.sp,up:CS.a.up,dn:CS.a.dn,hash:location.hash,lab:document.querySelector('.cv-src')&&document.querySelector('.cv-src').textContent}));
    const atk=s0.mv.filter(id=>got.mv.includes(id)||!(1));
    const same=got.item===s0.it&&got.ab===s0.ab&&JSON.stringify(got.sp)===JSON.stringify(s0.sp)&&got.up===s0.up&&got.dn===s0.dn&&got.hash==='#/calc';
    return {...r,ok:same,got,handoff:true}}
  /* 基準：ツール→ダメージ計算（2タップ）・攻撃側を選ぶ（タップ・名前・タップ）→ 型と違う項目を入れ直す */
  r.taps+=2+2;r.typed+=1;
  const d=await pg.evaluate(([no,s])=>{CS=null;calcInit();CS.a=calcX(no);const X=CS.a;let n=0;
    if(X.item!==s.it)n++;if(X.ab!==s.ab)n++;if(X.up!==s.up||X.dn!==s.dn)n++;if(JSON.stringify(X.sp)!==JSON.stringify(s.sp))n++;
    const have=X.moves.map(m=>m.id);s.mv.forEach(id=>{if(MV[id]&&!have.includes(id))n++});return n},[no,s0]);
  r.reentry=d;r.taps+=d*2;return {...r,ok:d===0,handoff:false};
}
/* 4. パーティに追加：「この型を/パーティに」のボタンを押す（確かめの画面が出たら「追加」側を押す） */
async function partyTask(no,s0,baseNo){
  const r={taps:0,scrolls:0,typed:0,wrong:0};
  await openCard(r);
  const sel=(await pg.$('[data-bgparty]'))?'[data-bgparty]':'#bdpanel [data-useset]';
  const btn=await pg.$(sel);if(!btn)return {...r,ok:false,why:'no button'};
  r.scrolls+=await reach(sel);await btn.scrollIntoViewIfNeeded();await btn.click();r.taps++;await sleep(500);
  if(await pg.$('.xc.on .xc-ok')){await pg.click('.xc.on .xc-ok');r.taps++;await sleep(400)}
  const t=await pg.evaluate(no=>{const x=team.find(t=>t.no===no);return x&&x.set?{it:x.set.it&&x.set.it.k,ab:x.set.ab&&x.set.ab.k,mv:x.set.mv.map(m=>m.id),sp:x.set.sp,up:x.set.up,dn:x.set.dn}:null},baseNo);
  const ok=!!t&&t.it===s0.it&&t.ab===s0.ab&&JSON.stringify(t.mv)===JSON.stringify(s0.mv)&&JSON.stringify(t.sp)===JSON.stringify(s0.sp)&&t.up===s0.up&&t.dn===s0.dn;
  return {...r,ok,saved:t};
}
const out={label,viewport:`${W}x${H}`,tasks:[]};
for(const no of [445,10058,6]){
  const ss=await sets(no);const s0=ss[0];const nm=await pg.evaluate(no=>byNo[no].n,no);const baseName=await pg.evaluate(no=>byNo[byNo[no].base||no].n,no);
  const f1=await findTask(no,new RegExp(esc(s0.item)));
  const f1b=await (async()=>{const v=await visible(new RegExp(esc(s0.title)));return v})();
  out.tasks.push({task:'型と持ち物を見つける',mon:nm,...f1,titleToo:f1b,sec:est(f1)});
  const f2=await findTask(no,new RegExp(esc(s0.why.slice(0,14))));
  out.tasks.push({task:'戦い方を読む',mon:nm,...f2,sec:est(f2)});
  /* 計算：見つけた画面から */
  await findTask(no,new RegExp(esc(s0.item)));
  const c=await calcTask(no,s0);out.tasks.push({task:'この型で計算',mon:nm,...c,sec:est(c)});
  /* 戻る：型のタブと型・位置に戻るか、その先で図鑑の検索の条件が残るか */
  if(c.handoff){await pg.goBack();await sleep(900);
    const back=await pg.evaluate(()=>({hash:location.hash,tab:(document.querySelector('#seg [aria-selected="true"]')||{}).dataset?.i,sel:document.querySelector('.bg-chip[aria-pressed="true"]')?.dataset.bgi}));
    await pg.goBack();await sleep(700);
    const list=await pg.evaluate(()=>({hash:location.hash,q:(document.getElementById('dq')||{}).value}));
    out.tasks.push({task:'戻る（計算→型→図鑑）',mon:nm,ok:back.tab==='4'&&back.hash===`#/p/${no}`&&list.q===baseName,back,list})}
  else out.tasks.push({task:'戻る（計算→型→図鑑）',mon:nm,ok:null,why:'計算へ渡す道がない'});
  await findTask(no,new RegExp(esc(s0.item)));
  const baseNo=await pg.evaluate(no=>byNo[no].base||no,no);
  const pt=await partyTask(no,s0,baseNo);out.tasks.push({task:'パーティに追加',mon:nm,...pt,sec:est(pt)});
}
out.errors=errs;
console.log(JSON.stringify(out,null,1));
await b.close();
