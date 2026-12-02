
/* ===================== 掲示板・対戦募集（Cloudflare D1） =====================
   Workerの「設定」→「バインディング」で D1 データベースを変数名 DB で追加すると使えます。
   表は初回のアクセスで自動的に作られます。
   ・書き込みは匿名。表示用IDは「IPアドレス＋日付」から作る（日が変わると変わる）
   ・通報が3人分たまると自動で非表示。管理者（ADMIN_TOKEN。APP_TOKENとは別）は削除と通報一覧の確認ができる
   ・NGワード・リンク・連投は受け付けない。IPアドレスは悪用時の対応のため90日保存し、その後消す */
const BOARDS={zatsu:'雑談',kouchiku:'構築相談',shitsumon:'質問',taikai:'大会・イベント'};
const NG=['死ね','殺す','氏ね','きもい','キモい','ガイジ','池沼','在日','チョン','支那','ちんこ','まんこ','セックス','せっくす','援交','パパ活','LINE交換','ライン交換','電話番号','住所教','裏垢','RMT','リアルマネー','代行','アカウント売','垢売'];
const REASONS=['誹謗中傷・嫌がらせ','個人情報','売買・代行・RMT','わいせつ・出会い目的','宣伝・荒らし・スパム','不正行為の紹介','その他'];
const LIMIT={title:40,body:1000,name:16,comment:200};
let DB_READY=false;
async function dbInit(db){
  if(DB_READY)return;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS threads(id INTEGER PRIMARY KEY AUTOINCREMENT,board TEXT,title TEXT,created_at INTEGER,last_at INTEGER,count INTEGER DEFAULT 0,hidden INTEGER DEFAULT 0,aid TEXT,ip TEXT)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS posts(id INTEGER PRIMARY KEY AUTOINCREMENT,thread_id INTEGER,no INTEGER,name TEXT,body TEXT,created_at INTEGER,hidden INTEGER DEFAULT 0,aid TEXT,ip TEXT)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS lobby(id INTEGER PRIMARY KEY AUTOINCREMENT,fmt TEXT,rule TEXT,pass TEXT,comment TEXT,name TEXT,created_at INTEGER,expires_at INTEGER,hidden INTEGER DEFAULT 0,aid TEXT,ip TEXT)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS reports(id INTEGER PRIMARY KEY AUTOINCREMENT,kind TEXT,target INTEGER,reason TEXT,aid TEXT,created_at INTEGER,UNIQUE(kind,target,aid))`),
    db.prepare(`CREATE TABLE IF NOT EXISTS users(uid TEXT PRIMARY KEY,handle TEXT UNIQUE COLLATE NOCASE,name TEXT,bio TEXT,created_at INTEGER,updated_at INTEGER,agreed_at INTEGER,banned INTEGER DEFAULT 0)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS user_data(uid TEXT PRIMARY KEY,teams TEXT,updated_at INTEGER)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS posts_t ON posts(thread_id,no)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS threads_b ON threads(board,last_at)`)
  ]);
  DB_READY=true;
}
async function sha(s){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
const today=()=>new Date(Date.now()+9*3600e3).toISOString().slice(0,10);
async function aidOf(ip,env){return (await sha(ip+'|'+today()+'|'+(env.APP_TOKEN||'pc'))).slice(0,8)}
const clean=(s,n)=>String(s||'').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g,'').replace(/\r\n?/g,'\n').trim().slice(0,n);
function ngCheck(...xs){
  const t=xs.join(' ').normalize('NFKC').toLowerCase();
  if(/https?:\/\/|www\.|\.com\b|\.jp\b|discord\.gg|line\.me/.test(t))return 'リンク（URL）は書き込めません。';
  const hit=NG.find(w=>t.includes(w.normalize('NFKC').toLowerCase()));
  if(hit)return '書き込めない言葉が含まれています。';
  return null;
}
async function rateOk(db,ip){
  const now=Date.now();
  const r=await db.prepare(`SELECT (SELECT COUNT(*) FROM posts WHERE ip=?1 AND created_at>?2)+(SELECT COUNT(*) FROM lobby WHERE ip=?1 AND created_at>?2) AS n,
    (SELECT COUNT(*) FROM posts WHERE ip=?1 AND created_at>?3)+(SELECT COUNT(*) FROM lobby WHERE ip=?1 AND created_at>?3) AS d`).bind(ip,now-20e3,now-864e5).first();
  if(r&&r.n>0)return '連続の書き込みは20秒あけてください。';
  if(r&&r.d>=60)return '1日に書き込める回数を超えました。';
  return null;
}
async function cleanup(db){
  const now=Date.now();
  await db.batch([
    db.prepare(`UPDATE posts SET ip='' WHERE created_at<? AND ip!=''`).bind(now-90*864e5),
    db.prepare(`UPDATE threads SET ip='' WHERE created_at<? AND ip!=''`).bind(now-90*864e5),
    db.prepare(`DELETE FROM lobby WHERE expires_at<?`).bind(now-864e5)
  ]);
}
const J=(o,st=200)=>new Response(JSON.stringify(o),{status:st,headers:{...CORS,'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});
/* ===== 管理者の確かめ（G06） =====
   ・個人のログイン：Firebase の ID トークン（1時間）の uid が ADMIN_UIDS（カンマ区切り）にあり、2段階認証つき（sign_in_second_factor）のとき。
     ADMIN_UIDS から外せば、すぐに使えなくなる（取り消し）。重い操作は直近5分以内のログイン（auth_time）が要る
   ・共有の合言葉（ADMIN_TOKEN、12文字以上）：前からの方法。ADMIN_REQUIRE_PERSONAL=1 にすると使えなくなる（本番で個人のログインが整ったら）
   ・間違いの総当たり止め：同じ接続元から共有の合言葉を1時間に8回まちがえると、その接続元だけ1時間止める（個人のログインは止めない＝ほかの人に管理者が締め出されない）
   ・どの道でも、管理者の操作は admin_log に「だれが・いつ・何を」だけ残す（本文・画像は残さない） */
async function adminAuth(req,env,db,ip,now,path){
  const A={ok:false,blocked:false,mfaNeeded:false,via:'',who:'',recent:false};
  const uids=String(env.ADMIN_UIDS||'').split(',').map(x=>x.trim()).filter(Boolean);
  const bearer=/^Bearer\s/i.test(req.headers.get('authorization')||'');
  if(uids.length&&bearer&&typeof authOf==='function'&&fbPid(env)){
    const me=await authOf(req,env);
    if(me&&uids.includes(me.uid)){
      /* 2段階認証は外せない（G06・2026/12/02：前は ADMIN_MFA_REQUIRED=0 で外せた。設定のまちがいで弱くならないように） */
      if(!me.mfa)A.mfaNeeded=true;
      else{A.ok=true;A.via='uid';A.who='uid:'+me.uid;A.recent=!!me.authTime&&(now/1000-me.authTime)<=300;return A}
    }
  }
  const adminTok=req.headers.get('x-admin-token')||'';
  if(env.ADMIN_REQUIRE_PERSONAL==='1'||(!adminTok&&!path.startsWith('/api/admin')))return A;
  const who=(await sha(ip+'|adm|'+(env.ADMIN_TOKEN||'')+'|'+(env.APP_TOKEN||''))).slice(0,24);
  await db.prepare(`CREATE TABLE IF NOT EXISTS sec_fail(who TEXT,at INTEGER)`).run();
  const f=await db.prepare(`SELECT COUNT(*) AS n FROM sec_fail WHERE who=? AND at>?`).bind(who,now-3600e3).first();
  if(f&&f.n>=8){A.blocked=true;return A}
  const good=!!env.ADMIN_TOKEN&&String(env.ADMIN_TOKEN).length>=12&&adminTok.length===String(env.ADMIN_TOKEN).length&&await sha(adminTok)===await sha(String(env.ADMIN_TOKEN));
  if(good){A.ok=true;A.via='legacy';A.who=who.slice(0,16);return A}
  if(adminTok){await db.prepare(`INSERT INTO sec_fail(who,at) VALUES(?,?)`).bind(who,now).run();
    if(Math.random()<.05)await db.prepare(`DELETE FROM sec_fail WHERE at<?`).bind(now-864e5).run()}
  return A;
}
async function admLog(db,A,now,action,target,detail){
  try{await tipsInit(db);await db.prepare(`INSERT INTO admin_log(at,action,target,detail,who) VALUES(?,?,?,?,?)`).bind(now,String(action).slice(0,60),target||0,String(detail||'').slice(0,200),A.who||'?').run()}catch(e){}
}

/* サーバーの版（G10）：build は worker/build.py が中身から作る印、api はこの版の API の段階（サイトの API_MIN 以上が要る） */
const WORKER_BUILD='__WORKER_BUILD__',WORKER_API=3;
async function api(req,env,u,ctx){
  const path=u.pathname.replace(/\/+$/,'');
  if(path==='/api/version'&&req.method==='GET')return J({build:WORKER_BUILD,api:WORKER_API,target:WORKER_TARGET});
  if(path===AI_ADMIN_PREVIEW_PATH&&!AI_ADMIN_PREVIEW_ORIGINS.has(req.headers.get('origin')))return AE(403,'origin_forbidden');
  if(!env.DB)return J({error:'掲示板はまだ準備中です。'},503);
  const db=env.DB;await dbInit(db);await socialInit(db);await mediaInit(db);
  const ip=req.headers.get('cf-connecting-ip')||'0.0.0.0',now=Date.now();
  /* 管理者の確かめ（G06）：画像（/m/）も同じ関数を通る。個人のログイン（ADMIN_UIDS＋2段階認証）か、共有の合言葉（ADMIN_TOKEN。ADMIN_REQUIRE_PERSONAL=1 なら使えない） */
  const A=await adminAuth(req,env,db,ip,now,path);
  let isAdmin=A.ok;
  if(path.startsWith('/api/admin')){
    if(A.blocked)return J({error:'管理用の合言葉を何度もまちがえたため、1時間止めています。'},429);
    if(A.mfaNeeded)return J({error:'管理者のログインには2段階認証が必要です。Firebase でこのアカウントの2段階認証を有効にして、入りなおしてください。',mfa:true},403);
    if(isAdmin){
      /* 重い操作（POST）は、個人のログインでは直近5分以内のログインのときだけ。共有の合言葉で通したことも記録に残る */
      if(req.method==='POST'&&A.via==='uid'&&!A.recent)return J({error:'重要な操作です。もう一度ログインしなおしてください。',reauth:true},401);
      if(req.method==='POST'&&env.ADMIN_REQUIRE_PERSONAL==='1'&&A.via!=='uid')return J({error:'個人の管理者ログインが必要です。'},401);
      if(req.method==='POST'&&!/^\/api\/admin\/tips/.test(path))await admLog(db,A,now,path.replace(/^\/api\/admin\//,''),0,'')}
  /* 管理者の操作（記事の集め直し・お知らせの確認など）で AI を呼ぶときも、1回の操作ごとに数える（G05） */
  if(isAdmin)env=aiCtx(env,'operator');
  }
  if(path===AI_ADMIN_PREVIEW_PATH)return aiAdminPreview(req,db,env,isAdmin);
  /* 画像は JSON ではなく中身そのものを受け取るので、先に分ける（media.js） */
  if(path==='/api/media'&&req.method==='POST')return mediaUpload(req,env,db,now);
  /* 運営の Tips の画像（管理用の合言葉だけ。tips.js） */
  if(path==='/api/admin/tips/media'&&req.method==='POST')return tipsMedia(req,env,db,now,isAdmin,ip);
  /* 選出画面のスクショから相手の6匹を読む（worker_src.js の oppReadApi） */
  if(path==='/api/opp-read'&&req.method==='POST')return oppReadApi(req,env,db,now);
  /* 対戦の振り返り（replay.js）：大きな JSON を自分で読むので、ここで分ける */
  {const r=await replayApi(req,env,db,path,now);if(r)return r}
  {const r=await usageApi(req,env,db,path,now);if(r)return r}
  {const r=await hitsApi(req,env,db,path,now,isAdmin);if(r)return r}
  {const r=await newsApi(req,env,db,path,now,isAdmin);if(r)return r}
  /* 送られてくる中身の大きさの上限（画像・振り返りは上で別に扱う）。大きすぎるものは読まずに断る */
  if(req.method==='POST'&&(+req.headers.get('content-length')||0)>262144)return J({error:'送信内容が大きすぎます。'},413);
  let body={};if(req.method==='POST'){const t=await req.text();if(t.length>262144)return J({error:'送信内容が大きすぎます。'},413);if(t){try{body=JSON.parse(t)}catch(e){return J({error:'送信内容を読めませんでした。'},400)}}}
  if(Math.random()<.02)ctx&&ctx.waitUntil(cleanup(db).then(()=>socialCleanup(db,env)).catch(()=>{}));
  let m;
  /* タイムライン・フォロー・通知（social.js） */
  /* ランキングbot（rankbot.js） */
  {const r=await rankApi(req,env,db,path,body,now,isAdmin);if(r)return r}
  /* 運営の Tips アカウント（tips.js） */
  {const r=await tipsApi(req,env,db,path,body,now,isAdmin,ip);if(r)return r}
  {const r=await officialApi(req,env,db,path,body,now,isAdmin,ip);if(r)return r}
  /* お問い合わせ・間違いの報告（contact.js） */
  {const r=await contactApi(req,env,db,path,body,now,isAdmin,ip);if(r)return r}
  {const r=await pushApi(req,env,db,path,body,now);if(r)return r}
  /* メッセージ（DM・グループ）と非公開アカウントの切りかえ（dm.js） */
  {const r=await dmApi(req,env,db,path,u,body,now,ip,ctx);if(r)return r}
  {const r=await socialApi(req,env,db,path,u,body,now,ip,ctx);if(r)return r}
  /* シーズンごとの上位パーティ（ladder.js） */
  {const r=await ladderApi(req,env,db,path,u,body,now,isAdmin);if(r)return r}
  /* 記事から事実だけを集めて照らし合わせる（collect.js） */
  {const r=await collectApi(req,env,db,path,body,now,isAdmin);if(r)return r}
  /* ログイン・ユーザー */
  {const r=await userApi(req,env,db,path,body,now);if(r)return r}
  /* 板の一覧 */
  if(path==='/api/boards')return J({boards:Object.entries(BOARDS).map(([k,n])=>({k,n}))});
  /* スレッド一覧 */
  if(path==='/api/threads'&&req.method==='GET'){
    const b=u.searchParams.get('board');if(!BOARDS[b])return J({error:'板が見つかりません。'},404);
    const r=await db.prepare(`SELECT id,title,created_at,last_at,count FROM threads WHERE board=? AND hidden=0 ORDER BY last_at DESC LIMIT 50`).bind(b).all();
    return J({threads:r.results});
  }
  /* スレッドを立てる */
  if(path==='/api/threads'&&req.method==='POST'){
    const b=body.board,title=clean(body.title,LIMIT.title),text=clean(body.body,LIMIT.body),name=clean(body.name,LIMIT.name)||'名無しのトレーナー';
    if(!BOARDS[b])return J({error:'板が見つかりません。'},404);
    if(title.length<2||text.length<2)return J({error:'タイトルと本文を入れてください。'},400);
    const ng=ngCheck(title,text,name)||await rateOk(db,ip);if(ng)return J({error:ng},400);
    const aid=await aidOf(ip,env);
    const t=await db.prepare(`INSERT INTO threads(board,title,created_at,last_at,count,aid,ip) VALUES(?,?,?,?,1,?,?) RETURNING id`).bind(b,title,now,now,aid,ip).first();
    await db.prepare(`INSERT INTO posts(thread_id,no,name,body,created_at,aid,ip) VALUES(?,1,?,?,?,?,?)`).bind(t.id,name,text,now,aid,ip).run();
    return J({ok:true,id:t.id});
  }
  /* スレッドを読む */
  if((m=path.match(/^\/api\/threads\/(\d+)$/))&&req.method==='GET'){
    const t=await db.prepare(`SELECT id,board,title,created_at,last_at,count FROM threads WHERE id=? AND hidden=0`).bind(+m[1]).first();
    if(!t)return J({error:'スレッドが見つかりません（削除された可能性があります）。'},404);
    const r=await db.prepare(`SELECT id,no,name,body,created_at,aid,hidden FROM posts WHERE thread_id=? ORDER BY no LIMIT 1000`).bind(t.id).all();
    return J({thread:t,posts:r.results.map(p=>p.hidden?{id:p.id,no:p.no,hidden:1}:p)});
  }
  /* 返信する */
  if((m=path.match(/^\/api\/threads\/(\d+)\/posts$/))&&req.method==='POST'){
    const tid=+m[1],text=clean(body.body,LIMIT.body),name=clean(body.name,LIMIT.name)||'名無しのトレーナー';
    if(text.length<1)return J({error:'本文を入れてください。'},400);
    const t=await db.prepare(`SELECT id,count FROM threads WHERE id=? AND hidden=0`).bind(tid).first();
    if(!t)return J({error:'スレッドが見つかりません。'},404);
    if(t.count>=1000)return J({error:'このスレッドは1000件に達しました。新しいスレッドを立ててください。'},400);
    const ng=ngCheck(text,name)||await rateOk(db,ip);if(ng)return J({error:ng},400);
    const aid=await aidOf(ip,env);
    await db.batch([
      db.prepare(`INSERT INTO posts(thread_id,no,name,body,created_at,aid,ip) VALUES(?,(SELECT COALESCE(MAX(no),0)+1 FROM posts WHERE thread_id=?),?,?,?,?,?)`).bind(tid,tid,name,text,now,aid,ip),
      db.prepare(`UPDATE threads SET count=count+1,last_at=? WHERE id=?`).bind(now,tid)
    ]);
    return J({ok:true});
  }
  /* 対戦募集の一覧 */
  if(path==='/api/lobby'&&req.method==='GET'){
    const r=await db.prepare(`SELECT id,fmt,rule,pass,comment,name,created_at,expires_at,aid FROM lobby WHERE hidden=0 AND expires_at>? ORDER BY created_at DESC LIMIT 60`).bind(now).all();
    return J({lobby:r.results});
  }
  /* 対戦募集を出す */
  if(path==='/api/lobby'&&req.method==='POST'){
    const fmt=body.fmt==='single'?'single':'double',rule=clean(body.rule,20)||'フリー',pass=clean(body.pass,16).replace(/[^0-9A-Za-z]/g,''),comment=clean(body.comment,LIMIT.comment),name=clean(body.name,LIMIT.name)||'名無しのトレーナー';
    const minutes=Math.max(10,Math.min(120,+body.minutes||30));
    if(!pass)return J({error:'ルームのあいことば（数字・英字）を入れてください。'},400);
    const ng=ngCheck(rule,comment,name)||await rateOk(db,ip);if(ng)return J({error:ng},400);
    const aid=await aidOf(ip,env);
    const r=await db.prepare(`INSERT INTO lobby(fmt,rule,pass,comment,name,created_at,expires_at,aid,ip) VALUES(?,?,?,?,?,?,?,?,?) RETURNING id`).bind(fmt,rule,pass,comment,name,now,now+minutes*60e3,aid,ip).first();
    return J({ok:true,id:r&&r.id});
  }
  /* 自分の募集をしめきる（同じIDのときだけ） */
  if((m=path.match(/^\/api\/lobby\/(\d+)\/close$/))&&req.method==='POST'){
    const aid=await aidOf(ip,env);
    const r=await db.prepare(`UPDATE lobby SET expires_at=? WHERE id=? AND (aid=? OR ?)`).bind(now,+m[1],aid,isAdmin?1:0).run();
    return J({ok:!!(r.meta&&r.meta.changes)});
  }
  /* 通報（3人分で自動的に非表示） */
  if(path==='/api/report'&&req.method==='POST'){
    const kind=['post','thread','lobby'].includes(body.kind)?body.kind:null,id=+body.id;
    if(!kind||!id)return J({error:'通報の内容を読めませんでした。'},400);
    const aid=await aidOf(ip,env);
    const reason=REASONS.includes(body.reason)?body.reason:'その他';
    await db.prepare(`INSERT OR IGNORE INTO reports(kind,target,reason,aid,created_at) VALUES(?,?,?,?,?)`).bind(kind,id,reason,aid,now).run();
    const c=await db.prepare(`SELECT COUNT(*) AS n FROM reports WHERE kind=? AND target=?`).bind(kind,id).first();
    if(c&&c.n>=3){const tb=kind==='post'?'posts':kind==='thread'?'threads':'lobby';await db.prepare(`UPDATE ${tb} SET hidden=1 WHERE id=?`).bind(id).run()}
    return J({ok:true});
  }
  /* 管理者：通報の一覧と削除 */
  if(path==='/api/reasons')return J({reasons:REASONS});
  if(path==='/api/admin/reports'&&req.method==='GET'){
    if(!isAdmin)return J({error:!env.ADMIN_TOKEN?'管理用の合言葉（ADMIN_TOKEN）がサーバーに設定されていません。':String(env.ADMIN_TOKEN).length<12?'サーバーの ADMIN_TOKEN を12文字以上にしてください。':'管理用の合言葉が違います。'},401);
    await dmInit(db); /* 通報されたメッセージの本文を読むため、表があることを確かめる */
    const r=await db.prepare(`SELECT r.kind,r.target,COUNT(*) AS n,MAX(r.created_at) AS last,GROUP_CONCAT(r.reason,' / ') AS reasons,
      CASE r.kind WHEN 'post' THEN (SELECT body FROM posts WHERE id=r.target) WHEN 'note' THEN (SELECT body FROM notes WHERE id=r.target) WHEN 'dm' THEN (SELECT '［通報されたメッセージ１件。本文は「本文を開く」で見られます（開くと記録が残ります）］' FROM dm_msgs WHERE id=r.target) WHEN 'thread' THEN (SELECT title FROM threads WHERE id=r.target) ELSE (SELECT COALESCE(comment,'')||'（あいことば '||pass||'）' FROM lobby WHERE id=r.target) END AS content,
      CASE r.kind WHEN 'post' THEN (SELECT hidden FROM posts WHERE id=r.target) WHEN 'note' THEN (SELECT hidden FROM notes WHERE id=r.target) WHEN 'thread' THEN (SELECT hidden FROM threads WHERE id=r.target) ELSE (SELECT hidden FROM lobby WHERE id=r.target) END AS hidden,
      CASE r.kind WHEN 'note' THEN (SELECT media FROM notes WHERE id=r.target) ELSE NULL END AS media,CASE r.kind WHEN 'note' THEN (SELECT media_hidden FROM notes WHERE id=r.target) ELSE 0 END AS media_hidden,
      CASE r.kind WHEN 'post' THEN (SELECT thread_id FROM posts WHERE id=r.target) WHEN 'thread' THEN r.target ELSE NULL END AS thread_id,
      CASE r.kind WHEN 'post' THEN (SELECT aid FROM posts WHERE id=r.target) WHEN 'note' THEN (SELECT '@'||u.handle FROM notes n JOIN users u ON u.uid=n.uid WHERE n.id=r.target) WHEN 'dm' THEN (SELECT '@'||u.handle FROM dm_msgs x JOIN users u ON u.uid=x.uid WHERE x.id=r.target) WHEN 'thread' THEN (SELECT aid FROM threads WHERE id=r.target) ELSE (SELECT aid FROM lobby WHERE id=r.target) END AS aid
      FROM reports r GROUP BY r.kind,r.target ORDER BY last DESC LIMIT 100`).all();
    return J({reports:r.results});
  }
  /* 通報されたメッセージの本文（G06）：通報が出ている1件だけ。ふつうのメッセージは、ここから読めない。開いたことは admin_log に残す（本文は残さない） */
  if(path==='/api/admin/reports/evidence'&&req.method==='GET'){
    if(!isAdmin)return J({error:'管理用の合言葉が違います。'},401);
    await dmInit(db);
    const id=+(u.searchParams.get('target')||0);
    const rep=id&&await db.prepare(`SELECT COUNT(*) AS n FROM reports WHERE kind='dm' AND target=?`).bind(id).first();
    if(!rep||!rep.n)return J({error:'通報されたメッセージが見つかりません。'},404);
    let m=await db.prepare(`SELECT x.id,x.conv_id,x.body,x.created_at,x.att,u.handle FROM dm_msgs x LEFT JOIN users u ON u.uid=x.uid WHERE x.id=?`).bind(id).first();
    /* 送った人が消していたら、通報のときに残した写し（90日）から（G03） */
    if(!m){await dmEvidenceInit(db);const e=await db.prepare(`SELECT msg_id AS id,conv_id,body,created_at,att,handle FROM dm_evidence WHERE msg_id=?`).bind(id).first();if(e)m={...e,kept:true}}
    if(!m)return J({error:'このメッセージはもう消えています。'},404);
    await admLog(db,A,now,'dm_evidence',id,'conv '+m.conv_id);
    return J({message:{id:m.id,body:m.body,created_at:m.created_at,from:'@'+(m.handle||'?'),att:!!m.att,...(m.kept?{kept:true}:{})}});
  }
  if(path==='/api/admin/recent'&&req.method==='GET'){
    if(!isAdmin)return J({error:!env.ADMIN_TOKEN?'管理用の合言葉（ADMIN_TOKEN）がサーバーに設定されていません。':String(env.ADMIN_TOKEN).length<12?'サーバーの ADMIN_TOKEN を12文字以上にしてください。':'管理用の合言葉が違います。'},401);
    const p=await db.prepare(`SELECT p.id,p.thread_id,p.no,p.name,p.body,p.created_at,p.aid,p.hidden,t.title FROM posts p LEFT JOIN threads t ON t.id=p.thread_id ORDER BY p.created_at DESC LIMIT 60`).all();
    const l=await db.prepare(`SELECT id,fmt,rule,pass,comment,name,created_at,expires_at,aid,hidden FROM lobby ORDER BY created_at DESC LIMIT 30`).all();
    const n=await db.prepare(`SELECT n.id,n.body,n.media,n.media_hidden,n.created_at,n.hidden,u.handle,u.name FROM notes n LEFT JOIN users u ON u.uid=n.uid ORDER BY n.id DESC LIMIT 60`).all();
    return J({posts:p.results,lobby:l.results,notes:n.results});
  }
  if(path==='/api/admin/dismiss'&&req.method==='POST'){
    if(!isAdmin)return J({error:!env.ADMIN_TOKEN?'管理用の合言葉（ADMIN_TOKEN）がサーバーに設定されていません。':String(env.ADMIN_TOKEN).length<12?'サーバーの ADMIN_TOKEN を12文字以上にしてください。':'管理用の合言葉が違います。'},401);
    await db.prepare(`DELETE FROM reports WHERE kind=? AND target=?`).bind(String(body.kind),+body.id).run();
    /* 通報を片づけたら、残した写しも消す（G03） */
    if(String(body.kind)==='dm'){try{await db.prepare(`DELETE FROM dm_evidence WHERE msg_id=?`).bind(+body.id).run()}catch(e){}}
    if(body.kind==='note')await db.prepare(`UPDATE notes SET media_hidden=0 WHERE id=?`).bind(+body.id).run();
    return J({ok:true});
  }
  if(path==='/api/admin/delete'&&req.method==='POST'){
    if(!isAdmin)return J({error:!env.ADMIN_TOKEN?'管理用の合言葉（ADMIN_TOKEN）がサーバーに設定されていません。':String(env.ADMIN_TOKEN).length<12?'サーバーの ADMIN_TOKEN を12文字以上にしてください。':'管理用の合言葉が違います。'},401);
    const kind=body.kind,id=+body.id,tb=kind==='post'?'posts':kind==='note'?'notes':kind==='thread'?'threads':kind==='lobby'?'lobby':null;
    if(!tb||!id)return J({error:'削除する対象を読めませんでした。'},400);
    await db.prepare(`UPDATE ${tb} SET hidden=? WHERE id=?`).bind(body.restore?0:1,id).run();
    /* 元に戻すときは、確認待ちにしていた画像も見せる */
    if(tb==='notes'&&body.restore)await db.prepare(`UPDATE notes SET media_hidden=0 WHERE id=?`).bind(id).run();
    return J({ok:true});
  }
  /* アカウントの停止（on:false で解除）。停止中の人の投稿・プロフィールは表示されず、書き込みもできない */
  if(path==='/api/admin/ban'&&req.method==='POST'){
    if(!isAdmin)return J({error:'管理用の合言葉が違います。'},401);
    const h=String(body.handle||'').replace(/^@/,'');
    const r=await db.prepare(`UPDATE users SET banned=? WHERE handle=? COLLATE NOCASE`).bind(body.on===false?0:1,h).run();
    if(!(r.meta&&r.meta.changes))return J({error:'そのユーザーIDの人が見つかりません。'},404);
    return J({ok:true,banned:body.on!==false});
  }
  if(path==='/api/admin/banned'&&req.method==='GET'){
    if(!isAdmin)return J({error:'管理用の合言葉が違います。'},401);
    const r=await db.prepare(`SELECT handle,name,updated_at FROM users WHERE banned=1 ORDER BY updated_at DESC LIMIT 200`).all();
    return J({users:r.results});
  }
  return J({error:'見つかりません。'},404);
}
