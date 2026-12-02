/* ===================== 相性ワンタップ ===================== */
const kata=q=>q.replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+0x60));
/* 小さい字と大きい字を同じに見る（2026/11/10 依頼主：「ウィンディ」と打つと正式名の「ウインディ」が出なかった）。比べる両方にかける */
const KF_S='ァィゥェォッャュョヮヵヶ',KF_L='アイウエオツヤユヨワカケ';
const kfold=s=>kata(String(s||'').normalize('NFKC')).replace(/[ァィゥェォッャュョヮヵヶ]/g,c=>KF_L[KF_S.indexOf(c)]).replace(/ヴ/g,'ブ').replace(/[ー－‐\s・]/g,'');
const nmHit=(p,q)=>{q=q.trim();const f=kfold(q);return p.n.includes(kata(q))||(p.ja&&p.ja.includes(kata(q)))||(!!f&&(kfold(p.n).includes(f)||(p.ja&&kfold(p.ja).includes(f))))||(LANG==='en'&&!!q&&p.n.toLowerCase().includes(q.toLowerCase()))};
I.cmp='<path d="M7 7h11m0 0-3-3m3 3-3 3M17 17H6m0 0 3-3m-3 3 3 3"/>';
const fmt=m=>m===.5?'½':m===.25?'¼':String(m);
const effLabel=m=>m>=4?'4倍ばつぐん':m>=2?'ばつぐん':m===1?'等倍':m===0?'こうかなし':m>=.5?'いまひとつ':'かなりいまひとつ';
const pts=m=>m>=4?2:m>=2?1:m===0?-2:m<1?-1:0;
const verd=d=>d>=2?['かなり有利','#4ec98a']:d===1?['有利','#4ec98a']:d===0?['五分','var(--dim)']:d===-1?['不利','var(--w2)']:['かなり不利','var(--w4)'];
const chipx=(t,v)=>`<span class="chip" style="background:${COL[t]}26;color:${TXT[t]};box-shadow:inset 0 0 0 1px ${COL[t]}55">${t} ×${fmt(v)}</span>`;
/* mon のタイプ一致技が相手 O に与える最大倍率(atk) と、O のタイプ一致技を mon が受ける最大倍率(def) */
function matchup(mon,O){
  const atk=Math.max(...mon.t.map(t=>mult(t,O)));
  const def=Math.max(...O.map(o=>mult(o,mon.t)));
  return{atk,def,diff:pts(atk)-pts(def)};
}
function activeTeam(){const sl=team.filter(x=>x.sel);return(sl.length?sl:team).map(x=>byNo[x.no]).filter(Boolean)}

let opp={no:null,types:[]},oppQ='';
const getRecent=()=>{try{return JSON.parse(localStorage.getItem('pcrecent')||'[]').filter(n=>byNo[n])}catch(e){return[]}};
function setOppMon(no){opp={no,types:[...byNo[no].t]};try{localStorage.setItem('pcrecent',JSON.stringify([no,...getRecent().filter(n=>n!==no)].slice(0,8)))}catch(e){}}
function setOppTypes(ts){opp={no:null,types:ts}}

function mrow(m,O){
  const r=matchup(m,O),v=verd(r.diff);
  return `<a class="row" href="#/p/${m.no}"><span class="av">${stamp(m)}</span><div class="row-m"><div class="row-t">${m.n}</div><div class="chips">${m.t.map(chip).join('')}</div><div class="mx2" style="margin-top:5px">攻め ×${fmt(r.atk)}　受け ×${fmt(r.def)}</div></div><span class="verd" style="color:${v[1]}">${v[0]}</span></a>`;
}

function oppResultHTML(){
  const O=opp.types;
  if(!O.length)return '<p class="empty" style="padding:34px 24px">相手のポケモン名を入力するか、タイプをタップしてください。<br>効く技のタイプと、出すといいポケモンがすぐ分かります。</p>';
  const mon=opp.no?byNo[opp.no]:null,tb=defTable(O);
  const strong=tb.filter(x=>x[1]>=2).sort((a,b)=>b[1]-a[1]);
  const poor=tb.filter(x=>x[1]>0&&x[1]<1).sort((a,b)=>a[1]-b[1]);
  const none=tb.filter(x=>x[1]===0);
  const clr='<button class="btn btn-s" data-clear style="flex:none;height:34px;padding:0 15px;font-size:12px;margin-left:auto">クリア</button>';
  const head=mon
    ?`<div class="opp"><span class="av">${stamp(mon)}</span><div style="min-width:0"><h3>${mon.n}</h3><div class="chips" style="margin-top:4px">${mon.t.map(chip).join('')}<span class="rt">${mon.roles.join('・')}</span></div><div class="sub" style="margin-top:4px">素早さ種族値 ${mon.s[5]}（最速 ${maxSpe(mon)}）</div></div>${clr}</div>`
    :`<div class="opp"><div><h3 style="font-size:16px">相手のタイプ</h3><div class="chips" style="margin-top:6px">${O.map(chip).join('')}</div></div>${clr}</div>`;
  const effs=strong.length
    ?`<div class="effs">${strong.map(([t,v])=>`<div class="eff${v>=4?' x4':''}" style="background:${COL[t]};color:${ONC[t]}"><i>${v>=4?'4倍':'2倍'}</i><b>${ticon(t,30)}</b><span>${t}</span></div>`).join('')}</div>`
    :'<p class="mx2" style="font-size:13px;font-weight:500;margin:0">ばつぐんを取れる技タイプはありません。</p>';
  const avoid=(poor.length||none.length)
    ?`<div style="margin-top:14px"><div class="mx2">効きにくい技タイプ（避けたい）</div><div class="chips" style="margin-top:6px">${none.map(([t])=>chipx(t,0)).join('')}${poor.map(([t,v])=>chipx(t,v)).join('')}</div></div>`:'';
  const tips=[];
  none.forEach(([t])=>tips.push(`<b>${t}</b>の技は<b>効きません</b>（こうかがない）。`));
  const x4=strong.filter(x=>x[1]>=4);
  if(x4.length)tips.push(`<b>${x4.map(x=>x[0]).join('・')}</b>の技は<b>4倍</b>です。2つのタイプの弱点が重なっています。`);
  if(!strong.length)tips.push('弱点がありません。いまひとつの技を避けて、等倍の技で押しましょう。');
  const q4=tb.filter(x=>x[1]>0&&x[1]<=.25);
  if(q4.length)tips.push(`<b>${q4.map(x=>x[0]).join('・')}</b>の技は<b>4分の1</b>まで下がります。`);
  if(O.length===2)tips.push('2タイプの相手は、それぞれの倍率を<b>かけ算</b>します（×2と×2で4倍、×2と×½で等倍）。');
  tips.push('「ばつぐん」かどうかは<b>技のタイプ</b>で決まります。ポケモン自身のタイプではありません。');
  const guard=O.map(o=>{
    const res=T.filter(d=>mult(o,[d])<1),weak=T.filter(d=>mult(o,[d])>=2);
    return `<div class="gline"><span>${chip(o)}<div class="mx2" style="margin-top:4px">の技を</div></span><div style="flex:1;min-width:0"><div class="mx2">半減・無効で受けられる</div><div class="chips" style="margin:4px 0 10px">${res.map(chip).join('')||'<span class="mx2">なし</span>'}</div><div class="mx2">ばつぐんを受ける</div><div class="chips" style="margin-top:4px">${weak.map(chip).join('')||'<span class="mx2">なし</span>'}</div></div></div>`}).join('');
  const tm=activeTeam();
  const teamHTML=tm.length
    ?`<div class="sec"><h2>あなたのパーティでは</h2><span style="font-size:11px;color:var(--mute)">強い順</span></div>`+[...tm].map(m=>({m,r:matchup(m,O)})).sort((a,b)=>b.r.diff-a.r.diff).map(x=>mrow(x.m,O)).join('')+`<p class="note">攻め＝こちらのタイプ一致技の最大倍率、受け＝相手のタイプ一致技を受ける倍率です。</p>`
    :`<div class="sec"><h2>あなたのパーティでは</h2></div><a class="row" href="#/team"><div class="row-m"><div class="row-t">パーティを登録する</div><div class="row-s">登録すると、この相手に誰を出せばいいかも分かります</div></div><span class="chev">${SVG(I.chev,18)}</span></a>`;
  const picks=P.filter(x=>x.no!==opp.no).map(x=>({x,r:matchup(x,O)})).sort((a,b)=>b.r.diff-a.r.diff||b.x.bst-a.x.bst).slice(0,8);
  return head
   +`<div class="ans"><h3>この技タイプで攻める<small>ばつぐん</small></h3>${effs}${avoid}</div>`
   +`<ul class="tips">${tips.map(t=>`<li><span>${t}</span></li>`).join('')}</ul>`
   +`<div class="ans" style="padding-top:20px"><h3>相手の技に注意<small>相手のタイプ一致技</small></h3><div class="guard">${guard}</div></div>`
   +teamHTML
   +`<div class="sec"><h2>この相手に出したいポケモン</h2><span style="font-size:11px;color:var(--mute)">全${P.length}匹から</span></div>`
   +picks.map(o=>mrow(o.x,O)).join('')
   +`<p class="note" style="padding-bottom:12px;color:var(--mute)">タイプ一致技だけで計算した目安です。技構成・特性・持ち物・素早さで結果は変わります。</p>`;
}

function matchMount(host,ctx){
  host.innerHTML=`<div class="mq">
    <div class="srch">${SVG(I.search,18)}<input data-q value="${esc(oppQ)}" placeholder="相手のポケモン名（ひらがなでもOK）" autocomplete="off" aria-label="相手のポケモン名"></div>
    <div data-sugg style="margin-top:6px"></div>
    <div class="recent" data-recent></div>
    <p class="cap2">または、相手のタイプをタップ（2つまで）</p>
    ${tkb(6,{pressed:()=>false})}
    <div data-res></div>
    ${ctx&&ctx.sheet?`<a class="row" href="#/types" data-mx style="margin-top:6px"><div class="row-m"><div class="row-t">相性の早見表を見る</div><div class="row-s">18タイプ×18タイプの一覧</div></div><span class="chev">${SVG(I.chev,18)}</span></a>`:''}
  </div>`;
  const root=host.firstElementChild;
  const q=root.querySelector('[data-q]'),sg=root.querySelector('[data-sugg]'),rc=root.querySelector('[data-recent]'),rs=root.querySelector('[data-res]');
  const draw=()=>{
    root.querySelectorAll('.tk').forEach(b=>{const on=opp.types.includes(b.dataset.t);b.setAttribute('aria-pressed',on);b.style.opacity=opp.types.length&&!on?'.4':'1'});
    const sq=oppQ.trim();
    const l=sq?P.filter(p=>nmHit(p,sq)).slice(0,6):[];
    sg.innerHTML=l.length?l.map(p=>`<button class="row" data-no="${p.no}" style="width:100%;background:none;border:0;border-bottom:1px solid var(--line);text-align:left;color:inherit;font-family:inherit"><span class="av" style="width:40px;height:40px">${stamp(p)}</span><div class="row-m"><div class="row-t">${nm(p)}</div><div class="chips">${p.t.map(chip).join('')}</div></div></button>`).join(''):(sq?'<p class="empty" style="padding:18px">見つかりません。タイプを直接選んでください。</p>':'');
    const rl=getRecent();
    rc.innerHTML=!sq&&rl.length?`<h4>最近の相手</h4><div class="pills">${rl.map(n=>`<button class="pill" data-no="${n}" aria-pressed="${opp.no===n}">${byNo[n].n}</button>`).join('')}</div>`:'';
    rs.innerHTML=oppResultHTML();
  };
  q.oninput=e=>{oppQ=e.target.value;draw()};
  q.onkeydown=e=>{if(e.key==='Enter'){const f=P.find(p=>nmHit(p,oppQ));if(f){setOppMon(f.no);oppQ='';q.value='';draw()}}};
  root.addEventListener('click',e=>{
    const nb=e.target.closest('[data-no]');
    if(nb&&root.contains(nb)){setOppMon(+nb.dataset.no);oppQ='';q.value='';draw();return}
    const tk=e.target.closest('.tk');
    if(tk){const t=tk.dataset.t;const ts=opp.no?[]:[...opp.types];const i=ts.indexOf(t);
      if(i>=0)ts.splice(i,1);else{if(ts.length>=2)ts.shift();ts.push(t)}
      setOppTypes(ts);draw();return}
    if(e.target.closest('[data-clear]')){opp={no:null,types:[]};oppQ='';q.value='';draw();return}
    if(e.target.closest('[data-mx]'))typesTab='matrix';
  });
  draw();
}

/* ---- 早見表 ---- */
function matrixHTML(){
  const tile=t=>`<span style="background:${COL[t]};color:${ONC[t]}" title="${t}">${ticon(t,13)}</span>`;
  const head=`<tr><th></th>${T.map(d=>`<th data-c="${d}">${tile(d)}</th>`).join('')}</tr>`;
  const rows=T.map(a=>`<tr data-r="${a}"><th>${tile(a)}</th>${T.map(d=>{const m=mult(a,[d]);return `<td data-c="${d}" class="${m>=2?'x2':m===0?'x0':m<1?'xh':''}">${m>=2?'2':m===0?'0':m<1?'½':''}</td>`}).join('')}</tr>`).join('');
  return `<p class="note" style="padding-top:16px">縦が<b>攻撃する技のタイプ</b>、横が<b>受けるタイプ</b>です。<b style="color:var(--w2)">2</b>はばつぐん、<b style="color:var(--r2)">½</b>はいまひとつ、<b>0</b>は効果なし、空欄は等倍。セルや見出しをタップすると、意味が下に出ます。</p>
  <table class="mtx">${head}${rows}</table><p class="note" id="mxe" style="min-height:3.6em;color:var(--fg)">タイプやセルをタップしてください。</p>`;
}
function matrixBind(body){
  const t=body.querySelector('.mtx'),ex=body.querySelector('#mxe');let hr=null,hc=null;
  t.onclick=e=>{
    const c=e.target.closest('th,td');if(!c)return;
    const tr=c.parentElement;
    if(c.tagName==='TD'){hr=tr.dataset.r;hc=c.dataset.c}
    else if(c.dataset.c){hr=null;hc=c.dataset.c}
    else if(tr.dataset.r){hr=tr.dataset.r;hc=null}
    else return;
    t.querySelectorAll('.hl').forEach(x=>x.classList.remove('hl'));
    if(hr)t.querySelectorAll(`tr[data-r="${hr}"] td, tr[data-r="${hr}"] th`).forEach(x=>x.classList.add('hl'));
    if(hc)t.querySelectorAll(`[data-c="${hc}"]`).forEach(x=>x.classList.add('hl'));
    if(hr&&hc)ex.innerHTML=`<b>${hr}</b>の技 → <b>${hc}</b>タイプ：<b>${effLabel(mult(hr,[hc]))}</b>（×${fmt(mult(hr,[hc]))}）`;
    else if(hr)ex.innerHTML=`<b>${hr}</b>の技がばつぐん：${T.filter(d=>mult(hr,[d])>=2).join('・')||'なし'}<br>いまひとつ：${T.filter(d=>mult(hr,[d])>0&&mult(hr,[d])<1).join('・')||'なし'}　効果なし：${T.filter(d=>mult(hr,[d])===0).join('・')||'なし'}`;
    else ex.innerHTML=`<b>${hc}</b>タイプが受けて<b>ばつぐん</b>になる技：${T.filter(a=>mult(a,[hc])>=2).join('・')||'なし'}<br>いまひとつ：${T.filter(a=>mult(a,[hc])>0&&mult(a,[hc])<1).join('・')||'なし'}　効果なし：${T.filter(a=>mult(a,[hc])===0).join('・')||'なし'}`;
  };
}

/* ---- 相性ページ ---- */
let typesTab='lookup';
function typesView(){
  setHeader('タイプ相性','#/tools');
  V.innerHTML=`<div class="pills" id="tp2" style="padding-top:14px"><button class="pill" data-m="lookup">相手から調べる</button><button class="pill" data-m="matrix">早見表</button></div><div id="tbody"></div>`;
  const body=document.getElementById('tbody');
  const show=()=>{
    V.querySelectorAll('#tp2 .pill').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===typesTab));
    if(typesTab==='lookup')matchMount(body,{});
    else{body.innerHTML=matrixHTML();matrixBind(body)}
  };
  V.querySelectorAll('#tp2 .pill').forEach(b=>b.onclick=()=>{typesTab=b.dataset.m;show()});
  show();
}

/* ---- 全画面から開く相性シート ---- */
const sheet=document.getElementById('sheet'),sbody=document.getElementById('sheet-body');
let sheetOpen=false,lastFocus=null;
function openSheet(pre){
  if(pre&&pre.no)setOppMon(pre.no);else if(pre&&pre.types)setOppTypes(pre.types);
  oppQ='';lastFocus=document.activeElement;
  document.getElementById('sheet-t').textContent='相性を調べる';
  sheet.hidden=false;sheetOpen=true;document.body.style.overflow='hidden';
  matchMount(sbody,{sheet:true});
  sbody.scrollTop=0;
  const cb=sheet.querySelector('.ibtn');if(cb)cb.focus();
}
function closeSheet(anim){
  if(anim&&sheetOpen&&!reduceMotion){sheet.classList.add('closing');setTimeout(()=>{sheet.classList.remove('closing');closeSheet()},210);return}
  if(!sheetOpen)return;
  sheet.hidden=true;sheetOpen=false;document.body.style.overflow='';sbody.innerHTML='';
  if(lastFocus&&lastFocus.focus)lastFocus.focus();
}
sheet.addEventListener('click',e=>{if(e.target.closest('[data-close]'))closeSheet(true)});
addEventListener('keydown',e=>{if(e.key==='Escape')closeSheet(true)});
/* 下にスワイプで閉じる */
(()=>{
  const hd=sheet.querySelector('.sheet-h'),pn=sheet.querySelector('.sheet-p');let y0=null,dy=0,t0=0;
  const down=e=>{if(e.target.closest('button'))return;y0=e.clientY;dy=0;t0=performance.now();pn.style.transition='none';hd.setPointerCapture&&hd.setPointerCapture(e.pointerId)};
  const move=e=>{if(y0==null)return;dy=Math.max(0,e.clientY-y0);pn.style.transform=`translateY(${dy}px)`};
  const up=()=>{if(y0==null)return;const v=dy/Math.max(1,performance.now()-t0);y0=null;
    pn.style.transition='transform .25s cubic-bezier(.2,.8,.2,1)';
    if(dy>110||v>.6){pn.style.transform='translateY(100%)';setTimeout(()=>{pn.style.transform='';pn.style.transition='';closeSheet()},230)}
    else{pn.style.transform='';setTimeout(()=>pn.style.transition='',260)}};
  hd.addEventListener('pointerdown',down);hd.addEventListener('pointermove',move);
  hd.addEventListener('pointerup',up);hd.addEventListener('pointercancel',up);
})();
/* ホーム（とタイムライン）では投稿のボタン（46-ptr.js の fabPost）、ほかの画面では相性を調べる */
document.getElementById('fab').onclick=()=>{if(typeof fabIsPost==='function'&&fabIsPost())fabPost();else if(typeof qaRun==='function')qaRun();else openSheet()};  /* ほかの画面は⚡の設定（64-quick.js） */


/* ===================== ポケモンを選ぶ（名前を打って絞り込む） =====================
   長い一覧から探さなくていいように、ボタン → 名前を入れる欄＋候補の一覧（打つたびに絞り込む）。
   monField(属性, 番号)：見えない <select>（元の処理はそのまま動く）＋ボタン。選ぶと select の change が起きる。 */
const monRecent=()=>lsJ('pcmonrecent',[]);
const monField=(attrs,no,show)=>{const p=byNo[show]||byNo[no];return `<span class="mpick-w"><select class="sel" ${attrs} hidden>${P.map(q=>`<option value="${q.no}"${q.no===no?' selected':''}>${q.n}</option>`).join('')}</select>
  <button type="button" class="mpick" aria-label="ポケモンを選ぶ">${p?`<span class="av">${stamp(p)}</span><span class="mpick-n">${nm(p)}</span>`:'<b>ポケモンを選ぶ</b>'}<span class="mpick-s">${SVG(I.search,17)}</span></button></span>`};
/* opt.add：パーティに追加するとき（パーティにいる匹は出さない）
   スマホは画面いっぱいに開き、キーボードが出ても見える高さ（visualViewport）に合わせる。iPhone でキーボードを出すと、下から出る形だと上がずれて空白ができるため */
/* ポケモンを選ぶ画面。2026/11/12 依頼主：乗換案内のアプリのように、上の丸いアイコンで「履歴・お気に入り・環境上位・パーティ・すべて」を切りかえる（画面は移らない）。
   ・履歴＝pcmonrecent（ここで選んだ匹＋図鑑のページを開いた匹、20匹まで）。お気に入り＝72-favs.js の favList（メガの姿は元の姿で出す）。
     環境上位＝ランクバトルの使用率の集計 META.rank の上位30匹。パーティ＝いま選んでいるパーティ。すべて＝P。
   ・名前を打つと、どのカテゴリでも全部のポケモンから探す（前と同じ）。最後に開いたカテゴリは端末に覚える（pcmptab、はじめは「すべて」）。
   ・opt.add（パーティに足す）のときは、パーティにいる匹は前と同じく出さず、パーティのカテゴリでは薄くして選べないようにする
   ・opt.multi（2026/11/12）：選んでも閉じずに続けて選ぶ。opt.multi(番号)→{ok,msg,n,max,full}（足す・重なり・上限の判定は呼ぶ側）。
     上に opt.slots()（いま入っている番号）を小さく並べ、何匹目かを知らせる。上限に届いたら少し待って閉じる。閉じたら null を返す */
const MP_CATS=[['hist','履歴','clock'],['fav','お気に入り','star'],['top','環境上位','trophy'],['party','パーティ','grid'],['all','すべて','list']];
const MP_TOP_N=30;
function pickMon(cur,opt={}){
  return new Promise(res=>{
    const full=!matchMedia('(min-width:700px)').matches;
    /* opt.calc（ダメージ計算、2026/11/30 依頼主）：お気に入りはメガの姿のまま出し、「マイポケモン」（3つのパーティの育成を登録した匹）を足す。
       選ぶと {no, src, ref} を返す（no はメガの番号のこともある＝計算の画面が resolveForm で元の姿＋メガストーンに直す） */
    const CATS=opt.calc&&typeof CALC_MP_CATS!=='undefined'?CALC_MP_CATS:MP_CATS;
    let cat=lsJ(opt.calc?'pcmptabc':'pcmptab',opt.calc?'mine':'all');if(!CATS.some(c=>c[0]===cat))cat='all';
    const o=document.createElement('div');o.className='psheet mpsheet'+(full?' mpfull':'');
    o.innerHTML=`<div class="psheet-bg"></div><div class="psheet-p" role="dialog" aria-modal="true" aria-label="ポケモンを選ぶ">
      <div class="mp-top"><div class="srch">${SVG(I.search,18)}<input id="mp-q" placeholder="ポケモン名を入力（ひらがなOK）" autocomplete="off" enterkeyhint="done" aria-label="ポケモン名"></div>${full?`<button class="mp-x">${opt.multi?'完了':'やめる'}</button>`:''}</div>
      <div class="mp-cats" role="tablist" aria-label="表示するポケモン">${CATS.map(([k,t,ic])=>`<button class="mp-cat" role="tab" data-cat="${k}" aria-selected="${k===cat}"><span class="mp-ci">${SVG(I[ic]||I.list,22)}</span><span class="mp-ct">${t}</span></button>`).join('')}</div>
      ${opt.multi?'<div class="mp-pt" id="mp-pt"></div><div class="mp-st" id="mp-st" role="status" aria-live="polite"></div>':''}
      <div class="mp-list" id="mp-list" role="tabpanel"></div>${full?'':`<button class="psheet-x">${opt.multi?'完了':'やめる'}</button>`}</div>`;
    /* ページそのものでスクロールしているとき（ROOT_SCROLL）は、閉じたあと元の位置に戻す（0 に戻すと一番上へ飛んでしまう） */
    const mpY0=scrY();
    const vv=window.visualViewport,fit=()=>{if(!full||!vv)return;o.style.top=vv.offsetTop+'px';o.style.height=vv.height+'px'};
    if(full&&vv){fit();vv.addEventListener('resize',fit);vv.addEventListener('scroll',fit)}
    document.body.appendChild(o);requestAnimationFrame(()=>o.classList.add('on'));
    const q=o.querySelector('#mp-q'),list=o.querySelector('#mp-list'),cats=o.querySelector('.mp-cats');
    const onFav=()=>{if(cat==='fav'&&!q.value.trim())draw()};
    document.addEventListener('pcfav',onFav);
    let fin=false;
    const done=v=>{if(fin)return;fin=true;if(full&&vv){vv.removeEventListener('resize',fit);vv.removeEventListener('scroll',fit)}
      document.removeEventListener('pcfav',onFav);
      /* 2026/11/09 フィードバック（2匹目を選んだあと先に進めない）：iPhone はキーボードを出したまま欄を消すと、画面のずれが残って押した場所と反応する場所が食い違うことがある。先にキーボードを閉じ、ずれを戻す */
      try{q.blur();if(document.activeElement&&document.activeElement.blur)document.activeElement.blur()}catch(e){}
      if(full)setTimeout(()=>{try{if(ROOT_SCROLL)scrTo(0,mpY0);else{window.scrollTo(0,0);document.documentElement.scrollTop=0}}catch(e){}},60);
      o.classList.remove('on');setTimeout(()=>o.remove(),180);const rn=v&&typeof v==='object'?v.no:v;if(rn){lsW('pcmonrecent',[rn,...monRecent().filter(x=>x!==rn)].slice(0,typeof MON_RECENT_N!=='undefined'?MON_RECENT_N:8))}res(v)};
    const inTeam=p=>team.some(x=>x.no===p.no),hide=p=>opt.add&&inTeam(p);
    const fav=no=>typeof favBtn==='function'?favBtn(no,{cls:'mp-fav'}):'';
    const row=p=>`<button class="row mp-r${p.no===cur?' on':''}" data-no="${p.no}"><span class="av">${stamp(p)}</span><div class="row-m"><div class="row-t">${nm(p)}</div><div class="chips">${p.t.map(chip).join('')}</div></div>${fav(p.no)}</button>`;
    const rowOff=p=>`<div class="row mp-r mp-off" aria-disabled="true"><span class="av">${stamp(p)}</span><div class="row-m"><div class="row-t">${nm(p)}</div><div class="mp-off-t">パーティに入っています</div></div>${fav(p.no)}</div>`;
    const sec=t=>`<div class="mp-h">${t}</div>`;
    const empty=(ic,h,t,btn='')=>`<div class="mp-empty"><span class="mp-ei">${SVG(I[ic]||I.list,28)}</span><b>${h}</b><p>${t}</p>${btn}</div>`;
    const inP=new Set(P.map(p=>p.no));
    const base=p=>p&&(p.base?byNo[p.base]:p);
    const uniq=a=>{const s=new Set();return a.filter(p=>p&&(inP.has(p.no)||(opt.calc&&p.mega))&&!s.has(p.no)&&s.add(p.no))};
    const draw=()=>{const t=q.value.trim();
      cats.classList.toggle('mp-dim',!!t);
      if(t){const hit=P.filter(p=>nmHit(p,t)&&!hide(p));
        /* 名前の先頭が合うものを上に */
        const k=kata(t).toLowerCase(),kf=kfold(t),head=p=>p.n.toLowerCase().startsWith(k)||(p.ja&&p.ja.startsWith(kata(t)))||(!!kf&&kfold(p.n).startsWith(kf));
        hit.sort((a,b)=>head(b)-head(a));
        list.innerHTML=sec('すべてのポケモンから検索')+(hit.length?hit.slice(0,60).map(row).join(''):'<p class="empty" style="padding:28px 16px">見つかりません</p>');return}
      if(cat==='hist'){const l=uniq(monRecent().map(n=>base(byNo[n]))).filter(p=>!hide(p));
        list.innerHTML=l.length?sec('最近選んだ・見たポケモン')+l.map(row).join(''):empty('clock','履歴はまだありません','ポケモンを選んだり、図鑑のページを開いたりすると、ここに表示されます。')}
      else if(cat==='fav'){const l=uniq((typeof favList==='function'?favList():[]).map(n=>opt.calc?byNo[n]:base(byNo[n]))).filter(p=>!hide(p));
        list.innerHTML=l.length?sec('お気に入り（新しく登録した順）')+l.map(row).join('')
          :empty('star','お気に入りはまだありません','図鑑の一覧や図鑑のページ、この画面にある☆を押すと、お気に入りに登録できます。')}
      else if(cat==='top'){const ready=typeof META!=='undefined'&&META.rank&&META.rank.length;
        if(ready){const l=uniq(META.rank.slice(0,MP_TOP_N).map(r=>base(byNo[+r.no]))).filter(p=>!hide(p));
          list.innerHTML=l.length?sec(`ランクバトルの使用率 上位${MP_TOP_N}匹`)+l.map(row).join(''):empty('trophy','表示できるポケモンがいません','環境上位のポケモンは、すべてパーティに入っています。')}
        else if(typeof META!=='undefined'&&META.st==='fail')list.innerHTML=empty('trophy','ランキングを読み込めませんでした','ランクバトルの使用率の集計を読み込めませんでした。通信できる場所で、もう一度お試しください。','<button class="btn btn-s" id="mp-retry">もう一度読み込む</button>');
        else{list.innerHTML=empty('trophy','ランキングを読み込んでいます','ランクバトルの使用率の集計を読み込んでいます。少しお待ちください。');
          if(typeof metaLoad==='function')metaLoad().catch(()=>{}).then(()=>{if(o.isConnected&&cat==='top'&&!q.value.trim())draw()})}
        const rb=list.querySelector('#mp-retry');if(rb)rb.onclick=()=>{META.st='idle';META.p=null;draw()}}
      else if(cat==='mine'&&opt.calc&&typeof calcMineRowsHTML==='function'){list.innerHTML=calcMineRowsHTML(cur,{sec,empty})}
      else if(cat==='party'){const l=team.map(x=>byNo[x.no]).filter(Boolean);
        list.innerHTML=l.length?sec(opt.add?'いまのパーティ（入っている匹は選べません）':'いまのパーティ')+l.map(p=>opt.add?rowOff(p):row(p)).join('')
          :empty('grid','パーティにまだポケモンがいません','パーティの画面の「追加する」からポケモンを入れると、ここに表示されます。')}
      else list.innerHTML=sec('すべてのポケモン')+P.filter(p=>!hide(p)).map(row).join('');
    };
    const setCat=k=>{cat=k;try{localStorage.setItem(opt.calc?'pcmptabc':'pcmptab',JSON.stringify(k))}catch(e){}
      cats.querySelectorAll('.mp-cat').forEach(b=>b.setAttribute('aria-selected',b.dataset.cat===k));
      if(q.value){q.value=''}draw();list.scrollTop=0};
    cats.onclick=e=>{const b=e.target.closest('.mp-cat');if(b)setCat(b.dataset.cat)};
    cats.onkeydown=e=>{if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;const i=CATS.findIndex(c=>c[0]===cat),n=CATS[(i+(e.key==='ArrowRight'?1:CATS.length-1))%CATS.length][0];setCat(n);cats.querySelector(`[data-cat="${n}"]`).focus()};
    /* 続けて選ぶ（opt.multi）：選んだら呼ぶ側に足してもらい、閉じずに一覧と上の並びを描き直す */
    const st=o.querySelector('#mp-st'),pt=o.querySelector('#mp-pt');let closing=false;
    const slotsDraw=()=>{if(!pt)return;const a=(opt.slots?opt.slots():[]).slice(0,opt.max||6),mx=opt.max||6;
      pt.innerHTML=`<span class="mp-pt-n">パーティ <b>${a.length}</b>/${mx}</span><span class="mp-pt-s">${Array.from({length:mx},(_,i)=>{const p=byNo[a[i]];return p?`<span class="mp-pt-i" title="${esc(p.n)}">${stamp(p)}</span>`:'<span class="mp-pt-i mp-pt-e"></span>'}).join('')}</span>`};
    /* 計算の画面：マイポケモンの行は {src:'mine',ref}、ほかは {no}（出どころは計算の画面が決める） */
    const pickEl=b=>{if(opt.calc){const r=b.dataset.ref;if(r){const [t,i,no]=r.split(':').map(Number);done({no,src:'mine',ref:{t,i,no}})}else done({no:+b.dataset.no});return}pick(+b.dataset.no)};
    const pick=no=>{if(closing)return;if(!opt.multi){done(no);return}
      const r=opt.multi(no)||{};const p=byNo[no];
      if(!r.ok){st.textContent=r.msg||'選べませんでした';st.dataset.k='ng';if(r.full){closing=true;setTimeout(()=>done(null),900)}return}
      lsW('pcmonrecent',[no,...monRecent().filter(x=>x!==no)].slice(0,typeof MON_RECENT_N!=='undefined'?MON_RECENT_N:8));
      st.dataset.k='ok';
      st.textContent=r.full?`${p?p.n:''}を追加しました。${r.max||6}匹そろいました`:`${p?p.n:''}を追加しました（${r.n}/${r.max||6}）。続けて選べます`;
      if(q.value){q.value=''}const y=list.scrollTop;draw();list.scrollTop=y;slotsDraw();
      if(r.full){closing=true;setTimeout(()=>done(null),900)}};
    slotsDraw();
    q.oninput=draw;
    q.onkeydown=e=>{if(e.key==='Enter'){const b=list.querySelector('[data-no]');if(b)pickEl(b)}};
    list.onclick=e=>{const b=e.target.closest('[data-no]');if(b)pickEl(b)};
    o.querySelector('.psheet-bg').onclick=()=>done(null);o.querySelector('.psheet-x,.mp-x').onclick=()=>done(null);
    draw();if(!(opt.multi&&full))q.focus();
  });
}
document.addEventListener('click',async e=>{
  const b=e.target.closest('.mpick');if(!b)return;e.preventDefault();
  const sel=b.parentNode.querySelector('select');
  /* ダメージ計算の欄（data-calcpick）：選んだもの（姿・マイポケモン）をそのまま pcpick で渡す。select の値には入れない（メガの番号は select に無いため） */
  if(sel.hasAttribute('data-calcpick')){const v=await pickMon(+sel.dataset.show||+sel.value,{calc:true});if(v)sel.dispatchEvent(new CustomEvent('pcpick',{detail:v}));return}
  const v=await pickMon(+sel.value);
  if(v&&String(v)!==sel.value){sel.value=String(v);sel.dispatchEvent(new Event('change',{bubbles:true}))}
});
