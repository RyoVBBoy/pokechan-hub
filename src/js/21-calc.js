/* ===================== ダメージ計算（乱数16段階） ===================== */
/* 1回の技で与えるダメージ（85〜100%の16段階）。
   2026/11/13：連続技は bhits で1発ずつ（その時点のHP・マルチスケイル・半減きのみ）計算して足す。16の値は「全部の当たりが同じ乱数の段階」のときの合計で、
   最小と最大は正確。倒せる確率は、当たりごとに乱数が別々の分布 r.dist（hitDist）で出す */
/* ばけのかわ（2026/11/13）：残っていれば、16の値は技のダメージだけ（ばけのかわで防いだ当たりは0）。
   r.loss＝はがれて減るHP（最大HPの1/8、技のダメージではない）・r.disgFaint＝その減少で倒れる（連続技の残りの当たりはない）・
   r.next＝はがれたあと（2回目の使用から）の16段階。倒せる回数は koInfo が「1回目＝技のダメージ＋loss、2回目から＝r.next」で数える */
function dmgRolls(a,mv,d,o){
  o=o||{};
  /* 2026/11/24：共通の部品（15-battle.js の bhits・hitCountDist・hitDist・nextUse）で作る。
     ①16の値＝いちばんありそうな回数で、全部の当たりが同じ乱数の段階のときの合計（画面の％の幅は、回数が変わる技なら r.dist の最小〜最大）
     ②r.dist＝当たる回数の分布（2〜5回は35/35/15/15%、ネズミざん・トリプルアクセルは2発目からの命中）× 当たりごとに別々の乱数 × 当たりごとの状態の変化
     ③r.nexts＝2回目・3回目…の使用（自分の能力の変化・使った持ち物・相手のランク・ばけのかわ・HPが満タンでない）。変わらなければ無し
     ④連続技・おやこあいの きあいのタスキ／がんじょうは当たりごとに入れる（r.survMulti）。1発だけの技は r.surv（下）で倒せる回数だけに入れる */
  const cd=hitCountDist(a,mv,d,o),cMain=cd.reduce((b,x)=>x[1]>b[1]+1e-9?x:b,cd[0])[0];
  const r=[];let x=null;for(let k=85;k<=100;k++){x=bhits(a,mv,d,{...o,r:k,nHits:cMain});r.push(x.total)}
  const multi=x.hits.length>1||cd.length>1;
  const survOn=d.hp===d.max&&(d.item==='focussash'||(d.ab==='sturdy'&&a.ab!=='mold-breaker'));
  if(multi){const mix=new Map();for(const [c,w] of cd)for(const [v,q] of hitDist(a,mv,d,{...o,nHits:c,surv:survOn}))mix.set(v,(mix.get(v)||0)+w*q);
    r.dist=[...mix.entries()].sort((p,q)=>p[0]-q[0]);if(survOn)r.survMulti=true}
  if(cd.length>1)r.hitCounts=cd;
  if(x.loss){r.loss=x.loss;r.disgFaint=x.disgFaint}
  /* 2回目からの使用：状態を1回ずつ進める（もとのこちら・相手は変えない） */
  if(!o.noNext){let A=a,D=d,any=false;const nx=[];
    for(let k=0;k<5;k++){const u=nextUse(A,mv,D,{...o,nHits:cMain});if(u.changed)any=true;A=u.a;D=u.d;nx.push(dmgRolls(A,mv,D,{...o,noNext:true}))}
    if(any){r.nexts=nx;if(x.loss)r.next=nx[0]}}
  if(!multi&&!x.loss&&survOn)r.surv={k:d.item==='focussash'?'focussash':'sturdy',max:d.max};
  /* オボンのみ・オレンのみ：HPが半分以下になったら1回だけ回復（使うごとのあとで見る。連続技の途中で食べる分は使うごとのあととして数える＝近い値） */
  /* きあいのハチマキ：倒れるダメージを受けても10%で1残る（使ってもなくならない。2026/11/24） */
  if(d.item==='focusband')r.fband=true;
  if((d.item==='sitrusberry'||d.item==='oranberry')&&a.ab!=='unnerve'&&d.hp>d.max/2)r.berry={k:d.item,heal:d.item==='sitrusberry'?Math.floor(d.max/4)*(d.ab==='ripen'?2:1):10*(d.ab==='ripen'?2:1),at:Math.floor(d.max/2),max:d.max,inMove:multi};
  return r;
}
/* n回当てたときに倒せる確率（いちばん少ない回数と、その確率） */
function koInfo(r,hp,maxUses=8){
  if(!r.length)return{n:0,p:0,sure:0};
  const one=x=>x.dist||x.map(v=>[v,1/x.length]);
  /* ばけのかわ：1回目はHPの減り＝技のダメージ＋最大HPの1/8（r.loss） */
  const b1=r.loss?one(r).map(([v,w])=>[v+r.loss,w]):one(r);
  const nx=k=>r.nexts&&r.nexts.length?one(r.nexts[Math.min(k,r.nexts.length-1)]):b1;
  if(Math.max(...b1.map(x=>x[0]))<=0&&Math.max(...nx(0).map(x=>x[0]))<=0)return{n:0,p:0,sure:0};
  /* きあいのタスキ・がんじょう（1発だけの技）：HP満タンからの1回目は、倒せるダメージでも1残る（条件つき） */
  const sv=r.surv&&hp===r.surv.max,raw1=sv?b1.filter(x=>x[0]>=hp).reduce((t,x)=>t+x[1],0):0;
  const f1=sv?b1.map(([v,w])=>[Math.min(v,hp-1),w]):b1;
  const B=r.berry;
  const out=o=>{if(r.fband)o={...o,fband:true};if(r.hitCounts)o={...o,hitCounts:r.hitCounts};if(B)o={...o,berry:B.k};if(r.survMulti)o={...o,survMulti:true};return sv&&raw1>0?{...o,surv:{k:r.surv.k,raw:raw1}}:o};
  /* 2026/11/24：残りHPと「きのみを食べたか」の状態で数える。「必ず倒せる」＝倒れていない状態が1つも残らないとき（確率の数で決めない） */
  let S=new Map([[hp+'|0',{rem:hp,u:0,p:1}]]),ko=0,first=null;
  for(let n=1;n<=maxUses;n++){
    const base=n===1?f1:nx(n-2),nS=new Map();
    for(const st of S.values())for(const[v,w]of base){let rem=st.rem-v,u=st.u;const q=st.p*w;
      if(rem<=0){if(r.fband){ko+=q*.9;const k='1|'+u,e=nS.get(k);if(e)e.p+=q*.1;else nS.set(k,{rem:1,u,p:q*.1});continue}ko+=q;continue}
      if(B&&!u&&rem<=B.at){rem=Math.min(B.max,rem+B.heal);u=1}
      const k=rem+'|'+u,e=nS.get(k);if(e)e.p+=q;else nS.set(k,{rem,u,p:q})}
    S=nS;const sure=S.size===0,p=sure?1:Math.min(1,ko);
    if(p>0&&!first)first={n,p};
    if(sure)return out({...first,...(first.n===n?{p:1}:{}),sure:n});
  }
  return out(first?{...first,sure:0}:{n:9,p:0,sure:0});
}
/* 確率の書き方。必ずではないのに四捨五入で「100%」と出さない（2026/11/13：ネズミざん10回などで 99.95% が 100% に見えた） */
const pctTxt=p=>p<=0?'0%':p<.001?'0.1%未満':p<1&&p>=.995?'99.5%以上':(p*100).toFixed(p<.1?1:0)+'%';
const koAsm=k=>k&&k.hitCounts?`（当たる回数の分布を入れた確率）`:'';
const koSure=k=>!!k&&k.sure===k.n&&k.n>0;
const koLabel=k=>(!k.n?'ダメージなし':k.n>8?'8発以上':koSure(k)?`確定${k.n}発`:`乱数${k.n}発（${pctTxt(k.p)}）${k.sure?`／確定${k.sure}発`:''}`)+(k.n&&k.n<=8?koAsm(k):'');
/* わかりやすい言い方（2026/11/07 依頼主の要望：ダメージ計算をわかりやすく） */
const hcTxt=k=>k&&k.hitCounts?k.hitCounts.map(([c,w])=>`${c}回${(w*100).toFixed(w<.01?2:w<.1?1:0)}%`).join('・'):'';
const koPlain=k=>koPlain0(k)+(k&&k.hitCounts&&k.n&&k.n<=8?L(`（当たる回数の分布〔${hcTxt(k)}〕を入れた確率。「当たる回数」で回数を決めて見ることもできます）`,` (includes hit-count distribution)`):'')+(k&&k.surv?L('（きあいのタスキ・がんじょうで1回耐える前提。条件つき）',' (assumes Focus Sash/Sturdy survival)'):'')+(k&&k.survMulti?L('（きあいのタスキ・がんじょうは当たりごとに入れて計算）',' (Sash/Sturdy applied per hit)'):'')+(k&&k.berry?L(`（${ITEMN[k.berry]||k.berry}の回復を入れた回数）`,' (includes berry healing)'):'')+(k&&k.fband?L('（きあいのハチマキで10%の確率で耐えるのを入れた確率。必ず倒せることはありません）',' (includes Focus Band 10% survival)'):'');
const koPlain0=k=>!k.n?L('ダメージを与えられません','No damage'):k.n>8?L('倒すには9回以上かかります','Takes 9+ hits to KO'):koSure(k)?L(`${k.n}回当てれば必ず倒せます`,`Guaranteed ${k.n}HKO`):L(`${k.n}回で倒せる確率は ${pctTxt(k.p)}${k.sure?`。${k.sure}回なら必ず倒せます`:''}`,`${pctTxt(k.p)} chance to ${k.n}HKO${k.sure?` (guaranteed ${k.sure}HKO)`:''}`);
/* 結果の札（2026/11/12）：確定○発は塗り、乱数○発（確率）は枠だけで見分ける。koLabel・koPlain と同じ数（計算は変えない）。ダメージなし・9発以上は札を出さない */
/* 操作の回数（2026/11/12 アクセス解析）：利用者が条件を変えて、結果が出たときだけ数える（開いただけ・集計の読み込みでの描き直しは数えない）。同じ条件は1回 */
/* 操作の回数（calc_done）：利用者の操作で計算の条件が変わったときだけ数える。
   2026/11/17：前は「計算の中身の指紋」だけで同じ条件を見分けていたので、あとから届いた使用率の高い型で攻撃側・受ける側の育成が入れかわると、
   何も変えない操作（同じ天気を選び直す等）でも指紋が変わって2回目として数えていた（admhits のときどき落ちる原因）。
   操作の前の指紋（before）を受け取り、操作のあとと同じなら数えない。before が無い呼び出しは前と同じ（指紋だけで1回） */
const calcSig=()=>JSON.stringify([CS.a,CS.d,CS.mv,CS.crit,CS.spread,CS.screen,CS.burn,CS.cond,CS.weather,CS.cnt,CS.aHP,CS.dHP,CS.dSt,CS.disgOff,CS.hits,CS.protean,FMT]);
function calcEv(before){try{if(typeof evCount!=='function'||!CS||!document.querySelector('#calc-root .cres-big'))return;
  const sig=calcSig();if(before!==undefined&&sig===before)return;
  evCount('calc_done',sig)}catch(e){}}
const koBadge=k=>!k||!k.n||k.n>8?'':koSure(k)?`<span class="cv-kb sure" data-notr>${L(`確定${k.n}発`,`Guaranteed ${k.n}HKO`)}</span>`:`<span class="cv-kb rand" data-notr${k.hitCounts?` title="${L(`当たる回数の分布：${hcTxt(k)}`,'Hit-count distribution included')}"`:''}>${L(`乱数${k.n}発`,`${k.n}HKO chance`)}<small>${pctTxt(k.p)}</small></span>`;
const mvNm=m=>(m&&m.id>0&&mName(m.id))||(m&&m.n)||'';
const koShort=k=>!k.n||k.n>8?'—':(koSure(k)?'確':'乱')+k.n;

let CS=null;const CALC_OPEN={};
/* ===== 計算するポケモンの出どころ（2026/11/30 依頼主：お気に入りのメガが元の姿になる／マイポケモン・推定の型を攻撃側・受ける側のどちらでも） =====
   ・マイポケモン＝3つのパーティ（TEAMS）の、育成を登録した匹。ref={t:パーティ,i:枠,no} で指す。読むのは savedToCalc（パーティの画面・診断と同じ）。
   ・推定の型＝formSet（図鑑と同じ、姿ごとの型。メガの姿ならそのメガストーンの型、元の姿ならメガストーンを持たない型）。
   ・姿は resolveForm で決める：メガの番号が来たら、元の姿の番号＋そのメガストーン（計算は mkMon がメガシンカ後の姿で行う）。
   ・計算の画面で変えたこと（特性・持ち物・能力ポイント…）は CS の中だけ。保存したパーティには書きもどさない（calcX は毎回コピーを作る） */
const calcTeamOf=t=>t===TEAMS.cur?team:((TEAMS.list[t]||{}).team||[]);
const calcMyGet=ref=>{if(!ref)return null;const x=calcTeamOf(ref.t)[ref.i];return x&&x.set&&x.no===ref.no&&byNo[x.no]?x:null};
/* 育成を登録した匹の一覧（いま選んでいるパーティを先に） */
function calcMyBuilds(){const out=[],ord=[TEAMS.cur,...TEAMS.list.map((_,t)=>t).filter(t=>t!==TEAMS.cur)];
  ord.forEach(t=>calcTeamOf(t).forEach((x,i)=>{if(x&&x.set&&byNo[x.no])out.push({t,i,no:x.no,set:x.set})}));return out}
/* 保存した育成の姿（メガストーンを持てばメガの姿） */
const calcMyForm=b=>{const k=b.set&&b.set.it&&b.set.it.k;const R=resolveForm(b.no,k);return R.ok?R.form:byNo[b.no]};
function calcX(no,src,o={}){
  let p=byNo[no],want=null;
  /* メガの番号（お気に入り・共有リンク）は元の姿＋そのメガストーンに直す */
  if(p&&p.mega){const R=resolveForm(no);if(R.ok){want=R.form;no=R.base.no;p=R.base}}
  else if(o.form&&byNo[o.form]&&byNo[o.form].mega&&byNo[o.form].base===no)want=byNo[o.form];
  let ref=null,c=null;
  if(src!=='common'){
    if(o.ref){const x=calcMyGet({...o.ref,no});if(x){ref={t:o.ref.t,i:o.ref.i,no};c=savedToCalc(no,x.set)}}
    /* 前と同じ：いまのパーティにいる匹は、その育成（姿を指定されたときは、同じ姿の育成だけ） */
    if(!c&&!o.ref){const cand=calcMyBuilds().filter(b=>b.no===no&&(!want||calcMyForm(b)===want));
      const i=team.findIndex(t=>t.no===no);
      if(i>=0&&(!want||cand.some(b=>b.t===TEAMS.cur&&b.i===i))){ref={t:TEAMS.cur,i,no};c=mySetFor(no)}
      else if(src==='mine'&&cand.length){const b=cand[0];ref={t:b.t,i:b.i,no};c=savedToCalc(no,b.set)}}
  }
  if(!c){const f=formSet(want||p);c=f.set||detSet(p)||chooseSet(p,true)}
  const q=megaOf(no,c.item)||p,sv=setToSaved(q,c);
  return{no,src:ref?'mine':'common',ref,form:q.mega?q.no:null,ab:c.ab||'',item:c.item||'',sp:[...sv.sp],up:sv.up,dn:sv.dn,
    moves:(c.moves||[]).filter(m=>!m.prot&&m.pow>0),stg:{atk:0,def:0,spa:0,spd:0,spe:0}};
}
/* 送られた育成（ゲームのデータの添付、2026/12/02）から計算の1匹を作る。保存したパーティには書かない */
function calcFromSet(no,s){
  const p=byNo[no];if(!p)return null;const c=savedToCalc(no,s||{})||chooseSet(p,true);
  const q=megaOf(no,c.item)||p,sv=setToSaved(q,c);
  return{no,src:'shared',ref:null,form:q.mega?q.no:null,ab:c.ab||'',item:c.item||'',sp:[...sv.sp],up:sv.up,dn:sv.dn,moves:(c.moves||[]).filter(m=>!m.prot&&m.pow>0),stg:{atk:0,def:0,spa:0,spd:0,spe:0}};
}
/* 作り直す（形式の切りかえ・集計が届いたとき）：同じ出どころ・同じ姿のまま。
   G07（T33）：前は calcX で全部作り直していたので、手で変えた特性・持ち物・性格・能力ポイントと能力ランクが、集計の到着・形式の切りかえで消えていた。
   いまは能力ランク（育成から決まらない）はいつも引きつぎ、手で変えた項目（X.tch）もそのまま残す。わざと戻すのは、ポケモン・出どころを選び直したときだけ */
const calcRe=X=>{if(X.src==='shared')return X;
  const N=calcX(X.no,X.src,{ref:X.ref,form:X.form}),t=X.tch||{};
  N.stg={...X.stg};if(t.ab)N.ab=X.ab;if(t.item){N.item=X.item;N.form=X.form}if(t.nat){N.up=X.up;N.dn=X.dn}if(t.sp)N.sp=[...X.sp];
  N.tch={...t};if(X.edited)N.edited=true;return N};
/* ===== 計算の共有の写し（G07・T34） =====
   版2：計算に効く状態を全部入れる（2匹の育成と姿・能力ランク・技・形式・残りHP・状態異常・急所・天気・壁・ダブルの範囲・条件つきの技・数える技・当たる回数・へんげんじざい・ばけのかわ）。
   開くときは受け取った人のいまの条件を引きつがず、まっさらな状態に写しの条件だけを入れる。版1（技・形式・育成だけ）は読めるが、入っていない条件をはっきり出す。
   送った時点の％は「送った人の計算」で、サイトが確かめた値ではない（開くと、いまのサイトの計算で計算し直す）。prov＝どのサイトの版で計算したか */
const CALC_SNAP_V=2,CALC_COND_KEYS=['crit','spread','burn','screen','weather','aHP','dHP','dSt','aSt','cond','cnt','hits','protean','disgOff'];
const calcProv=()=>{try{const sc=[...document.scripts].find(x=>/assets\/app\.[0-9a-f]+\.js/.test(x.src));return{js:sc?sc.src.replace(/^.*assets\//,'').replace(/\.js$/,''):'',at:Date.now()}}catch(e){return{js:'',at:Date.now()}}};
const calcSnapMon=X=>({no:X.no,form:X.form||null,set:{ab:X.ab||null,it:X.item||null,mv:(X.moves||[]).map(m=>m&&+m.id).filter(Boolean).slice(0,4),sp:Array.isArray(X.sp)?[...X.sp]:null,up:Number.isInteger(X.up)?X.up:-1,dn:Number.isInteger(X.dn)?X.dn:-1},
  stg:Object.fromEntries(['atk','def','spa','spd','spe'].map(k=>[k,(X.stg&&X.stg[k])||0]))});
function calcSnap(res){
  const c={};CALC_COND_KEYS.forEach(k=>{let v=CS[k];if(['crit','spread','burn','screen','cond','disgOff'].includes(k))v=!!v;else if(k==='protean')v=CS.protean!==false;else if(['weather','dSt','aSt'].includes(k))v=String(v||'');else v=+v||0;c[k]=v});
  if(!c.aHP)c.aHP=100;if(!c.dHP)c.dHP=100;
  return{a:calcSnapMon(CS.a),d:calcSnapMon(CS.d),mv:+CS.mv,fmt:FMT,c,res,prov:calcProv()};
}
/* 開く：まっさらな計算の状態に、写しの中身だけを入れる。返すのは「版1で入っていない条件」の注意 */
const CALC_V1_MISSING='この共有は前の版の形式で、急所・天気・壁・能力ランク・残りHP・状態異常・当たる回数などの条件が入っていません。いまの画面では、それらを「なし・満タン・ランク0」として計算しています。';
function calcRestore(v,d){
  const mk=m=>{if(!m)return null;const e=attMonEntry(m),s=cleanSet(e.set,e.no);const X=calcFromSet(e.no,s);if(!X)return null;
    if(m.stg&&typeof m.stg==='object')['atk','def','spa','spd','spe'].forEach(k=>{const n=+m.stg[k];if(Number.isInteger(n)&&n>=-6&&n<=6)X.stg[k]=n});return X};
  calcInit();CS.setup=null;
  const A=mk(d.a),D=mk(d.d);if(!A||!D)return null;
  CS.a=A;CS.d=D;
  if(d.fmt&&d.fmt!==FMT&&typeof setFmt==='function')setFmt(d.fmt);
  /* 選んだ技は、4つの技に無くても覚える技なら入れる（ほかの技から選んでいた場合） */
  let mv=CS.a.moves.find(m=>+m.id===+d.mv);
  if(!mv&&d.mv&&MV[d.mv]&&(typeof canLearn!=='function'||canLearn(CS.a.no,d.mv))){mv=mvObj(+d.mv);CS.a.moves=[...CS.a.moves,mv]}
  CS.mv=mv?mv.id:null;
  if(v>=2&&d.c){const c=d.c;CALC_COND_KEYS.forEach(k=>{if(c[k]!==undefined)CS[k]=c[k]})}
  CS.snap={v,prov:d.prov||null,res:d.res||null,note:v<2?CALC_V1_MISSING:''};
  return CS.snap;
}

/* 出どころの言い方（あなたの育成とどのパーティか／推定の型の種類） */
function calcSrcLabel(X){
  /* この画面で変えたら「この画面だけの変更」（保存した育成は変わらない） */
  if(X.src==='mine'){const t=X.ref?X.ref.t:TEAMS.cur;return L(`あなたの育成（${teamName(t)}）${X.edited?'・この画面だけの変更':''}`,`Your set (${teamName(t)})${X.edited?' · edited here only':''}`)}
  if(X.src==='shared')return L(`共有された育成${X.edited?'・この画面だけの変更':''}`,'Shared set');
  const f=byNo[X.form]||byNo[X.no];return f?formSet(f).kind.s:'推定の型';
}
/* マイポケモンの行（ポケモンを選ぶ画面の「マイポケモン」） */
function calcMineRowsHTML(cur,{sec,empty}){
  const l=calcMyBuilds();
  if(!l.length)return empty('bag','保存した育成はまだありません','パーティの画面で育成（技・持ち物・能力ポイントなど）を登録すると、ここから攻撃側にも受ける側にも使えます。');
  return sec('マイポケモン（パーティに保存した育成）')+l.map(b=>{const f=calcMyForm(b),s=b.set;
    const mv=(s.mv||[]).filter(m=>m&&m.id).map(m=>mName(m.id)||m.n).slice(0,4).join('・');
    const sub=[teamName(b.t),s.it&&s.it.k&&(ITEMN[s.it.k]||s.it.n),mv].filter(Boolean).map(esc).join('｜');
    return `<button class="row mp-r mp-mine" data-no="${f.no}" data-ref="${b.t}:${b.i}:${b.no}"><span class="av">${stamp(f)}</span><div class="row-m"><div class="row-t">${nm(f)}</div><div class="mp-mine-s" data-notr>${sub}</div></div><span class="mp-mine-k">${L('あなたの育成','Your set')}</span></button>`}).join('');
}
I.bag=I.bag||'<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>';
const CALC_MP_CATS=[['mine','マイポケモン','bag'],['fav','お気に入り','star'],['hist','履歴','clock'],['top','環境上位','trophy'],['all','すべて','list']];
function calcInit(){
  const a=team[0]?team[0].no:445,d=(team[1]&&team[1].no!==a)?149:(a===149?445:149);
  CS={a:calcX(a),d:calcX(d,'common'),mv:null,crit:false,spread:false,burn:false,screen:false,weather:'',aHP:100,dHP:100,dSt:'',cond:false,cnt:0,hits:0,protean:true};
  CS.mv=null;
}
function calcMon(side,X){
  const p=byNo[X.no];
  const m=mkMon(p,side,{ab:X.ab||null,item:X.item||null,moves:X.moves.length?X.moves:chooseSet(p,true).moves,sp:X.sp,up:X.up,dn:X.dn});
  m.stg={atk:0,def:0,spa:0,spd:0,spe:0,...X.stg};
  if(side==='me'&&CS.burn)m.status='brn';
  if(side==='op'&&CS.dSt)m.status=CS.dSt;
  const pc=side==='me'?CS.aHP:CS.dHP;if(pc<100)m.hp=Math.max(1,Math.floor(m.max*pc/100));
  return m;
}
function calcMoveList(X){
  const ls=LSD[X.no],seen=new Set(),out=[];
  X.moves.forEach(m=>{if(!seen.has(m.id)){seen.add(m.id);out.push(m)}});
  (ls?ls[1]:[]).forEach(id=>{if(seen.has(id)||!MV[id])return;seen.add(id);out.push(mvObj(id))});
  return out;
}
/* 計算に渡す条件（2026/11/13：当たる回数・へんげんじざいを足した） */
const calcOpt=()=>({crit:CS.crit,format:FMT,spread:FMT==='double'&&CS.spread,screen:CS.screen,cond:CS.cond,cnt:CS.cnt,hits:CS.hits||0,protean:CS.protean!==false});
/* 計算に入っていない・確かめていない特性と持ち物（2026/11/13 点検）。選ばれていたら結果の下に出す（入っているように見せない） */
const CALC_UNVERIFIED={'mega-sol':'メガソーラー（自分の技は天気が「はれ」と同じ）は Pokémon Showdown の champions の実装と同じ計算です。ゲーム内ではまだ確かめていません',dragonize:'ドラゴンスキン（ノーマル技がドラゴン技・1.2倍）は Pokémon Showdown の champions の実装と同じ計算です。ゲーム内ではまだ確かめていません'};
const CALC_UNIMPL=['piercing-drill','spicy-spray','analytic','supreme-overlord','stakeout','friend-guard','electric-surge','grassy-surge','psychic-surge','seed-sower','forecast','hunger-switch','stamina','trace','rivalry','eelevate'];/* 2026/11/24：順番（はやてのつばさ・はやあし）・相手の特性をうつす（トレース）・性別（とうそうしん）・回避（すながくれ・ゆきがくれ）も計算に入っていないので知らせる */
const CALC_UNIMPL_IT=['metronome','electricseed','grassyseed','psychicseed','mistyseed','zoomlens','kingsrock','quickclaw'];/* 2026/11/24：フォーカスレンズ（後に動くと1.2倍）・きあいのハチマキ（たまに耐える）を足した */
function calcNotes(R){
  const o=[],a=R.a,d=R.d,n=R.n||1,mv=R.mv;
  /* 命中と「倒せる確率」（G07・T35）：倒せる確率は、技が毎回当たった場合の確率。命中を入れた確率は、N回とも当たって倒せる確率としてべつに出す
       （ネズミざん・トリプルアクセルは1回ごとの命中を当たる回数の分布に入れているので、ここでは出さない） */
  if(R&&R.acc&&R.acc<100&&R.ko&&R.ko.n&&R.ko.n<=8&&!['populationbomb','tripleaxel','triplekick'].includes(mkey(R.mv))){
    const k=R.ko,p=koSure(k)?1:k.p,h=Math.pow(R.acc/100,k.n);
    o.push(`命中は${Math.round(R.acc)}%です。上の「${k.n}回で倒せる」の確率は、${k.n}回とも当たった場合の確率です。外れることも入れると、${k.n}回続けて当たって倒せる確率は約${pctTxt(p*h)}です（倒せる確率×命中${k.n}回分）。`)}
  if(CS&&CS.snap){const S=CS.snap;if(S.note)o.push(S.note);
    if(S.res)o.push(`共有した人の画面では ${S.res.lo}〜${S.res.hi}%${S.res.ko?'（'+S.res.ko+'）':''} でした。これは送った人の計算で、Game Kid/s が確かめた値ではありません。上はいまのサイトの計算です${S.prov&&S.prov.js?`（送った時点のサイトの版：${S.prov.js}）`:''}。`)}
  /* 2026/11/24：先制技を受けない特性。ダメージの数は出すが、当たらないことを書く */
  if(mv&&mv.pri>0&&typeof PRIO_BLOCK!=='undefined'&&PRIO_BLOCK.has(d.ab)&&a.ab!=='mold-breaker')o.push(`${ABN[d.ab]||d.ab}の相手には先制技が当たりません（本編の決まり。ゲーム内では未確認）。上の数は当たったとしたときのダメージです`);
  if(n>1){
    const vr=mv.maxH>1&&mv.minH!==mv.maxH;
    o.push(`${n}回当たったときの合計です${vr?(a.ab==='skill-link'?'（スキルリンクで最大の回数）':`（この技は${mv.minH}〜${mv.maxH}回で変わります。下の「条件」の「当たる回数」で選べます）`):''}。1発ずつ順番に計算し、当たりごとに乱数は別々として倒せる確率を出しています`);
    if(mkey(mv)==='populationbomb')o.push('ネズミざんは1回ごとに命中の判定があり、外れたところで止まります。いつも10回当たるわけではありません');
    if(d.ab==='multiscale'&&d.hp===d.max&&a.ab!=='mold-breaker')o.push('マルチスケイルで半分になるのは、HPが満タンのときに受ける1発目だけです');
  }
  if(mv&&MB_REP.has(mkey(mv)))o.push(`${mName(mv.id)}は使うたびに特攻が1段階上がります。上のダメージは1回目（特攻+1）で、倒せる回数は2回目（+2）・3回目（+3）…のダメージを足して数えています（最大+6）`);
  if(R.ko&&R.ko.surv){const nm=R.ko.surv.k==='focussash'?'きあいのタスキ':'がんじょう';
    o.push(`${nm}：受ける側のHPが満タンなので、1回目で倒せるダメージでも1残して耐える前提で倒せる回数を数えています（条件つき：${R.ko.surv.k==='focussash'?'タスキを持っていて、まだ使っていない':'特性ががんじょうで、かたやぶりではない'}・HPが満タン・1発だけの技のとき）。この前提がなければ、1回で倒せる確率は ${pctTxt(R.ko.surv.raw)}です`)}
  if(a.ab==='sheer-force'&&mv){if(sfOn(a,mv))o.push(`ちからずく：この技は追加効果のある技なので威力1.3倍で計算し、追加効果は起きないとしています${sfSup(a,mv)&&a.item==='lifeorb'?'。いのちのたまの反動も受けません（ダメージの1.3倍はそのまま）':''}（追加効果のある技の一覧は第9世代の参照データ。ゲーム内では未確認）`);
    else o.push(`ちからずく：この技は追加効果のある技の一覧に入っていないので、威力はそのままです${a.item==='lifeorb'?'（いのちのたまの反動も受けます）':''}`)}
  if(a.ab==='protean'||a.ab==='libero')o.push(R.op&&R.op.protean?`${ABN[a.ab]}で技と同じタイプになったとして計算しています（場に出て最初の技のとき）`:`${ABN[a.ab]}がすでに発動していて、もとのタイプのまま攻撃するとして計算しています`);
  if(d.ab==='disguise'){
    if(a.ab==='mold-breaker')o.push('かたやぶりは、ばけのかわを無視してふつうにダメージを与えます（ばけのかわは、はがれません）');
    else if(!d.disg)o.push('ばけのかわがはがれたあと（最大HPの1/8はもう減っている）として計算しています。いまのHPは「そのほかの条件」の残りHPで合わせてください');
    /* ばけのかわが残っているときの説明（1/8・端数・急所）は、結果の「ばけのかわの計算仕様」にたたんで出す（2026/11/16） */
  }
  for(const m of [a,d]){if(CALC_UNVERIFIED[m.ab])o.push(CALC_UNVERIFIED[m.ab]);if(CALC_UNIMPL.includes(m.ab))o.push(m.ab==='eelevate'?'うなぎのぼりは、参照実装に従ってじめん無効を計算しています。撃破後の能力上昇は未反映です。':`特性「${ABN[m.ab]||m.ab}」の効果は計算に入っていません`);if(m.item&&CALC_UNIMPL_IT.includes(m.item))o.push(`持ち物「${ITEMN[m.item]||m.item}」の効果は計算に入っていません`)}
  return o;
}
let CALC_FE=null;
function calcResult(){
  const a=calcMon('me',CS.a),d=calcMon('op',CS.d);
  /* 2026/11/20：持ち物が姿と合わない型は計算しない（理由を出す） */
  CALC_FE=[a.formErr&&{side:'me',no:CS.a.no,why:a.formErr},d.formErr&&{side:'op',no:CS.d.no,why:d.formErr}].filter(Boolean);if(!CALC_FE.length)CALC_FE=null;else return null;
  /* ばけのかわ：はじめは残っている。条件の「ばけのかわがはがれている」で外せる（2026/11/13） */
  if(d.ab==='disguise')d.disg=!CS.disgOff;
  const list=calcMoveList(CS.a);
  /* 技を選んでいないときは、いちばんダメージの大きい技（覚えさせた技の中から） */
  if(CS.mv==null){const set=CS.a.moves.length?CS.a.moves:list.slice(0,8);let best=null;const sw0=B.weather;B.weather=CS.weather?{k:CS.weather,t:5}:null;
    try{set.forEach(m=>{const v=bhits(a,m,d,{protean:CS.protean!==false}).total*(accOf(a,m,d)/100);if(!best||v>best.v)best={m,v}})}catch(e){}finally{B.weather=sw0}
    if(best)CS.mv=best.m.id}
  let mv=list.find(m=>m.id===CS.mv)||list[0];if(!mv)return null;CS.mv=mv.id;
  const sw=B.weather;B.weather=CS.weather?{k:CS.weather,t:5}:null;
  try{
    const op=calcOpt(),r=dmgRolls(a,mv,d,op);
    return{a,d,mv,list,r,ko:koInfo(r,d.hp),eff:bcalc(a,mv,d,{protean:op.protean}).eff,acc:accOf(a,mv,d),n:bhits(a,mv,d,{...op,r:100}).n,op};
  }finally{B.weather=sw}
}
/* 覚えさせた技（使用率の高い型）それぞれのダメージと、相手からの反撃 */
function calcOverview(R){
  const sw=B.weather;B.weather=CS.weather?{k:CS.weather,t:5}:null;
  try{
    const ms=[...CS.a.moves];if(!ms.some(m=>m.id===R.mv.id))ms.push(R.mv);
    const rows=ms.slice(0,6).map(m=>{const r=dmgRolls(R.a,m,R.d,{...calcOpt(),hits:m.id===R.mv.id?CS.hits||0:0});
      /* 2026/11/16 依頼主：ばけのかわが残っているときは、はがれたあと（r.next）の％を出す。倒せる回数は今までどおり1発目から数える */
      const sh=r.loss&&!r.disgFaint&&r.next&&r.next.length?r.next:r;
      return{m,lo:Math.min(...sh)/R.d.max*100,hi:Math.max(...sh)/R.d.max*100,ls:r.loss||0,after:sh!==r,ko:koInfo(r,R.d.hp),eff:bcalc(R.a,m,R.d,{protean:CS.protean!==false}).eff}});
    let back=null;try{const h=estHit(R.d,R.a);if(h&&h.mv)back={mv:h.mv,pct:h.pct}}catch(e){}
    return{rows,back};
  }finally{B.weather=sw}
}
const monOpts=sel=>P.map(p=>`<option value="${p.no}"${p.no===sel?' selected':''}>${p.n}</option>`).join('');
function calcSide(key,X,isAtk){
  const p=byNo[X.no],abl=ABD[X.no]||[];
  const stat=isAtk?[1,3]:[0,2,4];
  /* 実数値の表示は計算に使う姿で（2026/11/13：メガストーンを持たせても元の姿の数値を出していた）。
     ギルガルドの攻撃側はブレードフォルム、イルカマンはマイティフォルム（mkMon と同じ BATTLE_FORM） */
  const mg=megaOf(X.no,X.item),q=mg||p,bf=BATTLE_FORM[mg?mg.ab:X.ab];
  const st=bf&&bf.no===q.no&&(bf.always||isAtk)?calcStats({...q,s:bf.s},X.sp,X.up,X.dn):calcStats(q,X.sp,X.up,X.dn);
  const ks=[...Object.keys(MEGA).filter(k=>itemFor(X.no,k)),...Object.keys(ITEMN).filter(k=>!isStone(k))];
  return `<div class="cside">
  <div class="pills" style="padding:2px 16px 8px">${team.some(t=>t.no===X.no)||calcMyBuilds().some(b=>b.no===X.no)?`<button class="pill" data-c="${key}.src" data-v="mine" aria-pressed="${X.src==='mine'}">あなたの育成</button>`:''}<button class="pill" data-c="${key}.src" data-v="common" aria-pressed="${X.src==='common'}">${esc(X.src==='common'?calcSrcLabel(X):calcSrcLabel({...X,src:'common',form:null}))}</button></div>
  <div class="natr"><span style="width:62px">特性</span><select class="sel" data-c="${key}.ab">${abl.length?abl.map(([k,h])=>`<option value="${k}"${k===X.ab?' selected':''}>${ABN[k]||k}${h?'（隠れ）':''}</option>`).join(''):`<option value="">（なし）</option>`}</select></div>
  <div class="natr"><span style="width:62px">持ち物</span><select class="sel" data-c="${key}.item"><option value="">（なし）</option>${ks.map(k=>`<option value="${k}"${k===X.item?' selected':''}>${ITEMN[k]}</option>`).join('')}</select></div>
  ${megaOf(X.no,X.item)?`<p class="note" style="padding:0 16px 6px;color:var(--acc)">${megaOf(X.no,X.item).n}の姿（特性：${ABN[megaOf(X.no,X.item).ab]||megaOf(X.no,X.item).ab}）で計算します</p>`:''}
  <div style="padding:4px 12px 8px">${natGrid(X.up,X.dn,j=>`data-c="${key}.nat" data-v="${j}"`)}</div>
  <div class="cgrid">${stat.map(i=>`<label><span>${SN[i]} <b>${st[i]}</b></span><input type="number" min="0" max="${SP_CAP}" value="${X.sp[i]}" data-c="${key}.sp${i}" inputmode="numeric"><small>能力ポイント</small></label>`).join('')}
    ${[['atk','攻撃'],['def','防御'],['spa','特攻'],['spd','特防'],['spe','素早さ']].map(([k,n])=>`<label><span>${n}ランク</span><select class="sel" data-c="${key}.stg.${k}">${[6,5,4,3,2,1,0,-1,-2,-3,-4,-5,-6].map(v=>`<option value="${v}"${v===(X.stg[k]||0)?' selected':''}>${v>0?'+'+v:v}</option>`).join('')}</select></label>`).join('')}</div>
  </div>`;
}
/* 攻守の入れかえ（2026/11/11 依頼主：⇅ を180度回し、上下の2匹を0.3秒ですべらせて入れかえる。表示だけでなく中身も入れかえる）
   中身：2匹の育成（型・技・特性・持ち物・性格・能力ポイント・ランク）・残りHP・状態異常（攻撃側のやけど⇔受ける側の状態。
   攻撃側はやけどしか計算に使わないので、まひ等は CS.aSt に覚えておき、もう一度入れかえると受ける側に戻る）。技は新しい攻撃側のいちばん強い技に選び直す */
let CALC_ROT=0;
/* 入れかえの印：回る2本の矢印（🔄 の形を自分で描いたもの。2026/11/11 依頼主：回転するので ⇅ より 🔄。矢印の先は左右の端で、画面の上下の向き〔右＝下向き・左＝上向き〕） */
I.cycle='<path d="M7.05 7.05A7 7 0 0 1 19 12"/><path d="M16 9.6l3 3 3-3"/><path d="M16.95 16.95A7 7 0 0 1 5 12"/><path d="M2 14.4l3-3 3 3"/>';
function calcSwapData(){
  const a=CS.a;CS.a=CS.d;CS.d=a;CS.mv=null;
  const h=CS.aHP;CS.aHP=CS.dHP;CS.dHP=h;CS.disgOff=false;
  const aSt=CS.aSt&&((CS.aSt==='brn')===!!CS.burn)?CS.aSt:(CS.burn?'brn':'');
  CS.aSt=CS.dSt||'';CS.dSt=aSt;CS.burn=CS.aSt==='brn';
  if(typeof setupSwap==='function'&&CS.setup)setupSwap();   /* 積み技・バトンタッチの覚えもポケモンといっしょに入れかえる（86-setup.js） */
}
function calcSwap(draw){
  const box=document.querySelector('#calc-root .cv-vs'),sd=box?[...box.querySelectorAll('.cv-side')]:[];
  /* 動かす前の位置（変形を含まない位置） */
  const t0=sd.length===2?[sd[0].offsetTop,sd[1].offsetTop]:null;
  calcSwapData();CALC_ROT+=180;
  const y=scrY();draw();scrTo(0,y);
  const nb=document.querySelector('#calc-root .cv-vs'),ic=nb&&nb.querySelector('.cv-swi');
  if(!nb||!t0||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const ns=[...nb.querySelectorAll('.cv-side')],d=t0[1]-t0[0];
  /* ⇅ は前の向きから180度回す */
  if(ic){ic.style.transition='none';ic.style.transform=`rotate(${CALC_ROT-180}deg)`;void ic.offsetWidth;ic.style.transition='';ic.style.transform=`rotate(${CALC_ROT}deg)`}
  /* 新しい上の段（もとは下）は下から、新しい下の段（もとは上）は上からすべってくる */
  ns.forEach((el,i)=>{el.classList.remove('cv-swm');el.style.transform=`translateY(${i===0?d:-d}px)`;el.style.opacity='.55'});
  nb.classList.add('cv-anim');void nb.offsetWidth;
  ns.forEach(el=>{el.classList.add('cv-swm');el.style.transform='';el.style.opacity=''});
  clearTimeout(calcSwap.t);calcSwap.t=setTimeout(()=>{nb.classList.remove('cv-anim');ns.forEach(el=>el.classList.remove('cv-swm'))},340);
}
/* 描き直しても、押した部品（sel）が押す前と同じ画面の位置にあるようにスクロールを合わせる（2026/11/29）。見つからなければ前のスクロール位置のまま */
function calcKeep(sel,draw){
  const y=scrY(),q=()=>sel&&document.querySelector('#calc-root '+sel),e0=q(),t0=e0?e0.getBoundingClientRect().top:null;
  draw();scrTo(0,y);
  const e1=q();if(t0!=null&&e1){const d=e1.getBoundingClientRect().top-t0;if(Math.abs(d)>.5)scrTo(0,scrY()+d)}
}
function calcView(){
  setHeader('ダメージ計算','#/tools');
  if(!CS)calcInit();
  const draw=()=>{
    const R=calcResult();
    const pct=v=>(v/R.d.max*100).toFixed(1);
    /* 当たる回数が変わる技（2〜5回等）は、回数の分布を入れた r.dist の最小〜最大（2026/11/24） */
    const lo=R?(R.r.hitCounts&&R.r.dist?R.r.dist[0][0]:Math.min(...R.r)):0,hi=R?(R.r.hitCounts&&R.r.dist?R.r.dist[R.r.dist.length-1][0]:Math.max(...R.r)):0;
    const O=R?calcOverview(R):null;
    /* 名前は計算した姿（メガストーンを持てばメガシンカの姿。2026/11/20 RC3c） */
    const nmA=esc(R?R.a.p.n:byNo[CS.a.no].n),nmD=esc(R?R.d.p.n:byNo[CS.d.no].n);
    const sum=X=>{const parts=[X.ab&&ABN[X.ab],X.item&&ITEMN[X.item],(NATS.find(([n,u,d])=>u===X.up&&d===X.dn)||[''])[0]].filter(Boolean);return esc(parts.join('・')||'特性・持ち物なし')};
    const effTag=e=>e>=4?'<span class="cv-e good">ばつぐん×4</span>':e>=2?'<span class="cv-e good">ばつぐん</span>':e===0?'<span class="cv-e none">こうかなし</span>':e<1?'<span class="cv-e weak">いまひとつ</span>':'';
    /* 受けたあとの残りHP（多く残る〜少なく残る） */
    /* 2026/11/13：いまのHP（残りHPの条件）から引く。ばけのかわの減少（R.r.loss）も引く（技のダメージとは別） */
    const ls=R&&R.r.loss||0,cur0=R?R.d.hp/R.d.max*100:100;
    const dAfter=!!(ls&&!R.r.disgFaint&&R.r.next&&R.r.next.length);
    const remHi=R?Math.max(0,(R.d.hp-lo-ls)/R.d.max*100):0,remLo=R?Math.max(0,(R.d.hp-hi-ls)/R.d.max*100):0;
    /* ばけのかわ（2026/11/16 依頼主「結果をすぐ読めるように」）：いつも見えるのは2行だけ。
       1行目＝1発目（技のダメージ0%・はがれて減るHP）、2行目＝2発目以降（はがれたあとのダメージと、倒せる回数の札と同じ数）。
       1/8・端数・急所・％に入れない理由などの決まりは「ばけのかわの計算仕様」にたたむ。計算（R.r.loss・R.r.next・R.ko）は変えない */
    /* 2026/11/16 依頼主「1発目が0%なのはわかる。知りたいのは はがれたあと」：大きな数は はがれたあと（R.r.next）、1発目はこの1行だけ。
       はがれた時点で倒れるときは、大きな数は今までどおり技のダメージ。計算（R.r・R.r.loss・R.r.next・R.ko）は変えない */
    const disgHTML=()=>{if(!ls)return'';const rest=(R.n||1)-1;
      const l1=`<div class="cv-dl"><b>${L('1発目','1st hit')}</b>：${R.r.disgFaint?L(`ばけのかわで 0%（皮がはがれて HP −${ls} → 倒れます）`,`0% from Disguise (breaks, HP −${ls} → faints)`)
        :rest>0?L(`ばけのかわが1発を防ぎ、残り${rest}回で ${pct(lo)}% 〜 ${pct(hi)}%（皮がはがれて HP −${ls}）`,`Disguise blocks one hit; the other ${rest}: ${pct(lo)}–${pct(hi)}% (breaks, HP −${ls})`)
        :L(`ばけのかわで 0%（皮がはがれて HP −${ls}）`,`0% from Disguise (breaks, HP −${ls})`)}</div>`;
      const spec=[L(`はがれるときに減るHPは最大HP ${R.d.max} の1/8＝${ls}（端数切り捨て）。技のダメージではありません`,`The HP lost when it breaks is 1/8 of max HP ${R.d.max} = ${ls} (rounded down). It is not move damage`),
        L('上の技のダメージの％には入れず、残りHPと倒せる回数に入れています','It is not included in the move-damage % above, but it is included in the HP left and the hits to KO'),
        L('急所に当たっても1発目は0です','Even a critical hit deals 0 on the first hit'),
        R.r.disgFaint?L(`いまのHP（${R.d.hp}）はこの減少以下なので、ここで倒れます${rest>0?'。この技の残りの当たりはありません':''}`,`Current HP (${R.d.hp}) is at most this loss, so it faints here${rest>0?'; the remaining hits do not happen':''}`)
          :rest>0?L(`この技は${rest+1}回当たります。1発目をばけのかわが防ぎ、残りの${rest}回はふつうにダメージを受けます（上の％はその合計）`,`This move hits ${rest+1} times. Disguise blocks the first; the other ${rest} deal normal damage (the % above is their total)`):'',
        L('「はがれたあと」は、はがれたあとにこの技を受けたときのダメージです。倒せる回数と残りHPは1発目（ばけのかわ）から数えています','"After Disguise" is the damage this move deals once it has broken. Hits to KO and HP left are counted from the first (Disguise) hit')].filter(Boolean);
      return `<div class="cv-disg" data-notr>${l1}<details class="cv-dspec"><summary>${L('ばけのかわの計算仕様','How Disguise is calculated')}</summary><ul>${spec.map(t=>`<li>${t}</li>`).join('')}</ul></details></div>`};
    const hpCol=v=>v>50?'#00ba7c':v>20?'#ffb020':'#f4212e';
    V.innerHTML=`<div id="calc-root"><div class="fmtbar"><span>対戦の形式</span>${fmtSwitch()}</div>
    <div class="cv-vs">
      <div class="cv-side"><span class="cv-lab">${L('攻撃する','Attacker')}</span>${monField(`data-c="a.no" data-calcpick data-show="${(megaOf(CS.a.no,CS.a.item)||{}).no||CS.a.no}"`,CS.a.no,(megaOf(CS.a.no,CS.a.item)||{}).no)}<span class="cv-sum${CS.a.src==='mine'?' cv-mine':''}" data-notr><b class="cv-src">${esc(calcSrcLabel(CS.a))}</b>: ${sum(CS.a)}</span></div>
      <button class="cv-swap" id="c-swap" aria-label="攻守を入れ替える" title="攻守を入れ替える"><span class="cv-swi" style="transform:rotate(${CALC_ROT}deg)">${SVG(I.cycle,22)}</span></button>
      <div class="cv-side"><span class="cv-lab">${L('受ける','Defender')}</span>${monField(`data-c="d.no" data-calcpick data-show="${(megaOf(CS.d.no,CS.d.item)||{}).no||CS.d.no}"`,CS.d.no,(megaOf(CS.d.no,CS.d.item)||{}).no)}<span class="cv-sum${CS.d.src==='mine'?' cv-mine':''}" data-notr><b class="cv-src">${esc(calcSrcLabel(CS.d))}</b>: ${sum(CS.d)}</span></div>
    </div>
    ${CALC_FE?formErrHTML(CALC_FE):''}${R?`<div class="cres cv-res">
      <div class="cres-h" data-notr>${L(`${nmA}の<b>${esc(mvNm(R.mv))}</b> → ${nmD}`,`${nmA}'s <b>${esc(mvNm(R.mv))}</b> → ${nmD}`)} ${effTag(R.eff)}${R.acc<100?`<span class="cv-e">命中${Math.round(R.acc)}</span>`:''}</div>
      ${R.eff===0?`<div class="cres-big">0%</div><div class="cv-ko">${L('こうかがありません（タイプか特性で防がれます）','No effect (blocked by type or ability)')}</div>`:`
      <div class="cv-main"><div class="cres-big">${dAfter?`<small class="cv-aft">${L('はがれたあと','After Disguise')}</small>${pct(Math.min(...R.r.next))}<small>%</small> 〜 ${pct(Math.max(...R.r.next))}<small>%</small>`:`${ls?`<small>${L('技のダメージ','Move damage')} </small>`:''}${pct(lo)}<small>%</small> 〜 ${pct(hi)}<small>%</small>`}</div>${koBadge(R.ko)}</div>
      ${disgHTML()}
      ${ls&&R.ko&&R.ko.n&&R.ko.n<=8&&koSure(R.ko)?'':`<div class="cv-ko" data-notr>${koPlain(R.ko)}</div>`}
      <div class="cv-hp" aria-label="受けたあとの残りHP"><i class="cv-hp-rem" style="width:${remLo}%;background:${hpCol(remLo)}"></i><i class="cv-hp-rng" style="left:${remLo}%;width:${Math.max(.6,remHi-remLo)}%"></i><i class="cv-hp-lost" style="left:${remHi}%;width:${Math.max(0,cur0-remHi)}%"></i></div>
      <div class="cres-s" data-notr>${ls?L('1発目のあとの残りHP','HP left after the 1st hit'):L('残りHP','HP left')}: ${remHi<=0?L('0%（倒れます）','0% (KO)'):Math.round(remLo)===Math.round(remHi)?Math.round(remHi)+'%':`${Math.round(remLo)}〜${Math.round(remHi)}%`}</div>
      <div class="cv-raw num" data-notr>${ls?L('技のダメージ','Move damage'):L('ダメージ','Damage')} ${lo}–${hi}${ls?`<span aria-hidden="true">／</span>${L('ばけのかわ','Disguise')} −${ls}`:''}<span aria-hidden="true">／</span>HP ${R.d.max}${R.d.hp<R.d.max?`<span aria-hidden="true">／</span>${L('いまのHP','current HP')} ${R.d.hp}`:''}</div>`}
      ${(()=>{const t=[mvNote(R),...calcNotes(R)].filter(Boolean).join('。');return t?`<div class="cres-n">${esc(t)}</div>`:''})()}
    </div>
    ${R?`<div class="btns" style="padding:4px 16px 0"><button class="btn btn-s" id="c-share">${SVG(I.share,16)}結果を共有</button></div>`:''}
    ${O&&O.rows.length?`<div class="sec"><h2>技ごとのダメージ</h2><span style="font-size:12px;color:var(--dim)">押すと上に出ます</span></div>
    <div class="cv-mvs">${O.rows.map(x=>`<button class="cv-mv${x.m.id===R.mv.id?' on':''}" data-mvpick="${x.m.id}"><span class="cv-mn" data-notr>${esc(mvNm(x.m))}<small>${x.m.t}・${['物理','特殊','変化'][x.m.cls]}</small></span>
      <span class="cv-mb"><i style="width:${Math.min(100,x.hi)}%;background:${x.eff===0?'var(--line)':x.hi>=100?'#f4212e':x.hi>=50?'#ffb020':'var(--acc)'}"></i></span>
      <span class="cv-mp num">${x.eff===0?L('無効','Immune'):`${Math.round(x.lo)}〜${Math.round(x.hi)}%${x.ls?`<small>${x.after?L('はがれたあと','after Disguise'):'＋'+L('ばけのかわ','Disguise')}</small>`:''}`}</span><span class="cv-mk" data-notr>${x.eff===0||!x.ko.n||x.ko.n>8?'':koSure(x.ko)?L(`確定${x.ko.n}発`,`${x.ko.n}HKO`):L(`乱数${x.ko.n}発`,`chance ${x.ko.n}HKO`)}</span></button>`).join('')}</div>
    <div class="natr" style="padding-top:8px"><span style="width:62px;font-size:13px;color:var(--dim)">ほかの技</span><select class="sel" data-c="mv" data-notr>${R.list.map(m=>`<option value="${m.id}"${m.id===R.mv.id?' selected':''}>${mvNm(m)}（${m.t}・${['物理','特殊','変化'][m.cls]}・${['seismictoss','nightshade','superfang','endeavor','finalgambit'].includes(mkey(m))?'固定ダメージ':'威力'+(m.pow||'変動')}${m.maxH>1?(m.minH===m.maxH?'×'+m.maxH:`×${m.minH}〜${m.maxH}`):''}）</option>`).join('')}</select></div>`:''}
    ${O&&O.back?`<div class="cv-back" data-notr>${L(`反撃されると：${nmD}の<b>${esc(mvNm(O.back.mv))}</b>で、${nmA}は約<b>${Math.round(O.back.pct)}%</b>受けます${O.back.pct>=100?'（一撃で倒されます）':''}`,`If ${nmD} hits back with <b>${esc(mvNm(O.back.mv))}</b>, ${nmA} takes about <b>${Math.round(O.back.pct)}%</b>${O.back.pct>=100?' (OHKO)':''}`)}</div>`:''}`:'<p class="empty">この組み合わせでは計算できる技がありません。</p>'}
    <div class="sec"><h2>条件</h2></div>
    <div class="pills" style="padding:0 16px 8px;flex-wrap:wrap">
      <button class="pill" data-t="crit" aria-pressed="${CS.crit}">急所</button>
      ${FMT==='double'?`<button class="pill" data-t="spread" aria-pressed="${CS.spread}">${L('全体技が複数に当たる（×0.75）','Spread move hits multiple targets (×0.75)')}</button>`:''}
      <button class="pill" data-t="screen" aria-pressed="${CS.screen}">${R&&R.mv.cls?L('ひかりのかべ','Light Screen'):L('リフレクター','Reflect')}${FMT==='double'?L('（受ける側2匹）',' (two on defending side)'):''}</button>
      <button class="pill" data-t="burn" aria-pressed="${CS.burn}">攻撃側がやけど</button>
      ${R&&MCOND[mkey(R.mv)]?`<button class="pill" data-t="cond" aria-pressed="${CS.cond}">${MCOND[mkey(R.mv)]}（威力2倍）</button>`:''}
      ${R&&(R.a.ab==='protean'||R.a.ab==='libero')?`<button class="pill" data-t="protean" aria-pressed="${CS.protean!==false}">${ABN[R.a.ab]}がこの技で発動する</button>`:''}
      ${R&&R.d.ab==='disguise'&&R.a.ab!=='mold-breaker'?`<button class="pill" data-t="disgOff" aria-pressed="${!!CS.disgOff}">ばけのかわがはがれている</button>`:''}</div>
    ${typeof setupHTML==='function'?setupHTML(R):''}
    ${R&&R.mv.maxH>1&&R.mv.minH!==R.mv.maxH&&R.a.ab!=='skill-link'?`<div class="natr"><span style="width:62px">当たる回数</span><select class="sel" data-c="hits" id="c-hits">${Array.from({length:R.mv.maxH-R.mv.minH+1},(_,i)=>R.mv.minH+i).map(v=>`<option value="${v}"${v===R.n?' selected':''}>${v}回</option>`).join('')}</select></div>`:''}
    <div class="natr"><span style="width:62px">天気</span><select class="sel" data-c="weather">${[['','なし'],['sun','はれ'],['rain','あめ'],['sand','すなあらし'],['snow','ゆき']].map(([k,n])=>`<option value="${k}"${k===CS.weather?' selected':''}>${n}</option>`).join('')}</select></div>
    ${R&&MCOUNT[mkey(R.mv)]?`<div class="natr"><span style="width:62px">回数</span><select class="sel" data-c="cnt">${Array.from({length:MCOUNT[mkey(R.mv)][1]+1},(_,i)=>`<option value="${i}"${i===CS.cnt?' selected':''}>${MCOUNT[mkey(R.mv)][0]}：${i}</option>`).join('')}</select></div>`:''}
    <details class="cv-more"${CALC_OPEN.a?' open':''} data-more="a"><summary><b>${L(`${nmA}の育成を変える`,`Edit ${nmA}'s set`)}</b><span>特性・持ち物・性格・能力ポイント・ランク</span></summary>${calcSide('a',CS.a,true)}</details>
    <details class="cv-more"${CALC_OPEN.d?' open':''} data-more="d"><summary><b>${L(`${nmD}の育成を変える`,`Edit ${nmD}'s set`)}</b><span>特性・持ち物・性格・能力ポイント・ランク</span></summary>${calcSide('d',CS.d,false)}</details>
    <details class="cv-more"${CALC_OPEN.x?' open':''} data-more="x"><summary><b>そのほかの条件</b><span>残りHP・状態異常</span></summary>
      <div class="natr"><span style="width:62px">残りHP</span><label class="hpin">攻撃側<input type="number" min="1" max="100" value="${CS.aHP}" data-c="aHP" inputmode="numeric">%</label><label class="hpin">受ける側<input type="number" min="1" max="100" value="${CS.dHP}" data-c="dHP" inputmode="numeric">%</label></div>
      <div class="natr"><span style="width:62px">状態</span><select class="sel" data-c="dSt">${[['','受ける側：状態異常なし'],['brn','受ける側：やけど'],['par','受ける側：まひ'],['psn','受ける側：どく'],['tox','受ける側：もうどく'],['slp','受ける側：ねむり'],['frz','受ける側：こおり']].map(([k,n])=>`<option value="${k}"${k===CS.dSt?' selected':''}>${n}</option>`).join('')}</select></div></details>
    ${R?`<details class="cv-more"><summary><b>乱数16段階のダメージ</b><span>${R.n>1?'連続技は全部の当たりが同じ段階のときの合計':'ダメージは85〜100%の16通りでばらつきます'}</span></summary><div class="crolls" style="padding:8px 16px 12px">${R.r.map((v,i)=>`<span>${85+i}%<b>${v}</b></span>`).join('')}</div></details>
    <details class="edd cver" id="c-ver"${DVER.open?' open':''}><summary>ゲームの結果と照らし合わせる</summary>
      <p class="note" style="padding:6px 0 4px">上と同じ条件でゲーム内で技を当て、実際に減ったHPを入れてください。自分のポケモンが受けたときは数値、相手のときは％で入れます。</p>
      <div class="cver-r"><div class="pills" style="padding:0"><button class="pill" data-vu="n" aria-pressed="${DVER.unit==='n'}">数値</button><button class="pill" data-vu="p" aria-pressed="${DVER.unit==='p'}">％</button></div>
        <input type="number" id="c-obs" inputmode="decimal" min="0" placeholder="${DVER.unit==='n'?'例：'+R.r[8]:'例：'+pct(R.r[8])}" aria-label="ゲームで出たダメージ">
        <button class="btn btn-p" id="c-rec">記録</button></div>
      <div id="c-verdict" class="cver-v" aria-live="polite"></div>
      ${dvList()}
    </details>`:''}
    <details class="cv-more"><summary><b>計算について</b><span>どこまで計算に入っているか</span></summary>
    <p class="note" style="color:var(--mute)">Lv50で計算しています。計算の手順と端数の処理は本編（スカーレット・バイオレット）と同じ方式です。対戦で広く使われている計算機と、ランダムな組み合わせ（毎回1500通り）と、決まった場面（連続技・メガシンカ・持ち物や特性による無効など）で一致することを確かめています。ポケモンチャンピオンズにだけある特性の効果は、ゲームではまだ確かめていません。メガストーンを持たせるとメガシンカ後の姿で計算します。急所・天気・やけど・ランク・壁・持ち物と、ダメージに関わる主な特性（メガシンカの特性を含む）に対応しています。けたぐり・ジャイロボール・ふんか・たたりめ・はたきおとす・ちきゅうなげなど、条件で威力やダメージが変わる技も計算します。連続技は1発ずつ順番に計算します（2〜5回の技は、選んだ回数。はじめは3回）。フィールド（エレキ・グラス・サイコ・ミスト）にはまだ対応していません。オボンのみなどの回復は含みません。</p>
    ${srcLine('formula','calc')}</details>
    </div>`;
    const root=document.getElementById('calc-root');
    root.querySelectorAll('[data-c]').forEach(el=>{
      const ev=el.tagName==='BUTTON'?'click':'change';
      el.addEventListener(ev,()=>{
        const s0=calcSig();
        const [k1,k2,k3]=el.dataset.c.split('.');const v=el.dataset.v??el.value;
        if(k1==='mv'){CS.mv=+v;CS.hits=0}
        else if(k1==='hits'){CS.hits=+v}
        else if(k1==='weather'){CS.weather=v}
        else if(k1==='aHP'||k1==='dHP'){CS[k1]=Math.max(1,Math.min(100,+v||100))}
        else if(k1==='dSt'){CS.dSt=v}
        else if(k1==='cnt'){CS.cnt=+v}
        else{const X=CS[k1];
          if(k2==='no'){CS[k1]=calcX(+v,k1==='d'?'common':undefined);CS.snap=null;CS.mv=null;CS.hits=0;CS.disgOff=false;if(typeof setupSideChanged==='function')setupSideChanged(k1);calcEnsure(+v)}
          else if(k2==='src'){CS[k1]=calcX(X.no,v,{form:X.form});if(k1==='a')CS.mv=null;if(typeof setupSideChanged==='function')setupSideChanged(k1)}
          else if(k2==='ab'){X.ab=v;X.edited=true;(X.tch=X.tch||{}).ab=1}
          else if(k2==='item'){X.item=v;X.form=(megaOf(X.no,v)||{}).no||null;X.edited=true;(X.tch=X.tch||{}).item=1}
          else if(k2==='nat'){const n=NATS[+v];X.up=n[1];X.dn=n[2];X.edited=true;(X.tch=X.tch||{}).nat=1}
          else if(k2==='stg')X.stg[k3]=+v;
          else if(k2.startsWith('sp')){X.edited=true;(X.tch=X.tch||{}).sp=1;const i=+k2.slice(2),others=X.sp.reduce((s,x,j)=>j===i?s:s+x,0);X.sp[i]=Math.max(0,Math.min(+v||0,SP_CAP,SP_TOTAL-others))}
        }
        const as=`[data-c="${el.dataset.c}"]${el.dataset.v!=null?`[data-v="${el.dataset.v}"]`:''}`;if(el.tagName==='INPUT')setTimeout(()=>{calcKeep(as,draw);calcEv(s0)},0);else{calcKeep(as,draw);calcEv(s0)}
      });
    });
    root.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{const s0=calcSig();CS[b.dataset.t]=!CS[b.dataset.t];calcKeep(`[data-t="${b.dataset.t}"]`,draw);calcEv(s0)});
    /* 積み技・ランク（86-setup.js）：操作の前の指紋 s0 を受け取り、変わったときだけ数える */
    if(typeof setupBind==='function')setupBind(root,(s0,sel)=>{calcKeep(sel,draw);calcEv(s0)});
    bindFmt(root,()=>{CS.a=calcRe(CS.a);CS.d=calcRe(CS.d);draw();calcEnsure(CS.a.no,CS.d.no).then(c=>{if(c&&keyOf(cur)==='calc'){CS.a=calcRe(CS.a);CS.d=calcRe(CS.d);draw()}})});
    /* ポケモンを選ぶ画面から（姿・マイポケモン・推定の型をそのまま） */
    root.querySelectorAll('select[data-calcpick]').forEach(sel=>sel.addEventListener('pcpick',e=>{const v=e.detail||{},k1=sel.dataset.c.split('.')[0];
      const s0=calcSig();
      CS[k1]=calcX(+v.no,v.src||(k1==='d'?'common':undefined),{ref:v.ref});CS.mv=null;CS.hits=0;CS.disgOff=false;
      if(typeof setupSideChanged==='function')setupSideChanged(k1);calcEnsure(CS[k1].no);
      calcKeep(`[data-c="${k1}.no"]`,draw);calcEv(s0)}));
    calcVerBind(R,draw);
    root.querySelectorAll('[data-mvpick]').forEach(b=>b.onclick=()=>{const s0=calcSig();CS.mv=+b.dataset.mvpick;CS.hits=0;const y=scrY();draw();scrTo(0,y);calcEv(s0)});
    root.querySelectorAll('details[data-more]').forEach(d=>d.addEventListener('toggle',()=>{CALC_OPEN[d.dataset.more]=d.open}));
    document.getElementById('c-swap').onclick=()=>{calcSwap(draw);setTimeout(calcEv,400)};
    /* 長い一覧（特性・持ち物・ほかの技）は名前で探して選べる（74-sselect.js。中身は今までの select のまま） */
    if(typeof ssEnhance==='function')ssEnhance(root,'[data-c="a.ab"],[data-c="a.item"],[data-c="d.ab"],[data-c="d.item"],[data-c="mv"]');
  };
  draw();
  calcEnsure(CS.a.no,CS.d.no).then(ch=>{if(ch&&keyOf(cur)==='calc'){CS.a=calcRe(CS.a);CS.d=calcRe(CS.d);draw()}});
}
/* 使用率の高い型のためにラダー集計を読み込む（読み込めたら true） */
async function calcEnsure(...nos){
  try{if(!(await liveInit()))return false;const need=nos.filter(n=>LIVE.csv[n]===undefined);if(!need.length)return false;await Promise.all(need.map(liveMon));return true}catch(e){return false}
}

