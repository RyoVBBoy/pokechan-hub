/* ===================== ガブリアス：図で姿を比べる案（?dxdir=g、2026/12/04・別のブランチだけ・依頼主の確認前） =====================
   依頼主「Select the graph-based form comparison as the foundation, but retain the card-based direction's clarity」。
   土台＝T（図）＋F（カード）。94-dexgc.js の部品（dxgOpps・dxgWeak・dxgCount）と、見出し・形式・計算への受けわたし（data-dxacalc・dxSig・bgToCalc・DXA_RET）は同じものを使う。
   ・図：横＝その姿の型の素早さ、縦＝その姿の型が使う攻める能力（物理なら攻撃、特殊なら特攻）。どちらも実数値（レベル50、型の性格と能力ポイント）。ダメージではない。
   ・相手：dxgOpps（使用率の上位、読めなければ種族値などから選んだ相手）。相手はみな最速と仮定。
   ・姿のカード：図の印と同じ色の六角形。押すと見出しの姿の切りかえと同じ動き（その場で入れかえ）。
   ・選んだ姿の「得るもの／引きかえ」：元の姿と比べた文。型で使わない能力の上がり下がりは「この型では使わない」に分ける。
   新しい判定・計算は作らない（calcStats・monDef・ABDS・bgEntries・DXN_ITEM_MD をそのまま使う）。 */
const dxkOn=p=>!!p&&(p.no===DXG_BASE||p.base===DXG_BASE)&&DX_DIR==='g';
/* ほかの姿の型（解説の部品は姿ごと。形式・集計の数が変わったら作り直す） */
let DXK_G={};
function dxkGuide(q,g,p){
  if(q.no===p.no&&g)return g;
  const k=[q.no,DPF||FMT,typeof META!=='undefined'&&META.rank?META.rank.length:0,typeof LIVE!=='undefined'&&LIVE.csv?Object.keys(LIVE.csv).length:0].join('|');
  if(!(k in DXK_G)){try{DXK_G[k]=monGuide(q,{parts:true})}catch(e){DXK_G[k]=null}}
  return DXK_G[k];
}
/* 姿ごとの数字：型（bgEntries の先頭）・その型の実数値・技の種類 */
function dxkInfo(q,g,p){
  const f=DPF||FMT;let L=[];try{L=bgEntries(q,dxkGuide(q,g,p),f)}catch(e){}
  const e=dxPick(L),v=e&&e.saved||{},sp=v.sp&&v.sp.length===6?v.sp:null;
  const st=sp?calcStats(q,sp,v.up,v.dn):q.s.map((b,i)=>i?Math.floor((b+SP_CAP+20)*1.1):b+SP_CAP+75);
  const mv=(v.mv||[]).filter(m=>m&&m.id).map(m=>({id:m.id,i:typeof mvInfo==='function'?mvInfo(m.id):null}));
  const ph=mv.filter(m=>m.i&&m.i.pow>0&&m.i.cls===0).length,spc=mv.filter(m=>m.i&&m.i.pow>0&&m.i.cls===1).length;
  const cat=ph&&!spc?1:spc&&!ph?3:ph>spc?1:spc>ph?3:dxgAtk(q).k,mixed=!!(ph&&spc);
  return {q,e,L,v,st,cat,mixed,mv,spe:st[5],atk:st[cat],own:!!sp,n:L.length};
}
const dxkCls=c=>c===1?'物理':'特殊';
const dxkHex=(x,y,r)=>[0,1,2,3,4,5].map(k=>{const a=(60*k-90)*Math.PI/180;return `${(x+r*Math.cos(a)).toFixed(1)},${(y+r*Math.sin(a)).toFixed(1)}`}).join(' ');
/* 文字の幅のめやす（日本語1字＝1em、数字・英字＝0.6em） */
let DXK_CV=null;
const dxkTw=(s,fs,wt)=>{try{if(!DXK_CV)DXK_CV=document.createElement('canvas').getContext('2d');DXK_CV.font=`${wt||800} ${fs}px ${getComputedStyle(document.body).fontFamily}`;return DXK_CV.measureText(String(s)).width+fs*.3}catch(e){return [...String(s)].reduce((a,c)=>a+(/[\x20-\x7e]/.test(c)?.6:1),0)*fs}};
const dxkSlow=(v,O)=>O.L.filter(o=>maxSpe(o)<v).length,dxkTie=(v,O)=>O.L.filter(o=>maxSpe(o)===v).length;
/* ---- 図（幅は実際の幅に合わせて描き直す。文字は縮めない） ---- */
let DXK_LAST=null,DXK_PREV=null;
const dxkK=()=>{try{return Math.max(1,parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--fsk'))||1)}catch(e){return 1}};
function dxkPlotSVG(F,cur,O,W){
  /* 文字の大きさの設定（--fsk）に合わせて、余白と名前の幅も大きくする */
  const K=dxkK(),big=K>1.3,H=Math.round((W>=480?228:202)+(K-1)*170),L=Math.round(46*K),R=14,T=Math.round(32*K),B=Math.round(54*K),pb=H-B;
  const xs=[...O.L.map(maxSpe),...F.map(x=>x.spe)],x0=Math.floor((Math.min(...xs)-6)/20)*20,x1=Math.ceil((Math.max(...xs)+6)/20)*20;
  const ys=F.map(x=>x.atk),y0=Math.floor((Math.min(...ys)-22)/20)*20,y1=Math.ceil((Math.max(...ys)+18)/20)*20;
  const X=v=>L+(v-x0)/(x1-x0)*(W-L-R),Y=v=>T+(1-(v-y0)/(y1-y0))*(pb-T);
  const C=F.find(x=>x.q.no===cur.no),cx=X(C.spe);
  const gx=[];const step=(x1-x0)>160?50:20;for(let v=Math.ceil(x0/step)*step;v<=x1;v+=step)gx.push(v);
  const gy=[];for(let v=Math.ceil(y0/20)*20;v<=y1;v+=20)gy.push(v);
  /* 名前の置き場所：右→左→上→下の順に、ほかの名前・印・枠の外とぶつからない所 */
  const P=F.map(x=>({x:X(x.spe),y:Y(x.atk),r:x.q.no===cur.no?13:9,f:x})),boxes=P.map(m=>{const r=m.r+(m.f.q.no===cur.no?6:2);return {x:m.x-r,y:m.y-r,w:2*r,h:2*r}}),lab=[];
  const hit=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
  [...P].sort((a,b)=>(b.f.q.no===cur.no)-(a.f.q.no===cur.no)).forEach(m=>{const c=m.f.q.no===cur.no,n1=dxgName(m.f.q),n2=c&&!big?`速さ${m.f.spe}・${SN[m.f.cat]}${m.f.atk}`:'',w=Math.max(dxkTw(n1,(c?15:14)*K,c?800:700),n2?dxkTw(n2,12*K,600):0)+4+4*K,h=(n2?34:20)*K,g=m.r+7;
    /* 候補：右・左（高さを少しずつずらす）、上・下（中央・左寄せ・右寄せ）。重ならない最初の所、なければ重なりのいちばん小さい所 */
    const cand=[];[-h/2,-h-2,2,-h/2-12,-h/2+12,-h-14,14].forEach(dy=>{cand.push([m.x+g,m.y+dy,'start'],[m.x-g-w,m.y+dy,'end'])});
    [[-w/2,'middle'],[-8,'start'],[8-w,'end']].forEach(([dx,an])=>{cand.push([m.x+dx,m.y-g-h,an],[m.x+dx,m.y+g,an])});
    const area=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
    let best=null,bs=Infinity;for(const [bx,by,an] of cand){const b={x:bx,y:by,w,h};if(bx<L+2||bx+w>W-2||by<T-4||by+h>pb-2)continue;
      const sc=[...boxes,...lab].reduce((t,o)=>t+area(o,b),0);if(sc<bs){bs=sc;best={...b,an}}if(!sc)break}
    if(!best){const bx=Math.min(Math.max(m.x+g,L+2),W-w-2),by=Math.min(Math.max(m.y-h/2,T-4),pb-h-2);best={x:bx,y:by,w,h,an:'start'}}
    lab.push(best);m.lab=best;m.n1=n1;m.n2=n2});
  const ax=a=>a==='start'?0:a==='end'?1:.5;
  const tx=(b)=>b.x+2+(b.w-4)*ax(b.an);
  const rug=O.L.map(o=>{const v=maxSpe(o),s=v<C.spe?'is-slow':v===C.spe?'is-tie':'is-fast',x=X(v);
    return s==='is-tie'?`<path d="M${x.toFixed(1)} ${pb+7} l4 5 l-4 5 l-4 -5z" class="dxk-ru ${s}"/>`:`<line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${pb+7}" y2="${pb+17}" class="dxk-ru ${s}"/>`}).join('');
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">
    <defs>${F.map(x=>`<linearGradient id="dxk-g${x.q.no}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${COL[x.q.t[0]]}"/><stop offset="1" stop-color="${COL[x.q.t[1]||x.q.t[0]]}"/></linearGradient>`).join('')}</defs>
    <rect x="${L}" y="${T}" width="${Math.max(0,cx-L).toFixed(1)}" height="${(pb-T).toFixed(1)}" class="dxk-zone" data-w0="${DXK_PREV!=null?Math.max(0,X(DXK_PREV)-L).toFixed(1):''}"/>
    ${gy.map(v=>`<line x1="${L}" x2="${W-R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" class="dxk-grid"/><text x="${L-8}" y="${(Y(v)+4).toFixed(1)}" text-anchor="end" class="dxk-tk">${v}</text>`).join('')}
    <line x1="${L}" x2="${W-R}" y1="${pb}" y2="${pb}" class="dxk-axis"/>
    ${gx.map(v=>`<text x="${X(v).toFixed(1)}" y="${pb+Math.round(32*K)}" text-anchor="middle" class="dxk-tk">${v}</text>`).join('')}
    ${rug}
    <line x1="${cx.toFixed(1)}" x2="${cx.toFixed(1)}" y1="${T}" y2="${pb+19}" class="dxk-cur"/>
    ${P.map(m=>{const c=m.f.q.no===cur.no;return `<g class="dxk-pt${c?' is-cur':''}" data-dxkgo="${m.f.q.no}">
      <circle cx="${m.x.toFixed(1)}" cy="${m.y.toFixed(1)}" r="24" class="dxk-hit"/>
      ${c?`<polygon points="${dxkHex(m.x,m.y,m.r+5)}" class="dxk-ring"/>`:''}
      <polygon points="${dxkHex(m.x,m.y,m.r)}" fill="url(#dxk-g${m.f.q.no})" class="dxk-hx"/>
      <text x="${tx(m.lab).toFixed(1)}" y="${(m.lab.y+15*K).toFixed(1)}" text-anchor="${m.lab.an}" class="dxk-n1">${esc(m.n1)}</text>
      ${m.n2?`<text x="${tx(m.lab).toFixed(1)}" y="${(m.lab.y+31*K).toFixed(1)}" text-anchor="${m.lab.an}" class="dxk-n2">${esc(m.n2)}</text>`:''}</g>`}).join('')}
    <text x="4" y="${Math.round(14*K)}" class="dxk-at">${big?'↑ 攻める能力（実数値）':'↑ 攻める能力（型が使う方・実数値）'}</text>
    <text x="${W-R}" y="${H-6}" text-anchor="end" class="dxk-at">素早さ（実数値）→</text>
  </svg>`;
}
function dxkPlot(F,cur,O){
  const vw=typeof innerWidth==='number'?innerWidth:390,W=Math.max(256,Math.min(vw>=700?568:vw-32,568));
  const C=F.find(x=>x.q.no===cur.no),sl=dxkSlow(C.spe,O),ti=dxkTie(C.spe,O);
  const sum=`図：3つの姿の比べ。横は素早さ、縦は攻める能力（物理の型は攻撃、特殊の型は特攻）。どちらもその姿の型の実数値で、ダメージではありません。`+F.map(x=>`${dxgName(x.q)}は素早さ${x.spe}、${SN[x.cat]}${x.atk}`).join('。')+`。いま選んでいる${dxgName(cur)}は、相手${O.L.length}匹のうち${sl}匹より速く${ti?`、${ti}匹と同じ速さ`:''}です。`;
  return `<figure class="dxk-pl" role="img" aria-label="${esc(sum)}" data-w="${W}" data-k="${dxkK()}"><div class="dxk-sv">${dxkPlotSVG(F,cur,O,W)}</div><span class="dxk-ruler" aria-hidden="true">あ</span></figure>`;
}
/* 実際の幅で描き直す（文字の大きさを保つ。画面の幅が変わったときも） */
let DXK_RO=null;
function dxkMount(){
  const fig=document.querySelector('#ovpanel .dxk-pl');if(!fig||!DXK_LAST)return;
  const fit=()=>{const W=Math.round(fig.clientWidth),K=dxkK();if(W>0&&(Math.abs(W-(+fig.dataset.w||0))>1||K!==+(fig.dataset.k||1))){fig.dataset.w=W;fig.dataset.k=K;fig.querySelector('.dxk-sv').innerHTML=dxkPlotSVG(DXK_LAST.F,DXK_LAST.cur,DXK_LAST.O,W)}};
  fit();
  if(typeof ResizeObserver==='function'){if(DXK_RO)DXK_RO.disconnect();DXK_RO=new ResizeObserver(()=>fit());DXK_RO.observe(fig);/* 文字の大きさの設定が変わったら（物差しの字の大きさが変わる）描き直す */const ru=fig.querySelector('.dxk-ruler');if(ru)DXK_RO.observe(ru)}
  /* 選んだ姿が変わったとき：速さの帯が前の姿の位置からのびる（動きを減らす設定ではすぐ） */
  const z=fig.querySelector('.dxk-zone');
  if(z&&z.dataset.w0&&!(typeof reduceMotion!=='undefined'&&reduceMotion)&&z.animate){const w0=+z.dataset.w0,w1=+z.getAttribute('width');
    if(w1>0&&Math.abs(w1-w0)>1){z.style.transformBox='fill-box';z.style.transformOrigin='0 0';z.animate([{transform:`scaleX(${Math.max(.02,w0/w1)})`},{transform:'scaleX(1)'}],{duration:460,easing:'cubic-bezier(.2,.8,.2,1)'})}
    const r=fig.querySelector('.dxk-pt.is-cur .dxk-ring');if(r){r.style.transformBox='fill-box';r.style.transformOrigin='50% 50%';r.animate([{transform:'scale(.4)',opacity:0},{transform:'scale(1)',opacity:1}],{duration:380,easing:'cubic-bezier(.2,.8,.2,1.2)'})}}
}
/* ---- 選んだ姿の「得るもの／引きかえ」（元の姿と比べる。元の姿はメガと比べる） ---- */
const dxkAbTxt=k=>{const t=(typeof ABDS!=='undefined'&&ABDS[k])||'';return t.split('。')[0]};
const dxkCond=k=>/とき/.test(dxkAbTxt(k));
function dxkTrade(I,R,O,all){
  const G=[],C=[],U=[],q=I.q,cls=dxkCls(I.cat),N=O.L.length;
  const spd=(x)=>{const s=dxkSlow(x.spe,O),t=dxkTie(x.spe,O);return `相手${N}匹中${s}匹より速い${t?`（${t}匹と同じ速さ）`:''}`};
  if(R){/* メガシンカの姿：元の姿と比べる */
    const r=R.q,dS=I.spe-R.spe,sN=dxkSlow(I.spe,O)-dxkSlow(R.spe,O);
    if(dS)(dS>0?G:C).push({w:3+Math.abs(sN),n:'速さ',s:dS>0?'速くなる':'少し遅くなる',d:`素早さ ${R.spe}→${I.spe}（型の実数値）。より速い相手 ${dxkSlow(R.spe,O)}→${dxkSlow(I.spe,O)}匹（${N}匹中）${dxkTie(I.spe,O)?`、${dxkTie(I.spe,O)}匹は同じ速さ`:''}`});
    const a=I.cat,dA=q.s[a]-r.s[a];
    if(dA)(dA>0?G:C).push({w:4+Math.abs(dA)/10,n:SN[a],s:`${SN[a]}が${dA>0?'上がる':'下がる'}`,d:`種族値 ${r.s[a]}→${q.s[a]}。この型の${cls}技に効く（実数値 ${I.st[a]}）`});
    else G.push({w:1,s:`${SN[a]}はそのまま`,d:`種族値 ${q.s[a]}。この型は${cls}技で戦う`,neu:1});
    const o=a===1?3:1,dO=q.s[o]-r.s[o];if(dO&&!I.mixed)U.push(`${SN[o]}${dxgSgn(dO)}（この型は${cls}技だけなので使わない）`);
    else if(dO)(dO>0?G:C).push({w:2,s:`${SN[o]}${dxgSgn(dO)}`,d:`この型は物理・特殊の両方の技を使う`});
    const df=[0,2,4].map(i=>[i,q.s[i]-r.s[i]]).filter(x=>x[1]);
    const dfu=df.filter(x=>x[1]>0),dfd=df.filter(x=>x[1]<0);
    if(dfu.length)G.push({w:2+dfu.reduce((s,x)=>s+x[1],0)/20,n:'受ける力',s:'受ける力が上がる',d:dfu.map(([i,d])=>`${SN[i]}${dxgSgn(d)}`).join('・')+'（種族値）'});
    if(dfd.length)C.push({w:1+dfd.reduce((s,x)=>s-x[1],0)/20,n:'受ける力の一部',s:'受ける力が少し下がる',d:dfd.map(([i,d])=>`${SN[i]}${dxgSgn(d)}`).join('・')+'（種族値）'});
    /* タイプ：なくなるタイプの技はタイプ一致でなくなる */
    r.t.filter(t=>!q.t.includes(t)).forEach(t=>{const ms=I.mv.filter(m=>m.i&&m.i.pow>0&&m.i.t===t).map(m=>mName(m.id));
      C.push({w:4,n:`${t}タイプ`,s:`${t}タイプがなくなる`,d:ms.length?`この型の${ms.join('・')}はタイプ一致（1.5倍）でなくなる`:`${t}技はタイプ一致（1.5倍）でなくなる`})});
    q.t.filter(t=>!r.t.includes(t)).forEach(t=>G.push({w:3,n:`${t}タイプ`,s:`${t}タイプが加わる`,d:`${t}技がタイプ一致（1.5倍）になる`}));
    /* 特性（ABDS の当サイトの説明。「〇〇のとき」は条件つき） */
    const abI=dxAbs(q),abR=dxAbs(r),newAb=abI.filter(k=>!abR.includes(k)),lost=abR.filter(k=>!abI.includes(k));
    newAb.forEach(k=>{const cnd=dxkCond(k);G.push({w:cnd?2.5:5,n:ABN[k]||k,s:`特性 ${ABN[k]||k}`,d:dxkAbTxt(k),cnd})});
    if(lost.length){const used=R.v.ab&&R.v.ab.k;C.push({w:1.5,n:lost.map(k=>ABN[k]||k).join('・'),s:`${lost.map(k=>ABN[k]||k).join('・')}がなくなる`,d:used&&lost.includes(used)?`元の姿の型は${ABN[used]||used}を使っている`:'元の姿の特性'})}
    /* 受けるダメージ（特性・タイプで変わるもの。×4・効かないの出入りは重く） */
    const D0=Object.fromEntries(monDef(r).map(x=>[x.t,x.m])),D1=monDef(q).filter(x=>D0[x.t]!==x.m);
    const imp=(a,b)=>(a>=4||b>=4||a===0||b===0)?3:1;
    const better=D1.filter(x=>x.m<D0[x.t]),worse=D1.filter(x=>x.m>D0[x.t]);
    if(better.length)G.push({w:Math.max(...better.map(x=>imp(D0[x.t],x.m)))+1,n:'受けにくいタイプ',s:'受けるダメージが減るタイプ',d:better.sort((a,b)=>imp(D0[b.t],b.m)-imp(D0[a.t],a.m)).map(x=>`${x.t} ${dxgMul(D0[x.t])}→${dxgMul(x.m)}${x.by?`（${ABN[x.by]||x.by}）`:''}`).join('・')});
    if(worse.length)C.push({w:Math.max(...worse.map(x=>imp(D0[x.t],x.m)))+1,n:(worse.filter(x=>imp(D0[x.t],x.m)>=3).length?worse.filter(x=>imp(D0[x.t],x.m)>=3):worse.slice(0,1)).map(x=>`${x.t}${D0[x.t]===0?'無効':'への強さ'}`).join('・'),s:'効くようになるタイプ',d:worse.map(x=>`${x.t} ${dxgMul(D0[x.t])}→${dxgMul(x.m)}`).join('・')});
    /* 持ち物：メガストーンに決まる（公式の M-D 一覧で確かめたかも書く） */
    const st=q.stone,okS=st&&DXN_ITEM_MD.stones.has(st);
    C.push({w:3.5,n:'持ち物の自由',s:'持ち物はメガストーンに決まる',d:`${ITEMN[st]||st||'メガストーン'}${okS?`（M-Dの公式の一覧で確認）`:'（M-Dで使えるか未確認）'}。こだわりスカーフ・きあいのタスキなどは持てない`});
  }else{/* 元の姿：メガシンカの姿と比べる */
    const M=all.filter(x=>x.q.no!==q.no),it=I.v.it&&I.v.it.k;
    G.push({w:5,s:'持ち物を選べる',d:`メガストーンが要らない${it?`（この型は${ITEMN[it]||it}）`:''}`});
    const slower=M.filter(x=>x.spe<I.spe);if(slower.length)G.push({w:3,s:`${slower.map(x=>dxgName(x.q)).join('・')}より速い`,d:`素早さ ${I.spe}（${slower.map(x=>`${dxgName(x.q)} ${x.spe}`).join('・')}）。${spd(I)}`});
    const ab=I.v.ab&&I.v.ab.k;if(ab)G.push({w:2,s:`特性 ${ABN[ab]||ab}`,d:dxkAbTxt(ab),cnd:dxkCond(ab)});
    const top=M.reduce((a,x)=>x.q.s[x.cat]>a.q.s[a.cat]?x:a,M[0]);
    if(top&&top.q.s[I.cat]>q.s[I.cat])C.push({w:4,s:`${SN[I.cat]}は3つの姿でいちばん低い`,d:`種族値 ${q.s[I.cat]}（${M.map(x=>`${dxgName(x.q)} ${x.q.s[I.cat]}`).join('・')}）`});
    const faster=M.filter(x=>x.spe>I.spe);if(faster.length)C.push({w:3,s:`${faster.map(x=>dxgName(x.q)).join('・')}より遅い`,d:`素早さ ${I.spe}（${faster.map(x=>`${dxgName(x.q)} ${x.spe}`).join('・')}）`});
    const D=monDef(q),x4=D.filter(x=>x.m>=4);if(x4.length){const fix=M.filter(m=>x4.some(w=>{const y=monDef(m.q).find(z=>z.t===w.t);return y&&y.m<4}));
      C.push({w:3.5,s:`${x4.map(x=>x.t).join('・')}が×4`,d:fix.length?`${fix.map(m=>dxgName(m.q)).join('・')}は×2`:'どの姿も同じ'})}
  }
  const ord=a=>a.sort((x,y)=>y.w-x.w);ord(G);ord(C);
  return {G:G.filter(x=>!x.neu).slice(0,3).concat(G.filter(x=>x.neu)).slice(0,3),C:C.slice(0,3),U,
    v:R?(()=>{const g=G.filter(x=>!x.neu&&x.n).slice(0,2),c=C.filter(x=>x.n).slice(0,2);return `${g.map(x=>x.n).join('と')}を得る。${c.length?`かわりに${c.map(x=>x.n).join('と')}を手放す。`:''}`})()
      :`${G[0]?G[0].s:''}。${C[0]?`かわりに${C[0].s}。`:''}`};
}
/* 弱点（1つのボタン＝押すと相性のタブ。元の姿から変わったタイプには「〇〇から」） */
function dxkWeak(p,from){
  const D=monDef(p),F=from?Object.fromEntries(monDef(from).map(x=>[x.t,x.m])):null;
  const g=(l,fn)=>{const a=D.filter(x=>fn(x.m));const it=x=>`${chip(x.t)}${F&&F[x.t]!==x.m?`<small>${esc(dxgMul(F[x.t]))}から</small>`:''}`;
    /* 「×2」「効かない」と最初のタイプは同じ行に（行の終わりに見出しだけ残らない） */
    return a.length?`<span class="dxk-wg"><span class="dxk-wi"><b>${l}</b>${it(a[0])}</span>${a.slice(1).map(x=>`<span class="dxk-wi">${it(x)}</span>`).join('')}</span>`:''};
  const lab=`弱点：${['×4','×2'].map((l,i)=>{const a=D.filter(x=>i?x.m>=2&&x.m<4:x.m>=4);return a.length?`${l} ${a.map(x=>x.t).join('・')}`:''}).filter(Boolean).join('、')}${D.some(x=>x.m===0)?`、効かない ${D.filter(x=>x.m===0).map(x=>x.t).join('・')}`:''}。相性のタブを開く`;
  return `<button type="button" class="dxk-wk" data-dpgo="2" aria-label="${esc(lab)}"><span class="dxk-wl">弱点</span>${g('×4',m=>m>=4)}${g('×2',m=>m>=2&&m<4)}${g('効かない',m=>m===0)}<i aria-hidden="true">›</i></button>`;
}
/* ---- 組み立て ---- */
function dxkOverviewHTML(p,g,rest){
  const f=DPF||FMT,fs=dxnFormsOf(p),F=fs.map(q=>dxkInfo(q,g,p)),I=F.find(x=>x.q.no===p.no),R=p.base?F.find(x=>x.q.no===p.base):null;
  const O=dxgOpps(),T=dxkTrade(I,R,O,F),st=`--t1:${COL[p.t[0]]};--t2:${COL[p.t[1]||p.t[0]]}`;
  DXK_PREV=DXK_LAST&&DXK_LAST.cur.no!==p.no&&fs.some(q=>q.no===DXK_LAST.cur.no)?(F.find(x=>x.q.no===DXK_LAST.cur.no)||{}).spe:null;
  DXK_LAST={F,cur:p,O};requestAnimationFrame(()=>requestAnimationFrame(dxkMount));
  const tac=dxTactics(p,g,f),cau=dxCautions(p),e=I.e,v=I.v,it=v.it&&v.it.k,ab=v.ab&&v.ab.k,src=e?(typeof BG_SRC!=='undefined'&&BG_SRC[e.kind]||[e.kind])[0]:'';
  const ctx=`${dxnFmt()}・${esc(dxgName(p))}`,sl=dxkSlow(I.spe,O),ti=dxkTie(I.spe,O);
  const card=x=>{const c=x.q.no===p.no;return `<a href="#/p/${x.q.no}" class="dxk-fc${c?' is-cur':''}"${c?' aria-current="page"':''} aria-label="${esc(`${dxgName(x.q)}：素早さ${x.spe}、${SN[x.cat]}${x.atk}、${dxkCls(x.cat)}の型${c?'（選択中）':''}`)}">
      <svg class="dxk-fh" viewBox="0 0 24 24" aria-hidden="true"><polygon points="${dxkHex(12,12,10)}" fill="url(#dxk-c${x.q.no})"/><defs><linearGradient id="dxk-c${x.q.no}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${COL[x.q.t[0]]}"/><stop offset="1" stop-color="${COL[x.q.t[1]||x.q.t[0]]}"/></linearGradient></defs></svg>
      <b>${esc(dxgName(x.q))}</b><span class="dxk-fv">${dxkCls(x.cat)}の型</span></a>`};
  const li=x=>`<li${x.cnd?' class="is-cnd"':''}><b>${esc(x.s)}</b><span>${esc(x.d)}</span></li>`;
  const build=e?`<div class="dxk-b">
      <p class="dxk-bt"><small>${e.kind==='mine'?'あなたの育成':'計算する型'}</small>${jaWrapHTML(e.title)}</p>
      <div class="dxk-ba"><button type="button" class="btn btn-p" data-dxacalc="${esc(dxSig(e))}">この型で計算する</button><button type="button" class="btn btn-s" data-dpgo="4">ほかの型${I.n>1?`（${I.n-1}）`:''}</button></div>
      <p class="dxk-bl" aria-label="この型の持ち物・特性・技・性格"><span>${esc(it?ITEMN[it]||it:'持ち物なし')}</span>${ab?`<span>${esc(ABN[ab]||ab)}</span>`:''}${I.mv.map(m=>`<span>${esc(mName(m.id))}</span>`).join('')}<span>${esc(typeof pipNat==='function'?pipNat(v):'')}</span></p><p class="dxk-bs">${ctx}・${esc(src)}</p></div>`
    :`<div class="dxk-b"><p class="dxk-bk">計算する型<span>${ctx}</span></p><p class="dxk-bt">${dxnFmt()}のこの姿の型はまだありません</p><div class="dxk-ba"><button type="button" class="btn btn-s" data-dpgo="4">型・育成のタブを開く</button></div></div>`;
  const opp=O.L.map(o=>({o,v:maxSpe(o)})).sort((a,b)=>b.v-a.v);
  const lower=`<section class="dxo-sec" aria-labelledby="dxk-wh"><h3 class="dxo-st" id="dxk-wh">弱点と注意</h3>${dxDefHTML(p)}${cau.length?`<ul class="dxo-cau">${cau.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:''}
      <nav class="dxn-go" aria-label="ほかのタブへ"><button type="button" class="btn btn-s" data-dpgo="2">相性をくわしく</button><button type="button" class="btn btn-s" data-dpgo="5">対策を見る</button></nav></section>
    ${tac.length?`<section class="dxo-sec" aria-labelledby="dxk-th"><h3 class="dxo-st" id="dxk-th">戦い方の選択肢</h3><ul class="dxo-tac">${tac.map(x=>`<li><p class="dxo-tt">${jaWrapHTML(x.t)}${x.in?'<span class="dxo-in">おすすめの型</span>':''}</p><p class="dxo-tc">${esc(x.c)}</p></li>`).join('')}</ul></section>`:''}
    <details class="dxo-sec dxk-as" id="dxk-as"><summary>図の前提・比べた相手${O.L.length}匹・データの出どころ</summary>
      <h3 class="dxo-st">図の読み方</h3>
      <ul class="dxk-asl"><li>横は素早さ、縦は攻める能力。どちらも<b>その姿の型の実数値</b>（レベル50、型の性格と能力ポイント）です。</li>
        <li>縦は、物理の型なら攻撃、特殊の型なら特攻。<b>ダメージではありません</b>。ダメージは技の威力・タイプ・相手の防御か特防・特性・持ち物で変わり、攻撃と特攻は相手の受ける能力が違うので、同じ高さでも同じダメージではありません。</li>
        <li>縦の目盛りは0から始まっていません（3つの姿の差を見るため）。</li>
        <li>上がる能力がいつも得とは限りません。型で使わない能力の変化は「この型では使わない」に分けています。</li></ul>
      <h3 class="dxo-st">3つの姿の型</h3>
      <div class="dxk-tw"><table class="dxk-tb"><thead><tr><th scope="col">姿</th><th scope="col">型</th><th scope="col">素早さ</th><th scope="col">攻める能力</th><th scope="col">出どころ</th></tr></thead><tbody>
        ${F.map(x=>`<tr><th scope="row">${esc(dxgName(x.q))}</th><td>${x.e?esc(x.e.title):'型なし（最大の値で計算）'}${x.e?`<small>${esc(typeof pipNat==='function'?pipNat(x.v):'')}・${esc(dxnSpTxt(x.v.sp))}</small>`:''}</td><td>${x.spe}</td><td>${SN[x.cat]} ${x.atk}</td><td>${x.e?esc((BG_SRC[x.e.kind]||[x.e.kind])[0]):'—'}</td></tr>`).join('')}</tbody></table></div>
      <h3 class="dxo-st">比べた相手 ${O.L.length}匹</h3>
      <p class="dxk-asn">${esc(O.src)}の上位${O.L.length}匹（ガブリアスの3つの姿を除く）。相手はみな素早さが最速（能力ポイント32・素早さが上がる性格）と仮定し、こだわりスカーフ・天気・積み技・トリックルーム・まひは入れていません。同じ速さは、どちらが先に動くか運で決まります。</p>
      <ol class="dxk-ol">${opp.map(({o,v})=>`<li class="${v<I.spe?'is-slow':v===I.spe?'is-tie':'is-fast'}"><span>${esc(o.n)}${o.base?`（${esc(formInfo(o).tag||'メガ')}）`:''}</span><b>${v}</b><em>${v<I.spe?'こちらが速い':v===I.spe?'同じ速さ':'相手が速い'}</em></li>`).join('')}</ol>
      <h3 class="dxo-st">データの出どころ</h3>
      <p class="dxk-asn">種族値・タイプ・特性・弱点・覚える技は当サイトの表から。特性の説明は当サイトの文。型は「型・育成」タブと同じもの（${esc(src||'当サイトの計算')}）。メガストーンは公式の<a href="${DXN_ITEM_MD.url}" target="_blank" rel="noopener noreferrer nofollow">「使える持ち物」（M-D）</a>で${DXN_ITEM_MD.read}に確認。公式の画像は使っていません（印は当サイトの六角形）。</p>
    </details>
    <details class="dxo-sec dxo-ev"><summary>くわしい根拠（3つの姿の種族値・能力の位置・特性・技）</summary>${dxnFormsFig(p)}<h3 class="dxo-st">能力の位置</h3>${dxStatsHTML(p)}<div class="dxo-rest">${rest||''}</div></details>`;
  return `<div class="dxo dxd-o dxd-oa dxa dxg dxk" style="${st}">
    <section class="dxk-top" aria-labelledby="dxk-h">
      <h2 class="dxk-h" id="dxk-h"><span class="dxk-nw">${esc(dxgName(p))}は</span><span class="dxk-nw">相手${O.L.length}匹中</span> <span class="dxk-nw"><b>${sl}匹</b>より速い</span></h2>
      ${dxkPlot(F,p,O)}
      <p class="dxk-key"><span class="dxk-k1" aria-hidden="true"></span>遅い相手 ${sl}<span class="dxk-k2" aria-hidden="true"></span>同じ ${ti}<span class="dxk-k3" aria-hidden="true"></span>速い相手 ${O.L.length-sl-ti}<a href="#dxk-as" class="dxk-asg">前提と相手${O.L.length}匹 ›</a></p>
      <nav class="dxk-fcs" aria-label="姿を選ぶ">${F.map(card).join('')}</nav>
      <div class="dxk-pn" aria-live="polite">
        <p class="dxk-v">${esc(T.v)}</p>
        ${dxkWeak(p,R?R.q:null)}
        ${build}
        <div class="dxk-tr"><div class="dxk-g"><h3>得るもの</h3><ul>${T.G.map(li).join('')}</ul></div><div class="dxk-c"><h3>引きかえ</h3><ul>${T.C.map(li).join('')||'<li><span>元の姿と比べた大きな引きかえはありません</span></li>'}</ul></div></div>
        ${T.U.length?`<p class="dxk-u"><b>変わるが、この型では使わない</b>${T.U.map(esc).join('・')}</p>`:''}
      </div>
    </section>
    ${lower}</div>`;
}
/* 図の印・姿のカード：見出しの姿の切りかえ（その場で入れかえ）と同じ動き。キーボードで押したら同じカードへ焦点を戻す */
document.addEventListener('click',e=>{
  const t=e.target.closest&&e.target.closest('.dxk [data-dxkgo],.dxk a.dxk-fc');if(!t||e.metaKey||e.ctrlKey)return;
  const h=t.dataset.dxkgo?`#/p/${t.dataset.dxkgo}`:t.getAttribute('href'),pill=document.querySelector(`#view .fam-pills a[href="${h}"]`);if(!pill)return;
  e.preventDefault();e.stopPropagation();if(location.hash===h)return;const kb=e.detail===0;pill.click();
  const t0=Date.now(),wait=()=>{const box=document.querySelector('#ovpanel .dxk');if(!box||!box.querySelector(`.dxk-fc[href="${h}"][aria-current]`)){if(Date.now()-t0<1500)requestAnimationFrame(wait);return}
    if(kb){const n=box.querySelector(`.dxk-fc[href="${h}"]`);if(n)n.focus({preventScroll:true})}
    box.querySelectorAll('.dxk-pn').forEach(el=>{if(!(typeof reduceMotion!=='undefined'&&reduceMotion)&&el.animate)el.animate([{opacity:.35,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:280,easing:'ease-out'})})};
  requestAnimationFrame(wait);
},true);
/* 「前提と相手 ›」：たたんだ前提を開いてそこへ */
document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('.dxk-asg');if(!a)return;e.preventDefault();
  const d=document.getElementById('dxk-as');if(!d)return;d.open=true;d.scrollIntoView({block:'start',behavior:typeof reduceMotion!=='undefined'&&reduceMotion?'auto':'smooth'});const s=d.querySelector('summary');if(s)s.focus({preventScroll:true})});
