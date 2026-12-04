/* ===================== 図鑑の見本3匹：次の案（2026/12/04・プレビューのブランチだけ・承認前） =====================
   依頼主「Dex redesign on a separate preview branch」。A++ を土台に、2つの組み立てを比べるための試作。
     ?dxdir=m  しくみ先頭：そのポケモンを決めるしくみ（姿の違い・ちからもち・あめふらし）の図を1つ → その型をそのまま計算へ
     ?dxdir=d  判断先頭：出すか・出さないかの材料（勝ちやすい相手・苦手な相手・弱点）→ 型 → 図
   見出し（戻る・名前・タイプ・姿・形式）・6つのタブ・計算への受けわたし（data-dxacalc・dxSig・bgToCalc）は A++ と同じものを使う。
   データ：種族値・タイプ・特性・覚える技（当サイトの表）、型（bgEntries）、1対1の目安（estHit：monCounters と同じ計算）。新しい判定は作らない。 */
/* メガシンカの姿の見出し（種族値・タイプ・特性の違いから。次の案だけ） */
Object.assign(DX_HEAD,{10058:'速さを手放し、火力を取る。',10309:'速さと特攻へ、姿を変える。'});
Object.assign(DX_HEAD_BR,{10058:'速さを手放し、|火力を取る。',10309:'速さと特攻へ、|姿を変える。'});
/* 公式の「使える持ち物」（レギュレーションM-D、2026/12/04 に読んだ。docs/dex-reference/md-item-list-20261204.md）に載っているメガストーン。
   図鑑の試作の注記だけに使う。共通の判定（76-mvp.js の mvpStoneSt）は変えていない（点検で決める） */
const DXN_ITEM_MD={url:'https://web-view.app.pokemonchampions.jp/battle/pages/events/rs179440087330payxlf/ja/item.html',read:'2026/12/04',stones:new Set(['garchompite','garchompitez'])};
const dxnFmt=()=>(DPF||FMT)==='double'?'ダブル':'シングル';
const dxnReg=p=>{const r=typeof bgReg==='function'?bgReg(p):null;return r&&r.st==='ok'&&typeof MVP_CURRENT!=='undefined'&&MVP_CURRENT.reg?MVP_CURRENT.reg:''};
const dxnForm=p=>p.base?(formInfo(p).tag||'メガ'):'元の姿';
const dxnFormsOf=p=>{const b=byNo[p.base||p.no];return b?[b,...(typeof megasOf==='function'?megasOf(b.no):[])]:[p]};
/* ---- そのポケモンを決めるしくみ（1匹に1つ） ---- */
function dxnFocus(p){
  const abs=dxAbs(p),wx=abs.find(k=>WSET[k]),hp=abs.find(k=>k==='huge-power'||k==='pure-power'),fs=dxnFormsOf(p);
  if(wx)return{k:'wx',ab:wx,t:`場に出るだけで${GM_WN[WSET[wx]]}に`,s:`特性${ABN[wx]}のしくみ`,fig:()=>dxWeatherAP(p,wx),why:`${ABN[wx]}の型で計算`};
  if(hp)return{k:'hp',ab:hp,t:`${ABN[hp]}で、攻撃が2倍`,s:'特性で変わる攻撃',ex:true,fig:()=>dxPowerC(p,hp),why:`${ABN[hp]}の型で計算`};
  if(fs.length>1)return{k:'form',t:`${fs.length}つの姿で、強みが変わる`,s:'姿ごとの違い',ex:true,fig:()=>dxnFormsFig(p),why:'この姿の型で計算'};
  return{k:'radar',t:'種族値',s:'種族値',fig:()=>dxRadarAP(p),why:'おすすめの型で計算'};
}
/* 姿の違い（ガブリアス）：種族値の差と最速の素早さを、同じ目盛りで横に並べる。名前の行は姿の切りかえ */
function dxnFormsFig(p){
  const fs=dxnFormsOf(p),b=fs[0];
  const rows=[['最速の素早さ',q=>maxSpe(q),'実数値'],['攻撃',q=>q.s[1],'種族値'],['特攻',q=>q.s[3],'種族値']];
  const diff=q=>{const d=[0,1,2,3,4,5].map(i=>[i,q.s[i]-b.s[i]]).filter(x=>x[1]).sort((x,y)=>Math.abs(y[1])-Math.abs(x[1])).slice(0,3).map(([i,v])=>`${SN[i]}${v>0?'+':'−'}${Math.abs(v)}`);
    const lost=b.t.filter(t=>!q.t.includes(t)),gain=q.t.filter(t=>!b.t.includes(t));
    return [...d,...lost.map(t=>`${t}タイプがなくなる`),...gain.map(t=>`${t}タイプが加わる`)].join('・')};
  const stones=fs.filter(q=>q.stone),okS=stones.filter(q=>DXN_ITEM_MD.stones.has(q.stone)),unv=stones.filter(q=>!DXN_ITEM_MD.stones.has(q.stone));
  return `<figure class="dxn-forms" role="group" aria-label="${esc(`${b.n}の${fs.length}つの姿の比べ。`+fs.map(q=>`${dxnForm(q)}：最速の素早さ（実数値）${maxSpe(q)}・攻撃（種族値）${q.s[1]}・特攻（種族値）${q.s[3]}・タイプ${q.t.join('/')}・特性${dxAbs(q).map(k=>ABN[k]||k).join('/')}`).join('。'))}">
    <div class="dxn-fwide"><div class="dxn-fh" style="--n:${fs.length}"><span></span>${fs.map(q=>`<a href="#/p/${q.no}" class="dxn-fn${q.no===p.no?' is-cur':''}"${q.no===p.no?' aria-current="page"':''}><b>${esc(dxnForm(q))}</b><span class="dxn-ft">${q.t.map(chip).join('')}</span><small>${dxAbs(q).map(k=>`<span>${esc(ABN[k]||k)}</span>`).join('')}</small></a>`).join('')}</div>
    ${rows.map(([l,f,n])=>{const vs=fs.map(f),M=Math.max(...vs);
      return `<div class="dxn-fr" style="--n:${fs.length}"><span class="dxn-fl">${jaWrapHTML(l)}<small>${n}</small></span>${fs.map((q,i)=>`<span class="dxn-fc${q.no===p.no?' is-cur':''}${vs[i]===M?' is-max':''}"><b>${vs[i]}</b><i class="dxn-fb"><i style="width:${(vs[i]/M*100).toFixed(1)}%"></i></i></span>`).join('')}</div>`}).join('')}</div>
    <div class="dxn-fnar">${fs.map(q=>`<div class="dxn-n1${q.no===p.no?' is-cur':''}"><a href="#/p/${q.no}" class="dxn-n1h"${q.no===p.no?' aria-current="page"':''}><b>${esc(dxnForm(q))}</b><span class="dxn-ft">${q.t.map(chip).join('')}</span><small>${dxAbs(q).map(k=>esc(ABN[k]||k)).join('・')}</small></a>
      <dl class="dxn-n1v">${rows.map(([l,f,n])=>{const M=Math.max(...fs.map(f)),v=f(q);return `<div class="${v===M?'is-max':''}"><dt>${l}<small>（${n}）</small></dt><dd>${v}</dd></div>`}).join('')}</dl></div>`).join('')}</div>
    <ul class="dxn-fd">${fs.slice(1).map(q=>`<li><b>${esc(dxnForm(q))}</b>：${esc(diff(q))}</li>`).join('')}</ul>
    <figcaption>最速の素早さは実数値（レベル50・素早さの能力ポイント32・素早さが上がる性格）、攻撃と特攻は種族値。種族値・タイプ・特性は当サイトの表から。${stones.length?`${okS.length?`${okS.map(q=>esc(ITEMN[q.stone]||q.stone)).join('・')}は、公式の<a href="${DXN_ITEM_MD.url}" target="_blank" rel="noopener noreferrer nofollow">「使える持ち物」（レギュレーションM-D）</a>に載っています（${DXN_ITEM_MD.read}に確認）。`:''}${unv.length?`<b>${unv.map(q=>esc(ITEMN[q.stone]||q.stone)).join('・')}が M-D で使えるかは確かめられていません。</b>`:''}`:''}</figcaption></figure>`;
}
/* ---- その型をそのまま計算へ（しくみが働く型を選ぶ。性格・能力ポイントまで出す＝計算に入る中身） ---- */
const dxnSpTxt=sp=>(sp||[]).map((v,i)=>v?`${SN[i]}${v}`:'').filter(Boolean).join('・')||'なし';
function dxnBuild(p,g,pred,opt={}){
  const f=DPF||FMT;let L=[];try{L=bgEntries(p,g,f)}catch(e){}
  const ok=pred||(()=>true),e=L.find(x=>x.kind==='mine'&&ok(x))||L.find(x=>x.rec&&ok(x))||L.find(ok)||null,reg=dxnReg(p);
  const ctx=`${dxnFmt()}${reg?`・${esc(reg)}`:''}${dxnFormsOf(p).length>1?`・${esc(dxnForm(p))}`:''}`;
  if(!e)return `<section class="dxa-b dxa-b0"><div class="dxa-bh"><span class="dxa-bk">${esc(opt.k||'おすすめの型')}</span><span class="dxa-ctx">${ctx}</span></div><p class="dxa-bt">${dxnFmt()}で${esc(opt.why||'この条件')}はまだありません</p><div class="dxa-ba"><button type="button" class="btn btn-s" data-dpgo="4">型・育成のタブを開く</button></div></section>`;
  const v=e.saved||{},it=v.it&&v.it.k,ab=v.ab&&v.ab.k,src=(typeof BG_SRC!=='undefined'&&BG_SRC[e.kind]||[e.kind])[0],note=typeof BG_SRC_NOTE!=='undefined'?BG_SRC_NOTE[e.kind]:'';
  const mv=(v.mv||[]).filter(m=>m&&m.id);
  return `<section class="dxa-b" aria-labelledby="dxn-bt">
    <div class="dxa-bh"><span class="dxa-bk">${e.kind==='mine'?'あなたの育成':esc(opt.k||'おすすめの型')}</span><span class="dxa-ctx">${ctx}</span></div>
    <p class="dxa-bt" id="dxn-bt">${jaWrapHTML(e.title)}</p>
    <dl class="dxa-it"><div><dt>持ち物</dt><dd>${esc(it?ITEMN[it]||it:'なし')}</dd></div>${ab?`<div><dt>特性</dt><dd>${esc(ABN[ab]||ab)}</dd></div>`:''}
      ${mv.length?`<div class="dxa-mvr"><dt>技</dt><dd>${mv.map(m=>`<span>${esc(mName(m.id))}</span>`).join('')}</dd></div>`:''}
      <div><dt>性格</dt><dd>${esc(typeof pipNat==='function'?pipNat(v):'')}</dd></div><div><dt>能力ポイント</dt><dd>${esc(dxnSpTxt(v.sp))}</dd></div>
      <div class="dxa-pvr"><dt>出どころ</dt><dd><details class="dxa-prov"><summary><b>${esc(src)}</b></summary><p>${esc(note||'')} 計算の画面には、ここに出ている持ち物・特性・性格・能力ポイント・技をそのまま入れます。</p></details></dd></div></dl>
    <div class="dxa-ba"><button type="button" class="btn btn-p" data-dxacalc="${esc(dxSig(e))}">この型で計算する</button><button type="button" class="btn btn-s" data-dpgo="4"><span class="jwrap">ほかの<wbr>型を見る${L.length>1?`<span style="white-space:nowrap">（${L.length-1}）</span>`:''}</span></button></div>
  </section>`;
}
/* ---- 弱点を1行で（タイプ相性・特性で必ず変わる分は monDef が入れている） ---- */
function dxnWeak(p){
  const D=monDef(p),w4=D.filter(x=>x.m>=4),w2=D.filter(x=>x.m>=2&&x.m<4),im=D.filter(x=>x.m===0);
  const g=(l,a,c)=>a.length?`<div class="dxn-w dxn-${c}"><dt>${l}</dt><dd>${a.map(x=>chip(x.t)).join('')}</dd></div>`:'';
  return `<dl class="dxn-wk">${g('×4',w4,'w4')}${g('×2',w2,'w2')}${g('効かない',im,'im')}</dl>`;
}
/* ---- 1対1の目安（monCounters と同じ estHit。相手は使用率の高い型の上位・こちらは formSet の型） ---- */
let DXN_MC={};
function dxnMatch(p){
  const key=[p.no,DPF||FMT,typeof LIVE!=='undefined'&&LIVE.files?Object.keys(LIVE.files).length:0].join('|');if(DXN_MC[key])return DXN_MC[key];
  let out={good:[],bad:[],kind:'',err:''};
  try{const FS=formSet(p);if(!FS.set)throw new Error(FS.why||'set');const T=mkMon(p,'op',FS.set);if(T.formErr)throw new Error(T.formErr);
    const spd=m=>m.st[5]*(m.item==='choicescarf'?1.5:1),seen=new Set([T.p.no]),rows=[];
    gmOpps().forEach(q=>{if(q.no===p.no||(q.base||q.no)===p.no)return;const set=q.base&&byNo[q.base]?{...detSet(byNo[q.base]),ab:q.ab,item:null}:detSet(q);
      const M=mkMon(q,'me',set);if(M.formErr||seen.has(M.p.no))return;seen.add(M.p.no);
      const a=estHit(M,T),b=estHit(T,M);rows.push({q:M.p,in:a.pct,out:b.pct,in2:estTwo(a),out2:estTwo(b),fast:spd(T)>spd(M),slow:spd(M)>spd(T),mv:estMvName(b),tmv:estMvName(a)})});
    out.good=rows.filter(r=>(r.fast&&r.out>=100)||(r.out2>=100&&r.in2<100)).sort((x,y)=>(y.out-y.in)-(x.out-x.in)).slice(0,3);
    out.bad=rows.filter(r=>(r.slow&&r.in>=100)||(r.in2>=100&&r.out2<100)).sort((x,y)=>(y.in-y.out)-(x.in-x.out)).slice(0,3);
    out.kind=FS.kind&&FS.kind.t||'';out.n=rows.length}catch(e){out.err=String(e&&e.message||e)}
  return DXN_MC[key]=out;
}
const dxnPct=v=>`${Math.min(999,Math.round(v))}%`;
function dxnDecide(p){
  const m=dxnMatch(p),row=(r,good)=>`<li><a href="#/p/${r.q.no}">${esc(r.q.n)}</a><span>${good?(r.fast&&r.out>=100?`上から一撃（${esc(r.mv)} ${dxnPct(r.out)}）`:`2回で倒せる・2回耐える`):(r.slow&&r.in>=100?`上から一撃される（${esc(r.tmv)} ${dxnPct(r.in)}）`:`2回で倒される・こちらは倒しきれない`)}</span></li>`;
  return `<section class="dxn-dc" aria-labelledby="dxn-dh"><h3 class="dxn-st" id="dxn-dh">出すか、出さないか</h3>
    <div class="dxn-dg"><div><p class="dxn-dl is-good">勝ちやすい相手</p>${m.good.length?`<ul class="dxn-dm">${m.good.map(r=>row(r,true)).join('')}</ul>`:'<p class="dxn-dn">目安で大きく勝てる相手は見つかりません</p>'}</div>
    <div><p class="dxn-dl is-bad">苦手な相手</p>${m.bad.length?`<ul class="dxn-dm">${m.bad.map(r=>row(r,false)).join('')}</ul>`:'<p class="dxn-dn">目安で大きく負ける相手は見つかりません</p>'}</div></div>
    <div class="dxn-dw"><p class="dxn-dl">弱点</p>${dxnWeak(p)}</div>
    <p class="dxn-note">計算例（おすすめではありません）：相手は合計種族値の上位とメガシンカの姿から${m.n||0}匹（それぞれ使用率の高い型）、こちらは${esc(m.kind||'使用率の高い型')}。1回の最大ダメージの目安で、急所・持ち物の発動・交代は入れていません。<button type="button" class="dxn-lk" data-dpgo="5">対策タブでくわしく</button></p></section>`;
}
/* ---- 2つの組み立て ---- */
function dxnOverviewHTML(p,g,rest){
  const d=DX_DIR,f=DPF||FMT,F=dxnFocus(p),pred=F.ab?(e=>e.saved&&e.saved.ab&&e.saved.ab.k===F.ab):null;
  const head=`<h2 class="dxd-hl" id="dxo-h">${dxHeadAP(p.no)}</h2>`,roles=dxRolesAP(dxTagsAP(p,g,f));
  const focus=`<section class="dxn-fx" aria-labelledby="dxn-fxh"><p class="dxn-k">${esc(F.s)}${F.ex?'<span class="dxn-ex" title="当サイトの計算の決まりで出した値です（おすすめではありません）">計算例</span>':''}</p><h3 class="dxn-fxt" id="dxn-fxh">${jaWrapHTML(F.t)}</h3>${F.fig()}</section>`;
  const tac=dxTactics(p,g,f),cau=dxCautions(p);
  const tacH=tac.length?`<section class="dxo-sec" aria-labelledby="dxd-th"><h3 class="dxo-st" id="dxd-th">戦い方の選択肢</h3><ul class="dxo-tac">${tac.map(x=>`<li><p class="dxo-tt">${jaWrapHTML(x.t)}${x.in?'<span class="dxo-in">おすすめの型</span>':''}</p><p class="dxo-tc">${esc(x.c)}</p></li>`).join('')}</ul></section>`:'';
  const ev=`<details class="dxo-sec dxo-ev"><summary>くわしい根拠（能力の位置・特性・技）</summary><h3 class="dxo-st">能力の位置</h3>${dxStatsHTML(p)}<div class="dxo-rest">${rest||''}</div>
      <p class="dxr-fn">当サイトのデータ（種族値・タイプ相性・特性・覚える技・型）と計算の決まりから作っています。</p></details>`;
  const weak=`<section class="dxo-sec" aria-labelledby="dxn-wh"><h3 class="dxo-st" id="dxn-wh">弱点と注意</h3>${dxDefHTML(p)}${cau.length?`<ul class="dxo-cau">${cau.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:''}
      <nav class="dxn-go" aria-label="ほかのタブへ"><button type="button" class="btn btn-s" data-dpgo="2">相性をくわしく</button><button type="button" class="btn btn-s" data-dpgo="5">対策を見る</button></nav></section>`;
  const st=`--t1:${COL[p.t[0]]};--t2:${COL[p.t[1]||p.t[0]]}`;
  if(d==='d')return `<div class="dxo dxd-o dxd-oa dxa dxn dxn-d" style="${st}">
    <section class="dxd-lead">${head}${roles}</section>${dxnDecide(p)}${dxnBuild(p,g,null)}
    <div class="dxn-card">${focus}</div>${tacH}${ev}</div>`;
  return `<div class="dxo dxd-o dxd-oa dxa dxn dxn-m" style="${st}">
    <section class="dxd-lead">${head}${roles}</section>
    <div class="dxn-card">${focus}<p class="dxn-bridge"><span aria-hidden="true">↓</span>${esc(F.why)}</p>${dxnBuild(p,g,pred,{why:F.ab?`特性${ABN[F.ab]||F.ab}の型`:'型'})}</div>
    ${weak}${tacH}${ev}</div>`;
}
