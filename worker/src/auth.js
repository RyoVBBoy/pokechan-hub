/* ===================== ログイン（Firebase Authentication） =====================
   サイト・アプリから届く IDトークン（Authorization: Bearer ...）を、Google の公開鍵で確かめる。
   パスワードなどはこのサーバーでは一切扱わない。FIREBASE_PROJECT_ID が未設定ならログイン機能は止まる。 */
const FB_PID='__FIREBASE_PROJECT_ID__';   /* config/public.json の projectId（組み立て時に入る） */
const fbPid=env=>PREVIEW?FB_PID:(env.FIREBASE_PROJECT_ID||FB_PID);   /* 試し公開は組み立てた試し用の Firebase だけ（変数で本番の projectId に変えられない） */
let JWKS=null,JWKS_AT=0;
const b64u=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0));
async function authKeys(){
  if(JWKS&&Date.now()-JWKS_AT<3600e3)return JWKS;
  const r=await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
  if(!r.ok)throw new Error('ログインの確認用の鍵を取得できませんでした');
  JWKS=(await r.json()).keys||[];JWKS_AT=Date.now();return JWKS;
}
async function verifyIdToken(tok,env){
  const pid=fbPid(env);if(!pid||!tok)return null;
  const parts=String(tok).split('.');if(parts.length!==3)return null;
  const [h,p,s]=parts;let hd,pl;
  try{hd=JSON.parse(new TextDecoder().decode(b64u(h)));pl=JSON.parse(new TextDecoder().decode(b64u(p)))}catch(e){return null}
  if(hd.alg!=='RS256'||!hd.kid)return null;
  const now=Math.floor(Date.now()/1000);
  if(pl.aud!==pid||pl.iss!=='https://securetoken.google.com/'+pid||typeof pl.sub!=='string'||!pl.sub||pl.sub.length>128)return null;
  /* 運営・お知らせなどの bot のアカウント（uid が bot: で始まる）には、ログインでなれない（2026/11/16 見直し）。
     Google・メールのログインでは uid は Firebase が決め、bot: にはならないが、もし作られても bot のアカウントを乗っ取れないようにここで断る */
  if(pl.sub.startsWith('bot:'))return null;
  if(!(pl.exp>now-30)||pl.iat>now+300||(pl.auth_time&&pl.auth_time>now+300))return null;
  const k=(await authKeys()).find(x=>x.kid===hd.kid);if(!k)return null;
  const key=await crypto.subtle.importKey('jwk',{kty:k.kty,n:k.n,e:k.e,alg:'RS256',ext:true},{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
  const ok=await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,b64u(s),new TextEncoder().encode(h+'.'+p));
  if(!ok)return null;
  return{uid:pl.sub,email:pl.email||null,emailVerified:!!pl.email_verified,provider:(pl.firebase&&pl.firebase.sign_in_provider)||'',mfa:!!(pl.firebase&&pl.firebase.sign_in_second_factor),authTime:+pl.auth_time||0};
}
async function authOf(req,env){
  const a=req.headers.get('authorization')||'';const m=a.match(/^Bearer\s+(.+)$/i);
  if(!m)return null;
  try{return await verifyIdToken(m[1].trim(),env)}catch(e){return null}
}
/* ユーザーID（@の後ろ）：半角英数字と_の3〜15文字。運営や公式と紛らわしいものは使えない */
const HANDLE_RE=/^[A-Za-z0-9_]{3,15}$/;
const HANDLE_NG=['admin','administrator','root','system','support','official','pokemon','nintendo','gamefreak','creatures','pokechan','pokechanhub','staff','unei','moderator','null','undefined','me','api','account'];
function handleError(h){
  if(!HANDLE_RE.test(h))return 'ユーザーIDは半角英数字と _ の3〜15文字にしてください。';
  const l=h.toLowerCase();if(HANDLE_NG.some(x=>l===x||l.startsWith('official')||l.includes('pokemon')||l.includes('nintendo')))return 'このユーザーIDは使えません。';
  /* 運営の「Game Kid/s Tips」（@gamekids_tips）と紛らわしい ID（2026/11/16） */
  if(offLike(l)||l==='tips')return 'このユーザーIDは使えません。';
  return null;
}
const CARD_GAMES=['pokechamp'];
/* ゲームごとの公開範囲（IA A5・A19）。実際の範囲は、アカウントの設定とくらべて狭いほう */
const GAME_VIS=['inherit','public','followers','only_me'];
const gameVisOf=v=>GAME_VIS.includes(v)?v:'inherit';
const gameEff=(vis,priv)=>vis==='only_me'?'only_me':(vis==='followers'||priv)?'followers':'public';
/* 運営のアカウント（Game Kid/s・「運営」の札）と紛らわしい名前・ID か（2026/11/16、同日見直し）。
   ならし方：NFKC（全角→半角）・小文字・見えない文字（ゼロ幅など）を消す・形の似たキリル文字/ギリシャ文字をローマ字に・よくある数字の置きかえ（1→i 0→o 3→e 4→a 5→s 9→g）・
   ひらがな→カタカナ・小さいカナ→大きいカナ・記号とすき間を消す。そのうえで「gamekid」「ゲームキッズ」を探す */
const OFF_CONF={'а':'a','е':'e','о':'o','і':'i','ӏ':'i','к':'k','м':'m','ԁ':'d','ѕ':'s','ɡ':'g','ց':'g','α':'a','ε':'e','ο':'o','ι':'i','κ':'k','μ':'m','ѵ':'v','ʂ':'s'};
function offNorm(t){
  let x=String(t||'').normalize('NFKC').toLowerCase().replace(/[​-‏⁠-⁤﻿︀-️­͏᠎]/g,'');
  x=[...x].map(c=>OFF_CONF[c]||c).join('');
  x=x.replace(/[1!|]/g,'i').replace(/0/g,'o').replace(/3/g,'e').replace(/4/g,'a').replace(/5/g,'s').replace(/9/g,'g');
  x=x.replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+0x60)).replace(/[ァィゥェォッャュョヮ]/g,c=>({'ァ':'ア','ィ':'イ','ゥ':'ウ','ェ':'エ','ォ':'オ','ッ':'ツ','ャ':'ヤ','ュ':'ユ','ョ':'ヨ','ヮ':'ワ'})[c]);
  return x.replace(/[\s\-_.・･\/\\'"`’＿＝=+*~～()（）「」『』【】\[\]{}<>、,。:：;；!?！？♪☆★♡]+/g,'');
}
function offLike(t){const x=offNorm(t);return /gamek[il]d|ゲ[ーｰ-]?ムキ[ツ]?ズ/.test(x)}
/* 表示名の決まり（2026/11/16 見直し：前は「運営」「公式」を含む名前をすべて止めていて、「大会運営のたろう」「公式戦が好き」なども使えなかった）。
   止めるのは ①Game Kid/s と紛らわしい名前 ②名前そのものが運営・公式を名のるもの（運営／公式／運営アカウント／公式チーム／サイト運営 など。ならしたあとで全体が一致）
   ③【公式】［運営］のように括弧で運営・公式の札のように見せるもの ④Tips と運営・公式を組み合わせたもの */
const OFF_ROLE=/^(?:当?サイト|ゲームキツズ)?(?:運営|公式)(?:運営|公式)?(?:アカウント|チーム|スタツフ|事務局|担当|者|部|垢|bot|ボツト|tips|チツプス)?$/;
function nameError(n){
  const raw=String(n||'').normalize('NFKC'),x=offNorm(raw);
  const bad=offLike(raw)||OFF_ROLE.test(x)||/[【\[［(（「『<〈《]\s*(?:運営|公式)\s*[】\]］)）」』>〉》]/.test(raw)||(/tips|チツプス/.test(x)&&/運営|公式/.test(x));
  return bad?'この表示名は使えません（Game Kid/s の運営・公式のアカウントと紛らわしいため）。':null;
}
const pubUser=u=>u&&{handle:u.handle,name:u.name,bio:u.bio||'',av:u.avatar||null,created_at:u.created_at,private:!!u.private};
/* 本人にだけ返す項目（メッセージの設定） */
const meUser=u=>u&&{...pubUser(u),need_consent:!consentOk(u),legal_ver:LEGAL_VER,dm_from:u.dm_from==='following'?'following':'all',dm_receipts:!!u.dm_receipts,push_preview:u.push_preview_set===1&&u.push_preview!==0};
/* user_data の1つの列を、読んで・合わせて・前と変わっていなければ書く（2026/12/01 監査：同時の保存で片方が消えないように）。
   merge(前の中身の文字列) → {txt} か {error}。ほかの保存とぶつかったら読み直して5回までやり直す */
async function udMerge(db,uid,col,merge){
  for(let i=0;i<5;i++){
    const r=await db.prepare(`SELECT ${col} AS v FROM user_data WHERE uid=?`).bind(uid).first();
    const m=merge(r?r.v:null);if(m.error)return m;
    const w=r?await db.prepare(`UPDATE user_data SET ${col}=? WHERE uid=? AND ${col} IS ?`).bind(m.txt,uid,r.v).run()
      :await db.prepare(`INSERT OR IGNORE INTO user_data(uid,${col},updated_at) VALUES(?,?,0)`).bind(uid,m.txt).run();
    if(w.meta&&w.meta.changes)return m;
  }
  return{error:'ほかの端末の保存と重なりました。もう一度お試しください。',status:409};
}
/* 利用規約・プライバシーポリシーの版（G10）。中身を変えたら日付を進める（サイトの 30-legal.js の LEGAL_VER と同じ値。tests/consent.mjs で一致を確かめる） */
const LEGAL_VER='2026-12-02';
const consentOk=row=>!row||String(row.uid||'').startsWith('bot:')||row.agree_ver===LEGAL_VER;
const consentNeed=()=>J({error:'利用規約・プライバシーポリシーが新しくなりました。アカウントの画面で内容を確かめて、同意してください。',consent:true,ver:LEGAL_VER},403);
async function acctDelInit(db){await db.prepare(`CREATE TABLE IF NOT EXISTS acct_del(uid TEXT PRIMARY KEY,started INTEGER,done INTEGER DEFAULT 0)`).run()}
async function acctDelRun(db,env,uid){
  await socialDeleteUser(db,uid,env);
  await db.prepare(`DELETE FROM user_data WHERE uid=?`).bind(uid).run();
  await pushInit(db);await db.prepare(`DELETE FROM push_subs WHERE uid=?`).bind(uid).run();
  await db.prepare(`DELETE FROM users WHERE uid=?`).bind(uid).run();
  if(typeof aiForgetUser==='function'&&env.AI_DB){try{await Promise.race([aiForgetUser(env,uid),new Promise(r=>setTimeout(r,3000))])}catch(e){}}
}
/* 削除の途中で止まった人がまたアクセスしたら、先に削除を終わらせる。終わっていれば deleted を返す（Firebase 側のアカウントが残っている場合の案内用） */
async function acctDelCheck(db,env,uid){
  await acctDelInit(db);const r=await db.prepare(`SELECT done FROM acct_del WHERE uid=?`).bind(uid).first();
  if(!r)return null;
  if(!r.done){await acctDelRun(db,env,uid);await db.prepare(`UPDATE acct_del SET done=1 WHERE uid=?`).bind(uid).run()}
  return 'deleted';
}
async function acctDelResume(db,env){
  await acctDelInit(db);
  const rs=(await db.prepare(`SELECT uid FROM acct_del WHERE done=0 AND started<? LIMIT 5`).bind(Date.now()-10*60e3).all()).results;
  for(const r of rs){try{await acctDelRun(db,env,r.uid);await db.prepare(`UPDATE acct_del SET done=1 WHERE uid=?`).bind(r.uid).run()}catch(e){}}
  /* 終わった記録は30日で消す（同じ人がまた使いはじめても困らないように） */
  await db.prepare(`DELETE FROM acct_del WHERE done=1 AND started<?`).bind(Date.now()-30*864e5).run();
}
async function userApi(req,env,db,path,body,now){
  /* 公開プロフィール（/api/u/…）は social.js */
  if(!path.startsWith('/api/me'))return null;
  if(!fbPid(env))return J({error:'ログイン機能は準備中です。'},503);
  const me=await authOf(req,env);
  if(!me)return J({error:'ログインし直してください。'},401);
  const del=await acctDelCheck(db,env,me.uid);
  const row=await db.prepare(`SELECT * FROM users WHERE uid=?`).bind(me.uid).first();
  /* 削除を終えた人（Firebase 側のアカウントだけ残った）が、もう一度プロフィールを作るときは、削除の記録を外す */
  if(del&&!row&&path==='/api/me'&&req.method==='POST')await db.prepare(`DELETE FROM acct_del WHERE uid=?`).bind(me.uid).run();
  if(row&&row.banned)return J({error:'このアカウントは利用を停止しています。'},403);
  /* 自分の情報 */
  if(path==='/api/me'&&req.method==='GET')return J({user:row?meUser(row):null,email:me.email,provider:me.provider,...(del&&!row?{deleted:true}:{})});
  /* プロフィールの作成・変更 */
  if(path==='/api/me'&&req.method==='POST'){
    const handle=String(body.handle||'').trim(),name=clean(body.name,20),bio=clean(body.bio,160);
    const he=handleError(handle);if(he)return J({error:he},400);
    if(name.length<1)return J({error:'表示名を入れてください。'},400);
    /* 運営・公式と紛らわしい表示名（2026/11/16）。前から使っている名前を変えないまま保存するときは止めない（自己紹介だけ直す人を困らせない） */
    const nmE=nameError(name);if(nmE&&!(row&&row.name===name))return J({error:nmE},400);
    const ng=ngCheck(handle,name,bio);if(ng)return J({error:ng},400);
    if(!row&&!body.agree)return J({error:'利用規約とプライバシーポリシーへの同意が必要です。'},400);
    const dup=await db.prepare(`SELECT uid FROM users WHERE handle=? COLLATE NOCASE`).bind(handle).first();
    if(dup&&dup.uid!==me.uid)return J({error:'このユーザーIDはすでに使われています。'},409);
    if(row)await db.prepare(`UPDATE users SET handle=?,name=?,bio=?,updated_at=? WHERE uid=?`).bind(handle,name,bio,now,me.uid).run();
    else{await socialInit(db);await db.prepare(`INSERT INTO users(uid,handle,name,bio,created_at,updated_at,agreed_at,agree_ver) VALUES(?,?,?,?,?,?,?,?)`).bind(me.uid,handle,name,bio,now,now,now,LEGAL_VER).run()}
    if(row&&body.agree)await db.prepare(`UPDATE users SET agreed_at=?,agree_ver=? WHERE uid=?`).bind(now,LEGAL_VER,me.uid).run();
    const u=await db.prepare(`SELECT * FROM users WHERE uid=?`).bind(me.uid).first();
    return J({ok:true,user:meUser(u)});
  }
  /* 新しい版の利用規約・プライバシーポリシーに同意する（G10）。サイトが見せた版 ver が、いまの版と同じときだけ */
  if(path==='/api/me/consent'&&req.method==='POST'){
    if(!row)return J({error:'先にプロフィールを作ってください。'},403);
    if(String(body.ver||'')!==LEGAL_VER)return J({error:'利用規約が更新されました。ページを読み直してから同意してください。',ver:LEGAL_VER},409);
    await socialInit(db);await db.prepare(`UPDATE users SET agreed_at=?,agree_ver=? WHERE uid=?`).bind(now,LEGAL_VER,me.uid).run();
    const u=await db.prepare(`SELECT * FROM users WHERE uid=?`).bind(me.uid).first();return J({ok:true,user:meUser(u)});
  }
  /* トレーナーカード（2026/11/05）：相棒のポケモンと看板パーティ（6匹まで・名前20文字）をプロフィールに出す */
  if(path==='/api/me/card'&&req.method==='POST'){
    if(!row)return J({error:'先にプロフィールを作ってください。'},400);
    const okNo=x=>Number.isInteger(x)&&x>0&&x<20000;
    const partner=body.partner==null?null:+body.partner;
    if(partner!=null&&!okNo(partner))return J({error:'相棒のポケモンが正しくありません。'},400);
    let sc=null;
    if(body.showcase){const s=body.showcase,tt=Array.isArray(s.t)?s.t.map(Number):[];
      if(!tt.length||tt.length>6||!tt.every(okNo))return J({error:'看板パーティが正しくありません。'},400);
      const n=clean(s.n||'',20);const ng=n&&ngCheck('x',n,'');if(ng)return J({error:ng},400);
      sc=JSON.stringify({n,t:tt})}
    /* ゲームごと（2026/11/18）：いま受け付けるのはポケモンチャンピオンズだけ（ゲームを増やすときにここへ足す） */
    const game=body.game==null?'pokechamp':String(body.game);
    if(!CARD_GAMES.includes(game))return J({error:'このゲームのカードはまだ作れません。'},400);
    if(body.vis!=null&&!GAME_VIS.includes(body.vis))return J({error:'公開範囲が正しくありません。'},400);
    const vis=body.vis!=null?body.vis:null;
    /* card:true＝本人が「ゲームカードを作る／保存する」を押した。いちど作ったカードは、相棒などを直しても作ったまま（ここでは外さない） */
    const card=body.card===true?1:0;
    await db.prepare(`INSERT INTO game_profiles(uid,game,partner,showcase,vis,card,updated_at) VALUES(?,?,?,?,COALESCE(?,'inherit'),?,?) ON CONFLICT(uid,game) DO UPDATE SET partner=excluded.partner,showcase=excluded.showcase,vis=COALESCE(?,game_profiles.vis),card=MAX(COALESCE(game_profiles.card,0),excluded.card),updated_at=excluded.updated_at`)
      .bind(me.uid,game,partner,sc,vis,card,now,vis).run();
    /* 前の版のサイト・サーバーも読めるように、ポケモンチャンピオンズの分は users にも書く（移しかえが済んだら外す） */
    if(game==='pokechamp')await db.prepare(`UPDATE users SET partner=?,showcase=?,updated_at=? WHERE uid=?`).bind(partner,sc,now,me.uid).run();
    return J({ok:true,game,created:card===1||!!(await db.prepare(`SELECT card FROM game_profiles WHERE uid=? AND game=?`).bind(me.uid,game).first()||{}).card});
  }
  /* 戦術メモ（2026/11/06）：ポケモンごと・タイプごとの短い文。どの端末でも同じに（1つずつ、新しく書いたほうをサイトが残す） */
  if(path==='/api/me/memo'){
    try{await db.prepare(`ALTER TABLE user_data ADD COLUMN memo TEXT`).run()}catch(e){}
    if(req.method==='GET'){const r=await db.prepare(`SELECT memo FROM user_data WHERE uid=?`).bind(me.uid).first();let m=null;try{m=r&&r.memo?JSON.parse(r.memo):null}catch(e){}return J({memo:m})}
    if(req.method==='POST'){const m=body.memo,out={mon:{},type:{},party:{}};
      if(!m||typeof m!=='object')return J({error:'メモの形が正しくありません。'},400);
      for(const k of ['mon','type'])for(const [id,e] of Object.entries(m[k]||{}).slice(0,400)){
        if(k==='mon'&&!/^\d{1,5}$/.test(id))continue;if(k==='type'&&String(id).length>8)continue;
        if(!e||typeof e!=='object')continue;out[k][id]={t:clean(String(e.t||''),400),at:Math.min(Date.now()+864e5,Math.max(0,Math.floor(+e.at||0)))}}
      /* パーティの戦術メモ（7つの項目）：パーティの枠 0〜2 ごと */
      /* 2026/11/15：パーティの画面の「自分の言葉で書く」（arch 型・style 戦い方・str 強み・plan 流れ）も同じ枠に */
      const SECS=['kind','lead','pivot','mega','win','lose','flow','tp','arch','style','str','plan'];
      for(const [id,e] of Object.entries((m.party&&typeof m.party==='object')?m.party:{}).slice(0,3)){
        if(!/^[0-2]$/.test(id)||!e||typeof e!=='object')continue;const s={};
        SECS.forEach(k=>{const v=e.s&&typeof e.s==='object'?e.s[k]:'';if(v)s[k]=k==='tp'?String(v).replace(/[^a-z,]/g,'').slice(0,120):clean(String(v),k==='arch'?40:600)});
        out.party[id]={s,at:Math.min(Date.now()+864e5,Math.max(0,Math.floor(+e.at||0))),sig:String(e.sig||'').replace(/[^\d-]/g,'').slice(0,40)}}
      /* 2026/12/01 監査：前は送られた中身で丸ごと置きかえていたので、2つの端末がほぼ同時に送ると先に送った端末の変更が消えた。
         いまはサーバーの分と1つずつ at の新しいほうを残す（同じなら送られたほう） */
      const res=await udMerge(db,me.uid,'memo',oldTxt=>{let old=null;try{old=oldTxt?JSON.parse(oldTxt):null}catch(e){}
        const o2={mon:{...out.mon},type:{...out.type},party:{...out.party}};
        if(old&&typeof old==='object')for(const k of ['mon','type','party'])for(const [id,e] of Object.entries(old[k]||{})){if(e&&(!o2[k][id]||(e.at||0)>(o2[k][id].at||0)))o2[k][id]=e}
        const txt=JSON.stringify(o2);return txt.length>200000?{error:'メモが多すぎます。',status:400}:{txt}});
      if(res.error)return J({error:res.error},res.status||400);
      return J({ok:true})}
  }
  /* ゲームごとの保存（2026/12/01、多ゲームの段取り2・5）：ポケモンチャンピオンズは前からの列（favs・memo・teams）のまま。
     ほかのゲームは user_data.gdata に {ゲーム:{種類:{鍵:{v,at}}}}。1つずつ at の新しいほうを残す（同時の保存で消えない）。本人だけが読める。
     ゲームの一覧はサーバーが決める（テスト用の testgame は GK_TEST_GAME='1' のときだけ）。種類は favs・hist・teams・memo */
  if(path==='/api/me/gdata'){
    try{await db.prepare(`ALTER TABLE user_data ADD COLUMN gdata TEXT`).run()}catch(e){}
    const u0=new URL(req.url),game=u0.searchParams.get('game')||'',kind=u0.searchParams.get('kind')||'';
    const GD_GAMES=env.GK_TEST_GAME==='1'?['testgame']:[];
    if(!GD_GAMES.includes(game))return J({error:'このゲームの保存はまだありません。'},400);
    if(!['favs','hist','teams','memo'].includes(kind))return J({error:'保存の種類が正しくありません。'},400);
    const parse=t=>{try{return t?JSON.parse(t)||{}:{}}catch(e){return{}}};
    if(req.method==='GET'){const r=await db.prepare(`SELECT gdata FROM user_data WHERE uid=?`).bind(me.uid).first();const all=parse(r&&r.gdata);return J({items:(all[game]&&all[game][kind])||{}})}
    if(req.method==='POST'){const m=body.items;if(!m||typeof m!=='object'||Array.isArray(m))return J({error:'形が正しくありません。'},400);
      let out=null;
      const res=await udMerge(db,me.uid,'gdata',oldTxt=>{const all=parse(oldTxt);const o2={...((all[game]&&all[game][kind])||{})};
        for(const [id,e] of Object.entries(m).slice(0,500)){
          if(!/^[A-Za-z0-9_.:-]{1,40}$/.test(id)||!e||typeof e!=='object')continue;
          const at=Math.min(Date.now()+864e5,Math.max(0,Math.floor(+e.at||0))),v=e.v===undefined?null:e.v;
          if(JSON.stringify(v).length>2000)continue;
          if(!o2[id]||at>=(o2[id].at||0))o2[id]={v,at}}
        all[game]={...(all[game]||{}),[kind]:o2};out=o2;
        const txt=JSON.stringify(all);return txt.length>200000?{error:'保存が多すぎます。',status:400}:{txt}});
      if(res.error)return J({error:res.error},res.status||400);
      return J({ok:true,items:out})}
  }
  /* お気に入りのポケモン（2026/11/12 依頼主）：戦術メモと同じ形。1匹ずつ {on:1|0, at}。外したものも at 付きで残し（on:0）、
     ほかの端末で外したことが伝わるようにする。サイトが1匹ずつ at の新しいほうを残す */
  if(path==='/api/me/favs'){
    try{await db.prepare(`ALTER TABLE user_data ADD COLUMN favs TEXT`).run()}catch(e){}
    if(req.method==='GET'){const r=await db.prepare(`SELECT favs FROM user_data WHERE uid=?`).bind(me.uid).first();let f=null;try{f=r&&r.favs?JSON.parse(r.favs):null}catch(e){}return J({favs:f})}
    if(req.method==='POST'){const m=body.favs,out={};
      if(!m||typeof m!=='object'||Array.isArray(m))return J({error:'お気に入りの形が正しくありません。'},400);
      for(const [id,e] of Object.entries(m).slice(0,1000)){
        if(!/^\d{1,5}$/.test(id)||!e||typeof e!=='object')continue;
        out[id]={on:e.on?1:0,at:Math.min(Date.now()+864e5,Math.max(0,Math.floor(+e.at||0)))}}
      /* サーバーの分と1つずつ at の新しいほうを残す（戦術メモと同じ。同時に送った2つの端末の変更を両方残す） */
      const res=await udMerge(db,me.uid,'favs',oldTxt=>{let old=null;try{old=oldTxt?JSON.parse(oldTxt):null}catch(e){}
        const o2={...out};if(old&&typeof old==='object')for(const [id,e] of Object.entries(old)){if(e&&/^\d{1,5}$/.test(id)&&(!o2[id]||(e.at||0)>(o2[id].at||0)))o2[id]=e}
        const txt=JSON.stringify(o2);return txt.length>60000?{error:'お気に入りが多すぎます。',status:400}:{txt}});
      if(res.error)return J({error:res.error},res.status||400);
      return J({ok:true})}
  }
  /* パーティ（3つまで）をどの端末でも同じにする。中身はその人だけが読める。新しい方（updated_at）を残す */
  if(path==='/api/me/teams'&&req.method==='GET'){
    const r=await db.prepare(`SELECT teams,updated_at FROM user_data WHERE uid=?`).bind(me.uid).first();
    let t=null;try{t=r&&r.teams?JSON.parse(r.teams):null}catch(e){}
    return J({teams:t,updated_at:r?r.updated_at:0,now:Date.now()});
  }
  if(path==='/api/me/teams'&&req.method==='POST'){
    const t=body.teams,at=Math.floor(+body.updated_at||0);
    const ok=t&&typeof t==='object'&&Array.isArray(t.list)&&t.list.length<=3&&t.list.every(s=>s&&Array.isArray(s.team)&&s.team.length<=6&&s.team.every(x=>x&&Number.isInteger(x.no)));
    if(!ok||!(at>0)||at>now+864e5)return J({error:'パーティの形が正しくありません。'},400);
    const txt=JSON.stringify({cur:Math.max(0,Math.min(2,+t.cur||0)),list:t.list.map(s=>({name:clean(s.name,20),team:s.team,at:Math.min(Date.now()+864e5,Math.max(0,Math.floor(+s.at||0)))}))});
    if(txt.length>30000)return J({error:'パーティのデータが大きすぎます。'},400);
    /* 保存は「読んだときの版（base）のままのときだけ」1つの文で入れる（G02）。読んでから書くまでのあいだに別の端末が保存していたら、
       ここで409にして、端末が読み直して枠ごとに合わせ直す（前は読む→書くの2段で、同時に来た2つが入れちがい、あとの方がもう一方を消していた）。
       base がない前の版の端末は、前と同じ決まり（いまの時刻より古くなければ入れる）で、これも1つの文で比べる */
    const hasBase=body.base!==undefined&&body.base!==null;const base=Math.max(0,Math.floor(+body.base||0));
    let w,txt2=txt;
    if(hasBase)w=await db.prepare(`UPDATE user_data SET teams=?,updated_at=? WHERE uid=? AND COALESCE(updated_at,0)=?`).bind(txt,at,me.uid,base).run();
    else{
      /* base のない前の版の端末（G02・2026/12/02）：全体を置きかえず、枠ごとに時刻（at、なければ全体の時刻）の新しいほうを残して合わせる。
         前は全体の時刻が新しければ全部を置きかえ、新しい版の端末がほかの枠に入れた変更を消していた */
      const cur=await db.prepare(`SELECT teams,updated_at FROM user_data WHERE uid=?`).bind(me.uid).first();
      let ct=null;try{ct=cur&&cur.teams?JSON.parse(cur.teams):null}catch(e){}
      const v0=cur?Math.floor(+cur.updated_at||0):0;
      if(cur&&v0>at)return J({ok:false,newer:true,updated_at:v0},409);
      if(ct&&Array.isArray(ct.list)){const inc=JSON.parse(txt);
        inc.list=inc.list.map((sl,i)=>{const c=ct.list[i];if(!c)return sl;const ia=sl.at||at,ca=c.at||v0;return ia>=ca?sl:c});
        for(let i=inc.list.length;i<ct.list.length&&i<3;i++)inc.list.push(ct.list[i]);
        txt2=JSON.stringify(inc)}
      w=cur?await db.prepare(`UPDATE user_data SET teams=?,updated_at=? WHERE uid=? AND COALESCE(updated_at,0)=?`).bind(txt2,at,me.uid,v0).run():{meta:{changes:0}};
    }
    if(!(w.meta&&w.meta.changes)){
      const ins=(!hasBase||base===0)?await db.prepare(`INSERT OR IGNORE INTO user_data(uid,teams,updated_at) VALUES(?,?,?)`).bind(me.uid,txt2,at).run():null;
      if(!(ins&&ins.meta&&ins.meta.changes)){
        const r=await db.prepare(`SELECT updated_at FROM user_data WHERE uid=?`).bind(me.uid).first();
        return J({ok:false,newer:true,updated_at:r?r.updated_at:0},409);
      }
    }
    return J({ok:true,updated_at:at});
  }
  /* プロフィールの写真（2026/11/03）：先に /api/media で送った画像の鍵を付ける。{remove:true} で外す。
     付けた画像は note_id=AV_NOTE にして、投稿に付かなかった画像の掃除で消えないようにする。前の写真は消す */
  if(path==='/api/me/avatar'&&req.method==='POST'){
    if(!row)return J({error:'先にプロフィールを作ってください。'},403);
    await socialInit(db);await mediaInit(db);
    const old=(await db.prepare(`SELECT avatar FROM users WHERE uid=?`).bind(me.uid).first()||{}).avatar;
    let key=null;
    if(!body.remove){
      key=String(body.key||'');
      const m=/^[0-9a-f]{32}$/.test(key)?await db.prepare(`SELECT key FROM media WHERE key=? AND uid=? AND note_id=0`).bind(key,me.uid).first():null;
      if(!m)return J({error:'写真が見つかりません。もう一度選んでください。'},400);
      await db.prepare(`UPDATE media SET note_id=? WHERE key=?`).bind(AV_NOTE,key).run();
    }
    await db.prepare(`UPDATE users SET avatar=?,updated_at=? WHERE uid=?`).bind(key,now,me.uid).run();
    if(old&&old!==key)await mediaDrop(env,db,'key=? AND uid=?',old,me.uid);
    const u=await db.prepare(`SELECT * FROM users WHERE uid=?`).bind(me.uid).first();
    return J({ok:true,user:meUser(u)});
  }
  /* アカウントの削除（Firebase 側のアカウントはサイトから消す） */
  if(path==='/api/me/delete'&&req.method==='POST'){
    /* 途中で止まっても続けられるように、始めたことを先に残す（G02・2026/12/02）。終わったら done=1。
       止まったときは、同じ人のつぎのアクセス（acctDelCheck）と毎日の掃除（acctDelResume）で最初からやり直す（どの段も何度やってもよい） */
    await acctDelInit(db);await db.prepare(`INSERT INTO acct_del(uid,started,done) VALUES(?,?,0) ON CONFLICT(uid) DO UPDATE SET started=excluded.started,done=0`).bind(me.uid,now).run();
    await acctDelRun(db,env,me.uid);
    await db.prepare(`UPDATE acct_del SET done=1 WHERE uid=?`).bind(me.uid).run();
    return J({ok:true});
  }
  return J({error:'見つかりません。'},404);
}
