/* ===================== 図鑑のページ：見本の3匹（ガブリアス・マリルリ・ペリッパー） =====================
   2026/12/04 依頼主の製品仕様 v1.0（Game_Kids_Product_Spec_v1.md）の §3・§4・§6 に合わせた見本。依頼主の外観の承認までは DXREF の3匹だけ（§10 工程2）。
   画面の順（§3）：名前・番号・タイプ・姿・お気に入り → 対戦の形式とレギュレーション → 横一列の6タブ → （概要）見出しと戦い方 → 主役の図1つ
     → 戦い方の選択肢 → 弱点・注意 → 型・計算・対策への入口 → くわしい根拠。
   中身は当サイトのデータ（種族値・タイプ相性・特性・覚える技・型）と計算の決まりから作る。見出しの文は仕様書 §3 の見出し案。
   公式の画像・ほかのサイトの文章は使わない。計算・型の判定は変えない。英語では前のまま。 */
const DXREF=new Set([445,184,279]);
const dxRefOn=p=>!!p&&(DXREF.has(p.no)||/* 次の案（m・d）だけ、見本のメガシンカの姿も同じ形に */!!p.base&&DXREF.has(p.base)&&typeof DX_DIR!=='undefined'&&/^[mdftgpqrusv]$/.test(DX_DIR))&&!(typeof LANG!=='undefined'&&LANG==='en');
/* 仕様 v1 §3 の見出し案。ほかのポケモンへ広げるときは、データから作る見出しを足す */
const DX_HEAD={445:'火力と速さ。その両方を武器に。',184:'種族値だけでは、測れない強さ。',279:'雨を呼び、仲間の力を引き出す。'};
const dxAbs=p=>(p.base&&p.ab?[[p.ab,0]]:ABD[p.no]||(p.ab?[[p.ab,0]]:[])).map(a=>a[0]);
const dxIds=p=>((LSD[p.no]||LSD[p.base]||[0,[]])[1]||[]);
const dxIdOf=(p,k)=>dxIds(p).find(i=>MD[i]&&MD[i][3]===k);
const dxAbA=k=>`<a href="#/ability/${esc(k)}">${esc(ABN[k]||k)}</a>`;
const dxTop=r=>Math.max(1,Math.ceil(r/RANKP.length*100));
const dxPos=r=>{const N=RANKP.length,t=dxTop(r);return t<=50?`上位${t}%`:`下位${Math.max(1,Math.ceil((N-r+1)/N*100))}%`};
const dxRoleKeys=id=>typeof mvRoles==='function'?mvRoles(id).map(x=>x[0]):[];
const dxFast=p=>p.rank[5]/RANKP.length<=.3;
/* 型（おすすめ順）。90-buildguide.js の bgEntries（使用データ・利用者の集計・計算の型）をそのまま使う */
function dxBuilds(p,g,f){try{return bgEntries(p,g,f).filter(e=>e.kind!=='mine')}catch(e){return[]}}
const dxRec=(p,g,f)=>{const L=dxBuilds(p,g,f);return L.find(e=>e.rec)||L[0]||null};
const dxMvIds=e=>((e&&e.saved&&e.saved.mv)||[]).map(m=>m&&m.id).filter(x=>x!=null);

/* ---- 役割（仕様 §3 の12分類。いくつでも付く）。種族値だけでは決めない：特性・型の技・覚える技・素早さを合わせる ----
   main＝特性か、型に入っている技が根拠。sub＝覚える技だけが根拠（型には入っていない） */
function dxTags(p,g,f){
  const abs=dxAbs(p),B=dxBuilds(p,g,f),rec=dxRec(p,g,f);
  const inB=r=>B.some(e=>dxMvIds(e).some(id=>dxRoleKeys(id).includes(r))),learn=r=>dxIds(p).some(id=>dxRoleKeys(id).includes(r));
  const out=[],add=(t,main,why)=>{const o=out.find(x=>x.t===t);if(!o)out.push({t,main,why});else if(main&&!o.main){o.main=true;o.why=why}};
  const atk=dxMvIds(rec).map(id=>typeof mvInfo==='function'?mvInfo(id):null).filter(i=>i&&i.pow>0&&i.cls!==2);
  const ph=atk.filter(i=>i.cls===0).length,sp=atk.filter(i=>i.cls===1).length;
  if(atk.length){if(ph&&ph>=sp)add('物理',true,'おすすめの型の攻撃技が物理');if(sp&&sp>=ph)add('特殊',true,'おすすめの型の攻撃技が特殊')}
  else add(p.s[1]>=p.s[3]?'物理':'特殊',false,'種族値から（型の技がないため）');
  const wx=abs.find(k=>WSET[k]);if(wx)add('天候フィールド',true,`特性${ABN[wx]}`);
  if(inB('field'))add('天候フィールド',true,'型に天気・フィールドの技');
  const step=(r,t,yes,no)=>{if(inB(r))add(t,true,yes);else if(learn(r))add(t,false,no)};
  step('setup','積み','型に積み技','積み技を覚える');
  if(dxFast(p))add('高速先制',true,`素早さ${dxPos(p.rank[5])}`);step('sensei','高速先制','型に先制技','先制技を覚える');
  step('pivot','交代サイクル','型に交代技','交代技を覚える');
  step('speed','行動順支援','型に素早さを変える技','おいかぜ等を覚える');
  if(abs.includes('intimidate'))add('妨害弱体化',true,'特性いかく');step('status','妨害弱体化','型に状態異常の技','状態異常の技を覚える');
  step('screen','味方保護強化','型に壁の技','壁の技を覚える');step('support','味方保護強化','型に味方を助ける技','味方を助ける技を覚える');
  const heal=inB('heal'),[h,,b,,d]=p.s;
  if(heal&&h*b>=100*110)add('物理受け',true,'型に回復技・HPと防御が高い');if(heal&&h*d>=100*110)add('特殊受け',true,'型に回復技・HPと特防が高い');
  if(abs.some(k=>['imposter','stance-change','zero-to-hero','disguise','commander'].includes(k)))add('特殊ギミック',true,'特性');
  return out.sort((a,b)=>b.main-a.main);
}
/* ---- 主役の図（§3：役割ごとに1つ） ---- */
/* ガブリアスなど：種族値のレーダー（共通の目盛り0〜255・数字をそのまま書く） */
function dxRadarHTML(p){
  const A=[-90,-30,30,90,150,210],O=[0,1,2,5,4,3],R=88,cx=170,cy=134;
  const pt=(k,v)=>{const a=A[k]*Math.PI/180;return[(cx+Math.cos(a)*R*v/255).toFixed(1),(cy+Math.sin(a)*R*v/255).toFixed(1)]};
  const hi=i=>dxTop(p.rank[i])<=25;
  const ring=v=>`<polygon points="${A.map((_,k)=>pt(k,v).join(',')).join(' ')}" class="dxr-rg"/>`;
  const lab=(k,i)=>{const a=A[k]*Math.PI/180,c=Math.cos(a),s=Math.sin(a),x=cx+c*(R+16),y=cy+s*(R+16)+(s>.5?14:s<-.5?-6:5),an=Math.abs(c)<.2?'middle':c>0?'start':'end';
    return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${an}" font-size="13" class="dxr-rl${hi(i)?' is-hi':''}">${SN[i]} <tspan class="dxr-rv" font-size="17">${p.s[i]}</tspan></text>`};
  const aria=`種族値のレーダー（0から255の共通の目盛り）。${SN.map((n,i)=>n+p.s[i]).join('、')}。合計${p.bst}`;
  return `<figure class="dxr-fig dxr-radar"><svg viewBox="0 0 340 270" role="img" aria-label="${esc(aria)}">
    ${[255,200,150,100,50].map(ring).join('')}${A.map((_,k)=>`<line x1="${cx}" y1="${cy}" x2="${pt(k,255)[0]}" y2="${pt(k,255)[1]}" class="dxr-ax"/>`).join('')}
    <polygon points="${O.map((i,k)=>pt(k,p.s[i]).join(',')).join(' ')}" class="dxr-poly"/>
    ${O.map((i,k)=>lab(k,i)).join('')}</svg>
    <dl class="dxr-nums">${SN.map((n,i)=>`<div class="${hi(i)?'is-hi':''}"><dt>${n}</dt><dd>${p.s[i]}</dd></div>`).join('')}</dl>
    <figcaption>種族値（いちばん外の線が255。すべてのポケモンで同じ目盛り）。合計<b>${p.bst}</b>・最速の素早さ<b>${maxSpe(p)}</b>。色の濃い能力は、メガシンカの姿も入れた${RANKP.length}匹の中で上位25%以内。</figcaption></figure>`;
}
/* マリルリなど：ちからもち（ヨガパワー）の前後。攻撃の実数値の比べ（最終ダメージではない） */
function dxPowerHTML(p,k){
  const sp=[0,32,0,0,0,0],nu=calcStats(p,sp,-1,-1)[1],up=calcStats(p,sp,1,3)[1],M=240,w=v=>Math.min(100,v/M*100).toFixed(1);
  let eq=1;while(Math.floor((eq+32+20)*1.1)<up*2&&eq<255)eq++;
  const an=ABN[k]||k;
  const row=(t,a,b)=>`<div class="dxp-r"><p class="dxp-t">${t}</p>
    <div class="dxp-b"><span class="dxp-l">${esc(an)}なし</span><span class="dxp-tr"><i style="width:${w(a)}%" class="dxp-f0"></i></span><b>${a}</b></div>
    <div class="dxp-b"><span class="dxp-l">${esc(an)}あり</span><span class="dxp-tr"><i style="width:${w(b)}%" class="dxp-f1"></i></span><b>${b}</b></div></div>`;
  return `<figure class="dxr-fig dxp" role="group" aria-label="${esc(`${an}の前後の攻撃の実数値。攻撃が上がる性格で${up}から${up*2}、性格の補正なしで${nu}から${nu*2}`)}">
    ${row('攻撃が上がる性格・攻撃の能力ポイント32',up,up*2)}${row('性格の補正なし・攻撃の能力ポイント32',nu,nu*2)}
    <figcaption>レベル50の攻撃の実数値（棒の目盛りは0〜${M}で共通）。攻撃種族値は${p.s[1]}でも、${esc(an)}で${up*2}になります。これは攻撃種族値${eq}のポケモンを同じ条件で育てた値と同じくらいです。<b>攻撃の補正で、最終ダメージではありません。</b>特性を${esc(an)}にした型だけです。</figcaption></figure>`;
}
/* ペリッパーなど：天気の関係図。だれに効くか（味方・相手）と、効かなくなる条件をいっしょに書く */
const DX_WXFXL={rain:[['みず技の威力','1.5倍'],['ほのお技の威力','半分'],['すいすいの素早さ','2倍','特性すいすいのポケモン'],['ぼうふう・かみなり','必ず当たる'],['ウェザーボール','みずタイプ・威力2倍']],
  sun:[['ほのお技の威力','1.5倍'],['みず技の威力','半分'],['ようりょくその素早さ','2倍','特性ようりょくそのポケモン']],
  sand:[['いわタイプの特防','1.5倍'],['いわ・じめん・はがね以外','毎ターン少しダメージ']],snow:[['こおりタイプの防御','1.5倍']]};
function dxWeatherHTML(p,k){
  const w=WSET[k],wn=GM_WN[w],many=dxAbs(p).length>1,L=DX_WXFXL[w]||[];
  const blk=['cloud-nine','air-lock'].filter(x=>ABN[x]).map(x=>ABN[x]).join('・');
  return `<figure class="dxr-fig dxw" role="group" aria-label="${esc(`${p.n}の特性${ABN[k]}で${wn}になり、味方にも相手にも効く`)}">
    <div class="dxw-flow">
      <div class="dxw-n dxw-src"><b>${esc(p.n)}</b><span>特性 ${dxAbA(k)}${many?'を選んだとき':''}</span></div>
      <div class="dxw-ar" aria-hidden="true"><span>場に出ると</span></div>
      <div class="dxw-n dxw-wx"><b>${wn}</b><span>場の全員に効く</span></div>
    </div>
    <ul class="dxw-fx">${L.map(([t,v,note])=>`<li><span class="dxw-t">${t}${note?`<small>${note}</small>`:''}</span><b class="dxw-v">${v}</b><span class="dxw-who"><i>味方</i><i class="is-op">相手にも</i></span></li>`).join('')}</ul>
    <figcaption>${wn}が終わるとき：数ターンたったとき・相手がほかの天気にしたとき。${blk?`${blk}のポケモンが場にいる間は効果がありません。`:''}相手のポケモンにも同じように効くので、相手のパーティも見て使います。</figcaption></figure>`;
}
function dxHeroHTML(p){
  const abs=dxAbs(p),wx=abs.find(k=>WSET[k]),hp=abs.find(k=>k==='huge-power'||k==='pure-power');
  return wx?dxWeatherHTML(p,wx):hp?dxPowerHTML(p,hp):dxRadarHTML(p);
}
/* ---- 戦い方（1〜2文）と、戦い方の選択肢（条件つき） ---- */
function dxPlan(p){
  const abs=dxAbs(p),wx=abs.find(k=>WSET[k]),hp=abs.find(k=>k==='huge-power'||k==='pure-power'),many=abs.length>1;
  if(wx)return `${many?`特性を${dxAbA(wx)}にすると、`:`特性${dxAbA(wx)}で、`}場に出るだけで${GM_WN[WSET[wx]]}になります。${GM_WN[WSET[wx]]}で強くなる味方と組んで、場を整えるのが仕事です。`;
  if(hp)return `${many?`特性を${dxAbA(hp)}にすると、`:`特性${dxAbA(hp)}で、`}攻撃の実数値が2倍になります。種族値の数字よりずっと高い火力で、${p.t.join('・')}のタイプ一致技を打ちます。`;
  const [,a,,c,,s]=p.s,fast=dxFast(p);
  return `${a>=c?'攻撃':'特攻'}${Math.max(a,c)}${fast?`と素早さ${s}`:''}を生かし、${p.t.join('・')}のタイプ一致技を${fast?'多くの相手より先に':''}打ちます。`;
}
const DX_TAC={
  swordsdance:['つるぎのまいで攻撃を2段階上げてから攻める','積むために1ターン使う。交代・状態異常で止められることがある'],
  dragondance:['りゅうのまいで攻撃と素早さを上げてから攻める','積むために1ターン使う'],
  bellydrum:['はらだいこで攻撃を最大まで上げて一気に攻める','HPを半分使う。HPが半分以下だと使えない'],
  stealthrock:['ステルスロックで、交代のたびに相手を削る','1回まくと、相手が出てくるたびに効く'],
  aquajet:['アクアジェット（先制技）でとどめ','威力は低い。削れた相手を先に倒すとき'],
  tailwind:['おいかぜで味方の素早さを2倍に','数ターンだけ。トリックルームの中では逆効果'],
  uturn:['とんぼがえりで、攻撃しながら有利な味方に交代','相手より遅いと、先に攻撃を受けてから交代する'],
  wideguard:['ワイドガードで、相手の範囲技から味方を守る','ダブル用。1匹だけを狙う技は防げない'],
  hurricane:['雨の中でぼうふうを必ず当てる','雨でないと命中は70%']
};
function dxTactics(p,g,f){
  const rec=dxRec(p,g,f),inRec=new Set(dxMvIds(rec)),out=[];
  if(dxFast(p))out.push({t:`素早さ${p.s[5]}（最速${maxSpe(p)}）で上から攻める`,c:'スカーフ・先制技・おいかぜの相手には先を取られる',in:true});
  Object.keys(DX_TAC).forEach(k=>{const id=dxIdOf(p,k);if(id==null)return;if(k==='hurricane'&&!dxAbs(p).some(a=>WSET[a]==='rain'))return;
    out.push({t:DX_TAC[k][0],c:DX_TAC[k][1],in:inRec.has(id)})});
  return out.sort((a,b)=>b.in-a.in).slice(0,4);
}
/* ---- 受けるとき（弱点・注意） ---- */
function dxDefHTML(p){
  const D=monDef(p),grp=(fn,l,c)=>{const a=D.filter(x=>fn(x.m));return a.length?`<div class="dxr-dr dxr-${c}"><span class="dxr-dl">${l}</span><span class="dxr-dc">${a.map(x=>chip(x.t)+(x.by?`<small class="dxr-by">${esc(ABN[x.by]||x.by)}</small>`:'')).join('')}</span></div>`:''};
  const maybe=D.filter(x=>x.maybeBy);
  return `${grp(m=>m>=4,'×4','w4')}${grp(m=>m>=2&&m<4,'×2','w2')}${grp(m=>m>0&&m<1,'半分以下','r')}${grp(m=>m===0,'効かない','i')}
    ${maybe.length?`<p class="dxr-fn">特性しだい：${maybe.map(x=>`${esc(ABN[x.maybeBy]||x.maybeBy)}なら${esc(x.t)}${x.maybe===0?'が効かない':x.maybe<x.base?'が半分':'が増える'}`).join('、')}。</p>`:''}`;
}
function dxCautions(p){
  const abs=dxAbs(p),c=[],wx=abs.find(k=>WSET[k]),hp=abs.find(k=>k==='huge-power'||k==='pure-power');
  if(wx&&abs.length>1)c.push(`特性が${abs.filter(k=>k!==wx).map(k=>ABN[k]||k).join('・')}の型では${GM_WN[WSET[wx]]}になりません。`);
  if(hp&&abs.length>1)c.push(`特性が${abs.filter(k=>k!==hp).map(k=>ABN[k]||k).join('・')}の型では、攻撃は2倍になりません。`);
  const ms=typeof megasOf==='function'?megasOf(p.no):[];
  if(ms.length)c.push(`${ms.map(m=>formInfo(m).tag||'メガ').join('・')}は別の姿です。タイプ・特性・種族値が変わるので、上の切りかえでそれぞれのページを見てください。`);
  return c;
}
/* ---- 能力の位置（くわしい根拠の中） ---- */
function dxStatsHTML(p){
  const N=RANKP.length;
  return `<ul class="dxr-sts">${[0,1,2,3,4,5].map(i=>{const v=p.s[i],r=p.rank[i],beat=Math.round((N-r)/(N-1)*100),top=dxTop(r),lv=top<=15?'hi':top<=40?'mid':top<=70?'lo':'vlo';
    return `<li class="dxr-st dxr-lv-${lv}" aria-label="${esc(`${SN[i]} ${v}、${N}匹中${r}位（${dxPos(r)}）`)}"><span class="dxr-sn" aria-hidden="true">${SN[i]}</span><b class="dxr-sv" aria-hidden="true">${v}</b>
      <span class="dxr-tr" aria-hidden="true"><i class="dxr-f" style="--w:${Math.max(2,beat)}%"></i><i class="dxr-mid"></i></span><span class="dxr-tp" aria-hidden="true">${dxPos(r)}</span></li>`}).join('')}</ul>
    <p class="dxr-fn">棒は、そのポケモンより種族値が低い匹の割合（点線が真ん中）。メガシンカの姿も入れた${N}匹の中で比べています。</p>`;
}
/* ---- 対戦の形式とレギュレーション（タブの上・全タブ共通、§3・§4） ---- */
function dxFmtHTML(p){
  const f=DPF||FMT,r=typeof bgReg==='function'?bgReg(p):null;
  return `<div class="dxf" role="group" aria-label="対戦の形式とレギュレーション">
    <div class="dxf-seg">${[['single','シングル'],['double','ダブル']].map(([k,l])=>`<button type="button" data-dxf="${k}" aria-pressed="${k===f}">${l}</button>`).join('')}</div>
    ${r?`<span class="dxf-reg bg-reg-${r.st}" title="${esc(r.t)}">${esc(r.s)}</span>`:''}</div>`;
}
/* ---- 概要タブ（見本の3匹） ---- */
function dxOverviewHTML(p,g,rest){
  const f=DPF||FMT,tags=dxTags(p,g,f),tac=dxTactics(p,g,f),cau=dxCautions(p);
  return `<div class="dxo">
    <section class="dxo-id" aria-labelledby="dxo-h"><h2 class="dxo-h" id="dxo-h">${esc(DX_HEAD[p.no]||'')}</h2>
      <p class="dxo-plan">${dxPlan(p)}</p>
      <ul class="dxo-tags" aria-label="役割">${tags.map(x=>`<li class="${x.main?'is-main':'is-sub'}" title="${esc(x.why)}">${esc(x.t)}<span class="dxo-sr">（${x.main?'根拠：':'覚える技から：'}${esc(x.why)}）</span></li>`).join('')}</ul>
      <p class="dxo-tl"><span class="is-main">塗り</span>特性・おすすめの型から <span class="is-sub">枠だけ</span>覚える技から（型には入っていない）</p></section>
    <section class="dxo-sec dxo-hero" aria-label="主役の図">${dxHeroHTML(p)}</section>
    ${tac.length?`<section class="dxo-sec" aria-labelledby="dxo-th"><h3 class="dxo-st" id="dxo-th">戦い方の選択肢</h3><ul class="dxo-tac">${tac.map(x=>`<li><p class="dxo-tt">${typeof jaWrapHTML==="function"&&DX_HD?jaWrapHTML(x.t):esc(x.t)}${x.in?'<span class="dxo-in">おすすめの型</span>':''}</p><p class="dxo-tc">${esc(x.c)}</p></li>`).join('')}</ul></section>`:''}
    <section class="dxo-sec" aria-labelledby="dxo-wh"><h3 class="dxo-st" id="dxo-wh">弱点と注意</h3>${dxDefHTML(p)}
      ${cau.length?`<ul class="dxo-cau">${cau.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:''}<p class="dxr-fn">タイプ相性だけの倍率です（特性で必ず変わる分は入れています）。持ち物・技・天気での変化は「相性」タブと計算で確かめられます。</p></section>
    <section class="dxo-sec" aria-labelledby="dxo-gh"><h3 class="dxo-st" id="dxo-gh">育成・計算・対策へ</h3>
      <div id="bg-peek" class="bg-peek-w"></div>
      <div class="dxo-go">
        <button type="button" class="btn btn-p" data-dxcalc>おすすめの型で計算</button>
        <button type="button" class="btn btn-s" data-dpgo="4">型・育成</button>
        <button type="button" class="btn btn-s" data-dpgo="2">相性</button>
        <button type="button" class="btn btn-s" data-dpgo="5">対策</button></div></section>
    <details class="dxo-sec dxo-ev"><summary>くわしい根拠（能力の位置・特性・技）</summary>
      <h3 class="dxo-st">能力の位置</h3>${dxStatsHTML(p)}
      <div class="dxo-rest">${rest||''}</div>
      <p class="dxr-fn">この概要は、当サイトのデータ（種族値・タイプ相性・特性・覚える技・型）と計算の決まりから作っています。</p></details>
  </div>`;
}
/* 概要を作り直す（09-pokemon.js が入れる。型・育成タブの中の形式の切りかえから呼ぶ） */
let DX_OV=null;
function dxFmtSync(){const f=DPF||FMT;document.querySelectorAll('[data-dxf]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.dxf===f)))}
/* 形式の切りかえ（全タブ共通）と「おすすめの型で計算」。detail()（09-pokemon.js）から呼ぶ。redraw＝開いているタブを作り直す */
function dxBind(p,getG,redraw){
  const root=document.getElementById('view');if(!root)return;
  root.querySelectorAll('[data-dxf]').forEach(b=>b.onclick=()=>{if(DPF===b.dataset.dxf)return;DPF=b.dataset.dxf;dxFmtSync();redraw()});
}
function dxCalcBind(el,p,g){
  el.querySelectorAll('[data-dxcalc]').forEach(c=>c.onclick=()=>{const f=DPF||FMT,L=bgEntries(p,g,f),e=L.find(x=>x.kind==='mine')||L.find(x=>x.rec)||L[0];if(e)bgToCalc(p,e,f,L.indexOf(e));else toast('この形式の型がまだありません')});
}
/* 6つのタブ：文字を大きくして入りきらないときは横に送れるようにし、選んだタブを見える所へ（仕様 §4・§6）。全部の図鑑のページで */
function dxSegFit(){
  const seg=document.getElementById('seg');if(!seg||!seg.classList.contains('dp-seg'))return;
  const fit=()=>{if(!seg.isConnected)return;seg.classList.remove('dp-seg-scr');const over=seg.scrollWidth>seg.clientWidth+1;seg.classList.toggle('dp-seg-scr',over);
    if(over){const b=seg.querySelector('[aria-selected="true"]');if(b)seg.scrollLeft=Math.max(0,b.offsetLeft-(seg.clientWidth-b.offsetWidth)/2)}};
  fit();if(typeof ResizeObserver==='function'){const ro=new ResizeObserver(fit);ro.observe(seg)}
  seg.addEventListener('click',()=>setTimeout(fit,0));
}
