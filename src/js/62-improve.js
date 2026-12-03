/* ===================== 第6段階：改善案（2026/11/10 依頼主「パーティ診断エンジン強化」） =====================
   入れかえ・技・能力ポイント・性格・持ち物・役割（型）・選出の変え方を、変更後のパーティで dgTeam と同じ計算をし直して比べる。
   ・比べる数：× の相手・△以下・後出しして勝てる匹がいない相手・半分以上を一撃で倒される相手・だれも先に動けない相手・◎
   ・大事な役目を失わせない：変更前に ◎○ だった相手が △以下に落ちる案、× が増える案は出さない
   ・良くなる相手と悪くなる相手（◎→○など、落ちても○以上のもの）を名前と計算で出す
   ・育成の変更後は全体を組み直し、同じ入力の対面の結果を使い回す
   ・ゲームにある持ち物（CH_ITEMS）・覚える技・持てる特性だけを使う。メガストーンは変えない（メガシンカの形が変わるため） */
const IMP_W={x:3,w:1.5,nosw:1,ohko:1,slow:.7,st:.3};
/* 1対1の計算では正しく扱えない技は候補にしない：受けると失敗・ためる・反動で動けない・自分が倒れる・前のターンしだい・最後にしか出せない 等 */
/* はやてがえし（2026/12/03）：相手が先制技を選んだときだけ成功する技。1対1の計算では相手の技選びを数えないので失敗として扱い（moveUsable）、
   技の案の候補にもしない（失敗する技で枠を埋めると、ほかの候補が上位7つから外れるため） */
const IMP_NOMV=new Set(['focuspunch','upperhand','solarbeam','solarblade','skyattack','meteorbeam','electroshot','hyperbeam','gigaimpact','blastburn','frenzyplant','hydrocannon','rockwrecker','explosion','selfdestruct','mistyexplosion','finalgambit','lastresort','belch','futuresight','doomdesire','counter','mirrorcoat','metalburst','spitup','fling','dig','dive','fly','bounce','phantomforce','beakblast','shellsidearm','uproar','thrash','petaldance','outrage','ragingfury','firstimpression','synchronoise','overheat','leafstorm','dracometeor','superpower','makeitrain','psychoboost','fleurcannon','hammerarm','icehammer','spinout','clangingscales','vcreate','headlongrush','armorcannon']);
/* 入れかえ先にしない技（役目のある技）：ねこだまし・交代技・先制技・こうそくスピン等 */
const IMP_KEEP=new Set(['fakeout','uturn','voltswitch','flipturn','rapidspin','mortalspin','knockoff']);
/* 計算用の型 → 保存の形（技は番号、まもるは182） */
function impSaved(no,s){
  const p=byNo[no],phys=p.s[1]>=p.s[3];
  const mv=(s.moves||[]).map(m=>typeof m==='number'?{id:m,n:mName(m)}:m&&m.prot?protSaved(m):m&&m.id>0?{id:m.id,n:mName(m.id)}:null).filter(Boolean);
  return{ab:s.ab?{k:s.ab,n:ABN[s.ab]||s.ab}:null,it:s.item?{k:s.item,n:ITEMN[s.item]||s.item}:null,mv,sp:s.sp?[...s.sp]:(phys?[2,32,0,0,0,32]:[2,0,0,32,0,32]),up:s.up??(phys?1:3),dn:s.dn??(phys?3:1)};
}
/* いまの育成（未登録の部分は計算に使っている型で埋める）。登録した変化技（つるぎのまい等）はそのまま残す */
function impBase(x){
  const calc=impSaved(x.no,mySetFor(x.no)),s=x.set||{};
  return{...calc,...Object.fromEntries(Object.entries(s).filter(([k,v])=>v!=null&&!(Array.isArray(v)&&!v.length))),mv:(s.mv&&s.mv.length?s.mv:calc.mv).map(m=>({...m})),sp:[...(s.sp||calc.sp)]};
}
/* パーティを一時的に入れかえて計算する（mySetFor・teamWx はいまのパーティ team を見るため）。必ず元に戻す */
function impWith(entries,fn){
  if(entries.length===team.length&&entries.every((x,i)=>x===team[i]))return fn();
  const keep=team.slice(),keepSel=team.map(x=>x.sel),next=[...entries];
  team.length=0;team.push(...next);TWX_K=null;
  try{return fn()}finally{team.length=0;keep.forEach((x,k)=>{x.sel=keepSel[k];team.push(x)});TWX_K=null}
}
const impLv=rs=>{const st=rs.filter(r=>r.r>=4).length,ok=rs.filter(r=>r.r>=3).length,wk=rs.filter(r=>r.r===2).length;return st>=2?4:st===1?3:ok||wk?2:1};
/* 変更後の全体を再計算する。素早さ・技・メガ・天気・相手の特性推定は他の列にも影響するため、古い列を流用しない。 */
function impRecalc(entries,T0){
  /* 変更前の T0 があれば、メガの匹が変わらない限り変更前と同じメガで比べる（dgMegaOpt）。無ければ自動 */
  return impWith(entries,()=>dgTeam0(entries,20,T0?dgMegaOpt(T0,entries):undefined));
}
/* 計算したメガシンカ（変更前→変更後）。変わったときだけ文にする */
function impMegaChg(T0,T1){const n=T=>T&&T.mega&&T.mega.i>=0?((T.M[T.mega.i]&&T.M[T.mega.i].p)||T.ms[T.mega.i].p).n:'メガシンカなし';
  const a=n(T0),b=n(T1);return a===b?'':`計算したメガシンカ：${a} → ${b}（変更後のパーティの条件で計算し直しました）`}
function impMetric(T,keep){const m=dgMetric(T,keep);m.st=(keep?T.rows.filter(r=>keep.has(r.q.no)):T.rows).filter(r=>r.lvl===4).length;return m}
function impGain(b,a){return IMP_W.x*(b.x-a.x)+IMP_W.w*(b.w-a.w)+IMP_W.nosw*(b.nosw-a.nosw)+IMP_W.ohko*(b.ohko-a.ohko)+IMP_W.slow*(b.slow-a.slow)+IMP_W.st*(a.st-b.st)}
/* 変更前→変更後の比べ方（dgDiff）と、大事な役目を失うか（◎○→△以下・×が増える） */
function impJudge(T0,T1){
  const D=dgDiff(T0,T1),b=impMetric(T0,D.keep),a=impMetric(T1,D.keep);
  const by1=new Map(T1.rows.map(r=>[r.q.no,r]));
  const lost=T0.rows.filter(r=>D.keep.has(r.q.no)&&r.lvl>=3&&by1.get(r.q.no).lvl<=2).map(r=>r.q.n);
  const soft=T0.rows.filter(r=>D.keep.has(r.q.no)&&r.lvl===4&&by1.get(r.q.no).lvl===3).map(r=>r.q.n);
  return{D,b,a,lost,soft,gain:impGain(b,a),ok:!lost.length&&a.x<=b.x&&impGain(b,a)>.5};
}
function impTrEvaluation(T0,T1){
  if(!T0.tr?.on)return null;
  if(!T1.tr?.on)return {loss:'変更後はトリックルーム構築として評価できなくなります'};
  const active=T=>({...T,rows:T.rows.map(r=>({...r,res:r.resTR,lvl:r.lvlTR}))});
  const result=impJudge(active(T0),active(T1));
  const loss=result.lost.length||result.a.x>result.b.x||result.gain<0;
  return {...result,loss:loss?result.D.dn.join('／')||'トリックルーム中の対応力が下がります':''};
}
function impEvaluate(T0,T1){
  const J=impJudge(T0,T1);
  return {...J,tr:J.ok?impTrEvaluation(T0,T1):null};
}
const impGainLabel=n=>(n>0?'+':'')+n.toFixed(1)+'点';
/* 変えた匹（入れかえなら外す匹と入れる匹）の変化：実数値・技・持ち物・特性・その匹自身の成績 */
function impMember(T0,T1,o){
  const i=o.i,out=[];if(i==null||!T0.M[i]||!T1.M[i])return out;
  const a=T0.M[i],b=T1.M[i],nm0=formInfo(T0.ms[i].p).base,nm1=formInfo(T1.ms[i].p).base;
  const own=(T,k)=>{const z=T.rows.map(r=>({r,z:r.res.find(q=>q.i===k)})).filter(y=>y.z);return{atk:z.filter(y=>y.z.k==='ko_fast').map(y=>y.r.q.n),st:z.filter(y=>y.z.r>=4).map(y=>y.r.q.n),sw:z.filter(y=>y.z.swIn==='win').map(y=>y.r.q.n)}};
  const A=own(T0,i),B=own(T1,i);
  const lst=(x,y,lab)=>{const lost=x.filter(n=>!y.includes(n)),gain=y.filter(n=>!x.includes(n));if(lost.length||gain.length)out.push({t:`${lab} ${x.length}→${y.length}匹${gain.length?`（増える：${gain.slice(0,4).join('・')}${gain.length>4?' など':''}）`:''}${lost.length?`（減る：${lost.slice(0,4).join('・')}${lost.length>4?' など':''}）`:''}`,bad:lost.length>gain.length})};
  if(o.kind==='swap'){out.push({t:`外す${nm0}が有利だった相手：${A.st.join('・')||'なし'}／入れる${nm1}が有利な相手：${B.st.join('・')||'なし'}`,bad:false});return out}
  const st=SN.map((n,k)=>a.st[k]!==b.st[k]?`${n} ${a.st[k]}→${b.st[k]}`:'').filter(Boolean);if(st.length)out.push({t:`${nm0}の実数値：${st.join('・')}`,bad:SN.some((_,k)=>b.st[k]<a.st[k])});
  if(a.item!==b.item)out.push({t:`持ち物：${a.item?ITEMN[a.item]:'なし'} → ${b.item?ITEMN[b.item]:'なし'}`,bad:false});
  if(a.ab!==b.ab)out.push({t:`特性：${ABN[a.ab]||'―'} → ${ABN[b.ab]||'―'}`,bad:false});
  const m0=(o.base&&o.base.mv||[]).map(m=>m.n),m1=(o.entries[i].set&&o.entries[i].set.mv||[]).map(m=>m.n);
  const rm=m0.filter(n=>!m1.includes(n)),ad=m1.filter(n=>!m0.includes(n));if(rm.length||ad.length)out.push({t:`技：外れる ${rm.join('・')||'なし'}／入る ${ad.join('・')||'なし'}`,bad:rm.length>0});
  lst(A.atk,B.atk,`${nm0}が上から倒せる相手`);lst(A.st,B.st,`${nm0}が有利（◎の役目）に戦える相手`);lst(A.sw,B.sw,`${nm0}が後出しして勝てる相手`);
  return out;
}
/* 変える匹自身の大事な役目を失うか（2026/11/10）：上から倒せる相手か、有利（◎の役目）に戦える相手が、3匹以上かつ半分以上（有利は3割以上）減るなら失うとみなす */
function impRoleLoss(T0,T1,i){
  const c=(T,f)=>T.rows.filter(r=>{const z=r.res.find(q=>q.i===i);return z&&f(z)}).length;
  const a0=c(T0,z=>z.k==='ko_fast'),a1=c(T1,z=>z.k==='ko_fast'),s0=c(T0,z=>z.r>=4),s1=c(T1,z=>z.r>=4),w0=c(T0,z=>z.swIn==='win'),w1=c(T1,z=>z.swIn==='win');
  const nm=formInfo(T0.ms[i].p).base;
  if(a0-a1>=3&&a1<=a0/2)return `${nm}が上から倒せる相手が${a0}→${a1}匹に減る`;
  if(s0-s1>=3&&s1<=s0*.7)return `${nm}が有利に戦える相手が${s0}→${s1}匹に減る`;
  if(w0-w1>=3&&w1<=w0/2)return `${nm}が後出しして勝てる相手が${w0}→${w1}匹に減る`;
  return null;
}
const IMP_KIND={joint:'統合育成',swap:'入れかえ',move:'技',sp:'能力ポイント',nat:'性格',item:'持ち物',role:'型（役割）',sel:'選出'};
/* 改善案を作る。戻り値：[{kind,i,title,why,entries（変更後）,J（比べた結果）,apply}] */
/* 入れかえ先にしない採用率（%）。使用データで多く使われている技は、1対1のダメージだけで「いらない」とは言えない */
const IMP_USED=30;
/* その匹の技の採用率（%）：ランクバトルの集計（種族ごと）と PokéKit（姿・メガストーンごと）の高い方 */
function impUsePct(no,stone){stone=stone&&isStone(stone)?stone:null;const out={};const put=(id,pc)=>{if(id&&pc!=null&&!(out[id]>=pc))out[id]=pc};
  try{const d=typeof LIVE!=='undefined'&&LIVE.csv[no];if(d&&d.mv)d.mv.forEach(([n,pc])=>put(MVKA[nrm(n)],pc))}catch(e){}
  try{if(typeof mvpRowOf==='function'){const r=mvpRowOf(typeof FMT!=='undefined'?FMT:'single',no,stone);if(r&&r.mv)r.mv.forEach(([k,pc])=>put(MVKA[nrm(k)],pc))}}catch(e){}
  return out}
// Convert only candidates from the same resolved form; preserve saved fields.
// Joint candidates must be compared over the same complete target list.
function impJointComparable(T0,T1){
  if(!Array.isArray(T0?.rows)||!T0.rows.length||!Array.isArray(T1?.rows)||T0.rows.length!==T1.rows.length||!Array.isArray(T0.M)||!Array.isArray(T1.M)||T0.M.length!==T1.M.length||T0.M.some((m,j)=>!m||!T1.M[j]||m.p.no!==T1.M[j].p.no))return false;
  const ids=T=>{const keys=new Set();for(const r of T.rows){
    if(!Number.isInteger(r.q?.no)||keys.has(r.q.no)||!Number.isFinite(r.lvl)||!Array.isArray(r.res)||r.res.length!==T.M.length||new Set(r.res.map(z=>z?.i)).size!==T.M.length||r.res.some(z=>!z||!Number.isInteger(z.i)||z.i<0||z.i>=T.M.length||!Number.isFinite(z.r)))return null;
    keys.add(r.q.no);
  }return keys};
  const a=ids(T0),b=ids(T1);return !!(a&&b&&[...a].every(k=>b.has(k)));
}
function impJointSaved(no,base,candidate,used){
  if(!base||!candidate||!Array.isArray(candidate.moves)||!Array.isArray(candidate.sp)||!Array.isArray(base.sp)||!used||typeof used.has!=='function')return null;
  const p=byNo[no],item=candidate.item;
  if(!p||!item||used.has(item)||!CH_ITEMS.has(item)||!ITEMN[item])return null;
  const old=base.it?.k;
  if((isStone(old)||isStone(item))&&old!==item)return null;
  const learn=lsOf(p)||[];
  if(candidate.moves.length!==4||new Set(candidate.moves).size!==4||candidate.moves.some(id=>!learn.includes(id)||(!MV[id]&&!MD[id])))return null;
  if(candidate.sp.length!==6||candidate.sp.some(n=>!Number.isInteger(n)||n<0||n>32)||candidate.sp.reduce((a,b)=>a+b,0)>66||candidate.sp.reduce((a,b)=>a+b,0)!==base.sp.reduce((a,b)=>a+b,0))return null;
  if(candidate.ab!==base.ab?.k||candidate.up!==base.up||candidate.dn!==base.dn)return null;
  return {...base,it:{k:item,n:ITEMN[item]},mv:candidate.moves.map(id=>({id,n:mName(id)})),sp:candidate.sp.slice(),src:'manual'};
}
/* 技の案の候補（2026/12/03：テストで候補の作り方を直接確かめられるように dgImprove0 から分けた。中身は前と同じ）。
   比較対面で最善に選ばれた回数と採用率を区別し、採用率の高い攻撃技を保護する。
   返り値：{slot（入れかえる技 {m,k,info}）, cands（[{id,m,v}] 上位7つ）, excluded（[{id,why}] 覚える攻撃技のうち候補にしない理由）, bestUse, use} */
function impMoveCands(T0,entries,i,problem,main){
  const x=entries[i],p=byNo[x.no],base=impBase(x),out={slot:null,cands:[],excluded:[],bestUse:{},use:{}};
  const bestUse=out.bestUse;T0.rows.forEach(r=>{const z=r.res.find(q=>q.i===i);if(z&&z.me)bestUse[z.me.mv.id]=(bestUse[z.me.mv.id]||0)+1});
  const atkIdx=base.mv.map((m,k)=>({m,k,info:MV[m.id]?mvObj(m.id):null})).filter(o=>o.info&&o.info.pow>0&&!(o.info.pri>0)&&!IMP_KEEP.has(MD[o.m.id]&&MD[o.m.id][3]));
  if(!atkIdx.length)return out;
  /* 2026/11/24 依頼主の指摘（メガグソクムシャのきゅうけつ＝使用データでは71.8%〔シングル〕・98.3%〔ダブル〕なのに「いちばん使われていない」）：
     bestUse は使用率ではなく「比較対象との1対1で、倒すまでの回数・命中などで最善の技に選ばれた相手の数」。吸い取って回復する分なども数えない。
     なので、使用データ（ランクバトルの集計・PokéKit のその姿の行）で IMP_USED 以上使われている技は入れかえ先にしない */
  const stK=base.it&&isStone(base.it.k)?base.it.k:null,use=out.use=impUsePct(x.no,stK);
  const slot=atkIdx.filter(o=>!((use[o.m.id]||0)>=IMP_USED)).sort((a,b)=>(bestUse[a.m.id]||0)-(bestUse[b.m.id]||0))[0];
  if(!slot)return out;out.slot=slot;
  const have=new Set(base.mv.map(m=>m.id)),ls=(lsOf(p)||[]);
  const oppT=problem.map(r=>r.q.t||byNo[r.q.no].t);
  ls.forEach(id=>{if(!have.has(id)&&MV[id]&&IMP_NOMV.has(MD[id]&&MD[id][3]))out.excluded.push({id,why:'IMP_NOMV'})});
  /* 成功に条件がある技（mvCond、2026/12/03）：サイトが条件を持っていない・この匹では成功しない技（アイアンローラー・ゲップ・とっておき・いびき、
     ほのおでない匹のもえつきる等）は候補にしない（理由つきで excluded）。先制技の +40 は、いつでも成功する先制技だけ（ふいうち・ねこだまし等には付けない＝
     条件つきの技が、いつも成功する先制技として上位7つの枠を取らない）。条件つきの技も候補には残し、良いかは全部を計算し直して決める（1対1は dgMatch0 が条件つきとして扱う） */
  out.cands=ls.filter(id=>!have.has(id)&&MV[id]&&!IMP_NOMV.has(MD[id]&&MD[id][3])).map(id=>{const m=mvObj(id);if(!(m.pow>0))return null;
    const cd=mvCond(m,{a:{p}});if(cd.state==='unmet'||cd.state==='unsupported'){out.excluded.push({id,why:cd.why,state:cd.state});return null}
    const stab=p.t.includes(m.t)?1.5:1,cl=m.cls===(main===1?0:1)?1:.45,se=oppT.filter(t=>mult(m.t,t)>=2).length;
    return{id,m,cond:cd.state==='none'?null:cd.cond,v:m.pow*Math.min(100,m.acc||100)/100*stab*cl*(1+.15*se)+(m.pri>0&&cd.state==='none'?40:0)}}).filter(Boolean).sort((a,b)=>b.v-a.v).slice(0,7);
  return out;
}
function dgImprove(entries){const prev=DG_MEMO;DG_MEMO=prev||new Map();try{return impWith(entries,()=>dgImprove0(entries))}finally{DG_MEMO=prev}}
function dgImprove0(entries){
  if(!entries||entries.length<3)return{list:[],note:'3匹以上入れると改善案を計算できます。'};
  const T0=dgTeam0(entries,20);try{const w=teamWx();T0.wxKey=w?[w.k,w.by]:null}catch(e){T0.wxKey=null}
  /* 2026/11/20：持ち物が姿と合わない匹がいるパーティは、比べる前の数がその匹を外した数になるので、改善案を出さない（理由を出す） */
  const feMe=(T0.formErr||[]).filter(z=>z.side==='me');
  if(feMe.length)return{list:[],tried:0,dropped:[],T0,formErr:feMe,note:`持ち物がポケモンの姿と合わない匹（${feMe.map(z=>(byNo[z.no]||{}).n||z.no).join('・')}）がいるので、改善案は計算していません。先にその匹の持ち物を選び直してください。`};
  const feT1=T1=>(T1&&T1.formErr||[]).some(z=>z.side==='me');
  /* 名前は計算した姿（メガストーンを持てばメガシンカの姿。2026/11/24：メガグソクムシャが「グソクムシャ」と出ていた） */
  const out=[],dropped=[],nm=i=>((T0.M[i]&&T0.M[i].p)||T0.ms[i].p).n;
  const used=i=>new Set(entries.filter((_,k)=>k!==i).map(x=>{const s=impBase(x);return s.it&&s.it.k}).filter(Boolean));
  const problem=T0.rows.filter(r=>r.lvl<=2||!r.res.some(z=>z.swIn==='win'));
  const tryEntry=(kind,i,nx,title,why,badMv)=>{const es=entries.map((x,k)=>k===i?nx:x);let T1;try{T1=impRecalc(es,T0)}catch(e){return}
    if(feT1(T1))return;
    if(kind==='joint'&&!impJointComparable(T0,T1))return;/* 変えたあとに合わない持ち物の匹ができる案は出さない */
    const J=impEvaluate(T0,T1);if(!J.ok)return;
    if(J.tr?.loss){dropped.push({title,loss:`通常時 ${impGainLabel(J.gain)}／トリックルーム中 ${J.tr.gain==null?'比較不可':impGainLabel(J.tr.gain)}。 ${J.tr.loss}`});return}
    const loss=impRoleLoss(T0,T1,i);if(loss){dropped.push({title,loss});return}
    if(badMv&&badMv.length){dropped.push({title,loss:`1対1で正しく計算できない技（${badMv.map(m=>m.n).join('・')}）を含む型なので、数を信用できない`});return}
    out.push({kind,i,title,why,entries:es,J,T1,base:impBase(entries[i]),megaChg:impMegaChg(T0,T1)})};
  entries.forEach((x,i)=>{
    const p=byNo[x.no];if(!p)return;const base=impBase(x),M=T0.M[i];if(!M)return;
    const stone=base.it&&isStone(base.it.k);
    const main=(()=>{const c=(M.moves||[]).filter(m=>m&&m.pow>0);const ph=c.filter(m=>m.cls===0).length,sp=c.filter(m=>m.cls===1).length;return ph>sp||(ph===sp&&p.s[1]>=p.s[3])?1:3})();
    const sub=main===1?3:1;
    const set=o=>({...x,set:{...base,...o,src:'manual'}});
    /* 2026/11/16 依頼主の報告：攻撃役（解説の型に受けの型がない匹）には、攻撃のポイント・性格を削って耐久に回す案を出さない */
    let gk=[];try{gk=monGuide(p,{raw:true}).keys}catch(e){}
    const atkRole=!gk.includes('bulky')&&(gk.includes('attacker')||gk.includes('setup')||!gk.length);
    // Evaluate each member independently against the original team (up to six).
    // An unsupported individual must not abort the existing improvement search.
    if(typeof FMT!=='undefined'&&FMT==='double'&&i<6&&M.p&&base.ab?.k&&base.mv.length===4){
      try{
      const original={fmt:'double',ab:base.ab.k,item:base.it?.k,moves:base.mv.map(m=>m.id),sp:base.sp.slice(),up:base.up,dn:base.dn};
      const result=monGuide(M.p,{jointOnly:original,noAxis:true,jointLimit:12});
      for(const v of result?.best||[]){
        const sv=impJointSaved(x.no,base,v.x,used(i));if(!sv)continue;
        const removed=base.mv.filter(m=>!sv.mv.some(n=>n.id===m.id));
        const pct=impUsePct(x.no,stone?base.it.k:null);
        if(removed.some(m=>(pct[m.id]||0)>=IMP_USED||IMP_KEEP.has(MD[m.id]?.[3])))continue;
        const bad=sv.mv.filter(m=>IMP_NOMV.has(MD[m.id]?.[3]));
        tryEntry('joint',i,{...x,set:sv},nm(i)+'の統合育成候補','固定比較条件での個体評価を通過した候補。パーティ全体の既存対面評価も再計算しています。ダブルの実戦勝率を保証するものではありません。',bad);
      }
      }catch(e){dropped.push({title:nm(i)+'の統合育成候補',loss:'個体の統合比較を完了できませんでした。既存の改善案は引き続き計算します。'});}
    }
    /* ---- 技：比較対面で最善に選ばれた回数と採用率を区別し、採用率の高い攻撃技を保護する ---- */
    const MC=impMoveCands(T0,entries,i,problem,main);
    if(MC.slot){const {slot,cands,bestUse,use}=MC;
      cands.forEach(c=>{const mv=base.mv.map((m,k)=>k===slot.k?{id:c.id,n:mName(c.id)}:m);
        const nUse=bestUse[slot.m.id]||0,pu=use[slot.m.id];
        tryEntry('move',i,set({mv}),`${nm(i)}の技：${mName(slot.m.id)} → ${mName(c.id)}`,`${mName(slot.m.id)}は、比較した${T0.rows.length}匹との1対1で、倒すまでの回数や命中を比べて最善の攻撃に選ばれた相手が${nUse}匹です${pu!=null?`（使用データでの採用率${pu}%）`:''}。${mName(c.id)}（${c.m.t}・威力${c.m.pow}${c.m.pri>0?'・先制技':''}）にかえる案です（回復・追加効果などダメージ以外の働きは比べていません）`)});
    }
    /* ---- 能力ポイント（合計66：32＋32＋2） ---- */
    const SPS=[[[main,5],'攻撃と素早さ'],[[0,main],'HPと攻撃'],[[0,2],'HPと防御'],[[0,4],'HPと特防'],[[0,5],'HPと素早さ']];
    SPS.forEach(([[a,b],lab])=>{if(atkRole&&a!==main&&b!==main)return;const sp=[0,0,0,0,0,0];sp[a]=32;sp[b]=32;const rest=[0,2,4,main].find(k=>!sp[k]);sp[rest]=2;
      if(sp.join()===base.sp.join())return;
      const lb=lab.replace('攻撃',main===1?'攻撃':'特攻');
      tryEntry('sp',i,set({sp}),`${nm(i)}の能力ポイント：${lb}に32ずつ`,`いま：${SN.map((n,k)=>base.sp[k]?`${n}${base.sp[k]}`:'').filter(Boolean).join('・')}`)});
    /* ---- 性格（上がる能力を変える。下がるのは使わない方の攻撃） ---- */
    [main,5,2,4].forEach(up=>{if(up===base.up&&sub===base.dn)return;if(atkRole&&(up===2||up===4))return;
      tryEntry('nat',i,set({up,dn:sub}),`${nm(i)}の性格：${natName(base.up,base.dn)||'補正なし'} → ${natName(up,sub)}`,'')});
    /* ---- 持ち物（メガストーンは変えない・ほかの匹と重ならない） ---- */
    if(!stone){const u=used(i),cur=base.it&&base.it.k;
      const hasStatus=base.mv.some(m=>MD[m.id]&&!MV[m.id]&&m.id!==182);
      ['lifeorb','choicescarf','focussash','leftovers','sitrusberry','expertbelt','rockyhelmet',TYPE_ITEM[p.t[0]],TYPE_ITEM[p.t[1]]].filter((k,j,a)=>k&&a.indexOf(k)===j&&k!==cur&&CH_ITEMS.has(k)&&!u.has(k)).forEach(k=>{
        tryEntry('item',i,set({it:{k,n:ITEMN[k]}}),`${nm(i)}の持ち物：${cur?ITEMN[cur]:'なし'} → ${ITEMN[k]}`,k==='choicescarf'&&hasStatus?'こだわりスカーフは同じ技しか出せないので、登録している変化技が使いにくくなる':'')});}
    /* ---- 型（役割）：攻撃型・耐久型・サポート型・積み型を組みなおす（解説タブの型の例と同じ組み方） ---- */
    try{const g=monGuide(p,{raw:true}),u=used(i);
      ['attacker','bulky','support','setup'].filter(k=>g.keys.includes(k)||(k==='bulky'&&!atkRole)).forEach(k=>{const s=g.make(k);if(!s)return;
        if(stone)s.item=base.it.k;else if(s.item&&(u.has(s.item)||!(CH_ITEMS.has(s.item))))return;
        const sv=impSaved(x.no,s);
        /* 2026/11/14：技の案と同じく、覚えない技・1対1で正しく扱えない技（IMP_NOMV）を含む型は出さない（計算したうえで、理由つきで「出さなかった案」へ） */
        const ls=lsOf(p),badMv=sv.mv.filter(m=>!ls.includes(m.id)||IMP_NOMV.has(MD[m.id]&&MD[m.id][3]));
        tryEntry('role',i,{...x,set:{...sv,src:'manual'}},`${nm(i)}を${{attacker:'攻撃',bulky:'耐久',support:'サポート',setup:'積み'}[k]}の型に`,`特性 ${sv.ab?sv.ab.n:'―'}・持ち物 ${sv.it?sv.it.n:'なし'}・${natName(sv.up,sv.dn)||'補正なし'}・${SN.map((n,q)=>sv.sp[q]?`${n}${sv.sp[q]}`:'').filter(Boolean).join('・')}・技 ${sv.mv.map(m=>m.n).join('・')}`,badMv)})}catch(e){}
  });
  /* ---- 入れかえ：問題の相手に強い候補を先に1対1でしぼり、役目の少ない2匹と入れかえて全部を計算し直す ---- */
  try{const fam=q=>q.base||q.no,inT=new Set(entries.map(x=>fam(byNo[x.no]||{no:x.no}))),seen=new Set(),pool=[];
    [...metaOpps(40),...(typeof gmOpps==='function'?gmOpps():[])].forEach(q=>{if(!q||q.base||inT.has(q.no)||seen.has(q.no))return;seen.add(q.no);pool.push(q)});
    const contrib=T0.ms.map((_,i)=>T0.rows.filter(r=>{const z=r.res.find(q=>q.i===i);return z&&(z.r>=4||z.swIn==='win')}).length);
    const outs=entries.map((x,i)=>i).filter(i=>!entries[i].axis).sort((a,b)=>contrib[a]-contrib[b]).slice(0,2);
    let GE0=null;
    outs.forEach(i=>{const rest=entries.filter((_,k)=>k!==i);
      const sc=pool.map(c=>{const S=dgSwapSet(c,rest);if(!S)return null;let a;try{a=mkMon(c,'me',savedToCalc(c.no,S.sv))}catch(e){return null}if(a.formErr)return null;
        const v=problem.reduce((t,r)=>{try{const z=dgMatch(a,r.o);return t+(z.r>=4?1:0)+(z.swIn==='win'?.6:0)}catch(e){return t}},0);return{c,S,v}}).filter(z=>z&&z.v>=1.5).sort((a,b)=>b.v-a.v).slice(0,4);
      sc.forEach(({c,S})=>{const es=entries.map((x,k)=>k===i?{no:c.no,sel:!!x.sel,set:{...S.sv,src:'copy'}}:x);let T1;try{T1=impRecalc(es,T0)}catch(e){return}if(feT1(T1))return;
        const J=impEvaluate(T0,T1);if(!J.ok)return;
        if(J.tr?.loss){dropped.push({title:`${nm(i)} → ${c.n}`,loss:`通常時 ${impGainLabel(J.gain)}／トリックルーム中 ${J.tr.gain==null?'比較不可':impGainLabel(J.tr.gain)}。 ${J.tr.loss}`});return}
        /* 2026/11/14 第3段階 P3-02：入れかえ案の計算（メガは1匹ずつ）でも確かめる。悪くなる案は理由つきで「出さなかった案」へ */
        const G=typeof mvpGate==='function'?mvpGate(entries,i,es[i],GE0):{ok:true};GE0=G.E0||GE0;
        if(!G.ok){dropped.push({title:`${nm(i)} → ${c.n}`,loss:mvpGateWhy(G.C)});return}
        out.push({kind:'swap',base:null,i,title:`${nm(i)} → ${c.n}`,why:`${S.txt}（${nm(i)}の持ち物・技は引きつがない）`,entries:es,J,T1,megaChg:impMegaChg(T0,T1)})})});
  }catch(e){}
  /* 種類ごとに良い順に2つまで、全体で8つまで。同じ匹・同じ種類の案は良い方だけ */
  out.sort((a,b)=>(b.J.tr?.gain??0)-(a.J.tr?.gain??0)||b.J.gain-a.J.gain);
  const seenK=new Set(),per={},list=[];
  out.forEach(o=>{const k=o.kind+':'+o.i;if(seenK.has(k))return;if((per[o.kind]||0)>=2)return;seenK.add(k);per[o.kind]=(per[o.kind]||0)+1;list.push(o)});
  const top=list.slice(0,8);top.forEach(o=>{try{o.mem=impMember(T0,o.T1,o)}catch(e){o.mem=[]}});
  /* 選出への影響（選出の比較の1番の ◎○△×） */
  let S0=null;try{S0=dgSelect(entries)}catch(e){}
  top.forEach(o=>{try{const S1=impWith(o.entries,()=>{DG_SELC.clear();return dgSelect(o.entries)});o.sel=S0&&S1?{b:S0.best,a:S1.best,beforeNm:S0.nm,afterNm:S1.nm}:null}catch(e){o.sel=null}});
  DG_SELC.clear();
  /* 選出の変え方：★の選出が1番でないとき */
  if(S0&&S0.mine&&S0.mine!==S0.best){const b=S0.mine,a=S0.best,W=dgSelWhy(S0,a,b);
    top.push({kind:'sel',title:`選出：${b.c.map(S0.nm).join('・')} → ${a.c.map(S0.nm).join('・')}`,why:`いまの選出は${S0.list.length}通りのうち${S0.mineRank}番目です。`,selFix:a.c,
      J:{gain:0,b:{x:b.cnt[1],w:b.cnt[1]+b.cnt[2],st:b.cnt[4]},a:{x:a.cnt[1],w:a.cnt[1]+a.cnt[2],st:a.cnt[4]},D:{up:W.good.filter(t=>/2番目の選出/.test(t)).map(t=>t.replace(/^2番目の選出（[^）]*）と比べて、/,'')),dn:[],note:''},lost:[],soft:[]}})}
  return{list:top,tried:out.length,dropped,T0};
}
/* 画面：チェックタブの「相手ごとの対応力」の下。計算に数秒かかるのでボタンで始める */
function impHTML(){return `<div id="imp-box"><div class="sec"><h2>改善案（変更後を計算し直して比べる）</h2></div>
  <p class="note" style="padding-top:0">入れかえ・技・能力ポイント・性格・持ち物・型・選出のどれを変えると良くなるかを、変更後のパーティで「相手ごとの対応力」と同じ計算をし直して比べます。前に答えられていた相手を答えられなくなる案は出しません。</p>
  <button class="btn btn-s" id="imp-run" style="width:100%">改善案を計算する</button></div>`}
/* 改善案の1枚（2026/11/10 UI改善 第5段階）：番号・種類・何を変えるか → 変更前→変更後の数（変わったものだけ、良くなる/悪くなる）
   → 良くなる相手・悪くなる相手（いつも見える）→ 変える匹の変化と選出への影響（たたむ）→ 「この変更をする」。数・文は dgImprove のまま */
const IMP_MET=[['x','答えがない相手（×）',1],['w','△以下の相手',1],['nosw','後出しして勝てる匹がいない相手',1],['ohko','半分以上を一撃で倒される相手',1],['slow','だれも先に動けない相手',1],['st','2匹以上で安定（◎）の相手',0]];
function impCard(o,k){
  const B=o.J.b,A=o.J.a;
  const met=IMP_MET.some(([key])=>B[key]!=null&&A[key]!=null&&B[key]!==A[key])?dguChgHTML(B,A,{same:false}):'';
  const up=o.J.D?o.J.D.up:[],dn=o.J.D?o.J.D.dn:[];
  const more=(o.mem&&o.mem.length)||o.sel||(o.J.D&&o.J.D.note);
  const tr=o.J.tr;
  return `<div class="pc-i imp-c${k===0?' imp-top':''}"><div class="imp-h"><span class="imp-no">${k+1}</span><span class="pc-area">${IMP_KIND[o.kind]}</span>${k===0?'<span class="imp-best">いちばん効果が大きい案</span>':''}</div>
    <b class="imp-t">${esc(o.title)}</b>${o.why?`<p class="vcap">${esc(o.why)}</p>`:''}${o.megaChg?`<p class="vcap">${esc(o.megaChg)}</p>`:''}
    ${tr?`<p class="sel-wh">通常時 ${impGainLabel(o.J.gain)}</p>`:''}${met}
    ${tr?`<div class="imp-ud"><p class="sel-wh">トリックルーム中 ${impGainLabel(tr.gain)}</p>
      ${dguChgHTML(tr.b,tr.a,{same:false})}${[...tr.D.up,...tr.D.dn].length?`<ul class="sel-why">${[...tr.D.up,...tr.D.dn].map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:''}</div>`:''}
    <div class="imp-ud imp-u"><p class="sel-wh">良くなるところ</p>${up.length?`<ul class="sel-why">${up.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:'<p class="selu-none">相手ごとの変化はなし（数の変化だけ）</p>'}</div>
    <div class="imp-ud imp-d"><p class="sel-wh">悪くなるところ（相手ごと）</p><ul class="sel-why sel-warn">${dn.map(t=>`<li>${esc(t)}</li>`).join('')||'<li style="color:var(--dim)">計算した範囲ではなし</li>'}</ul></div>
    ${more?`<details class="dgc-ev"><summary>${o.mem&&o.mem.length?'変える匹の変化':''}${o.mem&&o.mem.length&&o.sel?'と':''}${o.sel?'選出への影響':''}${!(o.mem&&o.mem.length)&&!o.sel?'くわしく':''}を見る</summary>
      ${o.mem&&o.mem.length?`<p class="sel-wh">変える匹の変化</p><ul class="sel-why">${o.mem.map(m=>`<li${m.bad?' class="sel-w"':''}>${esc(m.t)}</li>`).join('')}</ul>`:''}
      ${o.sel?`<p class="sel-wh">選出の比較の1番</p><p class="vcap">${o.sel.b.c.map(o.sel.beforeNm).join('・')}（◎${o.sel.b.cnt[4]}○${o.sel.b.cnt[3]}△${o.sel.b.cnt[2]}×${o.sel.b.cnt[1]}）→ ${o.sel.a.c.map(o.sel.afterNm).join('・')}（◎${o.sel.a.cnt[4]}○${o.sel.a.cnt[3]}△${o.sel.a.cnt[2]}×${o.sel.a.cnt[1]}）</p>`:''}
      ${o.J.D&&o.J.D.note?`<p class="vcap">${esc(o.J.D.note)}</p>`:''}</details>`:''}
    <button class="btn ${k===0?'btn-p':'btn-s'} imp-go" data-imp="${k}">${o.kind==='sel'?'この組み合わせを選出にする':'この変更をする'}</button></div>`;
}
/* 同じパーティ・同じ条件の計算結果は使い回す（2026/11/10 依頼主：診断のまとめと改善案の一覧で同じ結果を使う） */
const IMP_CACHE=new Map();
const impKey=entries=>JSON.stringify([entries.map(x=>[x.no,x.set||0,!!x.sel,!!x.axis]),dgDataSig()]);
function impGet(entries){const k=impKey(entries);if(IMP_CACHE.has(k))return IMP_CACHE.get(k);
  const R=dgImprove(entries);if(IMP_CACHE.size>8)IMP_CACHE.clear();IMP_CACHE.set(k,R);return R}
const impCached=entries=>IMP_CACHE.get(impKey(entries))||null;
function impRender(box,R,stamp=teamActionStamp()){
  box.innerHTML=`<div class="sec"><h2>改善案（変更後を計算し直して比べる）</h2></div>
        ${FMT==='double'?`<p class="note" role="status">${DG_DOUBLE_SCOPE}${DG_DOUBLE_LIMITS}</p>`:''}
        <p class="note" style="padding-top:0">${R.note?esc(R.note):R.list.length?`${R.tried}案のうち、良くなって前に答えられていた相手を失わない案を、良くなる順に出しています（種類ごとに2つまで）。どの数も変更後のパーティで計算し直した結果です。`:'計算した範囲では、ほかを悪くせずに良くなる変更は見つかりませんでした。'}</p>
        ${R.list.slice(0,3).map(impCard).join('')}
        ${R.list.length>3?`<details class="pc-ref imp-more"><summary>ほかの改善案を見る（${R.list.length-3}件）</summary>${R.list.slice(3).map((x,k)=>impCard(x,k+3)).join('')}</details>`:''}
        ${R.dropped&&R.dropped.length?`<details class="pc-ref"><summary>数は良くなるが、出さなかった案（${R.dropped.length}件：役目を失う・トリックルーム中や入れかえの評価が悪化する・計算できない技を含む）</summary><ul class="sel-why">${R.dropped.map(d=>`<li>${esc(d.title)}：${esc(d.loss)}</li>`).join('')}</ul></details>`:''}
        <details class="pc-ref"><summary>改善案の決め方と、計算していないこと</summary><p class="note">良さの点＝×が減る×3・△以下が減る×1.5・後出しできない相手が減る×1・一撃で半分以上倒される相手が減る×1・だれも先に動けない相手が減る×0.7・◎が増える×0.3。変更前に◎○だった相手が△以下になる案、×が増える案、変える匹自身が上から倒せる相手・有利に戦える相手・後出しして勝てる相手を大きく減らす案（3匹以上かつ半分以上、有利は3割以上）は出しません。比べるのは変更前と変更後の両方にいる相手だけです（入れかえると、入れた種類が相手の候補から外れるため）。技は覚える攻撃技、持ち物はゲームにあってほかの匹と重ならないもの、メガストーンは変えません。計算していないこと：${esc(DG_NOTE)}相手の型は推定の型（集計がなければ自動の型）です。</p></details>`;
  box.querySelectorAll('[data-imp]').forEach(b=>b.onclick=async()=>{const o=R.list[+b.dataset.imp];if(!o||!b.isConnected||!teamActionCurrent(stamp))return;
    if(o.kind==='sel'){team.forEach((x,k)=>x.sel=o.selFix.includes(k));saveTeam();toast('選出を変えました');teamRender();return}
    if(!await askConfirm({title:'この変更をしますか？',text:`${o.title}${o.kind==='swap'?'（外す匹の育成は消えます）':''}`,ok:'変更する',danger:false}))return;
    if(!teamActionCurrent(stamp)||!b.isConnected)return;
    const nx=o.entries[o.i];team[o.i]={...nx,sel:team[o.i]?team[o.i].sel:false,axis:team[o.i]&&team[o.i].axis};if(!team[o.i].axis)delete team[o.i].axis;
    saveTeam();toast('変更しました');teamRender()});
}
function impFill(entries){
  const box=document.getElementById('imp-box');if(!box)return;
  const stamp=teamActionStamp(entries);
  const c=impCached(entries);if(c){impRender(box,c,stamp);return}
  const run=box.querySelector('#imp-run');if(!run)return;
  run.onclick=()=>{if(!run.isConnected||!teamActionCurrent(stamp))return;run.disabled=true;run.textContent='計算しています…';
    setTimeout(()=>{if(!run.isConnected||!teamActionCurrent(stamp))return;let R;try{R=impGet(entries)}catch(e){run.disabled=false;run.textContent='計算できませんでした。もう一度計算する';return}
      impRender(box,R,stamp)},30)};
}
