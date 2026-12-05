/* ===================== 図鑑のページ：使う人の目的から作り直す案（?dxdir=u、2026/12/05・別のブランチだけ・依頼主の確認前） =====================
   依頼主「We are presenting available data instead of solving users' actual problems. Restart the UX design from first principles」。
   ページの目的＝「好きなポケモンで強くなる」。概要のタブで答える順：
     ① いまどれくらい使われているか（出典・レギュレーション・対戦数を同じ行に）
     ② どう育てるか（いちばん多い組み合わせ＝主役。計算・パーティへすぐ）
     ③ 強みと弱み（どれも下の根拠へつながる）
     ④ よく使われる相手との1対1（名前・型・前提を出す。勝ち負けは 60-diag.js の dgMatch そのまま）
     ⑤ 素早さ（同じ相手の実数値の順。攻撃・特攻と同じ図に混ぜない）
     ⑥ タイプ相性・種族値・一緒に使われる仲間 → ⑦ 出典と前提（たたむ）
   前の案の「29匹中22匹より速い」（種族値などで選んだ相手）は使わない。相手は PokéKit（Smogon / Pokémon Showdown の集計、75-mvp-data.js、
   サイトに同梱＝外を読まないので同じ入力なら同じ結果）の同じ形式の使用率上位20匹（76-mvp.js の mvpOpps）。前のレギュレーション（M-C）の集計だと必ず書く。
   新しい計算・判定は作らない：mvpSet・kdApplySp・mvpOpps・mvpCtx・dgMatch・monDef・calcStats・savedToCalc・setToSaved・bgEntries・bgToParty。
   計算への受けわたしは、画面に出した型・相手の型そのもの（src:'guide'。計算の画面で「図鑑の型：…」と出る）。公式の画像は使わない（印は stamp の六角形）。 */
const dxuOn=p=>!!p&&DX_DIR==='u'&&dxRefOn(p);
const DXU_OPPN=20;
const DXU_IC={calc:'<rect x="5" y="3" width="14" height="18" rx="2.6"/><path d="M8.6 7.2h6.8"/><path d="M8.7 11.2h.01M12 11.2h.01M15.3 11.2h.01M8.7 14.6h.01M12 14.6h.01M15.3 14.6h.01M8.7 18h.01M12 18h3.3"/>',check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>'};
const dxuNb=t=>String(t).replace(/M-([A-Z])/g,'M\u2011$1');
const dxuPct=v=>v==null?'':(Math.round(v*10)/10)+'%';
const dxuSpTxt=sp=>(sp||[]).map((v,i)=>v?`${['HP','攻撃','防御','特攻','特防','素早さ'][i]} ${v}`:'').filter(Boolean).join(' ・ ')||'なし';
const dxuFmtN=f=>f==='double'?'ダブル':'シングル';
const dxuFormName=q=>q.base?(formInfo(q).tag||'メガ'):'元の姿';
/* 計算の画面に渡す形（90-buildguide.js の bgCalcX と同じ作り方。出どころは「図鑑の型」） */
function dxuCalcX(no,sv,label,from){
  const c=savedToCalc(no,sv);if(!c)return null;
  const q=megaOf(no,c.item)||byNo[no],s=setToSaved(q,c);
  return{no,src:'guide',ref:null,guide:{label,kind:'live',from},form:q.mega?q.no:null,ab:c.ab||'',item:c.item||'',sp:[...s.sp],up:s.up,dn:s.dn,
    moves:(c.moves||[]).filter(m=>!m.prot&&m.pow>0),stg:{atk:0,def:0,spa:0,spd:0,spe:0}};
}
/* 型の筋：攻撃技の多い方の能力（物理＝攻撃、特殊＝特攻）に能力ポイントも性格の補正も無ければ、筋が通らない */
function dxuCoherent(sv){
  const c=(sv.mv||[]).map(x=>x&&mvInfo(x.id)).filter(i=>i&&i.pow>0&&i.cls!==2);if(!c.length)return true;
  const ph=c.filter(i=>i.cls===0).length,sp=c.length-ph,k=ph>=sp?1:3;
  return !!(sv.sp&&sv.sp[k]>0)||sv.up===k;
}
/* 割合の近い1位と2位（特性・技）：使い方の違う型が混ざっているしるし */
function dxuMixTxt(r){
  const pairs=[];const ab=r.ab.filter(x=>x[1]>=30);if(ab.length>=2)pairs.push(`特性 ${ab.slice(0,2).map(([k])=>ABN[ABK[nrm(k)]]||k).join('と')}が半々`);
  const mv=r.mv.filter(x=>x[1]>=40&&x[1]<=60).slice(0,4).map(([k])=>mName(MVKA[nrm(k)]));if(mv.length>=2)pairs.push(`技 ${mv.join('・')}がどれも約半分`);
  return pairs.join('／');
}
/* その姿の集計の行（メガは元の姿の番号＋メガストーン） */
const dxuRow=(f,q)=>typeof mvpRowOf==='function'?mvpRowOf(f,q.base||q.no,q.base?q.stone:null):null;
let DXU_C={};
function dxuModel(p,g){
  const f=DPF||FMT,base=p.base||p.no,stone=p.base?p.stone:null,meta=mvpMeta(f),row=dxuRow(f,p);
  const key=[p.no,f,MVP_DATA.version,typeof TEAMS!=='undefined'?0:0,DX_DIR==='v'?'v':''].join('|');if(DXU_C[key])return DXU_C[key];
  /* ② 型：集計のいちばん多い組み合わせ（振り方は集計でいちばん多い1つ）。集計に無ければ「型・育成」タブのおすすめ（bgEntries） */
  let sv=null,src=null,m=null,entry=null;const M0={};
  if(row){m=mvpSet(f,base,{stone,anyLegal:true,anyMv:true});
    if(m.st==='ok'){sv=JSON.parse(JSON.stringify(m.sv));const sp=kdApplySp(sv,row);src={k:'data',sp};
      /* 集計の項目ごとの1位を組み合わせると筋が通らないとき（攻める技の能力に1ポイントも振らず、性格でも上げない等）は、
         使い方の違う型が混ざっている。うそにならないよう「型・育成」タブのおすすめを先に出し、理由を書く */
      if(!dxuCoherent(sv)){M0.mixed=dxuMixTxt(row);sv=null;src=null}}}
  /* 案V/W/X：おすすめの型には、あなたがパーティに登録した型を使わない（あなたの型は別に出して比べる。2026/12/05 案Xで、W までは「当サイトの提案」と書いてあなたの型を出すことがあったのを直した） */
  if(!sv){let L=[];try{L=bgEntries(p,g,f)}catch(e){}if(DX_DIR==='v')L=L.filter(x=>x.kind!=='mine');entry=dxPick(L);if(entry){sv=entry.saved;src={k:'entry',e:entry}}}
  const forms=dxnFormsOf(p).map(q=>({q,r:dxuRow(f,q)}));
  const M={p,g,f,base,stone,meta,row,sv,src,m,entry,forms,mu:[],skip:[],spe:null,st:null,mixed:M0.mixed||null};
  if(!sv)return DXU_C[key]=M;
  const c=savedToCalc(base,sv);
  /* ④ 1対1：パーティ・画面の天気・ランクバトルの集計を使わない同じ条件で（mvpCtx）。メガシンカはこの姿だけ */
  const O=mvpOpps(f);
  try{mvpCtx([{no:base,set:sv}],()=>{const keepM=WX_MEGA;WX_MEGA=stone?base:null;
    try{const a=mkMon(byNo[base],'me',c);M.st=a.st;M.spe=a.st[5];M.form=a.p;
      (O?O.list:[]).slice(0,DXU_OPPN).forEach(op=>{let d=null;try{d=dgMatch(a,op.o)}catch(e){}
        if(!d){M.skip.push(op.n);return}
        M.mu.push({op,k:d.k,r:d.r,t:d.t,why:(d.why||[]).slice(0,3),me:d.me,ot:d.op,spd:d.spd,ospe:op.o.st[5]})})}
    finally{WX_MEGA=keepM}})}catch(e){M.err=String(e&&e.message||e)}
  M.oppSkip=O?O.skip:[];
  M.win=M.mu.filter(x=>x.r>=3);M.even=M.mu.filter(x=>x.r===2);M.lose=M.mu.filter(x=>x.r<=1);
  return DXU_C[key]=M;
}
/* ---- 部品 ---- */
const dxuSrcLine=M=>{const m=M.meta;return m?`前のレギュレーションM-C・${m.month.replace('-','年')}月・Pokémon Showdown（レート${m.cutoff}以上・${m.battles.toLocaleString()}戦）・PokéKit`:''};
const dxuSrcShort=M=>{const m=M.meta;return m?`Pokémon Showdown・前のレギュレーションM-C・${m.month.replace('-','年')}月`:''};
const dxuMk=(q,sz)=>`<span class="du-mk" aria-hidden="true">${stamp(q)}</span>`;
function dxuStandHTML(M){
  const {p,f,row,forms}=M,R=mvpRows(f),n=R?R.rows.length:150,reg=typeof bgReg==='function'?bgReg(p):null;
  const big=row?`<p class="du-rk"><span class="du-rkn">${row.rank}</span><span class="du-rkt"><b>位</b><small>使用率 ${dxuPct(row.usage)}</small></span></p>`
    :`<p class="du-rk du-rk0"><span class="du-rkt"><b>上位${n}匹に入っていません</b><small>使われることが少ないポケモンです</small></span></p>`;
  const low=row&&row.usage<1?`<p class="du-fn du-low">使う人が少ないため、下の割合は少ない対戦から出た数字です。参考程度に。</p>`:'';
  const oth=forms.filter(({q})=>q.no!==p.no);
  const fl=oth.length?`<p class="du-oth">ほかの姿：${oth.map(({q,r})=>`${esc(dxuFormName(q))} ${r?`${r.rank}位（${dxuPct(r.usage)}）`:'上位外'}`).join('・')}</p>`:'';
  return `<section class="du-stand" id="du-stand" aria-labelledby="du-stand-h">
    <h2 class="du-eye" id="du-stand-h">${dxuFmtN(f)}の使用率の順位</h2>
    <div class="du-stand-r">${big}${reg?`<p class="du-reg du-reg-${reg.st}">${reg.st==='ok'?SVG(DXU_IC.check,14):''}<span>${esc(dxuNb(reg.s))}</span></p>`:''}</div>
    ${fl}${low}
    <p class="du-src">集計：<a href="#du-src" class="du-srcl" data-dusrc aria-label="${esc('出典と前提を見る：'+dxuSrcLine(M))}">${esc(dxuNb(dxuSrcShort(M)||'出典'))}</a></p>
  </section>`;
}
/* ② 型（主役） */
function dxuBuildHTML(M){
  const {p,f,sv,src}=M;if(!sv)return `<section class="du-build"><p class="du-none">この姿・形式の型はまだありません。「型・育成」タブで自分で組めます。</p><button type="button" class="du-btn2" data-dpgo="4">型・育成を開く</button></section>`;
  const row=src.k==='data'?M.row:null;
  const q=M.form||p,role=bgRoleName(sv,bgTy(p,sv)),pc=(list,k)=>{const x=(list||[]).find(a=>a[0]===k);return x?x[1]:null};
  const rItem=row?row.it.map(([k,v])=>[k==='leek'?'stick':k,v]):[],it=sv.it&&sv.it.k,ab=sv.ab&&sv.ab.k;
  const abPc=row?pc(row.ab.map(([k,v])=>[ABK[nrm(k)],v]),ab):null,itPc=row?pc(rItem,it):null;
  const alt=(list,cur,nm)=>{const x=(list||[]).find(([k,v])=>k!==cur&&v>=15);return x?`<small class="du-alt">次に多い：${esc(nm(x[0]))} ${dxuPct(x[1])}</small>`:''};
  const sp0=src.k==='data'&&row&&row.sp&&row.sp[0];
  const mvs=(sv.mv||[]).filter(x=>x&&x.id!=null).map(x=>{const i=mvInfo(x.id)||{},mp=row?pc(row.mv.map(([k,v])=>[MVKA[nrm(k)],v]),x.id):null;
    return `<li style="--mc:${COL[i.t]||'var(--du-3)'}"><span class="du-mvn">${esc(mName(x.id))}</span><span class="du-mvs">${esc(i.t||'')}・${i.cls===2?'変化':i.cls===1?'特殊':'物理'}</span>${mp!=null?`<b class="du-mvp">${dxuPct(mp)}</b>`:''}</li>`}).join('');
  const st=M.st?SN.map((n,i)=>`<span><small>${n==='素早さ'?'素早':n}</small>${M.st[i]}</span>`).join(''):'';
  const isData=src.k==='data';
  const mixed=M.mixed!=null?`<p class="du-mix">集計には使い方の違う型が同じくらい混ざっていて${M.mixed?`（${esc(M.mixed)}）`:''}、1位どうしを組み合わせると筋が通りません。ここでは当サイトの提案を出しています。</p>`:'';
  return `<section class="du-build" id="du-build" aria-labelledby="du-build-h">
    <p class="du-eye">${isData?'いちばん多く使われている組み合わせ':'この姿の型（当サイトの提案）'}</p>
    <h2 class="du-bt" id="du-build-h">${esc(role)}</h2>${mixed}
    <dl class="du-spec">
      <div><dt>持ち物</dt><dd><b>${esc(it?ITEMN[it]||it:'なし')}</b>${itPc!=null?`<span class="du-pc">${dxuPct(itPc)}</span>`:''}${isData&&!p.base?alt(rItem,it,k=>ITEMN[k]||k):''}</dd></div>
      <div><dt>特性</dt><dd><b>${esc(ab?ABN[ab]||ab:'—')}</b>${abPc!=null?`<span class="du-pc">${dxuPct(abPc)}</span>`:''}${isData&&row?alt(row.ab.map(([k,v])=>[ABK[nrm(k)],v]),ab,k=>ABN[k]||k):''}</dd></div>
      <div><dt>性格</dt><dd><b>${esc((natName(sv.up,sv.dn)||'補正なし').replace(/（.*$/,''))}</b><small class="du-alt">${sv.up>0?`${SN[sv.up]}↑ ${SN[sv.dn]}↓`:''}</small></dd></div>
      <div><dt>能力ポイント</dt><dd><b>${esc(dxuSpTxt(sv.sp))}</b>${sp0?`<span class="du-pc">${dxuPct(sp0[2])}</span>`:''}</dd></div>
    </dl>
    <ul class="du-mv" aria-label="技">${mvs}</ul>
    ${st?`<p class="du-stx" aria-label="この型の実数値（レベル50）">${st}</p>`:''}
    <div class="du-act">
      <button type="button" class="du-btn" ${isData?'data-ducalc="self"':`data-dxacalc="${esc(dxSig(src.e))}"`}>${SVG(DXU_IC.calc,18)}この型で計算する</button>
    </div>
    <div class="du-links"><button type="button" class="du-more" data-duparty>パーティに入れる<span aria-hidden="true">›</span></button><button type="button" class="du-more" data-dpgo="4">ほかの型・自分で組む<span aria-hidden="true">›</span></button></div>
    <p class="du-bs" id="bg-status" role="status"></p>
    ${isData&&row?`<details class="du-d"><summary>持ち物の割合を見る</summary><ul class="du-bars">${rItem.slice(0,6).map(([k,v])=>`<li><span>${esc(ITEMN[k]||k)}</span><i style="--w:${Math.min(100,v)}%"></i><b>${dxuPct(v)}</b></li>`).join('')}</ul>
      <p class="du-fn">項目ごとの割合です（持ち物・技・特性の組み合わせの割合は集計にありません）。${p.base?'メガシンカの姿は、持ち物がメガストーンに決まります。':''}</p></details>`:''}
    <p class="du-fn">${isData?`項目ごとの1位を組み合わせた型で、実際の1人の型とは限りません。能力ポイントは集計の振り方を当てはめた値です（ゲームの能力ポイントと同じかは未確認）。${M.m&&M.m.notes&&M.m.notes.length?esc(M.m.notes.join('。'))+'。':''}`:esc(BG_SRC_NOTE[src.e.kind]||'')}</p>
  </section>`;
}
/* ③ 強みと弱み（どれも根拠の場所へ） */
function dxuSwHTML(M){
  const {p}=M,q=M.form||p,D=monDef(q),S=[],W=[];
  const names=L=>L.slice(0,3).map(x=>esc(x.op.n)).join('・');
  /* 型の特性が戦い方そのものになるもの（天気・ちからもち）は、いちばん先に */
  const ab=M.sv&&M.sv.ab&&M.sv.ab.k,w=ab&&typeof WSET!=='undefined'&&WSET[ab];
  if(w&&typeof GM_WN!=='undefined'){const fx=(typeof DX_WXFXL!=='undefined'&&DX_WXFXL[w]||[]).slice(0,2).map(([a,b])=>`${a}${b}`).join('・');
    S.push([`場に出ると<b>${esc(GM_WN[w])}</b>にする`,`特性${esc(ABN[ab]||ab)}${fx?`：${esc(fx)}`:''}`,'#du-build'])}
  if(ab==='huge-power'||ab==='pure-power')S.push([`攻撃が<b>2倍</b>になる`,`特性${esc(ABN[ab]||ab)}（攻撃種族値${q.s[1]}でも、実数値は2倍で計算）`,'#du-build']);
  if(M.win.length)S.push([`よく使われる${M.mu.length}匹のうち、<b>${M.win.length}匹</b>に1対1で有利`,names(M.win),'#du-mu']);
  const imm=D.filter(x=>x.m===0),qr=D.filter(x=>x.m>0&&x.m<=.25);
  if(imm.length)S.push([`<b>${imm.map(x=>esc(x.t)).join('・')}</b>の技が効かない`,imm.map(x=>x.by?`特性${esc(ABN[x.by]||x.by)}`:`${esc(q.t.join('・'))}タイプのため`).join('・'),'#du-def']);
  else if(qr.length)S.push([`<b>${qr.map(x=>esc(x.t)).join('・')}</b>の技は4分の1`,`${esc(q.t.join('・'))}タイプのため`,'#du-def']);
  const top=[1,3,5].map(i=>[i,q.s[i]]).sort((a,b)=>b[1]-a[1])[0];
  if(top[1]>=100)S.push([`${SN[top[0]]}の種族値<b>${top[1]}</b>`,top[0]===5?'素早さの順位は下で比べています':'技の威力のもとになる能力','#du-st']);
  const w4=D.filter(x=>x.m>=4),w2=D.filter(x=>x.m>=2&&x.m<4);
  if(w4.length)W.push([`<b>${w4.map(x=>esc(x.t)).join('・')}</b>の技が4倍`,`${esc(q.t.join('・'))}タイプのため`,'#du-def']);
  if(w2.length)W.push([`<b>${w2.map(x=>esc(x.t)).join('・')}</b>の技が2倍`,`${esc(q.t.join('・'))}タイプのため`,'#du-def']);
  if(M.lose.length)W.push([`よく使われる${M.mu.length}匹のうち、<b>${M.lose.length}匹</b>に1対1で不利`,names(M.lose),'#du-mu']);
  const cau=dxCautions(p).filter(t=>!/別の姿です/.test(t));if(cau.length)W.push([esc(cau[0]),'特性の選び方','#du-build']);
  const li=([t,s,h])=>`<li><a href="${h}" data-dujump><span class="du-swt">${t}</span><small>${s}</small></a></li>`;
  return `<section class="du-sw" id="du-sw" aria-labelledby="du-sw-h"><h2 class="du-h" id="du-sw-h">強みと弱み</h2>
    <div class="du-sw2"><div><h3 class="du-sk du-sk-g">強み</h3><ul>${S.slice(0,3).map(li).join('')}</ul></div><div><h3 class="du-sk du-sk-b">弱み</h3><ul>${W.slice(0,3).map(li).join('')}</ul></div></div></section>`;
}
/* ④ よく使われる相手との1対1 */
const DXU_GRP=[['lose','苦手な相手','b'],['win','有利な相手','g'],['even','五分・条件しだい','m']];
const dxuSpd=x=>x.spd>0?'先に動く':x.spd<0?'後から動く':'同じ速さ';
function dxuMuRow(M,x){
  const op=x.op,me=x.me,ot=x.ot,q=byNo[op.no]||{};
  const dm=v=>v?`${Math.round(v.fmin)}〜${Math.round(v.fmax)}%`:'—';
  return `<li><details class="du-mu-r"><summary><span class="du-mk" aria-hidden="true">${stamp(q)}</span><span class="du-mun"><b>${esc(op.n)}<small>${op.rank}位</small></b><span class="du-mut">${esc(x.k==='lose'?'不利（1対1では勝ち筋がない）':x.t)}</span></span></summary>
    <dl class="du-mud"><div><dt>与える</dt><dd>${dm(me)}${me&&me.mvn?`<small>${esc(me.mvn)}</small>`:''}</dd></div><div><dt>受ける</dt><dd>${dm(ot)}${ot&&ot.mvn?`<small>${esc(ot.mvn)}</small>`:''}</dd></div><div><dt>素早さ</dt><dd>${M.spe} 対 ${x.ospe}<small>${dxuSpd(x)}</small></dd></div></dl>
    ${x.why.length?`<ul class="du-why">${x.why.map(w=>`<li>${esc(w)}</li>`).join('')}</ul>`:''}
    <button type="button" class="du-btn3" data-ducalc="op:${esc(op.key)}">この相手で計算する</button></details></li>`;
}
function dxuMuHTML(M){
  if(!M.mu.length)return '';
  const sup=(M.form?mvpRoles(M.base,(M.sv.mv||[]).map(x=>x&&x.id),M.sv.ab&&M.sv.ab.k,M.stone):[]).filter(r=>r.sc||r.k==='weather');
  const grp=([k,t,c])=>{const L=M[k];if(!L.length)return '';const sh=L.slice(0,3),rest=L.slice(3);
    return `<div class="du-g du-g-${c}"><h3 class="du-gh"><span>${t}</span><b>${L.length}</b></h3><ul class="du-mul">${sh.map(x=>dxuMuRow(M,x)).join('')}</ul>
      ${rest.length?`<details class="du-d du-rest"><summary>ほか${rest.length}匹を見る</summary><ul class="du-mul">${rest.map(x=>dxuMuRow(M,x)).join('')}</ul></details>`:''}</div>`};
  const bar=DXU_GRP.map(([k,t,c])=>M[k].length?`<i class="du-sb-${c}" style="flex:${M[k].length}" title="${t} ${M[k].length}匹"></i>`:'').join('');
  return `<section class="du-mu" id="du-mu" aria-labelledby="du-mu-h">
    <h2 class="du-h" id="du-mu-h">よく使われる相手との1対1</h2>
    <p class="du-lead">${dxuFmtN(M.f)}の使用率の上位${M.mu.length}匹と、上の型で1対1をしたときの計算です。相手の名前を押すと、ダメージ・素早さと、計算の画面へのボタンが出ます。</p>
    <div class="du-sb" role="img" aria-label="${esc(DXU_GRP.map(([k,t])=>`${t}${M[k].length}匹`).join('、'))}">${bar}</div>
    ${sup.length?`<p class="du-warn">${esc((M.form||M.p).n)}は${esc(sup.map(r=>r.n).join('・'))}で味方を助ける役でもあります。1対1の勝ち負けだけでは、この役目は測れません。</p>`:''}
    ${M.f==='double'?`<p class="du-warn">${esc(DG_DOUBLE_SCOPE+DG_DOUBLE_LIMITS)}</p>`:''}
    ${DXU_GRP.map(grp).join('')}
    <p class="du-fn">相手の型は同じ集計のいちばん多い組み合わせ、能力ポイントは攻撃（特殊の型は特攻）32・素早さ32・HP2と仮定しています。<a href="#du-src" data-dusrc>相手の一覧と前提</a></p>
  </section>`;
}
/* ⑤ 素早さ：同じ20匹の実数値の順に、近い相手だけ（ほかは数）。攻撃・特攻は混ぜない */
function dxuSpdHTML(M){
  if(M.spe==null||!M.mu.length)return '';
  const me={me:1,v:M.spe,n:(M.form||M.p).n},L=[...M.mu.map(x=>({v:x.ospe,n:x.op.n,r:x.op.rank,q:byNo[x.op.no]})),me].sort((a,b)=>b.v-a.v||(b.me?1:0)-(a.me?1:0));
  const i=L.indexOf(me),lo=Math.max(0,i-3),hi=Math.min(L.length,i+4),up=lo,dn=L.length-hi;
  const fast=M.mu.filter(x=>x.ospe>M.spe).length,tie=M.mu.filter(x=>x.ospe===M.spe).length,slow=M.mu.length-fast-tie;
  const it=M.sv.it&&M.sv.it.k,scarf=it!=='choicescarf'&&M.row&&!M.p.base&&M.row.it.some(([k,v])=>k==='choicescarf'&&v>=10);
  return `<section class="du-spd" id="du-spd" aria-labelledby="du-spd-h"><h2 class="du-h" id="du-spd-h">素早さ</h2>
    <p class="du-spn"><b>${M.spe}</b><span>上の型の素早さ（実数値・レベル50${it==='choicescarf'?'・こだわりスカーフは入れていない値':''}）</span></p>
    <p class="du-lead">同じ${M.mu.length}匹の中で、より速い相手${fast}匹・同じ速さ${tie}匹・より遅い相手${slow}匹です。相手の素早さは能力ポイント32と性格の仮定の値です。</p>
    <ol class="du-lad">${up?`<li class="du-ladx">より速い相手 ほか${up}匹</li>`:''}${L.slice(lo,hi).map(x=>`<li class="${x.me?'is-me':x.v===M.spe?'is-tie':''}"><b>${x.v}</b><span>${esc(x.n)}${x.me?'（この型）':''}</span>${x.r?`<small>${x.r}位</small>`:''}</li>`).join('')}${dn?`<li class="du-ladx">より遅い相手 ほか${dn}匹</li>`:''}</ol>
    ${scarf?`<p class="du-fn">こだわりスカーフを持つと素早さは1.5倍の${Math.floor(M.spe*1.5)}です（集計で持ち物の${dxuPct(M.row.it.find(([k])=>k==='choicescarf')[1])}）。</p>`:''}
  </section>`;
}
function dxuStatsHTML(M){
  const q=M.form||M.p;
  return `<section class="du-st" id="du-st" aria-labelledby="du-st-h"><h2 class="du-h" id="du-st-h">種族値</h2>
    <ul class="du-stb">${SN.map((n,i)=>`<li><span>${n}</span><b>${q.s[i]}</b><i style="--w:${(q.s[i]/255*100).toFixed(1)}%"></i></li>`).join('')}</ul>
    <p class="du-fn">合計 <b>${q.bst}</b>。棒はどのポケモンでも同じ目盛り（いちばん右が255）です。</p></section>`;
}
function dxuTmHTML(M){
  const r=M.row;if(!r||!r.tm||!r.tm.length)return '';
  const L=r.tm.map(([id,v])=>{const no=typeof kdIdNo==='function'?kdIdNo(M.f,id):null;return no&&byNo[no]?{q:byNo[no],v}:null}).filter(Boolean).slice(0,6);
  if(!L.length)return '';
  return `<section class="du-tm" id="du-tm" aria-labelledby="du-tm-h"><h2 class="du-h" id="du-tm-h">一緒に使われるポケモン</h2>
    <ul class="du-tml">${L.map(x=>`<li><a href="#/p/${x.q.no}"><span class="du-mk" aria-hidden="true">${stamp(x.q)}</span><span>${esc(x.q.n)}</span><b>${dxuPct(x.v)}</b></a></li>`).join('')}</ul>
    <p class="du-fn">このポケモンを使った人のうち、そのポケモンも入れていた人の割合です（6匹のパーティそのものではありません）。</p></section>`;
}
/* ⑦ 出典と前提 */
function dxuSrcHTML(M,rest){
  const m=M.meta,cur=typeof MVP_CURRENT!=='undefined'?MVP_CURRENT:null;
  const opp=M.mu.map(x=>`${x.op.rank}位 ${x.op.n}`).join('・');
  return `<details class="du-d du-srcd" id="du-src"><summary>出典と前提</summary>
    <dl class="du-srcl2">
      ${m?`<div><dt>使用率・型・仲間・相手</dt><dd>${esc(dxuSrcLine(M))}。<a href="${esc(m.sourceUrl)}" target="_blank" rel="noopener noreferrer nofollow">Smogon の集計</a>を <a href="${esc(m.docUrl)}" target="_blank" rel="noopener noreferrer nofollow">PokéKit</a> がまとめたもの（${esc(m.fetched)}に取得）。ゲーム内の公式の集計ではなく、Pokémon Showdown のランク対戦です。${cur?`いまのレギュレーションは${esc(cur.reg)}で、この集計は前の M-C のものです。`:''}</dd></div>`:''}
      <div><dt>比べた相手（${M.mu.length}匹）</dt><dd>${esc(dxuFmtN(M.f))}の使用率の順に上から。型が組めない相手は飛ばしています${M.oppSkip&&M.oppSkip.length?`（${M.oppSkip.length}匹）`:''}。${esc(opp)}。</dd></div>
      <div><dt>1対1の計算の前提</dt><dd>レベル50・お互いHP満タン・交代なし・1対1。${esc(DG_NOTE)}</dd></div>
      <div><dt>使えるか</dt><dd>${esc((bgReg(M.p)||{}).t||'')}${cur?`（<a href="${esc(cur.roster)}" target="_blank" rel="noopener noreferrer nofollow">公式の発表</a>）`:''}。メガストーンは公式の<a href="${DXN_ITEM_MD.url}" target="_blank" rel="noopener noreferrer nofollow">「使える持ち物」（M-D）</a>で${DXN_ITEM_MD.read}に確認。</dd></div>
      <div><dt>種族値・タイプ・特性・技</dt><dd>当サイトの表（Pokémon Showdown の Champions のデータを実行せずに読んだもの）。公式の画像は使っていません。</dd></div>
    </dl>${rest?`<div class="du-rest0">${rest}</div>`:''}</details>`;
}
function dxuOverviewHTML(p,g,rest){
  const M=dxuModel(p,g);
  return `<div class="dxo dxd-o du-x" data-du="${p.no}">
    ${dxuStandHTML(M)}${dxuBuildHTML(M)}${dxuSwHTML(M)}${dxuMuHTML(M)}${dxuSpdHTML(M)}
    <section class="du-def" id="du-def" aria-labelledby="du-def-h"><h2 class="du-h" id="du-def-h">受けるダメージの倍率</h2>${dxDefHTML(M.form||p)}</section>
    ${dxuStatsHTML(M)}${dxuTmHTML(M)}${dxuSrcHTML(M,rest)}
  </div>`;
}
/* ---- 動き：計算へ・パーティへ・根拠の場所へ・右の列の目次 ---- */
function dxuCur(){const el=document.querySelector('#ovpanel .du-x');if(!el||typeof DXA_CTX==='undefined'||!DXA_CTX)return null;const {p,getG}=DXA_CTX;return p&&+el.dataset.du===p.no?dxuModel(p,getG()):null}
document.addEventListener('click',ev=>{
  const b=ev.target.closest&&ev.target.closest('[data-ducalc]');if(!b)return;const M=dxuCur();if(!M||!M.sv)return;
  const X=dxuCalcX(M.base,M.sv,`${(M.form||M.p).n}：${M.src.k==="data"?"集計のいちばん多い組み合わせ":"当サイトの提案"}`,M.p.no);if(!X){toast('この型は計算に使えませんでした');return}
  let D=null;const v=b.dataset.ducalc;
  if(v.startsWith('op:')){const id=v.slice(3),r=mvpRows(M.f).rows.find(r=>r.id===id),S=r&&mvpSetRaw(M.f,r);if(S)D=dxuCalcX(r.no,S,`相手：${(byNo[r.mega||r.no]||{}).n||r.name}（集計のいちばん多い組み合わせ）`,M.p.no)}
  if(!CS)calcInit();
  CS.a=X;CS.mv=null;CS.hits=0;CS.disgOff=false;
  if(D)CS.d=D;else if(CS.d&&CS.d.no===X.no){const d=X.no===445?149:445;CS.d=calcX(d,'common')}
  if(typeof setupSideChanged==='function'){setupSideChanged('a');if(D)setupSideChanged('d')}
  DXA_RET={no:M.p.no,y:scrY(),at:Date.now(),vh:(document.getElementById('view')||{}).offsetHeight||0};
  BG_RET={no:M.p.no,fmt:M.f,k:0,at:Date.now(),tab:0};
  nav('#/calc');
});
document.addEventListener('click',ev=>{
  const b=ev.target.closest&&ev.target.closest('.du-x [data-duparty]');if(!b)return;const M=dxuCur();if(!M||!M.sv)return;
  const e=M.src.k==='entry'?M.src.e:{kind:'live',saved:{...M.sv,src:'copy'},title:'集計のいちばん多い組み合わせ'};
  bgToParty(M.p,e);
});
document.addEventListener('click',ev=>{
  const a=ev.target.closest&&ev.target.closest('.du-x [data-dujump],.du-x [data-dusrc],.du-toc a');if(!a)return;
  const id=(a.getAttribute('href')||'').slice(1),el=document.getElementById(id);if(!el)return;ev.preventDefault();
  if(el.tagName==='DETAILS')el.open=true;
  el.scrollIntoView({block:'start',behavior:typeof reduceMotion!=='undefined'&&reduceMotion?'auto':'smooth'});
  const f=el.querySelector('summary,h2');if(f){f.setAttribute('tabindex','-1');f.focus({preventScroll:true})}
});
/* PC（1280px以上）：右の列の上に、このページの目次 */
function dxuSide(){
  const side=document.querySelector('.pcside');if(!side)return;let t=document.getElementById('du-toc');
  const on=DX_DIR==='u'&&!!document.querySelector('#ovpanel .du-x');
  if(!on){if(t)t.remove();return}
  const L=[['du-stand','使用率の順位'],['du-build','型'],['du-sw','強みと弱み'],['du-mu','よく使われる相手との1対1'],['du-spd','素早さ'],['du-def','受けるダメージの倍率'],['du-st','種族値'],['du-tm','一緒に使われるポケモン'],['du-src','出典と前提']].filter(([id])=>document.getElementById(id));
  const h=`<h2>このページ</h2><ol>${L.map(([id,n])=>`<li><a href="#${id}">${esc(n)}</a></li>`).join('')}</ol>`;
  if(!t){t=document.createElement('nav');t.id='du-toc';t.className='pcs-box du-toc';t.setAttribute('aria-label','このページの目次');const s=side.querySelector('.pcs-search');s?s.after(t):side.prepend(t)}
  if(t.dataset.h!==h){t.dataset.h=h;t.innerHTML=h}
}
let DXU_RAF=0;
new MutationObserver(()=>{if(DXU_RAF)return;DXU_RAF=requestAnimationFrame(()=>{DXU_RAF=0;dxuSide()})}).observe(document.getElementById('view')||document.body,{childList:true,subtree:true});
