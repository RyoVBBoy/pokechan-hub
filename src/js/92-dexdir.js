/* ===================== 図鑑の見本3匹：3つのデザインの方向（2026/12/04・承認前の試作） =====================
   依頼主「Redesign the three reference screens… Produce three meaningfully distinct design directions for approval」。
   切りかえ：アドレスに ?dxdir=a|b|c（localStorage pcdxdir に覚える。?dxdir=off で元の見本）。何も選んでいなければ、前の見本（91-dexref.js）のまま。
     A スコアボード：数字と図を前に。カードに奥行き。対戦のデータを見る人向け
     B スポットライト：タイプの色の大きな面に見出しと図。1匹の個性を前に
     C ワークベンチ：型と持ち物を先頭に。線と文字だけの静かな画面。道具として使う人向け
   どれも：名前と形式を1つの低い見出しにまとめる・役割の図を最初の画面に・役割は主な2〜3個（ほかはたたむ）・おすすめの型と持ち物を最初の画面に・
   下のメニューと⚡で中身を隠さない。計算・型・保存・形式の切りかえは前と同じもの（bgEntries・bgToCalc・dxBind・DPF）を使う。 */
const DX_DIR=(()=>{try{const q=(location.search.match(/[?&]dxdir=([a-z]+)/)||[])[1];
  if(q){if(q==='off')localStorage.removeItem('pcdxdir');else if(/^[abcmdftgpqrusv]$/.test(q))localStorage.setItem('pcdxdir',q)}
  const v=localStorage.getItem('pcdxdir');return /^[abcmdftgpqrusv]$/.test(v||'')?v:''}catch(e){return''}})();
/* A++ の見出し（戻る・名前・図鑑のリンク）を使う案：a・m・d */
const DX_HD=/^[amdftgpqrusv]$/.test(DX_DIR);
const dxDirOn=p=>!!DX_DIR&&dxRefOn(p);
const DX_DIR_N={a:'A+ スコアボード',b:'スポットライト',c:'ワークベンチ'};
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
  return `<section class="dxd-h dxd-${DX_HD?'a':DX_DIR}${DX_HD&&DX_DIR!=='a'?' dxd-'+DX_DIR:''}${DX_DIR==='s'||DX_DIR==='v'?' dxd-u':''}" style="--t1:${c1};--t2:${c2}">
    ${DX_DIR==='v'&&typeof dvzEnv==='function'?dvzEnv(p):''}
    <div class="dxd-id">${DX_HD?`<a class="ibtn dxa-back" href="#/dex" data-back aria-label="戻る">${SVG(I.back,22)}</a>`:''}
      <div class="dxd-art" id="artslot" aria-hidden="true">${artHTML(p)}</div>
      <div class="dxd-nm">
        <p class="dxd-no">No.${String(p.dno).padStart(4,'0')}<span class="dxd-ty">${p.t.map(chip).join('')}</span>${DX_HD?u?`<a class="dxd-zk" href="${u}" target="_blank" rel="noopener noreferrer nofollow" aria-label="ポケモンずかん（公式）で姿を見る（新しいタブ）" title="ポケモンずかん（公式）で姿を見る">${SVG('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',18)}</a>`:'':''}${r&&!DX_HD?`<span class="dxd-reg bg-reg-${r.st}" title="${esc(r.t)}">${esc(r.s.replace(' 参加一覧に掲載',''))}<span class="dxo-sr">（${esc(r.t)}）</span></span>`:''}</p>
        <div class="ph-nm"><h2 class="jwrap">${nm(p,{no:false,big:true})}</h2>${typeof favBtn==='function'?favBtn(p.no,{cls:'fav-big',size:22}):''}${DX_HD?'':u?`<a class="dxd-zk" href="${u}" target="_blank" rel="noopener noreferrer nofollow" aria-label="ポケモンずかん（公式）で姿を見る（新しいタブ）" title="ポケモンずかん（公式）で姿を見る">${SVG('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',18)}</a>`:''}</div>
      </div>
    </div>
    <div class="dxd-ctl">
      ${fam.length?`<div class="dxd-seg fam-pills" role="group" aria-label="姿">${fam.map(q=>`<a class="pill" href="#/p/${q.no}" aria-pressed="${q.no===p.no}">${q.base?esc(formInfo(q).tag||'メガ'):'元の姿'}</a>`).join('')}</div>`:''}
      <div class="dxd-seg" role="group" aria-label="対戦の形式">${[['single','シングル'],['double','ダブル']].map(([k,l])=>`<button type="button" data-dxf="${k}" aria-pressed="${k===f}">${l}</button>`).join('')}</div>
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
  if(d==='a')return dxAPOverviewHTML(p,g,rest);
  if((d==='f'||d==='t')&&typeof dxgOn==='function'&&dxgOn(p))return dxgOverviewHTML(p,g,rest);
  if(d==='g'&&typeof dxkOn==='function'&&dxkOn(p))return dxkOverviewHTML(p,g,rest);
  if(/^[pqr]$/.test(d)&&typeof dxaOn==='function'&&dxaOn(p))return dxaOverviewHTML(p,g,rest);
  if(d==='u'&&typeof dxuOn==='function'&&dxuOn(p))return dxuOverviewHTML(p,g,rest);
  if(d==='s'&&typeof dxsOn==='function'&&dxsOn(p))return dsOverviewHTML(p,g,rest);
  if(d==='v'&&typeof dvxOn==='function'&&dvxOn(p))return dvxOverviewHTML(p,g,rest);
  if((d==='m'||d==='d'||d==='f'||d==='t'||d==='g'||d==='p'||d==='q'||d==='r')&&typeof dxnOverviewHTML==='function')return dxnOverviewHTML(p,g,rest);
  if(d==='b')return `<div class="dxo dxd-o dxd-ob" style="--t1:${COL[p.t[0]]};--t2:${COL[p.t[1]||p.t[0]]}">
    <section class="dxd-spot" aria-labelledby="dxo-h">${head}${dxRolesHTML(tags,'b')}${dxBuildLine(p,g)}${dxHeroC(p)}</section>
    <p class="dxo-plan">${dxPlan(p)}</p>${dxRestHTML(p,g,rest)}</div>`;
  return `<div class="dxo dxd-o dxd-oc">
    ${dxBuildHTML(p,g,'c')}
    <section class="dxd-lead">${head}${dxRolesHTML(tags,'c')}</section>
    <section class="dxd-panel" aria-label="${dxHeroLabel(p)}"><p class="dxd-cap">${dxHeroLabel(p)}</p>${dxHeroC(p)}</section>
    <p class="dxo-plan">${dxPlan(p)}</p>${dxRestHTML(p,g,rest)}</div>`;
}

/* ===================== A+（2026/12/04 依頼主「A を土台に A+ へ」） =====================
   A の順（見出し→役割→おすすめの型→図と数字）を保ち、B のタイプの色を控えめに（図のカードの光・レーダーの色）、C のはっきりした操作の言葉を入れる。
   ・名前は1回：上の帯の題名は、ページの名前が見えている間は隠す（dxDirBind の IntersectionObserver）
   ・日本語の改行：見出し・型の名前は jaWrapHTML（ひらがなのあと・句読点のあとだけで折り返す）
   ・素早さと先制技を分ける：役割の「高速先制」を「高速」（素早さの種族値）と「先制技」（優先度の高い技）に分け、数字も「最速の素早さ」と「先制技」を別に出す
   ・型の受けわたし：表示した型の中身の印（dxSig）をボタンに持たせ、押したときに同じ印の型だけを計算へ送る（違えば送らずに描き直す）
   ・型の出どころ：BG_SRC の名前と説明（BG_SRC_NOTE）、形式・レギュレーション */
function jaWrapHTML(t){
  const s=String(t==null?'':t),hira=c=>c>='ぁ'&&c<='ゟ';let out='',buf='';
  for(let i=0;i<s.length;i++){const c=s[i],q=s[i-1];
    if(i&&buf&&((hira(q)&&!hira(c)&&!/[\s、。，．！？!?・…ー）」』】)]/.test(c))||/[、。，！？!?]/.test(q))){out+=esc(buf)+'<wbr>';buf=''}
    buf+=c}
  return `<span class="jwrap">${out+esc(buf)}</span>`;
}
/* 見出しの折り返し位置（文のまとまりで。| のところだけで折り返す） */
const DX_HEAD_BR={445:'火力と速さ。|その両方を|武器に。',184:'種族値だけでは、|測れない|強さ。',279:'雨を呼び、|仲間の力を|引き出す。'};
const dxHeadAP=no=>{const t=DX_HEAD_BR[no];return t&&t.replace(/\|/g,'')===DX_HEAD[no]?`<span class="jwrap">${t.split('|').map(esc).join('<wbr>')}</span>`:jaWrapHTML(DX_HEAD[no]||'')};
const dxSig=e=>{if(!e)return'';const v=e.saved||{};return [e.kind,e.title,v.it&&v.it.k,v.ab&&v.ab.k,(v.mv||[]).map(m=>m&&m.id).join('.'),(v.sp||[]).join('.'),v.up,v.dn].join('|')};
const dxPick=L=>L.find(x=>x.kind==='mine')||L.find(x=>x.rec)||L[0]||null;
/* 先制技（攻撃技で優先度が1以上）：型に入っている技と、覚える技 */
const dxPrioIn=e=>((e&&e.saved&&e.saved.mv)||[]).filter(m=>{const i=m&&typeof mvInfo==='function'?mvInfo(m.id):null;return i&&i.pri>0&&i.pow>0});
const dxPrioLearn=p=>dxIds(p).filter(id=>{const i=typeof mvInfo==='function'?mvInfo(id):null;return i&&i.pri>0&&i.pow>0});
function dxTagsAP(p,g,f){
  const t=dxTags(p,g,f).filter(x=>x.t!=='高速先制'),B=dxBuilds(p,g,f);
  if(dxFast(p))t.push({t:'高速',main:true,why:`素早さの種族値 ${p.s[5]}（${dxPos(p.rank[5])}）`});
  const pb=B.map(dxPrioIn).find(x=>x.length);
  if(pb)t.push({t:'先制技',main:true,why:`型に${pb.map(m=>mName(m.id)).join('・')}`});
  else if(dxPrioLearn(p).length)t.push({t:'先制技',main:false,why:'先制技を覚える（型には入っていない）'});
  return t.sort((a,b)=>b.main-a.main);
}
const DX_ROLE_ORDER_AP=['天候フィールド','特殊ギミック','物理','特殊','高速','先制技','積み','交代サイクル','行動順支援','妨害弱体化','味方保護強化','物理受け','特殊受け'];
function dxRolesAP(tags){
  const main=tags.filter(x=>x.main).sort((a,b)=>DX_ROLE_ORDER_AP.indexOf(a.t)-DX_ROLE_ORDER_AP.indexOf(b.t)),pri=main.slice(0,3),sec=[...main.slice(3),...tags.filter(x=>!x.main)];
  return `<div class="dxa-roles"><ul aria-label="主な役割">${pri.map(x=>`<li><b>${esc(x.t)}</b><span class="dxo-sr">（${esc(x.why)}）</span></li>`).join('')}</ul>
    <details class="dxd-more dxa-why"><summary><span>なぜ？</span>${sec.length?`<span class="dxa-n">ほか${sec.length}</span>`:''}<span class="dxo-sr">役割の根拠${sec.length?`とほかの役割${sec.length}つ`:''}を見る</span></summary><ul class="dxd-sec">${pri.map(x=>`<li><b>${esc(x.t)}</b>：${esc(x.why)}</li>`).join('')}${sec.map(x=>`<li><b>${esc(x.t)}</b>${x.main?'':'（覚える技から）'}：${esc(x.why)}</li>`).join('')}</ul></details></div>`;
}
/* おすすめの型（A の1行を、C のはっきりした操作の言葉と出どころつきに） */
function dxBuildAP(p,g){
  const f=DPF||FMT,fl=f==='double'?'ダブル':'シングル';let L=[];try{L=bgEntries(p,g,f)}catch(e){}
  const e=dxPick(L),r=typeof bgReg==='function'?bgReg(p):null,reg=r&&r.st==='ok'&&typeof MVP_CURRENT!=='undefined'&&MVP_CURRENT.reg?MVP_CURRENT.reg:'';
  if(!e)return `<section class="dxa-b dxa-b0" aria-label="${fl}の型"><p class="dxa-bk">${fl}の型</p><p class="dxa-bt">この形式の型はまだありません</p><div class="dxa-ba"><button type="button" class="btn btn-s" data-dpgo="4">型・育成のタブを開く</button></div></section>`;
  const v=e.saved||{},it=v.it&&v.it.k,ab=v.ab&&v.ab.k,src=(typeof BG_SRC!=='undefined'&&BG_SRC[e.kind]||[e.kind])[0],note=typeof BG_SRC_NOTE!=='undefined'?BG_SRC_NOTE[e.kind]:'';
  const pr=dxPrioIn(e);
  return `<section class="dxa-b" aria-labelledby="dxa-bt">
    <div class="dxa-bh"><span class="dxa-bk">${e.kind==='mine'?'あなたの育成':'おすすめの型'}</span><span class="dxa-ctx">${fl}${reg?`・${esc(reg)}`:''}</span></div>
    <p class="dxa-bt" id="dxa-bt">${jaWrapHTML(e.title)}</p>
    <dl class="dxa-it"><div><dt>持ち物</dt><dd>${esc(it?ITEMN[it]||it:'なし')}</dd></div>${ab?`<div><dt>特性</dt><dd>${esc(ABN[ab]||ab)}</dd></div>`:''}${(v.mv||[]).some(m=>m&&m.id)?`<div class="dxa-mvr"><dt>技</dt><dd>${(v.mv||[]).filter(m=>m&&m.id).map(m=>`<span>${esc(mName(m.id))}</span>`).join('')}</dd></div>`:''}<div class="dxa-pvr"><dt>出どころ</dt><dd><details class="dxa-prov"><summary><b>${esc(src)}</b></summary><p>${esc(note||'')}${e.kind==='mine'?'':' 計算の画面に、この型の持ち物・特性・性格・能力ポイント・技をそのまま入れます。'}</p></details></dd></div></dl>
    <div class="dxa-ba"><button type="button" class="btn btn-p" data-dxacalc="${esc(dxSig(e))}">この型で計算する</button><button type="button" class="btn btn-s" data-dpgo="4"><span class="jwrap">ほかの<wbr>型を見る${L.length>1?`<span style="white-space:nowrap">（${L.length-1}）</span>`:''}</span></button></div>
  </section>`;
}
/* 図：レーダー（A+。タイプの色・頂点の点・目盛りの数字） */
function dxRadarAP(p){
  const A=[-90,-30,30,90,150,210],O=[0,1,2,5,4,3],R=78,cx=150,cy=118;
  const pt=(k,v)=>{const a=A[k]*Math.PI/180;return[(cx+Math.cos(a)*R*v/255).toFixed(1),(cy+Math.sin(a)*R*v/255).toFixed(1)]};
  const hi=i=>dxTop(p.rank[i])<=25;
  const ring=v=>`<polygon points="${A.map((_,k)=>pt(k,v).join(',')).join(' ')}" class="dxr-rg"/>`;
  const lab=(k,i)=>{const a=A[k]*Math.PI/180,c=Math.cos(a),s=Math.sin(a),x=cx+c*(R+14),y=cy+s*(R+14)+(s>.5?14:s<-.5?-6:5),an=Math.abs(c)<.2?'middle':c>0?'start':'end';
    return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${an}" font-size="13" class="dxr-rl${hi(i)?' is-hi':''}">${SN[i]} <tspan class="dxr-rv" font-size="17">${p.s[i]}</tspan></text>`};
  const pts=O.map((i,k)=>pt(k,p.s[i]));
  return `<figure class="dxc-fig dxa-radar"><svg viewBox="0 0 300 240" role="img" aria-label="${esc(`種族値のレーダー（0から255の共通の目盛り）。${SN.map((n,i)=>n+p.s[i]).join('、')}。合計${p.bst}`)}">
    ${[255,170,85].map(ring).join('')}${A.map((_,k)=>`<line x1="${cx}" y1="${cy}" x2="${pt(k,255)[0]}" y2="${pt(k,255)[1]}" class="dxr-ax"/>`).join('')}
    <polygon points="${pts.map(q=>q.join(',')).join(' ')}" class="dxa-poly"/>${pts.map(q=>`<circle cx="${q[0]}" cy="${q[1]}" r="3.2" class="dxa-dot"/>`).join('')}
    <text x="${(cx-6).toFixed(1)}" y="${(cy-R+4).toFixed(1)}" text-anchor="end" font-size="11" class="dxa-tick">255</text>
    ${O.map((i,k)=>lab(k,i)).join('')}</svg>
    <figcaption>目盛りは全ポケモン共通（外の線が255）。<b class="dxa-hik">色の濃い数字</b>は${RANKP.length}匹の上位25%。</figcaption></figure>`;
}
/* 天気の図（A+）：名前をくり返さず「特性 → 場に出ると → 天気」 */
function dxWeatherAP(p,k){
  const w=WSET[k],wn=GM_WN[w],L=DX_WXFXL[w]||[],many=dxAbs(p).length>1;
  const blk=['cloud-nine','air-lock'].filter(x=>ABN[x]).map(x=>ABN[x]).join('・');
  return `<figure class="dxc-fig dxc-wx" role="group" aria-label="${esc(`特性${ABN[k]}${many?'のとき':''}、場に出ると${wn}になり、味方にも相手にも効く`)}">
    <div class="dxc-wf"><span class="dxc-wn">特性 ${dxAbA(k)}<small>${many?'この特性のとき':'このポケモンの特性'}</small></span><span class="dxc-wa"><b aria-hidden="true">→</b>場に出ると</span><span class="dxc-wn dxc-ww">${wn}<small>場の全員に効く</small></span></div>
    <ul class="dxc-wl">${L.slice(0,3).map(([t,v])=>`<li><span>${t}</span><b>${v}</b></li>`).join('')}</ul>
    <p class="dxc-both"><i>味方</i><i class="is-op">相手にも</i>同じように効く</p>
    ${L.length>3?`<details class="dxc-more"><summary>ほかの効果（${L.length-3}）と、効かなくなるときを見る</summary><ul class="dxc-wl">${L.slice(3).map(([t,v])=>`<li><span>${t}</span><b>${v}</b></li>`).join('')}</ul>
      <p class="dxr-fn">数ターンで終わる・相手がほかの天気にすると上書き${blk?`・${blk}のポケモンが場にいる間は効かない`:''}。</p></details>`:''}
  </figure>`;
}
function dxHeroAP(p){const abs=dxAbs(p),wx=abs.find(k=>WSET[k]),hp=abs.find(k=>k==='huge-power'||k==='pure-power');return wx?dxWeatherAP(p,wx):hp?dxPowerC(p,hp):dxRadarAP(p)}
function dxKpiAP(p,g){
  const f=DPF||FMT;let L=[];try{L=bgEntries(p,g,f)}catch(e){}
  const pr=dxPrioIn(dxPick(L)),pl=dxPrioLearn(p);
  const N=RANKP.length,rb=RANKP.filter(x=>x.bst>p.bst).length+1,bar=r=>`<dd class="dxa-kb" aria-hidden="true"><i style="width:${Math.round((1-(r-1)/Math.max(1,N-1))*100)}%"></i></dd>`;
  const prTxt=pr.length?pr.map(m=>mName(m.id)).join('・'):'型になし',prSub=pr.length?'優先度が高い技':pl.length?`${pl.length}つ覚える`:'覚えない';
  return `<dl class="dxd-kpi dxa-kpi">
    <div><dt>合計種族値</dt><dd>${p.bst}</dd><dd class="dxa-ks">${dxPos(rb)}</dd>${bar(rb)}</div>
    <div><dt>最速の素早さ</dt><dd>${maxSpe(p)}</dd><dd class="dxa-ks"><span>種族値 ${p.s[5]}</span><span>${dxPos(p.rank[5])}</span></dd>${bar(p.rank[5])}</div>
    <div><dt>先制技</dt><dd class="dxa-kt${pr.length?'':' is-none'}">${jaWrapHTML(prTxt)}</dd><dd class="dxa-ks">${prSub}</dd></div>
  </dl>`;
}
function dxAPOverviewHTML(p,g,rest){
  const f=DPF||FMT;
  return `<div class="dxo dxd-o dxd-oa dxa" style="--t1:${COL[p.t[0]]};--t2:${COL[p.t[1]||p.t[0]]}">
    <section class="dxd-lead"><h2 class="dxd-hl" id="dxo-h">${dxHeadAP(p.no)}</h2>${dxRolesAP(dxTagsAP(p,g,f))}</section>
    ${dxBuildAP(p,g)}
    <section class="dxd-card dxa-hero" aria-labelledby="dxa-cap"><h3 class="dxd-cap" id="dxa-cap">${dxHeroLabel(p)}</h3>${dxKpiAP(p,g)}${dxHeroAP(p)}</section>
    <p class="dxo-plan">${dxPlan(p)}</p>${dxRestHTML(p,g,rest)}</div>`;
}
/* 名前を1回だけ・型を正確に計算へ。detail()（09-pokemon.js）から呼ぶ */
let DXA_CTX=null,DXA_IO=null,DXA_RET=null;
function dxDirBind(p,getG){
  DXA_CTX={p,getG};
  {const hb=document.querySelector('#hdr [data-back]'),mb=document.querySelector('#view .dxa-back');if(hb&&mb)mb.setAttribute('href',hb.getAttribute('href'));const hd=document.getElementById('hdr');if(hd)document.documentElement.style.setProperty('--dxa-hd',hd.offsetHeight+'px')}
  if(DXA_IO){DXA_IO.disconnect();DXA_IO=null}
  const h=document.querySelector('#view .dxd-nm h2'),box=document.querySelector('#view .dxd-h');
  if(h&&box&&'IntersectionObserver' in window){DXA_IO=new IntersectionObserver(es=>es.forEach(x=>box.classList.toggle('dxd-out',!x.isIntersecting)),{rootMargin:'-64px 0px 0px 0px'});DXA_IO.observe(h)}
  /* 計算から戻ったとき：前の位置へ。概要の中身はあとから入る（setTimeout）ので、中身ができてから合わせる（前は途中の392pxで止まっていた） */
  /* 前は rAF で合わせていたので、途中の位置（392px）が約0.15秒見えた。いまは：戻る前にページの高さを #view の min-height で取っておき、
     router の scrTo がはじめから正しい位置に届くようにする。中身ができたら min-height を外し、ずれていれば合わせる */
  const r=DXA_RET;DXA_RET=null;
  if(r&&r.no===p.no&&Date.now()-r.at<30*60*1000&&r.y>0){const V=document.getElementById('view');if(V&&r.vh)V.style.minHeight=r.vh+'px';
    /* 中身が入るとブラウザのスクロールの固定（overflow-anchor）で位置が動くので、合わせ終わるまで止める */
    const AN=[document.documentElement,document.body];AN.forEach(e=>e.style.overflowAnchor='none');const done=()=>{if(V)V.style.minHeight='';setTimeout(()=>AN.forEach(e=>e.style.overflowAnchor=''),200)};
    const t0=Date.now(),go=()=>{if(curNo!==p.no){done();return}
      if(document.querySelector('#ovpanel .dxd-o')){if(V)V.style.minHeight='';if(Math.abs(scrY()-r.y)>2)scrTo(0,r.y);done();return}
      if(Date.now()-t0<1500)requestAnimationFrame(go);else done()};
    setTimeout(()=>requestAnimationFrame(go),0)}
}
document.addEventListener('click',ev=>{
  const b=ev.target.closest&&ev.target.closest('[data-dxacalc]');if(!b||!DXA_CTX)return;
  const {p,getG}=DXA_CTX,g=getG(),f=DPF||FMT;let L=[];try{L=bgEntries(p,g,f)}catch(e){}
  const e=L.find(x=>dxSig(x)===b.dataset.dxacalc);
  if(!e){toast('型の中身が新しくなりました。表示を新しくしたので、もう一度押してください');if(typeof DX_OV==='function')DX_OV();return}
  DXA_RET={no:p.no,y:scrY(),at:Date.now(),vh:(document.getElementById('view')||{}).offsetHeight||0};
  bgToCalc(p,e,f,L.indexOf(e));
  /* 概要から計算へ移ったときは、戻ると概要に（型のタブではなく） */
  if(BG_RET&&BG_RET.no===p.no)BG_RET.tab=0;
});
