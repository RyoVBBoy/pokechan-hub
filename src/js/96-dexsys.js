/* ===================== 図鑑のページ：Game Kid/s のデザインシステムで作る案（?dxdir=s、2026/12/05・別のブランチだけ・依頼主の確認前） =====================
   依頼主「Mission: World-Class Product Design」。docs/design-system/ にくわしい決まり。
   ・ポケモンの「役わり」でページの組み立てを変える（同じ箱に押しこまない）：
       attacker 攻める役 … 強み・弱み → 型 → 持ち物の選び方（比べる）→ よく使われた相手との1対1 → 素早さ
       setup    積んで勝つ役 … 強み・弱み → 型 → 積んだあとの数字（計算の画面へ +N のまま）→ 1対1 → 素早さ
       weather  天気を作る役 … 強み・弱み → 型 → だれと組むか（天気で得をする仲間）→ 倍率 → 素早さ → 1対1（参考）
       メガシンカの姿 … 選び方は「どの姿にするか」の比べ
   ・どの主張にも「根拠の種類」の札（dsEv）：f 事実（ゲームのデータ）／p 過去の集計（前のレギュレーションM‑C）／b 組み立てた型／s 計算（条件つき）
   ・使用率の順位は上に出さない（前のレギュレーションの数字なので、下の「過去の使用データ」に）
   ・新しいダメージ計算・判定は作らない：dxuModel（96-dexuse.js＝mvpSet・kdApplySp・mvpOpps・dgMatch）・monDef・SETUP_FX・ABDS・ITEM_GUIDE・DX_WXFXL。
     数字の言いかえ（ちからもち×2・+6＝4倍・はらだいこでHPが半分）はゲームの決まりで、計算の画面でも同じになる（tests/dexsys.mjs）。
   ・計算の画面へは、画面に出した型そのもの（dxuCalcX）。積んだあと・持ち物をかえた型は、そのことを名前に書いて送る。 */
const dxsOn=p=>!!p&&DX_DIR==='s'&&dxRefOn(p);
const DS_EV={f:['事実','ゲームのデータ（タイプ・種族値・特性・技・持ち物の効果）から分かること'],p:['過去の集計','Pokémon Showdown の集計（前のレギュレーションM‑C・2026年10月）。いまのルールの数字ではありません'],
  b:['組み立てた型','集計の項目ごとの1位、または当サイトの計算で組み立てた型。実際の1人の型とは限りません'],s:['計算（条件つき）','レベル50・1対1・HP満タンなどの前提で計算した結果']};
const dsEv=(k,o={})=>`<span class="ds-ev" data-ev="${k}"${o.t?'':` title="${esc(DS_EV[k][1])}"`}><i aria-hidden="true"></i>${esc(DS_EV[k][0])}</span>`;
const dsH=(id,t,evs,o={})=>`<div class="ds-hh"><h2 class="du-h" id="${id}-h">${esc(t)}</h2>${evs&&evs.length?`<span class="ds-evs">${evs.map(k=>dsEv(k)).join('')}</span>`:''}</div>${o.lead?`<p class="du-lead">${o.lead}</p>`:''}`;
const DS_TY=k=>k===1?'物理':'特殊';
/* 型の攻め方（攻撃技の多い方）。変化技だけなら null */
function dsSide(sv){const c=(sv&&sv.mv||[]).map(x=>x&&mvInfo(x.id)).filter(i=>i&&i.pow>0&&i.cls!==2);if(!c.length)return null;const ph=c.filter(i=>i.cls===0).length;return ph>=c.length-ph?1:3}
/* 積み技：SETUP_FX（86-setup.js、Showdown の champions mod から写した上がり方） */
function dsSetup(sv){
  for(const x of sv&&sv.mv||[]){if(!x)continue;const f=typeof SETUP_FX!=='undefined'&&SETUP_FX[x.id];if(!f)continue;
    if(f.max)return{id:x.id,n:mName(x.id),k:f.max,st:6,note:f.note||''};
    const k=['atk','spa'].find(s=>(f.b||{})[s]>0);if(k)return{id:x.id,n:mName(x.id),k,st:f.b[k],note:f.note||''}}
  return null;
}
const DS_STK={atk:1,spa:3};
const dsMul=s=>s>=0?(2+s)/2:2/(2-s);
/* 役わり。天気を作る特性＞積み技＞攻める */
function dsArch(M){
  const sv=M.sv;if(!sv)return{k:'none'};const ab=sv.ab&&sv.ab.k;
  if(ab&&WSET[ab])return{k:'weather',w:WSET[ab],ab};
  const su=dsSetup(sv);if(su&&dsSide(sv)===DS_STK[su.k])return{k:'setup',su,ab};
  return{k:'attacker',side:dsSide(sv)||1,ab};
}
const DS_ARCHN={weather:w=>`天気を作る役（${GM_WN[w]}）`,setup:()=>'積んで勝つ役',attacker:s=>`${DS_TY(s)}で攻める役`};
/* ---- ① 強み・弱み（ここがページの主役。どれも根拠の種類を付け、くわしい場所へ） ---- */
/* 日本語の改行（タグ入りの文）：jaWrapHTML と同じ決まりで、文字の部分にだけ <wbr> を入れる */
function dsJw(h){const hira=c=>c>='ぁ'&&c<='ゟ';let q='',out='';
  for(const seg of String(h).split(/(<[^>]+>)/)){if(!seg)continue;if(seg[0]==='<'){out+=seg;continue}
    let t=seg.replace(/&[a-z#0-9]+;/gi,'\u0001'),ents=seg.match(/&[a-z#0-9]+;/gi)||[],k=0,o='';
    for(const c of t){if(q&&((hira(q)&&!hira(c)&&!/[\s、。，．！？!?・…ー）」』】)]/.test(c))||/[、。，！？!?]/.test(q)))o+='<wbr>';o+=c==='\u0001'?ents[k++]:c;q=c}
    out+=o}
  return `<span class="jwrap">${out}</span>`}
function dsPoints(M,A,o){
  const {p}=M,q=M.form||p,D=monDef(q),S=[],W=[],sv=M.sv,ab=A.ab,prioMv=(sv.mv||[]).find(x=>x&&(mvInfo(x.id)||{}).pri>0&&(mvInfo(x.id)||{}).pow>0);
  const abTxt=ab&&ABDS[ab]?[`<b>${esc(ABN[ab]||ab)}</b>`,ABDS[ab]]:null;
  if(A.k==='weather'){const L=DX_WXFXL[A.w]||[];
    S.push({t:`場に出ると<b>${esc(GM_WN[A.w])}</b>になる`,d:`特性${ABN[ab]}。${L.slice(0,2).map(([a,b])=>`${a}${b}`).join('・')}`,ev:'f',h:'#ds-dec'});
    const g=L.find(x=>x[2]);if(g){const m=/^(.+)の素早さ$/.exec(g[0]);S.push({t:m?`${esc(m[1])}を持つ味方は、素早さが<b>${esc(g[1])}</b>`:`${esc(g[2])}は<b>${esc(g[1])}</b>`,d:m?`${g[2]}。天気で得をする仲間は下に`:`${g[0]}。天気で得をする仲間は下に`,ev:'f',h:'#ds-dec'})}
    const it=sv.it&&sv.it.k;if(it&&ITEM_GUIDE[it]&&ITEM_GUIDE[it].cat==='場づくり')S.push({t:`<b>${esc(ITEMN[it]||it)}</b>で${esc(GM_WN[A.w])}が長く続く`,d:ITEM_GUIDE[it].fx,ev:'f',h:'#ds-build'})}
  if(A.k==='setup'){
    if(ab==='huge-power'||ab==='pure-power')S.push({t:`攻撃が<b>2倍</b>`,d:`特性${ABN[ab]}。攻撃の種族値は${q.s[1]}でも、計算では実数値が2倍`,ev:'f',h:'#ds-dec'});
    S.push({t:`<b>${esc(A.su.n)}</b>で${esc(SN[DS_STK[A.su.k]])}が${A.su.st>=6?'最大（+6）':'+'+A.su.st}`,d:`1回で${SN[DS_STK[A.su.k]]}が${dsMul(A.su.st)}倍。${A.su.note?A.su.note.replace('（計算に入れない）',''):''}`,ev:'f',h:'#ds-dec'})}
  if(A.k==='attacker'){const k=A.side;
    S.push({t:`${esc(SN[k])} <b>${q.s[k]}</b>・素早さ <b>${q.s[5]}</b>`,d:'種族値（どのポケモンも同じ目盛り）',ev:'f',h:'#du-st'})}
  if(prioMv&&A.k!=='weather')S.push({t:`<b>${esc(mName(prioMv.id))}</b>で先に動ける`,d:`優先度+${mvInfo(prioMv.id).pri}。素早さに関係なく先に攻撃する`,ev:'f',h:'#ds-build'});
  if(abTxt&&A.k==='attacker')S.push({t:`特性${abTxt[0]}`,d:abTxt[1],ev:'f',h:'#ds-build'});
  const imm=D.filter(x=>x.m===0);if(imm.length)S.push({t:`<b>${imm.map(x=>esc(x.t)).join('・')}</b>の技が効かない`,d:imm.map(x=>x.by?`特性${ABN[x.by]||x.by}`:`${q.t.join('・')}タイプ`).join('・'),ev:'f',h:'#du-def'});
  /* 弱み */
  const w4=D.filter(x=>x.m>=4),w2=D.filter(x=>x.m>=2&&x.m<4);
  if(w4.length)W.push({t:`<b>${w4.map(x=>esc(x.t)).join('・')}</b>の技が4倍`,d:`${q.t.join('・')}タイプ`,ev:'f',h:'#du-def'});
  if(A.k==='setup'&&A.su.id===187)W.push({t:`${esc(A.su.n)}で<b>HPが半分</b>になる`,d:'使ったあとは、少しのダメージでも倒れやすい',ev:'f',h:'#ds-dec'});
  const fast=M.mu.filter(x=>x.ospe>M.spe).length;
  if(M.mu.length&&fast>=Math.ceil(M.mu.length*.6))W.push({t:`よく使われた${M.mu.length}匹のうち<b>${fast}匹</b>が先に動く`,d:`この型の素早さ${M.spe}（種族値${q.s[5]}）`,ev:'s',h:'#du-spd'});
  if(w2.length)W.push({t:`<b>${w2.map(x=>esc(x.t)).join('・')}</b>の技が2倍`,d:`${q.t.join('・')}タイプ`,ev:'f',h:'#du-def'});
  const cau=dxCautions(p).filter(t=>!/別の姿です/.test(t));if(cau.length)W.push({t:esc(cau[0]),d:'特性の選び方',ev:'f',h:'#ds-build'});
  return o&&o.all?{S,W}:{S:S.slice(0,3),W:W.slice(0,3)};/* 案V（96-dexv.js）は全部を受けとって自分で選ぶ */
}
function dsHeadline(M,A){
  const q=M.form||M.p;
  if(A.k==='weather')return `場に出るだけで${GM_WN[A.w]}にして、味方を強くする。`;
  if(A.k==='setup')return (A.ab==='huge-power'||A.ab==='pure-power')?`攻撃は2倍。${A.su.n}で、一気に勝負を決める。`:`${A.su.n}で${SN[DS_STK[A.su.k]]}を上げて、一気に勝負を決める。`;
  if(A.k==='attacker')return q.s[5]>=100?`${SN[A.side]}と素早さで、先に動いて大きく削る。`:`高い${SN[A.side]}で、重い一撃を入れる。`;
  return '';
}
function dsHeroHTML(M,A){
  const {p}=M,q=M.form||p,P=dsPoints(M,A),role=bgRoleName(M.sv,bgTy(p,M.sv));
  const li=(x,k)=>`<li><a href="${x.h}" data-dujump><span class="ds-mk ds-mk-${k}" aria-hidden="true"></span><span class="ds-pt"><span class="ds-ptt">${dsJw(x.t)}</span><small>${esc(x.d)} ${dsEv(x.ev)}</small></span></a></li>`;
  return `<section class="ds-hero" id="ds-hero" aria-labelledby="ds-hero-h" style="--ty1:${COL[q.t[0]]};--ty2:${COL[q.t[1]||q.t[0]]}">
    <p class="ds-role"><span class="ds-hex" aria-hidden="true"></span>${esc(DS_ARCHN[A.k](A.k==='weather'?A.w:A.side))}</p>
    <h2 class="ds-head" id="ds-hero-h">${jaWrapHTML(dsHeadline(M,A))}</h2>
    <p class="ds-basis">この型で見たとき：<a href="#ds-build" data-dujump>${esc(role)}</a>${dsEv(M.src.k==='data'?'p':'b')}</p>
    <div class="ds-sw"><div><h3 class="ds-swh"><span class="ds-mk ds-mk-g" aria-hidden="true"></span>強み</h3><ul class="ds-pl">${P.S.map(x=>li(x,'g')).join('')}</ul></div>
      <div><h3 class="ds-swh"><span class="ds-mk ds-mk-b" aria-hidden="true"></span>気をつけること</h3><ul class="ds-pl">${P.W.map(x=>li(x,'b')).join('')||'<li class="ds-none">大きな弱点は見つかりませんでした</li>'}</ul></div></div>
  </section>`;
}
/* ---- ② 型（主役のカード）：96-dexuse.js の dxuBuildHTML をそのまま使い、根拠の札と「積んだあとで計算」を足す ---- */
function dsBuildHTML(M,A){
  let h=dxuBuildHTML(M).replace('<section class="du-build" id="du-build"','<section class="du-build" id="ds-build"');
  const ev=M.src.k==='data'?`${dsEv('b')}${dsEv('p')}`:dsEv('b');
  h=h.replace(/(<p class="du-eye">)([^<]*)(<\/p>)/,`<div class="ds-bt-row">$1$2$3<span class="ds-evs">${ev}</span></div>`);
  if(A.k==='setup'){const lab=`${A.su.n}のあと（${SN[DS_STK[A.su.k]]}+${A.su.st}）で計算する`;
    h=h.replace('<div class="du-links">',`<button type="button" class="du-btn2 ds-btn2" data-dscalc="setup">${esc(lab)}</button><div class="du-links">`)}
  return h;
}
/* ---- ③ 役わりごとの「決めること」 ---- */
function dsFasterTxt(M,spe){const f=M.mu.filter(x=>x.ospe>spe).length,t=M.mu.filter(x=>x.ospe===spe).length;return{f,t,s:M.mu.length-f-t}}
function dsItemDec(M){
  const row=M.row;if(!row||M.p.base)return '';const L=row.it.filter(([k,v])=>v>=10&&ITEM_GUIDE[k]).slice(0,2);if(L.length<2)return '';
  const cur=M.sv.it&&M.sv.it.k,col=([k,v])=>{const sp=k==='choicescarf'?Math.floor(M.spe*1.5):M.spe,o=dsFasterTxt(M,sp);
    return{k,v,n:ITEMN[k]||k,fx:ITEM_GUIDE[k].fx,sp,o}};
  const C=L.map(col);
  const cell=(f)=>C.map(c=>`<td>${f(c)}</td>`).join('');
  return `<section class="ds-dec" id="ds-dec" aria-labelledby="ds-dec-h">
    ${dsH('ds-dec','持ち物をどちらにするか',['p','f','s'],{lead:`過去の集計で多かった2つを、同じ性格・能力ポイントのまま比べています。`})}
    <div class="ds-cmpw"><table class="ds-cmp"><caption class="ds-sr">持ち物の比べ</caption>
      <thead><tr><th scope="col"><span class="ds-sr">項目</span></th>${C.map(c=>`<th scope="col">${jaWrapHTML(c.n)}${c.k===cur?'<small>上の型</small>':''}</th>`).join('')}</tr></thead>
      <tbody>
        <tr><th scope="row">使った人${dsEv('p')}</th>${cell(c=>`<b class="ds-num">${dxuPct(c.v)}</b>`)}</tr>
        <tr><th scope="row">効果${dsEv('f')}</th>${cell(c=>jaWrapHTML(c.fx))}</tr>
        <tr><th scope="row">素早さ${dsEv('f')}</th>${cell(c=>`<b class="ds-num">${c.sp}</b>`)}</tr>
        <tr><th scope="row">先に動かれる相手${dsEv('s')}</th>${cell(c=>`<b class="ds-num">${c.o.f}</b>匹<small>／よく使われた${M.mu.length}匹${c.o.t?`（同じ速さ${c.o.t}匹）`:''}</small>`)}</tr>
        <tr><th scope="row"><span class="ds-sr">計算</span></th>${cell(c=>`<button type="button" class="du-btn3" data-dscalc="item:${esc(c.k)}">${c.k===cur?'この型で計算':'この持ち物で計算'}</button>`)}</tr>
      </tbody></table></div>
    <p class="du-fn">相手の素早さは、相手の持ち物（スカーフなど）を入れていない値です。</p>
  </section>`;
}
function dsSetupDec(M,A){
  const q=M.form||M.p,k=DS_STK[A.su.k],st=M.st,hp=A.ab==='huge-power'||A.ab==='pure-power',mul=dsMul(A.su.st);
  const base=st[k],two=hp&&k===1?base*2:base,after=Math.floor(two*mul);
  const drum=A.su.id===187;const prio=(M.sv.mv||[]).find(x=>x&&(mvInfo(x.id)||{}).pri>0&&(mvInfo(x.id)||{}).pow>0);
  const o=dsFasterTxt(M,M.spe);
  const step=(v,l)=>`<li><b class="ds-num">${v}</b><small>${esc(l)}</small></li>`;
  return `<section class="ds-dec" id="ds-dec" aria-labelledby="ds-dec-h">
    ${dsH('ds-dec',`${A.su.n}のあと、どうなるか`,['f','s'])}
    <ol class="ds-flow" aria-label="${esc(SN[k])}の実数値の変わり方">${step(base,`${SN[k]}の実数値（この型）`)}${hp&&k===1?step(two,`${ABN[A.ab]}で2倍`):''}${step(after,`${A.su.n}で${A.su.st>=6?'+6（4倍）':'+'+A.su.st+'（'+mul+'倍）'}`)}</ol>
    ${drum?`<ol class="ds-flow ds-flow-hp" aria-label="HPの変わり方">${step(st[0],'HP（この型）')}${step(st[0]-Math.floor(st[0]/2),`${A.su.n}で最大HPの半分を払う`)}</ol>`:''}
    <dl class="ds-kv">
      <div><dt>素早さ${dsEv('s')}</dt><dd>この型は<b class="ds-num">${M.spe}</b>。よく使われた${M.mu.length}匹のうち<b class="ds-num">${o.f}</b>匹が先に動きます${o.t?`（同じ速さ${o.t}匹）`:''}。</dd></div>
      ${prio?`<div><dt>先に動く手段${dsEv('f')}</dt><dd><b>${esc(mName(prio.id))}</b>は優先度+${mvInfo(prio.id).pri}。素早さに関係なく先に攻撃できます。</dd></div>`:''}
    </dl>
    <button type="button" class="du-btn ds-btnw" data-dscalc="setup">${SVG(DXU_IC.calc,18)}${esc(A.su.n)}のあと（${esc(SN[k])}+${A.su.st}）で計算する</button>
    <p class="du-fn">計算の画面では、相手を選ぶと${esc(A.su.n)}のあとのダメージが分かります。HPを払ったことは計算の画面に入れていません。</p>
  </section>`;
}
function dsWxDec(M,A){
  const w=A.w,gain=(typeof WX_GAIN!=='undefined'&&WX_GAIN[w])||[],FX=DX_WXFXL[w]||[];
  const abOf=q=>q.base?[q.ab]:(ABD[q.no]||[]).map(a=>a[0]);
  const why=q=>{const r=[];const a=abOf(q).find(k=>gain.includes(k));if(a)r.push(`${ABN[a]||a}：${ABDS[a]||''}`);
    if(w==='rain'&&q.t.includes('みず'))r.push('みずタイプ：みず技が1.5倍');if(w==='sun'&&q.t.includes('ほのお'))r.push('ほのおタイプ：ほのお技が1.5倍');return r};
  const tm=(M.row&&M.row.tm||[]).map(([id,v])=>{const no=typeof kdIdNo==='function'?kdIdNo(M.f,id):null;return no&&byNo[no]?{q:byNo[no],v}:null}).filter(Boolean).slice(0,6);
  const legal=q=>{const r=bgReg(q);return r&&r.st==='ok'};
  const ros=P.filter(q=>!q.mega&&abOf(q).some(k=>gain.includes(k))&&legal(q)).concat(typeof MEGAP!=='undefined'?MEGAP.filter(q=>gain.includes(q.ab)&&legal(byNo[q.base]||q)):[]);
  return `<section class="ds-dec" id="ds-dec" aria-labelledby="ds-dec-h">
    ${dsH('ds-dec',`だれと組むか`,['p','f'],{lead:`${esc(GM_WN[w])}の間に変わること（事実）と、${esc((M.form||M.p).n)}と一緒に使われた仲間（過去の集計）です。`})}
    <table class="ds-fx"><caption class="ds-sr">${esc(GM_WN[w])}の間に変わること</caption><tbody>${FX.map(([a,b,c])=>`<tr><th scope="row">${esc(a)}${c?`<small>${esc(c)}</small>`:''}</th><td><b>${esc(b)}</b></td></tr>`).join('')}</tbody></table>
    ${tm.length?`<h3 class="ds-h3">一緒に使われた仲間${dsEv('p')}</h3>
    <ul class="ds-mates">${tm.map(x=>{const r=why(x.q);return `<li><a href="#/p/${x.q.no}"><span class="du-mk" aria-hidden="true">${stamp(x.q)}</span><span class="ds-mn"><b>${esc(x.q.n)}</b>${r.length?`<small>${esc(r.join('・'))}</small>`:`<small class="ds-muted">${esc(GM_WN[w])}で変わる特性・タイプはない</small>`}</span><b class="ds-num">${dxuPct(x.v)}</b></a></li>`}).join('')}</ul>
    <p class="du-fn">このポケモンを使った人のうち、その仲間も入れていた人の割合です。</p>`:''}
    ${ros.length?`<h3 class="ds-h3">${esc(gain.map(k=>ABN[k]||k).join('・'))}を持てるポケモン${dsEv('f')}</h3>
    <ul class="ds-chips">${ros.slice(0,12).map(q=>`<li><a href="#/p/${q.no}">${esc(q.n)}</a></li>`).join('')}</ul>
    <p class="du-fn">いまのレギュレーション（${esc(MVP_CURRENT.reg)}）の参加一覧に載っているポケモンだけ。特性は姿ごとに違うので、その特性の型にしたときだけ効きます。</p>`:''}
  </section>`;
}
function dsFormDec(M){
  const F=M.forms;if(F.length<2)return '';
  const cell=f=>F.map(({q})=>`<td${q.no===M.p.no?' class="is-cur"':''}>${f(q)}</td>`).join('');
  const abOf=q=>q.base?ABN[q.ab]||q.ab:(ABD[q.no]||[]).map(a=>ABN[a[0]]||a[0]).join('・');
  return `<section class="ds-dec" id="ds-dec" aria-labelledby="ds-dec-h">
    ${dsH('ds-dec','どの姿にするか',['f','p'],{lead:'メガシンカの姿は、タイプ・特性・種族値が変わります。メガストーンを持たせた1匹だけがメガシンカできます。'})}
    <div class="ds-cmpw"><table class="ds-cmp ds-cmp3"><caption class="ds-sr">姿の比べ</caption>
      <thead><tr><th scope="col"><span class="ds-sr">項目</span></th>${F.map(({q})=>`<th scope="col">${q.no===M.p.no?esc(dxuFormName(q)):`<a href="#/p/${q.no}">${esc(dxuFormName(q))}</a>`}</th>`).join('')}</tr></thead>
      <tbody>
        <tr><th scope="row">タイプ${dsEv('f')}</th>${cell(q=>esc(q.t.join('・')))}</tr>
        <tr><th scope="row">特性${dsEv('f')}</th>${cell(q=>esc(abOf(q)))}</tr>
        ${[1,3,5].map(i=>`<tr><th scope="row">${SN[i]}${dsEv('f')}</th>${cell(q=>`<b class="ds-num">${q.s[i]}</b>`)}</tr>`).join('')}
        <tr><th scope="row">使用率${dsEv('p')}</th>${F.map(({q,r})=>`<td${q.no===M.p.no?' class="is-cur"':''}>${r?`<b class="ds-num">${dxuPct(r.usage)}</b><small>${r.rank}位</small>`:'<small>上位外</small>'}</td>`).join('')}</tr>
      </tbody></table></div>
  </section>`;
}
function dsDecHTML(M,A){
  if(M.p.base)return dsFormDec(M);
  if(A.k==='weather')return dsWxDec(M,A);
  if(A.k==='setup')return dsSetupDec(M,A);
  return dsItemDec(M)||dsFormDec(M);
}
/* ---- ④ 過去の使用データ（下の方。順位はいまのルールの強さではない） ---- */
function dsPastHTML(M){
  const {row,f}=M,R=mvpRows(f),n=R?R.rows.length:150;
  return `<section class="ds-past" id="ds-past" aria-labelledby="ds-past-h">
    ${dsH('ds-past','過去の使用データ',['p'],{lead:`前のレギュレーション（M‑C）の${esc(dxuFmtN(f))}・2026年10月の集計です。いまのルール（${esc(MVP_CURRENT.reg)}）で強いかどうかとは別の数字です。`})}
    <dl class="ds-kv ds-kv2">
      <div><dt>使用率</dt><dd>${row?`<b class="ds-num">${dxuPct(row.usage)}</b>（${row.rank}位／上位${n}匹）`:`上位${n}匹に入っていません`}</dd></div>
      ${M.forms.length>1?`<div><dt>ほかの姿</dt><dd>${M.forms.filter(({q})=>q.no!==M.p.no).map(({q,r})=>`${esc(dxuFormName(q))} ${r?`${dxuPct(r.usage)}（${r.rank}位）`:'上位外'}`).join('・')}</dd></div>`:''}
    </dl>
    ${row&&row.usage<1?'<p class="du-fn">使う人が少ないため、割合は少ない対戦から出た数字です。</p>':''}
  </section>`;
}
function dsSecMu(M,A){
  let h=dxuMuHTML(M);if(!h)return `<section class="du-mu" id="du-mu">${dsH('du-mu','よく使われた相手との1対1',['s'])}<p class="ds-empty">この形式の相手のデータがないため、計算していません。</p></section>`;
  const t=A.k==='weather'?'よく使われた相手との1対1（参考）':'よく使われた相手との1対1';
  return h.replace(/<h2 class="du-h" id="du-mu-h">[^<]*<\/h2>/,dsH('du-mu',t,['s','p']));
}
const dsSecSpd=M=>dxuSpdHTML(M).replace(/<h2 class="du-h" id="du-spd-h">[^<]*<\/h2>/,dsH('du-spd','素早さ',['f','s']));
const dsSecDef=M=>`<section class="du-def" id="du-def" aria-labelledby="du-def-h">${dsH('du-def','受けるダメージの倍率',['f'])}${dxDefHTML(M.form||M.p)}</section>`;
const dsSecSt=M=>dxuStatsHTML(M).replace(/<h2 class="du-h" id="du-st-h">[^<]*<\/h2>/,dsH('du-st','種族値',['f']));
const dsSecTm=M=>dxuTmHTML(M).replace(/<h2 class="du-h" id="du-tm-h">[^<]*<\/h2>/,dsH('du-tm','一緒に使われた仲間',['p']));
/* 根拠の種類の説明（出典の中・PC は右の列にも） */
const dsLegendHTML=()=>`<ul class="ds-leg">${Object.keys(DS_EV).map(k=>`<li>${dsEv(k,{t:1})}<span>${esc(DS_EV[k][1])}</span></li>`).join('')}</ul>`;
const DS_ORDER={
  attacker:['hero','build','dec','mu','spd','def','st','tm','past'],
  setup:['hero','build','dec','mu','spd','def','st','tm','past'],
  weather:['hero','build','dec','def','spd','mu','st','past']};
const DS_TOC={hero:['ds-hero','強みと気をつけること'],build:['ds-build','型'],dec:['ds-dec','決めること'],mu:['du-mu','よく使われた相手との1対1'],spd:['du-spd','素早さ'],def:['du-def','受けるダメージの倍率'],st:['du-st','種族値'],tm:['du-tm','一緒に使われた仲間'],past:['ds-past','過去の使用データ']};
let DS_LAST=null;
function dsOverviewHTML(p,g,rest){
  const M=dxuModel(p,g);
  if(!M.sv)return `<div class="dxo dxd-o du-x ds-x" data-du="${p.no}"><section class="ds-hero"><p class="ds-empty">この姿・形式の型はまだありません。「型・育成」のタブで自分で組めます。</p><button type="button" class="du-btn2" data-dpgo="4">型・育成を開く</button></section>${dsSecDef(M)}${dsSecSt(M)}${dxuSrcHTML(M,rest)}</div>`;
  const A=dsArch(M),O=DS_ORDER[A.k]||DS_ORDER.attacker;
  const part={hero:()=>dsHeroHTML(M,A),build:()=>dsBuildHTML(M,A),dec:()=>dsDecHTML(M,A),mu:()=>dsSecMu(M,A),spd:()=>dsSecSpd(M),def:()=>dsSecDef(M),st:()=>dsSecSt(M),tm:()=>dsSecTm(M),past:()=>dsPastHTML(M)};
  const body=O.map(k=>part[k]()).join('');
  DS_LAST={no:p.no,toc:O.filter(k=>k!=='tm'||(M.row&&M.row.tm&&M.row.tm.length)).map(k=>DS_TOC[k])};
  return `<div class="dxo dxd-o du-x ds-x ds-a-${A.k}" data-du="${p.no}" data-arch="${A.k}">
    ${M.err?`<p class="ds-err" role="status">1対1の計算に失敗しました（${esc(M.err)}）。型と事実はそのまま見られます。</p>`:''}
    ${body}
    ${dxuSrcHTML(M,rest).replace('<summary>出典と前提</summary>',`<summary>出典と前提</summary><h3 class="ds-h3">根拠の種類</h3>${dsLegendHTML()}`)}
  </div>`;
}
/* ---- 計算の画面へ：積んだあと・持ち物をかえた型（中身はそのまま、名前に書く） ---- */
document.addEventListener('click',ev=>{
  const b=ev.target.closest&&ev.target.closest('.ds-x [data-dscalc]');if(!b)return;const M=dxuCur();if(!M||!M.sv)return;const A=dsArch(M);
  const v=b.dataset.dscalc,nm=(M.form||M.p).n;let sv=M.sv,label=`${nm}：${M.src.k==='data'?'集計のいちばん多い組み合わせ':'当サイトの提案'}`,stg=null;
  if(v==='setup'&&A.k==='setup'){stg={[A.su.k]:A.su.st};label+=`・${A.su.n}のあと（${SN[DS_STK[A.su.k]]}+${A.su.st}）`}
  else if(v.startsWith('item:')){const k=v.slice(5);if(!(sv.it&&sv.it.k===k)){sv={...JSON.parse(JSON.stringify(sv)),it:{k,n:ITEMN[k]||k}};label+=`・持ち物を${ITEMN[k]||k}にかえた型`}}
  const X=dxuCalcX(M.base,sv,label,M.p.no);if(!X){toast('この型は計算に使えませんでした');return}
  if(stg)X.stg={...X.stg,...stg};
  if(!CS)calcInit();
  CS.a=X;CS.mv=null;CS.hits=0;CS.disgOff=false;
  if(CS.d&&CS.d.no===X.no){const d=X.no===445?149:445;CS.d=calcX(d,'common')}
  if(typeof setupSideChanged==='function')setupSideChanged('a');
  if(stg)CS.a.stg={...CS.a.stg,...stg};
  DXA_RET={no:M.p.no,y:scrY(),at:Date.now(),vh:(document.getElementById('view')||{}).offsetHeight||0};
  BG_RET={no:M.p.no,fmt:M.f,k:0,at:Date.now(),tab:0};
  nav('#/calc');
});
/* PC（1280px以上）：右の列に「このページ」と「根拠の種類」。中身が変わったときだけ書きかえる */
function dsTocSide(){
  const side=document.querySelector('.pcside');if(!side)return;let t=document.getElementById('ds-toc');
  const el=document.querySelector('#ovpanel .ds-x');
  if(!el||!DS_LAST||+el.dataset.du!==DS_LAST.no){if(t)t.remove();return}
  const h=`<h2>このページ</h2><ol>${DS_LAST.toc.filter(([id])=>document.getElementById(id)).map(([id,n])=>`<li><a href="#${id}">${esc(n)}</a></li>`).join('')}</ol><h2 class="ds-legh">根拠の種類</h2>${dsLegendHTML()}`;
  if(!t){t=document.createElement('nav');t.id='ds-toc';t.className='pcs-box du-toc ds-toc';t.setAttribute('aria-label','このページの目次と根拠の種類');const s=side.querySelector('.pcs-search');s?s.after(t):side.prepend(t)}
  if(t.dataset.h!==h){t.dataset.h=h;t.innerHTML=h}
}
/* MutationObserver の知らせは画面を描く前に来るので、その場で入れる（次のコマ＝rAF にすると、右の列が1回描かれてから下へずれる＝CLS） */
new MutationObserver(()=>dsTocSide()).observe(document.getElementById('view')||document.body,{childList:true,subtree:true});
