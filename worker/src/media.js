/* ===================== 画像つき投稿の画像 =====================
   ・保存先：Cloudflare R2（binding MEDIA）があればそこへ。なければ D1 の media 表の data 列（小さく縮めた画像だけなので当面は足りる）
   ・画像はサイト側で縮めて（長い辺1600px・WebP/JPEG）送る。縮めるときに撮影場所などの情報（EXIF）も消える
   ・サーバーでは中身の先頭を見て JPEG・PNG・WebP だけ受け付ける（拡張子や申告は信じない）
   ・流れ：POST /api/media（画像だけ・投稿前）→ 鍵（key）が返る → POST /api/notes に media:[key…] を付けて投稿
     投稿に付かなかった画像は1日で消す
   ・見せる：GET /m/鍵。投稿が非表示・画像が確認待ち（media_hidden）・停止中の人なら出さない（管理者は X-Admin-Token で見られる）
   ・見回り：画像つきの投稿は、通報1件で画像だけ隠して確認待ちにする（3件で投稿ごと非表示は今までどおり） */
const MEDIA_MAX=1.2e6,MEDIA_PER_NOTE=4,MEDIA_PER_DAY=30;
/* プロフィールの写真として使っている画像の note_id（投稿・シーズンの証拠と重ならない値） */
const AV_NOTE=-2000000000;
let MEDIA_READY=false;
async function mediaInit(db){
  if(MEDIA_READY)return;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS media(key TEXT PRIMARY KEY,uid TEXT NOT NULL,note_id INTEGER DEFAULT 0,ctype TEXT,size INTEGER,w INTEGER,h INTEGER,created_at INTEGER,store TEXT,data BLOB)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS media_note ON media(note_id)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS media_uid ON media(uid,created_at)`)
  ]);
  for(const c of ['media_hidden INTEGER DEFAULT 0']){try{await db.prepare(`ALTER TABLE notes ADD COLUMN ${c}`).run()}catch(e){}}
  MEDIA_READY=true;
}
/* 中身の先頭で画像の種類を見分ける */
function mediaSniff(b){
  if(b.length>3&&b[0]===0xFF&&b[1]===0xD8&&b[2]===0xFF)return'image/jpeg';
  if(b.length>8&&b[0]===0x89&&b[1]===0x50&&b[2]===0x4E&&b[3]===0x47)return'image/png';
  if(b.length>12&&b[0]===0x52&&b[1]===0x49&&b[2]===0x46&&b[3]===0x46&&b[8]===0x57&&b[9]===0x45&&b[10]===0x42&&b[11]===0x50)return'image/webp';
  return null;
}
const mediaKey=()=>[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join('');
/* 画像を受け取る（投稿の前に1枚ずつ） */
async function mediaUpload(req,env,db,now){
  await mediaInit(db);
  const me=fbPid(env)?await authOf(req,env):null;
  const row=me?await db.prepare(`SELECT uid,banned,agree_ver FROM users WHERE uid=?`).bind(me.uid).first():null;
  if(!me)return J({error:'ログインしてください。'},401);
  if(!row)return J({error:'先にプロフィールを作ってください。'},403);
  if(row.banned)return J({error:'このアカウントは利用を停止しています。'},403);
  if(!consentOk(row))return consentNeed();
  return mediaSave(req,env,db,row.uid,now);
}
/* 受け取った画像を確かめて保存する（2026/11/16：運営の Tips の画像〔tips.js〕も同じ決まりで受け取るため、利用者の画像の処理から分けた。中身は前と同じ）
   1日の枚数・大きさ・中身の種類（JPEG・PNG・WebP）をサーバーで確かめる。uid はその画像の持ち主（投稿に付けられるのはこの uid の投稿だけ） */
async function mediaSave(req,env,db,uid,now){
  await mediaInit(db);
  const row={uid};
  const c=await db.prepare(`SELECT COUNT(*) AS c FROM media WHERE uid=? AND created_at>?`).bind(row.uid,now-864e5).first();
  if(c&&c.c>=MEDIA_PER_DAY)return J({error:`1日に送れる画像（${MEDIA_PER_DAY}枚）を超えました。`},429);
  const len=+req.headers.get('content-length')||0;if(len>MEDIA_MAX)return J({error:'画像が大きすぎます。'},413);
  const buf=new Uint8Array(await req.arrayBuffer());
  if(buf.length>MEDIA_MAX)return J({error:'画像が大きすぎます。'},413);
  const ct=mediaSniff(buf);if(!ct)return J({error:'JPEG・PNG・WebP の画像だけ送れます。'},400);
  const u=new URL(req.url),w=Math.max(1,Math.min(10000,parseInt(u.searchParams.get('w'),10)||1)),h=Math.max(1,Math.min(10000,parseInt(u.searchParams.get('h'),10)||1));
  const key=mediaKey();
  if(env.MEDIA){await env.MEDIA.put(key,buf,{httpMetadata:{contentType:ct}});
    await db.prepare(`INSERT INTO media(key,uid,ctype,size,w,h,created_at,store) VALUES(?,?,?,?,?,?,?,'r2')`).bind(key,row.uid,ct,buf.length,w,h,now).run()}
  else await db.prepare(`INSERT INTO media(key,uid,ctype,size,w,h,created_at,store,data) VALUES(?,?,?,?,?,?,?,'d1',?)`).bind(key,row.uid,ct,buf.length,w,h,now,buf).run();
  return J({ok:true,key,w,h});
}
/* 投稿に画像を付ける：自分が送った・まだどこにも付いていない画像だけ。付けた画像の [{k,w,h}] を返す */
async function mediaAttach(db,uid,keys,noteId){
  keys=[...new Set((Array.isArray(keys)?keys:[]).map(String).filter(k=>/^[0-9a-f]{32}$/.test(k)))].slice(0,MEDIA_PER_NOTE);
  if(!keys.length)return[];
  const out=[];
  for(const k of keys){const r=await db.prepare(`SELECT key,w,h FROM media WHERE key=? AND uid=? AND note_id=0`).bind(k,uid).first();if(r)out.push({k:r.key,w:r.w,h:r.h})}
  if(noteId&&out.length)await db.batch(out.map(x=>db.prepare(`UPDATE media SET note_id=? WHERE key=?`).bind(noteId,x.k)));
  return out;
}
/* 画像を消す（投稿を消したとき・付かなかった画像の掃除・アカウント削除） */
async function mediaDrop(env,db,where,...args){
  const r=(await db.prepare(`SELECT key,store FROM media WHERE ${where}`).bind(...args).all()).results;
  if(!r.length)return;
  /* G02（2026/12/02）：R2 から消せなかった画像は、表の行を消す前に media_gone に残し、掃除（mediaGoneRetry）で消し直す。
     前は R2 の失敗を黙って無視し、行だけ消していた＝画像は見えなくなるが、保存先には残り続けた */
  const r2=r.filter(x=>x.store==='r2').map(x=>x.key);
  if(r2.length){let done=false;if(env&&env.MEDIA){try{await env.MEDIA.delete(r2);done=true}catch(e){}}
    if(!done){await mediaGoneInit(db);await db.batch(r2.map(k=>db.prepare(`INSERT OR IGNORE INTO media_gone(key,at) VALUES(?,?)`).bind(k,Date.now())))}}
  await db.batch(r.map(x=>db.prepare(`DELETE FROM media WHERE key=?`).bind(x.key)));
}
async function mediaGoneInit(db){await db.prepare(`CREATE TABLE IF NOT EXISTS media_gone(key TEXT PRIMARY KEY,at INTEGER)`).run()}
/* 消し損ねた R2 の画像を消し直す（毎日の掃除から。1回に100件まで） */
async function mediaGoneRetry(env,db){
  if(!env||!env.MEDIA)return 0;await mediaGoneInit(db);
  const ks=(await db.prepare(`SELECT key FROM media_gone ORDER BY at LIMIT 100`).all()).results.map(x=>x.key);
  if(!ks.length)return 0;
  try{await env.MEDIA.delete(ks)}catch(e){return 0}
  await db.batch(ks.map(k=>db.prepare(`DELETE FROM media_gone WHERE key=?`).bind(k)));return ks.length;
}
/* G01：非公開アカウントの画像を <img> のまま安全に見せる札（2026/12/02 作り直し）。
   札＝暗号化した「期限｜画像の鍵｜見ている人の uid」（AES-GCM）。①アドレスに uid がそのまま出ない ②その1枚の画像にしか使えない
   （ほかの画像に付けかえても通らない）③30分で切れる ④使うたびに、いまのフォロー・ブロック・停止を確かめ直す（フォローを外された・
   ブロックされたら、期限の前でも通らない）。鍵はサーバーだけが持つ（MEDIA_SIGN_KEY、なければ ADMIN_TOKEN から作る。どちらも無ければ閉じたまま） */
const MEDIA_TOKEN_MS=30*60*1e3;
const mB64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const mUnB64=s=>Uint8Array.from(atob(String(s).replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(String(s).length/4)*4,'=')),c=>c.charCodeAt(0));
async function mediaEncKey(env){
  const raw=env.MEDIA_SIGN_KEY||(env.ADMIN_TOKEN&&String(env.ADMIN_TOKEN).length>=12?'adm|'+env.ADMIN_TOKEN:'');
  if(!raw)return null;
  const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('media-token-v2|'+raw));
  return crypto.subtle.importKey('raw',h,{name:'AES-GCM'},false,['encrypt','decrypt']);
}
async function mediaToken(env,uid,nowMs,key){
  const k=await mediaEncKey(env);if(!k||!/^[0-9a-f]{32}$/.test(String(key||'')))return null;
  const iv=crypto.getRandomValues(new Uint8Array(12)),exp=Math.floor((nowMs+MEDIA_TOKEN_MS)/1000);
  const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},k,new TextEncoder().encode(exp+'|'+key+'|'+uid));
  const o=new Uint8Array(12+ct.byteLength);o.set(iv);o.set(new Uint8Array(ct),12);return mB64(o);
}
/* 札を確かめて、その画像を見ている人の uid を返す（期限切れ・書きかえ・ほかの画像・鍵なしは null） */
async function mediaTokenUid(env,t,nowMs,key){
  const k=await mediaEncKey(env);if(!k||typeof t!=='string'||!/^[A-Za-z0-9_-]{40,400}$/.test(t))return null;
  try{const b=mUnB64(t);const pt=new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},k,b.slice(12)));
    const m=pt.match(/^(\d{1,12})\|([0-9a-f]{32})\|(.{1,128})$/);if(!m)return null;
    if(+m[1]*1000<nowMs||m[2]!==key)return null;return m[3]}catch(e){return null}
}
/* 画像を見せる */
async function mediaGet(req,env,key){
  if(!env.DB||!/^[0-9a-f]{32}$/.test(key))return new Response('見つかりません',{status:404,headers:CORS});
  const db=env.DB;await mediaInit(db);await socialInit(db);
  /* G06：管理者の確かめは、管理用の API と同じ関数（同じ総当たり止め・個人のログイン）を通る */
  const A=await adminAuth(req,env,db,req.headers.get('cf-connecting-ip')||'0.0.0.0',Date.now(),'/m/');
  const isAdmin=A.ok;
  if(isAdmin)await admLog(db,A,Date.now(),'media_view',0,key.slice(0,8));
  /* 管理者は、投稿に付いていない画像（シーズンの結果の証拠のスクリーンショットなど）も見られる */
  const r=isAdmin?await db.prepare(`SELECT key,ctype,store,data,0 AS hidden,0 AS media_hidden,0 AS banned FROM media WHERE key=?`).bind(key).first()
    :await db.prepare(`SELECT m.key,m.ctype,m.store,m.data,n.hidden,n.media_hidden,u.banned,u.private AS priv,n.uid AS auid FROM media m JOIN notes n ON n.id=m.note_id JOIN users u ON u.uid=n.uid WHERE m.key=?`).bind(key).first()
      /* プロフィールの写真：いま使っている人が停止中でなければ見せる */
      ||await db.prepare(`SELECT m.key,m.ctype,m.store,m.data,0 AS hidden,0 AS media_hidden,u.banned FROM media m JOIN users u ON u.avatar=m.key AND u.uid=m.uid WHERE m.key=? AND m.note_id=${AV_NOTE}`).bind(key).first();
  if(!r||(!isAdmin&&(r.hidden||r.media_hidden||r.banned)))return new Response('見つかりません',{status:404,headers:{...CORS,'Cache-Control':'no-store'}});
  /* G01：非公開アカウントの投稿の画像は、本人と許可されたフォロワー（ブロックの関係がない人）だけ。
     見ている人は、署名つきの札（?t=）か、ログインの Authorization で確かめる。確かめられなければ「見つかりません」（あるかどうかも教えない） */
  const priv=!isAdmin&&r.priv;
  /* 公開の投稿の画像でも、ログインして見ている人（Authorization）が投稿した人とブロックの関係にあれば見せない（投稿の見え方と同じ）。
     ログインなしの <img> は、公開の投稿と同じくだれでも見られる（G01） */
  if(!priv&&!isAdmin&&r.auid&&fbPid(env)&&/^Bearer\s/i.test(req.headers.get('authorization')||'')){
    const me=await authOf(req,env);
    if(me&&me.uid!==r.auid){const b=await db.prepare(`SELECT 1 AS x FROM user_rel WHERE kind='block' AND ((uid=?1 AND target=?2) OR (uid=?2 AND target=?1)) LIMIT 1`).bind(me.uid,r.auid).first();
      if(b)return new Response('見つかりません',{status:404,headers:{...CORS,'Cache-Control':'no-store'}})}}
  if(priv){
    const nowMs=Date.now();
    let viewer=await mediaTokenUid(env,new URL(req.url).searchParams.get('t')||'',nowMs,key);
    if(!viewer&&fbPid(env)){const me=await authOf(req,env);if(me)viewer=me.uid}
    let okv=false;
    if(viewer){
      const vr=await db.prepare(`SELECT banned FROM users WHERE uid=?`).bind(viewer).first();
      if(vr&&!vr.banned){
        if(viewer===r.auid)okv=true;
        else{
          const f=await db.prepare(`SELECT 1 AS x FROM follows WHERE src=? AND dst=? AND ok=1`).bind(viewer,r.auid).first();
          const b=await db.prepare(`SELECT 1 AS x FROM user_rel WHERE kind='block' AND ((uid=?1 AND target=?2) OR (uid=?2 AND target=?1)) LIMIT 1`).bind(viewer,r.auid).first();
          okv=!!f&&!b;
        }
      }
    }
    if(!okv)return new Response('見つかりません',{status:404,headers:{...CORS,'Cache-Control':'no-store'}});
  }
  let body=null;
  if(r.store==='r2'&&env.MEDIA){const o=await env.MEDIA.get(key);if(o)body=o.body}
  else if(r.data!=null)body=r.data instanceof ArrayBuffer||ArrayBuffer.isView(r.data)?r.data:new Uint8Array(r.data);
  if(!body)return new Response('見つかりません',{status:404,headers:CORS});
  return new Response(body,{headers:{...CORS,'Content-Type':r.ctype,'X-Content-Type-Options':'nosniff','Cache-Control':isAdmin||priv?'private, no-store':'public, max-age=60','Vary':'Authorization','Content-Disposition':'inline'}});
}
