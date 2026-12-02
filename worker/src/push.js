/* ===================== スマホに届く通知（Web Push） =====================
   ・送り主の鍵（VAPID）はサーバーが最初に必要になったときに作って D1 に保存する（人が合言葉を入れなくてよい）
   ・通知の中身は RFC 8291（aes128gcm）で暗号化して送る。受け取れない宛先（404/410）は消す
   ・宛先は D1 の push_subs（1人で複数の端末を登録できる） */
const PUSH_SUB='https://game-kids.app';
const pB64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const pUnB64=s=>Uint8Array.from(atob(String(s).replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(String(s).length/4)*4,'=')),c=>c.charCodeAt(0));
const cat=(...a)=>{const o=new Uint8Array(a.reduce((n,x)=>n+x.length,0));let i=0;for(const x of a){o.set(x,i);i+=x.length}return o};
const te=s=>new TextEncoder().encode(s);
let PUSH_READY=false,VAPID=null;
async function pushInit(db){
  if(PUSH_READY)return;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS push_keys(id INTEGER PRIMARY KEY,pub TEXT,jwk TEXT)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS push_subs(endpoint TEXT PRIMARY KEY,uid TEXT NOT NULL,p256dh TEXT,auth TEXT,created_at INTEGER)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS push_subs_uid ON push_subs(uid)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS push_sent(k TEXT PRIMARY KEY,at INTEGER)`)
  ]);
  PUSH_READY=true;
}
async function vapidKeys(db){
  if(VAPID)return VAPID;
  await pushInit(db);
  let r=await db.prepare(`SELECT pub,jwk FROM push_keys WHERE id=1`).first();
  if(!r){
    const kp=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
    const pub=pB64(await crypto.subtle.exportKey('raw',kp.publicKey)),jwk=JSON.stringify(await crypto.subtle.exportKey('jwk',kp.privateKey));
    await db.prepare(`INSERT OR IGNORE INTO push_keys(id,pub,jwk) VALUES(1,?,?)`).bind(pub,jwk).run();
    r=await db.prepare(`SELECT pub,jwk FROM push_keys WHERE id=1`).first();
  }
  const priv=await crypto.subtle.importKey('jwk',JSON.parse(r.jwk),{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
  return VAPID={pub:r.pub,priv};
}
const hkdf=async(salt,ikm,info,len)=>new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt,info},await crypto.subtle.importKey('raw',ikm,'HKDF',false,['deriveBits']),len*8));
/* 通知の中身の暗号化（RFC 8291 / 8188 aes128gcm、1レコード） */
async function pushEncrypt(p256dh,auth,payload){
  const ua=pUnB64(p256dh),sec=pUnB64(auth);
  const eph=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
  const as=new Uint8Array(await crypto.subtle.exportKey('raw',eph.publicKey));
  const uaKey=await crypto.subtle.importKey('raw',ua,{name:'ECDH',namedCurve:'P-256'},false,[]);
  const shared=new Uint8Array(await crypto.subtle.deriveBits({name:'ECDH',public:uaKey},eph.privateKey,256));
  const ikm=await hkdf(sec,shared,cat(te('WebPush: info\0'),ua,as),32);
  const salt=crypto.getRandomValues(new Uint8Array(16));
  const cek=await hkdf(salt,ikm,te('Content-Encoding: aes128gcm\0'),16),nonce=await hkdf(salt,ikm,te('Content-Encoding: nonce\0'),12);
  const key=await crypto.subtle.importKey('raw',cek,'AES-GCM',false,['encrypt']);
  const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv:nonce},key,cat(te(payload),new Uint8Array([2]))));
  const rs=new Uint8Array([0,0,16,0]);/* レコードの大きさ 4096 */
  return cat(salt,rs,new Uint8Array([as.length]),as,ct);
}
async function vapidAuth(db,endpoint){
  const v=await vapidKeys(db),aud=new URL(endpoint).origin;
  const h=pB64(te(JSON.stringify({typ:'JWT',alg:'ES256'}))),p=pB64(te(JSON.stringify({aud,exp:Math.floor(Date.now()/1000)+12*3600,sub:PUSH_SUB})));
  const sig=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},v.priv,te(h+'.'+p));
  return`vapid t=${h}.${p}.${pB64(sig)}, k=${v.pub}`;
}
/* その人の登録している端末すべてに送る（G04 の作り直し・2026/12/02）
   ・once（例 like:相手:投稿）があれば、同じ通知は「端末ごとに」24時間に1回。札は端末ごと（uid|once|宛先の番号）に1つの文で取る。
     届いた端末の札は残し、届かなかった端末の札だけ戻す（前は1台でも届けば全部の札を残し、届かなかった端末には24時間届かなかった）
   ・429・5xx は、Retry-After が短い（PUSH_RETRY_MS まで）ときだけ、1台につき PUSH_TRIES 回まで送り直す。長いときは送り直さず、札を戻して次のきっかけに任せる
   ・中身に o（受け取る人の番号から作った短い印。uid そのものは入れない）を入れる。端末の Service Worker は、
     いまこの端末でログインしている人の印と違えば、名前・本文を出さない一般の通知にする（ログアウト後・別の人に変わった後に届いた通知を見せない） */
const PUSH_TRIES=2,PUSH_RETRY_MS=2000;
async function pushOwner(uid){const h=new Uint8Array(await crypto.subtle.digest('SHA-256',te('gkpush|'+uid)));return pB64(h).slice(0,16)}
async function pushEp(ep){const h=new Uint8Array(await crypto.subtle.digest('SHA-256',te(ep)));return pB64(h).slice(0,12)}
const pushWait=ms=>new Promise(r=>setTimeout(r,ms));
async function pushSend1(db,s,payload){
  for(let t=1;;t++){
    let r;try{const body=await pushEncrypt(s.p256dh,s.auth,payload);
      r=await fetch(s.endpoint,{method:'POST',headers:{'Content-Encoding':'aes128gcm','Content-Type':'application/octet-stream',TTL:'86400',Urgency:'normal',Authorization:await vapidAuth(db,s.endpoint)},body})}
    catch(e){r=null}
    if(r&&r.status>=200&&r.status<300)return'ok';
    if(r&&(r.status===404||r.status===410))return'gone';
    if(r&&r.status>=400&&r.status<500&&r.status!==429)return'fail';
    if(t>=PUSH_TRIES)return'fail';
    const ra=r&&r.headers&&r.headers.get('retry-after');let ms=300;
    if(ra!=null&&ra!==''){const n=+ra;ms=Number.isFinite(n)?n*1000:Math.max(0,Date.parse(ra)-Date.now())}
    if(!(ms<=PUSH_RETRY_MS))return'fail';
    await pushWait(ms);
  }
}
async function pushTo(db,uid,msg,once){
  const out={sent:0,failed:0,skipped:0,gone:0};
  if(PREVIEW)return out;   /* 試し公開は通知を送らない（本番の端末・通知の窓口に触れない） */
  try{
    await pushInit(db);
    const now=Date.now();
    const subs=(await db.prepare(`SELECT endpoint,p256dh,auth FROM push_subs WHERE uid=? LIMIT 10`).bind(uid).all()).results;
    if(!subs.length)return out;
    const payload=JSON.stringify({...msg,o:await pushOwner(uid)});
    for(const s of subs){
      let k=null;
      if(once){k=uid+'|'+once+'|'+await pushEp(s.endpoint);
        const w=await db.prepare(`INSERT INTO push_sent(k,at) VALUES(?1,?2) ON CONFLICT(k) DO UPDATE SET at=?2 WHERE push_sent.at<=?3`).bind(k,now,now-864e5).run();
        if(!(w.meta&&w.meta.changes)){out.skipped++;continue}}
      let st='fail';try{st=await pushSend1(db,s,payload)}catch(e){}
      if(st==='ok'){out.sent++;continue}
      if(k){try{await db.prepare(`DELETE FROM push_sent WHERE k=?`).bind(k).run()}catch(e){}}
      if(st==='gone'){out.gone++;try{await db.prepare(`DELETE FROM push_subs WHERE endpoint=? AND uid=?`).bind(s.endpoint,uid).run()}catch(e){}}
      else out.failed++;
    }
    if(Math.random()<.02)await db.prepare(`DELETE FROM push_sent WHERE at<?`).bind(now-864e5).run();
  }catch(e){}
  return out;
}
async function pushApi(req,env,db,path,body,now){
  if(path==='/api/push/key'&&req.method==='GET')return J({key:(await vapidKeys(db)).pub});
  /* ログアウトのあと（ログインなし）に、この端末の宛先を外す（G04）。端末だけが知っている鍵（auth）が一致するときだけ消す＝ほかの人の宛先は消せない。
     オフラインでログアウトしたときに、つながったあと端末が送る */
  if(path==='/api/push/unsub'&&req.method==='POST'){
    const ep=String(body.endpoint||''),au=String(body.auth||'');
    if(!/^https:\/\/[^\s]{10,800}$/.test(ep)||!/^[A-Za-z0-9_-]{16,32}$/.test(au))return J({error:'形が正しくありません。'},400);
    await pushInit(db);
    await db.prepare(`DELETE FROM push_subs WHERE endpoint=? AND auth=?`).bind(ep,au).run();
    return J({ok:true});
  }
  if(!path.startsWith('/api/me/push'))return null;
  if(!fbPid(env))return J({error:'ログイン機能は準備中です。'},503);
  const me=await authOf(req,env);if(!me)return J({error:'ログインし直してください。'},401);
  await pushInit(db);
  if(path==='/api/me/push'&&req.method==='POST'){
    const ep=String(body.endpoint||''),k=body.keys||{};
    if(!/^https:\/\/[^\s]{10,800}$/.test(ep)||!/^[A-Za-z0-9_-]{80,100}$/.test(k.p256dh||'')||!/^[A-Za-z0-9_-]{16,32}$/.test(k.auth||''))return J({error:'通知の登録の形が正しくありません。'},400);
    /* 10台を超えるときだけ、いちばん古い端末を外す。すでに登録している端末の登録し直し（鍵の更新・別の人からの付けかえでない同じ人）では外さない（G04） */
    const ex=await db.prepare(`SELECT uid FROM push_subs WHERE endpoint=?`).bind(ep).first();
    if(!(ex&&ex.uid===me.uid)){const n=await db.prepare(`SELECT COUNT(*) AS c FROM push_subs WHERE uid=?`).bind(me.uid).first();
      if(n&&n.c>=10)await db.prepare(`DELETE FROM push_subs WHERE endpoint IN (SELECT endpoint FROM push_subs WHERE uid=? AND endpoint<>? ORDER BY created_at LIMIT 1)`).bind(me.uid,ep).run()}
    await db.prepare(`INSERT INTO push_subs(endpoint,uid,p256dh,auth,created_at) VALUES(?,?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET uid=excluded.uid,p256dh=excluded.p256dh,auth=excluded.auth`).bind(ep,me.uid,k.p256dh,k.auth,now).run();
    return J({ok:true});
  }
  if(path==='/api/me/push/delete'&&req.method==='POST'){
    await db.prepare(`DELETE FROM push_subs WHERE endpoint=? AND uid=?`).bind(String(body.endpoint||''),me.uid).run();
    return J({ok:true});
  }
  if(path==='/api/me/push/test'&&req.method==='POST'){
    await pushTo(db,me.uid,{title:'Game Kid/s',body:'通知のテストです。このように届きます。',url:'#/notif'});
    return J({ok:true});
  }
  return null;
}
