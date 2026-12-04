/* ===================== 型ガイド（2026/12/03 Phase 1「図鑑の型・育成と、計算・パーティへの受けわたし」） =====================
   図鑑のページの「型・育成」タブを、1つの型ずつ見る形（型の切りかえの札＋1枚のカード）にした。
   カードの順番＝型の名前 → 持ち物 → 戦い方 → 技 → 特性・性格・能力ポイント → 使える形式・レギュレーション → 「この型で計算」「パーティに追加」。
   中身（型の作り方・説明の文・入れ替え候補など）は今までの monGuide(p,{parts:true}) をそのまま使う。新しい判定は作らない。
   ・この型で計算＝ダメージ計算の攻撃側に、姿・持ち物・特性・性格・能力ポイント・技をそのまま入れて開く（CS.a.src='guide'）。
     形式の切りかえ・集計の読み込みでも入れかえない（calcRe）。計算の画面で変えても、図鑑の型・保存した育成は変わらない。
   ・パーティに追加＝toSaved で同じ型を写す。同じポケモンの育成を置きかえる・持ち物が重なる・メガストーンが3匹以上になるときは先に確かめる。
     6匹そろっていれば入れない（だまって入れかえない）。
   ・保存した育成（3つのパーティ）にこの姿の育成があれば、いちばん上に「あなたの育成」として出す（計算は保存した育成のまま。書きかえない）。
   ・計算から戻る（ブラウザの戻る・左上の←）と、同じ形式・同じ型・同じ位置に戻る（BG_RET）。図鑑の一覧の検索の条件は 08-dex.js が覚える。 */
const BG={sel:{}};          /* ページ（番号）と形式ごとに選んでいる型の位置 */
let BG_RET=null;            /* 計算へ移る前の場所 {no,fmt,key,at} */
const bgKey=(no,f)=>no+':'+f;
const bgMvTy=id=>(typeof MV!=='undefined'&&MV[id]&&MV[id][1])||(typeof MVU!=='undefined'&&MVU[id]&&MVU[id][0])||'';
const bgIsAtk=id=>!!(typeof MV!=='undefined'&&MV[id]&&MV[id][2]>0);
/* この姿の、保存した育成（3つのパーティ）。メガの姿はそのメガストーンを持つ育成だけ */
function bgMine(p){
  if(typeof calcMyBuilds!=='function')return [];
  const no=p.base||p.no;
  return calcMyBuilds().filter(b=>b.no===no&&calcMyForm(b).no===p.no).map(b=>({kind:'mine',ref:{t:b.t,i:b.i,no},saved:b.set,
    title:L('あなたの育成','Your set'),team:teamName(b.t)}));
}
/* 表示に使う形（保存した形 saved に、そろえた名前を足す） */
function bgEntries(p,g,f){
  const ex=[],sets=(g&&g.sets)||[];
  bgMine(p).forEach(e=>ex.push(e));
  sets.forEach((s,gi)=>{if((s.fmt||'single')!==f)return;
    ex.push({kind:s.live?'live':s.usage?'usage':'calc',s,gi,saved:{...toSaved(s),src:'copy'},title:s.title,why:s.why,rec:!!s.rec})});
  /* 同じ種類の中では、おすすめを先に（実際の使用データ → 利用者の集計 → 計算の提案 の順は保つ） */
  const ord={mine:0,live:1,usage:2,calc:3};
  return ex.map((e,i)=>[e,i]).sort((a,b)=>(ord[a[0].kind]-ord[b[0].kind])||((b[0].rec?1:0)-(a[0].rec?1:0))||(a[1]-b[1])).map(x=>x[0]);
}
const BG_SRC={mine:['あなたの育成','gsm-mine'],live:['ランクバトルの集計','gsm-ext'],usage:['Game Kid/s 利用者の集計','gsm-site'],calc:['当サイトの計算による提案','gsm-calc']};
const BG_SRC_NOTE={mine:'パーティに保存した育成です。ここから計算しても、保存した育成は変わりません。',
  live:'集計の持ち物・技・特性・性格・能力ポイントの割合を、それぞれ多い順に組み合わせた型です。実在の1人の型と同じとは限りません。',
  usage:'当サイトの利用者が保存した育成から作った型です（3人以上）。',
  calc:'種族値・覚える技・特性から計算で組んだ提案です。実際によく使われている型とは限りません。'};
/* 使えるか（いまのレギュレーション）：公式の一覧で確かめたかどうか。メガストーンは別に確かめる */
function bgReg(p,item){
  if(typeof mvpLegal!=='function'||typeof MVP_CURRENT==='undefined')return{st:'un',t:'レギュレーションは未確認',s:'未確認'};
  const base=p.base?byNo[p.base]:p,lg=mvpLegal(base.no),reg=MVP_CURRENT.reg;
  if(lg.st==='illegal')return{st:'ng',t:`${reg}の参加一覧にありません`,s:`${reg} 対象外`};
  if(lg.st!=='ok')return{st:'un',t:`${reg}で使えるかは未確認です`,s:`${reg} 未確認`};
  if(item&&megaOf(base.no,item)&&typeof mvpStoneSt==='function'&&mvpStoneSt(item,base.no)!=='ok')return{st:'un',t:`ポケモンは${reg}の参加一覧で確認済み。${ITEMN[item]||item}が使えるかは未確認です`,s:`${reg} メガストーン未確認`};
  return{st:'ok',t:`${reg}の参加一覧で確認済み`,d:`${MVP_CURRENT.fetched} 取得`,s:`${reg} 使用可`};
}
const bgSpTxt=sp=>(sp||[]).map((v,i)=>v?`${SN[i]}${v}`:'').filter(Boolean).join('・')||'—';
function bgCardHTML(p,e,k,n,f){
  const sv=e.saved||{},it=sv.it&&sv.it.k,ab=sv.ab&&sv.ab.k,mv=(sv.mv||[]).filter(m=>m&&m.id);
  const q=it&&megaOf(p.base||p.no,it)||p,nat=natName(sv.up,sv.dn),reg=bgReg(p,it);
  const st=sv.sp?calcStats(q,sv.sp,sv.up,sv.dn):null,tot=(sv.sp||[]).reduce((a,b)=>a+b,0);
  const [srcT,srcC]=BG_SRC[e.kind];
  const mvHTML=mv.length?mv.map(m=>{const ty=bgMvTy(m.id);return `<a class="bg-mv" href="#/move/${m.id}" style="--tc:${COL[ty]||'var(--line2)'}">${ty?ticon(ty,14,'bg-mvi'):''}<span class="bg-mvn">${esc(mName(m.id)||m.n)}</span><small>${ty?esc(ty):''}${bgIsAtk(m.id)?'':`${ty?'・':''}変化`}</small></a>`}).join('')
    :'<p class="bg-miss">技はまだ登録されていません。</p>';
  const why=e.kind==='mine'?'':(e.why||'');
  return `<article class="gset bg-card" id="bg-card" tabindex="-1" data-bgk="${k}" aria-labelledby="bg-t">
    <div class="gset-meta bg-meta"><span class="gsm-f">${f==='double'?'ダブル':'シングル'}</span><span class="gsm-v ${srcC}">${srcT}${e.kind==='mine'?`（${esc(e.team)}）`:''}</span><span class="bg-rg bg-reg-${reg.st}">${esc(reg.s)}</span>${n>1?`<span class="bg-n">${k+1}/${n}</span>`:''}</div>
    <h3 class="bg-t" id="bg-t">${esc(e.title)}${e.rec?'<span class="atag">おすすめ</span>':''}</h3>
    <div class="bg-item"><span class="bg-lab">持ち物</span>${it?`<a class="bg-itn" href="#/item/${esc(it)}">${esc(ITEMN[it]||sv.it.n||it)}</a>${megaOf(p.base||p.no,it)?`<span class="bg-mega">メガシンカする</span>`:''}`:'<span class="bg-miss">持ち物はまだ決まっていません</span>'}</div>
    <div class="bg-plan"><span class="bg-lab">戦い方</span>${why?`<p>${esc(why)}</p>`:`<p class="bg-miss">${e.kind==='mine'?'この育成の戦い方は、パーティの戦術メモに書けます。':'この型の戦い方の説明はまだありません。'}</p>`}</div>
    <div class="bg-acts">
      <button class="btn btn-p bg-go" data-bgcalc>${SVG(I.calc,17)}この型で計算</button>
      <button class="btn btn-s bg-go" data-bgparty${e.gi!=null?` data-useset="${e.gi}"`:''}>${SVG(I.plus,17)}${e.kind==='mine'?'パーティを開く':'パーティに追加'}</button>
    </div>
    <p class="bg-status" id="bg-status" role="status" aria-live="polite"></p>
    <h4 class="bg-h">技</h4><div class="bg-mvs">${mvHTML}</div>
    <dl class="bg-spec">
      <dt>特性</dt><dd>${ab?`<a href="#/ability/${esc(ab)}">${esc(ABN[ab]||sv.ab.n||ab)}</a>`:'<span class="bg-miss">未登録</span>'}</dd>
      <dt>性格</dt><dd>${nat?esc(nat):'<span class="bg-miss">未登録（補正なしで計算）</span>'}</dd>
      <dt>能力ポイント</dt><dd>${sv.sp?`${esc(bgSpTxt(sv.sp))}<span class="bg-tot">合計${tot}/66</span>`:'<span class="bg-miss">未登録（計算はおすすめの振り方）</span>'}</dd>
      ${st?`<dt>実数値</dt><dd class="bg-stv">${st.map((v,i)=>`<span><em>${SN[i]}</em>${v}</span>`).join('')}</dd>`:''}
      <dt>使えるか</dt><dd><span class="bg-reg bg-reg-${reg.st}">${esc(reg.t)}</span>${reg.d?`<small class="bg-regd">（${esc(reg.d)}）</small>`:''}</dd>
      <dt>姿</dt><dd>${esc(q.n)}</dd>
    </dl>
    <p class="vcap bg-note">${BG_SRC_NOTE[e.kind]}</p>
    ${e.kind==='mine'?'':`<details class="bg-more" data-bgmore><summary>この型の役割・入れ替え候補・苦手な相手</summary><div class="bg-more-in"></div></details>`}
  </article>`;
}
/* 「型・育成」タブ全体 */
function bgHTML(p,g){
  const f=DPF||FMT,list=bgEntries(p,g,f),key=bgKey(p.no,f);
  let k=Math.min(BG.sel[key]||0,Math.max(0,list.length-1));BG.sel[key]=k;
  const other=f==='double'?'single':'double',otherN=bgEntries(p,g,other).length;
  const fmtPills=`<div class="pills dp-fmt bg-fmt" role="group" aria-label="対戦の形式">${[['single','シングル'],['double','ダブル']].map(([kk,l])=>`<button class="pill" data-dpf="${kk}" aria-pressed="${kk===f}">${l}</button>`).join('')}</div>`;
  const chips=list.length>1?`<div class="bg-chips" role="group" aria-label="型を選ぶ">${list.map((e,i)=>{const it=e.saved&&e.saved.it&&e.saved.it.k;
    return `<button class="bg-chip" data-bgi="${i}" aria-pressed="${i===k}"><b>${esc(e.kind==='mine'?`${e.title}・${e.team}`:e.title)}</b><small>${it?esc(ITEMN[it]||it):'持ち物なし'}</small></button>`}).join('')}</div>`:'';
  const empty=`<div class="bg-empty"><p><b>${f==='double'?'ダブル':'シングル'}の型はまだありません。</b></p>
    <p class="note" style="padding:0">${p.base?'メガシンカの姿の型は、元の姿の集計と、メガストーンを持たせた提案から作ります。この姿の提案を作れませんでした。':'集計の上位にいないか、まだ読み込めていません。計算で組んだ提案も作れませんでした。'}</p>
    <div class="btns" style="flex-wrap:wrap;padding:8px 0 0">${otherN?`<button class="btn btn-s" data-dpf="${other}">${other==='double'?'ダブル':'シングル'}の型を見る（${otherN}）</button>`:''}<button class="btn btn-s" data-dpcustom>パーティに入れて自分で決める</button></div></div>`;
  const usage=typeof usageGuideHTML==='function'&&!p.base?usageGuideHTML(p,f,h=>h):'';
  return `<div class="bg-top">${fmtPills}${chips}</div>
    ${list.length?bgCardHTML(p,list[k],k,list.length,f):empty}
    <details class="bg-kinds"><summary>型の出どころについて</summary><p class="note" style="padding:4px 0 0">型は3種類です：<b>ランクバトルの集計</b>（外部の集計を組み合わせた型）・<b>当サイトの計算による提案</b>（種族値・覚える技・特性から計算）・<b>あなたの育成</b>（パーティに保存した育成）。「使える」は、公式のレギュレーションの参加一覧で確かめたかどうかです。</p></details>
    ${g&&g.liveF===f&&g.live?`<div class="dp-bsec"><h3>ランクバトルでの使われ方（${f==='double'?'ダブル':'シングル'}）</h3>${g.live}</div>`:''}${usage?`<div class="dp-bsec">${usage}</div>`:''}
    <div class="dp-bsec"><h3>自分で組む</h3><p class="note" style="padding:0">性格・能力ポイント・持ち物・特性・技4つは、パーティの育成の画面で決めます。実数値は「能力」タブでも試せます。</p>
      <div class="btns" style="flex-wrap:wrap"><button class="btn btn-s" data-dpcustom>パーティに入れて育成を決める</button><button class="btn btn-s" data-dpgo-stats>能力タブで実数値を試す</button></div></div>
    ${g&&g.partners.length?`<div class="dp-bsec"><h3>相性のいい味方の例</h3><p class="note" style="padding:0">${esc(p.n)}の弱点を受けられるか、天気・トリックルームで助け合えるポケモンです（タイプと特性から計算。実際の勝ち負けまでは見ていません）。</p>
      ${g.partners.map(({q,why})=>`<a class="row" href="#/p/${q.no}"><span class="av">${stamp(q)}</span><div class="row-m"><div class="row-t">${nm(q)}</div><div class="row-s">${why.slice(0,2).join('。')}</div></div><span class="chev">${SVG(I.chev,18)}</span></a>`).join('')}</div>`:''}
    ${g?g.axis:''}`;
}
/* ---- この型で計算 ---- */
function bgCalcX(p,e){
  const no=p.base||p.no;
  if(e.kind==='mine'){const X=calcX(no,'mine',{ref:e.ref});return X}
  const c=savedToCalc(no,e.saved);if(!c)return null;
  const q=megaOf(no,c.item)||byNo[no],sv=setToSaved(q,c);
  return{no,src:'guide',ref:null,guide:{label:e.title,kind:e.kind,from:p.no},form:q.mega?q.no:null,ab:c.ab||'',item:c.item||'',sp:[...sv.sp],up:sv.up,dn:sv.dn,
    moves:(c.moves||[]).filter(m=>!m.prot&&m.pow>0),stg:{atk:0,def:0,spa:0,spd:0,spe:0}};
}
function bgToCalc(p,e,f,k){
  const X=bgCalcX(p,e);if(!X){bgStatus('この型は計算に使えませんでした（技のデータが足りません）。','ng');return}
  if(!CS)calcInit();
  CS.a=X;CS.mv=null;CS.hits=0;CS.disgOff=false;
  if(CS.d&&CS.d.no===X.no){const d=X.no===445?149:445;CS.d=calcX(d,'common')}
  if(typeof setupSideChanged==='function')setupSideChanged('a');
  BG_RET={no:p.no,fmt:f,k,at:Date.now()};
  nav('#/calc');
}
/* ---- パーティに追加 ---- */
function bgStatus(t,cls,link){const el=document.getElementById('bg-status');if(!el)return;
  el.className='bg-status'+(cls?' bg-st-'+cls:'');el.innerHTML=esc(t)+(link?` <a href="${link[1]}">${esc(link[0])} ›</a>`:'')}
async function bgToParty(p,e){
  const no=p.base||p.no,name=byNo[no].n,tn=teamName(TEAMS.cur);
  if(e.kind==='mine'){if(e.ref.t!==TEAMS.cur)switchTeam(e.ref.t);nav('#/edit/'+e.ref.i);return}
  const sv={...e.saved,src:'copy'},it=sv.it&&sv.it.k,i=team.findIndex(x=>x.no===no);
  const others=team.filter((x,j)=>j!==i);
  if(i<0&&team.length>=6){bgStatus(`「${tn}」は6匹そろっています。入れかえる匹を外してから追加してください。`,'ng',['パーティを開く','#/team']);return}
  if(i>=0&&team[i].set){
    const cur=team[i].set,same=JSON.stringify([cur.it&&cur.it.k,cur.ab&&cur.ab.k,(cur.mv||[]).map(m=>m&&m.id),cur.sp,cur.up,cur.dn])===JSON.stringify([it,sv.ab&&sv.ab.k,sv.mv.map(m=>m.id),sv.sp,sv.up,sv.dn]);
    if(same){bgStatus(`「${tn}」の${name}は、もうこの型です。`,'ok',['育成を開く','#/edit/'+i]);return}
    if(!(await askConfirm({title:`${name}の育成を置きかえますか？`,text:`いまのパーティ（${tn}）にいる${name}の持ち物・技などが、この型（${e.title}）に置きかわります。元に戻すことはできません。`,ok:'置きかえる',danger:true}))){bgStatus('置きかえをやめました。パーティは変わっていません。','');return}}
  /* 持ち物が重なる（M-D では同じ持ち物は1匹だけ） */
  const dup=it&&others.find(x=>x.set&&x.set.it&&x.set.it.k===it);
  if(dup&&!(await askConfirm({title:'持ち物が重なります',text:`${byNo[dup.no].n}も${ITEMN[it]||it}を持っています。対戦では同じ持ち物は1匹しか持てません。追加したあと、どちらかの持ち物を変えてください。`,ok:'このまま追加',danger:false}))){bgStatus('追加をやめました。パーティは変わっていません。','');return}
  /* メガストーン：パーティに2匹までが目安（対戦でメガシンカできるのは1匹） */
  const stones=others.filter(x=>x.set&&x.set.it&&megaOf(x.no,x.set.it.k)).length;
  if(it&&megaOf(no,it)&&stones>=2&&!(await askConfirm({title:'メガストーンを持つポケモンが3匹になります',text:`対戦でメガシンカできるのは1匹だけです。すでに${stones}匹がメガストーンを持っています。このまま追加しますか？`,ok:'このまま追加',danger:false}))){bgStatus('追加をやめました。パーティは変わっていません。','');return}
  let at=i;
  if(i>=0)team[i].set=sv;
  else{team.push({no,sel:team.filter(x=>x.sel).length<PICK(),set:sv});at=team.length-1}
  saveTeam();
  bgStatus(i>=0?`「${tn}」の${name}をこの型にしました。`:`「${tn}」に追加しました（${team.length}/6）。`,'ok',['育成を開く','#/edit/'+at]);
}
/* ---- つなぐ ---- */
function bgBind(el,p,g){
  const f=DPF||FMT,list=bgEntries(p,g,f),key=bgKey(p.no,f),k=BG.sel[key]||0,e=list[k];
  const redraw=(focus)=>{el.innerHTML=bgHTML(p,g);bgBind(el,p,g);if(focus){const b=el.querySelector(focus);if(b)b.focus({preventScroll:true})}};
  el.querySelectorAll('[data-dpf]').forEach(b=>b.onclick=()=>{DPF=b.dataset.dpf;redraw(`[data-dpf="${DPF}"]`);
    const off=document.getElementById('dp-off');if(off&&off.innerHTML&&typeof dpOffenseHTML==='function')off.innerHTML=dpOffenseHTML(p,g);bgPeekFill(p,g)});
  el.querySelectorAll('[data-bgi]').forEach(b=>b.onclick=()=>{BG.sel[key]=+b.dataset.bgi;redraw(`[data-bgi="${b.dataset.bgi}"]`)});
  /* 札の左右の矢印キーで型を切りかえる */
  const cg=el.querySelector('.bg-chips');if(cg)cg.addEventListener('keydown',ev=>{if(ev.key!=='ArrowRight'&&ev.key!=='ArrowLeft')return;ev.preventDefault();
    const nk=(k+(ev.key==='ArrowRight'?1:-1)+list.length)%list.length;BG.sel[key]=nk;redraw(`[data-bgi="${nk}"]`)});
  const sel=el.querySelector('.bg-chip[aria-pressed="true"]');if(sel&&sel.scrollIntoView)try{sel.scrollIntoView({block:'nearest',inline:'nearest'})}catch(x){}
  if(e){
    const c=el.querySelector('[data-bgcalc]');if(c)c.onclick=()=>bgToCalc(p,e,f,k);
    const a=el.querySelector('[data-bgparty]');if(a)a.onclick=()=>bgToParty(p,e);
    const m=el.querySelector('[data-bgmore]');if(m&&e.gi!=null)m.addEventListener('toggle',()=>{const inn=m.querySelector('.bg-more-in');if(m.open&&!inn.innerHTML)inn.innerHTML=g.setHTML(e.s,e.gi,{body:true})},{once:false});
  }
  el.querySelectorAll('[data-dpcustom]').forEach(c=>c.onclick=()=>dpToParty(p,null));
  const sg=el.querySelector('[data-dpgo-stats]');if(sg)sg.onclick=()=>{const b=document.querySelector('#seg [data-i="1"]');if(b)b.click();const r=document.getElementById('dp-real');if(r)r.scrollIntoView({block:'start'})};
  el.querySelectorAll('[data-axis]').forEach(b=>b.onclick=()=>{const d=AXIS_DATA[b.dataset.axis];if(d)useTeam(d.name,d.list)});
}
/* ---- 図鑑のページの上（タブの上）に、おすすめの型を1行で ---- */
function bgPeekFill(p,g){
  const el=document.getElementById('bg-peek');if(!el)return;if(typeof LANG!=='undefined'&&LANG==='en'){el.innerHTML='';return}
  const f=DPF||FMT,list=bgEntries(p,g,f);
  if(!list.length){el.innerHTML=`<button class="bg-peek bg-peek-none" data-bgpeek><span class="bg-pk-l">型・育成</span><span class="bg-pk-m">${f==='double'?'ダブル':'シングル'}の型はまだありません</span><span class="chev">${SVG(I.chev,16)}</span></button>`}
  else{const e=list.find(x=>x.kind==='mine')||list.find(x=>x.rec)||list[0],it=e.saved&&e.saved.it&&e.saved.it.k;
    el.innerHTML=`<button class="bg-peek" data-bgpeek="${list.indexOf(e)}" aria-label="型・育成を開く：${esc(e.title)}、持ち物 ${esc(it?ITEMN[it]||it:'なし')}">
      <span class="bg-pk-l">${e.kind==='mine'?'あなたの育成':'おすすめの型'}<small>${f==='double'?'ダブル':'シングル'}${list.length>1?`・ほか${list.length-1}`:''}</small></span>
      <span class="bg-pk-m"><b>${esc(e.kind==='mine'?e.team:e.title)}</b><span class="bg-pk-it">${it?esc(ITEMN[it]||it):'持ち物なし'}</span>${e.why?`<span class="bg-pk-w">${esc(e.why)}</span>`:''}</span>
      <span class="chev">${SVG(I.chev,16)}</span></button>`}
  const b=el.querySelector('[data-bgpeek]');if(b)b.onclick=()=>{const i=+b.dataset.bgpeek;if(i>=0)BG.sel[bgKey(p.no,f)]=i;
    const bp=document.getElementById('bdpanel');if(bp&&bp.dataset.bgk)bp.dataset.bgk='';
    const t=document.querySelector('#seg [data-i="4"]');if(t){if(t.getAttribute('aria-selected')==='true'){const x=document.getElementById('bdpanel');if(x){x.innerHTML=bgHTML(p,g);bgBind(x,p,g)}}else t.click()}
    const seg=document.getElementById('seg');if(seg)seg.scrollIntoView({block:'start',behavior:reduceMotion?'auto':'smooth'});
    /* 2026/12/04：キーボード・読み上げでは、押したあと焦点を開いた型のカードへ移す（前は押したボタンに残っていた） */
    requestAnimationFrame(()=>{const c=document.getElementById('bg-card');if(c)c.focus({preventScroll:true})})};
}
/* 計算から戻ってきたとき：同じページなら、型のタブ・同じ形式・同じ型を開く（30分まで） */
function bgReturnFor(no){
  const r=BG_RET;if(!r||r.no!==+no||Date.now()-r.at>30*60*1000)return false;
  BG_RET=null;DPF=r.fmt;BG.sel[bgKey(r.no,r.fmt)]=r.k;return true;
}
