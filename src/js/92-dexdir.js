/* ===================== 図鑑の見本3匹：3つのデザインの方向（2026/12/04・承認前の試作） =====================
   依頼主「Redesign the three reference screens… Produce three meaningfully distinct design directions for approval」。
   切りかえ：アドレスに ?dxdir=a|b|c（localStorage pcdxdir に覚える。?dxdir=off で元の見本）。何も選んでいなければ、前の見本（91-dexref.js）のまま。
     A スコアボード：数字と図を前に。カードに奥行き。対戦のデータを見る人向け
     B スポットライト：タイプの色の大きな面に見出しと図。1匹の個性を前に
     C ワークベンチ：型と持ち物を先頭に。線と文字だけの静かな画面。道具として使う人向け
   どれも：名前と形式を1つの低い見出しにまとめる・役割の図を最初の画面に・役割は主な2〜3個（ほかはたたむ）・おすすめの型と持ち物を最初の画面に・
   下のメニューと⚡で中身を隠さない。計算・型・保存・形式の切りかえは前と同じもの（bgEntries・bgToCalc・dxBind・DPF）を使う。 */
const DX_DIR=(()=>{try{const q=(location.search.match(/[?&]dxdir=([a-z]+)/)||[])[1];
  if(q){if(q==='off')localStorage.removeItem('pcdxdir');else if(/^[abc]$/.test(q))localStorage.setItem('pcdxdir',q)}
  const v=localStorage.getItem('pcdxdir');return /^[abc]$/.test(v||'')?v:''}catch(e){return''}})();
const dxDirOn=p=>!!DX_DIR&&dxRefOn(p);
const DX_DIR_N={a:'スコアボード',b:'スポットライト',c:'ワークベンチ'};
/* 主な役割：特性・型が根拠のものを、そのポケモンらしさの強い順に3つまで */
const DX_ROLE_ORDER=['天候フィールド','特殊ギミック','物理','特殊','高速先制','積み','交代サイクル','行動順支援','妨害弱体化','味方保護強化','物理受け','特殊受け'];
function dxRolesSplit(tags){
  const main=tags.filter(x=>x.main).sort((a,b)=>DX_ROLE_ORDER.indexOf(a.t)-DX_ROLE_ORDER.indexOf(b.t));
  return{pri:main.slice(0,3),sec:[...main.slice(3),...tags.filter(x=>!x.main)]};
}
/* ---- 見出し（名前・番号・タイプ・姿・形式を1つの低い塊に） ---- */
function dxHeadHTML(p,fam){
  const f=DPF||FMT,r=typeof bgReg==='function'?bgReg(p):null,u=typeof zukanUrl==='function'?zukanUrl(p):'';
  const c1=COL[p.t[0]],c2=COL[p.t[1]||p.t[0]];
  return `<section class="dxd-h dxd-${DX_DIR}" style="--t1:${c1};--t2:${c2}">
    <div class="dxd-id">
      <div class="dxd-art" id="artslot" aria-hidden="true">${artHTML(p)}</div>
      <div class="dxd-nm">
        <p class="dxd-no">No.${String(p.dno).padStart(4,'0')}<span class="dxd-ty">${p.t.map(chip).join('')}</span>${r?`<span class="dxd-reg bg-reg-${r.st}" title="${esc(r.t)}">${esc(r.s.replace(' 参加一覧に掲載',''))}<span class="dxo-sr">（${esc(r.t)}）</span></span>`:''}</p>
        <div class="ph-nm"><h2>${nm(p,{no:false,big:true})}</h2>${typeof favBtn==='function'?favBtn(p.no,{cls:'fav-big',size:22}):''}</div>
      </div>
    </div>
    <div class="dxd-ctl">
      ${fam.length?`<div class="dxd-seg fam-pills" role="group" aria-label="姿">${fam.map(q=>`<a class="pill" href="#/p/${q.no}" aria-pressed="${q.no===p.no}">${q.base?esc(formInfo(q).tag||'メガ'):'元の姿'}</a>`).join('')}</div>`:''}
      <div class="dxd-seg" role="group" aria-label="対戦の形式">${[['single','シングル'],['double','ダブル']].map(([k,l])=>`<button type="button" data-dxf="${k}" aria-pressed="${k===f}">${l}</button>`).join('')}</div>
    ${u?`<a class="dxd-zk" href="${u}" target="_blank" rel="noopener noreferrer nofollow" aria-label="ポケモンずかん（公式）で姿を見る（新しいタブ）" title="ポケモンずかん（公式）で姿を見る">${SVG('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',18)}</a>`:''}
    </div>
  </section>`;
}
/* ---- おすすめの型と持ち物（最初の画面に） ---- */
function dxBuildHTML(p,g,variant){
  const f=DPF||FMT;let L=[];try{L=bgEntries(p,g,f)}catch(e){}
  const e=L.find(x=>x.kind==='mine')||L.find(x=>x.rec)||L[0];
  const fl=f==='double'?'ダブル':'シングル';
  if(!e)return `<section class="dxb dxb-${variant} dxb-none"><p class="dxb-k">${fl}のおすすめの型</p><p class="dxb-t">この形式の型はまだありません</p><button type="button" class="btn btn-s" data-dpgo="4">型・育成を見る</button></section>`;
  const it=e.saved&&e.saved.it&&e.saved.it.k,ab=e.saved&&e.saved.ab&&e.saved.ab.k;
  const src=e.kind==='mine'?'あなたの育成':e.kind==='live'?'ランクバトルの集計':e.kind==='usage'?'当サイトの集計':'当サイトの計算';
  return `<section class="dxb dxb-${variant}" aria-label="${fl}のおすすめの型">
    <div class="dxb-m">
      <p class="dxb-k">${e.kind==='mine'?'あなたの育成':`${fl}のおすすめの型`}<span>${esc(src)}${L.length>1?`・ほか${L.length-1}`:''}</span></p>
      <p class="dxb-t">${esc(e.title)}</p>
      <dl class="dxb-kv"><div><dt>持ち物</dt><dd>${esc(it?ITEMN[it]||it:'なし')}</dd></div>${ab?`<div><dt>特性</dt><dd>${esc(ABN[ab]||ab)}</dd></div>`:''}</dl>
    </div>
    <div class="dxb-a"><button type="button" class="btn btn-p" data-dxcalc>この型で計算</button><button type="button" class="btn btn-s" data-dpgo="4">型をくわしく</button></div>
  </section>`;
}
/* ---- おすすめの型を1行で（A・B の最初の画面。押すと型のタブ、右のボタンで計算） ---- */
function dxBuildLine(p,g){
  const f=DPF||FMT;let L=[];try{L=bgEntries(p,g,f)}catch(e){}
  const e=L.find(x=>x.kind==='mine')||L.find(x=>x.rec)||L[0],fl=f==='double'?'ダブル':'シングル';
  if(!e)return `<div class="dxl"><button type="button" class="dxl-m" data-dpgo="4"><span class="dxl-k">${fl}の型</span><span class="dxl-t">まだありません</span></button></div>`;
  const it=e.saved&&e.saved.it&&e.saved.it.k,ab=e.saved&&e.saved.ab&&e.saved.ab.k;
  return `<div class="dxl"><button type="button" class="dxl-m" data-dpgo="4" aria-label="${esc(`${e.kind==='mine'?'あなたの育成':fl+'のおすすめの型'}：${e.title}。持ち物 ${it?ITEMN[it]||it:'なし'}。型・育成のタブを開く`)}">
    <span class="dxl-k">${e.kind==='mine'?'あなたの育成':'おすすめの型'}</span><span class="dxl-t">${esc(e.title)}</span>
    <span class="dxl-s"><span class="dxl-it">${esc(it?ITEMN[it]||it:'持ち物なし')}</span>${ab?`<span>${esc(ABN[ab]||ab)}</span>`:''}${L.length>1?`<span>ほか${L.length-1}</span>`:''}</span></button>
    <button type="button" class="btn btn-p dxl-c" data-dxcalc>計算</button></div>`;
}
/* ---- 役割の図（小さめ。最初の画面に入る高さ） ---- */
function dxRadarC(p){
  const A=[-90,-30,30,90,150,210],O=[0,1,2,5,4,3],R=70,cx=130,cy=104;
  const pt=(k,v)=>{const a=A[k]*Math.PI/180;return[(cx+Math.cos(a)*R*v/255).toFixed(1),(cy+Math.sin(a)*R*v/255).toFixed(1)]};
  const hi=i=>dxTop(p.rank[i])<=25;
  const ring=v=>`<polygon points="${A.map((_,k)=>pt(k,v).join(',')).join(' ')}" class="dxr-rg"/>`;
  const lab=(k,i)=>{const a=A[k]*Math.PI/180,c=Math.cos(a),s=Math.sin(a),x=cx+c*(R+12),y=cy+s*(R+12)+(s>.5?12:s<-.5?-4:4),an=Math.abs(c)<.2?'middle':c>0?'start':'end';
    return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${an}" font-size="12" class="dxr-rl${hi(i)?' is-hi':''}">${SN[i]} <tspan class="dxr-rv" font-size="15">${p.s[i]}</tspan></text>`};
  return `<figure class="dxc-fig dxc-radar"><svg viewBox="0 0 260 214" role="img" aria-label="${esc(`種族値のレーダー（0から255の共通の目盛り）。${SN.map((n,i)=>n+p.s[i]).join('、')}。合計${p.bst}`)}">
    ${[255,170,85].map(ring).join('')}${A.map((_,k)=>`<line x1="${cx}" y1="${cy}" x2="${pt(k,255)[0]}" y2="${pt(k,255)[1]}" class="dxr-ax"/>`).join('')}
    <polygon points="${O.map((i,k)=>pt(k,p.s[i]).join(',')).join(' ')}" class="dxr-poly"/>${O.map((i,k)=>lab(k,i)).join('')}</svg>
    <figcaption>外の線が255（全ポケモン共通）。色の濃い数字は${RANKP.length}匹の上位25%。</figcaption></figure>`;
}
function dxPowerC(p,k){
  const sp=[0,32,0,0,0,0],nu=calcStats(p,sp,-1,-1)[1],up=calcStats(p,sp,1,3)[1],M=240,w=v=>Math.min(100,v/M*100).toFixed(1),an=ABN[k]||k;
  const row=(t,a,b)=>`<div class="dxc-pr"><p class="dxc-pt">${t}</p><div class="dxc-pb"><span class="dxp-tr"><i class="dxp-f0" style="width:${w(a)}%"></i></span><b class="dxc-pv">${a}</b></div>
    <div class="dxc-pb"><span class="dxp-tr dxc-big"><i class="dxp-f1" style="width:${w(b)}%"></i></span><b class="dxc-pv is-up">${b}</b></div></div>`;
  return `<figure class="dxc-fig dxc-pow" role="group" aria-label="${esc(`${an}の前後の攻撃の実数値。攻撃が上がる性格で${up}から${up*2}、性格の補正なしで${nu}から${nu*2}`)}">
    <p class="dxc-lg"><span class="dxc-k0">${esc(an)}なし</span><span class="dxc-k1">${esc(an)}あり（2倍）</span></p>
    ${row('攻撃が上がる性格',up,up*2)}${row('性格の補正なし',nu,nu*2)}
    <figcaption>レベル50・攻撃の能力ポイント32の攻撃の実数値（目盛り0〜${M}）。攻撃の補正で、最終ダメージではありません。</figcaption></figure>`;
}
function dxWeatherC(p,k){
  const w=WSET[k],wn=GM_WN[w],L=DX_WXFXL[w]||[],many=dxAbs(p).length>1;
  const blk=['cloud-nine','air-lock'].filter(x=>ABN[x]).map(x=>ABN[x]).join('・');
  return `<figure class="dxc-fig dxc-wx" role="group" aria-label="${esc(`${p.n}の特性${ABN[k]}で${wn}になり、味方にも相手にも効く`)}">
    <div class="dxc-wf"><span class="dxc-wn">${esc(p.n)}<small>特性 ${dxAbA(k)}${many?'のとき':''}</small></span><span class="dxc-wa"><b aria-hidden="true">→</b>場に出ると</span><span class="dxc-wn dxc-ww">${wn}<small>場の全員に効く</small></span></div>
    <ul class="dxc-wl">${L.slice(0,3).map(([t,v])=>`<li><span>${t}</span><b>${v}</b></li>`).join('')}</ul>
    <p class="dxc-both"><i>味方</i><i class="is-op">相手にも</i>同じように効く</p>
    ${L.length>3?`<details class="dxc-more"><summary>ほかの効果（${L.length-3}）と、効かなくなるとき</summary><ul class="dxc-wl">${L.slice(3).map(([t,v])=>`<li><span>${t}</span><b>${v}</b></li>`).join('')}</ul>
      <p class="dxr-fn">数ターンで終わる・相手がほかの天気にすると上書き${blk?`・${blk}のポケモンが場にいる間は効かない`:''}。</p></details>`:''}
  </figure>`;
}
function dxHeroC(p){const abs=dxAbs(p),wx=abs.find(k=>WSET[k]),hp=abs.find(k=>k==='huge-power'||k==='pure-power');return wx?dxWeatherC(p,wx):hp?dxPowerC(p,hp):dxRadarC(p)}
const dxHeroLabel=p=>{const abs=dxAbs(p);return abs.some(k=>WSET[k])?'天気のしくみ':abs.some(k=>k==='huge-power'||k==='pure-power')?'特性で変わる攻撃':'種族値'};
/* ---- 役割（主な3つまで＋たたむ） ---- */
function dxRolesHTML(tags,variant){
  const {pri,sec}=dxRolesSplit(tags);
  if(variant==='c')return `<p class="dxd-roles-t">${pri.map(x=>`<span title="${esc(x.why)}">${esc(x.t)}</span>`).join('<i aria-hidden="true">·</i>')}${sec.length?`<details class="dxd-more"><summary>ほか${sec.length}</summary><span>${sec.map(x=>`${esc(x.t)}（${x.main?'':'覚える技から：'}${esc(x.why)}）`).join('、')}</span></details>`:''}</p>`;
  return `<div class="dxd-roles"><ul aria-label="主な役割">${pri.map(x=>`<li title="${esc(x.why)}">${esc(x.t)}<span class="dxo-sr">（${esc(x.why)}）</span></li>`).join('')}</ul>
    ${sec.length?`<details class="dxd-more"><summary>ほかの役割 ${sec.length}</summary><ul class="dxd-sec">${sec.map(x=>`<li><b>${esc(x.t)}</b>${x.main?'':'（覚える技から）'}：${esc(x.why)}</li>`).join('')}</ul></details>`:''}</div>`;
}
/* ---- 3つの方向の概要 ---- */
function dxRestHTML(p,g,rest){
  const f=DPF||FMT,tac=dxTactics(p,g,f),cau=dxCautions(p);
  return `${tac.length?`<section class="dxo-sec" aria-labelledby="dxd-th"><h3 class="dxo-st" id="dxd-th">戦い方の選択肢</h3><ul class="dxo-tac">${tac.map(x=>`<li><p class="dxo-tt">${esc(x.t)}${x.in?'<span class="dxo-in">おすすめの型</span>':''}</p><p class="dxo-tc">${esc(x.c)}</p></li>`).join('')}</ul></section>`:''}
    <section class="dxo-sec" aria-labelledby="dxd-wh"><h3 class="dxo-st" id="dxd-wh">弱点と注意</h3>${dxDefHTML(p)}${cau.length?`<ul class="dxo-cau">${cau.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:''}</section>
    <nav class="dxo-sec dxd-go" aria-label="ほかのタブへ"><button type="button" class="btn btn-s" data-dpgo="2">相性をくわしく</button><button type="button" class="btn btn-s" data-dpgo="5">対策を見る</button></nav>
    <details class="dxo-sec dxo-ev"><summary>くわしい根拠（能力の位置・特性・技）</summary><h3 class="dxo-st">能力の位置</h3>${dxStatsHTML(p)}<div class="dxo-rest">${rest||''}</div>
      <p class="dxr-fn">当サイトのデータ（種族値・タイプ相性・特性・覚える技・型）と計算の決まりから作っています。</p></details>`;
}
function dxDirOverviewHTML(p,g,rest){
  const d=DX_DIR,f=DPF||FMT,tags=dxTags(p,g,f),head=`<h2 class="dxd-hl" id="dxo-h">${esc(DX_HEAD[p.no]||'')}</h2>`;
  if(d==='a')return `<div class="dxo dxd-o dxd-oa">
    <section class="dxd-lead">${head}${dxRolesHTML(tags,'a')}</section>
    ${dxBuildLine(p,g)}
    <section class="dxd-card dxd-hero" aria-label="${dxHeroLabel(p)}"><p class="dxd-cap">${dxHeroLabel(p)}</p>${dxHeroC(p)}
      <dl class="dxd-kpi"><div><dt>合計種族値</dt><dd>${p.bst}</dd></div><div><dt>最速の素早さ</dt><dd>${maxSpe(p)}</dd></div><div><dt>弱点の数</dt><dd>${weakCount(p)}</dd></div></dl></section>
    <p class="dxo-plan">${dxPlan(p)}</p>${dxRestHTML(p,g,rest)}</div>`;
  if(d==='b')return `<div class="dxo dxd-o dxd-ob" style="--t1:${COL[p.t[0]]};--t2:${COL[p.t[1]||p.t[0]]}">
    <section class="dxd-spot" aria-labelledby="dxo-h">${head}${dxRolesHTML(tags,'b')}${dxBuildLine(p,g)}${dxHeroC(p)}</section>
    <p class="dxo-plan">${dxPlan(p)}</p>${dxRestHTML(p,g,rest)}</div>`;
  return `<div class="dxo dxd-o dxd-oc">
    ${dxBuildHTML(p,g,'c')}
    <section class="dxd-lead">${head}${dxRolesHTML(tags,'c')}</section>
    <section class="dxd-panel" aria-label="${dxHeroLabel(p)}"><p class="dxd-cap">${dxHeroLabel(p)}</p>${dxHeroC(p)}</section>
    <p class="dxo-plan">${dxPlan(p)}</p>${dxRestHTML(p,g,rest)}</div>`;
}
