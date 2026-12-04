/* ===================== ガブリアスの最初の画面：2つの案（2026/12/04・別のブランチだけ・デザインの確認前） =====================
   依頼主「Redesign Garchomp at 390px … two genuinely different, working first-screen layouts」。土台＝しくみ先頭（?dxdir=m）。
     ?dxdir=f  姿の切りかえ先頭：大きな姿の切りかえ → この切りかえで変わること（種族値・最速の素早さ・タイプ・特性・弱点・持ち物）→ 弱点 → 計算する型
     ?dxdir=t  対戦の取捨先頭：素早さ（実数値）× 攻める側の種族値の図に3つの姿 → 姿を変えると得るもの・失うもの → 弱点 → 計算する型
   ガブリアス（445）とメガの2つの姿だけ。ほかのポケモンで f・t を選んでいるときは、しくみ先頭（m）と同じ。
   見出し・6つのタブ・形式の切りかえ・計算への受けわたし（data-dxacalc・dxSig・bgToCalc・DXA_RET）は今までと同じものを使う。新しい判定は作らない。 */
const DXG_BASE=445;
const dxgOn=p=>!!p&&(p.no===DXG_BASE||p.base===DXG_BASE)&&(DX_DIR==='f'||DX_DIR==='t');
/* この切りかえの前に見ていた姿（同じ姿の描き直し＝形式の切りかえでは変えない） */
let DXG_SEEN=null,DXG_FROM=null;
function dxgFromOf(p){
  if(DXG_SEEN!==p.no){DXG_FROM=DXG_SEEN&&dxnFormsOf(p).some(q=>q.no===DXG_SEEN)?DXG_SEEN:null;DXG_SEEN=p.no}
  return DXG_FROM?byNo[DXG_FROM]:p.base?byNo[p.base]:null;
}
const dxgName=q=>dxnForm(q);
const dxgAtk=q=>q.s[1]>=q.s[3]?{k:1,l:'攻撃',n:'物理'}:{k:3,l:'特攻',n:'特殊'};
const dxgMul=m=>m===0?'効かない':m>=4?'×4':m>=2?'×2':m<=.25?'×1/4':m<1?'×1/2':'×1';
const dxgSgn=v=>v>0?`+${v}`:v<0?`−${-v}`:'±0';
/* 弱点（特性で必ず変わる分を入れた monDef）。from があれば、変わったタイプに印 */
function dxgWeak(p,from){
  const D=monDef(p),F=from?Object.fromEntries(monDef(from).map(x=>[x.t,x.m])):null;
  const g=(l,fn,c)=>{const a=D.filter(x=>fn(x.m));return a.length?`<span class="dxg-wg dxg-${c}"><b>${l}</b>${a.map(x=>`${chip(x.t)}${F&&F[x.t]!==x.m?`<small class="dxg-wc">${esc(dxgMul(F[x.t]))}から</small>`:''}`).join('')}</span>`:''};
  return `<div class="dxg-wk" role="group" aria-label="弱点"><span class="dxg-wl">弱点</span>${g('×4',m=>m>=4,'w4')}${g('×2',m=>m>=2&&m<4,'w2')}${g('効かない',m=>m===0,'im')}
    <button type="button" class="dxg-wm" data-dpgo="2">相性<span aria-hidden="true"> ›</span></button></div>`;
}
/* この切りかえで変わること（当サイトの表の種族値・タイプ・特性、公式の持ち物一覧のメガストーン） */
function dxgDelta(p,from){
  const sp=q=>maxSpe(q),ab=q=>dxAbs(q).map(k=>ABN[k]||k).join('・');
  const rows=[['素早さ','最速の実数値',sp],...[1,3,2,4,0].map(i=>[SN[i],'種族値',q=>q.s[i]])];
  const shown=from?rows.filter((r,i)=>i===0||r[2](from)!==r[2](p)).slice(0,3):[];
  const tl=from?from.t.filter(t=>!p.t.includes(t)):[],tg=from?p.t.filter(t=>!from.t.includes(t)):[];
  const wch=from?(()=>{const F=Object.fromEntries(monDef(from).map(x=>[x.t,x.m]));return monDef(p).filter(x=>F[x.t]!==x.m&&(x.m>=2||F[x.t]>=2||x.m===0||F[x.t]===0)).map(x=>({t:x.t,a:F[x.t],b:x.m}))})():[];
  const st=p.stone,okS=st&&DXN_ITEM_MD.stones.has(st);
  const num=(v,a)=>`<b class="dxg-n" data-to="${v}"${a!=null?` data-from="${a}"`:''}>${v}</b>`;
  if(!from)return dxgPreview(p);
  return `<div class="dxg-dl" aria-live="polite">
    <p class="dxg-dh"><span>${esc(dxgName(from))}</span><span aria-hidden="true">→</span><b>${esc(dxgName(p))}</b>で変わること</p>
    <dl class="dxg-ds">${shown.map(([l,n,f])=>{const b=f(p),a=f(from),d=b-a;
      return `<div class="${d>0?'is-up':d<0?'is-dn':''}"><dt>${esc(l)}<small>${n}</small></dt><dd>${num(b,a)}${d?`<em>${dxgSgn(d)}</em>`:'<em>変わらない</em>'}</dd><dd class="dxg-dsa">${d?`${a}から`:''}</dd></div>`}).join('')}</dl>
    <ul class="dxg-dx">
      ${tl.length||tg.length?`<li><span>タイプ</span>${p.t.map(chip).join('')}${tl.length?`<em class="is-dn">${esc(tl.join('・'))}がなくなる</em>`:''}${tg.length?`<em class="is-up">${esc(tg.join('・'))}が加わる</em>`:''}</li>`:''}
      ${ab(from)!==ab(p)?`<li><span>特性</span><b>${esc(ab(p))}</b><em>${esc(ab(from))}から</em></li>`:''}
      ${wch.length?`<li><span>受ける</span>${wch.map(x=>`<i class="dxg-wx ${x.b<x.a?'is-up':'is-dn'}">${chip(x.t)}${esc(dxgMul(x.a))}→${esc(dxgMul(x.b))}</i>`).join('')}</li>`:''}
      ${st?`<li><span>持ち物</span><b>${esc(ITEMN[st]||st)}</b><em class="${okS?'is-ok':'is-dn'}">${okS?'✓ M-D公式の一覧':'M-Dで使えるか未確認'}</em></li>`:''}
    </ul></div>`;
}
/* 元の姿を開いたとき（前の姿がない）：メガ・メガ Z で何が変わるかを1行ずつ。押すとその姿へ（直し：前は押すまで何も出なかった） */
function dxgPreview(p){
  const fs=dxnFormsOf(p).filter(q=>q.no!==p.no),sp=maxSpe;
  return `<div class="dxg-dl dxg-pv"><p class="dxg-dh"><b>${esc(dxgName(p))}</b>から変わること</p><ul class="dxg-pvl">${fs.map(q=>{
    const a=dxgAtk(q),it=[];const dS=q.s[a.k]-p.s[a.k];if(dS)it.push([`${a.l}${dxgSgn(dS)}`,dS>0]);
    const dv=sp(q)-sp(p);if(dv)it.push([`素早さ${dxgSgn(dv)}`,dv>0]);
    p.t.filter(t=>!q.t.includes(t)).forEach(t=>it.push([`${t}がなくなる`,false]));
    const ab=dxAbs(q).map(k=>ABN[k]||k).join('・');
    return `<li><a href="#/p/${q.no}" class="dxg-pva"><b>${esc(dxgName(q))}</b><span>${it.map(([t,up])=>`<em class="${up?'is-up':'is-dn'}">${esc(t)}</em>`).join('')}<em>特性 ${esc(ab)}</em></span><i aria-hidden="true">›</i></a></li>`}).join('')}</ul>
    <p class="dxg-pvn">素早さは最速の実数値、${'攻撃・特攻'}は種族値。押すと、その姿の数字と型に変わります。</p></div>`;
}
/* 計算する型（中身はしくみ先頭と同じ bgEntries の型。最初の画面に入るように短く） */
function dxgBuild(p,g){
  const f=DPF||FMT;let L=[];try{L=bgEntries(p,g,f)}catch(e){}
  const e=L.find(x=>x.kind==='mine')||L.find(x=>x.rec)||L[0]||null,reg=dxnReg(p),ctx=`${dxnFmt()}${reg?`・${esc(reg)}`:''}・${esc(dxgName(p))}`;
  if(!e)return `<section class="dxg-b"><p class="dxg-bk">計算する型<span>${ctx}</span></p><p class="dxg-bt">${dxnFmt()}のこの姿の型はまだありません</p><button type="button" class="btn btn-s" data-dpgo="4">型・育成のタブを開く</button></section>`;
  const v=e.saved||{},it=v.it&&v.it.k,ab=v.ab&&v.ab.k,mv=(v.mv||[]).filter(m=>m&&m.id),src=(typeof BG_SRC!=='undefined'&&BG_SRC[e.kind]||[e.kind])[0],note=typeof BG_SRC_NOTE!=='undefined'?BG_SRC_NOTE[e.kind]:'';
  return `<section class="dxg-b" aria-labelledby="dxg-bt" data-form="${p.no}">
    <p class="dxg-bk">${e.kind==='mine'?'あなたの育成':'計算する型'}<span>${ctx}</span></p>
    <p class="dxg-bt" id="dxg-bt">${jaWrapHTML(e.title)}</p>
    <p class="dxg-bl"><span>${esc(it?ITEMN[it]||it:'持ち物なし')}</span>${ab?`<span>${esc(ABN[ab]||ab)}</span>`:''}${mv.map(m=>`<span>${esc(mName(m.id))}</span>`).join('')}</p>
    <div class="dxg-ba"><details class="dxg-bd"><summary>中身</summary><dl><div><dt>性格</dt><dd>${esc(typeof pipNat==='function'?pipNat(v):'')}</dd></div><div><dt>能力ポイント</dt><dd>${esc(dxnSpTxt(v.sp))}</dd></div>
        <div><dt>出どころ</dt><dd>${esc(src)}。${esc(note||'')}</dd></div></dl><p>計算の画面には、ここの持ち物・特性・技・性格・能力ポイントをそのまま入れます。</p><button type="button" class="btn btn-s" data-dpgo="4">ほかの型（${Math.max(0,L.length-1)}）</button></details></div>
  </section>
  <div class="dxg-cta" data-form="${p.no}"><p><small>${esc(dxgName(p))}・${dxnFmt()}</small><span>${jaWrapHTML(e.title)}</span></p><button type="button" class="btn btn-p" data-dxacalc="${esc(dxSig(e))}">この型で計算する</button></div>`;
}
/* ---- F：姿の切りかえ（大きなボタン。押すとその場で姿が変わる） ---- */
function dxgSwitchF(p){
  const fs=dxnFormsOf(p);
  return `<div class="dxg-sw dxg-swf" role="group" aria-label="姿を選ぶ">${fs.map(q=>{const a=dxgAtk(q);return `<a href="#/p/${q.no}" class="dxg-fo${q.no===p.no?' is-cur':''}" aria-current="${q.no===p.no?'page':'false'}" aria-label="${esc(`${dxgName(q)}（${q.t.join('・')}）：${a.l}${q.s[a.k]}・最速の素早さ${maxSpe(q)}`)}" style="--c1:${COL[q.t[0]]};--c2:${COL[q.t[1]||q.t[0]]}">
    <b>${esc(dxgName(q))}</b><span class="dxg-fok" aria-hidden="true"><span><small>${a.l}</small>${q.s[a.k]}</span><span><small>速</small>${maxSpe(q)}</span></span><i class="dxg-fob" aria-hidden="true"></i></a>`}).join('')}</div>`;
}
/* ---- T：対戦の取捨（素早さ × 攻める側の種族値。相手の最速の素早さを下に並べる） ---- */
let DXG_OPP={};
function dxgOpps(){
  const k=[DPF||FMT,typeof META!=='undefined'&&META.rank?META.rank.length:0,typeof TOPT!=='undefined'&&TOPT.st||''].join('|');if(DXG_OPP[k])return DXG_OPP[k];
  let L=[];try{L=metaOpps(30)}catch(e){}
  L=L.filter(q=>q&&(q.base||q.no)!==DXG_BASE).slice(0,30);
  return DXG_OPP[k]={L,src:typeof metaOppsSource==='function'?metaOppsSource():'種族値などから選んだ相手'};
}
const dxgOut=(q,O)=>O.L.filter(o=>maxSpe(o)<maxSpe(q)).length;
function dxgPlot(p){
  const fs=dxnFormsOf(p),O=dxgOpps(),os=O.L.map(maxSpe);
  const xs=[...os,...fs.map(maxSpe)],x0=Math.floor((Math.min(...xs)-8)/10)*10,x1=Math.ceil((Math.max(...xs)+8)/10)*10;
  const ys=fs.map(q=>q.s[dxgAtk(q).k]),y0=Math.floor((Math.min(...ys)-25)/10)*10,y1=Math.ceil((Math.max(...ys)+15)/10)*10;
  const W=340,H=150,L=34,R=10,T=14,B=40,X=v=>L+(v-x0)/(x1-x0)*(W-L-R),Y=v=>T+(1-(v-y0)/(y1-y0))*(H-T-B);
  const cur=fs.find(q=>q.no===p.no),cx=X(maxSpe(cur));
  const gx=[];for(let v=Math.ceil(x0/50)*50;v<=x1;v+=50)gx.push(v);
  const gy=[];for(let v=Math.ceil(y0/20)*20;v<=y1;v+=20)gy.push(v);
  const lab=q=>{const a=dxgAtk(q);return `${dxgName(q)}：最速の素早さ${maxSpe(q)}・${a.l}${q.s[a.k]}・${O.L.length}匹のうち${dxgOut(q,O)}匹より速い`};
  return `<figure class="dxg-pl"><svg viewBox="0 0 ${W} ${H}" role="group" aria-label="${esc(`3つの姿の比べ。横が最速の素早さ（実数値）、縦が攻める側の種族値。`+fs.map(lab).join('。'))}">
    <rect x="${L}" y="${T}" width="${(cx-L).toFixed(1)}" height="${H-T-B}" class="dxg-pz"/>
    ${gy.map(v=>`<line x1="${L}" x2="${W-R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" class="dxg-pg"/><text x="${L-6}" y="${(Y(v)+4).toFixed(1)}" text-anchor="end" class="dxg-pt">${v}</text>`).join('')}
    ${gx.map(v=>`<text x="${X(v).toFixed(1)}" y="${H-B+27}" text-anchor="middle" class="dxg-pt">${v}</text>`).join('')}
    ${os.map(v=>`<line x1="${X(v).toFixed(1)}" x2="${X(v).toFixed(1)}" y1="${H-B+4}" y2="${H-B+14}" class="dxg-pr${v<maxSpe(cur)?' is-out':''}"/>`).join('')}
    <line x1="${cx.toFixed(1)}" x2="${cx.toFixed(1)}" y1="${T}" y2="${H-B+16}" class="dxg-pc"/>
    ${fs.map(q=>{const x=X(maxSpe(q)),y=Y(q.s[dxgAtk(q).k]),c=q.no===p.no,a=dxgAtk(q),right=x>W-110;
      return `<a href="#/p/${q.no}" class="dxg-pp${c?' is-cur':''}" aria-label="${esc(lab(q))}"${c?' aria-current="page"':''}><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${c?11:7}" style="--c1:${COL[q.t[0]]};--c2:${COL[q.t[1]||q.t[0]]}"/>
        <rect x="${(x-28).toFixed(1)}" y="${(y-28).toFixed(1)}" width="56" height="56" fill="transparent"/>
        <text x="${(right?x-15:x+15).toFixed(1)}" y="${(y-2).toFixed(1)}" text-anchor="${right?'end':'start'}" class="dxg-pn">${esc(dxgName(q))}</text>
        <text x="${(right?x-15:x+15).toFixed(1)}" y="${(y+13).toFixed(1)}" text-anchor="${right?'end':'start'}" class="dxg-ps">${a.l}${q.s[a.k]}・速${maxSpe(q)}</text></a>`}).join('')}
    <text x="${L}" y="${T-3}" class="dxg-pa">↑ 攻める側の種族値（攻撃か特攻の高い方）</text>
    <text x="${W-R}" y="${H-4}" text-anchor="end" class="dxg-pa">最速の素早さ（実数値） →</text>
  </svg></figure>`;
}
/* 姿を変えると、得るもの・失うもの（いまの姿 → ほかの姿） */
function dxgTrade(p){
  const fs=dxnFormsOf(p),O=dxgOpps(),n0=dxgOut(p,O);
  return `<ul class="dxg-tr">${fs.filter(q=>q.no!==p.no).map(q=>{
    const g=[],l=[],ak=dxgAtk(q).k,dS=q.s[ak]-p.s[ak],dN=dxgOut(q,O)-n0;
    if(dS)(dS>0?g:l).push(`${SN[ak]}${dxgSgn(dS)}`);
    if(dN)(dN>0?g:l).push(`速い相手${dxgSgn(dN)}匹`);
    const D0=Object.fromEntries(monDef(p).map(x=>[x.t,x.m])),wc=monDef(q).filter(x=>{const a=D0[x.t];return a!==x.m&&(x.m>=4||a>=4||x.m===0||a===0)});
    wc.forEach(x=>(x.m<D0[x.t]?g:l).push(`${x.t}${dxgMul(D0[x.t])}→${dxgMul(x.m)}`));
    p.t.filter(t=>!q.t.includes(t)).forEach(t=>l.push(`${t}タイプ`));q.t.filter(t=>!p.t.includes(t)).forEach(t=>g.push(`${t}タイプ`));
    g.splice(2);l.splice(2);const sw=dxgAtk(q).k!==dxgAtk(p).k?`<i class="is-nt">${dxgAtk(p).n}→${dxgAtk(q).n}</i>`:'';
    return `<li><a href="#/p/${q.no}" class="dxg-trn">${esc(dxgName(q))}にすると<span aria-hidden="true"> ›</span></a>${sw}${g.map(x=>`<i class="is-up"><span class="dxo-sr">得るもの：</span>${esc(x)}</i>`).join('')}${l.map(x=>`<i class="is-dn"><span class="dxo-sr">失うもの：</span>${esc(x)}</i>`).join('')}</li>`}).join('')}</ul>`;
}
/* ---- 組み立て ---- */
function dxgOverviewHTML(p,g,rest){
  const from=dxgFromOf(p),st=`--t1:${COL[p.t[0]]};--t2:${COL[p.t[1]||p.t[0]]}`,f=DPF||FMT;
  const tac=dxTactics(p,g,f),cau=dxCautions(p);
  const lower=`<section class="dxo-sec" aria-labelledby="dxg-wh"><h3 class="dxo-st" id="dxg-wh">弱点と注意</h3>${dxDefHTML(p)}${cau.length?`<ul class="dxo-cau">${cau.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:''}
      <nav class="dxn-go" aria-label="ほかのタブへ"><button type="button" class="btn btn-s" data-dpgo="2">相性をくわしく</button><button type="button" class="btn btn-s" data-dpgo="5">対策を見る</button></nav></section>
    ${tac.length?`<section class="dxo-sec" aria-labelledby="dxg-th"><h3 class="dxo-st" id="dxg-th">戦い方の選択肢</h3><ul class="dxo-tac">${tac.map(x=>`<li><p class="dxo-tt">${jaWrapHTML(x.t)}${x.in?'<span class="dxo-in">おすすめの型</span>':''}</p><p class="dxo-tc">${esc(x.c)}</p></li>`).join('')}</ul></section>`:''}
    <details class="dxo-sec dxo-ev"><summary>くわしい根拠（3つの姿の数字・能力の位置・特性・技）</summary>${dxnFormsFig(p)}<h3 class="dxo-st">能力の位置</h3>${dxStatsHTML(p)}<div class="dxo-rest">${rest||''}</div>
      <p class="dxr-fn">当サイトのデータ（種族値・タイプ相性・特性・覚える技・型）と計算の決まりから作っています。</p></details>`;
  if(DX_DIR==='t'){const O=dxgOpps();
    return `<div class="dxo dxd-o dxd-oa dxa dxg dxg-t" style="${st}">
      <section class="dxg-top" aria-labelledby="dxg-th1"><h2 class="dxg-h" id="dxg-th1">速く動くか、重く打つか。</h2>
        <p class="dxg-sub"><b>${esc(dxgName(p))}</b>は相手${O.L.length}匹中<b>${dxgOut(p,O)}匹</b>より速い<span class="dxn-ex" title="相手もみな素早さが最速と仮定した計算です（おすすめではありません）">計算例</span></p>
        ${dxgPlot(p)}${dxgTrade(p)}</section>
      ${dxgWeak(p,null)}${dxgBuild(p,g)}
      <p class="dxn-note dxg-fn">相手＝${esc(O.src)}の上位${O.L.length}匹（ガブリアスを除く）。相手もみな素早さが最速（能力ポイント32・上がる性格）と仮定し、こだわりスカーフ・天気・積み技は入れていません。種族値・タイプ・特性は当サイトの表から。</p>
      ${lower}</div>`}
  return `<div class="dxo dxd-o dxd-oa dxa dxg dxg-f" style="${st}">
    <section class="dxg-top" aria-labelledby="dxg-fh"><h2 class="dxg-h dxg-hs" id="dxg-fh">姿で、強みが変わる。</h2>${dxgSwitchF(p)}${dxgDelta(p,from)}</section>
    ${dxgWeak(p,null)}${dxgBuild(p,g)}
    <p class="dxn-note dxg-fn">種族値・タイプ・特性・弱点は当サイトの表から。最速の素早さは実数値（レベル50・能力ポイント32・上がる性格）。メガストーンは公式の<a href="${DXN_ITEM_MD.url}" target="_blank" rel="noopener noreferrer nofollow">「使える持ち物」（M-D）</a>で${DXN_ITEM_MD.read}に確認。</p>
    ${lower}</div>`;
}
/* 図の中の姿（F の大きなボタン・T の点と「〇〇にすると」）：見出しの姿の切りかえ（.fam-pills、その場で入れかえ）と同じ動きにする */
document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('.dxg a[href^="#/p/"]');if(!a||e.metaKey||e.ctrlKey||!a.closest('.dxg-sw,.dxg-pl,.dxg-tr,.dxg-pv'))return;
  const h=a.getAttribute('href'),pill=document.querySelector(`#view .fam-pills a[href="${h}"]`);if(!pill)return;
  e.preventDefault();e.stopPropagation();const kb=e.detail===0,where=a.closest('.dxg-sw')?'.dxg-sw':a.closest('.dxg-pl')?'.dxg-pl':a.closest('.dxg-pv')?'.dxg-sw':'.dxg-tr';
  if(h===cur)return;pill.click();
  /* 描き直したあと：変わった数字を前の値から数え、キーボードで押したときは同じ場所の新しい姿へ焦点を戻す */
  const t0=Date.now(),wait=()=>{const box=document.querySelector('#ovpanel .dxg');if(!box){if(Date.now()-t0<1500)requestAnimationFrame(wait);return}
    if(kb){const n=box.querySelector(`${where} a[href="${h}"]`)||box.querySelector(`${where} a[aria-current="page"]`)||box.querySelector('.dxg-top a[aria-current="page"]');if(n)n.focus({preventScroll:true})}
    dxgCount(box)};requestAnimationFrame(wait);
},true);
function dxgCount(box){
  if(typeof reduceMotion!=='undefined'&&reduceMotion)return;
  box.querySelectorAll('.dxg-n[data-from]').forEach(el=>{const a=+el.dataset.from,b=+el.dataset.to;if(a===b)return;const t0=performance.now(),D=420;
    const st=t=>{const k=Math.min(1,(t-t0)/D),e=1-Math.pow(1-k,3);el.textContent=Math.round(a+(b-a)*e);if(k<1)requestAnimationFrame(st)};requestAnimationFrame(st)});
  const hi=getComputedStyle(document.documentElement).getPropertyValue('--acc-t').trim()||'rgba(127,127,255,.18)';
  box.querySelectorAll('.dxg-ds .is-up,.dxg-ds .is-dn,.dxg-b,.dxg-cta').forEach(el=>el.animate([{backgroundColor:hi},{backgroundColor:'transparent'}],{duration:900,easing:'ease-out'}));
}
