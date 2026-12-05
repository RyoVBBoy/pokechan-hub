/* 図鑑：入口としての概要（案V・?dxdir=v、2026/12/05・別のブランチだけ。見本のガブリアス・メガ・メガZ・マリルリ・ペリッパーだけ）
   2026/12/05 見直し（ブランチ claude/dex-w-hgbcq1）：
   ① 知る：役わりの一文 → 弱点 → おすすめの型（たたみで中身が開く）と「この型でダメージ計算」→ 強み・弱み2つずつ → そのポケモンだけの図
   ② 使う：2つ目の計算（図の中にあるときは図の中だけ）・あなたの型・この型をパーティに入れる・苦手な相手
   ③ 調べる：たたみと今あるタブへの行。前の概要を「出典と前提」の中に入れておくのはやめた（同じ中身が2つになるため）
   図：ガブリアス＝3つの姿をくらべる表（攻撃＝物理・特攻＝特殊・素早さを別の行、元の姿との差、弱点の変化）、
       マリルリ＝種族値 → 実数値 → 特性 → ランクの順と、はらだいこで払うHPを同じ表で（相手との比べは出さない）、
       ペリッパー＝あめは場全体の状態（両方に効く）。ダメージの補正・技の変化・命中・素早さを分け、はじまりと終わりの条件、仲間は「一緒に使われた」だけ
   計算・数字は案U/S（96-dexuse.js・96-dexsys.js）の model をそのまま使う（新しい計算は作らない） */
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
/* ペリッパー：あめは場全体の状態。ダメージの補正・技の変化・命中・素早さを分ける */
function dvxRainHTML(M,A,altBtn){
  const w=A.w,q=M.form||M.p,gain=(typeof WX_GAIN!=='undefined'&&WX_GAIN[w])||[],wn=GM_WN[w];
  const abOf=x=>x.base?[x.ab]:(ABD[x.no]||[]).map(a=>a[0]);
  const gainTxt=x=>{const r=[];const a=abOf(x).find(k=>gain.includes(k));
    if(a)r.push(`${ABN[a]}${a==='swift-swim'?'で素早さ2倍':''}${!x.base&&abOf(x).length>1?'（特性しだい）':''}`);
    if(w==='rain'&&x.t.includes('みず'))r.push('みず技1.5倍');if(w==='sun'&&x.t.includes('ほのお'))r.push('ほのお技1.5倍');return r};
  const tm=(M.row&&M.row.tm||[]).map(([id,v])=>{const x=dvxMateForm(M.f,id);return x?{q:x,v}:null}).filter(Boolean).slice(0,3);
  const it=M.sv.it&&M.sv.it.k,long=it&&ITEM_GUIDE[it]&&ITEM_GUIDE[it].cat==='場づくり';
  const wb=mvInfo(311)||{},th=mvInfo(87)||{},hu=mvInfo(542)||{};
  const blk=['cloud-nine','air-lock'].filter(x=>ABN[x]).map(x=>ABN[x]).join('・');
  const G=w==='rain'?[
    ['ダメージの補正','技の威力はそのまま。ダメージに倍率をかける',[['みず技','×1.5'],['ほのお技','×0.5']]],
    ['技が変わる','技そのものの威力とタイプが変わる',[[mName(311),`威力${wb.pow||'—'}→${wb.pow?wb.pow*2:'—'}・みずタイプ`]]],
    ['命中','命中の判定をしない',[[`${mName(87)}・${mName(542)}`,`必ず当たる（ふだん${th.acc||'—'}%・${hu.acc||'—'}%）`]]],
    ['素早さ','特性すいすいのポケモンだけ',[['すいすい','×2']]]]
    :(DX_WXFXL[w]||[]).map(([a,b])=>[a,'',[[a,b]]]);
  return `<figure class="dvx-sig dvx-sig-rain" aria-labelledby="dvx-sig-h">
    <figcaption><h3 class="dvx-sigh" id="dvx-sig-h">場に出ると、${esc(wn)}になる</h3><p class="dvx-sigl">${esc(wn)}は場全体の状態です。味方にも相手にも同じように効きます。</p></figcaption>
    <div class="dvx-fld" style="--ty1:${COL[q.t[0]]};--ty2:${COL[q.t[1]||q.t[0]]}"><span class="dvx-rainl" aria-hidden="true"></span>
      <p class="dvx-sides"><span>こちら</span><b>${esc(wn)}（場全体）</b><span>あいて</span></p>
      <dl class="dvx-fxg">${G.map(([h,s,L])=>`<div><dt><b>${esc(h)}</b>${s?`<small>${esc(s)}</small>`:''}</dt>${L.map(([a,b])=>`<dd><span>${dvxDots(a)}</span><b>${dvxDots(b)}</b></dd>`).join('')}</div>`).join('')}</dl>
    </div>
    <dl class="dvx-cond">
      <div><dt>はじまり</dt><dd>${esc(q.n)}が場に出たとき（特性 ${esc(ABN[A.ab]||A.ab)}）。${long?`持ち物の${esc(ITEMN[it])}で長く続く。`:''}</dd></div>
      <div><dt>終わり</dt><dd>決まったターンがすぎたとき。あとから別の天気を起こす特性のポケモンが出ると、その天気に変わる。</dd></div>
      ${blk?`<div><dt>効かない</dt><dd>${esc(blk)}のポケモンが場にいる間は、天気の効果がない。</dd></div>`:''}
    </dl>
    ${altBtn?`<div class="dvx-ctx">${altBtn}</div>`:''}
    ${tm.length?`<h4 class="dvx-matesh">一緒に使われた仲間</h4><p class="dvx-sigl">${esc(dvxWhen(M))}に、${esc(q.n)}と同じパーティに入っていた割合。一緒に使われたというだけで、${esc(wn)}が理由とは限りません。</p>
    <ol class="dvx-mates">${tm.map(({q:x,v})=>{const g=gainTxt(x);return `<li><a href="#/p/${x.no}"><span class="dvx-fcm" aria-hidden="true">${stamp(x)}</span><span class="dvx-mn"><b>${esc(x.n)}</b>${g.length?`<span class="dvx-gl"><span class="dvx-glk">${esc(wn)}なら</span>${g.map(t=>`<span class="dvx-gain">${esc(t)}</span>`).join('')}</span>`:`<small>${esc(wn)}で変わる特性・タイプはない</small>`}</span><span class="dvx-mp">${dxuPct(v)}</span></a></li>`}).join('')}</ol>`:''}
    ${dvxProv(`${esc(wn)}の効果はゲームの決まり（当サイトのダメージ計算と同じ）。仲間の割合は${esc(dvxWhen(M))}の集計です。`,['割合は「このポケモンを使った人のうち、その仲間も入れていた人」。6匹のパーティそのものではありません。','メガシンカの姿の仲間は、そのメガの特性で書いています。','天気が何ターン続くかは、ここでは書いていません。'])}
  </figure>`;
}
/* 役わりが「攻める」で姿が1つのとき：種族値の棒 */
function dvxStatHTML(M){
  const q=M.form||M.p,S=[['HP',0],['攻撃',1],['防御',2],['特攻',3],['特防',4],['素早さ',5]];
  return `<figure class="dvx-sig" aria-labelledby="dvx-sig-h"><figcaption><h3 class="dvx-sigh" id="dvx-sig-h">種族値</h3></figcaption>
    <ul class="dvx-fcb6">${S.map(([n,i])=>`<li><span>${n}</span><i style="--w:${Math.min(100,q.s[i]/DVX_MAX*100).toFixed(1)}%" aria-hidden="true"></i><b>${q.s[i]}</b></li>`).join('')}</ul></figure>`;
}
const dvxSigKind=(M,A)=>M.forms.length>1?'forms':A.k==='setup'?'power':A.k==='weather'?'rain':'stat';
function dvxSigHTML(M,A,altBtn){const k=dvxSigKind(M,A);
  return k==='forms'?dvxFormsHTML(M):k==='power'?dvxPowerHTML(M,A,altBtn):k==='rain'?dvxRainHTML(M,A,altBtn):dvxStatHTML(M);
}
/* 強み・弱み（2つずつ）。上の図で見せたことはくり返さず、ほかの強み（交代しながら攻撃・いまひとつのタイプ）を足す */
const DVX_PIVOT=[369,521,812,575];
function dvxPoints(M,A,sig){
  const P=dsPoints(M,A,{all:true}),q=M.form||M.p,D=monDef(q);
  const drop={forms:/素早さ <b>|攻撃 <b>|特攻 <b>/,stat:/素早さ <b>/,power:/2倍|最大|先に動ける/,rain:/あめ|雨|すいすい|しめったいわ/}[sig];
  /* 2倍の弱点は最初の画面の「弱点」の札と同じなので、ここでは書かない（4倍は大事なので残す） */
  const S=P.S.filter(x=>!drop||!drop.test(x.t)),W=P.W.filter(x=>!(sig==='power'&&/HPが半分/.test(x.t))&&!/の技が2倍/.test(x.t));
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
  return `<div class="dvx-qw"><span class="dvx-ql">弱点</span><ul class="dvx-tc" aria-label="弱点のタイプ">${D.map(x=>`<li style="--c:${COL[x.t]}"><span>${esc(x.t)}</span><b>×${x.m}</b></li>`).join('')}</ul></div>`;
}
/* ---- おすすめの型（最初の画面。たたみで中身が開く） ---- */
/* 型の種類は言葉で：集計から組んだ型／当サイトの提案（集計が割れていた・集計がない）。あなたの型は「使ってみる」に */
const dvxSrcKind=M=>M.src.k==='data'?{k:'data',t:'集計から組んだ型'}:{k:'site',t:'当サイトの提案'};
/* そのポケモンに合った2つ目の計算 */
function dvxAlt(M,A){
  const it=M.sv.it&&M.sv.it.k;
  if(A.k==='setup')return {k:'setup',t:`${A.su.n}のあと（${SN[DS_STK[A.su.k]]}+${A.su.st}）でダメージ計算`};
  if(A.k==='weather')return {k:'wx:'+A.w,t:`${GM_WN[A.w]}の中でダメージ計算`};
  if(M.row&&!M.p.base&&it!=='choicescarf'&&M.row.it.some(([k,v])=>k==='choicescarf'&&v>=10))return {k:'item:choicescarf',t:'こだわりスカーフに変えてダメージ計算'};
  return null;
}
const dvxAltBtn=alt=>alt?`<button type="button" class="dvx-b2 dvx-b-alt" data-dvxk="alt" data-dvxcalc="${esc(alt.k)}">${SVG(DXU_IC.calc,18)}<span>${dsJw(esc(alt.t))}</span></button>`:'';
function dvxBuildHTML(M){
  const {p,sv,src}=M;
  const isData=src.k==='data',row=isData?M.row:null,role=bgRoleName(sv,bgTy(p,sv)),K=dvxSrcKind(M);
  const pc=(list,k)=>{const x=(list||[]).find(a=>a[0]===k);return x?x[1]:null};
  const it=sv.it&&sv.it.k,ab=sv.ab&&sv.ab.k;
  const itPc=row?pc(row.it.map(([k,v])=>[k==='leek'?'stick':k,v]),it):null,abPc=row?pc(row.ab.map(([k,v])=>[ABK[nrm(k)],v]),ab):null;
  const mvs=(sv.mv||[]).filter(x=>x&&x.id!=null).map(x=>{const i=mvInfo(x.id)||{};return `<li style="--mc:${COL[i.t]||'var(--du-3)'}"><b>${esc(mName(x.id))}</b><small>${esc(i.t||'')}・${i.cls===2?'変化':i.cls===1?'特殊':'物理'}</small></li>`}).join('');
  const prov=isData?dvxProv(`${esc(dvxWhen(M))}の集計（Pokémon Showdown）で、項目ごとにいちばん多いもの${itPc!=null?`。持ち物は${dxuPct(itPc)}${abPc!=null?`、特性は${dxuPct(abPc)}`:''}の人が選んでいます`:''}。`,['持ち物・特性・技の組み合わせの割合は集計にありません。1人の実際の型とは限りません。','能力ポイントは集計の振り方を当てはめた値で、ゲームの能力ポイントと同じかは未確認です。','前のシーズンの集計で、いまのルールでの使われ方とは別です。',...(M.m&&M.m.notes&&M.m.notes.length?M.m.notes.map(esc):[])])
    :dvxProv(M.mixed!=null?'集計では使い方の違う型が半々に混ざっていたため、種族値・覚える技・特性から当サイトが組んだ型です。':'種族値・覚える技・特性から当サイトが組んだ型です。',[M.mixed?`集計の様子：${esc(M.mixed)}。1位どうしを組み合わせると筋が通らない型になります。`:'実際によく使われている型とは限りません。','能力ポイントと性格は、型の役わりから当サイトが決めた値です。']);
  return `<section class="dvx-bd" id="dvx-build" aria-labelledby="dvx-build-h">
    <details class="dvx-bdd" id="dvx-bdd"><summary>
      <span class="dvx-bdk"><span class="dvx-ql">おすすめの型</span><span class="dvx-src dvx-src-${K.k}">${esc(K.t)}</span></span>
      <span class="dvx-bdm"><b class="dvx-bt" id="dvx-build-h">${dsJw(esc(role))}</b><span class="dvx-bds">${dvxDots(`${it?ITEMN[it]||it:'持ち物なし'}・${ABN[ab]||ab||''}`)}</span></span>
      <span class="dvx-more"><span class="dvx-mo">中身を見る</span><span class="dvx-mc">たたむ</span><span class="dvx-arr" aria-hidden="true">›</span></span></summary>
      <div class="dvx-bdb">
        <dl class="dvx-spec">
          <div><dt>持ち物</dt><dd>${jaWrapHTML(it?ITEMN[it]||it:'なし')}${itPc!=null?`<small>${dxuPct(itPc)}</small>`:''}</dd></div>
          <div><dt>特性</dt><dd>${jaWrapHTML(ab?ABN[ab]||ab:'—')}${abPc!=null?`<small>${dxuPct(abPc)}</small>`:''}</dd></div>
          <div><dt>性格</dt><dd>${esc((natName(sv.up,sv.dn)||'補正なし').replace(/（.*$/,''))}${sv.up>0?`<small>${esc(SN[sv.up])}↑ ${esc(SN[sv.dn])}↓</small>`:''}</dd></div>
        </dl>
        <ul class="dvx-mv" aria-label="技">${mvs}</ul>
        <p class="dvx-sp"><span>能力ポイント</span>${esc(dxuSpTxt(sv.sp))}</p>
        ${prov}
      </div>
    </details>
    <div class="dvx-acts"><button type="button" class="dvx-cta dvx-b-calc" data-dvxk="calc" ${isData?'data-ducalc="self"':`data-dxacalc="${esc(dxSig(src.e))}"`}>${SVG(DXU_IC.calc,18)}<span>この型でダメージ計算</span></button></div>
    <p class="du-bs" id="bg-status" role="status"></p>
  </section>`;
}
/* ---- ② 使う ---- */
/* あなたがパーティに登録した型（同じ姿） */
function dvxMine(M){try{return typeof bgMine==='function'?bgMine(M.p)||[]:[]}catch(e){return []}}
function dvxUseHTML(M,alt,altInSig){
  const mine=dvxMine(M);
  return `<div class="dvx-act">
    ${alt&&!altInSig?`<div class="dvx-ctx">${dvxAltBtn(alt)}</div>`:''}
    <ul class="dvx-rows dvx-lk">
      ${mine.map((e,i)=>`<li><button type="button" class="dvx-row" data-dvxcalc="mine:${i}"><span><b>あなたの型でダメージ計算</b><small>${esc(e.team||'パーティ')}に登録した育成</small></span><span class="dvx-arr" aria-hidden="true">›</span></button></li>`).join('')}
      <li><button type="button" class="dvx-row" data-dvxk="party" data-duparty><span><b>この型をパーティに入れる</b><small>持ち物・技・能力ポイントごと、空いている枠へ</small></span><span class="dvx-arr" aria-hidden="true">›</span></button></li>
      <li><button type="button" class="dvx-row" data-dpgo="4"><span><b>ほかの型を見る</b><small>型・育成のタブ（使用データ・当サイトの提案・自分で組む）</small></span><span class="dvx-arr" aria-hidden="true">›</span></button></li>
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
  const tab=(i,t,s)=>`<li><button type="button" class="dvx-row" data-dpgo="${i}"><span><b>${t}</b><small>${s}</small></span><span class="dvx-arr" aria-hidden="true">›</span></button></li>`;
  /* たたみの中身は開いたときに作る（はじめの部品の数を減らす。1対1の表だけで約700） */
  const fold=(id,t,s)=>`<li><details class="dvx-fold" id="${id}"><summary class="dvx-row"><span><b>${t}</b><small>${s}</small></span><span class="dvx-arr" aria-hidden="true">›</span></summary><div class="dvx-foldb"></div></details></li>`;
  DVX_FOLD.M=M;
  return `<section class="dvx-ex" aria-labelledby="dvx-ex-h">
    <h2 class="dvx-layer" id="dvx-ex-h">もっと調べる</h2>
    <ul class="dvx-rows">
      ${M.mu.length?fold('dvx-f-mu','よく使われた相手との1対1',`${M.mu.length}匹のうち 有利${M.win.length}・五分${M.even.length}・苦手${M.lose.length}`):''}
      ${M.spe!=null&&M.mu.length?fold('dvx-f-spd','素早さの並び',`この型は${M.spe}。${M.mu.length}匹のうち${dvxSpdTxt(M)}`):''}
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
const DVX_FOLD={M:null,'dvx-f-mu':M=>dxuMuHTML(M),'dvx-f-spd':M=>dxuSpdHTML(M),'dvx-f-past':M=>dvxPastHTML(M)};
document.addEventListener('toggle',ev=>{const d=ev.target;if(!d.matches||!d.matches('.dvx-x details.dvx-fold')||!d.open)return;const b=d.querySelector('.dvx-foldb');if(!b||b.childElementCount)return;
  const M=DVX_FOLD.M&&+(d.closest('.dvx-x')||{dataset:{}}).dataset.du===DVX_FOLD.M.p.no?DVX_FOLD.M:dxuCur();if(M&&DVX_FOLD[d.id])b.innerHTML=DVX_FOLD[d.id](M)},true);
/* ---- まとめ ---- */
let DVX_LAST=null;
function dvxOverviewHTML(p,g,rest){
  const M=dxuModel(p,g);
  if(!M.sv)return `<div class="dxo dxd-o du-x dvx-x" data-du="${p.no}"><p class="dvx-empty">この姿・形式の型を組めませんでした。「型・育成」タブで自分で組めます。</p><button type="button" class="dvx-b2" data-dpgo="4">型・育成を開く</button>${dxuSrcHTML(M,'')}</div>`;
  const A=dsArch(M),q=M.form||p,kind=dvxSigKind(M,A),alt=dvxAlt(M,A),altInSig=!!alt&&(kind==='power'||kind==='rain');DVX_LAST={no:p.no,A:A.k};
  return `<div class="dxo dxd-o du-x dvx-x dvx-a-${A.k}" data-du="${p.no}" data-arch="${A.k}" data-sig="${kind}" style="--ty1:${COL[q.t[0]]};--ty2:${COL[q.t[1]||q.t[0]]}">
    <section class="dvx-know" id="dvx-know" aria-labelledby="dvx-head">
      <p class="dvx-role"><span class="ds-hex" aria-hidden="true"></span>${esc(DS_ARCHN[A.k](A.k==='weather'?A.w:A.side))}</p>
      <h2 class="dvx-head" id="dvx-head">${jaWrapHTML(dsHeadline(M,A))}</h2>
      ${dvxWeakHTML(M)}
      ${dvxBuildHTML(M)}
      ${dvxSwHTML(M,A,kind)}
      ${dvxSigHTML(M,A,altInSig?dvxAltBtn(alt):'')}
    </section>
    <section class="dvx-use" aria-labelledby="dvx-use-h">
      <h2 class="dvx-layer" id="dvx-use-h">使ってみる</h2>
      ${dvxUseHTML(M,alt,altInSig)}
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
  const X=dxuCalcX(M.base,sv,label,M.p.no);if(!X){toast('この型は計算に使えませんでした');return}
  if(!CS)calcInit();
  CS.a=X;CS.mv=null;CS.hits=0;CS.disgOff=false;
  if(CS.d&&CS.d.no===X.no){const d=X.no===445?149:445;CS.d=calcX(d,'common')}
  if(typeof setupSideChanged==='function')setupSideChanged('a');
  if(stg)CS.a.stg={...CS.a.stg,...stg};
  if(wx)CS.weather=wx;
  DXA_RET={no:M.p.no,y:scrY(),at:Date.now(),vh:(document.getElementById('view')||{}).offsetHeight||0};
  BG_RET={no:M.p.no,fmt:M.f,k:0,at:Date.now(),tab:0};
  nav('#/calc');
});
/* PC（1280px以上）：右の列に「この型で使う」（読み進めても計算・パーティへすぐ）。押すと本文の同じボタンを押す＝受けわたしは1つ。本文の同じボタンは PC では隠す */
function dvxSide(){
  const side=document.querySelector('.pcside');if(!side)return;let t=document.getElementById('dvx-side');
  const el=document.querySelector('#ovpanel .dvx-x');
  if(!el||!DVX_LAST||+el.dataset.du!==DVX_LAST.no||!el.querySelector('.dvx-b-calc')){if(t)t.remove();return}
  const bt=el.querySelector('.dvx-bt'),bs=el.querySelector('.dvx-bds'),src=el.querySelector('.dvx-src');
  const h=`<h2>この型で使う</h2>${src?`<p class="dvx-sdk">${src.outerHTML}</p>`:''}<p class="dvx-sdn">${bt?bt.innerHTML:''}</p><p class="dvx-sds">${bs?bs.innerHTML:''}</p>
    <button type="button" class="dvx-cta" data-dvxp="calc">${SVG(DXU_IC.calc,18)}<span>この型でダメージ計算</span></button>
    <button type="button" class="dvx-sdr" data-dvxp="party"><span>この型をパーティに入れる</span><span aria-hidden="true">›</span></button>
    <p class="dvx-sdl"><a href="#dvx-th">苦手な相手</a><a href="#dvx-ex-h">もっと調べる</a></p>`;
  if(!t){t=document.createElement('section');t.id='dvx-side';t.className='pcs-box dvx-side';t.setAttribute('aria-label','この型で使う');const s=side.querySelector('.pcs-search');s?s.after(t):side.prepend(t)}
  if(t.dataset.h!==h){t.dataset.h=h;t.innerHTML=h}
}
document.addEventListener('click',ev=>{
  const b=ev.target.closest&&ev.target.closest('#dvx-side [data-dvxp]');if(b){const x=document.querySelector(`#ovpanel .dvx-x [data-dvxk="${b.dataset.dvxp}"]`);if(x)x.click();return}
  const a=ev.target.closest&&ev.target.closest('#dvx-side .dvx-sdl a');if(!a)return;const el=document.getElementById(a.getAttribute('href').slice(1));if(!el)return;ev.preventDefault();
  el.scrollIntoView({block:'start',behavior:typeof reduceMotion!=='undefined'&&reduceMotion?'auto':'smooth'});
});
/* 知らせは描く前に来るので、その場で入れる（ずれない） */
new MutationObserver(()=>dvxSide()).observe(document.getElementById('view')||document.body,{childList:true,subtree:true});
