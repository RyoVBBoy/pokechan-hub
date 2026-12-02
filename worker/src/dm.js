/* ===================== メッセージ（1対1・グループ）と非公開アカウント（2026/11/11） =====================
   ・ログインしてプロフィールを作った人だけが使える。中身は本人たち（会話に入っている人）だけが読める
   ・1対1の会話は dm_convs.pair（2人の uid を並べた鍵）で1つにまとめる。最初の送信のときに作る
   ・相手が非公開アカウント（users.private=1）なら、許可されたフォロワー（follows.ok=1）か、
     相手がこちらをフォローしている（相互フォローを含む）ときだけ送れる。そうでなければ送信を断り、理由 DM_LOCKED を返す
   ・外部のSNS・連絡先（URL・ID・メール・電話番号）への誘導は送れない（dmOutside）。NGワードは掲示板と同じ ngCheck
   ・500文字まで、2秒に1件・1日300件。グループは20人まで・1日10個まで作れる */
const DM_MAX=500,DM_PAGE=50,DM_GROUP_MAX=20;
const DM_LOCKED='このユーザーは非公開アカウントのためメッセージを送信できません';
const DM_BOT='このアカウントにはメッセージを送れません（運営・お知らせのアカウントです）';
let DM_READY=false;
async function dmInit(db){
  if(DM_READY)return;
  await socialInit(db);
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS dm_convs(id INTEGER PRIMARY KEY AUTOINCREMENT,kind TEXT NOT NULL,pair TEXT UNIQUE,title TEXT,owner TEXT,created_at INTEGER,last_at INTEGER DEFAULT 0,last_body TEXT,last_uid TEXT)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS dm_members(conv_id INTEGER NOT NULL,uid TEXT NOT NULL,last_read INTEGER DEFAULT 0,joined_at INTEGER,PRIMARY KEY(conv_id,uid))`),
    db.prepare(`CREATE INDEX IF NOT EXISTS dm_members_uid ON dm_members(uid,conv_id)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS dm_msgs(id INTEGER PRIMARY KEY AUTOINCREMENT,conv_id INTEGER NOT NULL,uid TEXT NOT NULL,body TEXT,created_at INTEGER)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS dm_msgs_conv ON dm_msgs(conv_id,id)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS dm_msgs_rate ON dm_msgs(uid,created_at)`)
  ]);
  /* 送信の二重防止（2026/12/01 監査）：サイトが1回の送信ごとに作る番号 cid。返事が届かずにもう一度送っても、同じ番号なら前の1件を返す */
  try{await db.prepare(`ALTER TABLE dm_msgs ADD COLUMN cid TEXT`).run()}catch(e){}
  /* メッセージのリクエスト（2026/12/01）：1対1で、相手がこちらをフォローしていない最初の会話は、相手の側を ok=0（リクエスト）にする。
     前からの会話・グループは 1（そのまま）。返信するか「許可」で 1 に */
  try{await db.prepare(`ALTER TABLE dm_members ADD COLUMN ok INTEGER DEFAULT 1`).run()}catch(e){}
  /* 返信の引用（同じ会話のメッセージの番号）と、検索用にそろえた本文（全角半角・カタカナひらがな・大文字小文字） */
  try{await db.prepare(`ALTER TABLE dm_msgs ADD COLUMN reply_to INTEGER DEFAULT 0`).run()}catch(e){}
  try{await db.prepare(`ALTER TABLE dm_msgs ADD COLUMN bnorm TEXT`).run()}catch(e){}
  /* ゲームのデータの添付（social.js の attClean と同じ決まり） */
  try{await db.prepare(`ALTER TABLE dm_msgs ADD COLUMN att TEXT`).run()}catch(e){}
  await db.prepare(`CREATE UNIQUE INDEX IF NOT EXISTS dm_msgs_cid ON dm_msgs(uid,cid) WHERE cid IS NOT NULL`).run();
  /* 知らない人への最初のメッセージの1日の上限（G03）：会話の状態（許可・断り・削除）ではなく、送った試みそのものを残して数える。
     rk＝送った人と相手をまぜた短い印（相手の uid そのものは持たない）。同じ相手への送り直しは1件のまま。48時間より古いものは掃除する */
  await db.prepare(`CREATE TABLE IF NOT EXISTS dm_req_log(uid TEXT NOT NULL,rk TEXT NOT NULL,at INTEGER NOT NULL,PRIMARY KEY(uid,rk))`).run();
  DM_READY=true;
}
const DM_CID=/^[A-Za-z0-9_-]{8,40}$/;
/* 保存済みのメッセージから、会話の最後のメッセージ・未読・リクエストの状態を整える（何度流しても同じ結果）。前の送信が途中で止まっていたときの回復 */
async function dmFinalize(db,conv,uid,m){
  const preview=m.body?String(m.body).slice(0,80):'（ゲームのデータを送りました）';
  await db.batch([db.prepare(`UPDATE dm_members SET ok=1 WHERE conv_id=? AND uid=? AND COALESCE(ok,1)<>1`).bind(conv,uid),
    db.prepare(`UPDATE dm_members SET ok=0 WHERE conv_id=? AND uid<>? AND ok=-1 AND ?>COALESCE((SELECT MAX(created_at) FROM dm_msgs WHERE conv_id=? AND uid<>?),0)`).bind(conv,uid,m.created_at,conv,uid),
    db.prepare(`UPDATE dm_convs SET last_at=?,last_body=?,last_uid=? WHERE id=? AND last_at<=?`).bind(m.created_at,preview,uid,conv,m.created_at),
    db.prepare(`UPDATE dm_members SET last_read=MAX(COALESCE(last_read,0),?) WHERE conv_id=? AND uid=?`).bind(m.id,conv,uid)]);
}
/* 検索用にそろえる：NFKC（全角半角）・カタカナ→ひらがな・小文字。サイトの kfold と同じ考え方 */
const dmNorm=t=>String(t||'').normalize('NFKC').replace(/[\u30a1-\u30f6]/g,c=>String.fromCharCode(c.charCodeAt(0)-0x60)).toLowerCase();
/* 外部のSNS・連絡先への誘導を見つける。見つけたら理由の文、なければ null。
   すき間・記号を入れてごまかした書き方（d i s c o r d、ら い ん）も、詰めた文字列で調べる */
const DM_SNS=['discord','ディスコ','でぃすこ','twitter','ツイッター','ついったー','instagram','インスタ','いんすた','tiktok','ティックトック','てぃっくとっく',
  'facebook','フェイスブック','kakao','カカオ','telegram','テレグラム','wechat','skype','スカイプ','snapchat','bluesky','threads.net','ラインid','ラインやって','ライン交換','らいん','lineid','x.com','gmail','icloud','yahoo','メアド','メールアドレス','電話番号','でんわばんごう'];
function dmOutside(text){
  const s=String(text).normalize('NFKC').toLowerCase();
  const z=s.replace(/[\s​-‍⁠﻿・･\-‐_*'"`|\/\\()（）「」【】]+/g,'');
  if(/https?:|www\.|:\/\/|[a-z0-9-]+\.(com|net|org|jp|gg|me|io|app|co|ly|tv|xyz|link|cc|be|info|biz|to|dev|page|site)\b/.test(s))return '外部のURL（リンク）は送れません。';
  if(/[a-z0-9._%+-]+@[a-z0-9-]+\.[a-z.]{2,}/.test(s))return 'メールアドレスは送れません。';
  if(DM_SNS.some(w=>z.includes(w))||/(^|[^a-z])line([^a-z]|$)/.test(s)||/(^|[^a-z])(dc|ig|insta|tw)\s*[:：]/.test(s))return '外部のSNS・連絡先の名前やIDは送れません。';
  if(/@[a-z0-9_.]{2,}/.test(s)||/(^|[^a-z])id\s*[:：は=]/.test(s))return 'IDは送れません。';
  if(/0\d{9,10}/.test(s.replace(/[\s\-‐ー()（）]/g,'')))return '電話番号は送れません。';
  return null;
}
/* from が to（users の行）にメッセージを送れるか。送れなければ理由の文 */
const DM_FOLLOWING='このユーザーは、自分がフォローしている人からのメッセージだけを受け取る設定にしています。';
async function dmBlock(db,fromUid,to){
  if(!to||to.banned)return 'ユーザーが見つかりません。';
  if(to.uid===fromUid)return '自分にはメッセージを送れません。';
  /* 運営・お知らせなどの bot のアカウント（2026/11/16）：だれも読まないので送れない */
  if(String(to.uid||'').startsWith('bot:'))return DM_BOT;
  /* ブロック（どちら向きでも、social.js の user_rel） */
  if(await relBlocked(db,fromUid,to.uid))return REL_BLOCKED;
  if(to.private){
    const r=await db.prepare(`SELECT 1 AS x FROM follows WHERE ((src=?1 AND dst=?2) OR (src=?2 AND dst=?1)) AND ok=1 LIMIT 1`).bind(fromUid,to.uid).first();
    if(!r)return DM_LOCKED}
  /* メッセージの設定（2026/11/11）：「自分がフォローしている人だけ」なら、相手からフォローされている人だけ送れる */
  if(to.dm_from==='following'){
    const r=await db.prepare(`SELECT 1 AS x FROM follows WHERE src=? AND dst=? AND ok=1`).bind(to.uid,fromUid).first();
    if(!r)return DM_FOLLOWING}
  return null;
}
/* off＝「運営」の札（social.js の OFFX と同じ決め方） */
const dmUser=x=>({handle:x.handle,name:x.name,av:x.avatar||null,private:!!x.private,...(x.uid==='bot:tips'||x.off?{off:true}:{})});
/* ブロックとメッセージ（2026/12/01 依頼主の決定）：グループのメンバーはそのまま残し、ブロックの関係にある人のメッセージは本文を送らない。
   hid='mine'＝自分がブロックした人のメッセージ（本人が「表示する」を押せば GET /api/dm/:conv/msg/:id で読める・通報できる）
   hid='theirs'＝自分をブロックした人のメッセージ（読めない。相手の気持ちを守る）。1対1の会話も同じ */
const dmMsgOut=(x,me,rel)=>{const h=x.uid!==me&&rel?rel.get(x.uid):null;
  /* 引用：引用したメッセージの先頭60字と名前。引用先がブロックの関係にある人のものなら本文を出さない */
  const qh=x.reply_to&&x.q_uid&&x.q_uid!==me&&rel?rel.get(x.q_uid):null;
  const quote=!h&&x.reply_to?(x.q_uid?{id:x.reply_to,name:x.q_uid===me?'あなた':(x.q_name||''),body:qh?'':String(x.q_body||'').slice(0,60),...(qh?{hid:true}:{})}:{id:x.reply_to,gone:true}):null;
  return {id:x.id,body:h?'':x.body,created_at:x.created_at,mine:x.uid===me,...(h?{hid:h}:{}),...(!h&&x.att?{att:attOut(x.att)}:{}),...(quote?{quote}:{}),user:x.handle?{handle:x.handle,name:x.name,av:x.avatar||null}:null}};
/* me から見たブロックの関係：uid→'mine'|'theirs'（自分がブロックしていれば mine を優先） */
async function dmRel(db,me){
  const r=(await db.prepare(`SELECT uid,target FROM user_rel WHERE kind='block' AND (uid=?1 OR target=?1)`).bind(me).all()).results;
  const m=new Map();for(const x of r){if(x.uid===me)m.set(x.target,'mine');else if(!m.has(x.uid))m.set(x.uid,'theirs')}
  return m;
}
/* 読んでいない数・一覧の最後のメッセージに、ブロックの関係にある人のメッセージを入れない */
const DM_NOREL=(col)=>`NOT EXISTS(SELECT 1 FROM user_rel br WHERE br.kind='block' AND ((br.uid=?1 AND br.target=${col}) OR (br.uid=${col} AND br.target=?1)))`;
async function dmMsgs(db,conv,me,u){
  const after=parseInt(u.searchParams.get('after')||'',10)||0,before=parseInt(u.searchParams.get('before')||'',10)||9e15;
  const r=after?await db.prepare(`SELECT m.id,m.uid,m.body,m.created_at,m.att,m.reply_to,s.handle,s.name,s.avatar,q.uid AS q_uid,q.body AS q_body,qs.name AS q_name FROM dm_msgs m LEFT JOIN users s ON s.uid=m.uid LEFT JOIN dm_msgs q ON q.id=m.reply_to AND q.conv_id=m.conv_id LEFT JOIN users qs ON qs.uid=q.uid WHERE m.conv_id=? AND m.id>? ORDER BY m.id LIMIT ${DM_PAGE}`).bind(conv,after).all()
    :await db.prepare(`SELECT m.id,m.uid,m.body,m.created_at,m.att,m.reply_to,s.handle,s.name,s.avatar,q.uid AS q_uid,q.body AS q_body,qs.name AS q_name FROM dm_msgs m LEFT JOIN users s ON s.uid=m.uid LEFT JOIN dm_msgs q ON q.id=m.reply_to AND q.conv_id=m.conv_id LEFT JOIN users qs ON qs.uid=q.uid WHERE m.conv_id=? AND m.id<? ORDER BY m.id DESC LIMIT ${DM_PAGE}`).bind(conv,before).all();
  const l=after?r.results:r.results.reverse();
  const rel=await dmRel(db,me);
  return{msgs:l.map(x=>dmMsgOut(x,me,rel)),more:!after&&r.results.length===DM_PAGE};
}
async function dmRead(db,conv,me){
  await db.prepare(`UPDATE dm_members SET last_read=(SELECT COALESCE(MAX(id),0) FROM dm_msgs WHERE conv_id=?1) WHERE conv_id=?1 AND uid=?2`).bind(conv,me).run();
}
async function dmEvidenceInit(db){await db.prepare(`CREATE TABLE IF NOT EXISTS dm_evidence(msg_id INTEGER PRIMARY KEY,conv_id INTEGER,body TEXT,att INTEGER,handle TEXT,created_at INTEGER,kept_at INTEGER)`).run()}
async function dmApi(req,env,db,path,u,body,now,ip,ctx){
  if(!/^\/api\/(dm(\/|$)|me\/(private|dmfrom|dmreceipts|pushpreview)$)/.test(path))return null;
  if(!fbPid(env))return J({error:'ログイン機能は準備中です。'},503);
  const later=p=>{if(ctx&&ctx.waitUntil)ctx.waitUntil(p);else return p};
  const me=await authOf(req,env);
  if(!me)return J({error:'ログインしてください。'},401);
  await dmInit(db);
  const meRow=await db.prepare(`SELECT uid,handle,name,banned,private,agree_ver,COALESCE(dm_receipts,0) AS dm_receipts FROM users WHERE uid=?`).bind(me.uid).first();
  if(!meRow)return J({error:'先にプロフィールを作ってください。'},403);
  if(meRow.banned)return J({error:'このアカウントは利用を停止しています。'},403);
  /* 書きこむ操作（送る・作る）は、新しい版への同意が要る（読むことは止めない） */
  if(req.method==='POST'&&!consentOk(meRow))return consentNeed();
  const uid=meRow.uid;let m;

  /* 非公開アカウントの切りかえ {on}。公開に戻すと、待っていたリクエストはすべて許可する */
  /* メッセージを受け取る相手の設定（2026/11/11 依頼主）：all＝だれでも（非公開アカウントの決まりは別に効く）／following＝自分がフォローしている人だけ */
  if(path==='/api/me/dmfrom'&&req.method==='POST'){
    const v=body.v==='following'?'following':'all';
    await db.prepare(`UPDATE users SET dm_from=?,updated_at=? WHERE uid=?`).bind(v,now,uid).run();
    return J({ok:true,dm_from:v});
  }
  /* 既読を見せる {on}（2026/12/01）。自分が off なら相手の既読も見えない（お互いさま） */
  if(path==='/api/me/dmreceipts'&&req.method==='POST'){
    const on=body.on===true;
    await db.prepare(`UPDATE users SET dm_receipts=?,updated_at=? WHERE uid=?`).bind(on?1:0,now,uid).run();
    return J({ok:true,dm_receipts:on});
  }
  /* スマホの通知にメッセージの中身を出す {on} */
  if(path==='/api/me/pushpreview'&&req.method==='POST'){
    const on=body.on!==false;
    await db.prepare(`UPDATE users SET push_preview=?,push_preview_set=1,updated_at=? WHERE uid=?`).bind(on?1:0,now,uid).run();
    return J({ok:true,push_preview:on});
  }
  /* メッセージを探す ?q=言葉&from=ID&since=ミリ秒&until=ミリ秒（自分が入っている会話だけ。ブロックの関係にある人のメッセージは出さない。新しい順30件） */
  if(path==='/api/dm/search'&&req.method==='GET'){
    const q=String(u.searchParams.get('q')||'').trim().slice(0,40),fh=String(u.searchParams.get('from')||'').replace(/^@/,'');
    const since=parseInt(u.searchParams.get('since')||'',10)||0,until=parseInt(u.searchParams.get('until')||'',10)||9e15,before=parseInt(u.searchParams.get('before')||'',10)||9e15;
    if(!q&&!fh)return J({results:[],next:null});
    let fu=null;if(fh){if(!/^[A-Za-z0-9_]{3,15}$/.test(fh))return J({results:[],next:null});fu=await db.prepare(`SELECT uid FROM users WHERE handle=? COLLATE NOCASE`).bind(fh).first();if(!fu)return J({results:[],next:null})}
    const r=(await db.prepare(`SELECT x.id,x.conv_id,x.uid,x.body,x.created_at,c.kind,c.title,s.handle,s.name,s.avatar,
        (SELECT o.handle FROM dm_members om JOIN users o ON o.uid=om.uid WHERE om.conv_id=c.id AND om.uid<>?1 LIMIT 1) AS other
      FROM dm_msgs x JOIN dm_members mm ON mm.conv_id=x.conv_id AND mm.uid=?1 JOIN dm_convs c ON c.id=x.conv_id LEFT JOIN users s ON s.uid=x.uid
      WHERE x.id<?2 AND x.created_at>=?3 AND x.created_at<?4 AND (?5='' OR instr(COALESCE(x.bnorm,lower(x.body)),?7)>0 OR instr(lower(x.body),lower(?5))>0) AND (?6='' OR x.uid=?6) AND ${DM_NOREL('x.uid')}
      ORDER BY x.id DESC LIMIT 30`).bind(uid,before,since,until,q,fu?fu.uid:'',dmNorm(q)).all()).results;
    return J({results:r.map(x=>({id:x.id,conv:x.conv_id,kind:x.kind,title:x.title||'',with:x.kind==='dm'?x.other:null,body:x.body,created_at:x.created_at,mine:x.uid===uid,
      user:x.handle?{handle:x.handle,name:x.name,av:x.avatar||null}:null})),next:r.length===30?r[29].id:null});
  }
  if(path==='/api/me/private'&&req.method==='POST'){
    const on=!!body.on;
    const st=[db.prepare(`UPDATE users SET private=?,updated_at=? WHERE uid=?`).bind(on?1:0,now,uid)];
    if(!on)st.push(db.prepare(`UPDATE follows SET ok=1 WHERE dst=? AND ok=0`).bind(uid),db.prepare(`UPDATE notifs SET kind='follow' WHERE uid=? AND kind='freq'`).bind(uid));
    await db.batch(st);
    return J({ok:true,private:on});
  }
  /* 会話の一覧 ?kind=dm（個人）／group（グループ） */
  if(path==='/api/dm'&&req.method==='GET'){
    const kk=u.searchParams.get('kind'),kind=kk==='group'?'group':'dm',reqs=kk==='req';
    const r=(await db.prepare(`SELECT c.id,c.kind,c.title,c.last_at,c.last_body,c.last_uid,
      (SELECT COUNT(*) FROM dm_msgs x WHERE x.conv_id=c.id AND x.id>m.last_read AND x.uid<>?1 AND ${DM_NOREL('x.uid')}) AS unread,
      CASE WHEN c.last_uid IS NOT NULL AND c.last_uid<>?1 AND NOT ${DM_NOREL('c.last_uid')} THEN 1 ELSE 0 END AS last_hid,
      (SELECT COUNT(*) FROM dm_members y WHERE y.conv_id=c.id) AS n
      FROM dm_members m JOIN dm_convs c ON c.id=m.conv_id WHERE m.uid=?1 AND c.kind=?2 AND c.last_at>0 AND COALESCE(m.ok,1)=?3 ORDER BY c.last_at DESC LIMIT 100`).bind(uid,kind,reqs?0:1).all()).results;
    const mem=r.length?(await db.prepare(`SELECT m.conv_id,s.handle,s.name,s.avatar,s.private,s.uid,COALESCE(s.off,0) AS off FROM dm_members m JOIN users s ON s.uid=m.uid AND s.banned=0
      WHERE m.conv_id IN (SELECT conv_id FROM dm_members WHERE uid=?1) AND m.uid<>?1`).bind(uid).all()).results:[];
    const by={};for(const x of mem)(by[x.conv_id]=by[x.conv_id]||[]).push(dmUser(x));
    const out=r.map(c=>({id:c.id,kind:c.kind,title:c.title||'',n:c.n,last_at:c.last_at,last:c.last_hid?'（ブロックの関係にある人のメッセージ）':c.last_body||'',last_mine:c.last_uid===uid,unread:Math.min(c.unread,99),members:(by[c.id]||[]).slice(0,5)}))
      .filter(c=>c.kind==='group'||c.members.length);
    const rq=await db.prepare(`SELECT COUNT(*) AS c FROM dm_members m JOIN dm_convs c ON c.id=m.conv_id AND c.last_at>0 WHERE m.uid=? AND COALESCE(m.ok,1)=0`).bind(uid).first();
    return J({convs:out,requests:rq?rq.c:0});
  }
  /* 読んでいない数（下のメニューの印） */
  if(path==='/api/dm/unread'&&req.method==='GET'){
    const r=await db.prepare(`SELECT COUNT(*) AS c FROM dm_members m JOIN dm_msgs x ON x.conv_id=m.conv_id AND x.id>m.last_read AND x.uid<>?1 WHERE m.uid=?1 AND COALESCE(m.ok,1)=1 AND ${DM_NOREL('x.uid')}`).bind(uid).first();
    return J({unread:r?Math.min(r.c,99):0});
  }
  /* 1対1の会話を開く：相手・送れるか（理由）・やりとり */
  if((m=path.match(/^\/api\/dm\/with\/([A-Za-z0-9_]{3,15})$/))&&req.method==='GET'){
    const t=await db.prepare(`SELECT uid,handle,name,avatar,private,dm_from,banned,COALESCE(off,0) AS off FROM users WHERE handle=? COLLATE NOCASE`).bind(m[1]).first();
    if(!t||t.banned)return J({error:'ユーザーが見つかりません。'},404);
    if(t.uid===uid)return J({error:'自分にはメッセージを送れません。'},400);
    const reason=await dmBlock(db,uid,t);
    const c=await db.prepare(`SELECT id FROM dm_convs WHERE pair=?`).bind([uid,t.uid].sort().join('|')).first();
    let msgs={msgs:[],more:false};
    if(c){msgs=await dmMsgs(db,c.id,uid,u);await dmRead(db,c.id,uid)}
    /* 既読：2人とも「既読を見せる」にしていて、ブロックの関係にないときだけ、相手がどこまで読んだか */
    let seen=null;
    if(c&&meRow.dm_receipts){const o=await db.prepare(`SELECT m.last_read,s.dm_receipts FROM dm_members m JOIN users s ON s.uid=m.uid WHERE m.conv_id=? AND m.uid=?`).bind(c.id,t.uid).first();
      if(o&&o.dm_receipts&&!await relBlocked(db,uid,t.uid))seen=o.last_read||0}
    const mr=c&&await db.prepare(`SELECT COALESCE(ok,1) AS ok FROM dm_members WHERE conv_id=? AND uid=?`).bind(c.id,uid).first();
    return J({user:dmUser(t),conv:c?c.id:null,can:!reason,reason:reason||null,...msgs,...(seen!==null?{seen}:{}),...(mr&&mr.ok!==1?{request:true}:{})});
  }
  /* グループの会話を開く */
  if((m=path.match(/^\/api\/dm\/(\d+)$/))&&req.method==='GET'){
    const c=await db.prepare(`SELECT c.id,c.kind,c.title,c.owner FROM dm_convs c JOIN dm_members m ON m.conv_id=c.id AND m.uid=? WHERE c.id=?`).bind(uid,+m[1]).first();
    if(!c)return J({error:'この会話は見つかりません。'},404);
    const mem=(await db.prepare(`SELECT s.handle,s.name,s.avatar,s.private,s.uid,COALESCE(s.off,0) AS off FROM dm_members m JOIN users s ON s.uid=m.uid AND s.banned=0 WHERE m.conv_id=? ORDER BY m.joined_at`).bind(c.id).all()).results;
    const msgs=await dmMsgs(db,c.id,uid,u);
    if(!u.searchParams.get('after')||msgs.msgs.length)await dmRead(db,c.id,uid);
    return J({conv:{id:c.id,kind:c.kind,title:c.title||'',owner:c.owner===uid,members:mem.filter(x=>x.uid!==uid).map(dmUser)},can:true,reason:null,...msgs});
  }
  /* 送る {to:相手のID} か {conv:会話の番号}、{body} */
  if(path==='/api/dm/send'&&req.method==='POST'){
    const text=clean(body.body,DM_MAX*2+2);
    attTestGame(env);const ac=attClean(body.att);if(!ac.ok)return J({error:'添付の形が正しくありません。'},400);
    if(!text&&!ac.att)return J({error:'メッセージを入れてください。'},400);
    if([...text].length>DM_MAX)return J({error:`メッセージは${DM_MAX}文字までです。`},400);
    const cid=DM_CID.test(String(body.cid||''))?String(body.cid):null;
    /* 送り直しの番号は、まず記録だけ読む。送れる相手か確かめたあとで、同じ会話・同じ中身のときだけ前の1件を返す（G03） */
    let conv=0,others=[],url;
    if(body.to){
      const t=await db.prepare(`SELECT uid,handle,name,private,dm_from,banned FROM users WHERE handle=? COLLATE NOCASE`).bind(String(body.to)).first();
      const why=await dmBlock(db,uid,t);if(why)return J({error:why,locked:why===DM_LOCKED,limited:why===DM_FOLLOWING},why===DM_LOCKED||why===DM_FOLLOWING||why===DM_BOT||why===REL_BLOCKED?403:t?400:404);
      others=[t.uid];url='#/messages/'+meRow.handle;
      const pair=[uid,t.uid].sort().join('|');
      const c=await db.prepare(`SELECT id FROM dm_convs WHERE pair=?`).bind(pair).first();
      conv=c?c.id:0;
    }else{
      conv=parseInt(body.conv,10)||0;
      const c=conv&&await db.prepare(`SELECT c.kind FROM dm_convs c JOIN dm_members m ON m.conv_id=c.id AND m.uid=? WHERE c.id=?`).bind(uid,conv).first();
      if(!c)return J({error:'この会話は見つかりません。'},404);
      others=(await db.prepare(`SELECT m.uid FROM dm_members m JOIN users s ON s.uid=m.uid AND s.banned=0 WHERE m.conv_id=? AND m.uid<>?`).bind(conv,uid).all()).results.map(x=>x.uid);
      /* 1対1の会話を番号で送るときも、相手が非公開になっていないか確かめる */
      if(c.kind==='dm'){const t=others[0]&&await db.prepare(`SELECT uid,handle,name,private,dm_from,banned FROM users WHERE uid=?`).bind(others[0]).first();
        const why=await dmBlock(db,uid,t);if(why)return J({error:why,locked:why===DM_LOCKED,limited:why===DM_FOLLOWING},403);url='#/messages/'+meRow.handle}
      else url='#/messages/g/'+conv;
    }
    /* 送り直し（同じ送り主・同じ番号）：会話と中身が前と同じなら安全な送り直し。違えば番号の使い回しとして断る。
       前の送信が途中で止まっていても、ここで会話の最後のメッセージ・未読などを整える（同じ送りを何度流しても結果は同じ） */
    if(cid){
      const d0=await db.prepare(`SELECT id,conv_id,body,created_at,att FROM dm_msgs WHERE uid=? AND cid=?`).bind(uid,cid).first();
      if(d0){
        const sameConv=conv&&d0.conv_id===conv,sameBody=(d0.body||'')===text&&(d0.att||null)===(ac.att?JSON.stringify(ac.att):null);
        if(!sameConv||!sameBody)return J({error:'この送信番号はすでに別のメッセージで使われています。もう一度送ってください。',cid_reused:true},409);
        await dmFinalize(db,conv,uid,d0);
        return J({ok:true,dup:true,conv:d0.conv_id,msg:{id:d0.id,body:d0.body,created_at:d0.created_at,mine:true,user:{handle:meRow.handle,name:meRow.name,av:null}}});
      }
    }
    const ng=text&&(dmOutside(text)||ngCheck(text));if(ng)return J({error:ng,outside:true},400);
    /* 引用：同じ会話のメッセージだけ */
    let rto=parseInt(body.reply_to,10)||0;
    if(rto){const q=conv&&await db.prepare(`SELECT id FROM dm_msgs WHERE id=? AND conv_id=?`).bind(rto,conv).first();if(!q)return J({error:'引用するメッセージが見つかりません。'},400)}
    /* 2秒に1件・1日300件（G03・2026/12/02）：前は「数える→あとで保存」で、同時に送ると数える段を全部が通った（D1 互換の環境で25件同時に3件通った）。
       いまは送る前に、1つの文で「前の送信から2秒たっていて、この24時間の数が300未満」のときだけ送信の枠を取る（dm_rate）。
       1日の数は、24時間より前に始まった数えを捨てて数え直す（d0＝数えはじめ） */
    const gap=env.DM_RATE_MS!=null&&env.DM_RATE_MS!==''?+env.DM_RATE_MS:2e3;
    await db.prepare(`CREATE TABLE IF NOT EXISTS dm_rate(uid TEXT PRIMARY KEY,at INTEGER,d0 INTEGER,n INTEGER)`).run();
    const slot=await db.prepare(`INSERT INTO dm_rate(uid,at,d0,n) VALUES(?1,?2,?2,1) ON CONFLICT(uid) DO UPDATE SET at=?2,d0=CASE WHEN dm_rate.d0<=?2-86400000 THEN ?2 ELSE dm_rate.d0 END,n=CASE WHEN dm_rate.d0<=?2-86400000 THEN 1 ELSE dm_rate.n+1 END WHERE dm_rate.at<=?2-?3 AND (dm_rate.d0<=?2-86400000 OR dm_rate.n<300)`).bind(uid,now,gap).run();
    if(!(slot.meta&&slot.meta.changes)){const q=await db.prepare(`SELECT at,d0,n FROM dm_rate WHERE uid=?`).bind(uid).first();
      if(q&&q.d0>now-864e5&&q.n>=300)return J({error:'1日に送れる数（300件）を超えました。'},429);
      return J({error:'少し時間をあけて送ってください。'},429)}
    /* 保存は1つの取引（会話・メンバー・メッセージ・最後のメッセージ・未読・リクエストの状態）。途中で止まっても半端な状態は残らない。
       新しい会話は、断ったときに空の会話を残さないよう、確かめがすべて済んだあとで同じ取引の中で作る */
    const preview=text?text.slice(0,80):'（ゲームのデータを送りました）';
    const stm=[];let C,cArgs=[];
    if(!conv){
      const pair=[uid,others[0]].sort().join('|');
      /* 相手がこちらをフォローしていなければ、相手の側はリクエスト（ok=0） */
      /* 非公開アカウントは、許可したフォロワーかフォローしている人からしか届かないので、許可したフォロワーもリクエストにしない */
      const fw=await db.prepare(`SELECT 1 AS x FROM follows WHERE (src=?1 AND dst=?2 AND ok=1) OR (src=?2 AND dst=?1 AND ok=1 AND EXISTS(SELECT 1 FROM users WHERE uid=?1 AND private=1)) LIMIT 1`).bind(others[0],uid).first();
      /* 知らない人への最初のメッセージ（リクエスト）は1日20人まで。フォローし合っている人は数えない。
         上限は、送った試みの記録で数える（相手が許可・断り・削除をしても戻らない）。確かめと記録は1つの命令なので、同時に送っても20人を超えない。
         同じ相手への送り直しは数えなおさない */
      if(!fw){
        const rk=(await sha('dmreq|'+pair+'|'+uid)).slice(0,24),cut=now-864e5;
        const q=await db.prepare(`INSERT INTO dm_req_log(uid,rk,at) SELECT ?1,?2,?3 WHERE (SELECT COUNT(*) FROM dm_req_log WHERE uid=?1 AND at>?4 AND rk<>?2)<20
          ON CONFLICT(uid,rk) DO UPDATE SET at=CASE WHEN dm_req_log.at>?4 THEN dm_req_log.at ELSE excluded.at END`).bind(uid,rk,now,cut).run();
        if(!q.meta||!q.meta.changes)return J({error:'知らない人への最初のメッセージは、1日20人までです。'},429)}
      stm.push(db.prepare(`INSERT OR IGNORE INTO dm_convs(kind,pair,owner,created_at,last_at) VALUES('dm',?,?,?,0)`).bind(pair,uid,now),
        db.prepare(`INSERT OR IGNORE INTO dm_members(conv_id,uid,last_read,joined_at,ok) SELECT id,?,0,?,1 FROM dm_convs WHERE pair=?`).bind(uid,now,pair),
        db.prepare(`INSERT OR IGNORE INTO dm_members(conv_id,uid,last_read,joined_at,ok) SELECT id,?,0,?,? FROM dm_convs WHERE pair=?`).bind(others[0],now,fw?1:0,pair));
      C='(SELECT id FROM dm_convs WHERE pair=?)';cArgs=[pair];
    }else{C='?';cArgs=[conv]}
    stm.push(db.prepare(`INSERT OR IGNORE INTO dm_msgs(conv_id,uid,body,created_at,cid,att,reply_to,bnorm) SELECT ${C},?,?,?,?,?,?,? `).bind(...cArgs,uid,text,now,cid,ac.att?JSON.stringify(ac.att):null,rto,dmNorm(text)),
      /* 自分が返事をしたら、自分の側のリクエストは許可したことにする。消したリクエストの相手からまた届いたら、リクエストに戻す */
      db.prepare(`UPDATE dm_members SET ok=1 WHERE conv_id=${C} AND uid=? AND COALESCE(ok,1)<>1`).bind(...cArgs,uid),
      db.prepare(`UPDATE dm_members SET ok=0 WHERE conv_id=${C} AND uid<>? AND ok=-1`).bind(...cArgs,uid),
      db.prepare(`UPDATE dm_convs SET last_at=?,last_body=?,last_uid=? WHERE id=${C} AND last_at<=?`).bind(now,preview,uid,...cArgs,now),
      db.prepare(`UPDATE dm_members SET last_read=MAX(COALESCE(last_read,0),COALESCE((SELECT MAX(id) FROM dm_msgs WHERE conv_id=${C} AND uid=?),0)) WHERE conv_id=${C} AND uid=?`).bind(...cArgs,uid,...cArgs,uid));
    await db.batch(stm);
    const r=await db.prepare(`SELECT id,conv_id FROM dm_msgs WHERE uid=? AND created_at=? AND ${cid?'cid=?':'cid IS NULL AND ?'} ORDER BY id DESC LIMIT 1`).bind(uid,now,cid||1).first();
    if(!r){const d0=cid&&await db.prepare(`SELECT id,conv_id,body,created_at,att FROM dm_msgs WHERE uid=? AND cid=?`).bind(uid,cid).first();
      if(d0&&d0.conv_id===(conv||d0.conv_id)&&(d0.body||'')===text){await dmFinalize(db,d0.conv_id,uid,d0);return J({ok:true,dup:true,conv:d0.conv_id,msg:{id:d0.id,body:d0.body,created_at:d0.created_at,mine:true,user:{handle:meRow.handle,name:meRow.name,av:null}}})}
      return J({error:'送信できませんでした。もう一度お試しください。'},500)}
    if(!conv)conv=r.conv_id;
    /* 通知は同じ会話で10分に1回まで（中身は先頭だけ） */
    for(const o of others){
      /* ブロック（どちら向きでも）・ミュートしている人には知らせない */
      if(await relBlocked(db,uid,o)||await relQuiet(db,o,uid))continue;
      /* 受け取る人が「通知に中身を出さない」にしていれば、名前と本文を出さない（ロック画面で見えるため） */
      const pv=await db.prepare(`SELECT CASE WHEN COALESCE(u.push_preview_set,0)=1 AND COALESCE(u.push_preview,1)<>0 THEN 1 ELSE 0 END AS p,COALESCE(m.ok,1) AS ok FROM users u LEFT JOIN dm_members m ON m.uid=u.uid AND m.conv_id=? WHERE u.uid=?`).bind(conv,o).first();
      /* リクエスト（知らない人からの最初のメッセージ）は、名前も本文も出さない */
      if(pv&&pv.ok===0){await later(pushTo(db,o,{title:'メッセージのリクエストが届きました',body:'',url:'#/messages',tag:'dmreq'},'dmreq:'+conv));continue}
      if(pv&&pv.p===0){await later(pushTo(db,o,{title:'メッセージが届きました',body:'',url,tag:'dm-'+conv},'dm:'+conv+':'+Math.floor(now/6e5)));continue}
      await later(pushTo(db,o,{title:`${meRow.name}さんからメッセージ`,body:text?text.slice(0,60):'ゲームのデータが届きました',url,tag:'dm-'+conv},'dm:'+conv+':'+Math.floor(now/6e5)))}
    return J({ok:true,conv,msg:{id:r.id,body:text,created_at:now,mine:true,...(ac.att?{att:ac.att}:{}),user:{handle:meRow.handle,name:meRow.name,av:null}}});
  }
  /* グループを作る {title, handles:[…]}（相手ごとに、送れる相手か確かめる） */
  if(path==='/api/dm/group'&&req.method==='POST'){
    const title=clean(body.title,30);
    if(!title)return J({error:'グループの名前を入れてください。'},400);
    const ng=dmOutside(title)||ngCheck(title);if(ng)return J({error:ng},400);
    const hs=[...new Set((Array.isArray(body.handles)?body.handles:[]).map(x=>String(x).toLowerCase()))].filter(x=>/^[a-z0-9_]{3,15}$/.test(x));
    if(hs.length<1)return J({error:'メンバーを1人以上選んでください。'},400);
    if(hs.length>DM_GROUP_MAX-1)return J({error:`グループは${DM_GROUP_MAX}人までです。`},400);
    const mk=await db.prepare(`SELECT COUNT(*) AS c FROM dm_convs WHERE owner=? AND kind='group' AND created_at>?`).bind(uid,now-864e5).first();
    if(mk&&mk.c>=10)return J({error:'1日に作れるグループは10個までです。'},429);
    const mem=[];
    for(const h of hs){const t=await db.prepare(`SELECT uid,handle,name,private,dm_from,banned FROM users WHERE handle=? COLLATE NOCASE`).bind(h).first();
      const why=await dmBlock(db,uid,t);if(why)return J({error:(t?`@${t.handle}：`:'')+why,locked:why===DM_LOCKED},why===DM_LOCKED||why===DM_BOT||why===REL_BLOCKED?403:400);mem.push(t.uid)}
    const c=await db.prepare(`INSERT INTO dm_convs(kind,title,owner,created_at,last_at,last_body,last_uid) VALUES('group',?,?,?,?,?,?) RETURNING id`).bind(title,uid,now,now,'グループを作りました',uid).first();
    await db.batch([uid,...mem].map(x=>db.prepare(`INSERT OR IGNORE INTO dm_members(conv_id,uid,last_read,joined_at) VALUES(?,?,0,?)`).bind(c.id,x,now)));
    for(const o of mem)if(!await relQuiet(db,o,uid))await later(pushTo(db,o,{title:`${meRow.name}さんがグループ「${title}」に追加しました`,body:'',url:'#/messages/g/'+c.id,tag:'dm-'+c.id},'dmg:'+c.id));
    return J({ok:true,conv:c.id});
  }
  /* ブロックした人のメッセージを1件だけ表示する（本人が押したとき）。自分をブロックした人のメッセージは読めない */
  if((m=path.match(/^\/api\/dm\/(\d+)\/msg\/(\d+)$/))&&req.method==='GET'){
    const x=await db.prepare(`SELECT x.id,x.uid,x.body,x.created_at FROM dm_msgs x JOIN dm_members mm ON mm.conv_id=x.conv_id AND mm.uid=? WHERE x.conv_id=? AND x.id=?`).bind(uid,+m[1],+m[2]).first();
    if(!x)return J({error:'メッセージが見つかりません。'},404);
    if(x.uid!==uid&&await db.prepare(`SELECT 1 AS y FROM user_rel WHERE uid=? AND target=? AND kind='block'`).bind(x.uid,uid).first())return J({error:'このメッセージは表示できません。'},403);
    return J({msg:{id:x.id,body:x.body,created_at:x.created_at}});
  }
  /* メッセージを通報する（会話のメンバーだけ・自分のメッセージは不可）。運営者が管理画面の「通報」で本文を確かめる */
  if((m=path.match(/^\/api\/dm\/(\d+)\/msg\/(\d+)\/report$/))&&req.method==='POST'){
    const x=await db.prepare(`SELECT x.id,x.uid FROM dm_msgs x JOIN dm_members mm ON mm.conv_id=x.conv_id AND mm.uid=? WHERE x.conv_id=? AND x.id=?`).bind(uid,+m[1],+m[2]).first();
    if(!x)return J({error:'メッセージが見つかりません。'},404);
    if(x.uid===uid)return J({error:'自分のメッセージは通報できません。'},400);
    const reason=REASONS.includes(body.reason)?body.reason:'その他',rid='u'+(await sha('dm|'+uid)).slice(0,15);
    await db.prepare(`INSERT OR IGNORE INTO reports(kind,target,reason,aid,created_at) VALUES('dm',?,?,?,?)`).bind(x.id,reason,rid,now).run();
    /* 通報されたメッセージは、送った人がメッセージやアカウントを消しても、運営者が確かめられるよう90日だけ写しを残す（G03・2026/12/02）。
       写すのは通報された1件の本文・送った人の ID（@）・時刻だけ。90日で消す（socialCleanup）。プライバシーポリシーに書いた */
    await dmEvidenceInit(db);
    await db.prepare(`INSERT OR IGNORE INTO dm_evidence(msg_id,conv_id,body,att,handle,created_at,kept_at) SELECT x.id,x.conv_id,x.body,CASE WHEN x.att IS NULL THEN 0 ELSE 1 END,u.handle,x.created_at,? FROM dm_msgs x LEFT JOIN users u ON u.uid=x.uid WHERE x.id=?`).bind(now,x.id).run();
    return J({ok:true});
  }
  /* リクエストを許可する／消す（自分の側だけ。相手には知らせない） */
  if((m=path.match(/^\/api\/dm\/(\d+)\/(accept|decline)$/))&&req.method==='POST'){
    const r=await db.prepare(`SELECT conv_id FROM dm_members WHERE conv_id=? AND uid=? AND COALESCE(ok,1)=0`).bind(+m[1],uid).first();
    if(!r)return J({error:'このリクエストはもうありません。'},404);
    if(m[2]==='accept')await db.prepare(`UPDATE dm_members SET ok=1 WHERE conv_id=? AND uid=?`).bind(+m[1],uid).run();
    /* 消す＝一覧から外す（ok=-1）。また送られてきたらリクエストに戻る（自分のところで黙って消えないように） */
    else await db.prepare(`UPDATE dm_members SET ok=-1,last_read=(SELECT COALESCE(MAX(id),0) FROM dm_msgs WHERE conv_id=?1) WHERE conv_id=?1 AND uid=?2`).bind(+m[1],uid).run();
    return J({ok:true});
  }
  /* 既読にする */
  if((m=path.match(/^\/api\/dm\/(\d+)\/read$/))&&req.method==='POST'){await dmRead(db,+m[1],uid);return J({ok:true})}
  /* グループを抜ける（だれもいなくなったら会話ごと消す） */
  if((m=path.match(/^\/api\/dm\/(\d+)\/leave$/))&&req.method==='POST'){
    const c=await db.prepare(`SELECT c.id FROM dm_convs c JOIN dm_members m ON m.conv_id=c.id AND m.uid=? WHERE c.id=? AND c.kind='group'`).bind(uid,+m[1]).first();
    if(!c)return J({error:'この会話は見つかりません。'},404);
    await db.prepare(`DELETE FROM dm_members WHERE conv_id=? AND uid=?`).bind(c.id,uid).run();
    const left=await db.prepare(`SELECT COUNT(*) AS c FROM dm_members WHERE conv_id=?`).bind(c.id).first();
    if(!left||!left.c)await db.batch([db.prepare(`DELETE FROM dm_msgs WHERE conv_id=?`).bind(c.id),db.prepare(`DELETE FROM dm_convs WHERE id=?`).bind(c.id)]);
    return J({ok:true});
  }
  return J({error:'見つかりません。'},404);
}
/* アカウントを消すとき：1対1の会話は相手の分も含めて消し、グループからは抜けて、その人のメッセージを消す */
async function dmDeleteUser(db,uid){
  await dmInit(db);
  const pairs=(await db.prepare(`SELECT c.id FROM dm_convs c JOIN dm_members m ON m.conv_id=c.id AND m.uid=? WHERE c.kind='dm'`).bind(uid).all()).results.map(x=>x.id);
  const st=[];
  for(const id of pairs)st.push(db.prepare(`DELETE FROM dm_msgs WHERE conv_id=?`).bind(id),db.prepare(`DELETE FROM dm_members WHERE conv_id=?`).bind(id),db.prepare(`DELETE FROM dm_convs WHERE id=?`).bind(id));
  st.push(db.prepare(`DELETE FROM dm_msgs WHERE uid=?`).bind(uid),db.prepare(`DELETE FROM dm_members WHERE uid=?`).bind(uid));
  await db.batch(st);
  await db.prepare(`DELETE FROM dm_convs WHERE kind='group' AND id NOT IN (SELECT conv_id FROM dm_members)`).run();
}
