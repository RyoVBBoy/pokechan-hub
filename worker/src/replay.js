/* ===================== 対戦の振り返り（画面収録の動画から） =====================
   サイトが動画から画面の変わった場面の静止画（最大96枚）を取り出し（スマホの中）、その静止画だけを送ってくる。動画は受け取らない・静止画も保存しない。
   ・POST /api/replay-read：Gemini で事実（相手の6匹・自分の6匹・お互いの選出・相手が使った技と持ち物・勝ち負け）を読む
   ・POST /api/battles（保存）・GET /api/battles（自分の記録）・POST /api/battles/番号/delete
   ログインした人だけ。読み取りは1日20回まで */
const REPLAY_PROMPT=`これは「ポケモンチャンピオンズ」の対戦を画面収録した動画から、時間の順に取り出した静止画の一部です（各画像の前に動画の中の秒数があります）。動画の途中だけの場面なので、選出画面や結果の画面が入っていないことがよくあります。
画面に文字や姿がはっきり映っている事実だけを読み取ってください。推測・補完はしないでください。この画像の中で確かめられない項目は null や空にします。
- opponent_team：対戦前の選出画面で、右側（赤いパネル）に並ぶ相手の6匹の名前。選出画面が映っていなければ空
- my_team：同じ画面で、左側（青いパネル）に並ぶ自分の6匹の名前。選出画面が映っていなければ空
- opponent_used：対戦中に場に出てきた相手のポケモンの名前（出てきた順）。選出画面に並んでいるだけのポケモンは入れない
- my_used：対戦中に場に出てきた自分のポケモンの名前（出てきた順）。選出画面に並んでいるだけのポケモンは入れない
- opponent_moves：相手のポケモンごとに、使ったと画面に出た技の名前（「相手の 〇〇の △△！」のような文字）。自分のポケモンの技は入れない
- opponent_items：相手のポケモンごとに、画面に出た持ち物（メガシンカしたらメガストーンの名前）。文字が出ていなければ入れない
- result：対戦の結果の画面（勝ち・負けの表示）が映っているときだけ、勝ったなら "win"、負けたなら "lose"。映っていなければ "unknown"
- format：画面からシングルかダブルかがはっきり分かるときだけ "single" か "double"。分からなければ null
名前はすべて日本語の正式名。地方の姿は「ライチュウ（アローラ）」の形。メガシンカしたポケモンは元のポケモンの名前にする。
次の JSON だけを返してください：
{"format":null,"result":"unknown","opponent_team":[],"my_team":[],"opponent_used":[],"my_used":[],"opponent_moves":{"名前":["技"]},"opponent_items":{"名前":"持ち物"}}`;
/* AI の答え（12枚ずつの1つの束）を確かめる（2026/11/13）。JSON でない・形が違うときは null＝その束は読めなかった扱い。
   名前は文字の列だけ残す（数や入れ子は捨てる）。ここではまだ図鑑の番号にしない */
function rpParse(text){
  const t=String(text||'').trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
  let x;try{x=JSON.parse(t)}catch(e){try{x=JSON.parse((t.match(/\{[\s\S]*\}/)||[''])[0])}catch(e2){return null}}
  /* 答えが [ {...} ] の形で来たら、中の最初のものを使う（2026/11/13） */
  if(Array.isArray(x))x=x.find(v=>v&&typeof v==='object'&&!Array.isArray(v));
  if(!x||typeof x!=='object'||Array.isArray(x))return null;
  const str=v=>typeof v==='string'?v.trim().slice(0,40):v&&typeof v==='object'&&typeof v.name==='string'?v.name.trim().slice(0,40):'';
  const arr=v=>(Array.isArray(v)?v:[]).map(str).filter(Boolean).slice(0,12);
  const map=(v,f)=>{const o={};if(v&&typeof v==='object'&&!Array.isArray(v))for(const [k,w] of Object.entries(v).slice(0,12)){const kk=str(k),ww=f(w);if(kk&&ww&&(!Array.isArray(ww)||ww.length))o[kk]=ww}return o};
  return{format:['single','double'].includes(x.format)?x.format:null,result:['win','lose'].includes(x.result)?x.result:null,
    opponent_team:arr(x.opponent_team),my_team:arr(x.my_team),opponent_used:arr(x.opponent_used),my_used:arr(x.my_used),
    opponent_moves:map(x.opponent_moves,arr),opponent_items:map(x.opponent_items,v=>str(v)||null)};
}
const rpEmpty=x=>!x.format&&!x.result&&!x.opponent_team.length&&!x.my_team.length&&!x.opponent_used.length&&!x.my_used.length&&!Object.keys(x.opponent_moves).length&&!Object.keys(x.opponent_items).length;
/* 振り返り専用の AI 呼び出し（2026/11/13、依頼主の iPhone で8か所中7か所が読めなかった件）：
   ・1回ごとに時間を決めて打ち切る（fetch を止める）
   ・考える時間（thinking）を止める：2.5 は thinkingBudget 0、3 以降は thinkingLevel 'minimal'。受け付けないモデルなら設定なしでもう一度
   ・混雑（429/503）なら次のモデル、時間切れはすぐあきらめる
   ・失敗の理由を why（busy・timeout・invalid・error）で返し、画面に出せるようにする */
const rpE=(why,m)=>Object.assign(new Error(m||why),{why});
async function rpGem(env,parts,ms){
  let cands=env.GEMINI_MODEL?[env.GEMINI_MODEL]:[];
  try{cands=[...new Set([...cands,...await listGemini(env)])]}catch(e){if(!cands.length)throw rpE('error','AIのモデル一覧を読めませんでした')}
  let last=rpE('error');
  for(const m of cands.slice(0,3)){
    for(const think of [true,false]){
      const gc={temperature:0,responseMimeType:'application/json'};
      if(think){if(/gemini-2\.5-flash/.test(m))gc.thinkingConfig={thinkingBudget:0};else if(/gemini-([3-9]|\d\d)/.test(m))gc.thinkingConfig={thinkingLevel:'minimal'}}
      const ctl=new AbortController();let tm;
      const stop=new Promise((_,rej)=>{tm=setTimeout(()=>{try{ctl.abort()}catch(e){}rej(rpE('timeout','時間切れ'))},ms)});
      try{
        const r=await Promise.race([aiFetch(env,'gemini',`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`,{method:'POST',signal:ctl.signal,headers:{'x-goog-api-key':env.GEMINI_API_KEY,'content-type':'application/json'},body:JSON.stringify({contents:[{parts}],generationConfig:gc})}),stop]);
        await aiTick(env,r.status);
        if(r.ok){const j=await Promise.race([r.json(),stop]);const c=(j.candidates||[])[0]||{};return(c.content&&c.content.parts||[]).map(p=>p.text||'').join('')}
        const t=await Promise.race([r.text(),stop]);
        if(r.status===400&&gc.thinkingConfig&&/thinking/i.test(t))continue;
        /* 断られたときに Google が「〇秒待って」と返すことがある（retryDelay）。読み直す前に待つ秒数に使う */
        const wt=+((t.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/)||[])[1]||0);
        last=Object.assign(rpE([429,503].includes(r.status)?'busy':'error',`AI ${r.status}`),{wait:wt});break;
      }catch(e){if(e.aiStop)throw rpE(e.why==='off'?'error':'busy',e.message);if(e.why==='timeout'||ctl.signal.aborted)throw rpE('timeout','時間切れ');last=rpE('error',String(e.message||e).slice(0,60));break}
      finally{clearTimeout(tm)}
    }
  }
  throw last;
}
/* Gemini に断られたときの予備：ANTHROPIC_API_KEY があれば Claude で同じ束を読む（選出画面の読み取りと同じ考え方） */
async function rpClaude(env,ch,ms){
  const content=[];ch.forEach(f=>{content.push({type:'text',text:rpSec(f.t)});content.push({type:'image',source:{type:'base64',media_type:'image/jpeg',data:f.d}})});content.push({type:'text',text:REPLAY_PROMPT});
  const ctl=new AbortController();let tm;const stop=new Promise((_,rej)=>{tm=setTimeout(()=>{try{ctl.abort()}catch(e){}rej(rpE('timeout','時間切れ'))},ms)});
  try{const r=await Promise.race([aiFetch(env,'anthropic','https://api.anthropic.com/v1/messages',{method:'POST',signal:ctl.signal,headers:{'x-api-key':env.ANTHROPIC_API_KEY,'anthropic-version':'2023-06-01','content-type':'application/json'},
      body:JSON.stringify({model:env.MODEL||'claude-haiku-5-5',max_tokens:1500,messages:[{role:'user',content}]})}),stop]);
    if(!r.ok)throw rpE([429,529,503].includes(r.status)?'busy':'error',`AI2 ${r.status}`);
    const j=await Promise.race([r.json(),stop]);return(j.content||[]).map(c=>c.text||'').join('');
  }catch(e){if(e.aiStop)throw rpE('busy',e.message);if(e.why)throw e;throw rpE(ctl.signal.aborted?'timeout':'error',String(e.message||e).slice(0,60))}finally{clearTimeout(tm)}
}
/* 決めた数ずつ同時に動かす（8か所を一度に送ると AI に断られやすい） */
async function rpPool(items,n,fn){const out=new Array(items.length);let i=0;
  await Promise.all(Array.from({length:Math.min(n,items.length)},async()=>{while(i<items.length){const k=i++;try{out[k]={ok:true,v:await fn(items[k],k)}}catch(e){out[k]={ok:false,e}}}}));return out}
const RP_WHY={busy:'AIが混み合っていた・回数の上限',timeout:'時間切れ',invalid:'AIの答えの形がおかしかった',error:'AIとの通信の失敗'};
let RP_MV=null;
const rpMvMap=()=>{if(RP_MV)return RP_MV;RP_MV={};for(const id in MVN)RP_MV[kkey(MVN[id])]=+id;for(const id in MV)if(!RP_MV[kkey(MV[id][0])])RP_MV[kkey(MV[id][0])]=+id;return RP_MV};
const rpSec=t=>`${Math.round(t)}秒`;
/* 束ごとの答えを合わせる（束は時間の順）。bs=[{t0,t1,x|null}]。
   ・6匹：番号にできた数がいちばん多い束（同じなら早い束）。ほかの束と2匹以上ちがえば知らせる
   ・場に出たポケモン：束の順に足し、同じポケモンは1回（シングル3匹・ダブル4匹まで。多ければ知らせる）
   ・勝ち負け・形式：束によって違えば「わからない」にして知らせる。最後の束を読めなかったら知らせる
   ・技・持ち物：表にない名前・そのポケモンが覚えない技は捨てて、名前を知らせる */
function rpMerge(bs){
  const warn=[],unk={mon:[],mv:[],it:[]},add=(a,v)=>{if(v&&!a.includes(v))a.push(v)};
  const ok=bs.filter(b=>b.x),nm=n=>(BYNO[n]||{}).n||'';
  const mon=n=>{const m=monOf(n);if(!m)add(unk.mon,n);return m};
  const nos=a=>{const o=[];for(const n of a){const m=mon(n);if(m&&!o.includes(m.no))o.push(m.no)}return o};
  const fs=[...new Set(ok.map(b=>b.x.format).filter(Boolean))];
  const fmt=fs.length===1?fs[0]:null;if(fs.length>1)warn.push('シングルかダブルかが、場面によって違って読めました。正しい方を選んでください。');
  const cap=fmt==='single'?3:4;
  const team=(k,who)=>{let best=[];const all=[];ok.forEach(b=>{const v=nos(b.x[k]);if(v.length)all.push(v);if(v.length>best.length)best=v});
    if(all.some(v=>v.filter(n=>!best.includes(n)).length>=2))warn.push(`${who}の6匹が、場面によって違って読めました。確かめてください。`);return best.slice(0,6)};
  const opp=team('opponent_team','相手'),my=team('my_team','自分');
  const used=(k,who)=>{const v=nos(ok.flatMap(b=>b.x[k]));if(v.length>cap){warn.push(`${who}が場に出したポケモンが${v.length}匹と読めました（${fmt==='single'?'シングルは3':fmt==='double'?'ダブルは4':'多くても4'}匹まで）。最初の${cap}匹だけ入れています。確かめてください。`)}return v.slice(0,cap)};
  const opp_sel=used('opponent_used','相手'),my_sel=used('my_used','自分');
  const fit=(sel,tm,who)=>{if(!tm.length){if(sel.length){tm.push(...sel);warn.push(`選出画面が読めなかったため、「${who}の6匹」には場に出たポケモンだけを入れています。`)}return}
    for(const n of sel)if(!tm.includes(n)){if(tm.length<6)tm.push(n);else warn.push(`場に出た${nm(n)}が「${who}の6匹」に入っていません（どちらかの読み間違いかもしれません）。確かめてください。`)}};
  fit(opp_sel,opp,'相手');fit(my_sel,my,'自分');
  const rs=[...new Set(ok.map(b=>b.x.result).filter(Boolean))];let result=rs.length===1?rs[0]:null;
  if(rs.length>1)warn.push('勝ち・負けが場面によって違って読めたため、「わからない」にしています。正しい方を選んでください。');
  const last=bs[bs.length-1];
  if(last&&!last.x)warn.push(result?'最後の場面を読めなかったため、勝ち負けは途中の場面から読んだものです。確かめてください。':'最後の場面を読めなかったため、勝ち負けはわかりませんでした。');
  else if(!rs.length)warn.push('結果の画面が見つからなかったため、勝ち負けは「わからない」にしています。');
  const R=revMaps(),MM=rpMvMap(),info={};
  ok.forEach(b=>{for(const [n,mv] of Object.entries(b.x.opponent_moves)){const m=mon(n);if(!m)continue;if(!opp.includes(m.no)){mv.forEach(x=>add(unk.mv,`${x}（${n}）`));continue}
    const o=info[m.no]=info[m.no]||{};o.mv=o.mv||[];const ls=LSD[m.no]&&LSD[m.no][1];
    for(const x of mv){const id=MM[kkey(x)];if(!id){add(unk.mv,x);continue}if(ls&&!ls.includes(id)){add(unk.mv,`${x}（${m.n}は覚えない技）`);continue}add(o.mv,id)}}
    for(const [n,it] of Object.entries(b.x.opponent_items)){const m=mon(n);if(!m)continue;const k=R.it[kkey(it)];if(!k){add(unk.it,it);continue}if(opp.includes(m.no))(info[m.no]=info[m.no]||{}).it=k}});
  for(const no in info){const o=info[no];if(o.mv&&o.mv.length>4)warn.push(`${nm(no)}の技が${o.mv.length}つ読めました（4つまで）。最初に読めた4つだけ入れています。`);if(o.mv)o.mv=o.mv.slice(0,4);if(o.mv&&!o.mv.length)delete o.mv;if(!Object.keys(o).length)delete info[no]}
  const failed=bs.filter(b=>!b.x);
  if(failed.length)warn.unshift(`動画の一部（${failed.map(b=>`${rpSec(b.t0)}〜${rpSec(b.t1)}`).join('・')}の場面）を読み取れませんでした。その場面の情報は入っていないので、確かめて直してください。`);
  if(failed.length){const w={};failed.forEach(b=>{const k=b.why||'error';w[k]=(w[k]||0)+1});warn.splice(1,0,`読み取れなかった理由：${Object.entries(w).map(([k,n])=>`${RP_WHY[k]||k}（${n}か所）`).join('、')}`)}
  const nothing=!opp.length&&!my.length&&!result&&!fmt;
  return{fmt,result,opp,my,opp_sel,my_sel,info,warn,unknown:unk,nothing,
    batches:{total:bs.length,ok:ok.length,failed:failed.length,empty:ok.filter(b=>rpEmpty(b.x)).length},failed_at:failed.map(b=>[b.t0,b.t1])};
}
let REPLAY_READY=false;
/* ===== 外部の AI の呼び出しそのものの管理（G05・2026/12/02） =====
   利用者の操作の回数（extAiReserve）とは別に、AI の会社に実際に送る1回1回（予備のモデル・送り直し・予備の AI も1回）を、送る前に数える。
   ①使ってよいかの切りかえ（はじめは全部止める＝fail-closed）：EXT_AI_CONTRACT_OK=1（運営者が、利用者に未成年がいうる前提で、
     Gemini・Anthropic の契約・利用条件を確かめた印）かつ機能ごとの EXT_AI_OPP / EXT_AI_REPLAY / EXT_AI_OPERATOR / EXT_AI_LEGACY が 1
   ②1回の操作で送る数の上限（予備・送り直しを含む）：opp 3・replay 12・operator 20・legacy 3（EXT_AI_<種類>_MAX_CALLS で変更）
   ③全体の1日・1か月の送る数の上限（EXT_AI_DAY_CALLS 既定300・EXT_AI_MONTH_CALLS 既定3000）。お金の上限は会社ごとの値段が変わるので、
     運営者が値段から計算して、この2つの値で決める（ここでは金額を推測しない）
   ④同時に送る数の上限（EXT_AI_CONCURRENCY 既定3）
   どれかで止めたら、例外（aiStop=true・why）を投げ、送らない。テストでは本物の会社に送らない（fetch をまねる） */
const EXT_AI_KINDS={opp:{flag:'EXT_AI_OPP',max:3},replay:{flag:'EXT_AI_REPLAY',max:12},operator:{flag:'EXT_AI_OPERATOR',max:20},legacy:{flag:'EXT_AI_LEGACY',max:3}};
const aiCtx=(env,kind)=>({...env,__ai:{kind,calls:0}});
function extAiOn(env,kind){const k=EXT_AI_KINDS[kind];return !PREVIEW&&!!k&&env.EXT_AI_CONTRACT_OK==='1'&&env[k.flag]==='1'}
const extAiStop=(why,msg)=>Object.assign(new Error(msg||'AIの呼び出しの上限です（回数制限）'),{aiStop:true,why});
const ymJ=now=>{const d=new Date(now+9*3600e3);return[d.toISOString().slice(0,10),d.toISOString().slice(0,7)]};
async function aiCallInit(db){
  await db.prepare(`CREATE TABLE IF NOT EXISTS ext_ai_calls(k TEXT PRIMARY KEY,n INTEGER)`).run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS ext_ai_run(tok TEXT PRIMARY KEY,at INTEGER)`).run();
}
async function aiFetch(env,prov,url,opts){
  const C=env.__ai||{kind:'operator',calls:0,free:true},K=EXT_AI_KINDS[C.kind];
  if(!extAiOn(env,C.kind))throw extAiStop('off','AIの呼び出しは、いま止めています');
  const max=+env['EXT_AI_'+C.kind.toUpperCase()+'_MAX_CALLS']||K.max;
  if(!C.free&&C.calls>=max)throw extAiStop('req','1回の操作でAIに送れる数の上限です（回数制限）');
  C.calls++;
  const db=env.DB,now=Date.now();await aiCallInit(db);
  const [day,mon]=ymJ(now),dayCap=+env.EXT_AI_DAY_CALLS||300,monCap=+env.EXT_AI_MONTH_CALLS||3000;
  /* 1日と1か月の数を、上限未満のときだけ1つの文で足す（同時に来ても超えない）。1日を足せて1か月を足せなければ、1日を戻す */
  const inc=async(k,cap)=>{const w=await db.prepare(`INSERT INTO ext_ai_calls(k,n) VALUES(?1,1) ON CONFLICT(k) DO UPDATE SET n=n+1 WHERE n<?2`).bind(k,cap).run();return !!(w.meta&&w.meta.changes)};
  if(!await inc('d|'+day,dayCap))throw extAiStop('day','AIの1日の上限に達しました（回数制限）');
  if(!await inc('m|'+mon,monCap)){await db.prepare(`UPDATE ext_ai_calls SET n=n-1 WHERE k=?`).bind('d|'+day).run();throw extAiStop('month','AIの1か月の上限に達しました（回数制限）')}
  try{await db.prepare(`INSERT INTO ext_ai_calls(k,n) VALUES(?,1) ON CONFLICT(k) DO UPDATE SET n=n+1`).bind('p|'+day+'|'+prov+'|'+C.kind).run()}catch(e){}
  /* 同時に送る数：2分より古い記録は、止まった呼び出しとして数えない */
  const tok=crypto.randomUUID(),conc=+env.EXT_AI_CONCURRENCY||3;
  const g=await db.prepare(`INSERT INTO ext_ai_run(tok,at) SELECT ?1,?2 WHERE (SELECT COUNT(*) FROM ext_ai_run WHERE at>?3)<?4`).bind(tok,now,now-120e3,conc).run();
  if(!(g.meta&&g.meta.changes))throw extAiStop('busy','AIが混み合っています（同時に送る数の上限）');
  try{return await fetch(url,opts)}
  finally{try{await db.prepare(`DELETE FROM ext_ai_run WHERE tok=? OR at<?`).bind(tok,now-120e3).run()}catch(e){}}
}
/* モデル一覧（お金のかからない読み取り）：切りかえだけ見る */
async function aiFetchFree(env,url,opts){const C=env.__ai||{kind:'operator'};if(!extAiOn(env,C.kind))throw extAiStop('off','AIの呼び出しは、いま止めています');return fetch(url,opts)}
const extAiOffMsg={error:'AIの読み取りは、いま止めています。相手のポケモンは手で入れるか、タイプで探してください（画像から取り込むは端末の中で読むので使えます）。',busy:true,disabled:true};
/* ===== 外部の AI（Gemini・Claude）を呼ぶ前の枠の取りかた（G05） =====
   ・前は「数える→AI を呼ぶ→成功したら数を足す」だったので、同時に何件も送ると全部が数える段を通り、1日の上限・費用の上限を超えて呼べた。
   ・いまは AI を呼ぶ前に、1つの文で（数が上限未満のときだけ）枠を取る。2段：
     ①試した回数 ext_ai_try（失敗しても戻さない。1人の1日の試行 tries・全員の1日の合計 global。同じ失敗を何度も送って費用をかけさせない）
     ②成功の枠（opp_reads / replay_reads。1人の1日の上限 user）。AI がまったく読めなかったとき（回数に数えない決まり）は戻す
   ・上限は env（EXT_AI_*）で変えられる。global の初期値は無料枠・予算を超えにくい大きめの値 */
const EXT_AI={opp:{tbl:'opp_reads',user:100,tries:300,global:20000},replay:{tbl:'replay_reads',user:20,tries:60,global:2000}};
async function extAiInit(db){
  await db.prepare(`CREATE TABLE IF NOT EXISTS ext_ai_try(uid TEXT NOT NULL,kind TEXT NOT NULL,at INTEGER NOT NULL)`).run();
  await db.prepare(`CREATE INDEX IF NOT EXISTS ext_ai_try_k ON ext_ai_try(kind,at)`).run();
  await db.prepare(`CREATE INDEX IF NOT EXISTS ext_ai_try_u ON ext_ai_try(uid,kind,at)`).run();
}
async function extAiReserve(db,env,uid,kind,now){
  const C=EXT_AI[kind];await extAiInit(db);
  const cap=(k,d)=>{const v=+env['EXT_AI_'+kind.toUpperCase()+'_'+k];return v>0?v:d};
  const lim={user:cap('USER',C.user),tries:cap('TRIES',C.tries),global:cap('GLOBAL',C.global)},day=now-864e5;
  const t=await db.prepare(`INSERT INTO ext_ai_try(uid,kind,at) SELECT ?1,?2,?3 WHERE (SELECT COUNT(*) FROM ext_ai_try WHERE uid=?1 AND kind=?2 AND at>?4)<?5 AND (SELECT COUNT(*) FROM ext_ai_try WHERE kind=?2 AND at>?4)<?6`).bind(uid,kind,now,day,lim.tries,lim.global).run();
  if(!(t.meta&&t.meta.changes)){
    const g=await db.prepare(`SELECT COUNT(*) AS c FROM ext_ai_try WHERE kind=? AND at>?`).bind(kind,day).first();
    return{ok:false,why:g&&g.c>=lim.global?'global':'tries'};
  }
  const q=await db.prepare(`INSERT INTO ${C.tbl}(uid,created_at) SELECT ?1,?2 WHERE (SELECT COUNT(*) FROM ${C.tbl} WHERE uid=?1 AND created_at>?3)<?4`).bind(uid,now,day,lim.user).run();
  if(!(q.meta&&q.meta.changes))return{ok:false,why:'user'};
  return{ok:true,release:()=>db.prepare(`DELETE FROM ${C.tbl} WHERE rowid=(SELECT MAX(rowid) FROM ${C.tbl} WHERE uid=? AND created_at=?)`).bind(uid,now).run()};
}
const extAiMsg=(r,kind)=>r.why==='global'?{error:'いま、AIの読み取りが全体の1日の回数に達しています。明日またお試しください（手で入れる方法は使えます）。',busy:true,status:503}
  :r.why==='tries'?{error:'AIの読み取りを試せる回数（1日）を超えました。明日またお試しください。',status:429}
  :{error:kind==='replay'?'1日に読み取れる回数（20回）を超えました。':'1日に読み取れる回数（100回）を超えました。',status:429};
async function replayInit(db){
  if(REPLAY_READY)return;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS battles(id INTEGER PRIMARY KEY AUTOINCREMENT,uid TEXT NOT NULL,fmt TEXT,result TEXT,my TEXT,opp TEXT,my_sel TEXT,opp_sel TEXT,opp_info TEXT,created_at INTEGER)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS battles_uid ON battles(uid,id)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS replay_reads(uid TEXT NOT NULL,created_at INTEGER)`)
  ]);
  REPLAY_READY=true;
}
/* 図鑑にある番号だけ（BYNO にはメガシンカの姿も入る） */
const noList=a=>[...new Set((Array.isArray(a)?a:[]).map(Number).filter(n=>Number.isInteger(n)&&n>0&&BYNO[n]))].slice(0,6);
async function replayApi(req,env,db,path,now){
  if(!/^\/api\/(replay-read|battles)/.test(path))return null;
  await replayInit(db);
  const me=fbPid(env)?await authOf(req,env):null;
  if(!me)return J({error:'ログインしてください。'},401);
  let m;
  if(path==='/api/replay-read'&&req.method==='POST'){
    if(!env.GEMINI_API_KEY)return J({error:'AIの読み取りがまだ設定されていません（運営者の設定が必要です）。'},503);
    let b;try{b=JSON.parse(await req.text())}catch(e){return J({error:'送信内容を読めませんでした。'},400)}
    const fr=(Array.isArray(b.frames)?b.frames:[]).slice(0,100).filter(f=>f&&typeof f.d==='string'&&f.d.length<400000&&/^[A-Za-z0-9+/=]+$/.test(f.d.slice(0,100))).map(f=>({t:Number.isFinite(+f.t)?Math.max(0,+f.t):0,d:f.d}));
    if(fr.length<3)return J({error:'動画から静止画を取り出せませんでした。'},400);
    /* AI を呼ぶ前に枠を取る（形が正しいと分かってから。取れなければ AI は呼ばない） */
    if(!extAiOn(env,'replay'))return J({...extAiOffMsg,error:'AIの読み取りは、いま止めています。「動画を使わずに手で記録する」から記録できます。'},503);
    env=aiCtx(env,'replay');
    const rs=await extAiReserve(db,env,me.uid,'replay',now);if(!rs.ok){const m=extAiMsg(rs,'replay');return J({error:m.error,busy:m.busy},m.status)}
    fr.sort((x,y)=>x.t-y.t);
    /* 束に分けて読み、あとで時間の順に合わせる。2026/11/13：12枚ずつ8回を同時に呼ぶと AI の無料枠の回数の上限に当たっていた
       （依頼主の iPhone で8か所中6か所が「混み合っていた・回数の上限」）→ 24枚ずつ（96枚で4回）・2つずつに減らした */
    const CH=+env.RP_CHUNK||24,chunks=[];for(let i=0;i<fr.length;i+=CH)chunks.push(fr.slice(i,i+CH));
    const t0=Date.now(),ms=+env.RP_BATCH_MS||75000;
    const read1=async ch=>{
      const parts=[];ch.forEach(f=>{parts.push({text:rpSec(f.t)});parts.push({inline_data:{mime_type:'image/jpeg',data:f.d}})});parts.push({text:REPLAY_PROMPT});
      let txt;try{txt=await rpGem(env,parts,ms)}catch(e){if(!env.ANTHROPIC_API_KEY||e.why==='timeout')throw e;txt=await rpClaude(env,ch,ms)}
      const x=rpParse(txt);if(!x)throw rpE('invalid','AIの答えの形が正しくありませんでした');return x};
    /* 2つずつ読む。読めなかった束は、時間が残っていれば1回だけ読み直す（混雑なら Google が言う秒数だけ待つ。20秒まで） */
    const res=await rpPool(chunks,2,read1);
    const again=res.map((r,i)=>r.ok?-1:i).filter(i=>i>=0);
    if(again.length&&Date.now()-t0<120000){
      if(again.some(i=>res[i].e.why==='busy')){const w=Math.max(0,...again.map(i=>+res[i].e.wait||0))*1000;await new Promise(r=>setTimeout(r,Math.min(20000,w||+env.RP_RETRY_WAIT||3000)))}
      const r2=await rpPool(again,2,i=>read1(chunks[i]));r2.forEach((r,k)=>{if(r.ok)res[again[k]]=r;else res[again[k]]=r});
    }
    const bs=res.map((r,i)=>({t0:chunks[i][0].t,t1:chunks[i][chunks[i].length-1].t,x:r.ok?r.v:null,why:r.ok?null:(r.e&&r.e.why)||'error'}));
    const whyN={};bs.forEach(b=>{if(b.why)whyN[b.why]=(whyN[b.why]||0)+1});
    if(!bs.some(x=>x.x)){
      await rs.release();
      /* 全部の束が読めなかった：回数には数えない。理由ごとに返す */
      if(whyN.busy)return J({error:'AIが混み合っているか、AIの1日の回数の上限に達していて、いまは読み取れません。',busy:true,why:whyN},503);
      if(whyN.timeout===bs.length)return J({error:'AIの読み取りに時間がかかりすぎました。少し時間をおいてもう一度試すか、手で記録してください。',why:whyN},504);
      return J({error:'AIの読み取りがうまくいきませんでした。少し時間をおいてもう一度試すか、手で記録してください。',why:whyN},502);
    }
    const o=rpMerge(bs);
    return J({...o,why:whyN,frames:fr.length,sec:Math.round((Date.now()-t0)/100)/10});
  }
  if(path==='/api/battles'&&req.method==='POST'){
    let b;try{b=JSON.parse(await req.text())}catch(e){return J({error:'送信内容を読めませんでした。'},400)}
    if(!b||typeof b!=='object'||Array.isArray(b))return J({error:'送信内容を読めませんでした。'},400);
    /* 記録の中身を確かめる（2026/11/13）：図鑑にない番号は捨てる・出したポケモンはシングル3匹／ダブル4匹まで・出したポケモンは6匹にも入れる・
       技と持ち物は表にあるものだけ・勝ち負けは win/lose 以外は「わからない」 */
    const fmt=b.fmt==='double'?'double':'single',cap=fmt==='double'?4:3;
    const opp=noList(b.opp),my=noList(b.my),opp_sel=noList(b.opp_sel),my_sel=noList(b.my_sel);
    if(opp_sel.length>cap||my_sel.length>cap)return J({error:`${fmt==='double'?'ダブル':'シングル'}で出したポケモンは${cap}匹までです。`},400);
    for(const [sel,tm,who] of [[opp_sel,opp,'相手'],[my_sel,my,'自分']])for(const n of sel)if(!tm.includes(n)){if(tm.length>=6)return J({error:`${who}が出したポケモンが「${who}の6匹」に入っていません。`},400);tm.push(n)}
    if(opp.length<1)return J({error:'相手のポケモンを1匹以上入れてください。'},400);
    const info={};if(b.info&&typeof b.info==='object')for(const [k,v] of Object.entries(b.info).slice(0,12)){const no=+k;if(!opp.includes(no)||!v||typeof v!=='object')continue;
      const mv=[...new Set((Array.isArray(v.mv)?v.mv:[]).map(Number).filter(n=>MVN[n]||MV[n]))].slice(0,4),it=typeof v.it==='string'&&ITEMN[v.it]?v.it:undefined;
      if(mv.length||it)info[no]={mv,it}}
    const result=['win','lose'].includes(b.result)?b.result:null,row=[fmt,result,JSON.stringify(my),JSON.stringify(opp),JSON.stringify(my_sel),JSON.stringify(opp_sel),JSON.stringify(info)];
    /* 二重の記録を防ぐ：同じ人が2分以内に同じ中身を送ったら、前の記録を返す（通信が切れて押し直したときなど） */
    const lt=await db.prepare(`SELECT id,fmt,result,my,opp,my_sel,opp_sel,opp_info FROM battles WHERE uid=? AND created_at>? ORDER BY id DESC LIMIT 1`).bind(me.uid,now-12e4).first();
    if(lt&&[lt.fmt,lt.result,lt.my,lt.opp,lt.my_sel,lt.opp_sel,lt.opp_info].every((v,i)=>v===row[i]))return J({ok:true,id:lt.id,dup:true});
    /* 1日200件（G08・2026/12/02）：前は「数える→入れる」で、同時に送ると200件を超えられた。いまは数えと入れるを1つの文にする */
    const r=await db.prepare(`INSERT INTO battles(uid,fmt,result,my,opp,my_sel,opp_sel,opp_info,created_at) SELECT ?1,?2,?3,?4,?5,?6,?7,?8,?9 WHERE (SELECT COUNT(*) FROM battles WHERE uid=?1 AND created_at>?10)<200 RETURNING id`)
      .bind(me.uid,...row,now,now-864e5).first();
    if(!r)return J({error:'1日に記録できる数（200件）を超えました。'},429);
    await usageSeen(db,me.uid,fmt,opp,'battle',now);
    return J({ok:true,id:r.id});
  }
  if(path==='/api/battles'&&req.method==='GET'){
    const r=await db.prepare(`SELECT * FROM battles WHERE uid=? ORDER BY id DESC LIMIT 300`).bind(me.uid).all();
    const P=s=>{try{return JSON.parse(s||'null')}catch(e){return null}};
    return J({battles:r.results.map(x=>({id:x.id,fmt:x.fmt,result:x.result,my:P(x.my)||[],opp:P(x.opp)||[],my_sel:P(x.my_sel)||[],opp_sel:P(x.opp_sel)||[],info:P(x.opp_info)||{},at:x.created_at}))});
  }
  if((m=path.match(/^\/api\/battles\/(\d+)\/delete$/))&&req.method==='POST'){
    /* 自分の記録だけ消せる（ほかの人の番号を送っても消えない） */
    const d=await db.prepare(`DELETE FROM battles WHERE id=? AND uid=?`).bind(+m[1],me.uid).run();
    if(!(d&&d.meta&&d.meta.changes))return J({error:'この記録は見つかりませんでした（すでに消えているかもしれません）。'},404);
    return J({ok:true});
  }
  return J({error:'見つかりません。'},404);
}
