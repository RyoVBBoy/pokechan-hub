/* ===================== パーティを画像で共有する・共有されたパーティを見る（2026/11/04 依頼主の要望：利用者を増やすため） =====================
   ・パーティの画面の「画像で共有」：6匹（名前・タイプ・持ち物・技）を1枚の画像（1200×675）にする。
     iPhone など共有できる端末では、画像＋文＋リンクをそのまま X などに送る（端末の共有の画面）。
     できない端末（パソコン）は、画像を見せて「画像を保存」「X に投稿」（画像はあとから付ける）。
   ・共有のリンクは https://サイト/t/445-149-… 。Cloudflare Pages の functions/t/[[path]].js が、X に貼ったときの
     題名・説明・画像（og）を返してから #/share/445-149-… に移る。#/share は「見るだけ」の画面で、
     自分のパーティを勝手に書きかえない（「このパーティを使う」を押したときだけ空いている枠に入れる）。 */
const SITE_BASE=()=>/^https?:/.test(location.protocol)?location.origin:'https://game-kids.app';
const shareNos=list=>list.map(x=>x.no).filter(n=>byNo[n]).slice(0,6);
const shareLink=nos=>SITE_BASE()+'/t/'+nos.join('-');
/* 画像を作る */
function svgImg(svg,w,h){
  /* 画面の CSS が効かないので、図形の線の色をここで決める */
  const s=svg.replace('<svg ',`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" `).replace('<defs>','<style>.rg-ring{fill:none;stroke:rgba(255,255,255,.28);stroke-width:1.2}</style><defs>');
  return new Promise(res=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>res(null);i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s)});
}
function rrect(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()}
function fitText(g,t,maxW){if(g.measureText(t).width<=maxW)return t;while(t.length>1&&g.measureText(t+'…').width>maxW)t=t.slice(0,-1);return t+'…'}
async function teamCard(list,title,noLogo){
  const W=1200,H=675,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
  const FF='"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Yu Gothic",Meiryo,sans-serif';
  /* 背景 */
  const bg=g.createLinearGradient(0,0,W,H);bg.addColorStop(0,'#0b1220');bg.addColorStop(1,'#16102a');g.fillStyle=bg;g.fillRect(0,0,W,H);
  const glow=(x,y,r,col)=>{const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,col);gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,W,H)};
  glow(120,60,520,'rgba(29,155,240,.22)');glow(1120,640,560,'rgba(120,86,255,.18)');
  /* 見出し */
  g.fillStyle='#fff';g.font=`800 40px ${FF}`;g.textBaseline='alphabetic';g.fillText(fitText(g,title||'マイパーティ',820),56,78);
  g.fillStyle='rgba(255,255,255,.6)';g.font=`600 22px ${FF}`;g.fillText('ポケモンチャンピオンズ',58,112);
  /* 6匹 */
  const cw=352,ch=226,gx=24,x0=56,y0=140;
  for(let k=0;k<6;k++){
    const x=x0+(k%3)*(cw+gx),y=y0+Math.floor(k/3)*(ch+gx),e=list[k];
    rrect(g,x,y,cw,ch,22);g.fillStyle='rgba(255,255,255,.07)';g.fill();g.strokeStyle='rgba(255,255,255,.14)';g.lineWidth=2;g.stroke();
    if(!e||!byNo[e.no])continue;
    const p=byNo[e.no],im=await svgImg(stamp(p),96,96);if(im)g.drawImage(im,x+18,y+18,96,96);
    const fi=formInfo(p);
    g.fillStyle='#fff';g.font=`800 28px ${FF}`;g.fillText(fitText(g,fi.base,cw-140),x+128,y+52);
    if(fi.tag){g.fillStyle='rgba(255,255,255,.6)';g.font=`700 16px ${FF}`;g.fillText(fitText(g,fi.tag,cw-140),x+128,y+76)}
    /* タイプ */
    let tx=x+128;const ty=y+(fi.tag?88:70);g.font=`700 16px ${FF}`;
    p.t.forEach(t=>{const w=g.measureText(t).width+22;rrect(g,tx,ty,w,28,14);g.fillStyle=COL[t];g.fill();g.fillStyle=ONC[t]||'#fff';g.fillText(t,tx+11,ty+20);tx+=w+6});
    /* 持ち物・技 */
    const s=e.set||{},it=s.it&&s.it.k?ITEMN[s.it.k]:'',mv=(s.mv||[]).filter(m=>m&&m.id).map(m=>mName(m.id)).slice(0,4);
    g.font=`700 18px ${FF}`;g.fillStyle='rgba(255,255,255,.85)';
    if(it)g.fillText(fitText(g,'持ち物：'+it,cw-36),x+18,y+142);
    g.font=`600 17px ${FF}`;g.fillStyle='rgba(255,255,255,.72)';
    mv.forEach((m,i)=>g.fillText(fitText(g,m,(cw-48)/2),x+18+(i%2)*((cw-36)/2),y+(it?172:150)+Math.floor(i/2)*26));
  }
  /* 下：サイトの名前とアドレス */
  const logo=noLogo?null:await new Promise(res=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>res(null);i.src='logo.png'});
  if(logo)g.drawImage(logo,W-56-300-46,y0-96,38,38);
  g.fillStyle='#fff';g.font=`800 26px ${FF}`;g.textAlign='right';g.fillText('Game Kid/s',W-56,y0-68);
  g.fillStyle='rgba(255,255,255,.55)';g.font=`600 18px ${FF}`;g.fillText(SITE_BASE().replace(/^https?:\/\//,''),W-56,y0-42);g.textAlign='left';
  /* マークの画像が読めない場所（file:// など）では画像を書き出せないので、マークなしで作り直す */
  try{return await new Promise((r,j)=>{try{c.toBlob(r,'image/png')}catch(e){j(e)}})}catch(e){if(noLogo)throw e;return teamCard(list,title,true)}
}
/* 共有のボタン */
async function shareTeamImage(){
  if(!team.length){toast('パーティが空です');return}
  const nos=shareNos(team),url=shareLink(nos),name=teamName(TEAMS.cur);
  const text=`${name}：${nos.map(n=>formInfo(byNo[n]).base).join('・')}\n#ポケモンチャンピオンズ #GameKids`;
  let blob;try{blob=await teamCard(team,name)}catch(e){blob=null}
  const file=blob&&new File([blob],'party.png',{type:'image/png'});
  if(file&&navigator.canShare&&navigator.canShare({files:[file]})){
    try{await navigator.share({files:[file],text:text+'\n'+url});return}catch(e){if(e&&e.name==='AbortError')return}
  }
  shareSheet(blob,text,url);
}
function shareSheet(blob,text,url){
  const src=blob?URL.createObjectURL(blob):'';
  const o=document.createElement('div');o.className='psheet';
  o.innerHTML=`<div class="psheet-bg"></div><div class="psheet-p" role="dialog" aria-modal="true" aria-label="パーティを共有">
    <h3>パーティを共有</h3>${src?`<img class="shr-img" src="${src}" alt="パーティの画像">`:''}
    <p>X に投稿するときは、先に「画像を保存」を押して、投稿の画面で画像を付けてください。</p>
    <div class="btns" style="padding:4px 0 8px;flex-wrap:wrap">
      ${src?`<a class="btn btn-s" href="${src}" download="party.png">画像を保存</a>`:''}
      <a class="btn btn-p" href="https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}" target="_blank" rel="noopener">X に投稿</a>
      <button class="btn btn-s" data-copy>リンクをコピー</button></div>
    <button class="psheet-x">閉じる</button></div>`;
  document.body.appendChild(o);requestAnimationFrame(()=>o.classList.add('on'));
  const close=()=>{o.classList.remove('on');setTimeout(()=>{o.remove();if(src)URL.revokeObjectURL(src)},180)};
  o.querySelector('.psheet-bg').onclick=o.querySelector('.psheet-x').onclick=close;addEventListener('hashchange',close,{once:true});
  o.querySelector('[data-copy]').onclick=()=>(navigator.clipboard?navigator.clipboard.writeText(url):Promise.reject()).then(()=>toast('リンクをコピーしました')).catch(()=>prompt('リンクをコピーしてください',url));
}
/* 共有されたパーティを見る（#/share/445-149-…）：自分のパーティは変えない */
function shareView(arg){
  setHeader('共有されたパーティ','#/');
  const nos=[...new Set(String(arg||'').split('-').map(Number).filter(n=>byNo[n]))].slice(0,6);
  if(!nos.length){V.innerHTML='<p class="empty">パーティが見つかりません。</p>';return}
  V.innerHTML=`<p class="note" style="padding-top:14px">ほかの人が共有したパーティです。</p>
    ${nos.map(n=>{const p=byNo[n];return `<a class="row" href="#/p/${n}"><span class="av">${stamp(p)}</span><div class="row-m"><div class="row-t">${nm(p)}</div><div class="chips">${p.t.map(chip).join('')}<span class="rt">${p.roles.join('・')}</span></div></div><div class="row-n"><b>${p.bst}</b><span>合計</span></div></a>`}).join('')}
    <div class="btns" style="flex-wrap:wrap"><button class="btn btn-p" id="sh-use">このパーティを使う</button><button class="btn btn-s" id="sh-opp">選出アシストで相手にする</button></div>
    <p class="note" style="color:var(--mute)">「このパーティを使う」を押すと、空いているパーティの枠に入ります（いまのパーティは消えません）。</p>`;
  document.getElementById('sh-use').onclick=()=>useTeam('',nos.map(no=>({no})));
  document.getElementById('sh-opp').onclick=()=>{opp6=nos.slice();saveOpp6();nav('#/assist')};
}

/* ===================== 「〇〇の対策・倒し方」（検索向けの静的ページ counter/番号/ で使う。2026/11/04） =====================
   相手（p）は使用率の高い型（detSet）、こちらは合計種族値の高い60匹＋メガ20匹（gmOpps）をそれぞれの使用率の高い型で、
   お互いの最大ダメージ（estHit）と素早さで比べる。
   ・上から倒せる：こちらが速く、1回で倒せる
   ・強く出られる：こちらが半分以上削れて、相手からは半分未満
   ・受けられる：相手の攻撃が35%未満
   ・気をつけたい：相手から半分以上受けて、こちらは3割未満しか削れない */
function monCounters(p){
  const spd=m=>m.st[5]*(m.item==='choicescarf'?1.5:1);
  /* 対象はそのページの姿で計算する（formSet：元の姿のページでメガストーンの型は使わない。2026/11/20 RC2） */
  const FS=formSet(p),set0=FS.set,kind=FS.kind,note=FS.note;
  if(!set0)throw new Error('form:'+(FS.why||'insufficient-data'));
  const T=mkMon(p,'op',set0);
  /* 姿が決められない型は計算しない（理由を返す） */
  if(T.formErr)return{err:T.formErr,ohko:[],strong:[],wall:[],threat:[],spd:0,set:set0,kind,note,form:T.p,skipped:0};
  /* 相手役の行の名前・リンクは「計算した姿」（M.p）。使用率の高い型がメガストーンを持つと、元の姿の名前でメガの姿を計算していたため。
     同じ姿は1回だけ（gmOpps の順で先の行）。対象と同じ姿は除く */
  const seen=new Set([T.p.no]);let skipped=0;
  const rows=gmOpps().filter(q=>q.no!==p.no&&(q.base||q.no)!==p.no).map(q=>{
    const set=q.base&&byNo[q.base]?{...detSet(byNo[q.base]),ab:q.ab,item:null}:detSet(q);
    const M=mkMon(q,'me',set);if(M.formErr){skipped++;return null}
    if(seen.has(M.p.no))return null;seen.add(M.p.no);
    const a=estHit(M,T),b=estHit(T,M);
    /* 計算に入れた前提（2026/11/20）：素早さはこだわりスカーフを1.5倍で入れている。estHit は1回のダメージだけで、きあいのタスキ・がんじょう・ばけのかわは見ていない */
    /* 「上から一撃」は言い切りすぎないよう（G07・2026/12/02）、こちらの乱数がいちばん低いときでも1回で倒せるか（きあいのタスキ・がんじょう・ばけのかわ・マルチスケイル込み＝dgBest の nMin）を確かめた相手だけにする。
       前は、ふつうの乱数（estHit）で100%以上なら「一撃」としていた。見積もりで一撃だが確定でない相手は「強く出られる」に入れる */
    const fast=spd(M)>spd(T);let sure=false;
    if(fast&&a.pct>=100&&typeof dgBest==='function'){try{const x=dgBest(M,T);sure=!!x&&x.nMin===1}catch(e){}}
    return{q:M.p,from:q,my:a.pct,their:b.pct,mv:a.mv&&a.mv.n,tmv:b.mv&&b.mv.n,fast,sure,scarf:M.item==='choicescarf',tScarf:T.item==='choicescarf',mHold:brHold(M)}}).filter(Boolean);
  const by=(f,s)=>rows.filter(f).sort(s).slice(0,8);
  return{
    ohko:by(r=>r.fast&&r.my>=100&&r.sure,(x,y)=>y.my-x.my),
    strong:by(r=>r.my>=50&&r.their<50&&!(r.fast&&r.my>=100&&r.sure),(x,y)=>(y.my-y.their)-(x.my-x.their)),
    wall:by(r=>r.their<35,(x,y)=>x.their-y.their),
    threat:by(r=>r.their>=50&&r.my<30,(x,y)=>(y.their-y.my)-(x.their-x.my)),
    spd:Math.round(spd(T)),set:set0,kind,note,form:T.p,skipped,tHold:brHold(T),
    /* 画面・検索向けページに出す前提（G07）：どれも型を決めた見積もりで、実際の対戦で必ずそうなるとは限らない */
    premise:'どれも、それぞれの型（ランクバトルの集計を読めたときはその型、読めないときは当サイトが組んだ型）どうしの1対1の見積もりです。相手の育成・持ち物・交代・急所・命中・天気やフィールド・積み技で結果は変わります。'};
}
/* ===================== ゲームのデータの添付（2026/12/01、多ゲームの段取り3） =====================
   投稿・メッセージに、パーティの「変えられない写し」を付ける。{game:'pokechamp',kind:'team',v:1,data:{name,mons:[{no,set:{ab,it,mv,sp,up,dn}}]}}
   サーバー（social.js の ATT_KINDS）が形を確かめて、そのまま残す。あとで自分のパーティを変えても、付けた写しは変わらない。
   表示はゲームごとの ATT_VIEW（知らないゲーム・版は「表示できません」）。受け取った人は「パーティを見る」「自分のパーティに入れる」 */
/* パーティの1匹（{no,set}）→ 写しの1匹 */
function attMon(x){const s=x.set,o={no:x.no};
  if(s)o.set={ab:s.ab&&s.ab.k||null,it:s.it&&s.it.k||null,mv:(s.mv||[]).map(m=>m&&+m.id).filter(Boolean).slice(0,4),sp:Array.isArray(s.sp)&&s.sp.length===6?s.sp:null,up:Number.isInteger(s.up)?s.up:-1,dn:Number.isInteger(s.dn)?s.dn:-1};
  return o}
function attTeamFrom(list,name){
  return{game:'pokechamp',kind:'team',v:1,data:{name:String(name||'').slice(0,20),mons:list.filter(x=>byNo[x.no]).slice(0,6).map(attMon)}};
}
/* 写しの1匹 → パーティの形 */
const attMonEntry=m=>({no:m.no,set:m.set?{ab:m.set.ab?{k:m.set.ab}:null,it:m.set.it?{k:m.set.it}:null,mv:(m.set.mv||[]).map(id=>({id})),sp:m.set.sp,up:m.set.up,dn:m.set.dn}:null});
/* ダメージ計算の画面の1匹（CS.a・CS.d）→ 写しの1匹 */
const attCalcMon=X=>({no:X.no,set:{ab:X.ab||null,it:X.item||null,mv:(X.moves||[]).map(m=>m&&+m.id).filter(Boolean).slice(0,4),sp:Array.isArray(X.sp)?X.sp:null,up:Number.isInteger(X.up)?X.up:-1,dn:Number.isInteger(X.dn)?X.dn:-1}});
/* 添付の短い名前（投稿欄・メッセージの札） */
function attLabel(a){const d=a&&a.data||{},n=no=>byNo[no]?byNo[no].n:'';
  return a.kind==='team'?`パーティ：${d.name||'パーティ'}（${(d.mons||[]).length}匹）`:a.kind==='build'?`育成：${n(d.mon&&d.mon.no)}`:a.kind==='cmp'?`比較：${n(d.a)}と${n(d.b)}`:a.kind==='calc'?`計算：${n(d.a&&d.a.no)}→${n(d.d&&d.d.no)}`:'ゲームのデータ'}
/* 写し → パーティの形（cleanSet が、その匹が覚えない技・持てない特性を外す） */
const attTeamList=d=>(d&&d.mons||[]).filter(m=>byNo[m.no]).map(attMonEntry);
const ATT_VIEW={pokechamp:{team:(d,raw)=>{
  const ms=(d.mons||[]).filter(m=>byNo[m.no]);if(!ms.length)return '';
  return `<div class="att att-team" data-attj="${esc(raw)}"><div class="att-h">${SVG(I.team||I.grid,15)}<b data-notr>${esc(d.name||'パーティ')}</b><span>${ms.length}匹</span></div>
    <div class="att-mons">${ms.map(m=>`<span class="att-m"><span class="av">${stamp(byNo[m.no])}</span><small data-notr>${esc(byNo[m.no].n)}</small></span>`).join('')}</div>
    <div class="att-b"><button class="btn btn-s" data-attact="view">パーティを見る</button><button class="btn btn-s" data-attact="use">自分のパーティに入れる</button></div></div>`},
  build:(d,raw)=>{const m=d.mon,p=m&&byNo[m.no];if(!p)return '';const s=m.set||{};
    const sub=[s.it&&ITEMN[s.it],...(s.mv||[]).map(id=>mName(id))].filter(Boolean).map(esc).join('・');
    return `<div class="att att-build" data-attj="${esc(raw)}"><div class="att-h">${SVG(I.edit||I.grid,15)}<b>育成</b></div>
      <div class="row" style="border:0;padding:6px 0"><span class="av">${stamp(p)}</span><div class="row-m"><div class="row-t" data-notr>${nm(p)}</div><div class="att-sub" data-notr>${sub}</div></div></div>
      <div class="att-b"><button class="btn btn-s" data-attact="add">パーティに入れる</button><button class="btn btn-s" data-attact="calcA">ダメージ計算で使う</button></div></div>`},
  cmp:(d)=>{const a=byNo[d.a],b=byNo[d.b];if(!a||!b)return '';
    return `<div class="att att-cmp"><div class="att-h">${SVG(I.chart||I.grid,15)}<b>ポケモンの比較</b></div>
      <div class="att-mons" style="grid-template-columns:1fr 1fr">${[a,b].map(p=>`<span class="att-m"><span class="av">${stamp(p)}</span><small data-notr>${esc(p.n)}</small></span>`).join('')}</div>
      <div class="att-b"><a class="btn btn-s" href="#/cmp/${a.no}-${b.no}">比べる</a></div></div>`},
  calc:(d,raw)=>{const a=byNo[d.a&&d.a.no],b=byNo[d.d&&d.d.no];if(!a||!b)return '';const r=d.res||{};
    return `<div class="att att-calc" data-attj="${esc(raw)}"><div class="att-h">${SVG(I.calc||I.grid,15)}<b>ダメージ計算</b><span>${d.fmt==='double'?'ダブル':'シングル'}</span></div>
      <p class="att-calc-r" data-notr><b>${esc(a.n)}</b>の${esc(mName(d.mv)||'')} → <b>${esc(b.n)}</b>：<b>${r.lo}〜${r.hi}%</b>${r.ko?`（${esc(r.ko)}）`:''}</p>
      <p class="att-sub">送った人の画面での計算です（Game Kid/s が確かめた値ではありません）。開くと、いまのサイトの計算で計算し直します（数が変わることがあります）。${d.c?'':'前の版の共有なので、天気・急所・能力ランクなどの条件は入っていません。'}</p>
      <div class="att-b"><button class="btn btn-s" data-attact="calc">計算を開く</button></div></div>`}}};
function attHTML(a){
  if(!a||typeof a!=='object')return '';
  const f=ATT_VIEW[a.game]&&ATT_VIEW[a.game][a.kind];
  /* 種類ごとに読める版（計算は1と2） */
  const vOk=a.kind==='calc'?[1,2].includes(a.v):a.v===1;
  if(!f||!vOk){const g=typeof GAMES!=='undefined'&&GAMES.find(x=>x.id===a.game);return `<div class="att att-x">${esc(g?(typeof gameName==='function'?gameName(g):g.name):'ほかのゲーム')}のデータが付いています（このページでは表示できません）</div>`}
  try{return f(a.data||{},JSON.stringify(a))}catch(e){return ''}
}
document.addEventListener('click',async e=>{const b=e.target.closest&&e.target.closest('[data-attact]');if(!b)return;
  e.preventDefault();e.stopPropagation();
  let a=null;try{a=JSON.parse(b.closest('[data-attj]').dataset.attj)}catch(err){return}
  const d=a&&a.data||{};
  if(b.dataset.attact==='view'){nav('#/share/'+(d.mons||[]).filter(m=>byNo[m.no]).map(m=>m.no).join('-'));return}
  if(b.dataset.attact==='use'){await useTeam(d.name||'もらったパーティ',attTeamList(d));toast('パーティに入れました');nav('#/team')}
  /* 1匹の育成：いまのパーティの空いている所へ（6匹いれば入れない）。覚えない技などは cleanSet で外す */
  if(b.dataset.attact==='add'){if(team.length>=6){toast('パーティが6匹そろっています。1匹外してから入れてください');return}
    const e=attMonEntry(d.mon),s=cleanSet(e.set,e.no);team.push({no:e.no,sel:false,...(s&&(s.sp||s.mv.length)?{set:{...s,src:'copy'}}:{})});teamSaveToast('パーティに入れました');nav('#/team')}
  /* ダメージ計算：送られた育成で開き直す（いまの計算で計算する） */
  if(b.dataset.attact==='calcA'||b.dataset.attact==='calc'){
    const mk=m=>{const e=attMonEntry(m),s=cleanSet(e.set,e.no);return calcFromSet(e.no,s)};
    if(b.dataset.attact==='calcA'){if(!CS)calcInit();const X=mk(d.mon);if(X)CS.a=X}
    /* 計算の共有：受け取った人のいまの条件を引きつがず、まっさらな状態に写しの条件だけを入れる（G07・T34） */
    else if(!calcRestore(a.v,d)){toast('この計算の共有は開けませんでした');return}
    nav('#/calc')}
},true);
/* パーティの画面の「Game Kid/s で共有」：タイムラインに投稿／メッセージで送る（パーティの写しを付ける） */
async function shareTeamInApp(){
  if(!team.length){toast('パーティが空です');return}
  return shareAttInApp(attTeamFrom(team,teamName(TEAMS.cur)),'いまのパーティ（ポケモン・持ち物・技・能力ポイント・性格）の写しを付けます。あとでパーティを変えても、送った写しは変わりません。');
}
/* ゲームのデータを付けて、タイムラインに投稿／メッセージで送る（パーティ・育成・比較・計算で共通） */
async function shareAttInApp(att,sub){
  const c=await pickSheet('Game Kid/s で共有',['タイムラインに投稿する','メッセージで送る'],sub);
  if(!c)return;
  /* ログインの確かめは、プロフィールを読み終えてから（開いてすぐ押すと、ログインしているのにアカウントの画面へ送っていた。2026/12/02） */
  const prof=typeof twAuth==='function'?await twAuth():(typeof AUTH!=='undefined'&&AUTH.profile);
  if(!prof){toast('ログインしてプロフィールを作ると共有できます');nav('#/account');return}
  if(c==='メッセージで送る'){try{sessionStorage.setItem('pcdmatt',JSON.stringify(att))}catch(err){}toast('送る相手を選んでください');nav('#/messages/new');return}
  TWC_PRE={text:'',att};nav('#/');let n=0;
  const wait=()=>{if(keyOf(cur)!=='')return;if(document.querySelector('#view .twc')){fabPost();return}if(++n>40){TWC_PRE=null;return}setTimeout(wait,100)};setTimeout(wait,100);
}
/* ダメージ計算の「結果を共有」（2026/12/02）：攻撃側・受ける側の育成・技・形式と、送った時点の％と言葉 */
document.addEventListener('click',e=>{if(!e.target.closest||!e.target.closest('#c-share'))return;
  const R=typeof calcResult==='function'?calcResult():null;if(!R||!CS){toast('計算の結果がありません');return}
  const lo=R.r.hitCounts&&R.r.dist?R.r.dist[0][0]:Math.min(...R.r),hi=R.r.hitCounts&&R.r.dist?R.r.dist[R.r.dist.length-1][0]:Math.max(...R.r);
  const ko=(document.querySelector('#calc-root .cv-kb')||{}).textContent||'';
  const att={game:'pokechamp',kind:'calc',v:CALC_SNAP_V,data:calcSnap({lo:+(lo/R.d.max*100).toFixed(1),hi:+(hi/R.d.max*100).toFixed(1),ko:ko.trim().slice(0,40)})};
  shareAttInApp(att,'攻撃側と受ける側の育成・技・能力ランクと、天気・急所・壁・残りHPなどの条件、いまの計算の結果（％）を付けます。受け取った人が開くと、同じ条件で、その時点のサイトの計算で計算し直します。')});
/* ポケモン比較の「Game Kid/s で共有」 */
document.addEventListener('click',e=>{if(!e.target.closest||!e.target.closest('#cshare-app'))return;
  if(!cmp||!cmp.a||!cmp.b){toast('比べたい2匹を選んでください');return}
  shareAttInApp({game:'pokechamp',kind:'cmp',v:1,data:{a:cmp.a,b:cmp.b}},'選んだ2匹の比較を付けます。受け取った人は「比べる」で同じ画面を開けます。')});
/* 育成の画面の「この育成を共有」 */
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#ed-share');if(!b)return;
  const x=team[+b.dataset.i];if(!x){toast('育成が見つかりません');return}
  shareAttInApp({game:'pokechamp',kind:'build',v:1,data:{mon:attMon(x)}},'この1匹の育成（特性・持ち物・技・能力ポイント・性格）の写しを付けます。あとで育成を変えても、送った写しは変わりません。')});
