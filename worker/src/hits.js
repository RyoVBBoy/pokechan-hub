/* ===================== アクセス解析（どの画面がどれだけ開かれたか） =====================
   クッキー・IPアドレス・利用者の番号は保存しない。日付ごと・画面ごとの回数だけを数える（page_hits）。
   ・POST /api/hit（本文 {k:'画面', v:1=この訪問の最初の画面, d:'sp'|'pc', r:'search'|'social'|'direct'|'other'}）。sendBeacon で送るので text/plain
   ・GET /api/admin/hits?days=30（管理者だけ） */
let HITS_READY=false;
async function hitsInit(db){
  if(HITS_READY)return;
  await db.prepare(`CREATE TABLE IF NOT EXISTS page_hits(day TEXT NOT NULL,k TEXT NOT NULL,n INTEGER DEFAULT 0,PRIMARY KEY(day,k))`).run();
  HITS_READY=true;
}
const hitDay=now=>new Date(now+9*36e5).toISOString().slice(0,10);
/* 機能の操作の回数（2026/11/12 依頼主「開いただけでなく、実際に使われたかを知りたい」）。
   決めた種類（この表にあるものだけ）を、日付ごとの合計として page_hits に 'e:種類' で足す。中身（ポケモン・検索語・画像など）は受け取らない。
   表にないもの・形のおかしいものは 400 で断る（数えない）。サイトの 43-usage.js の EV_KEYS と同じ並び */
const HIT_EV=['calc_done','dex_find','diag_done','diag_ng','assist_done','oppread_ok','oppread_ng','import_ok','import_ng','replay_start','replay_ok','replay_ng','pair_done','kd_done','tier_ok','tier_nolive'];
/* 使用量の記録（2026/11/05 管理画面の「使用量」）：page_hits に日付ごとの合計として足す。_req＝サーバーへのアクセス（20回に1回だけ書いて20を足す見積もり）、_ai＝AI を呼んだ回数、_ai_ng＝混雑・回数制限で断られた回数 */
async function useTick(env,k,n=1){try{if(!env||!env.DB)return;await hitsInit(env.DB);await env.DB.prepare(`INSERT INTO page_hits(day,k,n) VALUES(?,?,?) ON CONFLICT(day,k) DO UPDATE SET n=n+?3`).bind(hitDay(Date.now()),k,n).run()}catch(e){}}
const aiTick=(env,st)=>useTick(env,[429,503].includes(st)?'_ai_ng':'_ai');
/* 定着の記録の形を確かめる：有効・キーが2つだけ・月曜日・13週以内・w が今日の週と合う（前後1週のずれは許す） */
function retOk(b,now,env){
  if(!env||env.RETENTION_ENABLED!=='1'||!b||typeof b!=='object'||Object.keys(b).length!==2)return false;
  const c=b.c!==undefined?b.c:b.a;
  if((b.c!==undefined)===(b.a!==undefined)||typeof c!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(c)||!Number.isInteger(b.w)||b.w<0||b.w>12)return false;
  const t=Date.parse(c+'T00:00:00Z');if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==c||new Date(t).getUTCDay()!==1)return false;
  const today=Date.parse(hitDay(now)+'T00:00:00Z'),wk=Math.floor((today-t)/(7*864e5));
  return wk>=0&&wk<=13&&Math.abs(wk-b.w)<=1;
}
/* 定着・静的ページの記録の乱用対策（2026/12/04 事業の点検）：
   ①呼び出し元のサイト（Origin）が自分のサイトでなければ数えない（ORIGIN_OK。sendBeacon の POST には Origin が付く）
   ②同じ接続元から1時間に RT_RATE 回まで。接続元はこの Worker の中の、起動ごとに作る合言葉と混ぜた番号だけをメモリに置き、
     D1 にも記録にも残さない（再起動で消える＝1つの Worker の中だけの目安。完全には防げない） */
const RT_RATE=30,RT_SALT=Math.random().toString(36).slice(2)+Date.now().toString(36);let RT_SEEN=new Map();
function rtHash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return(h>>>0).toString(36)}
function rtGate(req,env,now){
  const o=req.headers.get('Origin')||'';
  if(typeof ORIGIN_OK==='function'&&!ORIGIN_OK(o,env))return false;
  const ip=req.headers.get('CF-Connecting-IP')||'';if(!ip)return true;
  const k=rtHash(RT_SALT+ip),hr=Math.floor(now/36e5);
  if(RT_SEEN.size>5000)RT_SEEN=new Map();
  const v=RT_SEEN.get(k);
  if(!v||v.h!==hr){RT_SEEN.set(k,{h:hr,n:1});return true}
  return ++v.n<=RT_RATE;
}
/* 検索向けの静的ページの記録（2026/12/04、既定で無効。STATIC_ANALYTICS_ENABLED='1' のときだけ）。
   {s:'ページの種類', v:1=その訪問の最初, r:'search'|'social'|'direct'|'other'} だけ。どのページか（ポケモンの名前など）は受け取らない */
const SA_SEC=['p','counter','ranking','build','type','tool'];
function saOk(b,env){
  if(!env||env.STATIC_ANALYTICS_ENABLED!=='1'||!b||typeof b!=='object')return false;
  const ks=Object.keys(b);if(ks.some(k=>!['s','v','r'].includes(k)))return false;
  if(!SA_SEC.includes(b.s))return false;
  if(b.v!==undefined&&b.v!==0&&b.v!==1)return false;
  if(b.r!==undefined&&!['search','social','direct','other'].includes(b.r))return false;
  return true;
}
async function hitsApi(req,env,db,path,now,isAdmin){
  if(path==='/api/hit'&&req.method==='POST'){
    let b={};try{b=JSON.parse(await req.text())}catch(e){}
    if(b&&b.s!==undefined){
      if(!saOk(b,env))return new Response(null,{status:400});
      if(!rtGate(req,env,now))return new Response(null,{status:204});
      await hitsInit(db);const keys=['s:'+b.s];if(b.v===1){keys.push('_svisit');if(b.r)keys.push('sr:'+b.r)}
      await db.batch(keys.map(x=>db.prepare(`INSERT INTO page_hits(day,k,n) VALUES(?,?,1) ON CONFLICT(day,k) DO UPDATE SET n=n+1`).bind(hitDay(now),x)));
      return new Response(null,{status:204});
    }
    /* 定着（週ごとのコホート）の記録（2026/12/04、既定で無効。RETENTION_ENABLED='1' のときだけ受け付ける。サイトの 88-retention.js）。
       {c:'はじめて来た週の月曜',w:何週目} か {a:同じ,w:何週目} だけ。人を見分ける番号は受け取らない */
    if(b&&(b.c!==undefined||b.a!==undefined)){
      if(!retOk(b,now,env))return new Response(null,{status:400});
      if(!rtGate(req,env,now))return new Response(null,{status:204});
      await hitsInit(db);
      await db.prepare(`INSERT INTO page_hits(day,k,n) VALUES(?,?,1) ON CONFLICT(day,k) DO UPDATE SET n=n+1`).bind(hitDay(now),(b.c!==undefined?'c:':'a:')+(b.c??b.a)+':'+b.w).run();
      return new Response(null,{status:204});
    }
    /* 操作の記録（{e:'種類'} だけ。表示の記録 {k:…} とは別に数える） */
    if(b&&b.e!==undefined){
      if(typeof b.e!=='string'||!HIT_EV.includes(b.e)||Object.keys(b).length!==1)return new Response(null,{status:400});
      await hitsInit(db);
      await db.prepare(`INSERT INTO page_hits(day,k,n) VALUES(?,?,1) ON CONFLICT(day,k) DO UPDATE SET n=n+1`).bind(hitDay(now),'e:'+b.e).run();
      return new Response(null,{status:204});
    }
    const k=String(b.k||'').slice(0,24);if(!/^[a-z0-9_-]{0,24}$/.test(k))return new Response(null,{status:204});
    await hitsInit(db);const day=hitDay(now),keys=['p:'+(k||'home')];
    if(b.v){keys.push('_visit');if(b.d==='pc'||b.d==='sp')keys.push('d:'+b.d);if(['search','social','direct','other'].includes(b.r))keys.push('r:'+b.r)}
    await db.batch(keys.map(x=>db.prepare(`INSERT INTO page_hits(day,k,n) VALUES(?,?,1) ON CONFLICT(day,k) DO UPDATE SET n=n+1`).bind(day,x)));
    return new Response(null,{status:204});
  }
  /* 使用量（無料枠の目安と比べる） */
  if(path==='/api/admin/quota'&&req.method==='GET'){
    if(!isAdmin)return J({error:'管理用の合言葉が違います。'},401);
    await hitsInit(db);const since=hitDay(now-6*864e5);
    const rows=(await db.prepare(`SELECT day,k,n FROM page_hits WHERE day>=? AND (substr(k,1,1)='_' OR substr(k,1,2)='p:')`).bind(since).all()).results;
    const days={};rows.forEach(r=>{const d=days[r.day]||(days[r.day]={req:0,ai:0,ai_ng:0,visit:0,view:0});
      if(r.k==='_req')d.req+=r.n;else if(r.k==='_ai')d.ai+=r.n;else if(r.k==='_ai_ng')d.ai_ng+=r.n;else if(r.k==='_visit')d.visit+=r.n;else if(r.k.startsWith('p:'))d.view+=r.n});
    const one=async(sql,...a)=>{try{return await db.prepare(sql).bind(...a).first()}catch(e){return null}};
    const sz=await db.prepare(`SELECT COUNT(*) AS n FROM users`).run().catch(()=>null);
    const med=await one(`SELECT COUNT(*) AS n,COALESCE(SUM(CASE WHEN store='r2' THEN 0 ELSE size END),0) AS d1,COALESCE(SUM(CASE WHEN store='r2' THEN size ELSE 0 END),0) AS r2 FROM media`);
    const users=await one(`SELECT COUNT(*) AS n FROM users WHERE uid NOT LIKE 'bot:%'`);
    const t0=now-864e5;
    const reads=await one(`SELECT (SELECT COUNT(*) FROM opp_reads WHERE created_at>?1) AS opp`,t0);
    const rep=await one(`SELECT COUNT(*) AS n FROM replay_reads WHERE created_at>?`,t0);
    const notes=await one(`SELECT COUNT(*) AS n FROM notes WHERE created_at>?`,t0);
    return J({days,today:hitDay(now),db_bytes:sz&&sz.meta&&sz.meta.size_after||null,media:med,r2:!!env.MEDIA,users:users&&users.n,
      opp_reads:reads&&reads.opp||0,replay_reads:rep&&rep.n||0,notes:notes&&notes.n||0,ai2:!!env.ANTHROPIC_API_KEY});
  }
  if(path==='/api/admin/hits'&&req.method==='GET'){
    if(!isAdmin)return J({error:'管理用の合言葉が違います。'},401);
    const q=new URL(req.url).searchParams;
    await hitsInit(db);const days=Math.max(1,Math.min(90,+q.get('days')||30));
    /* cmp=1（2026/11/12）：前の同じ長さの期間も返す（比べるため）。日付はすべて日本時間の日付（hitDay）で区切る */
    const cmp=q.get('cmp')==='1',from=hitDay(now-(days-1)*864e5),to=hitDay(now);
    const pfrom=hitDay(now-(2*days-1)*864e5),pto=hitDay(now-days*864e5);
    const r=await db.prepare(`SELECT day,k,n FROM page_hits WHERE day>=? AND day<=? ORDER BY day`).bind(cmp?pfrom:from,to).all();
    if(!cmp)return J({days,rows:r.results});
    /* 操作の記録を始めた日（この日より前は「未計測」。0回とは区別する） */
    const ev=await db.prepare(`SELECT MIN(day) AS d FROM page_hits WHERE k LIKE 'e:%'`).first().catch(()=>null);
    const pv=await db.prepare(`SELECT MIN(day) AS d FROM page_hits WHERE k LIKE 'p:%'`).first().catch(()=>null);
    return J({days,rows:r.results,from,to,pfrom,pto,today:to,tz:'Asia/Tokyo',evStart:ev&&ev.d||null,pvStart:pv&&pv.d||null,evKeys:HIT_EV});
  }
  return null;
}
