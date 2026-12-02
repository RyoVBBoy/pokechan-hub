/* ===================== 上位構築の考え方を取り入れる（2026/11/06 依頼主「最近の上位構築や大会優勝者の構築の考え方も取り入れる」） =====================
   データ：ツール「上位パーティ」に載っている最近のシーズンのパーティ（本人・運営者の登録と、複数の出典で一致した自動集計。事実だけ）。
   ほかのサイトの文章は使わない。どのポケモン・どの組み合わせ・どの型が上位で使われているかを数えて、計算に混ぜる。
   ・相手の候補（selPlan・負けやすい理由・強いポケモンランキング）：使用率の順に、上位構築で多いポケモンを足して並べかえる（metaOpps）
   ・相手の型（detSet）：ランクバトルの集計がないポケモンは、上位構築に登録された型をまとめたもの（topSetCalc）
   ・相性のいい仲間（prScore）：上位構築でよく一緒に入っている組み合わせ
   ・構築と選出のタブ：上位構築によくある組み合わせ（2匹・3匹）と、いまのパーティに入っているもの
   新しいシーズンほど重く、順位が高いほど重く数える。データがなければ何もしない（今までどおり）。
   2026/11/18 依頼主の決定：数える（freq・pair・sets・kinds・組み合わせ・相手の候補・型）のは「確認済み」（運営者が証拠を見て記録したもの）だけ。
   自己申告・記事から集計・運営が登録は TOPT.teams に出どころ（src）つきで残す（一覧で札をつけて見せる用）が、集計・提案・予想には入れない。
   確認済みが足りないときは今までどおりランクバトルの集計（外部）・合計種族値に戻り、その旨と確認済みの件数（TOPT.n）を出す。 */
const TOPT={st:'idle',fmt:null,at:0,n:0,all:0,W:0,freq:{},pair:{},sets:{},core2:[],core3:[],kinds:{},season:null};
const topKey=no=>{const p=byNo[no];return p?(p.base&&byNo[p.base]?p.base:p.no):0};
const topReady=()=>TOPT.st==='ok'&&TOPT.n>=3&&TOPT.fmt===(typeof FMT!=='undefined'?FMT:'single');
async function topLoad(force){
  const fmt=typeof FMT!=='undefined'?FMT:'single';
  if(!force&&TOPT.fmt===fmt&&(TOPT.st==='ok'||TOPT.st==='busy')&&Date.now()-TOPT.at<6*3600e3)return TOPT;
  if(!force){try{const c=JSON.parse(localStorage.getItem('pctopt2')||'null');if(c&&c.fmt===fmt&&Date.now()-c.at<6*3600e3&&Array.isArray(c.teams)){topBuild(c.teams,fmt,c.at,c.season);return TOPT}}catch(e){}}
  /* G08（2026/12/02）：①読んでいる途中に形式を変えたら、前の形式の答えで今の形式の結果を置きかえない（読みはじめの番号 req で見分ける）
     ②シーズンの一部が読めなかったら「一部」と記録し（TOPT.partial）、端末には覚えない（次に開いたときに読み直す）。全部読めなければ失敗 */
  const req=TOPT.req=(TOPT.req||0)+1;
  TOPT.st='busy';TOPT.fmt=fmt;
  try{
    const ss=((await authFetch('/api/seasons')).seasons||[]).filter(s=>s.n>0).slice(0,2);
    const teams=[],failed=[];
    for(let i=0;i<ss.length;i++){let j;try{j=await authFetch(`/api/seasons/${ss[i].id}/teams?fmt=${fmt}`)}catch(e){failed.push(ss[i].name||String(ss[i].id));continue}
      /* 出どころ：サーバーが決めた source（verified・self・article・operator）。無い（前の版のサーバー）ものは確認済みにしない */
      (j.teams||[]).forEach(t=>{const src=['verified','self','article','operator'].includes(t.source)?t.source:(t.auto?'article':'self');teams.push({r:t.rank||null,old:i,src,v:src==='verified'?1:0,
        /* 2026/11/15：こだわり条件で組むの土台にするため、どのシーズン・どの確認の状態かも残す（80-kdcheck.js の kdTemplates） */
        id:t.id||null,s:ss[i].name||null,rate:t.rate||null,ver:src==='verified',auto:src==='article',team:(t.team||[]).map(x=>({no:x.no,set:x.set||null})).filter(x=>byNo[x.no])})})}
    const at=Date.now(),season=ss[0]?ss[0].name:null;
    if(req!==TOPT.req)return TOPT;
    if(ss.length&&failed.length===ss.length){TOPT.st='err';TOPT.at=at;return TOPT}
    if(!failed.length){try{localStorage.setItem('pctopt2',JSON.stringify({fmt,at,teams,season}))}catch(e){}}
    topBuild(teams,fmt,at,season);TOPT.partial=failed.length?failed:null;
  }catch(e){if(req===TOPT.req){TOPT.st='err';TOPT.at=Date.now()}}
  return TOPT;
}
function topBuild(teams,fmt,at,season){
  TOPT.teams=teams;
  const vt=teams.filter(t=>t.src==='verified'&&t.team.length>=4);
  const freq={},pair={},sets={},tri={},kinds={};let W=0;
  vt.forEach(t=>{
    const w=(t.old?.6:1)*(t.r&&t.r<=100?1.5:t.r&&t.r<=1000?1.2:1);W+=w;
    const ks=[...new Set(t.team.map(x=>topKey(x.no)).filter(Boolean))];
    ks.forEach(k=>{freq[k]=(freq[k]||0)+w});
    for(let i=0;i<ks.length;i++)for(let j=i+1;j<ks.length;j++){const a=Math.min(ks[i],ks[j]),b=Math.max(ks[i],ks[j]),k=a+'-'+b;pair[k]=(pair[k]||0)+w;
      for(let l=j+1;l<ks.length;l++){const z=[ks[i],ks[j],ks[l]].sort((x,y)=>x-y).join('-');tri[z]=(tri[z]||0)+w}}
    t.team.forEach(x=>{if(x.set&&(x.set.mv||x.set.it)){const k=x.no;(sets[k]=sets[k]||[]).push({s:x.set,w})}});
    try{const tk=teamKind(t.team);if(tk&&tk.why&&tk.why.length){const nm=tk.name.replace(/（.*$/,'');kinds[nm]=(kinds[nm]||0)+w}}catch(e){}
  });
  Object.keys(freq).forEach(k=>freq[k]/=W||1);
  const top=(o,min)=>Object.entries(o).filter(([,v])=>v>=min).sort((a,b)=>b[1]-a[1]).map(([k,v])=>({nos:k.split('-').map(Number),w:v,pc:Math.round(v/(W||1)*100)}));
  Object.assign(TOPT,{st:'ok',partial:null,fmt,at,n:vt.length,all:teams.filter(t=>t.team.length>=4).length,W,freq,pair,sets,kinds,season,SC:{},
    core2:top(pair,Math.max(2,W*.12)).slice(0,12),core3:top(tri,Math.max(2,W*.08)).slice(0,8)});
}
const topFreq=no=>topReady()?(TOPT.freq[topKey(no)]||0):0;
/* 2匹がいっしょに入っている割合と、たまたま以上か（持ち上げ＝lift） */
function topPair(a,b){if(!topReady())return null;const x=topKey(a),y=topKey(b);if(!x||!y||x===y)return null;
  const v=TOPT.pair[Math.min(x,y)+'-'+Math.max(x,y)]||0;if(!v)return null;
  const pc=v/TOPT.W,fx=TOPT.freq[x]||0,fy=TOPT.freq[y]||0;return{pc,lift:fx&&fy?pc/(fx*fy):0,n:v}}
/* 上位構築に登録された型をまとめる（持ち物・特性は多いもの、技は多い順に4つ、能力ポイントは同じものが多ければそれ） */
function topSetCalc(p){
  if(!topReady())return null;const no=p.no;
  if(TOPT.SC[no]!==undefined)return TOPT.SC[no];
  const L=TOPT.sets[no]||[];if(L.length<2){TOPT.SC[no]=null;return null}
  const cnt=(f)=>{const m=new Map();L.forEach(({s,w})=>{const v=f(s);if(v==null)return;(Array.isArray(v)?v:[v]).forEach(k=>m.set(k,(m.get(k)||0)+w))});return[...m.entries()].sort((a,b)=>b[1]-a[1])};
  const it=cnt(s=>s.it&&s.it.k||null)[0],ab=cnt(s=>s.ab&&s.ab.k||null)[0];
  const mv=cnt(s=>(s.mv||[]).map(m=>m&&m.id).filter(Boolean)).slice(0,4).map(([id])=>({id:+id}));
  const sp=cnt(s=>Array.isArray(s.sp)?JSON.stringify([s.sp,s.up??-1,s.dn??-1]):null)[0];
  const saved={mv,it:it?{k:it[0]}:null,ab:ab?{k:ab[0]}:null};
  if(sp){const [a,u,d]=JSON.parse(sp[0]);saved.sp=a;saved.up=u;saved.dn=d}
  let r=null;try{r=savedToCalc(no,saved)}catch(e){}
  /* 登録された技が4つに足りなければ、自動で決めた技で埋める */
  if(r&&r.moves.length<4){const k0=r.moves.length;try{for(const m of chooseSet(p,true).moves){if(r.moves.length>=4)break;if(!r.moves.some(x=>x.id===m.id&&x.n===m.n))r.moves.push(m)}}catch(e){}
    /* 自動で足した技は、上位パーティの登録ではない（G08：推定の型のなかでも、どこが補ったものかを残す） */
    if(r.moves.length>k0)r.filled=r.moves.length-k0}
  /* 何件の登録から組んだ推定か（G08）。1人のプレイヤーの実際の型ではない */
  if(r){r.inferred=true;r.basisN=L.length}
  TOPT.SC[no]=r;return r;
}
/* 相手の候補：使用率（なければ合計種族値）の順に、上位構築で多いポケモンを足して並べかえる */
const metaOppsRanked=()=>typeof META!=='undefined'&&META.rank&&META.rank.length>=20;
function metaOppsSource(){
  const ranked=metaOppsRanked();
  if(topReady())return ranked?'使用率と上位構築から選んだ相手':'種族値などと上位構築から選んだ相手';
  return ranked?'ランクバトルの使用率から選んだ相手':'種族値などから選んだ相手';
}
function metaOpps(n){
  const live=metaOppsRanked();
  const base=(live?META.rank.map(x=>byNo[x.no]):gmOpps()).filter(Boolean);
  if(!topReady())return base.slice(0,n);
  const L=base.length,sc=new Map();
  base.forEach((q,i)=>sc.set(q,(live?1:.5)*(1-i/L)));
  Object.entries(TOPT.freq).forEach(([k,f])=>{if(f<.06)return;const q=byNo[+k];if(!q)return;
    const hit=base.find(x=>(x.base||x.no)===q.no);const key=hit||q;sc.set(key,(sc.get(key)||0)+1.4*f)});
  return [...sc.entries()].sort((a,b)=>b[1]-a[1]).map(([q])=>q).slice(0,n);
}
/* 構築と選出のタブ：上位構築によくある組み合わせ */
function topCoresHTML(entries){
  if(!topReady())return TOPT.st==='ok'&&TOPT.fmt===(typeof FMT!=='undefined'?FMT:'single')&&TOPT.all?`<div class="sec"><h2>上位構築によくある組み合わせ</h2></div>
  <p class="note" style="padding-top:0">確認済みの上位パーティが少ないため（確認済みデータ：${TOPT.n}件）、組み合わせの集計は出していません。自己申告・記事から集計・運営が登録のパーティは、ツール「上位パーティ」で出どころの札つきで見られます。</p>`:'';
  const ks=new Set(entries.map(x=>topKey(x.no)));
  const nm=no=>esc(formInfo(byNo[no]).base);
  /* 一部のシーズンを読めなかったときは、数が一部だけと書く（G08） */
  const partNote=TOPT.partial?`<p class="note" style="padding-top:0">読めなかったシーズンがあります（${TOPT.partial.map(esc).join('・')}）。下の割合は、読めたシーズンの確認済みパーティ${TOPT.n}件だけの集計です。</p>`:'';
  const row=c=>{const has=c.nos.filter(k=>ks.has(k)).length,all=has===c.nos.length;
    return `<div class="tc-r${all?' on':''}"><span class="tc-m">${c.nos.map(k=>`<span class="av" style="width:28px;height:28px">${stamp(byNo[k])}</span>`).join('')}</span><span class="tc-t">${c.nos.map(nm).join('＋')}</span><span class="tc-p num">${c.pc}%</span>${all?'<span class="tc-ok">入っている</span>':has?`<span class="tc-h">あと${c.nos.length-has}匹</span>`:''}</div>`};
  const cores=[...TOPT.core3.slice(0,4),...TOPT.core2.slice(0,6)];
  if(!cores.length)return '';
  const kinds=Object.entries(TOPT.kinds).sort((a,b)=>b[1]-a[1]),kt=kinds.reduce((a,b)=>a+b[1],0);
  return `<div class="sec"><h2>上位構築によくある組み合わせ</h2></div>${partNote}
  <p class="note" style="padding-top:0">${esc(TOPT.season||'最近のシーズン')}などの確認済みの上位パーティ（確認済みデータ：${TOPT.n}件。自己申告・記事から集計・運営が登録は入れていません）で、いっしょに入っていることが多い組み合わせです（％＝入っていたパーティの割合）。いっしょに使われるのには、弱点を受け合う・場を作って活かすなどの理由があります。</p>
  <div class="tc">${cores.map(row).join('')}</div>
  ${kt?`<p class="note">上位パーティの構築のタイプ：${kinds.slice(0,4).map(([k,v])=>`${esc(k)} ${Math.round(v/kt*100)}%`).join('・')}</p>`:''}`;
}
