/* ===================== 当サイトの使用率（利用者のデータから集計） =====================
   ・選出画面のスクショ読み取り（/api/opp-read）と対戦の記録（/api/battles）で見た「相手の6匹」を usage_seen に残す（だれが見たかは集計にだけ使い、公開しない）
   ・育成：ログインした人が保存したパーティ（user_data。ほかから写した型 src:'copy' は数えない）＋シーズンの上位パーティ＋対戦の記録で相手が見せた技・持ち物
   ・2026/11/18 依頼主の決定：3つを混ぜない。builds＝保存したパーティだけ（当サイトの利用者が保存したパーティの傾向）、
     ranked_builds＝シーズンの上位パーティのうち確認済み（証拠を運営者が確かめて記録したもの）だけ、battle_builds＝対戦の記録で相手が見せた技・持ち物だけ。
     自己申告・記事から集計・運営が登録の上位パーティは、ここでは数えない
   ・毎日の cron と、古くなったとき（6時間）に集め直して usage_cache に置く。GET /api/usage?fmt=single で公開（3人以上が見たポケモンだけ） */
let USAGE_READY=false;
async function usageInit(db){
  if(USAGE_READY)return;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS usage_seen(uid TEXT NOT NULL,fmt TEXT,nos TEXT,src TEXT,day TEXT,created_at INTEGER)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS usage_seen_at ON usage_seen(created_at)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS usage_cache(fmt TEXT PRIMARY KEY,data TEXT,at INTEGER)`)
  ]);
  /* 同じ人・同じ形式・同じ日・同じ6匹は1回（G08・2026/12/02）：前は形式を見ず、読む→書くの2段だった（同時に送ると2回入る・シングルで見た6匹がダブルで数えられない）。
     前からの重なりを消してから、重なりを許さない索引を作る */
  try{await db.prepare(`CREATE UNIQUE INDEX IF NOT EXISTS usage_seen_u ON usage_seen(uid,fmt,day,nos)`).run()}
  catch(e){try{await db.prepare(`DELETE FROM usage_seen WHERE rowid NOT IN (SELECT MIN(rowid) FROM usage_seen GROUP BY uid,fmt,day,nos)`).run();await db.prepare(`CREATE UNIQUE INDEX IF NOT EXISTS usage_seen_u ON usage_seen(uid,fmt,day,nos)`).run()}catch(e2){}}
  USAGE_READY=true;
}
/* 相手の6匹を見たことを残す（同じ人・同じ日・同じ6匹は1回） */
async function usageSeen(db,uid,fmt,nos,src,now){
  try{
    nos=[...new Set((nos||[]).map(Number).filter(n=>Number.isInteger(n)&&n>0))].slice(0,6).sort((a,b)=>a-b);
    if(nos.length<4)return;
    await usageInit(db);const day=new Date(now+9*36e5).toISOString().slice(0,10),k=JSON.stringify(nos);
    await db.prepare(`INSERT OR IGNORE INTO usage_seen(uid,fmt,nos,src,day,created_at) VALUES(?,?,?,?,?,?)`).bind(uid,fmt==='double'?'double':'single',k,src,day,now).run();
  }catch(e){}
}
const usTop=(m,tot,n)=>Object.entries(m).sort((a,b)=>b[1]-a[1]).slice(0,n).map(([k,v])=>[isNaN(+k)?k:+k,Math.round(v/tot*1000)/10]);
async function usageBuild(db,fmt,now){
  await usageInit(db);
  const days=30,since=now-days*864e5,errors=[];
  /* 相手の選出画面に出てきた割合（G08）：1人が1日に何回記録しても、1匹は「その人のその日」で1回と数える（1人が同じ相手を何度も記録して数字を動かせないように）。
     割合の分母は「人×日」の数。同じポケモンを3人以上が見たときだけ出す */
  let rows=[];try{rows=(await db.prepare(`SELECT uid,day,nos FROM usage_seen WHERE fmt=? AND created_at>? ORDER BY created_at DESC LIMIT 20000`).bind(fmt,since).all()).results}catch(e){errors.push('seen')}
  const cnt={},who={},users=new Set(),ud=new Set();
  rows.forEach(r=>{let a;try{a=JSON.parse(r.nos)}catch(e){return}users.add(r.uid);const k=r.uid+'|'+r.day;ud.add(k);
    a.forEach(no=>{(cnt[no]=cnt[no]||new Set()).add(k);(who[no]=who[no]||new Set()).add(r.uid)})});
  const seen=Object.keys(cnt).filter(no=>who[no].size>=3).map(no=>[+no,cnt[no].size,Math.round(cnt[no].size/ud.size*1000)/10,who[no].size]).sort((a,b)=>b[1]-a[1]);
  /* 育成：3つを混ぜない。性格は、補正なし（まじめ等）も数え、分からないものは数えない（nat_n＝性格が分かった数） */
  let B={};const add=no=>B[no]=B[no]||{n:0,u:new Set(),it:{},ab:{},mv:{},nat:{},natN:0,sp:{},spN:0};
  const fin=min=>{const o={};for(const [no,b] of Object.entries(B)){if(b.u.size<min)continue;
    o[no]={n:b.n,users:b.u.size,it:usTop(b.it,b.n,6),ab:usTop(b.ab,b.n,3),mv:usTop(b.mv,b.n,10),nat_n:b.natN,nat:b.natN?usTop(b.nat,b.natN,3):[],sp_n:b.spN,sp:b.spN?usTop(b.sp,b.spN,3):[]}}B={};return o};
  const addSet=(no,s,uid)=>{if(!s||typeof s!=='object')return;const it=s.it&&s.it.k,ab=s.ab&&s.ab.k,mv=(Array.isArray(s.mv)?s.mv:[]).map(x=>x&&+x.id).filter(n=>n>0);
    if(!it&&!mv.length)return;const b=add(no);b.n++;if(uid)b.u.add(uid);
    if(it)b.it[it]=(b.it[it]||0)+1;if(ab)b.ab[ab]=(b.ab[ab]||0)+1;[...new Set(mv)].slice(0,4).forEach(id=>b.mv[id]=(b.mv[id]||0)+1);
    if(Number.isInteger(s.up)&&Number.isInteger(s.dn)){const k=s.up>0&&s.dn>0&&s.up!==s.dn?s.up+'-'+s.dn:(s.up===-1&&s.dn===-1)||(s.up>0&&s.up===s.dn)?'neutral':null;if(k){b.nat[k]=(b.nat[k]||0)+1;b.natN++}}
    if(Array.isArray(s.sp)&&s.sp.length===6){const k=s.sp.map(v=>+v||0).join('-');b.sp[k]=(b.sp[k]||0)+1;b.spN++}};
  /* 保存したパーティには形式がない（パーティの枠に形式を持たない作り）。シングル・ダブルのどちらにも混ぜず、「形式の分からない保存したパーティ」として別に出す */
  let udr=[];try{udr=(await db.prepare(`SELECT uid,teams FROM user_data WHERE updated_at>? LIMIT 3000`).bind(now-90*864e5).all()).results}catch(e){errors.push('saved')}
  udr.forEach(r=>{let t;try{t=JSON.parse(r.teams)}catch(e){return}(t&&t.list||[]).forEach(l=>(l.team||[]).forEach(x=>{if(x&&x.set&&x.set.src!=='copy')addSet(x.no,x.set,r.uid)}))});
  const saved_builds=fin(3);
  let rankedN=0;
  try{await ladderInit(db);const st=(await db.prepare(`SELECT * FROM season_teams WHERE fmt=? AND hidden=0 ORDER BY id DESC LIMIT 2000`).bind(fmt).all()).results.filter(ladderVerified);
    rankedN=st.length;
    st.forEach(r=>{let t;try{t=JSON.parse(r.team)}catch(e){return}(Array.isArray(t)?t:[]).forEach(x=>x&&addSet(x.no,x.set,r.uid||('p:'+(r.player||''))))})}catch(e){errors.push('ranked')}
  const ranked_builds=fin(3);
  let btN=0;
  try{const bt=(await db.prepare(`SELECT uid,opp_info FROM battles WHERE fmt=? AND created_at>? LIMIT 5000`).bind(fmt,since).all()).results;btN=bt.length;
    bt.forEach(r=>{let o;try{o=JSON.parse(r.opp_info||'{}')}catch(e){return}for(const [no,v] of Object.entries(o||{}))addSet(+no,{it:v.it?{k:v.it}:null,mv:(v.mv||[]).map(id=>({id}))},r.uid)})}catch(e){errors.push('battles')}
  const battle_builds=fin(3);
  return{fmt,days,previews:rows.length,user_days:ud.size,users:users.size,seen,
    /* 前の版のサイトのため builds も残す（中身は形式の分からない保存したパーティ） */
    builds:saved_builds,saved_builds,saved_fmt:'unspecified',ranked_builds,battle_builds,ranked_verified:rankedN,battles:btN,
    partial:errors.length>0,errors,
    basis:{seen:'previews+battles',builds:'saved_teams_unspecified_format',ranked_builds:'verified_ranks',battle_builds:'battle_records'},
    method:{window_days:days,saved_window_days:90,min_users:3,seen_unit:'user_day',seen_columns:['no','user_days','pct_of_user_days','users'],weighting:'1 person-day per Pokémon (seen); 1 per saved/recorded set (builds)',
      forms:'seen counts the exact form number read; builds count the form saved (Mega Stones are counted as an item of the base form)',nature:'neutral natures are counted as "neutral"; unknown natures are excluded (nat_n)'},v:3,at:now};
}
async function usageApi(req,env,db,path,now){
  if(path!=='/api/usage'||req.method!=='GET')return null;
  const fmt=new URL(req.url).searchParams.get('fmt')==='double'?'double':'single';
  await usageInit(db);
  const c=await db.prepare(`SELECT data,at FROM usage_cache WHERE fmt=?`).bind(fmt).first();
  /* 前の形（3つを混ぜた builds）の覚えは使わない */
  if(c&&now-c.at<6*36e5&&c.data.includes('"v":3'))return new Response(c.data,{headers:{'content-type':'application/json; charset=utf-8','cache-control':'public, max-age=600'}});
  const o=await usageBuild(db,fmt,now),d=JSON.stringify(o);
  /* 一部が読めなかった集計は、完全な集計として覚えない（G08）。前の完全な集計があればそれを返し、古さと一部の失敗を知らせる */
  if(o.partial){
    if(c&&c.data.includes('"v":3')){const prev=JSON.parse(c.data);return J({...prev,stale:true,stale_at:c.at,refresh_failed:o.errors},200)}
    return new Response(d,{headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}})}
  await db.prepare(`INSERT INTO usage_cache(fmt,data,at) VALUES(?,?,?) ON CONFLICT(fmt) DO UPDATE SET data=excluded.data,at=excluded.at`).bind(fmt,d,now).run();
  return new Response(d,{headers:{'content-type':'application/json; charset=utf-8','cache-control':'public, max-age=600'}});
}
async function usageDaily(env){
  if(!env.DB)return;const db=env.DB,now=Date.now();await usageInit(db);
  for(const fmt of ['single','double']){try{const o=await usageBuild(db,fmt,now);if(o.partial)continue;const d=JSON.stringify(o);await db.prepare(`INSERT INTO usage_cache(fmt,data,at) VALUES(?,?,?) ON CONFLICT(fmt) DO UPDATE SET data=excluded.data,at=excluded.at`).bind(fmt,d,now).run()}catch(e){}}
  await db.prepare(`DELETE FROM usage_seen WHERE created_at<?`).bind(now-120*864e5).run();
}
