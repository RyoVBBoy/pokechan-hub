// G02：アカウントの削除が途中で止まっても続きから終わる・R2 から消せなかった画像を消し直す（サーバーだけ。画面なし）
import path from 'node:path';
import {makeD1} from './d1mock.mjs';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const PID='pokechan-test';
const enc=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const kp=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...(await crypto.subtle.exportKey('jwk',kp.publicKey)),kid:'k1',use:'sig',alg:'RS256'};
const T0=Math.floor(Date.now()/1000);
const tok=async uid=>{const h=enc({alg:'RS256',kid:'k1',typ:'JWT'}),p=enc({iss:'https://securetoken.google.com/'+PID,aud:PID,sub:uid,iat:T0-10,exp:T0+4*86400,auth_time:T0-10,email:uid+'@example.com'});
  return h+'.'+p+'.'+Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',kp.privateKey,new TextEncoder().encode(h+'.'+p))).toString('base64url')};
globalThis.caches={default:{match:async()=>null,put:async()=>{}}};
globalThis.fetch=async u=>String(u).includes('securetoken@system.gserviceaccount.com')?new Response(JSON.stringify({keys:[jwk]})):new Response('',{status:404});
const WM=await import(path.join(ROOT,'worker/dist/worker_test.js'));const w=WM.default;const {mediaGoneRetry,acctDelResume}=WM.__ai;
const db=makeD1();const env={DB:db,FIREBASE_PROJECT_ID:PID,APP_TOKEN:'t',ADMIN_TOKEN:'admin-secret-123'};
let clock=Date.now()-6e4;Date.now=()=>clock;
let ipN=0,n=0;const ok=(c,m)=>{n++;if(!c){console.error('NG',m);process.exitCode=1}};
const raw=async(p,{method='GET',body,auth}={})=>{clock+=3e3;const h={'content-type':'application/json','cf-connecting-ip':'10.5.'+((++ipN>>8)&255)+'.'+(ipN&255),origin:'null'};if(auth)h.authorization='Bearer '+auth;
  const r=await w.fetch(new Request('https://x.dev'+p,{method,headers:h,body:body?JSON.stringify(body):undefined}),env,{waitUntil(){}});return[r.status,await r.json().catch(()=>({}))]};
/* R2 のまね（消すのを失敗させられる） */
const R2=new Map();let r2Fail=false;
env.MEDIA={put:async(k,b)=>{R2.set(k,b)},get:async k=>R2.has(k)?{body:new Uint8Array(R2.get(k))}:null,delete:async ks=>{if(r2Fail)throw new Error('r2 down');(Array.isArray(ks)?ks:[ks]).forEach(k=>R2.delete(k))}};
const JPG=new Uint8Array([0xFF,0xD8,0xFF,0xE0,...Array(300).fill(7)]);
const up=async t=>{clock+=3e3;const r=await w.fetch(new Request('https://x.dev/api/media?w=4&h=3',{method:'POST',headers:{'content-type':'application/octet-stream','cf-connecting-ip':'10.6.6.'+(++ipN&255),authorization:'Bearer '+t},body:JPG}),env,{waitUntil(){}});return(await r.json()).key};
const getM=async k=>{clock+=3e3;const r=await w.fetch(new Request('https://x.dev/m/'+k,{headers:{'cf-connecting-ip':'10.6.7.'+(++ipN&255)}}),env,{waitUntil(){}});await r.arrayBuffer();return r.status};
const c1=async(q,...a)=>(await db.prepare(q).bind(...a).first()).c;
const TK={};for(const h of['eve','fox']){TK[h]=await tok('u_'+h);await raw('/api/me',{method:'POST',auth:TK[h],body:{handle:h,name:h,bio:'',agree:true}})}
/* 1. R2 から消せなかった画像：表の行は消えて見えなくなり、消し直しの記録に残る。つながれば消し直す */
const k1=await up(TK.fox);ok(R2.has(k1),'画像は R2 に入る');
const n1=(await raw('/api/notes',{method:'POST',auth:TK.fox,body:{body:'画像つき',media:[k1]}}))[1].id;
ok(await getM(k1)===200,'投稿の画像は見える');
r2Fail=true;let r=await raw(`/api/notes/${n1}/delete`,{method:'POST',auth:TK.fox});ok(r[0]===200,'R2 が止まっていても投稿は消せる');
ok(await getM(k1)===404,'消した投稿の画像は見えない');
ok(R2.has(k1),'（R2 が止まっているので）保存先にはまだある');
ok(await c1(`SELECT COUNT(*) AS c FROM media_gone WHERE key=?`,k1)===1,'G02 消し直しの記録に残る（前は黙って捨て、保存先に残りつづけた）');
r2Fail=false;ok(await mediaGoneRetry(env,db)===1,'つながれば消し直す');
ok(!R2.has(k1)&&await c1(`SELECT COUNT(*) AS c FROM media_gone`)===0,'保存先から消え、記録も消える');
/* 2. アカウントの削除が途中で止まる（メッセージの削除で失敗させる）→ つぎのアクセスで続きから終わる */
const k2=await up(TK.eve);await raw('/api/notes',{method:'POST',auth:TK.eve,body:{body:'イブの投稿',media:[k2]}});
await raw('/api/dm/send',{method:'POST',auth:TK.eve,body:{to:'fox',body:'こんにちは'}});
await raw('/api/me/teams',{method:'POST',auth:TK.eve,body:{teams:{cur:0,list:[{name:'',team:[{no:445}],at:1}]},updated_at:clock,base:0}});
const prep=db.prepare.bind(db);let boom=true;
db.prepare=q=>{if(boom&&/dm_members/.test(q)&&/DELETE/.test(q))throw new Error('d1 down');return prep(q)};
r=await raw('/api/me/delete',{method:'POST',auth:TK.eve});ok(r[0]>=500,'途中で止まると失敗を返す（'+r[0]+'）');
db.prepare=prep;
ok(await c1(`SELECT COUNT(*) AS c FROM users WHERE uid='u_eve'`)===1,'（止まったので）まだ利用者の行が残っている');
ok(await c1(`SELECT COUNT(*) AS c FROM acct_del WHERE uid='u_eve' AND done=0`)===1,'G02 削除を始めた記録が残る');
r=await raw('/api/me',{auth:TK.eve});
ok(r[0]===200&&r[1].user===null&&r[1].deleted===true,'G02 つぎのアクセスで続きから削除を終え、「削除済み」と返す '+JSON.stringify(r[1]));
ok(await c1(`SELECT COUNT(*) AS c FROM users WHERE uid='u_eve'`)===0&&await c1(`SELECT COUNT(*) AS c FROM notes WHERE uid='u_eve'`)===0&&await c1(`SELECT COUNT(*) AS c FROM user_data WHERE uid='u_eve'`)===0&&await c1(`SELECT COUNT(*) AS c FROM dm_msgs WHERE uid='u_eve'`)===0,'G02 利用者・投稿・パーティ・メッセージが消えている');
ok(await c1(`SELECT COUNT(*) AS c FROM media WHERE uid='u_eve'`)===0&&!R2.has(k2),'G02 画像も消えている');
/* 3. 削除を終えた人（Firebase 側だけ残った）がまたプロフィールを作れる。そのとき削除の記録は外れる */
r=await raw('/api/me',{method:'POST',auth:TK.eve,body:{handle:'eve2',name:'eve',bio:'',agree:true}});ok(r[0]===200,'もう一度プロフィールを作れる（'+r[0]+'）');
ok(await c1(`SELECT COUNT(*) AS c FROM acct_del WHERE uid='u_eve'`)===0,'削除の記録は外れる（作り直した人を消さない）');
r=await raw('/api/me',{auth:TK.eve});ok(r[1].user&&r[1].user.handle==='eve2'&&!r[1].deleted,'作り直したプロフィールが使える');
/* 4. ふつうの削除は1回で終わり、記録は done=1 */
r=await raw('/api/me/delete',{method:'POST',auth:TK.fox});ok(r[0]===200,'ふつうの削除');
ok(await c1(`SELECT COUNT(*) AS c FROM acct_del WHERE uid='u_fox' AND done=1`)===1,'終わった記録');
/* 5. 本人が二度と来なくても、毎日の掃除（acctDelResume）が10分たった止まった削除を終える */
{const TKg=await tok('u_gil');await raw('/api/me',{method:'POST',auth:TKg,body:{handle:'gil',name:'gil',bio:'',agree:true}});
  await raw('/api/notes',{method:'POST',auth:TKg,body:{body:'ギルの投稿'}});
  const prep2=db.prepare.bind(db);db.prepare=q=>{if(/dm_members/.test(q)&&/DELETE/.test(q))throw new Error('d1 down');return prep2(q)};
  await raw('/api/me/delete',{method:'POST',auth:TKg});db.prepare=prep2;
  await acctDelResume(db,env);ok(await c1(`SELECT COUNT(*) AS c FROM users WHERE uid='u_gil'`)===1,'10分たつ前は掃除で手を出さない（いま削除している途中かもしれない）');
  clock+=11*60e3;const d0=Date.now;await acctDelResume(db,env);
  ok(await c1(`SELECT COUNT(*) AS c FROM users WHERE uid='u_gil'`)===0&&await c1(`SELECT COUNT(*) AS c FROM notes WHERE uid='u_gil'`)===0,'G02 本人が来なくても、掃除で削除を終える');
  ok(await c1(`SELECT COUNT(*) AS c FROM acct_del WHERE uid='u_gil' AND done=1`)===1,'終わった記録になる')}
console.log(process.exitCode?'acctdel: NG':'acctdel: OK（'+n+'項目）');
