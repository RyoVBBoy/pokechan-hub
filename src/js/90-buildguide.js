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
    const kind=s.live?'live':s.usage?'usage':'calc',saved={...toSaved(s),src:'copy'},e={kind,s,gi,saved,title:kind==='calc'?bgWxTitle(s.title,saved):bgRoleName(saved,bgTy(p,saved)),why:s.why,rec:!!s.rec};
    e.plan=bgPlanLine(e,bgTy(p,saved));ex.push(e)});
  /* 同じ種類の中では、おすすめを先に（実際の使用データ → 利用者の集計 → 計算の提案 の順は保つ） */
  /* 同じ名前が並ぶとき（集計の型と計算の型がどちらも「積みアタッカー」等）は、集計の型の名前に持ち物を付けて見分ける */
  ex.forEach(e=>{if(e.kind==='live'||e.kind==='usage'){const it=e.saved.it&&e.saved.it.k;if(it&&ex.some(x=>x!==e&&x.title===e.title))e.title=`${ITEMN[it]||it}の${e.title}`}});
  const ord={mine:0,live:1,usage:2,calc:3};
  return ex.map((e,i)=>[e,i]).sort((a,b)=>(ord[a[0].kind]-ord[b[0].kind])||((b[0].rec?1:0)-(a[0].rec?1:0))||(a[1]-b[1])).map(x=>x[0]);
}
const BG_SRC={mine:['あなたの育成','gsm-mine'],live:['集計から推定','gsm-ext'],usage:['利用者の集計','gsm-site'],calc:['当サイトの計算','gsm-calc']};
const BG_CHIP_SRC={mine:'保存',live:'集計から推定',usage:'利用者の集計',calc:'計算'};
const BG_SRC_NOTE={mine:'パーティに保存した育成です。ここから計算しても、保存した育成は変わりません。',
  live:'集計の持ち物・技・特性・性格・能力ポイントの割合を、それぞれ多い順に組み合わせた型です。実在の1人の型と同じとは限りません。',
  usage:'当サイトの利用者が保存した育成から作った型です（3人以上）。',
  calc:'種族値・覚える技・特性から計算で組んだ提案です。実際によく使われている型とは限りません。'};
/* 使えるか（いまのレギュレーション）：公式の一覧で確かめたかどうか。メガストーンは別に確かめる */
/* 2026/12/04（仕様 v1 §3：役割・特性・型の名前をそろえる。ペリッパー）：計算で組んだ型の特性が場に出ると天気を変える特性なら、名前にもその天気を書く（あめ始動の特殊アタッカー） */
function bgWxTitle(t,saved){const k=saved&&saved.ab&&saved.ab.k,w=k&&typeof WSET!=='undefined'&&WSET[k];if(!w||!t||typeof GM_WN==='undefined'||/始動/.test(t))return t;return `${GM_WN[w]}始動の${t}`}
function bgReg(p,item){
  if(typeof mvpLegal!=='function'||typeof MVP_CURRENT==='undefined')return{st:'un',t:'レギュレーションは未確認',s:'未確認'};
  const base=p.base?byNo[p.base]:p,lg=mvpLegal(base.no),reg=MVP_CURRENT.reg;
  if(lg.st==='illegal')return{st:'ng',t:`${reg}の参加一覧にありません`,s:`${reg} 対象外`};
  if(lg.st!=='ok')return{st:'un',t:`${reg}で使えるかは未確認です`,s:`${reg} 未確認`};
  if(item&&megaOf(base.no,item)&&typeof mvpStoneSt==='function'&&mvpStoneSt(item,base.no)!=='ok')return{st:'un',t:`ポケモンは${reg}の参加一覧に載っています。${ITEMN[item]||item}が使えるかは未確認です`,s:`${reg} メガストーン未確認`};
  return{st:'ok',t:`ポケモンは${reg}の参加一覧に載っています`,d:`${MVP_CURRENT.fetched} 取得`,s:`${reg} 参加一覧に掲載`};
}
/* ---- 短い型の名前と、1行の戦い方（2026/12/04 Phase 1 の続き） ----
   はじめのカードで「型の名前・持ち物・戦い方」を3秒で読めるように。
   ・計算の提案の型は、もとの短い名前（積みアタッカー 等）のまま。
   ・ランクバトルの集計から組んだ型・利用者の集計の型は、技・持ち物・性格から「スカーフ特殊アタッカー」のような短い名前を作る
     （GameWith の「〇〇型」と同じく、持ち物か役わり＋型の名前。長い作り方の説明は「この型の出どころ」へ）。
   ・戦い方は、もとの説明の最初の1文が短ければそれを、長ければ（集計の型はいつも）技の役わりから1行を作る。 */
/* 技のタイプ一致を見る姿（メガストーンならメガシンカ後） */
const bgTy=(p,sv)=>{const it=sv&&sv.it&&sv.it.k,q=it&&megaOf(p.base||p.no,it)||p;return q.t||[]};
const BG_IT_PRE={choicescarf:'スカーフ',choicespecs:'メガネ',choiceband:'ハチマキ',focussash:'タスキ',assaultvest:'チョッキ'};
function bgMvParts(sv,ty){ty=ty||[];
  const ids=(sv.mv||[]).map(m=>m&&m.id).filter(Boolean),has=(id,r)=>typeof mvRoles==='function'&&mvRoles(id).some(x=>x[0]===r);
  const inf=id=>typeof mvInfo==='function'?mvInfo(id):null,nmv=id=>mName(id)||'';
  const atk=ids.filter(id=>{const i=inf(id);return i&&i.pow>0&&!(i.pri>0)}).sort((a,b)=>(ty.includes(inf(b).t)-ty.includes(inf(a).t))||((inf(b).pow||0)-(inf(a).pow||0)));
  const P={setup:ids.filter(id=>has(id,'setup')),heal:ids.filter(id=>has(id,'heal')),hazard:ids.filter(id=>has(id,'hazard')),pivot:ids.filter(id=>has(id,'pivot')),
    prio:ids.filter(id=>{const i=inf(id);return i&&i.pri>0&&i.pow>0}),atk,phys:atk.filter(id=>inf(id).cls===0).length,spec:atk.filter(id=>inf(id).cls===1).length,nmv};
  return P;
}
function bgRoleName(sv,ty){
  const P=bgMvParts(sv,ty),it=sv.it&&sv.it.k,ph=P.phys>P.spec||(P.phys===P.spec&&sv.up===1);
  const pre=BG_IT_PRE[it]||'',ab=sv.ab&&sv.ab.k;
  /* 2026/12/04：場に出ると天気を変える特性の型は、技より先に「〇〇始動役」（ペリッパーが「しめったいわの特殊アタッカー」になっていた） */
  if(ab&&typeof WSET!=='undefined'&&WSET[ab]&&typeof GM_WN!=='undefined')return GM_WN[WSET[ab]]+'始動役';
  if(P.hazard.length&&P.atk.length<=2)return '起点作り';
  if(P.setup.length&&P.atk.length)return pre+'積みアタッカー';
  if(P.heal.length&&P.atk.length<=2)return '受けて粘る型';
  if(!P.atk.length)return 'サポート型';
  return pre+(ph?'物理アタッカー':'特殊アタッカー');
}
function bgPlanLine(e,ty){
  const sv=e.saved||{},P=bgMvParts(sv,ty),n=P.nmv,it=sv.it&&sv.it.k,first=((e.why||'').split('。')[0]||'').trim();
  const itemy=x=>/持ち物|メガシンカ/.test(x)||Object.values(ITEMN).some(nm=>nm&&x.includes(nm));
  if(e.kind==='calc'&&first&&first.length<=44&&!itemy(first))return first+'。';
  const a2=P.atk.slice(0,2).map(n).filter(Boolean).join('・');
  let t='';
  if(P.hazard.length)t=`${n(P.hazard[0])}をまいて${a2?`、${n(P.atk[0])}で削る`:'、後ろにつなぐ'}`;
  else if(P.setup.length&&a2)t=`${n(P.setup[0])}で能力を上げ、${a2}で攻める`;
  else if(P.heal.length&&P.atk.length<=2)t=`${n(P.heal[0])}で回復しながら受け${a2?`、${n(P.atk[0])}で削る`:'る'}`;
  else if(a2)t=(it==='choicescarf'?'スカーフで先手を取り、':it==='focussash'?'タスキで1回耐えて、':'')+`${a2}で攻める`;
  else return first&&first.length<=44&&!itemy(first)?first+'。':'';
  const add=P.prio.length?`。${n(P.prio[0])}でとどめ`:P.pivot.length&&!P.hazard.length?`。${n(P.pivot[0])}で交代しながら`:'';
  return t+(t.length+add.length<=44?add:'')+'。';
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
    <div class="gset-meta bg-meta"><span class="gsm-f bg-sr">${f==='double'?'ダブル':'シングル'}</span><span class="gsm-v ${srcC}">${srcT}${e.kind==='mine'?`（${esc(e.team)}）`:''}</span><span class="bg-rg bg-reg-${reg.st}">${esc(reg.s)}</span>${e.rec?'<span class="atag">おすすめ</span>':''}${n>1?`<span class="bg-n" aria-label="${n}個中${k+1}個目">${k+1}/${n}</span>`:''}</div>
    <h3 class="bg-t" id="bg-t">${esc(e.title)}</h3>
    <div class="bg-item"><span class="bg-lab">持ち物</span>${it?`<a class="bg-itn" href="#/item/${esc(it)}">${esc(ITEMN[it]||sv.it.n||it)}</a>${megaOf(p.base||p.no,it)?`<span class="bg-mega">メガシンカする</span>`:''}`:'<span class="bg-miss">持ち物はまだ決まっていません</span>'}</div>
    <div class="bg-plan"><span class="bg-lab">戦い方</span>${e.plan?`<p>${esc(e.plan)}</p>`:`<p class="bg-miss">${e.kind==='mine'?'この育成の戦い方は、パーティの戦術メモに書けます。':'この型の戦い方の説明はまだありません。'}</p>`}</div>
    <div class="bg-acts">
      <button class="btn btn-p bg-go" data-bgcalc>${SVG(I.calc,17)}この型で計算</button>
      <button class="btn btn-s bg-go" data-bgparty${e.gi!=null?` data-useset="${e.gi}"`:''}>${SVG(I.plus,17)}${e.kind==='mine'?'パーティを開く':'パーティに追加'}</button>
    </div>
    <p class="bg-status" id="bg-status" role="status" aria-live="polite"></p>
    <h4 class="bg-h">技</h4><div class="bg-mvs">${mvHTML}</div>
    <dl class="bg-spec">
      <dt>特性</dt><dd>${ab?`<a href="#/ability/${esc(ab)}">${esc(ABN[ab]||sv.ab.n||ab)}</a>`:'<span class="bg-miss">未登録</span>'}</dd>
      <dt>性格</dt><dd>${nat?esc(nat):'<span class="bg-miss">未登録（補正なしで計算）</span>'}</dd>
      <dt>能力ポイント</dt><dd>${sv.sp?`<span class="bg-sps">${sv.sp.map((v,i)=>v?`<span class="bg-sp"><em>${SN[i]}</em>${v}</span>`:'').join('')}</span><span class="bg-tot">合計${tot}/66</span>`:'<span class="bg-miss">未登録（計算はおすすめの振り方）</span>'}</dd>
      ${st?`<dt>実数値</dt><dd class="bg-stv">${st.map((v,i)=>`<span><em>${SN[i]}</em>${v}</span>`).join('')}</dd>`:''}
      <dt>姿</dt><dd>${esc(q.n)}</dd>
    </dl>
    ${e.gi!=null&&e.s&&e.s.sp&&typeof bcApAlts==='function'?`<details class="gset-alt bg-apalt" data-apalt="${e.gi}"><summary>能力ポイントのほかの案（良くなる点と悪くなる点）</summary><div class="apalt-b"><p class="note" style="padding:0">開くと計算します。</p></div></details>`:''}
    <details class="bg-src" data-bgsrc><summary>この型の出どころと、確かめたこと</summary><div class="bg-src-in">
      <p><b>${esc(srcT)}</b>：${BG_SRC_NOTE[e.kind]}</p>
      ${why&&why!==e.plan?`<p><b>作り方・説明</b>：${esc(why)}</p>`:''}
      <ul class="bg-chk">
        <li><span class="bg-reg bg-reg-${reg.st}">${esc(reg.t)}</span>${reg.d?`<small class="bg-regd">（${esc(reg.d)}）</small>`:''}</li>
        <li>技・特性：${e.kind==='mine'?'保存した育成をそのまま表示（ここでは確かめていません）':`Pokémon Showdown の champions のデータで、${esc(byNo[p.base||p.no].n)}が覚える・持てる技と特性（公式の一覧とは照合していません）`}</li>
        <li>持ち物：${it?(megaOf(p.base||p.no,it)?(reg.st==='un'&&/メガストーン/.test(reg.s)?'メガストーンが使えるかは公式の一覧で未確認':'メガストーンは公式の一覧で確認'):(typeof CH_ITEMS!=='undefined'&&CH_ITEMS.has(it)?'ゲームにある持ち物の一覧にあります':'ゲームにある持ち物の一覧で確認できませんでした')):'なし'}</li>
        <li>能力ポイント：${sv.sp?`合計${tot}/66・1つ32までの決まりに合うことを確認${e.kind==='live'?'（集計にある振り方。1人の振り方とは限らない）':''}`:'未登録'}</li>
      </ul></div></details>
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
    return `<button class="bg-chip" data-bgi="${i}" aria-pressed="${i===k}"><b>${esc(e.kind==='mine'?`${e.title}・${e.team}`:e.title)}</b><small>${BG_CHIP_SRC[e.kind]}・${it?esc(ITEMN[it]||it):'持ち物なし'}</small></button>`}).join('')}</div>`:'';
  const empty=`<div class="bg-empty"><p><b>${f==='double'?'ダブル':'シングル'}の型はまだありません。</b></p>
    <p class="note" style="padding:0">${p.base?'メガシンカの姿の型は、元の姿の集計と、メガストーンを持たせた提案から作ります。この姿の提案を作れませんでした。':'集計の上位にいないか、まだ読み込めていません。計算で組んだ提案も作れませんでした。'}</p>
    <div class="btns" style="flex-wrap:wrap;padding:8px 0 0">${otherN?`<button class="btn btn-s" data-dpf="${other}">${other==='double'?'ダブル':'シングル'}の型を見る（${otherN}）</button>`:''}<button class="btn btn-s" data-dpcustom>パーティに入れて自分で決める</button></div></div>`;
  const usage=typeof usageGuideHTML==='function'&&!p.base?usageGuideHTML(p,f,h=>h):'';
  /* 保存した育成がほかの姿（メガの姿・元の姿）のとき、その姿のページへの道を出す（この姿の型としては出さない） */
  const elsewhere=typeof calcMyBuilds==='function'?calcMyBuilds().filter(b=>b.no===(p.base||p.no)&&calcMyForm(b).no!==p.no):[];
  const ewHTML=elsewhere.length?`<p class="bg-elsew">${elsewhere.map(b=>{const q=calcMyForm(b);return `<a href="#/p/${q.no}">あなたの育成（${esc(teamName(b.t))}）は${esc(q.n)}の型です ›</a>`}).join('')}</p>`:'';
  return `<div class="bg-top">${fmtPills}${chips}${ewHTML}</div>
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
    const ci=cur.it&&cur.it.k,cm=ci&&megaOf(no,ci),nm=it&&megaOf(no,it),itn=k=>k?(ITEMN[k]||k):'なし';
    /* メガストーンが入る・外れる・変わるときは、姿が変わることもはっきり書く */
    const megaTxt=ci===it?'':cm||nm?`持ち物が${itn(ci)}${cm?`（${cm.n}になる）`:''}から${itn(it)}${nm?`（${nm.n}になる）`:''}に変わります。`:`持ち物が${itn(ci)}から${itn(it)}に変わります。`;
    if(!(await askConfirm({title:`${name}の育成を置きかえますか？`,text:`いまのパーティ（${tn}）にいる${name}の育成が、この型（${e.title}）に置きかわります。${megaTxt}元に戻すことはできません。`,ok:'置きかえる',danger:true}))){bgStatus('置きかえをやめました。パーティは変わっていません。','');return}}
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
    const off=document.getElementById('dp-off');if(off&&off.innerHTML&&typeof dpOffenseHTML==='function')off.innerHTML=dpOffenseHTML(p,g);bgPeekFill(p,g);
    /* 見本の3匹（91-dexref.js）：タブの上の形式の切りかえと概要もそろえる */
    if(typeof dxFmtSync==='function'){dxFmtSync();if(DX_OV)DX_OV()}});
  el.querySelectorAll('[data-bgi]').forEach(b=>b.onclick=()=>{BG.sel[key]=+b.dataset.bgi;redraw(`[data-bgi="${b.dataset.bgi}"]`)});
  /* 札の左右の矢印キーで型を切りかえる */
  const cg=el.querySelector('.bg-chips');if(cg)cg.addEventListener('keydown',ev=>{if(ev.key!=='ArrowRight'&&ev.key!=='ArrowLeft')return;ev.preventDefault();
    const nk=(k+(ev.key==='ArrowRight'?1:-1)+list.length)%list.length;BG.sel[key]=nk;redraw(`[data-bgi="${nk}"]`)});
  const sel=el.querySelector('.bg-chip[aria-pressed="true"]');if(sel&&sel.scrollIntoView)try{sel.scrollIntoView({block:'nearest',inline:'nearest'})}catch(x){}
  if(e){
    const c=el.querySelector('[data-bgcalc]');if(c)c.onclick=()=>bgToCalc(p,e,f,k);
    const a=el.querySelector('[data-bgparty]');if(a)a.onclick=()=>bgToParty(p,e);
    const m=el.querySelector('[data-bgmore]');if(m&&e.gi!=null)m.addEventListener('toggle',()=>{const inn=m.querySelector('.bg-more-in');if(m.open&&!inn.innerHTML){inn.innerHTML=g.setHTML(e.s,e.gi,{body:true});inn.querySelectorAll('details[data-apalt]').forEach(d=>d.remove())}},{once:false});
  }
  bgApAltBind(el,p,g);
  el.querySelectorAll('[data-dpcustom]').forEach(c=>c.onclick=()=>dpToParty(p,null));
  const sg=el.querySelector('[data-dpgo-stats]');if(sg)sg.onclick=()=>{const b=document.querySelector('#seg [data-i="1"]');if(b)b.click();const r=document.getElementById('dp-real');if(r)r.scrollIntoView({block:'start'})};
  el.querySelectorAll('[data-axis]').forEach(b=>b.onclick=()=>{const d=AXIS_DATA[b.dataset.axis];if(d)useTeam(d.name,d.list)});
}
/* 能力ポイントのほかの案（88-buildcheck.js の bcApAlts、RC 140c823 P3）：開いたときだけ計算。型は変えない */
function bgApAltBind(root,p,g){
  root.querySelectorAll('details[data-apalt]').forEach(d=>{if(d.dataset.bound)return;d.dataset.bound='1';d.addEventListener('toggle',()=>{
    if(!d.open||d.dataset.done)return;d.dataset.done='1';const box=d.querySelector('.apalt-b'),s=g.sets[+d.dataset.apalt];if(!box||!s)return;
    box.innerHTML='<p class="note" style="padding:0">計算中…</p>';
    setTimeout(()=>{let r;try{r=bcApAlts({...s,form:p.no,no:p.no,moves:s.moves,fmt:s.fmt||'single'})}catch(x){r={crash:x.message,alts:[]}}box.innerHTML=bcApAltsHTML(r,s)},30)})});
}
/* ---- 図鑑のページの上（タブの上）に、おすすめの型を1行で ---- */
function bgPeekFill(p,g){
  const el=document.getElementById('bg-peek');if(!el)return;if(typeof LANG!=='undefined'&&LANG==='en'){el.innerHTML='';return}
  const f=DPF||FMT,list=bgEntries(p,g,f);
  if(!list.length){el.innerHTML=`<button class="bg-peek bg-peek-none" data-bgpeek><span class="bg-pk-l">型・育成</span><span class="bg-pk-m">${f==='double'?'ダブル':'シングル'}の型はまだありません</span><span class="chev">${SVG(I.chev,16)}</span></button>`}
  else{const e=list.find(x=>x.kind==='mine')||list.find(x=>x.rec)||list[0],it=e.saved&&e.saved.it&&e.saved.it.k;
    el.innerHTML=`<button class="bg-peek" data-bgpeek="${list.indexOf(e)}" aria-label="型・育成を開く：${esc(e.title)}、持ち物 ${esc(it?ITEMN[it]||it:'なし')}">
      <span class="bg-pk-l">${e.kind==='mine'?'あなたの育成':'おすすめの型'}<small>${f==='double'?'ダブル':'シングル'}${list.length>1?`・ほか${list.length-1}`:''}</small></span>
      <span class="bg-pk-m"><b>${esc(e.kind==='mine'?e.team:e.title)}</b><span class="bg-pk-it">${it?esc(ITEMN[it]||it):'持ち物なし'}</span>${e.plan?`<span class="bg-pk-w">${esc(e.plan)}</span>`:''}</span>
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
