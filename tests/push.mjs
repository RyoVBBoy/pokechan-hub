// スマホへの通知の確認：登録・送信・暗号化（標準のライブラリ http_ece で復号できるか）・送り主の署名・消えた宛先の削除
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
import {makeD1} from './d1mock.mjs';
const require=createRequire(import.meta.url);const ece=require('http_ece');
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const PID='pokechan-test';
const enc=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const kp=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...(await crypto.subtle.exportKey('jwk',kp.publicKey)),kid:'k1',use:'sig',alg:'RS256'};
const now=Math.floor(Date.now()/1000);
const tok=async uid=>{const h=enc({alg:'RS256',kid:'k1',typ:'JWT'}),p=enc({iss:'https://securetoken.google.com/'+PID,aud:PID,sub:uid,iat:now-10,exp:now+3600,auth_time:now-10,email:uid+'@example.com'});
  return h+'.'+p+'.'+Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',kp.privateKey,new TextEncoder().encode(h+'.'+p))).toString('base64url')};
/* 受け取る端末（ブラウザ）の鍵をまねて作る */
const ua=crypto.createECDH('prime256v1');ua.generateKeys();const authSecret=crypto.randomBytes(16);
const sub={endpoint:'https://push.example.com/send/abc123',keys:{p256dh:ua.getPublicKey().toString('base64url'),auth:authSecret.toString('base64url')}};
const sent=[];let gone=false;
globalThis.caches={default:{match:async()=>null,put:async()=>{}}};
globalThis.fetch=async(u,o)=>{u=String(u);
  if(u.includes('securetoken@system.gserviceaccount.com'))return new Response(JSON.stringify({keys:[jwk]}));
  if(u.startsWith('https://push.example.com/')){sent.push({u,o});return new Response('',{status:gone?410:201})}
  return new Response('',{status:404})};
const w=(await import(path.join(ROOT,'worker/dist/worker.js'))).default;
const env={DB:makeD1(),FIREBASE_PROJECT_ID:PID,APP_TOKEN:'t'};
const waits=[];
const call=async(p,{method='GET',tok,body}={})=>{const h={'content-type':'application/json','cf-connecting-ip':'10.0.0.'+Math.floor(Math.random()*200)};if(tok)h.authorization='Bearer '+tok;
  const r=await w.fetch(new Request('https://x.dev'+p,{method,headers:h,body:body?JSON.stringify(body):undefined}),env,{waitUntil(p){waits.push(p)}});await Promise.all(waits.splice(0));return[r.status,await r.json().catch(()=>({}))]};
let bad=0,n=0;const expect=(name,cond,info)=>{n++;if(!cond){bad++;console.error('NG',name,JSON.stringify(info))}};
const A=await tok('pa'),B=await tok('pb');
for(const [t,h] of [[A,'alice'],[B,'bob']])await call('/api/me',{method:'POST',tok:t,body:{handle:h,name:h==='alice'?'アリス':'ボブ',agree:true}});
let r=await call('/api/push/key');expect('送り主の鍵がもらえる',r[0]===200&&Buffer.from(r[1].key,'base64url').length===65,r);const vapidPub=r[1].key;
r=await call('/api/push/key');expect('送り主の鍵は毎回同じ',r[1].key===vapidPub,r);
r=await call('/api/me/push',{method:'POST',body:sub});expect('ログインなしは登録できない',r[0]===401,r);
r=await call('/api/me/push',{method:'POST',tok:A,body:{endpoint:'http://bad',keys:{}}});expect('おかしな登録は拒否',r[0]===400,r);
r=await call('/api/me/push',{method:'POST',tok:A,body:sub});expect('通知を登録できる',r[0]===200,r);
/* ボブがアリスの投稿にいいね → アリスに通知 */
r=await call('/api/notes',{method:'POST',tok:A,body:{body:'メガガブリアスZ #構築'}});const nid=r[1].id;
r=await call(`/api/notes/${nid}/like`,{method:'POST',tok:B,body:{}});
expect('いいねで通知が送られる',sent.length===1,sent.length);
const m=sent[0];
if(m){
  const hd=m.o.headers;expect('暗号化の形式',hd['Content-Encoding']==='aes128gcm'&&+hd.TTL>0,hd);
  /* 標準のライブラリで復号できること */
  let plain=null;try{plain=JSON.parse(ece.decrypt(Buffer.from(m.o.body),{version:'aes128gcm',privateKey:ua,authSecret}).toString())}catch(e){console.error(e)}
  expect('通知の中身を復号できる',plain&&plain.title==='ボブさんがあなたの投稿にいいねしました'&&plain.url==='#/n/'+nid&&/メガガブリアスZ/.test(plain.body),plain);
  /* 送り主の署名（VAPID）が正しいこと */
  const [, t, k]=hd.Authorization.match(/^vapid t=([^,]+), k=(.+)$/)||[];
  expect('送り主の鍵が一致',k===vapidPub,k);
  const [h2,p2,s2]=(t||'..').split('.');const pl=JSON.parse(Buffer.from(p2,'base64url'));
  const pubKey=await crypto.subtle.importKey('raw',Buffer.from(vapidPub,'base64url'),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
  const ok=await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},pubKey,Buffer.from(s2,'base64url'),new TextEncoder().encode(h2+'.'+p2));
  expect('送り主の署名が正しい',ok&&pl.aud==='https://push.example.com'&&pl.exp>now&&/^https:|^mailto:/.test(pl.sub),pl);
}
r=await call(`/api/notes/${nid}/like`,{method:'POST',tok:B,body:{on:false}});r=await call(`/api/notes/${nid}/like`,{method:'POST',tok:B,body:{}});
expect('同じ人の2回目のいいねでは通知しない',sent.length===1,sent.length);
r=await call('/api/follow',{method:'POST',tok:B,body:{handle:'alice'}});
expect('フォローで通知が送られる',sent.length===2,sent.length);
/* 端末が通知をやめた（410）→ 宛先を消す */
gone=true;r=await call('/api/me/push/test',{method:'POST',tok:A,body:{}});gone=false;
r=await call('/api/me/push/test',{method:'POST',tok:A,body:{}});expect('受け取れない宛先は消える',sent.length===3,sent.length);
r=await call('/api/me/push',{method:'POST',tok:A,body:sub});r=await call('/api/me/push/delete',{method:'POST',tok:A,body:{endpoint:sub.endpoint}});
r=await call('/api/me/push/test',{method:'POST',tok:A,body:{}});expect('通知をオフにすると届かない',sent.length===3,sent.length);
/* メッセージの通知（2026/12/01）：中身を出す・出さない設定、ミュート・ブロックでは送らない */
{const dec=m=>{try{return JSON.parse(ece.decrypt(Buffer.from(m.o.body),{version:'aes128gcm',privateKey:ua,authSecret}).toString())}catch(e){return null}};
  await call('/api/me/push',{method:'POST',tok:A,body:sub});
  /* アリスがボブをフォロー（フォローしていない人からの最初のメッセージはリクエストになり、通知に中身を出さないため。2026/12/01） */
  await call('/api/follow',{method:'POST',tok:A,body:{handle:'bob'}});
  let k=sent.length;await call('/api/dm/send',{method:'POST',tok:B,body:{to:'alice',body:'ひみつのメッセージです'}});
  let p=sent.length>k&&dec(sent[sent.length-1]);
  /* G04（2026/12/02）：本人が選んでいなければ、名前も本文も出さない（前は出していた） */
  expect('G04 メッセージの通知は、はじめは名前も本文も出さない',p&&!JSON.stringify(p).includes('ひみつ')&&!JSON.stringify(p).includes('ボブ')&&p.title==='メッセージが届きました',p);
  r=await call('/api/me',{tok:A});expect('G04 はじめの設定は「出さない」と返る',r[1].user.push_preview===false,r[1].user);
  r=await call('/api/me/pushpreview',{method:'POST',tok:A,body:{on:true}});expect('G04 本人が「出す」を選べる',r[0]===200,r);
  r=await call('/api/me',{tok:A});expect('G04 選んだ「出す」が残る',r[1].user.push_preview===true,r[1].user);
  r=await call('/api/dm/group',{method:'POST',tok:B,body:{title:'中身の確認',handles:['alice']}});const g0=r[1].conv;
  await new Promise(r=>setTimeout(r,2100));
  k=sent.length;await call('/api/dm/send',{method:'POST',tok:B,body:{conv:g0,body:'ひみつのメッセージです'}});
  p=sent.length>k&&dec(sent[sent.length-1]);expect('メッセージの通知（本人が「出す」を選んだときは中身を出す）',p&&p.body.includes('ひみつ')&&p.title.includes('ボブ'),p);
  expect('G04 通知の中身に受け取る人の印 o（uid そのものではない）',p&&typeof p.o==='string'&&p.o.length===16&&!JSON.stringify(p).includes('pa'),p);
  r=await call('/api/me/pushpreview',{method:'POST',tok:A,body:{on:false}});expect('中身を出さない設定',r[0]===200&&r[1].push_preview===false,r);
  r=await call('/api/me',{tok:A});expect('設定が /api/me に出る',r[1].user.push_preview===false,r[1].user);
  /* 同じ会話は10分に1回なので、別の会話（グループ）で */
  r=await call('/api/dm/group',{method:'POST',tok:B,body:{title:'通知の確認',handles:['alice']}});const g=r[1].conv;
  await new Promise(r=>setTimeout(r,2100)); /* 2秒に1件の決まり */
  k=sent.length;await call('/api/dm/send',{method:'POST',tok:B,body:{conv:g,body:'ひみつその2'}});
  p=sent.length>k&&dec(sent[sent.length-1]);expect('中身を出さない設定なら、名前も本文も出さない',p&&!JSON.stringify(p).includes('ひみつ')&&!JSON.stringify(p).includes('ボブ')&&p.title==='メッセージが届きました',p);
  await call('/api/me/pushpreview',{method:'POST',tok:A,body:{on:true}});
  r=await call('/api/me/relation',{method:'POST',tok:A,body:{handle:'bob',kind:'mute'}});
  const k0=sent.length;r=await call('/api/dm/group',{method:'POST',tok:B,body:{title:'通知の確認2',handles:['alice']}});
  expect('ミュートした人からのグループへの追加も通知しない',sent.length===k0,sent.length-k0);
  await new Promise(r=>setTimeout(r,2100));
  k=sent.length;await call('/api/dm/send',{method:'POST',tok:B,body:{conv:r[1].conv,body:'ミュート中'}});
  const gs=sent.slice(k).map(dec).filter(x=>x&&String(x.body).includes('ミュート中'));expect('ミュートした人のメッセージは通知しない',gs.length===0,gs);
  await call('/api/me/relation',{method:'POST',tok:A,body:{handle:'bob',kind:'none'}})}
/* ---------- G04（2026/12/02 作り直し）：端末ごとの札・送り直しの回数・Retry-After・登録し直し・ログアウト後の宛先 ---------- */
{const d0=Date.now;let shift=20000;Date.now=()=>d0()+shift;
  const real=globalThis.fetch;const mode={};const seen=[];
  globalThis.fetch=async(u,o)=>{const s0=String(u);
    if(s0.startsWith('https://push.example.com/')||s0.startsWith('https://push2.example.com/')){const m=mode[s0]||{st:201};seen.push(s0);sent.push({u:s0,o,st:m.st});
      if(m.seq){const st=m.seq.shift();return new Response('',{status:st,headers:m.ra!=null?{'retry-after':String(m.ra)}:{}})}
      return new Response('',{status:m.st,headers:m.ra!=null?{'retry-after':String(m.ra)}:{}})}
    return real(u,o)};
  const ua2=crypto.createECDH('prime256v1');ua2.generateKeys();const sec2=crypto.randomBytes(16);
  const sub2={endpoint:'https://push2.example.com/send/xyz789',keys:{p256dh:ua2.getPublicKey().toString('base64url'),auth:sec2.toString('base64url')}};
  await call('/api/me/push',{method:'POST',tok:A,body:sub});await call('/api/me/push',{method:'POST',tok:A,body:sub2});
  const n1=()=>seen.filter(x=>x===sub.endpoint).length,n2=()=>seen.filter(x=>x===sub2.endpoint).length;
  /* ① 1台目は届き、2台目は 400 で届かない：2台目の札だけ戻す（前は1台でも届けば全部の札が残った） */
  mode[sub2.endpoint]={st:400};
  const rn=await call('/api/notes',{method:'POST',tok:A,body:{body:'端末ごとの確認'}});const nid2=rn[1].id;
  await call(`/api/notes/${nid2}/like`,{method:'POST',tok:B,body:{}});
  expect('G04 1台目に1回・2台目に1回（400 は送り直さない）',n1()===1&&n2()===1,[n1(),n2()]);
  mode[sub2.endpoint]={st:201};
  await call(`/api/notes/${nid2}/like`,{method:'POST',tok:B,body:{on:false}});await call(`/api/notes/${nid2}/like`,{method:'POST',tok:B,body:{}});
  expect('G04 一部だけ届かなかったとき：届かなかった端末にだけ送り直し、届いた端末に重ねて送らない',n1()===1&&n2()===2,[n1(),n2()]);
  await call(`/api/notes/${nid2}/like`,{method:'POST',tok:B,body:{on:false}});await call(`/api/notes/${nid2}/like`,{method:'POST',tok:B,body:{}});
  expect('G04 両方に届いたあとは24時間に1回',n1()===1&&n2()===2,[n1(),n2()]);
  /* ② 503（Retry-After 1秒）→ 201：同じきっかけの中で1回だけ送り直して届く。回数は2回まで */
  shift+=20000;mode[sub.endpoint]={seq:[503,201],ra:1};mode[sub2.endpoint]={st:201};
  let a1=n1();const t0=d0();
  let rt=await call('/api/me/push/test',{method:'POST',tok:A,body:{}});
  expect('G04 Retry-After の短い 503 は送り直して届く（2回）',n1()-a1===2,n1()-a1);
  expect('G04 Retry-After を守って待つ（1秒以上）',d0()-t0>=900,d0()-t0);
  /* ③ 503 がつづく：送り直しは2回まで（無限に送らない） */
  mode[sub.endpoint]={st:503};a1=n1();await call('/api/me/push/test',{method:'POST',tok:A,body:{}});
  expect('G04 送り直しは1台につき2回まで',n1()-a1===2,n1()-a1);
  /* ④ Retry-After が長い（60秒）：その場では送り直さず、札を戻して次のきっかけに任せる */
  mode[sub.endpoint]={st:429,ra:60};a1=n1();
  const rn3=await call('/api/notes',{method:'POST',tok:A,body:{body:'長い待ちの確認'}});
  shift+=20000;await call(`/api/notes/${rn3[1].id}/like`,{method:'POST',tok:B,body:{}});
  expect('G04 Retry-After が長いときは、その場で送り直さない（1回）',n1()-a1===1,n1()-a1);
  mode[sub.endpoint]={st:201};
  await call(`/api/notes/${rn3[1].id}/like`,{method:'POST',tok:B,body:{on:false}});await call(`/api/notes/${rn3[1].id}/like`,{method:'POST',tok:B,body:{}});
  expect('G04 次のきっかけで届く（札を戻してある）',n1()-a1===2,n1()-a1);
  /* ⑤ 10台の上限：すでに登録している端末の登録し直しでは、ほかの端末を外さない */
  for(let i=0;i<8;i++){const e=crypto.createECDH('prime256v1');e.generateKeys();
    await call('/api/me/push',{method:'POST',tok:A,body:{endpoint:'https://push.example.com/send/d'+i+'aaaaaa',keys:{p256dh:e.getPublicKey().toString('base64url'),auth:crypto.randomBytes(16).toString('base64url')}}})}
  const cnt=async()=>(await env.DB.prepare(`SELECT COUNT(*) AS c FROM push_subs WHERE uid='pa'`).first()).c;
  expect('10台まで登録できる',await cnt()===10,await cnt());
  const has=async ep=>!!await env.DB.prepare(`SELECT 1 AS x FROM push_subs WHERE endpoint=?`).bind(ep).first();
  /* 新しめの端末（d7）を登録し直す。前の作りでは、いちばん古い端末（sub）が外されていた */
  const d7=await env.DB.prepare(`SELECT endpoint,p256dh,auth FROM push_subs WHERE endpoint='https://push.example.com/send/d7aaaaaa'`).first();
  await call('/api/me/push',{method:'POST',tok:A,body:{endpoint:d7.endpoint,keys:{p256dh:d7.p256dh,auth:d7.auth}}});
  expect('G04 10台のとき、登録済みの端末の登録し直しで、ほかの端末を外さない',await cnt()===10&&await has(sub.endpoint)&&await has(sub2.endpoint),[await cnt(),await has(sub.endpoint)]);
  const e11=crypto.createECDH('prime256v1');e11.generateKeys();
  await call('/api/me/push',{method:'POST',tok:A,body:{endpoint:'https://push.example.com/send/new11aaaa',keys:{p256dh:e11.getPublicKey().toString('base64url'),auth:crypto.randomBytes(16).toString('base64url')}}});
  expect('新しい11台目のときは、いちばん古い1台を外して10台に保つ',await cnt()===10&&await has('https://push.example.com/send/new11aaaa'),await cnt());
  /* ⑥ ログインなしで外す（オフラインでログアウトした端末が、つながったあとに送る）：端末の鍵が一致するときだけ */
  let ru=await call('/api/push/unsub',{method:'POST',body:{endpoint:sub2.endpoint,auth:crypto.randomBytes(16).toString('base64url')}});
  expect('G04 鍵が違えば外れない（ほかの人の宛先は消せない）',ru[0]===200&&await has(sub2.endpoint),ru);
  ru=await call('/api/push/unsub',{method:'POST',body:{endpoint:sub2.endpoint,auth:sub2.keys.auth}});
  expect('G04 端末の鍵が一致すれば、ログインなしで外せる',ru[0]===200&&!await has(sub2.endpoint),ru);
  ru=await call('/api/push/unsub',{method:'POST',body:{endpoint:'x',auth:'y'}});expect('おかしな形は400',ru[0]===400,ru);
  /* ⑦ 宛先を外すと、その人宛ての通知はその端末に届かない */
  await call('/api/me/push/delete',{method:'POST',tok:A,body:{endpoint:sub.endpoint}});
  a1=n1();await call('/api/me/push/test',{method:'POST',tok:A,body:{}});
  expect('G04 宛先を外すと届かない',n1()===a1,n1()-a1);
  globalThis.fetch=real;Date.now=d0}
console.log(bad?`push: NG（${bad}件）`:`push: OK（${n}項目）`);if(bad)process.exitCode=1;
