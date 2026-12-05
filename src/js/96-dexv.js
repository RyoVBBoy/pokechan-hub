/* 図鑑：入口としての概要（案V・?dxdir=v、2026/12/05・別のブランチだけ。見本のガブリアス・メガ・メガZ・マリルリ・ペリッパーだけ）
   2026/12/05 見直し（ブランチ claude/dex-w-hgbcq1）：
   ① 知る：役わりの一文 → 弱点 → おすすめの型（たたみで中身が開く）と「この型でダメージ計算」→ 強み・弱み2つずつ → そのポケモンだけの図
   ② 使う：2つ目の計算（図の中にあるときは図の中だけ）・あなたの型・この型をパーティに入れる・苦手な相手
   ③ 調べる：たたみと今あるタブへの行。前の概要を「出典と前提」の中に入れておくのはやめた（同じ中身が2つになるため）
   図：ガブリアス＝3つの姿をくらべる表（攻撃＝物理・特攻＝特殊・素早さを別の行、元の姿との差、弱点の変化）、
       マリルリ＝種族値 → 実数値 → 特性 → ランクの順と、はらだいこで払うHPを同じ表で（相手との比べは出さない）、
       ペリッパー＝あめは場全体の状態（両方に効く）。ダメージの補正・技の変化・命中・素早さを分け、はじまりと終わりの条件、仲間は「一緒に使われた」だけ
   計算・数字は案U/S（96-dexuse.js・96-dexsys.js）の model をそのまま使う（新しい計算は作らない）
   2026/12/05 案X（ブランチ claude/dex-x-hgbcq1。考え方は docs/design-system/x.md）：
   ・言葉：ポケモンごとのひとこと（DVX_VOICE）のすぐ下に事実の一文（dsHeadline）。ひとことは性能・条件に反しないものだけ
   ・相棒：プロフィールで利用者が選んだ相棒だけ「あなたの相棒」（お気に入り☆からは決めない）
   ・型：あなたの型があれば、あなたの型／おすすめの型を切りかえ、あなたの型を基準にした違いの表はいつも見える
   ・触って理解する：ガブリアス＝姿を選ぶ／マリルリ＝ちからもち・はらだいこを試す／ペリッパー＝あめを降らせる。試した状態のまま計算へ。
     前の図（表）は「数字の内訳と根拠」のたたみに */
const dvxOn=p=>!!p&&DX_DIR==='v'&&dxRefOn(p);
const DVX_MAX=200;/* 種族値の棒の目盛り（3つの姿で同じ） */
/* 前のシーズンの集計の言い方（短く・いつのものか必ず） */
const dvxWhen=M=>{const m=M.meta;return m?`前のシーズン（M‑C・${m.month.replace(/^(\d+)-0?(\d+)$/,'$1年$2月')}）`:'前のシーズン'};
/* 「・」で区切られた言葉は区切りのあとでだけ折り返す（「みず／タイプ」のような切れ方をしない。文字を大きくしても、はみ出さずに折り返す） */
const dvxDots=s=>String(s==null?'':s).split('・').map(x=>`<span class="dvx-nw">${esc(x)}</span>`).join('・<wbr>');
const dvxSg=v=>v>0?`+${v}`:v<0?`−${-v}`:'±0';
/* 出どころの1行＋前提（たたみ）。summary は押せる高さ 44px 以上 */
function dvxProv(txt,list){
  if(!list||!list.length)return `<p class="dvx-prov">${txt}</p>`;
  return `<details class="dvx-prov dvx-provd"><summary><span>${txt}</span><span class="dvx-asl">前提</span></summary><ul>${list.map(x=>`<li>${x}</li>`).join('')}</ul></details>`;
}
/* 集計の仲間の id → 姿（メガは MEGAP の姿に。元の姿にまとめると、すいすいのメガラグラージが「天気で変わらない」に見える） */
function dvxMateForm(f,id){
  const no=typeof kdIdNo==='function'?kdIdNo(f,id):null;if(!no||!byNo[no])return null;
  if(!/mega/.test(id)||typeof MEGAP==='undefined')return byNo[no];
  const C=MEGAP.filter(m=>m.base===no);if(!C.length)return byNo[no];if(C.length===1)return C[0];
  const s=(id.match(/mega([xyz])$/)||[])[1];const tag=c=>(formInfo(c).tag||'');
  return (s&&C.find(c=>tag(c).toUpperCase().includes(s.toUpperCase())))||C.find(c=>!/[XYZ]/.test(tag(c)))||C[0];
}
/* 姿ごとの型（同じ形式の集計。無ければ null）と、ひとことの得意なこと */
function dvxFormSet(f,q){
  try{const m=mvpSet(f,q.base||q.no,{stone:q.base?q.stone:null,anyLegal:true,anyMv:true});return m&&m.st==='ok'?m.sv:null}catch(e){return null}
}
function dvxFormRole(q,sv){
  const su=sv&&dsSetup(sv),side=sv?dsSide(sv):(q.s[1]>=q.s[3]?1:3);
  const spd=q.s[5]>=100?'速い':q.s[5]<=60?'遅い':'';
  if(su&&side===DS_STK[su.k])return `${su.n}で積む・${side===3?'特殊技':'物理技'}`;
  return `${spd?spd+'・':''}${side===3?'特殊技':'物理技'}`;
}
/* 弱点の変化（元の姿 → この姿）。2倍以上か効かないの出入りだけ。受けるダメージが減る（better）と増える（worse）に分ける */
const DVX_MUL={0:'効かない',0.25:'1/4',0.5:'半分',1:'ふつう',2:'2倍',4:'4倍'};
function dvxDefDiff(a,b){
  const A=monDef(a),B=monDef(b),m=(D,t)=>{const x=D.find(z=>z.t===t);return x?x.m:1};
  const T=A.map(x=>x.t).filter(t=>{const x=m(A,t),y=m(B,t);return x!==y&&(x>=2||y>=2||x===0||y===0)}),f=t=>`${t} ${DVX_MUL[m(A,t)]||m(A,t)}→${DVX_MUL[m(B,t)]||m(B,t)}`;
  return{better:T.filter(t=>m(B,t)<m(A,t)).map(f),worse:T.filter(t=>m(B,t)>m(A,t)).map(f)};
}
/* ---- ① 知る：そのポケモンだけの図 ---- */
/* ガブリアス：3つの姿をくらべる表。列の見出しを押すと、その場で姿が切りかわる（.fam-pills の中なので 52-statmorph.js がその場で入れかえる） */
const DVX_ST=[['攻撃','物理',1,'a'],['特攻','特殊',3,'c'],['素早さ','',5,'s']];
function dvxFormsHTML(M){
  const F=M.forms;if(F.length<2)return '';
  const b0=F[0].q,info=F.map(({q,r})=>{const sv=dvxFormSet(M.f,q),ab=q.base?q.ab:(sv&&sv.ab&&sv.ab.k)||((ABD[q.no]||[])[0]||[])[0];return{q,r,sv,ab,role:dvxFormRole(q,sv)}});
  const best=DVX_ST.map(([,,i])=>Math.max(...F.map(({q})=>q.s[i])));
  const cell=(x,i,j)=>{const v=x.q.s[i],d=v-b0.s[i];
    return `<td class="dvx-cn${v===best[j]?' is-top':''}"><span class="dvx-cv"><b>${v}</b>${x.q.no!==b0.no?`<small class="${d>0?'dvx-up':d<0?'dvx-dn':'dvx-eq'}">${dvxSg(d)}</small>`:''}</span><i class="dvx-m dvx-m-${DVX_ST[j][3]}" style="--w:${Math.min(100,v/DVX_MAX*100).toFixed(1)}%" aria-hidden="true"></i></td>`};
  const head=info.map(x=>{const cur=x.q.no===M.p.no;
    return `<th scope="col"><a class="dvx-fc${cur?' is-cur':''}" href="#/p/${x.q.no}" aria-current="${cur?'page':'false'}" style="--ty1:${COL[x.q.t[0]]};--ty2:${COL[x.q.t[1]||x.q.t[0]]}"><span class="dvx-fcm" aria-hidden="true">${stamp(x.q)}</span><b>${esc(dxuFormName(x.q))}</b><small>${cur?'表示中':'見る ›'}</small></a></th>`}).join('');
  const diffs=info.filter(x=>x.q.no!==b0.no).map(x=>{
    const st=DVX_ST.map(([n,,i])=>[n,x.q.s[i]-b0.s[i]]).filter(([,d])=>d),up=st.filter(([,d])=>d>0),dn=st.filter(([,d])=>d<0);
    const dd=dvxDefDiff(b0,x.q),ty=x.q.t.join('・')!==b0.t.join('・');
    const gain=[up.length?up.map(([n,d])=>`${n}${dvxSg(d)}`).join('・'):'',x.ab&&x.ab!==info[0].ab?`特性が${ABN[x.ab]||x.ab}`:'',dd.better.length?`受けにくくなる：${dd.better.join('・')}`:''].filter(Boolean);
    const loss=[dn.length?dn.map(([n,d])=>`${n}${dvxSg(d)}`).join('・'):'',ty?`タイプが${x.q.t.join('・')}`:'',dd.worse.length?`受けやすくなる：${dd.worse.join('・')}`:''].filter(Boolean);
    return `<li><b class="dvx-dfn">${esc(dxuFormName(x.q))}</b><span class="dvx-dfr"><span class="dvx-dfk dvx-dfk-g">得る</span><span>${gain.length?gain.map(dvxDots).join('。<wbr>'):'—'}</span></span><span class="dvx-dfr"><span class="dvx-dfk dvx-dfk-b">代わりに</span><span>${loss.length?loss.map(dvxDots).join('。<wbr>'):'弱点・タイプは元の姿と同じ'}</span></span></li>`}).join('');
  return `<figure class="dvx-sig dvx-sig-forms" aria-labelledby="dvx-sig-h">
    <figcaption><h3 class="dvx-sigh" id="dvx-sig-h">どの姿で戦うか</h3><p class="dvx-sigl">列の名前を押すと、その姿のページに切りかわります。メガシンカできるのは、メガストーンを持たせた1匹だけです。</p></figcaption>
    <div class="dvx-cmpw dvx-forms fam-pills" role="group" aria-label="姿をくらべて選ぶ"><table class="dvx-ct">
      <caption class="dvx-sr">${esc(b0.n)}の${F.length}つの姿のくらべ（種族値・前のシーズンの使用率）</caption>
      <thead><tr><td class="dvx-c0"></td>${head}</tr></thead>
      <tbody>
        <tr><th scope="row">タイプ</th>${info.map(x=>`<td class="dvx-tx">${dvxDots(x.q.t.join('・'))}</td>`).join('')}</tr>
        <tr><th scope="row">得意</th>${info.map(x=>`<td class="dvx-tx">${dvxDots(x.role)}</td>`).join('')}</tr>
        ${DVX_ST.map(([n,k,i],j)=>`<tr class="dvx-rs dvx-rs-${DVX_ST[j][3]}"><th scope="row">${n}${k?`<small>${k}</small>`:''}</th>${info.map(x=>cell(x,i,j)).join('')}</tr>`).join('')}
        <tr><th scope="row">特性</th>${info.map(x=>`<td class="dvx-tx">${esc(ABN[x.ab]||x.ab||'—')}</td>`).join('')}</tr>
        <tr class="dvx-ru"><th scope="row">過去の使用率</th>${info.map(x=>`<td class="dvx-tx">${x.r?dxuPct(x.r.usage):'上位外'}</td>`).join('')}</tr>
      </tbody></table></div>
    <ul class="dvx-diff" aria-label="元の姿からの変化">${diffs}</ul>
    ${dvxProv(`数は種族値（棒の右端＝${DVX_MAX}、＋−は元の姿との差）。得意なことと使用率は${esc(dvxWhen(M))}の集計から。`,[`得意なことは、その姿の集計でいちばん多い技から決めています（${esc(dxuFmtN(M.f))}）。`,'使用率は前のシーズンの数字で、いまのルールでの強さではありません。','弱点の変化は特性もふくめたタイプ相性です。'])}
  </figure>`;
}
/* マリルリ：種族値 → 実数値 → 特性 → ランク の順に、攻撃と HP を同じ表で（ダメージではなく能力の値） */
function dvxPowerHTML(M,A,altBtn){
  const k=DS_STK[A.su.k],q=M.form||M.p,hp=(A.ab==='huge-power'||A.ab==='pure-power')&&k===1,base=M.st[k],two=hp?base*2:base,after=Math.floor(two*dsMul(A.su.st));
  const drum=A.su.id===187,H=M.st[0],H2=drum?H-Math.floor(H/2):H,sv=M.sv,nat=(natName(sv.up,sv.dn)||'補正なし').replace(/（.*$/,'');
  const prio=(sv.mv||[]).find(x=>x&&(mvInfo(x.id)||{}).pri>0&&(mvInfo(x.id)||{}).pow>0);
  const rows=[
    ['base','種族値','ポケモンごとに決まった値',q.s[k],q.s[0]],
    ['stat','実数値',`レベル50・能力ポイント${sv.sp[k]}・性格${nat}`,base,H],
    ...(hp?[['ab',`特性 ${ABN[A.ab]}`,`${SN[k]}の実数値が2倍`,two,H]]:[]),
    ['stage',A.su.n,`ランク+${A.su.st}（${dsMul(A.su.st)}倍）${drum?'。最大HPの半分を払う':''}`,after,H2]];
  const KN={base:'種族値',stat:'実数値',ab:'特性の補正',stage:'ランク'};
  return `<figure class="dvx-sig dvx-sig-pow" aria-labelledby="dvx-sig-h">
    <figcaption><h3 class="dvx-sigh" id="dvx-sig-h">${esc(SN[k])}は ${after} まで上がる</h3><p class="dvx-sigl">${esc(A.su.n)}の前と後で、${esc(SN[k])}とHPがどう変わるか。ここまでは能力の値です。ダメージは相手と技で変わります。</p></figcaption>
    <table class="dvx-seq"><caption class="dvx-sr">${esc(q.n)}の${esc(SN[k])}とHPの変化</caption>
      <thead><tr><th scope="col">段階</th><th scope="col">${esc(SN[k])}</th><th scope="col">HP</th></tr></thead>
      <tbody>${rows.map(([c,t,s,v,h],i)=>`<tr class="dvx-q-${c}${i===rows.length-1?' is-last':''}"><th scope="row">${KN[c]!==t?`<span class="dvx-qk">${KN[c]}</span>`:''}<b>${dsJw(esc(t))}</b><small>${dvxDots(s)}</small></th>
        <td class="dvx-qa"><b>${v}</b>${c!=='base'?`<i style="--w:${(v/after*100).toFixed(1)}%" aria-hidden="true"></i>`:''}</td>
        <td class="dvx-qh${c==='stage'&&drum?' is-cost':''}"><b>${h}</b>${c!=='base'?`<i style="--w:${(h/H*100).toFixed(1)}%" aria-hidden="true"></i>`:''}${c==='stage'&&drum?`<small>−${H-H2}</small>`:''}</td></tr>`).join('')}</tbody></table>
    ${prio?`<p class="dvx-then"><span class="dvx-qk">だから</span><span><b>${esc(mName(prio.id))}</b>（優先度+${mvInfo(prio.id).pri}）なら、素早さ${M.spe}でも先に攻撃できる</span></p>`:''}
    ${altBtn?`<div class="dvx-ctx">${altBtn}</div>`:''}
    ${dvxProv(`この型の実数値から計算（レベル50）。`,['種族値の行は計算の前の値です。','はらだいこで払ったHPは、計算の画面には入れていません（残りHPは計算の画面で変えられます）。'])}
  </figure>`;
}
/* あめの「はじまり・終わり」（数字の内訳のたたみの中） */
function dvxRainCond(M,A){
  const w=A.w,q=M.form||M.p,wn=GM_WN[w],it=M.sv.it&&M.sv.it.k,long=it&&ITEM_GUIDE[it]&&ITEM_GUIDE[it].cat==='場づくり';
  const blk=['cloud-nine','air-lock'].filter(x=>ABN[x]).map(x=>ABN[x]).join('・');
  return `<div class="dvx-sig dvx-sig-rain"><dl class="dvx-cond">
      <div><dt>はじまり</dt><dd>${esc(q.n)}が場に出たとき（特性 ${esc(ABN[A.ab]||A.ab)}）。${long?`持ち物の${esc(ITEMN[it])}で長く続く。`:''}</dd></div>
      <div><dt>終わり</dt><dd>決まったターンがすぎたとき。あとから別の天気を起こす特性のポケモンが出ると、その天気に変わる。</dd></div>
      ${blk?`<div><dt>効かない</dt><dd>${esc(blk)}のポケモンが場にいる間は、天気の効果がない。</dd></div>`:''}
    </dl>
    ${dvxProv(`${esc(wn)}の効果はゲームの決まり（当サイトのダメージ計算と同じ）。仲間の割合は${esc(dvxWhen(M))}の集計です。`,['ダメージの補正は技の威力を変えず、ダメージに倍率をかけます。ウェザーボールは技そのものの威力とタイプが変わります。','仲間の割合は「このポケモンを使った人のうち、その仲間も入れていた人」。6匹のパーティそのものではありません。','メガシンカの姿の仲間は、そのメガの特性で書いています。','天気が何ターン続くかは、ここでは書いていません。'])}</div>`;
}
/* 役わりが「攻める」で姿が1つのとき：種族値の棒 */
function dvxStatHTML(M){
  const q=M.form||M.p,S=[['HP',0],['攻撃',1],['防御',2],['特攻',3],['特防',4],['素早さ',5]];
  return `<figure class="dvx-sig" aria-labelledby="dvx-sig-h"><figcaption><h3 class="dvx-sigh" id="dvx-sig-h">種族値</h3></figcaption>
    <ul class="dvx-fcb6">${S.map(([n,i])=>`<li><span>${n}</span><i style="--w:${Math.min(100,q.s[i]/DVX_MAX*100).toFixed(1)}%" aria-hidden="true"></i><b>${q.s[i]}</b></li>`).join('')}</ul></figure>`;
}
const dvxSigKind=(M,A)=>M.forms.length>1?'forms':A.k==='setup'?'power':A.k==='weather'?'rain':'stat';
/* 数字の内訳（図の下のたたみ。開いたときに作る） */
function dvxSigHTML(M,A){const k=dvxSigKind(M,A);
  return k==='forms'?dvxFormsHTML(M):k==='power'?dvxPowerHTML(M,A,''):k==='rain'?dvxRainCond(M,A):dvxStatHTML(M);
}
/* 強み・弱み（2つずつ）。上の図で見せたことはくり返さず、ほかの強み（交代しながら攻撃・いまひとつのタイプ）を足す */
const DVX_PIVOT=[369,521,812,575];
function dvxPoints(M,A,sig){
  const P=dsPoints(M,A,{all:true}),q=M.form||M.p,D=monDef(q);
  const drop={forms:/素早さ <b>|攻撃 <b>|特攻 <b>/,stat:/素早さ <b>/,power:/2倍|最大/,rain:/あめ|雨|すいすい|しめったいわ/}[sig];
  /* 2倍の弱点は最初の画面の「弱点」の札と同じなので、ここでは書かない（4倍は大事なので残す） */
  const S=P.S.filter(x=>!drop||!drop.test(x.t)),W=P.W.filter(x=>!(sig==='power'&&/HPが半分|2倍になりません/.test(x.t))&&!/の技が2倍/.test(x.t));
  if(q.base)W.push({t:`<b>メガストーン</b>を持つので、ほかの持ち物は持てない`,d:'持ち物で弱点や素早さを補えない'});
  if(!W.length){const w2=P.W.find(x=>/の技が2倍/.test(x.t));if(w2)W.push(w2)}
  const pv=(M.sv.mv||[]).find(x=>x&&DVX_PIVOT.includes(x.id));
  if(pv)S.push({t:`<b>${esc(mName(pv.id))}</b>で攻撃しながら交代できる`,d:'この型の技。不利な相手から引きやすい'});
  const res=D.filter(x=>x.m>0&&x.m<1);
  if(res.length>=4)S.push({t:`<b>${res.length}つ</b>のタイプの技を半分以下で受ける`,d:res.map(x=>x.t).join('・')});
  const all=x=>({...x,t:x.t.replace(/(\d+)匹のうち(<b>)?(\d+)匹(<\/b>)?/,(m,a,b1,c,b2)=>a===c?`${b1||''}${a}匹すべて${b2||''}`:m)});
  return{S:S.slice(0,2).map(all),W:W.slice(0,2).map(all)};
}
function dvxSwHTML(M,A,sig){
  const P=dvxPoints(M,A,sig);
  const li=(x,c)=>`<li class="dvx-sw-${c}"><span class="ds-mk ds-mk-${c}" aria-hidden="true"></span><span><span class="dvx-swt">${dsJw(x.t)}</span><small>${dvxDots(x.d)}</small></span></li>`;
  return `<div class="dvx-sw"><div><h3 class="dvx-swh">強み</h3><ul>${P.S.map(x=>li(x,'g')).join('')}</ul></div><div><h3 class="dvx-swh">弱み</h3><ul>${P.W.map(x=>li(x,'b')).join('')}</ul></div></div>`;
}
/* 弱点のタイプ（最初の画面） */
function dvxWeakHTML(M){
  const q=M.form||M.p,D=monDef(q).filter(x=>x.m>=2).sort((a,b)=>b.m-a.m);if(!D.length)return '';
  return `<div class="dvx-qw"><span class="dvx-ql">弱点</span><ul class="dvx-tc" aria-label="弱点のタイプ">${D.map(x=>`<li style="--c:${COL[x.t]}"><span>${esc(x.t)}</span><b data-m="${x.m}">×${x.m}</b></li>`).join('')}</ul></div>`;
}
/* ---- 型（最初の画面。たたみで中身が開く） ---- */
/* 型の種類は言葉で：集計から組んだ型／当サイトの提案（集計が割れていた・集計がない） */
const dvxSrcKind=M=>M.src.k==='data'?{k:'data',t:'集計から組んだ型'}:{k:'site',t:'当サイトの提案'};
/* そのポケモンに合った2つ目の計算（姿の図があるときは「使ってみる」に。積み技・天気は図の中の「試してみる」から） */
function dvxAlt(M,A){
  const it=M.sv.it&&M.sv.it.k;
  if(A.k==='setup'||A.k==='weather')return null;
  if(M.row&&!M.p.base&&it!=='choicescarf'&&M.row.it.some(([k,v])=>k==='choicescarf'&&v>=10))return {k:'item:choicescarf',t:'こだわりスカーフに変えてダメージ計算'};
  return null;
}
const dvxAltBtn=alt=>alt?`<button type="button" class="dvx-b2 dvx-b-alt" data-dvxk="alt" data-dvxcalc="${esc(alt.k)}">${SVG(DXU_IC.calc,18)}<span>${dsJw(esc(alt.t))}</span></button>`:'';
const dvxMvList=sv=>(sv.mv||[]).filter(x=>x&&x.id!=null).map(x=>{const i=mvInfo(x.id)||{};return `<li style="--mc:${COL[i.t]||'var(--du-3)'}"><b>${esc(mName(x.id))}</b><small>${esc(i.t||'')}・${i.cls===2?'変化':i.cls===1?'特殊':'物理'}</small></li>`}).join('');
/* おすすめの型（あなたの型があるときは「おすすめの型」と呼び分ける） */
function dvxRecPanel(M,two){
  const {p,sv,src}=M;
  const isData=src.k==='data',row=isData?M.row:null,role=bgRoleName(sv,bgTy(p,sv)),K=dvxSrcKind(M);
  const pc=(list,k)=>{const x=(list||[]).find(a=>a[0]===k);return x?x[1]:null};
  const it=sv.it&&sv.it.k,ab=sv.ab&&sv.ab.k;
  const itPc=row?pc(row.it.map(([k,v])=>[k==='leek'?'stick':k,v]),it):null,abPc=row?pc(row.ab.map(([k,v])=>[ABK[nrm(k)],v]),ab):null;
  const prov=isData?dvxProv(`${esc(dvxWhen(M))}の集計（Pokémon Showdown）で、項目ごとにいちばん多いもの${itPc!=null?`。持ち物は${dxuPct(itPc)}${abPc!=null?`、特性は${dxuPct(abPc)}`:''}の人が選んでいます`:''}。`,['持ち物・特性・技の組み合わせの割合は集計にありません。1人の実際の型とは限りません。','能力ポイントは集計の振り方を当てはめた値で、ゲームの能力ポイントと同じかは未確認です。','前のシーズンの集計で、いまのルールでの使われ方とは別です。',...(M.m&&M.m.notes&&M.m.notes.length?M.m.notes.map(esc):[])])
    :dvxProv(M.mixed!=null?'集計では使い方の違う型が半々に混ざっていたため、種族値・覚える技・特性から当サイトが組んだ型です。':'種族値・覚える技・特性から当サイトが組んだ型です。',[M.mixed?`集計の様子：${esc(M.mixed)}。1位どうしを組み合わせると筋が通らない型になります。`:'実際によく使われている型とは限りません。','能力ポイントと性格は、型の役わりから当サイトが決めた値です。']);
  return `<details class="dvx-bdd" id="dvx-bdd"><summary>
      <span class="dvx-bdk"><span class="dvx-ql">おすすめの型</span><span class="dvx-src dvx-src-${K.k}">${esc(K.t)}</span></span>
      <span class="dvx-bdm"><b class="dvx-bt" id="dvx-build-h">${dsJw(esc(role))}</b><span class="dvx-bds">${dvxDots(`${it?ITEMN[it]||it:'持ち物なし'}・${ABN[ab]||ab||''}`)}</span></span>
      <span class="dvx-more"><span class="dvx-mo">中身を見る</span><span class="dvx-mc">たたむ</span><span class="dvx-arr" aria-hidden="true"></span></span></summary>
      <div class="dvx-bdb">
        <dl class="dvx-spec">
          <div><dt>持ち物</dt><dd>${jaWrapHTML(it?ITEMN[it]||it:'なし')}${itPc!=null?`<small>${dxuPct(itPc)}</small>`:''}</dd></div>
          <div><dt>特性</dt><dd>${jaWrapHTML(ab?ABN[ab]||ab:'—')}${abPc!=null?`<small>${dxuPct(abPc)}</small>`:''}</dd></div>
          <div><dt>性格</dt><dd>${esc((natName(sv.up,sv.dn)||'補正なし').replace(/（.*$/,''))}${sv.up>0?`<small>${esc(SN[sv.up])}↑ ${esc(SN[sv.dn])}↓</small>`:''}</dd></div>
        </dl>
        <ul class="dvx-mv" aria-label="技">${dvxMvList(sv)}</ul>
        <p class="dvx-sp"><span>能力ポイント</span>${esc(dxuSpTxt(sv.sp))}</p>
        ${prov}
      </div>
    </details>
    ${dvyFigs(M)}
    <div class="dvx-acts"><button type="button" class="dvx-cta dvx-b-calc" data-dvxk="calc" ${isData?'data-ducalc="self"':`data-dxacalc="${esc(dxSig(src.e))}"`}>${SVG(DXU_IC.calc,18)}<span>${two?'おすすめの型で':'この型で'}ダメージ計算</span></button></div>`;
}
/* あなたがパーティに登録した型（同じ姿） */
function dvxMine(M){try{return typeof bgMine==='function'?bgMine(M.p)||[]:[]}catch(e){return []}}
/* 2つの型を同じ形にそろえて、あなたの型を基準に違いを並べる */
function dvxNorm(no,sv){const c=savedToCalc(no,sv);if(!c)return null;const q=megaOf(no,c.item)||byNo[no],s=setToSaved(q,c);
  return {it:c.item||'',ab:c.ab||'',up:s.up,dn:s.dn,sp:s.sp,mv:(sv.mv||[]).filter(m=>m&&m.id!=null).map(m=>m.id)}}
function dvxDiffRows(M,e){
  const a=dvxNorm(M.base,e.saved),b=dvxNorm(M.base,M.sv);if(!a||!b)return null;
  const nat=x=>(natName(x.up,x.dn)||'補正なし').replace(/（.*$/,'');
  const R=[['持ち物',ITEMN[a.it]||a.it||'なし',ITEMN[b.it]||b.it||'なし'],['特性',ABN[a.ab]||a.ab||'—',ABN[b.ab]||b.ab||'—'],['性格',nat(a),nat(b)],['能力ポイント',dxuSpTxt(a.sp),dxuSpTxt(b.sp)]];
  const sa=new Set(a.mv),sb=new Set(b.mv),only=(x,y)=>[...x].filter(i=>!y.has(i)).map(i=>mName(i));
  const same=[...sa].filter(i=>sb.has(i)).length,oa=only(sa,sb),ob=only(sb,sa);
  return [...R.map(([k,x,y])=>({k,a:x,b:y,same:x===y})),{k:'技',a:oa.length?oa.join('・'):'—',b:ob.length?ob.join('・'):'—',same:!oa.length&&!ob.length,note:`同じ技は${same}つ`}];
}
function dvxMinePanel(M,mine){
  const e=mine[0],c=dvxNorm(M.base,e.saved);if(!c)return '';
  return `<details class="dvx-bdd"><summary>
      <span class="dvx-bdk"><span class="dvx-ql">あなたの型</span><span class="dvx-src dvx-src-mine">${esc(e.team||'パーティ')}</span></span>
      <span class="dvx-bdm"><b class="dvx-bt">${dsJw(esc(bgRoleName(e.saved,bgTy(M.p,e.saved))))}</b><span class="dvx-bds">${dvxDots(`${ITEMN[c.it]||c.it||'持ち物なし'}・${ABN[c.ab]||c.ab||''}`)}</span></span>
      <span class="dvx-more"><span class="dvx-mo">中身を見る</span><span class="dvx-mc">たたむ</span><span class="dvx-arr" aria-hidden="true"></span></span></summary>
      <div class="dvx-bdb"><ul class="dvx-mv" aria-label="技">${dvxMvList(e.saved)}</ul><p class="dvx-sp"><span>能力ポイント</span>${esc(dxuSpTxt(c.sp))}</p>
        <p class="dvx-prov">あなたがパーティ「${esc(e.team||'パーティ')}」に登録した育成です。${mine.length>1?`ほかに${mine.length-1}つのパーティにも登録しています。`:''}</p></div>
    </details>
    <div class="dvx-acts"><button type="button" class="dvx-cta dvx-b-mine" data-dvxk="calc" data-dvxcalc="mine:0">${SVG(DXU_IC.calc,18)}<span>あなたの型でダメージ計算</span></button></div>`;
}
function dvxCmpHTML(M,e){
  const rows=dvxDiffRows(M,e);if(!rows)return '';const d=rows.filter(r=>!r.same);
  return `<div class="dvx-cmp"><p class="dvx-cmph">${d.length?`あなたの型から見て、おすすめの型は<b>${d.length}か所</b>ちがいます`:'あなたの型は、おすすめの型と同じです'}</p>
    ${d.length?`<table class="dvx-cmpt"><caption class="dvx-sr">あなたの型とおすすめの型のちがい</caption><thead><tr><th scope="col"><span class="dvx-sr">項目</span></th><th scope="col">あなた</th><th scope="col">おすすめ</th></tr></thead><tbody>${d.map(r=>`<tr><th scope="row">${esc(r.k)}${r.note?`<small>${esc(r.note)}</small>`:''}</th><td>${dvxDots(r.a)}</td><td>${dvxDots(r.b)}</td></tr>`).join('')}</tbody></table>`:''}</div>`;
}
/* 最後に選んだ方を覚える（はじめは「あなたの型」） */
const dvxBpPick=()=>{try{return localStorage.getItem('pcdvxbp')==='rec'?'rec':'mine'}catch(e){return 'mine'}};
function dvxBuildHTML(M){
  const mine=dvxMine(M),m0=mine.length?dvxMinePanel(M,mine):'';
  if(!m0)return `<section class="dvx-bd" id="dvx-build" aria-labelledby="dvx-build-h">${dvxRecPanel(M,false)}<p class="du-bs" id="bg-status" role="status"></p></section>`;
  const pk=dvxBpPick();
  return `<section class="dvx-bd dvx-bd2" id="dvx-build" aria-label="型">
    <div class="dvx-bps" role="group" aria-label="表示する型"><button type="button" data-bpsel="mine" aria-pressed="${pk==='mine'}">あなたの型</button><button type="button" data-bpsel="rec" aria-pressed="${pk==='rec'}">おすすめの型</button></div>
    <div class="dvx-bp" data-bp="mine"${pk==='mine'?'':' hidden'}>${m0}</div>
    <div class="dvx-bp" data-bp="rec"${pk==='rec'?'':' hidden'}>${dvxRecPanel(M,true)}</div>
    ${dvxCmpHTML(M,mine[0])}
    <p class="du-bs" id="bg-status" role="status"></p>
  </section>`;
}
document.addEventListener('click',ev=>{
  const b=ev.target.closest&&ev.target.closest('.dvx-x [data-bpsel]');if(!b)return;const card=b.closest('.dvx-bd');if(!card)return;
  card.querySelectorAll('[data-bpsel]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
  card.querySelectorAll('.dvx-bp').forEach(p=>{p.hidden=p.dataset.bp!==b.dataset.bpsel});
  try{localStorage.setItem('pcdvxbp',b.dataset.bpsel)}catch(e){}dvxSide();
});
/* ---- 触って理解する（図の中で試す → その状態のまま計算へ） ---- */
/* ---- 案Y：種族値の肖像（そのポケモンの形。輪は種族値50・100・150）。ghost＝くらべる元の姿、labels＝頂点に名前と値 ---- */
let _dvy=0;
function dvyPortrait(q,o){
  o=o||{};const id='dvy'+(++_dvy),R=o.labels?44:50,ref=150,f=n=>n.toFixed(1);
  const hex=m=>AXO.map((_,k)=>polar(k,R*m).map(f).join(',')).join(' ');
  const pt=x=>AXO.map((si,k)=>polar(k,R*Math.min(1,Math.max(.08,x.s[si]/ref))));
  const P=pt(q),pts=P.map(a=>a.map(f).join(',')).join(' '),c1=COL[q.t[0]],c2=COL[q.t[1]||q.t[0]],g=o.ghost&&o.ghost.no!==q.no?o.ghost:null;
  const labs=o.labels?AXO.map((si,k)=>{const[x,y]=polar(k,R+9);const an=Math.abs(x)<1?'middle':x>0?'start':'end',dy=k===0?-9:k===3?8:-1,d=g?q.s[si]-g.s[si]:0;
    return `<text class="dvy-ln" x="${f(x)}" y="${f(y+dy)}" text-anchor="${an}">${SN[si]}</text><text class="dvy-lv" x="${f(x)}" y="${f(y+dy+11)}" text-anchor="${an}">${q.s[si]}${d?`<tspan class="${d>0?'dvy-up':'dvy-dn'}" dx="2">${d>0?'+':'−'}${Math.abs(d)}</tspan>`:''}</text>`}).join(''):'';
  return `<svg class="dvy-pt" viewBox="${o.labels?'-92 -72 184 146':'-56 -56 112 112'}" ${o.labels?`role="img" aria-label="${esc(q.n)}の種族値：${AXO.map(si=>SN[si]+q.s[si]).join('・')}"`:'aria-hidden="true"'} focusable="false"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient><linearGradient id="${id}h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset=".62" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
    ${[1/3,2/3,1].map(m=>`<polygon class="dvy-ring" points="${hex(m)}"/>`).join('')}${AXO.map((_,k)=>{const[x,y]=polar(k,R);return `<line class="dvy-ring" x1="0" y1="0" x2="${f(x)}" y2="${f(y)}"/>`}).join('')}
    <g class="dvy-body"><polygon points="${pts}" fill="url(#${id})"/><polygon points="${pts}" fill="url(#${id}h)"/><polygon class="dvy-edge" points="${pts}" stroke="url(#${id})"/></g>
    ${g?`<polygon class="dvy-ghost" points="${pt(g).map(a=>a.map(f).join(',')).join(' ')}"/>`:''}${labs}</svg>`;
}
/* この型の実数値（レベル50）を3つ：主に使う攻撃の能力・素早さ・HP。特性で2倍になるときは、その値と印 */
function dvyFigs(M){
  const st=M.st;if(!st)return '';const sv=M.sv,ab=sv.ab&&sv.ab.k,k=st[3]>st[1]?3:1,dbl=k===1&&(ab==='huge-power'||ab==='pure-power');
  const F=[[SN[k],dbl?st[k]*2:st[k],dbl?'×2':''],[SN[5],M.spe!=null?M.spe:st[5],''],[SN[0],st[0],'']];
  return `<dl class="dvy-figs" aria-label="この型の実数値（レベル50）">${F.map(([n,v,x])=>`<div><dt>${esc(n)}</dt><dd>${v}${x?`<small>${x}</small>`:''}</dd></div>`).join('')}</dl>`;
}

/* ---- 案Z：そのポケモンだけの「紋章」と「景色」（公式の絵・輪郭は使わない。形は種族値とタイプから作る） ---- */
/* 紋章：外の枠の丸みは「耐久の割合（HP・防御・特防／合計）」で決まる（硬いほど丸く、攻めるほど角ばる）。
   中の石は種族値の形を6つの面に切って、左上からの光で明るさを変える。いちばん高い能力の位置に石の印 */
function dvzEmblem(q){
  const id='dvz'+(++_dvy),f=n=>n.toFixed(1),R=42,ref=150,tot=q.s.reduce((a,b)=>a+b,0),bulk=(q.s[0]+q.s[2]+q.s[4])/tot;
  const rr=Math.max(0,Math.min(1,(bulk-.44)/.2)),c1=COL[q.t[0]],c2=COL[q.t[1]||q.t[0]];
  const P=AXO.map((si,k)=>polar(k,R*Math.min(1,Math.max(.1,q.s[si]/ref))));
  const round=(rad,t)=>{const V=AXO.map((_,k)=>polar(k,rad)),n=V.length;let d='';
    for(let k=0;k<n;k++){const a=V[(k+n-1)%n],b=V[k],c=V[(k+1)%n],p1=[b[0]+(a[0]-b[0])*t,b[1]+(a[1]-b[1])*t],p2=[b[0]+(c[0]-b[0])*t,b[1]+(c[1]-b[1])*t];
      d+=`${k?'L':'M'}${f(p1[0])},${f(p1[1])}Q${f(b[0])},${f(b[1])} ${f(p2[0])},${f(p2[1])}`}return d+'Z'};
  const t=.06+rr*.44,bez=round(55,t),bez2=round(50,t),bez3=round(27,t);
  const facets=P.map((a,k)=>{const b=P[(k+1)%6],mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2,l=Math.hypot(mx,my)||1,sh=(mx/l)*-.55+(my/l)*-.83;
    return `<polygon points="0,0 ${f(a[0])},${f(a[1])} ${f(b[0])},${f(b[1])}" fill="${sh>0?'#fff':'#000'}" opacity="${(Math.abs(sh)*.3).toFixed(2)}"/>`}).join('');
  const pts=P.map(a=>a.map(f).join(',')).join(' ');let mx=0;AXO.forEach((si,k)=>{if(q.s[si]>q.s[AXO[mx]])mx=k});
  const pegs=AXO.map((_,k)=>{const[x,y]=polar(k,52.5);return k===mx?`<circle class="dvz-jw" cx="${f(x)}" cy="${f(y)}" r="3.4" fill="url(#${id})"/>`:`<circle class="dvz-pg" cx="${f(x)}" cy="${f(y)}" r="1.3"/>`}).join('');
  return `<svg class="dvz-em" viewBox="-60 -60 120 120" aria-hidden="true" focusable="false"><defs>
    <linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>
    <linearGradient id="${id}r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".5" stop-color="#fff" stop-opacity=".18"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient>
    <clipPath id="${id}c"><path d="${bez2}"/></clipPath></defs>
    <path class="dvz-rim" d="${bez}"/><path d="${bez}" fill="none" stroke="url(#${id})" stroke-width="2.4" opacity=".9"/><path d="${bez}" fill="none" stroke="url(#${id}r)" stroke-width="2.4"/>
    <path class="dvz-plate" d="${bez2}"/><path class="dvz-gr" d="${bez3}"/>${AXO.map((_,k)=>{const[x,y]=polar(k,47);return `<line class="dvz-gr" x1="0" y1="0" x2="${f(x)}" y2="${f(y)}"/>`}).join('')}
    <g class="dvz-gem"><polygon points="${pts}" fill="url(#${id})"/>${facets}${P.map(a=>`<line x1="0" y1="0" x2="${f(a[0])}" y2="${f(a[1])}" stroke="#fff" stroke-opacity=".34" stroke-width=".7"/>`).join('')}<polygon points="${pts}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.1" stroke-linejoin="round"/></g>
    <g clip-path="url(#${id}c)"><ellipse cx="-22" cy="-40" rx="52" ry="26" fill="#fff" opacity=".1" transform="rotate(-24)"/></g>${pegs}</svg>`;
}
/* いちばん高い種族値（紋章の石の印が指す能力） */
function dvzTop(q){let m=0;AXO.forEach((si,k)=>{if(q.s[si]>q.s[AXO[m]])m=k});return [SN[AXO[m]],q.s[AXO[m]]]}
/* 景色：タイプごとの模様（色を変えるだけにしない）。1つ目のタイプは紋章のまわり、2つ目は見出し全体に重ねる。
   まだ模様を決めていないタイプは同心の輪（DVZ_ENV に足すだけで全ポケモンに広げられる） */
const DVZ_ENV={
  /* みず：水面にひろがる波紋（だ円の輪） */
  みず:(c,x,y,sd)=>{let o='';for(let i=0;i<7;i++){const r=34+i*(30+sd%7);o+=`<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${(r*.46).toFixed(1)}" fill="none" stroke="${c}" stroke-width="${(1.6-i*.15).toFixed(2)}" opacity="${(.85-i*.11).toFixed(2)}"/>`}return o},
  /* フェアリー：四つ角の小さなきらめき */
  フェアリー:(c,x,y,sd)=>{let o='',r=sd*7+3;for(let i=0;i<14;i++){r=(r*73+41)%997;const px=30+(r%350),py=14+((r*7)%300),s=4+(r%8);
    o+=`<path d="M${px} ${py-s}Q${px} ${py} ${px+s} ${py}Q${px} ${py} ${px} ${py+s}Q${px} ${py} ${px-s} ${py}Q${px} ${py} ${px} ${py-s}Z" fill="${c}" opacity="${(.35+(r%5)*.12).toFixed(2)}"/>`}return o},
  /* ドラゴン：ななめに走る、先のとがった刃のような線（速さと鋭さ） */
  ドラゴン:(c,x,y,sd)=>{let o='';for(let i=0;i<6;i++){const ox=x+70-i*44,oy=y-150+i*14,L=250-i*18,w=9-i;
    o+=`<polygon points="${ox},${oy} ${ox+w},${oy+3} ${ox-L*.55+w*.3},${oy+L} ${ox-L*.55},${oy+L-2}" fill="${c}" opacity="${(.5-i*.06).toFixed(2)}"/>`}return o},
  /* じめん：重なる地層の線 */
  じめん:(c,x,y,sd)=>{let o='';for(let i=0;i<6;i++){const yy=250+i*46,a=10+((sd+i*5)%9);
    o+=`<path d="M-10 ${yy}C80 ${yy-a} 150 ${yy+a} 230 ${yy-a*.4}S350 ${yy+a} 420 ${yy-a}" fill="none" stroke="${c}" stroke-width="${(2.2-i*.2).toFixed(2)}" opacity="${(.7-i*.08).toFixed(2)}"/>`}return o},
  /* ひこう：大きくうねる風の線 */
  ひこう:(c,x,y,sd)=>{let o='';for(let i=0;i<6;i++){const yy=60+i*52,b=40+((sd+i*3)%20);
    o+=`<path d="M-20 ${yy+70}C90 ${yy-b} 200 ${yy+b+30} 300 ${yy-10}S400 ${yy-70} 430 ${yy-90}" fill="none" stroke="${c}" stroke-width="${(2-i*.18).toFixed(2)}" stroke-linecap="round" opacity="${(.75-i*.09).toFixed(2)}"/>`}return o},
  _:(c,x,y)=>{let o='';for(let i=0;i<5;i++)o+=`<circle cx="${x}" cy="${y}" r="${40+i*38}" fill="none" stroke="${c}" stroke-width="1.2" opacity="${(.6-i*.1).toFixed(2)}"/>`;return o}
};
/* ---- そのポケモンだけの景色（2026/12/05）：タイプの色や模様の使い回しではなく、1匹ずつ「らしさ」から作る ----
   id：①印象 ②戦い方 ③すみか ④好きになる所 ⑤景色への置きかえ（docs/design-system/identity.md に全文）。
   draw(c1,c2,F)：F＝紋章の中心。奥（.dvz-far）・主役の形（.dvz-sig）・手前（.dvz-near）の3層。公式の絵・輪郭は使わない。
   ここに無いポケモンはタイプの模様（DVZ_ENV）で描く。足すときは図鑑番号で1つ足す（メガシンカの姿は元の姿と同じ景色） */
const DVZ_ID={
  /* ガブリアス：火山の山にすみ、風の刃を引いて獲物へ飛びこむ（図鑑：音速で飛ぶ・つばさが空気の刃を生む・火山の山。地熱のほら穴・宝石・頭のセンサーは、文字と重なるので景色には入れていない） */
  445:{k:'dive',sig:'風の刃と火山の山',draw:(c1,c2,[fx,fy])=>{let far='',sig='',near='';const hy=fy-18;
    far+=`<path d="M150 ${hy}L206 ${hy-26} 232 ${hy-20} 268 ${hy-62} 300 ${hy-96} 318 ${hy-88} 346 ${hy-150} 366 ${hy-132} 384 ${hy-168} 410 ${hy-150} 410 ${hy}Z" fill="${c2}" opacity=".3"/><path d="M346 ${hy-150}l-12 26 10-6 5 12 8-15 9 4z" fill="${c2}" opacity=".28"/>`;
    far+=`<line x1="0" y1="${hy}" x2="400" y2="${hy}" stroke="${c2}" stroke-width="1" opacity=".55"/>`;
    [340,372,420,486].forEach((y,i)=>{far+=`<path d="M-10 ${y}Q${fx-120} ${y-10-i*3} 410 ${y+4}" fill="none" stroke="${c2}" stroke-width="${(.9+i*.4).toFixed(2)}" opacity="${(.3+i*.07).toFixed(2)}"/>`});
    for(let i=0;i<9;i++){const tx=-70+i*66,w=(.8+Math.abs(i-4)*.2).toFixed(2);far+=`<line x1="${fx}" y1="${fy}" x2="${tx}" y2="540" stroke="${c2}" stroke-width="${w}" opacity=".36"/>`}
    [[150,-20,10,.62],[232,-20,7,.46],[316,-20,5,.34],[60,-20,4,.26]].forEach(([x,y,w,o],i)=>{const dx=fx-x,dy=fy-y,ex=x+dx*.9,ey=y+dy*.9;
      sig+=`<polygon points="${x-w},${y} ${x+w},${y} ${ex.toFixed(1)},${ey.toFixed(1)}" fill="${c1}" opacity="${o}"/>${i<2?`<line x1="${x+w}" y1="${y}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="#fff" stroke-width=".8" opacity=".5"/>`:''}`});
    /* 圧：紋章の足もとに着地の輪とひび。頼れる強さ：太い地面の帯 */
    sig+=`<ellipse cx="${fx}" cy="${fy+41}" rx="60" ry="6" fill="${c2}" opacity=".32"/><ellipse cx="${fx}" cy="${fy+41}" rx="42" ry="3.6" fill="none" stroke="${c2}" stroke-width="1.3" opacity=".8"/>`;
    [[-58,2,-16,4],[62,1,15,3]].forEach(([x,y,dx,dy])=>{sig+=`<path d="M${fx+x} ${fy+41+y}l${dx} ${dy} ${dx*.5} ${-dy*.3}" fill="none" stroke="${c2}" stroke-width="1.3" stroke-linecap="round" opacity=".7"/>`});
    /* 捕食者：刃の先から散って逃げる小さな点（群れ） */
    [[236,246,-9,-3],[222,238,-10,-6],[244,236,-6,-8],[208,250,-12,-1],[228,256,-9,3]].forEach(([x,y,dx,dy])=>{far+=`<circle cx="${x}" cy="${y}" r="1.7" fill="${c1}"/><line x1="${x}" y1="${y}" x2="${x-dx*.5}" y2="${y-dy*.5}" stroke="${c1}" stroke-width=".9" opacity=".55"/>`});
    /* 手前：切られて後ろへ飛ぶ、うろこのようにとがったかけら */
    let r=7;for(let i=0;i<12;i++){r=(r*61+17)%211;const x=fx-150+(r%230),y=fy+34+((r*5)%160),l=4+(r%6);near+=`<path d="M${x} ${y}l${-l*2.2} ${l*.3} ${l*1.2} ${l*.5}z" fill="${c2}" opacity="${(.34+(r%4)*.12).toFixed(2)}"/>`}
    return [far,sig,near]}},
  /* マリルリ：晴れた日の水面に浮かぶ。あわで小さな子を守り、耳で水の中の音を聞く。水面の下に大きな力（図鑑：空気のあわでルリリを包む・おぼれた子を助ける・耳はセンサー・おなかのあわ模様・ひなたぼっこ） */
  184:{k:'deep',sig:'守るあわと水面の下の大きな玉',draw:(c1,c2,[fx,fy])=>{let far='',sig='',near='';
    far+=`<line x1="0" y1="${fy}" x2="400" y2="${fy}" stroke="${c1}" stroke-width="1" opacity=".5"/>`;
    /* 晴れた日の水面の光 */
    [[150,22],[186,12],[212,30],[372,20],[128,8]].forEach(([x,w],i)=>{far+=`<line x1="${x}" y1="${fy-5-(i%2)*5}" x2="${x+w}" y2="${fy-5-(i%2)*5}" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>`});
    /* 耳をすます：水の中へ広がる音の輪 */
    [74,112,156].forEach((rx,i)=>{far+=`<ellipse cx="${fx}" cy="${fy}" rx="${rx}" ry="${(rx*.2).toFixed(1)}" fill="none" stroke="${c1}" stroke-width="${(1.5-i*.3).toFixed(1)}" opacity="${(.7-i*.18).toFixed(2)}"/>`});
    const bx=fx-26,by=fy+168;
    sig+=`<circle cx="${bx}" cy="${by}" r="142" fill="url(#dvzdeep)"/><circle cx="${bx}" cy="${by}" r="142" fill="none" stroke="${c1}" stroke-width="1.6" opacity=".7"/><path d="M${fx-136} ${fy+118}A118 118 0 0 1 ${fx-52} ${fy+52}" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".55"/>`;
    /* おなかのあわ模様 */
    [[-58,-52,20],[-8,-84,12],[-96,-6,11]].forEach(([dx,dy,r])=>{sig+=`<circle cx="${bx+dx}" cy="${by+dy}" r="${r}" fill="#fff" opacity=".2"/>`});
    /* 守るあわ：大きなあわの中に、小さな子 */
    sig+=`<g class="dvz-bob" style="--i:2"><circle cx="${fx-98}" cy="${fy-38}" r="15" fill="${c2}" fill-opacity=".16" stroke="${c1}" stroke-width="1.6" opacity=".95"/><path d="M${fx-108} ${fy-42}a11 11 0 0 1 8-9" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round" opacity=".85"/><circle cx="${fx-96}" cy="${fy-35}" r="4.2" fill="${c2}" opacity=".95"/></g><path d="M${fx-110} ${fy-14}q5 4 10 0M${fx-94} ${fy-12}q4 3 8 0" fill="none" stroke="${c1}" stroke-width="1.3" stroke-linecap="round" opacity=".7"/>`;
    [[-150,60,13,c2],[-118,128,7,c1],[52,64,10,c1],[-190,150,5,c2],[30,150,16,c2],[-60,30,5,c1],[64,196,6,c1]].forEach(([dx,dy,rr,c],i)=>{const x=fx+dx,y=fy+dy;
      near+=`<g class="dvz-bob" style="--i:${i}"><circle cx="${x}" cy="${y}" r="${rr}" fill="${c}" fill-opacity=".14" stroke="${c}" stroke-width="1.3" opacity=".85"/><path d="M${x-rr*.55} ${y-rr*.2}a${rr*.6} ${rr*.6} 0 0 1 ${rr*.45}-${rr*.42}" fill="none" stroke="#fff" stroke-width="1.1" stroke-linecap="round" opacity=".75"/></g>`});
    return [`<defs><radialGradient id="dvzdeep" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="${c2}" stop-opacity=".5"/><stop offset=".55" stop-color="${c1}" stop-opacity=".36"/><stop offset="1" stop-color="${c1}" stop-opacity=".08"/></radialGradient></defs>`+far,sig,near]}},
  /* ペリッパー：波すれすれを飛び、あずかったものを海辺のがけの巣（安全な場所）へ届ける。雨もいっしょに運ぶ（図鑑：空の運び屋・海面すれすれ・けわしいがけに巣・上昇気流／特性あめふらし） */
  279:{k:'front',sig:'がけの巣へ届ける道すじ',draw:(c1,c2,[fx,fy])=>{let far='',sig='',near='';
    [70,108,150,196,246].forEach((rx,i)=>{far+=`<ellipse cx="236" cy="86" rx="${rx}" ry="${(rx*.56).toFixed(1)}" transform="rotate(-14 236 86)" fill="none" stroke="${c2}" stroke-width="${(1.5-i*.18).toFixed(2)}" opacity="${(.56-i*.08).toFixed(2)}"/>`});
    far+=`<path d="M-10 496q52-12 104 0t104 0 104 0 108 0" fill="none" stroke="${c1}" stroke-width="1.2" opacity=".5"/><path d="M-10 512q52-10 104 0t104 0 104 0 108 0" fill="none" stroke="${c1}" stroke-width="1" opacity=".34"/>`;
    /* けわしい海辺のがけと、上昇気流 */
    far+=`<path d="M410 ${fy-134}L360 ${fy-134} 360 ${fy-124} 378 ${fy-122} 374 ${fy-40} 384 ${fy-34} 380 ${fy+70} 388 ${fy+76} 384 ${fy+214} 410 ${fy+214}Z" fill="${c2}" opacity=".34"/>`;
    [366,374].forEach((x,i)=>{far+=`<path d="M${x} ${fy+190}q-8-50 0-96t0-160" fill="none" stroke="${c2}" stroke-width="1" stroke-dasharray="1 6" stroke-linecap="round" opacity="${.6-i*.2}"/>`});
    /* 道すじ：波すれすれ → 紋章 → がけの巣 */
    sig+=`<path d="M-20 474C70 484 140 478 196 410S262 ${fy+10} ${fx} ${fy-4}S352 ${fy-60} 364 ${fy-134}" fill="none" stroke="${c2}" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="2 11" opacity=".95"/>`;
    sig+=`<path d="M355 ${fy-140}h24" fill="none" stroke="${c2}" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="367" cy="${fy-146}" rx="3.6" ry="4.6" fill="#fff" opacity=".92"/>`;
    /* 来てくれる安心：巣のまわりのあかり。運ぶ役：道すじの上の。海辺の暮らし：波に浮いて休む印 */
    sig+=`<circle cx="367" cy="${fy-146}" r="22" fill="#fff" opacity=".1"/>`;
    far+=`<path d="M52 494q8 7 16 0" fill="none" stroke="${c2}" stroke-width="2" stroke-linecap="round" opacity=".8"/><circle cx="60" cy="490" r="2" fill="${c2}" opacity=".8"/>`;
    sig+=`<path d="M150 ${fy+36}q28-16 56 0t56 0 56 0 40 0" fill="none" stroke="${c1}" stroke-width="9" stroke-linecap="round" opacity=".3"/>`;
    let r=5,d='';for(let i=0;i<30;i++){r=(r*53+29)%199;const x=160+(r%188),y=fy+52+((r*3)%140);d+=`M${x} ${y}l-6 17`}
    near+=`<path class="dvz-rainf" d="${d}" fill="none" stroke="${c1}" stroke-width="1.5" stroke-linecap="round" opacity=".75"/>`;
    return [far,sig,near]}},
  /* カビゴン：食べて眠るだけ。おなかの上で子どもが遊べるほどおとなしい。本気を出すとすごい力（図鑑） */
  143:{k:'sleep',sig:'寝息をたてる大きな丘',draw:(c1,c2,[fx,fy])=>{let far='',sig='',near='';
    [0,1,2].forEach(i=>{far+=`<path d="M${fx-46-i*26} ${fy-70-i*34}q${46+i*26}-${22+i*8} ${92+i*52} 0" fill="none" stroke="${c1}" stroke-width="${1.6-i*.3}" stroke-linecap="round" opacity="${.6-i*.16}" class="dvz-zz" style="--i:${i}"/>`});
    sig+=`<g class="dvz-breath"><path d="M-30 540C-10 ${fy+60} 150 ${fy+8} 250 ${fy+8}S440 ${fy+60} 450 540Z" fill="url(#dvzhill)"/><path d="M-10 ${fy+170}C40 ${fy+56} 160 ${fy+8} 250 ${fy+8}S400 ${fy+40} 420 ${fy+130}" fill="none" stroke="${c1}" stroke-width="1.8" opacity=".75"/><path d="M110 ${fy+58}Q176 ${fy+20} 250 ${fy+20}" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".5"/></g>`;
    /* おなかの上で遊ぶ、小さな2つ */
    [[372,0],[388,1]].forEach(([x,i])=>{sig+=`<circle class="dvz-hop" style="--i:${i}" cx="${x}" cy="${fy+44+i*6}" r="${4.2-i}" fill="#fff" opacity=".9"/>`});
    /* 食べたあと：転がる木の実 */
    [[150,170,6],[176,186,4],[330,176,5],[356,150,3.5],[120,196,3]].forEach(([x,dy,r])=>{near+=`<circle cx="${x}" cy="${fy+dy}" r="${r}" fill="${c1}" fill-opacity=".2" stroke="${c1}" stroke-width="1.2" opacity=".8"/>`});
    return [`<defs><linearGradient id="dvzhill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}" stop-opacity=".55"/><stop offset="1" stop-color="${c1}" stop-opacity=".06"/></linearGradient></defs>`+far,sig,near]}},
  /* ミミッキュ：さびしがり。日の当たらない暗い所にすみ、こわい姿を古い布でかくして、人やポケモンに近づこうとする（図鑑） */
  778:{k:'veil',sig:'ぬい目のある布と遠いあかり',draw:(c1,c2,[fx,fy])=>{let far='',sig='',near='';
    /* 遠くの、あたたかいあかり（近づきたい相手） */
    far+=`<circle cx="356" cy="${fy-150}" r="40" fill="${c2}" opacity=".12"/><circle cx="356" cy="${fy-150}" r="20" fill="${c2}" opacity=".2"/><circle cx="356" cy="${fy-150}" r="7" fill="#fff" opacity=".9"/>`;
    /* 布：上からたれて、すそがほつれている。ぬい目 */
    const hem=`M120 ${fy+40}l22 14 20-12 24 16 22-14 26 12 20-14 24 16 22-12 26 14 22-12 24 10 20-8V540H120Z`;
    sig+=`<g class="dvz-sway"><path d="${hem}" fill="${c1}" opacity=".3"/><path d="M120 ${fy+40}l22 14 20-12 24 16 22-14 26 12 20-14 24 16 22-12 26 14 22-12 24 10 20-8" fill="none" stroke="${c1}" stroke-width="1.6" stroke-linejoin="round" opacity=".85"/><path d="M196 ${fy+70}V${fy+230}" stroke="${c1}" stroke-width="1.5" stroke-dasharray="6 6" opacity=".8"/><path d="M300 ${fy+96}l18 30" stroke="${c1}" stroke-width="1.5" stroke-dasharray="5 5" opacity=".7"/><rect x="246" y="${fy+120}" width="22" height="18" rx="2" fill="none" stroke="${c1}" stroke-width="1.3" stroke-dasharray="4 3" opacity=".7"/></g>`;
    /* 布の下からのびて、あかりに届かない細いかげ */
    sig+=`<path d="M236 ${fy+52}C232 ${fy-30} 300 ${fy-60} 322 ${fy-104}" fill="none" stroke="${c1}" stroke-width="2" stroke-linecap="round" opacity=".75"/><circle cx="324" cy="${fy-108}" r="2.6" fill="${c1}"/>`;
    [[170,-120],[224,-150],[282,-190],[150,-40],[380,-70]].forEach(([x,dy],i)=>{near+=`<circle cx="${x}" cy="${fy+dy}" r="${1.2+i%2}" fill="${c2}" opacity=".6"/>`});
    return [far,sig,near]}},
  /* ゲンガー：満月の夜、人のかげになりすまして追いこし、おどろかせて笑う。ひそむと、あたりが冷える（図鑑） */
  94:{k:'shadow',sig:'追いこしていく、もう1つのかげ',draw:(c1,c2,[fx,fy])=>{let far='',sig='',near='';
    far+=`<circle cx="392" cy="${fy-196}" r="50" fill="#fff" opacity=".16"/><circle cx="392" cy="${fy-196}" r="50" fill="none" stroke="#fff" stroke-width="1" opacity=".45"/>`;
    far+=`<line x1="0" y1="${fy+44}" x2="400" y2="${fy+44}" stroke="${c1}" stroke-width="1" opacity=".4"/>`;
    /* 紋章のほんとうのかげ */
    sig+=`<path d="M${fx-40} ${fy+44}L${fx+40} ${fy+44} ${fx-70} ${fy+210} ${fx-190} ${fy+210}Z" fill="${c1}" opacity=".22"/>`;
    /* 勝手に動く、もう1つのかげ（少し大きく、ふちがゆらぐ） */
    sig+=`<g class="dvz-slip"><path d="M${fx-52} ${fy+44}L${fx+24} ${fy+44}Q${fx-40} ${fy+120} ${fx-150} ${fy+236}q-14 6-26-2-10 10-24 0-12 8-26-2-10 8-22-4Q${fx-170} ${fy+120} ${fx-52} ${fy+44}Z" fill="${c1}" opacity=".42"/><path d="M${fx-176} ${fy+196}q16 12 34 0" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".55"/></g>`;
    /* 冷える：下がっていく目もり */
    [0,1,2,3,4].forEach(i=>{near+=`<line x1="${384-i*3}" y1="${fy+70+i*22}" x2="396" y2="${fy+70+i*22}" stroke="${c2}" stroke-width="1.3" opacity="${.8-i*.12}"/>`});
    [[150,96],[204,150],[262,84],[340,170]].forEach(([x,dy])=>{near+=`<path d="M${x} ${fy+dy-4}v8M${x-4} ${fy+dy}h8" stroke="#fff" stroke-width="1" opacity=".5"/>`});
    return [far,sig,near]}},
  /* ハッサム：はがねのかたさ。重いはさみで岩もくだく。はねは飛ぶためではなく、体が熱くなりすぎないようにあおぐ（図鑑） */
  212:{k:'forge',sig:'しめつける2本のはがねと放熱',draw:(c1,c2,[fx,fy])=>{let far='',sig='',near='';
    for(let i=0;i<9;i++){far+=`<line x1="${130+i*34}" y1="${fy+60}" x2="${130+i*34}" y2="${fy+60+(i%4?6:13)}" stroke="${c2}" stroke-width="1.2" opacity=".6"/>`}
    far+=`<line x1="110" y1="${fy+60}" x2="410" y2="${fy+60}" stroke="${c2}" stroke-width="1" opacity=".5"/>`;
    /* 上と下から、紋章の1点へしめつける厚い板 */
    sig+=`<path d="M150 ${fy+84}L${fx-56} ${fy+4}l6 20L158 ${fy+118}Z" fill="${c2}" opacity=".34"/><path d="M150 ${fy+84}L${fx-56} ${fy+4}" stroke="#fff" stroke-width="1" opacity=".5"/>`;
    sig+=`<path d="M420 ${fy+70}L${fx+56} ${fy+4}l-6 20L420 ${fy+104}Z" fill="${c2}" opacity=".34"/><path d="M420 ${fy+70}L${fx+56} ${fy+4}" stroke="#fff" stroke-width="1" opacity=".5"/>`;
    [[-62,-4,-9,-7],[-66,10,-11,0],[62,-4,9,-7],[66,10,11,0]].forEach(([x,y,dx,dy])=>{sig+=`<line x1="${fx+x}" y1="${fy+y}" x2="${fx+x+dx}" y2="${fy+y+dy}" stroke="${c1}" stroke-width="1.4" stroke-linecap="round" opacity=".85"/>`});
    /* 放熱：はねであおぐ細かい波 */
    [0,1,2,3].forEach(i=>{near+=`<path class="dvz-vent" style="--i:${i}" d="M${[fx-74,fx-86,fx+74,fx+86][i]} ${fy-8}q4-6 0-12t0-12 0-12" fill="none" stroke="${c1}" stroke-width="1.4" stroke-linecap="round" opacity="${.75-i*.1}"/>`});
    return [far,sig,near]}},
  /* サーナイト：心を通わせたトレーナーを命がけで守る。未来を読む。重力を感じず浮かぶ。小さなブラックホールを作る（図鑑） */
  282:{k:'guard',sig:'包みこむ2つの弧と、そらされる危険',draw:(c1,c2,[fx,fy])=>{let far='',sig='',near='';
    /* 危険：遠くから来る線が、小さな黒い点へ曲げられる */
    far+=`<circle cx="176" cy="${fy-42}" r="8" fill="#000" opacity=".55"/><circle cx="176" cy="${fy-42}" r="13" fill="none" stroke="${c1}" stroke-width="1.2" opacity=".7"/>`;
    [[-150,.7],[-110,.55],[-70,.4]].forEach(([dy,o])=>{far+=`<path d="M-10 ${fy+dy}Q120 ${fy+dy+20} 170 ${fy-46}" fill="none" stroke="${c1}" stroke-width="1.2" opacity="${o}"/>`});
    /* 守り：紋章を両側から包む弧（内側ほど明るい） */
    [[78,1.8,.85],[100,1.3,.55],[124,1,.34]].forEach(([r,w,o])=>{sig+=`<path d="M${fx-r*.62} ${fy-r*.78}A${r} ${r} 0 0 0 ${fx-r*.62} ${fy+r*.78}" fill="none" stroke="${c2}" stroke-width="${w}" stroke-linecap="round" opacity="${o}"/><path d="M${fx+r*.62} ${fy-r*.78}A${r} ${r} 0 0 1 ${fx+r*.62} ${fy+r*.78}" fill="none" stroke="${c2}" stroke-width="${w}" stroke-linecap="round" opacity="${o}"/>`});
    sig+=`<circle cx="${fx}" cy="${fy}" r="92" fill="${c2}" opacity=".1"/>`;
    /* 未来を読む：少し先の位置に、点線のもう1つの弧 */
    sig+=`<path d="M${fx-112} ${fy+124}A150 150 0 0 0 ${fx+60} ${fy+180}" fill="none" stroke="${c1}" stroke-width="1.2" stroke-dasharray="2 7" stroke-linecap="round" opacity=".7"/>`;
    /* 重力がない：上へただよう粒 */
    [[160,150,2.6],[214,196,1.8],[262,120,2.2],[344,170,3],[378,110,1.6],[300,220,2],[120,210,1.6]].forEach(([x,dy,r],i)=>{near+=`<circle class="dvz-rise" style="--i:${i}" cx="${x}" cy="${fy+dy}" r="${r}" fill="${i%2?c1:c2}" opacity=".75"/>`});
    return [far,sig,near]}},
  /* ウルガモス：火山灰で空が暗くなったとき、太陽の代わりになった。燃えるりんぷんをまき、寒さに苦しむものを救う（図鑑） */
  637:{k:'sun',sig:'灰の空にのぼる、もう1つの太陽',draw:(c1,c2,[fx,fy])=>{let far='',sig='',near='';
    /* 灰の空 */
    [[-250,.34],[-222,.26],[-190,.2]].forEach(([dy,o],i)=>{far+=`<path d="M-10 ${fy+dy}q60-${10+i*3} 120 0t120 0 120 0 70 0" fill="none" stroke="#888" stroke-width="${12-i*3}" stroke-linecap="round" opacity="${o}"/>`});
    /* 太陽：紋章の後ろの円と、6まいのはねの光 */
    sig+=`<circle cx="${fx}" cy="${fy}" r="118" fill="url(#dvzsun)"/><circle cx="${fx}" cy="${fy}" r="84" fill="none" stroke="${c2}" stroke-width="1.4" opacity=".7"/>`;
    for(let i=0;i<6;i++){const a=(-90+[-75,-45,-15,15,45,75][i])*Math.PI/180,r1=96,r2=142+(i%2)*14,w=.07;
      sig+=`<path d="M${(fx+Math.cos(a-w)*r1).toFixed(1)} ${(fy+Math.sin(a-w)*r1).toFixed(1)}L${(fx+Math.cos(a)*r2).toFixed(1)} ${(fy+Math.sin(a)*r2).toFixed(1)} ${(fx+Math.cos(a+w)*r1).toFixed(1)} ${(fy+Math.sin(a+w)*r1).toFixed(1)}Z" fill="${c2}" opacity=".34"/>`}
    /* 降ってくる火の粉（りんぷん） */
    let r=11;for(let i=0;i<16;i++){r=(r*37+11)%193;const x=140+(r%250),y=fy+70+((r*7)%190),s=2+(r%3);near+=`<path class="dvz-ember" style="--i:${i%7}" d="M${x} ${y-s}l${s*.7} ${s}-${s*.7} ${s}-${s*.7}-${s}z" fill="${i%3?c2:'#fff'}" opacity=".85"/>`}
    return [`<defs><radialGradient id="dvzsun"><stop offset="0" stop-color="${c2}" stop-opacity=".5"/><stop offset=".6" stop-color="${c2}" stop-opacity=".2"/><stop offset="1" stop-color="${c2}" stop-opacity="0"/></radialGradient></defs>`+far,sig,near]}},
  /* ギルガルド：代々の王につかえ、王の素質を見ぬく。守りの構えでは、はがねの体と霊力の壁で攻撃をへらす（図鑑）。戦いでは剣と盾を切りかえる */
  681:{k:'stance',sig:'王の間の1本の剣すじと、盾の壁',draw:(c1,c2,[fx,fy])=>{let far='',sig='',near='';
    /* 王の間：奥へ並ぶ柱 */
    [[150,.3,1],[196,.4,1.4],[236,.5,1.8]].forEach(([x,o,w])=>{far+=`<line x1="${x}" y1="${fy-250}" x2="${x}" y2="${fy+250}" stroke="${c1}" stroke-width="${w}" opacity="${o}"/><line x1="${x+2*(fx-x)}" y1="${fy-250}" x2="${x+2*(fx-x)}" y2="${fy+250}" stroke="${c1}" stroke-width="${w}" opacity="${o}"/>`});
    /* 見ぬいた1人をしめす、小さな3つのしるし */
    [[-16,3],[0,4.6],[16,3]].forEach(([dx,r])=>{far+=`<path d="M${fx+dx} ${160-r}l${r*.8} ${r}-${r*.8} ${r}-${r*.8}-${r}z" fill="#fff" opacity=".85"/>`});
    /* 剣：上からまっすぐ下りる光のすじと、つば */
    sig+=`<g class="dvz-blade"><path d="M${fx-5} ${fy-270}L${fx+5} ${fy-270} ${fx+2} ${fy+230} ${fx} ${fy+246} ${fx-2} ${fy+230}Z" fill="${c1}" opacity=".6"/><line x1="${fx}" y1="${fy-270}" x2="${fx}" y2="${fy+236}" stroke="#fff" stroke-width=".9" opacity=".6"/><path d="M${fx-46} ${fy+70}h92" stroke="${c1}" stroke-width="3" stroke-linecap="round" opacity=".8"/></g>`;
    /* 盾：紋章の前に重なる、霊力の壁 */
    sig+=`<g class="dvz-ward">`+[[86,.75],[108,.5],[132,.3]].map(([r,o])=>`<path d="M${fx-r} ${fy-r*.5}Q${fx-r} ${fy+r*.9} ${fx} ${fy+r*1.16}Q${fx+r} ${fy+r*.9} ${fx+r} ${fy-r*.5}" fill="none" stroke="${c2}" stroke-width="1.6" opacity="${o}"/>`).join('')+`</g>`;
    [[170,120],[214,180],[372,140],[392,200],[150,220]].forEach(([x,dy],i)=>{near+=`<path d="M${x} ${fy+dy}v${8+i*2}" stroke="${c2}" stroke-width="1.2" stroke-linecap="round" opacity=".6"/>`});
    return [far,sig,near]}},
  /* メタモン：見たものに変身する。思い出して変身すると、細かい所をまちがえる。笑うと変身がとける（図鑑） */
  132:{k:'copy',sig:'お手本と、少しまちがえた写し',draw:(c1,c2,[fx,fy])=>{let far='',sig='',near='';
    const hex=(cx,cy,r)=>[0,1,2,3,4,5].map(i=>{const a=(i*60-90)*Math.PI/180;return `${(cx+Math.cos(a)*r).toFixed(1)},${(cy+Math.sin(a)*r).toFixed(1)}`}).join(' ');
    /* 鏡の線 */
    far+=`<line x1="238" y1="${fy-240}" x2="238" y2="${fy+250}" stroke="${c1}" stroke-width="1" stroke-dasharray="3 6" opacity=".55"/>`;
    /* 写し：六角形になろうとして、角を1つまるくまちがえた形（だんだん、やわらかい形にもどる） */
    sig+=`<g class="dvz-wob"><path d="M168 ${fy-52}L213 ${fy-26} 213 ${fy+26} 168 ${fy+52}Q118 ${fy+44} 123 ${fy+26}L123 ${fy-26}Z" fill="${c1}" fill-opacity=".14" stroke="${c1}" stroke-width="1.8" stroke-linejoin="round" opacity=".9"/></g>`;
    sig+=`<polygon points="${hex(fx,fy,66)}" fill="none" stroke="${c1}" stroke-width="1" stroke-dasharray="2 5" opacity=".7"/>`;
    [[150,150,34,.7],[214,206,24,.5],[300,176,30,.6],[366,224,18,.4]].forEach(([x,dy,r,o],i)=>{const y=fy+dy,k=i/3;
      sig+=`<path d="M${x} ${y-r}Q${x+r*(1+k*.2)} ${y-r*(1-k*.5)} ${x+r*.87} ${y+r*.5}Q${x+r*.2} ${y+r*(1+k*.3)} ${x-r*.87} ${y+r*.5}Q${x-r*(1+k*.3)} ${y-r*.4} ${x} ${y-r}Z" fill="${c1}" fill-opacity="${.08+k*.08}" stroke="${c1}" stroke-width="1.3" opacity="${o}"/>`});
    [[262,96],[340,120],[186,250]].forEach(([x,dy])=>{near+=`<circle cx="${x}" cy="${fy+dy}" r="2.4" fill="${c1}" opacity=".6"/>`});
    return [far,sig,near]}}
};
const DVZ_STUDY=[143,778,94,212,282,637,681,132];
try{const q=new URLSearchParams(location.search).get('dxstudy');if(q==='1')localStorage.setItem('pcdxstudy','1');else if(q==='0')localStorage.removeItem('pcdxstudy');
  if(localStorage.getItem('pcdxstudy')==='1'&&typeof DXREF!=='undefined')DVZ_STUDY.forEach(n=>DXREF.add(n))}catch(e){}
function dvzEnv(q){
  const sd=q.s.reduce((a,b)=>a+b,0)%17,t1=q.t[0],t2=q.t[1],e=k=>DVZ_ENV[k]||DVZ_ENV._,base=byNo[q.base]||q,I=DVZ_ID[q.no]||DVZ_ID[base.no];
  const head=`<svg class="dvz-env${I?' dvz-own dvz-k-'+I.k:''}" data-e1="${t1}"${t2?` data-e2="${t2}"`:''}${I?` data-id="${base.no}" data-sig="${esc(I.sig)}"`:''} viewBox="0 0 400 520" preserveAspectRatio="xMaxYMin slice" aria-hidden="true" focusable="false">`;
  if(I){const[far,sig,near]=I.draw('var(--t1)','var(--t2)',[309,typeof FORM_SWITCH!=='undefined'&&FORM_SWITCH[base.no]?334:288]);return `${head}<g class="dvz-e1"><g class="dvz-far">${far}</g><g class="dvz-sig">${sig}</g></g><g class="dvz-e2 dvz-near">${near}</g></svg>`}
  return `${head}<g class="dvz-e1">${e(t1)('var(--t1)',318,318,sd)}</g>${t2?`<g class="dvz-e2">${e(t2)('var(--t2)',318,318,sd)}</g>`:''}</svg>`;
}
const DVX_LAB={};
const dvxLabState=no=>DVX_LAB[no]||(DVX_LAB[no]={});
const dvxCalcBtn=(v,t)=>`<button type="button" class="dvx-b2 dvx-b-alt" data-dvxk="alt" data-dvxcalc="${esc(v)}">${SVG(DXU_IC.calc,18)}<span>${dsJw(esc(t))}</span></button>`;
/* マリルリ：ちからもちと積み技。攻撃とHPの「計算上の値」（ダメージではない） */
function dvxPowCalc(M,A,S){
  const k=DS_STK[A.su.k],q=M.form||M.p,dbl=(A.ab==='huge-power'||A.ab==='pure-power')&&k===1,H=M.st[0],drum=A.su.id===187;
  const on=!dbl||S.ab!==false,base=(dbl&&on?2:1)*M.st[k],v=S.drum?Math.floor(base*dsMul(A.su.st)):base;
  return {k,q,dbl,drum,H,v,hp:S.drum&&drum?H-Math.floor(H/2):H,max:Math.floor((dbl?2:1)*M.st[k]*dsMul(A.su.st)),other:dbl?(ABD[q.no]||[]).map(a=>a[0]).filter(a=>a!==A.ab):[]};
}
function dvxLabPow(M,A){
  const S=dvxLabState(M.p.no),C=dvxPowCalc(M,A,S),{k,dbl,drum,H}=C,ab=ABN[A.ab]||A.ab,sn=SN[k];
  const off=dbl&&S.ab===false,msg=S.drum
    ?`${A.su.n}で${drum?'HPを半分使い、':''}${sn}が${drum?'最大（+6）':`+${A.su.st}`}になりました。${off?`${ab}がないので、${sn}は${C.v}です。`:dbl?`${ab}とあわせて、もとの${Math.round(C.v/M.st[k])}倍です。`:''}`
    :dbl?(off?`${ab}がないと、${sn}は${M.st[k]}。半分になります。`:`${ab}によって、${sn}が2倍になっています。`):`${A.su.n}を試すと、${sn}がどこまで上がるか分かります。`;
  const cta=S.drum||off?dvxCalcBtn('lab',`この状態でダメージ計算（${[S.drum?`${sn}+${A.su.st}`:'',off?`特性${ABN[C.other[0]]||''}`:''].filter(Boolean).join('・')}）`):'';
  return `<div class="dvx-lab" data-lab="pow" data-no="${M.p.no}">
    <div class="dvx-rd">
      <div class="dvx-rdi dvy-atk"><span class="dvx-ql">${esc(sn)}の計算上の値</span><span class="dvy-big"><b class="dvx-rdv">${C.v}</b><span class="dvy-x${C.v>M.st[k]?' is-up':''}" aria-hidden="true">×${+(C.v/M.st[k]).toFixed(1)}</span></span><span class="dvx-sr">もとの${M.st[k]}の${+(C.v/M.st[k]).toFixed(1)}倍</span>
        <span class="dvy-scale" aria-hidden="true"><i class="dvx-rdb" data-anim="a" style="--w:${(C.v/C.max*100).toFixed(1)}%"></i>${[...new Set([M.st[k],dbl?M.st[k]*2:0,C.max].filter(Boolean))].map(t=>`<span class="dvy-tk${t===C.v?' is-on':''}" style="--x:${(t/C.max*100).toFixed(1)}%">${t}</span>`).join('')}</span></div>
      <div class="dvx-rdi dvy-hp"><span class="dvx-ql">残りHP</span><b class="dvx-rdv">${C.hp}<small> / ${H}</small></b><i class="dvx-rdb${C.hp<H?' is-cost':''}" data-anim="h" style="--w:${(C.hp/H*100).toFixed(1)}%" aria-hidden="true"></i></div>
    </div>
    <ul class="dvx-ctl">
      ${dbl?`<li><span><b>${esc(ab)}</b><small>${esc(sn)}が2倍になる特性</small></span><button type="button" class="dvx-sw2" role="switch" aria-checked="${!off}" data-lab-ab><span class="dvx-sr">${esc(ab)}</span><span aria-hidden="true">${off?'無効':'有効'}</span></button></li>`:''}
      <li><span><b>${esc(A.su.n)}</b><small>${drum?`HPを半分使って、${esc(sn)}を最大まで上げる`:`${esc(sn)}を${A.su.st}段階上げる`}</small></span><button type="button" class="dvx-try" data-lab-drum aria-pressed="${!!S.drum}">${S.drum?'もとに戻す':'試してみる'}</button></li>
    </ul>
    <p class="dvx-msg" role="status" aria-live="polite">${esc(msg)}</p>
    ${cta||`<p class="dvx-hint">試した状態のまま、ダメージ計算に進めます。</p>`}
    <p class="dvx-prov">この型・レベル50の値です。${drum?'HPが満タンのときに成功した場合で、':''}持ち物${M.sv.it&&M.sv.it.k?`（${esc(ITEMN[M.sv.it.k]||'')}）`:''}の回復は入れていません。ダメージの量ではありません。${dbl?`「無効」は特性が${esc(C.other.map(a=>ABN[a]).join('・'))}の場合です。`:''}</p>
  </div>`;
}
/* ペリッパー：あめを降らせる。ふだんとあめの中を並べ、いまの列を強く */
function dvxMates(M,A){
  const w=A.w,gain=(typeof WX_GAIN!=='undefined'&&WX_GAIN[w])||[];
  const abOf=x=>x.base?[x.ab]:(ABD[x.no]||[]).map(a=>a[0]);
  const gainTxt=x=>{const r=[];const a=abOf(x).find(k=>gain.includes(k));
    if(a)r.push(`${ABN[a]}${a==='swift-swim'?'で素早さ2倍':''}${!x.base&&abOf(x).length>1?'（特性しだい）':''}`);
    if(w==='rain'&&x.t.includes('みず'))r.push('みず技1.5倍');if(w==='sun'&&x.t.includes('ほのお'))r.push('ほのお技1.5倍');return r};
  return (M.row&&M.row.tm||[]).map(([id,v])=>{const x=dvxMateForm(M.f,id);return x?{q:x,v,g:gainTxt(x)}:null}).filter(Boolean).slice(0,3);
}
function dvxLabRain(M,A){
  const w=A.w,wn=GM_WN[w],q=M.form||M.p,S=dvxLabState(M.p.no),on=!!S.rain;
  const wb=mvInfo(311)||{},th=mvInfo(87)||{},hu=mvInfo(542)||{},tm=dvxMates(M,A);
  const R=w==='rain'?[['ダメージの補正','みず技','×1','×1.5'],['ダメージの補正','ほのお技','×1','×0.5'],['技が変わる',mName(311),`威力${wb.pow}・ノーマル`,`威力${wb.pow*2}・みず`],
    ['命中',`${mName(87)}・${mName(542)}`,`${th.acc}%・${hu.acc}%`,'必ず当たる'],['素早さ','すいすいのポケモン','×1','×2']]:(DX_WXFXL[w]||[]).map(([a,b])=>['',a,'—',b]);
  return `<div class="dvx-lab dvx-labr${on?' is-on':''}" data-lab="rain" data-no="${M.p.no}">
    <div class="dvx-fld2 dvy-sky"><span class="dvx-drops" aria-hidden="true"></span><span class="dvy-cloud" aria-hidden="true"></span><span>こちら</span><b>${on?`${esc(wn)}（場全体）`:'天気なし'}</b><span>あいて</span></div>
    <div class="dvx-ctl1"><button type="button" class="dvx-try" data-lab-rain aria-pressed="${on}">${on?`${esc(wn)}をやませる`:`${esc(wn)}を降らせる`}</button>
      <p class="dvx-msg" role="status" aria-live="polite">${on?`いま場全体が${esc(wn)}。こちらにもあいてにも同じように効きます。`:`${esc(q.n)}が場に出ると、こうなります。`}</p></div>
    <table class="dvx-wxt"><caption class="dvx-sr">${esc(wn)}で変わること</caption><thead><tr><th scope="col">変わること</th><th scope="col" class="dvx-c0">ふだん</th><th scope="col" class="dvx-c1">${esc(wn)}の中</th></tr></thead>
      <tbody>${R.map(([g,a,o,n])=>`<tr><th scope="row">${g?`<small>${esc(g)}</small>`:''}${dvxDots(a)}</th><td class="dvx-c0">${dvxDots(o)}</td><td class="dvx-c1">${dvxDots(n)}</td></tr>`).join('')}</tbody></table>
    ${tm.length?`<h4 class="dvx-matesh">一緒に使われた仲間</h4><p class="dvx-sigl">${esc(dvxWhen(M))}に同じパーティに入っていた割合。一緒に使われたというだけで、${esc(wn)}が理由とは限りません。</p>
    <ol class="dvx-mates">${tm.map(({q:x,v,g})=>`<li><a href="#/p/${x.no}"><span class="dvx-fcm" aria-hidden="true">${stamp(x)}</span><span class="dvx-mn"><b>${esc(x.n)}</b>${g.length?`<span class="dvx-gl"><span class="dvx-glk">${esc(wn)}なら</span>${g.map(t=>`<span class="dvx-gain">${esc(t)}</span>`).join('')}</span>`:`<small>${esc(wn)}で変わる特性・タイプはない</small>`}</span><span class="dvx-mp">${dxuPct(v)}</span></a></li>`).join('')}</ol>`:''}
    ${on?dvxCalcBtn('wx:'+w,`${wn}の中でダメージ計算`):`<p class="dvx-hint">降らせると、${esc(wn)}の中のままダメージ計算に進めます。</p>`}
  </div>`;
}
/* ガブリアス：姿を選ぶと、この図の中だけ入れかわる（ページの姿は変えない。ページを開くのは下のリンク） */
function dvxLabForms(M){
  const F=M.forms,S=dvxLabState(M.p.no);if(S.form==null||!F.some(f=>f.q.no===S.form))S.form=M.p.no;
  const b0=F[0].q,x=F.find(f=>f.q.no===S.form).q,sv=dvxFormSet(M.f,x),ab=x.base?x.ab:(sv&&sv.ab&&sv.ab.k)||((ABD[x.no]||[])[0]||[])[0];
  const st=DVX_ST.map(([n,k,i,c])=>({n,k,c,v:x.s[i],d:x.s[i]-b0.s[i]})),dd=dvxDefDiff(b0,x),ty=x.t.join('・')!==b0.t.join('・');
  const up=st.filter(s=>s.d>0),dn=st.filter(s=>s.d<0),nm=dxuFormName(x);
  const L=x.no===b0.no?[`${dvxFormRole(x,sv)}`,'メガストーンを持たないので、ほかの持ち物を選べる']
    :[up.length?`${up.map(s=>`${s.n}${dvxSg(s.d)}`).join('・')}`:'',dn.length?`代わりに${dn.map(s=>`${s.n}${dvxSg(s.d)}`).join('・')}`:'',ab?`特性は${ABN[ab]||ab}`:'',ty?`タイプは${x.t.join('・')}`:'',
      dd.better.length?`受けにくくなる：${dd.better.join('・')}`:'',dd.worse.length?`受けやすくなる：${dd.worse.join('・')}`:''].filter(Boolean);
  const cta=x.no!==M.p.no?(sv?dvxCalcBtn('form:'+x.no,`${nm}の型でダメージ計算`):`<p class="dvx-hint">${esc(nm)}は集計の型がないので、ページを開いて型・育成から計算できます。</p>`)+`<p class="fam-pills dvx-fgo"><a href="#/p/${x.no}"><span>${esc(nm)}のページを開く</span><span aria-hidden="true">›</span></a></p>`
    :`<p class="dvx-hint">ほかの姿を選ぶと、その姿の型のままダメージ計算に進めます。</p>`;
  return `<div class="dvx-lab" data-lab="forms" data-no="${M.p.no}">
    <div class="dvx-fsel" role="group" aria-label="くらべる姿">${F.map(({q})=>`<button type="button" data-lab-form="${q.no}" aria-pressed="${q.no===x.no}"><span class="dvx-fcm" aria-hidden="true">${stamp(q)}</span><span>${esc(dxuFormName(q))}</span>${q.no===M.p.no?'<small>表示中</small>':''}</button>`).join('')}</div>
    <div class="dvx-fview" style="--ty1:${COL[x.t[0]]};--ty2:${COL[x.t[1]||x.t[0]]}">
      <span class="dvx-emb dvy-radar">${dvyPortrait(x,{ghost:b0,labels:true})}${x.no!==b0.no?`<span class="dvy-lg" aria-hidden="true"><i></i>点線は${esc(dxuFormName(b0))}</span>`:''}</span>
      <div class="dvx-fms">${st.map(s=>`<div class="dvx-fm"><span><b>${s.n}</b>${s.k?`<small>${s.k}</small>`:''}</span><b class="dvx-fmv">${s.v}${x.no!==b0.no&&s.d?`<small class="${s.d>0?'dvx-up':'dvx-dn'}">${dvxSg(s.d)}</small>`:''}</b><i class="dvx-m dvx-m-${s.c}" data-anim="${s.c}" style="--w:${Math.min(100,s.v/DVX_MAX*100).toFixed(1)}%" aria-hidden="true"></i></div>`).join('')}</div>
    </div>
    <div class="dvx-msg" role="status" aria-live="polite"><b>${esc(nm)}</b><ul>${L.map(t=>`<li>${dvxDots(t)}</li>`).join('')}</ul></div>
    ${cta}
  </div>`;
}
const DVX_LABN={forms:M=>dvxLabForms(M),power:(M,A)=>dvxLabPow(M,A),rain:(M,A)=>dvxLabRain(M,A)};
function dvxLabHTML(M,A,kind){
  if(!DVX_LABN[kind])return dvxStatHTML(M);
  const wn=A.w?GM_WN[A.w]:'';
  const h={forms:'姿を変えて、くらべてみる',power:`${A.su?A.su.n:''}を試してみる`,rain:`${wn}を降らせてみる`}[kind];
  const sub={forms:'姿を選ぶと、種族値・特性・弱点がその場で変わります。',power:'ボタンを押すと、攻撃とHPがどう変わるかが分かります。',rain:`${wn}は場全体の状態。味方にも相手にも同じように効きます。`}[kind];
  const ns={forms:'3つの姿の表・得るものと失うもの',power:'種族値 → 実数値 → 特性 → ランク',rain:'はじまり・終わりの条件'}[kind];
  return `<section class="dvx-sig dvx-sig-${kind}" id="dvx-lab" aria-labelledby="dvx-sig-h"><h3 class="dvx-sigh" id="dvx-sig-h">${esc(h)}</h3><p class="dvx-sigl">${esc(sub)}</p>
    ${DVX_LABN[kind](M,A)}
    <details class="dvx-fold dvx-num" id="dvx-f-num"><summary class="dvx-row"><span><b>数字の内訳と根拠</b><small>${ns}</small></span><span class="dvx-arr" aria-hidden="true"></span></summary><div class="dvx-foldb"></div></details>
  </section>`;
}
/* 押したら描き直す。棒は前の長さから新しい長さへ動かす（動きを減らす設定では動かない＝CSS）。焦点は同じボタンに戻す */
function dvxLabRedraw(no,sel){
  const el=document.querySelector(`#ovpanel .dvx-lab[data-no="${no}"]`);const M=dxuCur();if(!el||!M||M.p.no!==no)return;const A=dsArch(M),kind=dvxSigKind(M,A);if(!DVX_LABN[kind])return;
  const old={};el.querySelectorAll('[data-anim]').forEach(b=>{old[b.dataset.anim]=b.style.getPropertyValue('--w')});
  const t=document.createElement('div');t.innerHTML=DVX_LABN[kind](M,A);const n=t.firstElementChild;
  const nw={};n.querySelectorAll('[data-anim]').forEach(b=>{nw[b.dataset.anim]=b.style.getPropertyValue('--w');if(old[b.dataset.anim])b.style.setProperty('--w',old[b.dataset.anim])});
  el.replaceWith(n);void n.offsetWidth;n.querySelectorAll('[data-anim]').forEach(b=>b.style.setProperty('--w',nw[b.dataset.anim]));
  const f=sel&&n.querySelector(sel);if(f)f.focus({preventScroll:true});
}
document.addEventListener('click',ev=>{
  const b=ev.target.closest&&ev.target.closest('.dvx-lab [data-lab-ab],.dvx-lab [data-lab-drum],.dvx-lab [data-lab-rain],.dvx-lab [data-lab-form]');if(!b)return;
  const no=+b.closest('.dvx-lab').dataset.no,S=dvxLabState(no);let sel;
  if(b.hasAttribute('data-lab-ab')){S.ab=S.ab===false;sel='[data-lab-ab]'}
  else if(b.hasAttribute('data-lab-drum')){S.drum=!S.drum;sel='[data-lab-drum]'}
  else if(b.hasAttribute('data-lab-rain')){S.rain=!S.rain;sel='[data-lab-rain]'}
  else{S.form=+b.dataset.labForm;sel=`[data-lab-form="${S.form}"]`}
  dvxLabRedraw(no,sel);
});
/* ---- ② 使う ---- */
function dvxUseHTML(M,alt){
  const two=dvxMine(M).length>0;
  return `<div class="dvx-act">
    ${alt?`<div class="dvx-ctx">${dvxAltBtn(alt)}</div>`:''}
    <ul class="dvx-rows dvx-lk">
      <li><button type="button" class="dvx-row" data-dvxk="party" data-duparty><span><b>${two?'おすすめの型を':'この型を'}パーティに入れる</b><small>持ち物・技・能力ポイントごと、空いている枠へ</small></span><span class="dvx-arr" aria-hidden="true"></span></button></li>
      <li><button type="button" class="dvx-row" data-dpgo="4"><span><b>ほかの型を見る</b><small>型・育成のタブ（使用データ・当サイトの提案・自分で組む）</small></span><span class="dvx-arr" aria-hidden="true"></span></button></li>
    </ul></div>`;
}
/* 苦手な相手（3匹）：受けるダメージと、その相手からのダメージを計算 */
function dvxThreatHTML(M,A){
  if(!M.mu.length)return '';
  const L=M.lose.slice().sort((a,b)=>a.op.rank-b.op.rank).slice(0,3);
  const dm=v=>v?`${Math.round(v.fmin)}〜${Math.round(v.fmax)}%`:'—';
  const role=A.k==='weather'?`<p class="dvx-note">${esc((M.form||M.p).n)}の役目は${esc(GM_WN[A.w])}で味方を助けること。1対1の勝ち負けは参考です。</p>`:'';
  return `<section class="dvx-th" id="dvx-th" aria-labelledby="dvx-th-h">
    <h3 class="dvx-h" id="dvx-th-h">苦手な相手</h3>${role}
    ${L.length?`<ul class="dvx-thl">${L.map(x=>`<li><span class="dvx-fcm" aria-hidden="true">${stamp(byNo[x.op.no]||{s:[0,0,0,0,0,0],t:['ノーマル']})}</span><span class="dvx-thn"><b>${esc(x.op.n)}</b><small>受けるダメージ ${dm(x.ot)}${x.ot&&x.ot.mvn?`（${esc(x.ot.mvn)}）`:''}・${esc(dxuSpd(x))}</small></span><button type="button" class="dvx-b3 dvx-thc" data-ducalc="op:${esc(x.op.key)}" aria-label="${esc(x.op.n)}を相手にしてダメージ計算">${SVG(DXU_IC.calc,16)}<span>この相手で計算</span></button></li>`).join('')}</ul>`
      :`<p class="dvx-note">よく使われた${M.mu.length}匹の中に、1対1で勝ち筋がない相手はいませんでした。</p>`}
    ${dvxProv(`${esc(dvxWhen(M))}によく使われた${M.mu.length}匹と、上の型で1対1をしたときの計算（使用率の高い順に3匹）。`,['レベル50・お互いHP満タン・交代なし。','相手の型は集計のいちばん多い組み合わせ、能力ポイントは攻撃（特殊の型は特攻）32・素早さ32・HP2と仮定。',...(M.f==='double'?[esc(DG_DOUBLE_SCOPE)]:[])])}
  </section>`;
}
/* ---- ③ 調べる ---- */
function dvxExploreHTML(M){
  const q=M.form||M.p,D=monDef(q),wk=D.filter(x=>x.m>=2).length,res=D.filter(x=>x.m>0&&x.m<1).length,imm=D.filter(x=>x.m===0).length;
  const tab=(i,t,s)=>`<li><button type="button" class="dvx-row" data-dpgo="${i}"><span><b>${t}</b><small>${s}</small></span><span class="dvx-arr" aria-hidden="true"></span></button></li>`;
  /* たたみの中身は開いたときに作る（はじめの部品の数を減らす。1対1の表だけで約700） */
  const fold=(id,t,s)=>`<li><details class="dvx-fold" id="${id}"><summary class="dvx-row"><span><b>${t}</b><small>${s}</small></span><span class="dvx-arr" aria-hidden="true"></span></summary><div class="dvx-foldb"></div></details></li>`;
  DVX_FOLD.M=M;
  return `<section class="dvx-ex" aria-labelledby="dvx-ex-h">
    <h2 class="dvx-layer" id="dvx-ex-h">もっと調べる</h2>
    <ul class="dvx-rows">
      ${M.mu.length?fold('dvx-f-mu','よく使われた相手との1対1',`${esc(dvxWhen(M))}によく使われた${M.mu.length}匹と、1匹ずつ計算した表`):''}
      ${M.spe!=null&&M.mu.length?fold('dvx-f-spd','素早さの並び',`この型の素早さは${M.spe}。よく使われた${M.mu.length}匹と並べる`):''}
      ${tab(1,'能力',`種族値の合計 ${q.s.reduce((a,b)=>a+b,0)}・実数値の計算`)}
      ${tab(2,'相性',`弱点${wk}・いまひとつ${res}${imm?`・効かない${imm}`:''}（受けるダメージの倍率）`)}
      ${tab(3,'技・特性','覚える技と、目的ごとの技')}
      ${tab(4,'型・育成','ほかの型・自分で組む')}
      ${tab(5,'対策',`${esc(q.n)}の倒し方`)}
      ${fold('dvx-f-past','過去の使用データ',M.row?`${dxuPct(M.row.usage)}・${M.row.rank}位（${esc(dvxWhen(M))}）`:esc(dvxWhen(M)))}
    </ul>
    ${dxuSrcHTML(M,'')}
  </section>`;
}
function dvxSpdTxt(M){const fast=M.mu.filter(x=>x.ospe>M.spe).length,slow=M.mu.filter(x=>x.ospe<M.spe).length;
  return (!slow?`${fast}匹すべてより遅い`:!fast?`${slow}匹すべてより速い`:`${slow}匹より速く、${fast}匹より遅い`)+(slow+fast<M.mu.length?`（同じ速さ${M.mu.length-slow-fast}）`:'')}
function dvxPastHTML(M){const R=mvpRows(M.f),n=R?R.rows.length:150;
  return `<dl class="dvx-kv"><div><dt>使用率</dt><dd>${M.row?`${dxuPct(M.row.usage)}（${M.row.rank}位／上位${n}匹）`:`上位${n}匹に入っていません`}</dd></div>
    ${M.forms.length>1?`<div><dt>ほかの姿</dt><dd>${M.forms.filter(({q})=>q.no!==M.p.no).map(({q,r})=>`${esc(dxuFormName(q))} ${r?`${dxuPct(r.usage)}（${r.rank}位）`:'上位外'}`).join('・')}</dd></div>`:''}</dl>
    <p class="du-fn">${esc(dvxWhen(M))}・${esc(dxuFmtN(M.f))}の集計です。いまのルール（${esc(MVP_CURRENT.reg)}）で強いかどうかとは別の数字です。</p>${dxuTmHTML(M)}`;
}
const DVX_FOLD={M:null,'dvx-f-mu':M=>dxuMuHTML(M),'dvx-f-spd':M=>dxuSpdHTML(M),'dvx-f-past':M=>dvxPastHTML(M),'dvx-f-num':M=>dvxSigHTML(M,dsArch(M))};
document.addEventListener('toggle',ev=>{const d=ev.target;if(!d.matches||!d.matches('.dvx-x details.dvx-fold')||!d.open)return;const b=d.querySelector('.dvx-foldb');if(!b||b.childElementCount)return;
  const M=DVX_FOLD.M&&+(d.closest('.dvx-x')||{dataset:{}}).dataset.du===DVX_FOLD.M.p.no?DVX_FOLD.M:dxuCur();if(M&&DVX_FOLD[d.id])b.innerHTML=DVX_FOLD[d.id](M)},true);
/* ---- まとめ ---- */
/* ---- ひとこと（編集部の言葉）と相棒 ---- */
/* ポケモンごとのひとこと。性能・条件に反しないものだけ。すぐ下に事実の一文（dsHeadline）を必ず添える。ないポケモンは事実の一文だけ */
const DVX_VOICE={445:['速さも火力も。','戦い方は、ひとつじゃない。'],184:['小さな体に、','大きな力。'],279:['雨が降れば、','仲間も変わる。']};
const dvxVoice=q=>DVX_VOICE[q.base||q.no]||null;
/* 相棒は「プロフィールで利用者が自分で選んだ相棒」だけ（/api/u/ID の partner）。お気に入り☆からは決めない。読めるまでは出さない */
let DVX_PARTNER={h:null,no:null,st:0};
const dvxBaseNo=n=>{const z=byNo[n];return z&&z.base?z.base:n};
const dvxIsPartner=q=>!!DVX_PARTNER.no&&dvxBaseNo(DVX_PARTNER.no)===dvxBaseNo(q.no);
function dvxPartnerLoad(){
  const h=typeof AUTH!=='undefined'&&AUTH&&AUTH.profile&&AUTH.profile.handle;
  if(!h){DVX_PARTNER={h:null,no:null,st:0};return}
  if(DVX_PARTNER.h===h&&DVX_PARTNER.st)return;DVX_PARTNER={h,no:null,st:1};
  authFetch('/api/u/'+encodeURIComponent(h)).then(j=>{DVX_PARTNER={h,no:j&&j.user&&j.user.partner?+j.user.partner:null,st:2};dvxPartnerPaint()}).catch(()=>{DVX_PARTNER={h,no:null,st:2}});
}
function dvxPartnerPaint(){document.querySelectorAll('#ovpanel .dvx-x').forEach(X=>{const q=byNo[+X.dataset.q];const s=X.querySelector('.dvx-pt');if(q&&s)s.hidden=!dvxIsPartner(q)})}
let DVX_LAST=null;
function dvxOverviewHTML(p,g,rest){
  const M=dxuModel(p,g);
  if(!M.sv)return `<div class="dxo dxd-o du-x dvx-x" data-du="${p.no}"><p class="dvx-empty">この姿・形式の型を組めませんでした。「型・育成」タブで自分で組めます。</p><button type="button" class="dvx-b2" data-dpgo="4">型・育成を開く</button>${dxuSrcHTML(M,'')}</div>`;
  const A=dsArch(M),q=M.form||p,kind=dvxSigKind(M,A),alt=dvxAlt(M,A),V=dvxVoice(q);DVX_LAST={no:p.no,A:A.k};
  dvxPartnerLoad();
  return `<div class="dxo dxd-o du-x dvx-x dvx-a-${A.k}" data-du="${p.no}" data-q="${q.no}" data-arch="${A.k}" data-sig="${kind}" style="--ty1:${COL[q.t[0]]};--ty2:${COL[q.t[1]||q.t[0]]}">
    <section class="dvx-know" id="dvx-know" aria-labelledby="dvx-head">
      <div class="dvx-hero"><span class="dvy-por dvz-por">${dvzEmblem(q)}<span class="dvz-cap" title="種族値でいちばん高い能力"><small>最高</small>${dvzTop(q)[0]}<b>${dvzTop(q)[1]}</b></span></span>
        <p class="dvx-role"><span class="ds-hex" aria-hidden="true"></span><span>${esc(DS_ARCHN[A.k](A.k==='weather'?A.w:A.side))}</span><span class="dvx-pt"${dvxIsPartner(q)?'':' hidden'}>あなたの相棒</span></p>
        ${V?`<p class="dvx-voice">${V.map(esc).join('<br>')}</p>`:''}
        <h2 class="dvx-head${V?' dvx-ans':''}" id="dvx-head">${jaWrapHTML(dsHeadline(M,A))}</h2>
      </div>
      ${dvxWeakHTML(M)}
      ${dvxBuildHTML(M)}
      ${dvxLabHTML(M,A,kind)}
      ${dvxSwHTML(M,A,kind)}
    </section>
    <section class="dvx-use" aria-labelledby="dvx-use-h">
      <h2 class="dvx-layer" id="dvx-use-h">使ってみる</h2>
      ${dvxUseHTML(M,alt)}
      ${dvxThreatHTML(M,A)}
    </section>
    ${dvxExploreHTML(M)}
  </div>`;
}
/* 2つ目の計算（積んだあと・持ち物・天気）とあなたの型。案Sと同じ受けわたし（dxuCalcX）に、天気だけ足す */
document.addEventListener('click',ev=>{
  const b=ev.target.closest&&ev.target.closest('.dvx-x [data-dvxcalc]');if(!b)return;const M=dxuCur();if(!M||!M.sv)return;const A=dsArch(M);
  const v=b.dataset.dvxcalc,nm=(M.form||M.p).n;let sv=M.sv,label=`${nm}：${M.src.k==='data'?'集計のいちばん多い組み合わせ':'当サイトの提案'}`,stg=null,wx=null;
  if(v==='setup'&&A.k==='setup'){stg={[A.su.k]:A.su.st};label+=`・${A.su.n}のあと（${SN[DS_STK[A.su.k]]}+${A.su.st}）`}
  else if(v.startsWith('item:')){const k=v.slice(5);if(!(sv.it&&sv.it.k===k)){sv={...JSON.parse(JSON.stringify(sv)),it:{k,n:ITEMN[k]||k}};label+=`・持ち物を${ITEMN[k]||k}にかえた型`}}
  else if(v.startsWith('wx:')){wx=v.slice(3);label+=`・${GM_WN[wx]||wx}の中`}
  else if(v.startsWith('mine:')){const e=dvxMine(M)[+v.slice(5)];if(!e)return;sv=e.saved;label=`${nm}：あなたの育成（${e.team||'パーティ'}）`}
  else if(v==='lab'&&A.k==='setup'){const S=dvxLabState(M.p.no),C=dvxPowCalc(M,A,S);
    if(S.drum){stg={[A.su.k]:A.su.st};label+=`・${A.su.n}のあと（${SN[C.k]}+${A.su.st}）`}
    if(C.dbl&&S.ab===false&&C.other[0]){sv={...JSON.parse(JSON.stringify(sv)),ab:{k:C.other[0],n:ABN[C.other[0]]}};label+=`・特性を${ABN[C.other[0]]}にした場合`}}
  /* 姿の図で選んだ姿：その姿の集計の型（メガはメガストーンを持つ元の姿として計算） */
  else if(v.startsWith('form:')){const x=byNo[+v.slice(5)];const fs=x&&dvxFormSet(M.f,x);if(!fs){toast('この姿の型は組めませんでした');return}
    const X2=dxuCalcX(x.base||x.no,fs,`${x.n}：${dxuFormName(x)}の集計のいちばん多い組み合わせ`,M.p.no);if(!X2){toast('この型は計算に使えませんでした');return}
    return dvxGoCalc(M,X2,null,null)}
  const X=dxuCalcX(M.base,sv,label,M.p.no);if(!X){toast('この型は計算に使えませんでした');return}
  dvxGoCalc(M,X,stg,wx);
});
function dvxGoCalc(M,X,stg,wx){
  if(!CS)calcInit();
  CS.a=X;CS.mv=null;CS.hits=0;CS.disgOff=false;
  if(CS.d&&CS.d.no===X.no){const d=X.no===445?149:445;CS.d=calcX(d,'common')}
  if(typeof setupSideChanged==='function')setupSideChanged('a');
  if(stg)CS.a.stg={...CS.a.stg,...stg};
  if(wx)CS.weather=wx;
  DXA_RET={no:M.p.no,y:scrY(),at:Date.now(),vh:(document.getElementById('view')||{}).offsetHeight||0};
  BG_RET={no:M.p.no,fmt:M.f,k:0,at:Date.now(),tab:0};
  nav('#/calc');
}
/* PC（1280px以上）：右の列に「この型で使う」（読み進めても計算・パーティへすぐ）。押すと本文の同じボタンを押す＝受けわたしは1つ。本文の同じボタンは PC では隠す */
function dvxSide(){
  const side=document.querySelector('.pcside');if(!side)return;let t=document.getElementById('dvx-side');
  const el=document.querySelector('#ovpanel .dvx-x');
  if(!el||!DVX_LAST||+el.dataset.du!==DVX_LAST.no||!el.querySelector('.dvx-b-calc')){if(t)t.remove();return}
  const P=el.querySelector('.dvx-bp:not([hidden])')||el.querySelector('.dvx-bd'),bt=P.querySelector('.dvx-bt'),bs=P.querySelector('.dvx-bds'),src=P.querySelector('.dvx-src'),ql=P.querySelector('.dvx-ql'),cl=P.querySelector('.dvx-cta span'),pr=el.querySelector('[data-duparty] b');
  const h=`<h2>${ql?esc(ql.textContent):'この型'}で使う</h2>${src?`<p class="dvx-sdk">${src.outerHTML}</p>`:''}<p class="dvx-sdn">${bt?bt.innerHTML:''}</p><p class="dvx-sds">${bs?bs.innerHTML:''}</p>${(P.querySelector('.dvy-figs')||{outerHTML:''}).outerHTML}
    <button type="button" class="dvx-cta" data-dvxp="calc">${SVG(DXU_IC.calc,18)}<span>${cl?esc(cl.textContent):'この型でダメージ計算'}</span></button>
    <button type="button" class="dvx-sdr" data-dvxp="party"><span>${pr?esc(pr.textContent):'この型をパーティに入れる'}</span><span aria-hidden="true"></span></button>
    <p class="dvx-sdl"><a href="#dvx-th">苦手な相手</a><a href="#dvx-ex-h">もっと調べる</a></p>`;
  if(!t){t=document.createElement('section');t.id='dvx-side';t.className='pcs-box dvx-side';t.setAttribute('aria-label','この型で使う');const s=side.querySelector('.pcs-search');s?s.after(t):side.prepend(t)}
  if(t.dataset.h!==h){t.dataset.h=h;t.innerHTML=h}
}
document.addEventListener('click',ev=>{
  const b=ev.target.closest&&ev.target.closest('#dvx-side [data-dvxp]');if(b){const x=[...document.querySelectorAll(`#ovpanel .dvx-x [data-dvxk="${b.dataset.dvxp}"]`)].find(z=>!z.closest('[hidden]'));if(x)x.click();return}
  const a=ev.target.closest&&ev.target.closest('#dvx-side .dvx-sdl a');if(!a)return;const el=document.getElementById(a.getAttribute('href').slice(1));if(!el)return;ev.preventDefault();
  el.scrollIntoView({block:'start',behavior:typeof reduceMotion!=='undefined'&&reduceMotion?'auto':'smooth'});
});
/* 知らせは描く前に来るので、その場で入れる（ずれない） */
new MutationObserver(()=>dvxSide()).observe(document.getElementById('view')||document.body,{childList:true,subtree:true});
