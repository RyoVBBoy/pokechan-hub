/* 図鑑：入口としての概要（案V・?dxdir=v、2026/12/05・別のブランチだけ。見本のガブリアス・メガ・メガZ・マリルリ・ペリッパーだけ）
   案Sの反省（長い報告書になった）から、概要を「覚えやすい入口」に作り直す。3つの層：
   ① 知る：役わりの一文＋そのポケモンだけの図（ガブリアス＝どの姿にするか／マリルリ＝ちからの仕組み／ペリッパー＝雨と仲間）＋強み・弱み2つずつ
   ② 使う：おすすめの型（1枚）と「この型で計算する」、そのポケモンに合った2つ目の計算（スカーフ・積んだあと・あめの中）、苦手な相手3匹（そのまま計算へ）
   ③ 調べる：1対1・素早さ・過去の使用データはたたむ。能力・相性・技・型・対策は、今あるタブへの行
   出どころは札をくり返さず、まとまりごとに1行の文（「前のシーズン（M‑C・2026年10月）の集計で…」）と「前提」のたたみ。
   計算・数字は案U/S（96-dexuse.js・96-dexsys.js）の model をそのまま使う（新しい計算は作らない） */
const dvxOn=p=>!!p&&DX_DIR==='v'&&dxRefOn(p);
const DVX_MAX=200;/* 種族値の棒の目盛り（3つの姿で同じ） */
/* 前のシーズンの集計の言い方（短く・いつのものか必ず） */
const dvxWhen=M=>{const m=M.meta;return m?`前のシーズン（M‑C・${m.month.replace(/^(\d+)-0?(\d+)$/,'$1年$2月')}）`:'前のシーズン'};
/* 出どころの1行＋前提（たたみ）。summary は押せる高さ 44px 以上 */
function dvxProv(txt,list){
  if(!list||!list.length)return `<p class="dvx-prov">${txt}</p>`;
  return `<details class="dvx-prov dvx-provd"><summary><span>${txt}</span><span class="dvx-asl">前提</span></summary><ul>${list.map(x=>`<li>${x}</li>`).join('')}</ul></details>`;
}
/* 集計の仲間の id → 姿（メガは MEGAP の姿に。前の案では元の姿にまとめていたので、すいすいのメガラグラージが「天気で変わらない」に見えていた） */
function dvxMateForm(f,id){
  const no=typeof kdIdNo==='function'?kdIdNo(f,id):null;if(!no||!byNo[no])return null;
  if(!/mega/.test(id)||typeof MEGAP==='undefined')return byNo[no];
  const C=MEGAP.filter(m=>m.base===no);if(!C.length)return byNo[no];if(C.length===1)return C[0];
  const s=(id.match(/mega([xyz])$/)||[])[1];const tag=c=>(formInfo(c).tag||'');
  return (s&&C.find(c=>tag(c).toUpperCase().includes(s.toUpperCase())))||C.find(c=>!/[XYZ]/.test(tag(c)))||C[0];
}
/* 姿ごとの型（同じ形式の集計。無ければ null）と、ひとことの役わり */
function dvxFormSet(f,q){
  try{const m=mvpSet(f,q.base||q.no,{stone:q.base?q.stone:null,anyLegal:true,anyMv:true});return m&&m.st==='ok'?m.sv:null}catch(e){return null}
}
function dvxFormRole(q,sv){
  const su=sv&&dsSetup(sv),side=sv?dsSide(sv):(q.s[1]>=q.s[3]?1:3);
  const spd=q.s[5]>=130?'とても速い':q.s[5]>=100?'速い':q.s[5]<=60?'遅い':'';
  if(su&&side===DS_STK[su.k])return `${su.n}で積んで攻める`;
  return `${spd?spd+'、':''}${side===3?'特殊技':'物理技'}で攻める`;
}
/* ---- ① 知る：そのポケモンだけの図 ---- */
/* ガブリアス：3つの姿（どれを選ぶか）。押すとその姿のページ（見出しの姿の切りかえと同じく、その場で入れかえる＝fam-pills） */
function dvxFormsHTML(M){
  const F=M.forms;if(F.length<2)return '';
  const S=[['攻撃',1],['特攻',3],['素早さ',5]],best=S.map(([,i])=>Math.max(...F.map(({q})=>q.s[i])));
  const cards=F.map(({q,r})=>{const cur=q.no===M.p.no,sv=dvxFormSet(M.f,q),ab=q.base?q.ab:(sv&&sv.ab&&sv.ab.k)||((ABD[q.no]||[])[0]||[])[0];
    const role=dvxFormRole(q,sv);
    const bars=S.map(([n,i],j)=>`<li class="${q.s[i]===best[j]?'is-top':''}"><span>${n}</span><i style="--w:${Math.min(100,q.s[i]/DVX_MAX*100).toFixed(1)}%" aria-hidden="true"></i><b>${q.s[i]}</b></li>`).join('');
    return `<a class="dvx-fc${cur?' is-cur':''}" href="#/p/${q.no}" aria-current="${cur?'page':'false'}" style="--ty1:${COL[q.t[0]]};--ty2:${COL[q.t[1]||q.t[0]]}">
      <span class="dvx-fch"><span class="dvx-fcm" aria-hidden="true">${stamp(q)}</span><span class="dvx-fcn"><b>${esc(dxuFormName(q))}</b><small>${q.t.map(t=>`<span class="dvx-nw">${esc(t)}</span>`).join('・')}</small></span></span>
      <span class="dvx-fcr">${dsJw(esc(role))}</span>
      <span class="dvx-fca">特性 <b>${esc(ABN[ab]||ab||'—')}</b></span>
      <ul class="dvx-fcb" aria-label="種族値">${bars}</ul>
      <span class="dvx-fcu">${r?`過去の使用率 ${dxuPct(r.usage)}`:'過去の集計の上位外'}</span></a>`}).join('');
  return `<figure class="dvx-sig dvx-sig-forms" aria-labelledby="dvx-sig-h">
    <figcaption><h3 class="dvx-sigh" id="dvx-sig-h">どの姿で戦うか</h3><p class="dvx-sigl">タイプ・特性・得意なことが姿で変わります。メガストーンを持たせた姿だけがメガシンカできます。</p></figcaption>
    <div class="dvx-forms fam-pills" role="group" aria-label="姿をくらべて選ぶ">${cards}</div>
    ${dvxProv(`棒は種族値（3つの姿で同じ目盛り、右端＝${DVX_MAX}）。役わりと使用率は${esc(dvxWhen(M))}の集計から。`,[`役わりは、その姿の集計でいちばん多い技から決めています（${esc(dxuFmtN(M.f))}）。`,'使用率はいまのルールでの強さではありません。'])}
  </figure>`;
}
/* マリルリ：ちからの仕組み（実数値 → ちからもち → はらだいこ）。棒は同じ目盛り */
function dvxPowerHTML(M,A){
  const k=DS_STK[A.su.k],hp=A.ab==='huge-power'||A.ab==='pure-power',base=M.st[k],two=hp&&k===1?base*2:base,after=Math.floor(two*dsMul(A.su.st));
  const top=M.mu.length?M.mu.reduce((a,x)=>{const v=x.op.o&&x.op.o.st?x.op.o.st[k]:0;return v>a.v?{v,n:x.op.n}:a},{v:0,n:''}):null;
  const steps=[[base,`${SN[k]}の実数値`,'この型・レベル50'],...(hp&&k===1?[[two,`${ABN[A.ab]}で2倍`,'特性の効果']]:[]),[after,`${A.su.n}で+${A.su.st}`,`ランク+${A.su.st}は${dsMul(A.su.st)}倍`]];
  const mx=Math.max(after,top?top.v:0);
  const drum=A.su.id===187,prio=(M.sv.mv||[]).find(x=>x&&(mvInfo(x.id)||{}).pri>0&&(mvInfo(x.id)||{}).pow>0);
  return `<figure class="dvx-sig dvx-sig-pow" aria-labelledby="dvx-sig-h">
    <figcaption><h3 class="dvx-sigh" id="dvx-sig-h">${esc(SN[k])}がここまで上がる</h3></figcaption>
    <ol class="dvx-pow">${steps.map(([v,t,s],i)=>`<li class="${i===steps.length-1?'is-last':''}"><span class="dvx-pwt"><b>${dsJw(esc(t))}</b><small>${esc(s)}</small></span><span class="dvx-pwb" aria-hidden="true"><i style="--w:${(v/mx*100).toFixed(1)}%"></i></span><b class="dvx-pwv">${v}</b></li>`).join('')}
      ${top&&top.v?`<li class="dvx-ref"><span class="dvx-pwt"><b>参考</b><small>${esc(top.n)}（${M.mu.length}匹でいちばん高い）</small></span><span class="dvx-pwb" aria-hidden="true"><i style="--w:${(top.v/mx*100).toFixed(1)}%"></i></span><b class="dvx-pwv">${top.v}</b></li>`:''}</ol>
    <div class="dvx-cost">
      ${drum?`<p><span class="dvx-k">代わりに</span><span>HP <b class="ds-num">${M.st[0]}</b> → <b class="ds-num dvx-bad">${M.st[0]-Math.floor(M.st[0]/2)}</b>（最大HPの半分を払う）</span></p>`:''}
      ${prio?`<p><span class="dvx-k">だから</span><span><b>${esc(mName(prio.id))}</b>（優先度+${mvInfo(prio.id).pri}）で、素早さ${M.spe}でも先に攻撃できる</span></p>`:''}
    </div>
    ${dvxProv(`この型の実数値から計算（レベル50）。参考の相手は${esc(dvxWhen(M))}によく使われた${M.mu.length}匹の型です。`,['相手の能力ポイントは攻撃（特殊の型は特攻）32・素早さ32・HP2と仮定。','はらだいこでHPを払ったことは、計算の画面には入れていません。'])}
  </figure>`;
}
/* ペリッパー：雨と仲間（場に出る → あめ → 仲間が得をする） */
function dvxRainHTML(M,A){
  const w=A.w,q=M.form||M.p,gain=(typeof WX_GAIN!=='undefined'&&WX_GAIN[w])||[],FX=DX_WXFXL[w]||[];
  const abOf=x=>x.base?[x.ab]:(ABD[x.no]||[]).map(a=>a[0]);
  const gainTxt=x=>{const r=[];const a=abOf(x).find(k=>gain.includes(k));
    if(a){const row=FX.find(f=>f[0].startsWith(ABN[a]||'@'));r.push(row?`${ABN[a]}で${row[0].replace((ABN[a]||'')+'の','')}${row[1]}`:ABN[a]);if(!x.base&&abOf(x).length>1)r[0]+='（特性しだい）'}
    if(w==='rain'&&x.t.includes('みず'))r.push('みず技1.5倍');if(w==='sun'&&x.t.includes('ほのお'))r.push('ほのお技1.5倍');return r};
  const tm=(M.row&&M.row.tm||[]).map(([id,v])=>{const x=dvxMateForm(M.f,id);return x?{q:x,v}:null}).filter(Boolean).slice(0,3);
  const it=M.sv.it&&M.sv.it.k,long=it&&ITEM_GUIDE[it]&&ITEM_GUIDE[it].cat==='場づくり';
  return `<figure class="dvx-sig dvx-sig-rain" aria-labelledby="dvx-sig-h">
    <figcaption><h3 class="dvx-sigh" id="dvx-sig-h">場に出ると、${esc(GM_WN[w])}になる</h3></figcaption>
    <div class="dvx-sky" style="--ty1:${COL[q.t[0]]};--ty2:${COL[q.t[1]||q.t[0]]}"><span class="dvx-rainl" aria-hidden="true"></span>
      <p class="dvx-skyh"><span class="dvx-fcm" aria-hidden="true">${stamp(q)}</span><span><b>${esc(q.n)}</b><small>特性 ${esc(ABN[A.ab]||A.ab)}${long?`・${esc(ITEMN[it])}で${esc(GM_WN[w])}が長く続く`:''}</small></span></p>
      <ul class="dvx-fx" aria-label="${esc(GM_WN[w])}の間に変わること">${FX.filter(f=>!f[2]).slice(0,4).map(([a,b])=>`<li><span>${dsJw(esc(a))}</span><b>${jaWrapHTML(b)}</b></li>`).join('')}</ul>
    </div>
    ${tm.length?`<p class="dvx-matesh">一緒に使われた仲間は、${esc(GM_WN[w])}でこう変わる</p>
    <ol class="dvx-mates">${tm.map(({q:x,v})=>{const g=gainTxt(x);return `<li><a href="#/p/${x.no}"><span class="dvx-fcm" aria-hidden="true">${stamp(x)}</span><span class="dvx-mn"><b>${esc(x.n)}</b>${g.length?g.map(t=>`<span class="dvx-gain">${esc(t)}</span>`).join(''):`<small>${esc(GM_WN[w])}で変わる特性・タイプはない</small>`}</span><span class="dvx-mp">${dxuPct(v)}</span></a></li>`}).join('')}</ol>`:''}
    ${dvxProv(`${esc(GM_WN[w])}の効果はゲームの決まり。仲間と割合（右の数字）は${esc(dvxWhen(M))}に${esc(q.n)}と一緒に使われた割合です。`,['割合は「このポケモンを使った人のうち、その仲間も入れていた人」。6匹のパーティそのものではありません。','メガシンカの姿の仲間は、そのメガの特性で書いています。'])}
  </figure>`;
}
/* 役わりが「攻める」で姿が1つのとき：攻撃・特攻・素早さの棒（目盛りは同じ） */
function dvxStatHTML(M){
  const q=M.form||M.p,S=[['HP',0],['攻撃',1],['防御',2],['特攻',3],['特防',4],['素早さ',5]];
  return `<figure class="dvx-sig" aria-labelledby="dvx-sig-h"><figcaption><h3 class="dvx-sigh" id="dvx-sig-h">種族値</h3></figcaption>
    <ul class="dvx-fcb dvx-fcb6">${S.map(([n,i])=>`<li><span>${n}</span><i style="--w:${Math.min(100,q.s[i]/DVX_MAX*100).toFixed(1)}%" aria-hidden="true"></i><b>${q.s[i]}</b></li>`).join('')}</ul></figure>`;
}
const dvxSigKind=(M,A)=>M.forms.length>1?'forms':A.k==='setup'?'power':A.k==='weather'?'rain':'stat';
function dvxSigHTML(M,A){const k=dvxSigKind(M,A);
  return k==='forms'?dvxFormsHTML(M):k==='power'?dvxPowerHTML(M,A):k==='rain'?dvxRainHTML(M,A):dvxStatHTML(M);
}
/* 強み・弱み（2つずつ、文だけ。くわしい根拠は③の行で） */
/* 上の図で見せたことはくり返さず、ほかの強み（交代しながら攻撃・効かない／いまひとつのタイプ）を足す */
const DVX_PIVOT=[369,521,812,575];
function dvxPoints(M,A,sig){
  const P=dsPoints(M,A,{all:true}),q=M.form||M.p,D=monDef(q);
  const drop={forms:/素早さ <b>|攻撃 <b>|特攻 <b>/,stat:/素早さ <b>/,power:/2倍|最大|先に動ける/,rain:/あめ|雨|すいすい|しめったいわ/}[sig];
  const S=P.S.filter(x=>!drop||!drop.test(x.t)),W=P.W.filter(x=>!(sig==='power'&&/HPが半分/.test(x.t)));
  const pv=(M.sv.mv||[]).find(x=>x&&DVX_PIVOT.includes(x.id));
  if(pv)S.push({t:`<b>${esc(mName(pv.id))}</b>で攻撃しながら交代できる`,d:'この型の技。不利な相手から引きやすい'});
  const res=D.filter(x=>x.m>0&&x.m<1);
  if(res.length>=4)S.push({t:`<b>${res.length}つ</b>のタイプの技を半分以下で受ける`,d:res.map(x=>x.t).join('・')});
  const all=x=>({...x,t:x.t.replace(/(\d+)匹のうち(<b>)?(\d+)匹(<\/b>)?/,(m,a,b1,c,b2)=>a===c?`${b1||''}${a}匹すべて${b2||''}`:m)});
  return{S:S.slice(0,2).map(all),W:W.slice(0,2).map(all)};
}
function dvxSwHTML(M,A,sig){
  const P=dvxPoints(M,A,sig),S=P.S,W=P.W;
  const li=(x,c)=>`<li class="dvx-sw-${c}"><span class="ds-mk ds-mk-${c}" aria-hidden="true"></span><span><span class="dvx-swt">${dsJw(x.t)}</span><small>${esc(x.d)}</small></span></li>`;
  return `<div class="dvx-sw"><div><h3 class="dvx-swh">強み</h3><ul>${S.map(x=>li(x,'g')).join('')}</ul></div><div><h3 class="dvx-swh">弱み</h3><ul>${W.map(x=>li(x,'b')).join('')}</ul></div></div>`;
}
/* 最初の画面の帯：弱点のタイプ・おすすめの型・計算（くわしい型は下に） */
function dvxQuickHTML(M,A){
  const q=M.form||M.p,D=monDef(q).filter(x=>x.m>=2).sort((a,b)=>b.m-a.m),sv=M.sv,it=sv.it&&sv.it.k;
  const role=bgRoleName(sv,bgTy(M.p,sv));
  const tc=D.slice(0,4).map(x=>`<li style="--c:${COL[x.t]}"><span>${esc(x.t)}</span><b>×${x.m}</b></li>`).join('')+(D.length>4?`<li class="dvx-tcx">ほか${D.length-4}</li>`:'');
  return `<div class="dvx-q">
    ${D.length?`<div class="dvx-qw"><span class="dvx-ql">弱点</span><ul class="dvx-tc" aria-label="弱点のタイプ">${tc}</ul></div>`:''}
    <div class="dvx-qb"><a class="dvx-qbn" href="#dvx-build" data-dujump><span class="dvx-ql">おすすめの型</span><b>${dsJw(esc(role))}</b><small>${esc(it?ITEMN[it]||it:'持ち物なし')}・${esc(ABN[sv.ab&&sv.ab.k]||'')}</small></a>
      <button type="button" class="du-btn dvx-qc" data-dvxp="calc" aria-label="おすすめの型で計算する">${SVG(DXU_IC.calc,18)}計算</button></div>
  </div>`;
}
/* ---- ② 使う ---- */
/* そのポケモンに合った2つ目の計算 */
function dvxAlt(M,A){
  const it=M.sv.it&&M.sv.it.k;
  if(A.k==='setup')return {k:'setup',t:`${A.su.n}のあと（${SN[DS_STK[A.su.k]]}+${A.su.st}）で計算する`};
  if(A.k==='weather')return {k:'wx:'+A.w,t:`${GM_WN[A.w]}の中で計算する`};
  if(M.row&&!M.p.base&&it!=='choicescarf'&&M.row.it.some(([k,v])=>k==='choicescarf'&&v>=10))return {k:'item:choicescarf',t:'こだわりスカーフを持たせて計算する'};
  return null;
}
function dvxBuildHTML(M,A){
  const {p,sv,src}=M;if(!sv)return `<section class="dvx-build" id="dvx-build"><p class="du-none">この姿・形式の型はまだありません。</p><button type="button" class="du-btn2" data-dpgo="4">型・育成を開く</button></section>`;
  const isData=src.k==='data',row=isData?M.row:null,role=bgRoleName(sv,bgTy(p,sv));
  const pc=(list,k)=>{const x=(list||[]).find(a=>a[0]===k);return x?x[1]:null};
  const it=sv.it&&sv.it.k,ab=sv.ab&&sv.ab.k;
  const itPc=row?pc(row.it.map(([k,v])=>[k==='leek'?'stick':k,v]),it):null,abPc=row?pc(row.ab.map(([k,v])=>[ABK[nrm(k)],v]),ab):null;
  const mvs=(sv.mv||[]).filter(x=>x&&x.id!=null).map(x=>{const i=mvInfo(x.id)||{};return `<li style="--mc:${COL[i.t]||'var(--du-3)'}"><b>${esc(mName(x.id))}</b><small>${esc(i.t||'')}・${i.cls===2?'変化':i.cls===1?'特殊':'物理'}</small></li>`}).join('');
  const alt=dvxAlt(M,A);
  const prov=isData?dvxProv(`${esc(dvxWhen(M))}の集計（Pokémon Showdown）で、項目ごとにいちばん多いもの${itPc!=null?`。持ち物は${dxuPct(itPc)}の人が選んでいます`:''}。`,['持ち物・特性・技の組み合わせの割合は集計にありません。1人の実際の型とは限りません。','能力ポイントは集計の振り方を当てはめた値で、ゲームの能力ポイントと同じかは未確認です。',...(M.m&&M.m.notes&&M.m.notes.length?M.m.notes.map(esc):[])])
    :dvxProv(M.mixed!=null?'集計では使い方の違う型が半々に混ざっていたため、種族値・覚える技・特性から当サイトが組んだ型です。':'種族値・覚える技・特性から当サイトが組んだ型です。',[M.mixed?`集計の様子：${esc(M.mixed)}。1位どうしを組み合わせると筋が通らない型になります。`:'実際によく使われている型とは限りません。']);
  return `<section class="dvx-build" id="dvx-build" aria-labelledby="dvx-build-h">
    <p class="dvx-eye">おすすめの型</p>
    <h3 class="dvx-bt" id="dvx-build-h">${dsJw(esc(role))}</h3>
    <dl class="dvx-spec">
      <div><dt>持ち物</dt><dd>${jaWrapHTML(it?ITEMN[it]||it:'なし')}</dd></div>
      <div><dt>特性</dt><dd>${jaWrapHTML(ab?ABN[ab]||ab:'—')}</dd></div>
      <div><dt>性格</dt><dd>${esc((natName(sv.up,sv.dn)||'補正なし').replace(/（.*$/,''))}${sv.up>0?`<small>${esc(SN[sv.up])}↑${esc(SN[sv.dn])}↓</small>`:''}</dd></div>
    </dl>
    <ul class="dvx-mv" aria-label="技">${mvs}</ul>
    <p class="dvx-sp"><span>能力ポイント</span>${esc(dxuSpTxt(sv.sp))}</p>
    <div class="dvx-acts">
      <button type="button" class="du-btn dvx-b-calc" data-dvxk="calc" ${isData?'data-ducalc="self"':`data-dxacalc="${esc(dxSig(src.e))}"`}>${SVG(DXU_IC.calc,18)}この型で計算する</button>
      ${alt?`<button type="button" class="du-btn2 dvx-b-alt" data-dvxk="alt" data-dvxcalc="${esc(alt.k)}">${dsJw(esc(alt.t))}</button>`:''}
      <div class="dvx-links"><button type="button" class="du-more" data-dvxk="party" data-duparty>パーティに入れる<span aria-hidden="true">›</span></button><button type="button" class="du-more" data-dpgo="4">ほかの型<span aria-hidden="true">›</span></button></div>
    </div>
    <p class="du-bs" id="bg-status" role="status"></p>
    ${prov}
  </section>`;
}
/* 苦手な相手（3匹）：受けるダメージと、そのまま計算へ */
function dvxThreatHTML(M,A){
  if(!M.mu.length)return '';
  const L=M.lose.slice().sort((a,b)=>a.op.rank-b.op.rank).slice(0,3);
  const dm=v=>v?`${Math.round(v.fmin)}〜${Math.round(v.fmax)}%`:'—';
  const role=A.k==='weather'?`<p class="dvx-note">${esc((M.form||M.p).n)}の役目は${esc(GM_WN[A.w])}で味方を助けること。1対1の勝ち負けは参考です。</p>`:'';
  return `<section class="dvx-th" id="dvx-th" aria-labelledby="dvx-th-h">
    <h3 class="dvx-h" id="dvx-th-h">苦手な相手</h3>${role}
    ${L.length?`<ul class="dvx-thl">${L.map(x=>`<li><span class="dvx-fcm" aria-hidden="true">${stamp(byNo[x.op.no]||{s:[0,0,0,0,0,0],t:['ノーマル']})}</span><span class="dvx-thn"><b>${esc(x.op.n)}</b><small>受ける ${dm(x.ot)}${x.ot&&x.ot.mvn?`（${esc(x.ot.mvn)}）`:''}・${esc(dxuSpd(x))}</small></span><button type="button" class="du-btn3 dvx-thc" data-ducalc="op:${esc(x.op.key)}" aria-label="${esc(x.op.n)}を受ける側にして計算する">計算</button></li>`).join('')}</ul>`
      :`<p class="dvx-note">よく使われた${M.mu.length}匹の中に、1対1で勝ち筋がない相手はいませんでした。</p>`}
    ${dvxProv(`${esc(dvxWhen(M))}によく使われた${M.mu.length}匹と、上の型で1対1をしたときの計算（使用率の高い順に3匹）。`,['レベル50・お互いHP満タン・交代なし。','相手の型は集計のいちばん多い組み合わせ、能力ポイントは攻撃（特殊の型は特攻）32・素早さ32・HP2と仮定。',...(M.f==='double'?[esc(DG_DOUBLE_SCOPE)]:[])])}
  </section>`;
}
/* ---- ③ 調べる ---- */
function dvxExploreHTML(M,rest){
  const q=M.form||M.p,D=monDef(q),wk=D.filter(x=>x.m>=2).length,res=D.filter(x=>x.m>0&&x.m<1).length,imm=D.filter(x=>x.m===0).length;
  const fast=M.mu.filter(x=>x.ospe>M.spe).length,slow=M.mu.filter(x=>x.ospe<M.spe).length;
  const R=mvpRows(M.f),n=R?R.rows.length:150;
  const tab=(i,t,s)=>`<li><button type="button" class="dvx-row" data-dpgo="${i}"><span><b>${t}</b><small>${s}</small></span><span class="dvx-arr" aria-hidden="true">›</span></button></li>`;
  const fold=(id,t,s,body)=>body?`<li><details class="dvx-fold" id="${id}"><summary class="dvx-row"><span><b>${t}</b><small>${s}</small></span><span class="dvx-arr" aria-hidden="true">›</span></summary><div class="dvx-foldb">${body}</div></details></li>`:'';
  const past=`<dl class="dvx-kv"><div><dt>使用率</dt><dd>${M.row?`${dxuPct(M.row.usage)}（${M.row.rank}位／上位${n}匹）`:`上位${n}匹に入っていません`}</dd></div>
    ${M.forms.length>1?`<div><dt>ほかの姿</dt><dd>${M.forms.filter(({q})=>q.no!==M.p.no).map(({q,r})=>`${esc(dxuFormName(q))} ${r?`${dxuPct(r.usage)}（${r.rank}位）`:'上位外'}`).join('・')}</dd></div>`:''}</dl>
    <p class="du-fn">${esc(dvxWhen(M))}・${esc(dxuFmtN(M.f))}の集計です。いまのルール（${esc(MVP_CURRENT.reg)}）で強いかどうかとは別の数字です。</p>${dxuTmHTML(M)}`;
  return `<section class="dvx-ex" aria-labelledby="dvx-ex-h">
    <h2 class="dvx-layer" id="dvx-ex-h"><span aria-hidden="true"></span>もっと調べる</h2>
    <ul class="dvx-rows">
      ${M.mu.length?fold('dvx-f-mu','よく使われた相手との1対1',`${M.mu.length}匹のうち 有利${M.win.length}・五分${M.even.length}・苦手${M.lose.length}`,dxuMuHTML(M)):''}
      ${M.spe!=null&&M.mu.length?fold('dvx-f-spd','素早さの並び',`この型は${M.spe}。${M.mu.length}匹のうち`+(!slow?`${fast}匹すべてより遅い`:!fast?`${slow}匹すべてより速い`:`${slow}匹より速く、${fast}匹より遅い`)+(slow+fast<M.mu.length?`（同じ速さ${M.mu.length-slow-fast}）`:''),dxuSpdHTML(M)):''}
      ${tab(1,'能力',`種族値の合計 ${q.s.reduce((a,b)=>a+b,0)}・実数値の計算`)}
      ${tab(2,'相性',`弱点${wk}・いまひとつ${res}${imm?`・効かない${imm}`:''}（受けるダメージの倍率）`)}
      ${tab(3,'技・特性','覚える技と、目的ごとの技')}
      ${tab(4,'型・育成','ほかの型・自分で組む')}
      ${tab(5,'対策',`${esc(q.n)}の倒し方`)}
      ${fold('dvx-f-past','過去の使用データ',M.row?`${dxuPct(M.row.usage)}・${M.row.rank}位（${esc(dvxWhen(M))}）`:esc(dvxWhen(M)),past)}
    </ul>
    ${dxuSrcHTML(M,rest)}
  </section>`;
}
/* ---- まとめ ---- */
let DVX_LAST=null;
function dvxOverviewHTML(p,g,rest){
  const M=dxuModel(p,g);
  if(!M.sv)return `<div class="dxo dxd-o du-x dvx-x" data-du="${p.no}"><p class="dvx-empty">この姿・形式の型を組めませんでした。「型・育成」タブで自分で組めます。</p><button type="button" class="du-btn2" data-dpgo="4">型・育成を開く</button>${dxuSrcHTML(M,rest)}</div>`;
  const A=dsArch(M),q=M.form||p;DVX_LAST={no:p.no,A:A.k};
  return `<div class="dxo dxd-o du-x dvx-x dvx-a-${A.k}" data-du="${p.no}" data-arch="${A.k}" style="--ty1:${COL[q.t[0]]};--ty2:${COL[q.t[1]||q.t[0]]}">
    <section class="dvx-know" id="dvx-know" aria-labelledby="dvx-head">
      <p class="dvx-role"><span class="ds-hex" aria-hidden="true"></span>${esc(DS_ARCHN[A.k](A.k==='weather'?A.w:A.side))}</p>
      <h2 class="dvx-head" id="dvx-head">${jaWrapHTML(dsHeadline(M,A))}</h2>
      ${dvxQuickHTML(M,A)}
      ${dvxSigHTML(M,A)}
      ${dvxSwHTML(M,A,dvxSigKind(M,A))}
    </section>
    <div class="dvx-use" aria-label="使う">
      <h2 class="dvx-layer"><span aria-hidden="true"></span>使ってみる</h2>
      ${dvxBuildHTML(M,A)}
      ${dvxThreatHTML(M,A)}
    </div>
    ${dvxExploreHTML(M,rest)}
  </div>`;
}
/* 2つ目の計算（積んだあと・持ち物・天気）。案Sと同じ受けわたし（dxuCalcX）に、天気だけ足す */
document.addEventListener('click',ev=>{
  const b=ev.target.closest&&ev.target.closest('.dvx-x [data-dvxcalc]');if(!b)return;const M=dxuCur();if(!M||!M.sv)return;const A=dsArch(M);
  const v=b.dataset.dvxcalc,nm=(M.form||M.p).n;let sv=M.sv,label=`${nm}：${M.src.k==='data'?'集計のいちばん多い組み合わせ':'当サイトの提案'}`,stg=null,wx=null;
  if(v==='setup'&&A.k==='setup'){stg={[A.su.k]:A.su.st};label+=`・${A.su.n}のあと（${SN[DS_STK[A.su.k]]}+${A.su.st}）`}
  else if(v.startsWith('item:')){const k=v.slice(5);if(!(sv.it&&sv.it.k===k)){sv={...JSON.parse(JSON.stringify(sv)),it:{k,n:ITEMN[k]||k}};label+=`・持ち物を${ITEMN[k]||k}にかえた型`}}
  else if(v.startsWith('wx:')){wx=v.slice(3);label+=`・${GM_WN[wx]||wx}の中`}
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
/* PC（1280px以上）：右の列に「この型で使う」（読み進めても計算・パーティへすぐ）。押すと本文の同じボタンを押す＝受けわたしは1つ */
function dvxSide(){
  const side=document.querySelector('.pcside');if(!side)return;let t=document.getElementById('dvx-side');
  const el=document.querySelector('#ovpanel .dvx-x');
  if(!el||!DVX_LAST||+el.dataset.du!==DVX_LAST.no||!el.querySelector('.dvx-b-calc')){if(t)t.remove();return}
  const bt=el.querySelector('.dvx-bt'),alt=el.querySelector('.dvx-b-alt'),sp=el.querySelectorAll('.dvx-spec dd');
  const h=`<h2>この型で使う</h2><p class="dvx-sdn">${bt?bt.innerHTML:''}</p><p class="dvx-sds">${[...sp].slice(0,2).map(d=>esc(d.childNodes[0].textContent)).join('・')}</p>
    <button type="button" class="du-btn" data-dvxp="calc">${SVG(DXU_IC.calc,18)}この型で計算する</button>${alt?`<button type="button" class="du-btn2" data-dvxp="alt">${alt.innerHTML}</button>`:''}
    <button type="button" class="du-more" data-dvxp="party">パーティに入れる<span aria-hidden="true">›</span></button>
    <p class="dvx-sdl"><a href="#dvx-th">苦手な相手</a><a href="#dvx-ex-h">もっと調べる</a></p>`;
  if(!t){t=document.createElement('section');t.id='dvx-side';t.className='pcs-box dvx-side';t.setAttribute('aria-label','この型で使う');const s=side.querySelector('.pcs-search');s?s.after(t):side.prepend(t)}
  if(t.dataset.h!==h){t.dataset.h=h;t.innerHTML=h}
}
document.addEventListener('click',ev=>{
  const b=ev.target.closest&&ev.target.closest('#dvx-side [data-dvxp],#ovpanel .dvx-x [data-dvxp]');if(b){const x=document.querySelector(`#ovpanel .dvx-x [data-dvxk="${b.dataset.dvxp}"]`);if(x)x.click();return}
  const a=ev.target.closest&&ev.target.closest('#dvx-side .dvx-sdl a');if(!a)return;const el=document.getElementById(a.getAttribute('href').slice(1));if(!el)return;ev.preventDefault();
  el.scrollIntoView({block:'start',behavior:typeof reduceMotion!=='undefined'&&reduceMotion?'auto':'smooth'});
});
/* 知らせは描く前に来るので、その場で入れる（ずれない） */
new MutationObserver(()=>dvxSide()).observe(document.getElementById('view')||document.body,{childList:true,subtree:true});
