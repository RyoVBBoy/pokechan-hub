/* ===================== ガブリアス：3つのアートディレクション（?dxdir=p・q・r、2026/12/04・別のブランチだけ・依頼主の確認前） =====================
   依頼主「Shift from feature engineering to art direction」。機能の数ではなく、見た目の作りで比べるための試作。
   中身（数字・判定・文・計算への受けわたし）は G（95-dexgraph.js）と同じものだけを使う：
     dxkInfo（姿ごとの型と実数値）・dxkTrade（得るもの／引きかえ／この型では使わない）・dxgOpps（比べた相手）・dxkSlow/dxkTie・
     monDef・dxDefHTML・dxTactics・dxCautions・dxStatsHTML・dxnFormsFig・dxSig（data-dxacalc）・DXN_ITEM_MD。新しい判定・計算は作らない。
   p＝静かな計器（Apple・Linear）：大きな見出し＋図1つ＋白黒の主ボタン＋たたんだ行。姿の切りかえは見出しの1つだけ。
   q＝試合のスタッツ（FotMob・ほかのスポーツの統計アプリ）：3つの姿を列にした比較表が中心。列の見出しが姿の切りかえ（見出しの切りかえは隠す）。
   r＝ドシエ（Riot Games）：番号つきの姿のタイル（切りかえ）＋素早さのはしご（近い相手の名前）。角を切った形と細い文字（Barlow Condensed・OFL）。
   公式の画像は使わない（印は当サイトの六角形 stamp）。 */
const dxaOn=p=>!!p&&(p.no===DXG_BASE||p.base===DXG_BASE)&&/^[pqr]$/.test(DX_DIR);
function dxaModel(p,g){
  const f=DPF||FMT,fs=dxnFormsOf(p),F=fs.map(q=>dxkInfo(q,g,p)),I=F.find(x=>x.q.no===p.no),R=p.base?F.find(x=>x.q.no===p.base):null;
  const O=dxgOpps(),T=dxkTrade(I,R,O,F),N=O.L.length,sl=dxkSlow(I.spe,O),ti=dxkTie(I.spe,O);
  const e=I.e,v=I.v,it=v.it&&v.it.k,ab=v.ab&&v.ab.k,src=e?((typeof BG_SRC!=='undefined'&&BG_SRC[e.kind])||[e.kind])[0]:'';
  const opp=O.L.map(o=>({o,v:maxSpe(o)})).sort((a,b)=>b.v-a.v);
  let tac=[],cau=[];try{tac=dxTactics(p,g,f)}catch(x){}try{cau=dxCautions(p)}catch(x){}
  return {p,g,f,F,I,R,O,T,N,sl,ti,fa:N-sl-ti,e,v,it,ab,src,opp,tac,cau,cls:dxkCls(I.cat),nm:dxgName(p)};
}
/* ---- 共通の部品（見た目は案ごとの CSS） ---- */
const dxaOppName=o=>`${o.n}${o.base?`（${formInfo(o).tag||'メガ'}）`:''}`;
const dxaWeakTxt=p=>{const D=monDef(p),a=[['×4',m=>m>=4],['×2',m=>m>=2&&m<4],['効かない',m=>m===0]].map(([l,fn])=>{const t=D.filter(x=>fn(x.m)).map(x=>x.t);return t.length?`${l} ${t.join('・')}`:''}).filter(Boolean);return a.join('　')};
function dxaD(id,t,pv,body,cls){
  return `<details class="ax-d${cls?' '+cls:''}"${id?` id="${id}"`:''}><summary><span class="ax-dt">${t}</span>${pv?`<span class="ax-dv">${pv}</span>`:''}<svg class="ax-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></summary><div class="ax-db">${body}</div></details>`;
}
function dxaSpec(M){
  const {I,v,it,ab}=M;
  return `<p class="ax-spec" aria-label="この型の持ち物・特性・性格"><span>${esc(it?ITEMN[it]||it:'持ち物なし')}</span>${ab?`<span>${esc(ABN[ab]||ab)}</span>`:''}<span>${esc(typeof pipNat==='function'?pipNat(v):'')}</span></p>
    <p class="ax-mv" aria-label="この型の技">${I.mv.map(m=>`<span>${esc(mName(m.id))}</span>`).join('')}</p>`;
}
function dxaBuild(M,o){
  const {e,I}=M;o=o||{};
  if(!e)return `<section class="ax-b ax-b-none" aria-label="計算する型"><p class="ax-bk">${dxnFmt()}・${esc(M.nm)}の型</p><p class="ax-bt">この形式のこの姿の型はまだありません</p><button type="button" class="ax-btn2" data-dpgo="4">型・育成のタブを開く</button></section>`;
  return `<section class="ax-b" aria-label="計算する型">
    <p class="ax-bk">${e.kind==='mine'?'あなたの育成':`${dxnFmt()}・${esc(M.nm)}の型`}</p>
    <p class="ax-bt">${jaWrapHTML(e.title)}</p>
    <div class="ax-ba"><button type="button" class="ax-btn" data-dxacalc="${esc(dxSig(e))}">${o.cta||'この型で計算する'}</button><button type="button" class="ax-btn2" data-dpgo="4">ほかの型${I.n>1?`（${I.n-1}）`:''}</button></div>
    ${o.spec===false?'':dxaSpec(M)}
    <p class="ax-bs">出どころ：${esc(M.src)}</p>
  </section>`;
}
function dxaTradeHTML(M){
  const li=x=>`<li${x.cnd?' class="is-cnd"':''}><b>${esc(x.s)}</b><span>${esc(x.d)}</span>${x.cnd?'<em>条件つき</em>':''}</li>`;
  const {T}=M;
  return `<div class="ax-tr"><div><h4>得るもの</h4><ul>${T.G.map(li).join('')}</ul></div><div><h4>引きかえ</h4><ul>${T.C.map(li).join('')||'<li><span>元の姿と比べた大きな引きかえはありません</span></li>'}</ul></div></div>
    ${T.U.length?`<p class="ax-u"><b>変わるが、この型では使わない</b>${T.U.map(esc).join('・')}</p>`:''}`;
}
function dxaWeakHTML(M){
  const {p,cau}=M;
  return `${dxDefHTML(p)}${cau.length?`<ul class="dxo-cau">${cau.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:''}
    <nav class="ax-go" aria-label="ほかのタブへ"><button type="button" class="ax-btn2" data-dpgo="2">相性をくわしく</button><button type="button" class="ax-btn2" data-dpgo="5">対策を見る</button></nav>`;
}
function dxaTacHTML(M){return M.tac.length?`<ul class="dxo-tac">${M.tac.map(x=>`<li><p class="dxo-tt">${jaWrapHTML(x.t)}${x.in?'<span class="dxo-in">おすすめの型</span>':''}</p><p class="dxo-tc">${esc(x.c)}</p></li>`).join('')}</ul>`:''}
function dxaAsmHTML(M,how){
  const {F,O,N,I,src}=M;
  return `<h4>読み方</h4><ul class="dxk-asl">${how}
      <li>数字は<b>その姿の型の実数値</b>（レベル50、型の性格と能力ポイント）です。</li>
      <li>攻める能力は、物理の型なら攻撃、特殊の型なら特攻。<b>ダメージではありません</b>。ダメージは技の威力・タイプ・相手の防御か特防・特性・持ち物で変わり、攻撃と特攻は相手の受ける能力が違うので、同じ数でも同じダメージではありません。</li>
      <li>上がる能力がいつも得とは限りません。型で使わない能力の変化は「この型では使わない」に分けています。</li></ul>
    <h4>3つの姿の型</h4>
    <div class="dxk-tw"><table class="dxk-tb"><thead><tr><th scope="col">姿</th><th scope="col">型</th><th scope="col">素早さ</th><th scope="col">攻める能力</th><th scope="col">出どころ</th></tr></thead><tbody>
      ${F.map(x=>`<tr><th scope="row">${esc(dxgName(x.q))}</th><td>${x.e?esc(x.e.title):'型なし（最大の値で計算）'}${x.e?`<small>${esc(typeof pipNat==='function'?pipNat(x.v):'')}・${esc(dxnSpTxt(x.v.sp))}</small>`:''}</td><td>${x.spe}</td><td>${SN[x.cat]} ${x.atk}</td><td>${x.e?esc((BG_SRC[x.e.kind]||[x.e.kind])[0]):'—'}</td></tr>`).join('')}</tbody></table></div>
    <h4>比べた相手 ${N}匹</h4>
    <p class="dxk-asn">${esc(O.src)}の上位${N}匹（ガブリアスの3つの姿を除く）。相手はみな素早さが最速（能力ポイント32・素早さが上がる性格）と仮定し、こだわりスカーフ・天気・積み技・トリックルーム・まひは入れていません。同じ速さは、どちらが先に動くか運で決まります。</p>
    <ol class="dxk-ol">${M.opp.map(({o,v})=>`<li class="${v<I.spe?'is-slow':v===I.spe?'is-tie':'is-fast'}"><span>${esc(dxaOppName(o))}</span><b>${v}</b><em>${v<I.spe?'こちらが速い':v===I.spe?'同じ速さ':'相手が速い'}</em></li>`).join('')}</ol>
    <h4>データの出どころ</h4>
    <p class="dxk-asn">種族値・タイプ・特性・弱点・覚える技は当サイトの表から。特性の説明は当サイトの文。型は「型・育成」タブと同じもの（${esc(src||'当サイトの計算')}）。メガストーンは公式の<a href="${DXN_ITEM_MD.url}" target="_blank" rel="noopener noreferrer nofollow">「使える持ち物」（M-D）</a>で${DXN_ITEM_MD.read}に確認。公式の画像は使っていません（印は当サイトの六角形）。</p>`;
}
const dxaEvHTML=(M,rest)=>`${dxnFormsFig(M.p)}<h4>能力の位置</h4>${dxStatsHTML(M.p)}<div class="dxo-rest">${rest||''}</div>`;
/* たたんだ行（どの案も同じ中身・同じ順。見た目だけ違う） */
function dxaRows(M,rest,o){
  const {T,N,tac}=M;o=o||{};
  return [
    o.weak===false?'':dxaD('','弱点',esc(dxaWeakTxt(M.p)),dxaWeakHTML(M)),
    dxaD('',M.R?'元の姿と比べて':'メガシンカと比べて',`得る ${T.G.filter(x=>!x.neu).length}・引きかえ ${T.C.length}`,dxaTradeHTML(M)),
    tac.length?dxaD('','戦い方の選択肢',`${tac.length}つ`,dxaTacHTML(M)):'',
    dxaD('ax-as','前提と比べた相手',`${N}匹・出どころ`,dxaAsmHTML(M,o.how||'')),
    dxaD('','くわしい根拠','種族値・特性・技',dxaEvHTML(M,rest),'ax-ev')
  ].join('');
}
const dxaHexPts=(x,y,r)=>dxkHex(x,y,r);
const dxaStamp=q=>`<span class="ax-st" aria-hidden="true">${typeof stamp==='function'?stamp(q):''}</span>`;

/* ===================== p：静かな計器 ===================== */
function dxaPlotP(M){
  const {F,I,O}=M,W=358,H=176,L=34,R=12,T=12,B=26;
  const os=O.L.map(maxSpe),xs=[...os,...F.map(x=>x.spe)];
  const x0=Math.floor((Math.min(...xs)-4)/50)*50,x1=Math.ceil((Math.max(...xs)+4)/50)*50;
  const ys=F.map(x=>x.atk),st=(Math.max(...ys)-Math.min(...ys))>60?40:20,y0=Math.floor((Math.min(...ys)-st*.8)/st)*st,y1=Math.ceil((Math.max(...ys)+st*.8)/st)*st;
  const X=v=>L+(v-x0)/(x1-x0)*(W-L-R),Y=v=>T+(1-(v-y0)/(y1-y0))*(H-T-B),cx=X(I.spe),bt=H-B;
  let s=`<rect class="ax-p-sh" x="${L}" y="${T}" width="${(cx-L).toFixed(1)}" height="${bt-T}"/>`;
  for(let v=y0;v<=y1;v+=st)s+=`<line class="ax-p-gl" x1="${L}" x2="${W-R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/><text class="ax-p-tk" x="${L-6}" y="${(Y(v)+4).toFixed(1)}" text-anchor="end">${v}</text>`;
  for(let v=x0;v<=x1;v+=50)s+=`<text class="ax-p-tk" x="${X(v).toFixed(1)}" y="${H-6}" text-anchor="middle">${v}</text>`;
  os.forEach(v=>{s+=`<line class="ax-p-rug${v<I.spe?' is-slow':v===I.spe?' is-tie':''}" x1="${X(v).toFixed(1)}" x2="${X(v).toFixed(1)}" y1="${bt-9}" y2="${bt}"/>`});
  s+=`<line class="ax-p-ax" x1="${L}" x2="${W-R}" y1="${bt}" y2="${bt}"/><line class="ax-p-cur" x1="${cx.toFixed(1)}" x2="${cx.toFixed(1)}" y1="${T}" y2="${bt}"/>`;
  if(cx-L>86)s+=`<text class="ax-p-shl" x="${L+8}" y="${T+16}">遅い相手 ${M.sl}匹</text>`;
  /* 印と名前：選んだ姿を先に置き、ほかは重ならない場所へ */
  const box=[],hit=(a)=>a.x<L-2||a.x+a.w>W-R+2||a.y<T-2||a.y+a.h>bt-10||box.some(b=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h);
  const pts=[I,...F.filter(x=>x!==I)];pts.forEach(x=>box.push({x:X(x.spe)-11,y:Y(x.atk)-11,w:22,h:22}));
  if(cx-L>86)box.push({x:L+6,y:T+3,w:dxkTw(`遅い相手 ${M.sl}匹`,12,700)+4,h:17});
  let marks='',labs='';
  pts.forEach(x=>{const c=x===I,px=X(x.spe),py=Y(x.atk),r=c?9:6.5;
    marks+=`<polygon class="${c?'ax-p-m is-cur':'ax-p-m'}" points="${dxaHexPts(px,py,r)}"/>`;
    const n=dxgName(x.q),v2=c?`素早さ ${x.spe}・${SN[x.cat]} ${x.atk}`:'',w=Math.max(dxkTw(n,c?14:12,c?700:500),v2?dxkTw(v2,12,500):0),h=c?36:16;
    const cand=[[px+14,py-(c?16:8)],[px-14-w,py-(c?16:8)],[px-w/2,py-14-h],[px-w/2,py+14],[px+14,py-h-6],[px-14-w,py+6]];
    let best=cand[0];for(const [lx,ly] of cand){const b={x:lx,y:ly,w,h};if(!hit(b)){best=[lx,ly];break}}
    box.push({x:best[0],y:best[1],w,h});
    labs+=c?`<text class="ax-p-ln is-cur" x="${best[0].toFixed(1)}" y="${(best[1]+14).toFixed(1)}">${esc(n)}</text><text class="ax-p-lv" x="${best[0].toFixed(1)}" y="${(best[1]+31).toFixed(1)}">${esc(v2)}</text>`
      :`<text class="ax-p-ln" x="${best[0].toFixed(1)}" y="${(best[1]+12).toFixed(1)}">${esc(n)}</text>`});
  const lab=`図：3つの姿の型の素早さ（横）と攻める能力（縦）。${F.map(x=>`${dxgName(x.q)} 素早さ${x.spe}・${SN[x.cat]}${x.atk}`).join('、')}。下の印は比べた相手${M.N}匹の素早さ。ダメージではありません。`;
  return `<figure class="ax-p-fig" role="img" aria-label="${esc(lab)}"><p class="ax-p-yt" aria-hidden="true">攻める能力</p><svg viewBox="0 0 ${W} ${H}" class="ax-p-sv" aria-hidden="true">${s}${marks}${labs}</svg><p class="ax-p-xt" aria-hidden="true">素早さ →</p></figure>`;
}
function dxaP(M,rest){
  const {N,sl}=M;
  return `<div class="dxo dxd-o ax-x ax-p">
    <section class="ax-hero" aria-labelledby="ax-h">
      <p class="ax-ey">${dxnFmt()}・${esc(M.nm)}・${M.cls}の型</p>
      <h2 class="ax-h" id="ax-h"><span class="ax-nw">相手${N}匹中</span><span class="ax-nw"><b>${sl}匹</b>より速い</span></h2>
      ${dxaPlotP(M)}
      <p class="ax-cap">型の実数値。攻める能力はダメージではありません。<a href="#ax-as" class="ax-asg">前提と相手${N}匹</a></p>
    </section>
    <p class="ax-v">${esc(M.T.v)}</p>
    ${dxaBuild(M)}
    <div class="ax-rows">${dxaRows(M,rest,{how:'<li>図の横は素早さ、縦は攻める能力。下の短い線は比べた相手の素早さで、色の濃い線が遅い相手です。縦の目盛りは0から始まっていません。</li>'})}</div>
  </div>`;
}

/* ===================== q：試合のスタッツ ===================== */
function dxaQ(M,rest){
  const {F,I,N,O}=M,cur=x=>x===I;
  const head=F.map(x=>`<th scope="col" class="${cur(x)?'is-cur':''}"><a href="#/p/${x.q.no}" data-dxago="${x.q.no}"${cur(x)?' aria-current="page"':''} aria-label="${esc(`${dxgName(x.q)}に切りかえる${cur(x)?'（選択中）':''}`)}">${dxaStamp(x.q)}<b>${esc(dxgName(x.q))}</b><small>${dxkCls(x.cat)}</small></a></th>`).join('');
  const best=(vals)=>{const m=Math.max(...vals.filter(v=>v!=null));return v=>v!=null&&v===m&&vals.filter(w=>w===m).length===1};
  const sp=F.map(x=>x.spe),bs=best(sp),out=F.map(x=>dxkSlow(x.spe,O)),bo=best(out);
  const used=(x,k)=>x.cat===k||x.mixed;
  const atk=F.map(x=>used(x,1)?x.st[1]:null),ba=best(atk),spa=F.map(x=>used(x,3)?x.st[3]:null),bsa=best(spa);
  const cell=(x,inner,b)=>`<td class="${cur(x)?'is-cur':''}">${b?`<span class="ax-q-best">${inner}</span>`:inner}</td>`;
  const unused=x=>`<span class="ax-q-un">使わない<small>${x}</small></span>`;
  const rows=[
    ['素早さ',F.map((x,i)=>cell(x,`<b>${x.spe}</b>`,bs(x.spe))).join('')],
    [`より速い相手<small>${N}匹中</small>`,F.map((x,i)=>cell(x,`<b>${out[i]}</b>`,bo(out[i]))).join('')],
    ['攻撃',F.map((x,i)=>cell(x,atk[i]!=null?`<b>${atk[i]}</b>`:unused(x.st[1]),ba(atk[i]))).join('')],
    ['特攻',F.map((x,i)=>cell(x,spa[i]!=null?`<b>${spa[i]}</b>`:unused(x.st[3]),bsa(spa[i]))).join('')],
    ['タイプ',F.map(x=>cell(x,`<span class="ax-q-t">${x.q.t.map(t=>`<span><i style="--c:${COL[t]}"></i>${esc(t)}</span>`).join('')}</span>`)).join('')],
    ['持ち物',F.map(x=>{const k=x.v.it&&x.v.it.k;return cell(x,`<span class="ax-q-s">${x.q.base?'メガストーン':k?esc(ITEMN[k]||k):'選べる'}</span>`)}).join('')]
  ];
  /* 相手の1匹ずつ（遅い・同じ・速い）＝単位の図 */
  const units=M.opp.slice().reverse().map(({o,v})=>`<i class="${v<I.spe?'is-slow':v===I.spe?'is-tie':'is-fast'}" title="${esc(`${dxaOppName(o)} ${v}`)}"></i>`).join('');
  return `<div class="dxo dxd-o ax-x ax-q">
    <section class="ax-sheet" aria-labelledby="ax-h">
      <div class="ax-q-hd"><h2 class="ax-h" id="ax-h">3つの姿を比べる</h2><p class="ax-ey">${dxnFmt()}・型の実数値</p></div>
      <div class="ax-q-tw"><table class="ax-q-tb"><caption class="dxo-sr">3つの姿の型の比較。列の見出しを押すとその姿に切りかわります</caption>
        <thead><tr><th scope="col"><span class="dxo-sr">項目</span></th>${head}</tr></thead>
        <tbody>${rows.map(([l,c])=>`<tr><th scope="row">${l}</th>${c}</tr>`).join('')}</tbody></table></div>
      <p class="ax-cap">「使わない」＝その姿の型の技では使わない能力（数は実数値）。攻撃・特攻はダメージではありません。</p>
    </section>
    <section class="ax-q-run" aria-labelledby="ax-qr">
      <h3 class="ax-q-st" id="ax-qr"><span>${esc(M.nm)}は</span><b>${M.sl}</b><span>/ ${N}匹より速い</span></h3>
      <div class="ax-q-u" style="--n:${N}" role="img" aria-label="${esc(`比べた相手${N}匹：遅い${M.sl}匹・同じ${M.ti}匹・速い${M.fa}匹`)}">${units}</div>
      <p class="ax-q-ul"><span><i class="is-slow"></i>遅い ${M.sl}</span>${M.ti?`<span><i class="is-tie"></i>同じ ${M.ti}</span>`:''}<span><i class="is-fast"></i>速い ${M.fa}</span><a href="#ax-as" class="ax-asg">相手${N}匹を見る</a></p>
    </section>
    <section class="ax-q-vd" aria-label="この姿を選ぶと"><p class="ax-q-vk">${esc(M.nm)}を選ぶと</p><p class="ax-v">${esc(M.T.v)}</p></section>
    ${dxaBuild(M)}
    <div class="ax-rows">${dxaRows(M,rest,{how:'<li>表の数は3つの姿それぞれの型の実数値です。いちばん大きい数に印を付けていますが、その姿の型で使わない能力（「使わない」）は比べていません。</li><li>点の列は比べた相手の1匹ずつ。左ほど遅い相手です。</li>'})}</div>
  </div>`;
}

/* ===================== r：ドシエ ===================== */
function dxaR(M,rest){
  const {F,I,N}=M;
  const tiles=F.map((x,i)=>{const c=x===I;return `<a href="#/p/${x.q.no}" class="ax-r-tile${c?' is-cur':''}" data-dxago="${x.q.no}"${c?' aria-current="page"':''} aria-label="${esc(`${dxgName(x.q)}：素早さ${x.spe}、${dxkCls(x.cat)}の型${c?'（選択中）':''}`)}"><span class="ax-r-ix" aria-hidden="true">0${i+1}</span><b>${esc(dxgName(x.q))}</b><span class="ax-r-tv"><em>${x.spe}</em>${dxkCls(x.cat)}</span></a>`}).join('');
  /* はしご：選んだ姿の上下の近い相手3匹ずつ（ほかの姿も同じ並びに入れる） */
  const all=[...M.opp.map(({o,v})=>({n:dxaOppName(o),v,k:'o'})),...F.map(x=>({n:x===I?dxgName(x.q):`${dxgName(x.q)}（ガブリアス）`,v:x.spe,k:x===I?'me':'f'}))].sort((a,b)=>b.v-a.v||(a.k==='me'?-1:b.k==='me'?1:0));
  const ci=all.findIndex(x=>x.k==='me'),lo=Math.max(0,ci-3),hi=Math.min(all.length,ci+4),win=all.slice(lo,hi);
  const above=all.slice(0,lo).filter(x=>x.k==='o').length,below=all.slice(hi).filter(x=>x.k==='o').length;
  const rung=x=>`<li class="ax-r-${x.k}${x.k==='o'&&x.v===I.spe?' is-tie':''}"><em>${x.v}</em><span>${esc(x.n)}</span>${x.k==='me'?'<b>選択中</b>':x.k==='o'&&x.v===I.spe?'<b>同じ速さ</b>':''}</li>`;
  return `<div class="dxo dxd-o ax-x ax-r">
    <nav class="ax-r-tiles" aria-label="姿を選ぶ">${tiles}</nav>
    <section class="ax-r-rank" aria-labelledby="ax-h">
      <h2 class="ax-h" id="ax-h"><span class="ax-r-big">${M.sl}<small>/${N}</small></span><span class="ax-r-hl">相手${N}匹のうち<br>${M.sl}匹より速い</span></h2>
      <ol class="ax-r-lad" aria-label="素早さの近い相手（速い順）">
        ${above?`<li class="ax-r-more"><span>ほか ${above}匹が速い</span></li>`:''}${win.map(rung).join('')}${below?`<li class="ax-r-more"><span>ほか ${below}匹が遅い</span></li>`:''}
      </ol>
      <p class="ax-cap">素早さの実数値。相手はみな最速と仮定。<a href="#ax-as" class="ax-asg">前提と相手${N}匹</a></p>
    </section>
    <dl class="ax-r-stats"><div><dt>素早さ</dt><dd>${I.spe}</dd></div><div><dt>${SN[I.cat]}</dt><dd>${I.atk}</dd></div><div><dt>型</dt><dd class="is-t">${M.cls}</dd></div></dl>
    <p class="ax-v">${esc(M.T.v)}</p>
    ${dxaBuild(M)}
    <div class="ax-rows">${dxaRows(M,rest,{how:'<li>はしごは素早さの実数値の順。選んだ姿の上下の近い相手を3匹ずつ出し、残りは数だけにしています（全部は下の一覧）。</li><li>3つの数は選んだ姿の型の実数値です。攻撃・特攻はダメージではありません。</li>'})}</div>
  </div>`;
}

function dxaOverviewHTML(p,g,rest){
  const M=dxaModel(p,g),st=`--t1:${COL[p.t[0]]};--t2:${COL[p.t[1]||p.t[0]]}`;
  const h=DX_DIR==='q'?dxaQ(M,rest):DX_DIR==='r'?dxaR(M,rest):dxaP(M,rest);
  return h.replace('class="dxo dxd-o ax-x',`style="${st}" class="dxo dxd-o ax-x`);
}
/* 姿の切りかえ（表の列の見出し・タイル）：見出しの姿の切りかえ（隠してある）と同じ動き。キーボードなら同じ所へ焦点を戻す */
document.addEventListener('click',e=>{
  const t=e.target.closest&&e.target.closest('.ax-x [data-dxago]');if(!t||e.metaKey||e.ctrlKey)return;
  const h=`#/p/${t.dataset.dxago}`,pill=document.querySelector(`#view .fam-pills a[href="${h}"]`);if(!pill)return;
  e.preventDefault();e.stopPropagation();if(location.hash===h)return;const kb=e.detail===0;pill.click();
  const t0=Date.now(),wait=()=>{const box=document.querySelector('#ovpanel .ax-x');if(!box||!box.querySelector(`[data-dxago="${t.dataset.dxago}"][aria-current]`)){if(Date.now()-t0<1500)requestAnimationFrame(wait);return}
    if(kb){const n=box.querySelector(`[data-dxago="${t.dataset.dxago}"]`);if(n)n.focus({preventScroll:true})}
    if(!(typeof reduceMotion!=='undefined'&&reduceMotion))box.querySelectorAll('.ax-v,.ax-b').forEach(el=>el.animate&&el.animate([{opacity:.4,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:260,easing:'cubic-bezier(.2,.8,.2,1)'}))};
  requestAnimationFrame(wait);
},true);
/* 「前提と相手」：たたんだ行を開いてそこへ */
document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('.ax-asg');if(!a)return;e.preventDefault();
  const d=document.getElementById('ax-as');if(!d)return;d.open=true;d.scrollIntoView({block:'start',behavior:typeof reduceMotion!=='undefined'&&reduceMotion?'auto':'smooth'});const s=d.querySelector('summary');if(s)s.focus({preventScroll:true})});
