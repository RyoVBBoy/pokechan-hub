// G03：メッセージの送信の認可・1日の上限・途中失敗と送り直し（サーバーだけ。画面なし）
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
const WM=await import(path.join(ROOT,'worker/dist/worker_test.js'));const w=WM.default;
const db=makeD1();const env={DB:db,FIREBASE_PROJECT_ID:PID,APP_TOKEN:'t',ADMIN_TOKEN:'admin-secret-123'};
let clock=Date.now()-6e4;Date.now=()=>clock;
let ipN=0,n=0;const ok=(c,m)=>{n++;if(!c){console.error('NG',m);process.exitCode=1}};
const raw=async(p,{method='GET',body,auth}={})=>{clock+=3e3;const h={'content-type':'application/json','cf-connecting-ip':'10.5.'+((++ipN>>8)&255)+'.'+(ipN&255),origin:'null'};if(auth)h.authorization='Bearer '+auth;
  const r=await w.fetch(new Request('https://x.dev'+p,{method,headers:h,body:body?JSON.stringify(body):undefined}),env,{waitUntil(){}});return[r.status,await r.json().catch(()=>({}))]};
const TK={};
const names=['sender','amy','ben',...Array.from({length:24},(_,i)=>'r'+String(i).padStart(2,'0'))];
for(const h of names){TK[h]=await tok('u_'+h);await raw('/api/me',{method:'POST',auth:TK[h],body:{handle:h,name:h,bio:'',agree:true}})}
const c1=async q=>(await db.prepare(q).first()).c;

/* 1. 受け取る人の設定を変えたら、すでにある会話の送信にも同じ決まりが効く（T07） */
let r=await raw('/api/dm/send',{method:'POST',auth:TK.amy,body:{to:'ben',body:'はじめまして'}});ok(r[0]===200,'最初のメッセージ');const conv=r[1].conv;
await raw('/api/follow',{method:'POST',auth:TK.ben,body:{handle:'amy'}});
r=await raw('/api/dm/send',{method:'POST',auth:TK.amy,body:{conv,body:'ふつうに送れる'}});ok(r[0]===200,'設定を変える前は会話に送れる');
ok((await raw('/api/me/dmfrom',{method:'POST',auth:TK.ben,body:{v:'following'}}))[0]===200,'ベンが「フォローしている人だけ」にする');
await raw('/api/follow',{method:'POST',auth:TK.ben,body:{handle:'amy',on:false}});
r=await raw('/api/dm/send',{method:'POST',auth:TK.amy,body:{conv,body:'会話の番号で送る'}});ok(r[0]===403&&r[1].limited,'T07 会話の番号で送っても、いまの設定で断られる（'+r[0]+'）');
r=await raw('/api/dm/send',{method:'POST',auth:TK.amy,body:{to:'ben',body:'相手を指定して送る'}});ok(r[0]===403&&r[1].limited,'T07 相手を指定しても同じ');
ok(await c1(`SELECT COUNT(*) AS c FROM dm_msgs WHERE body LIKE '%会話の番号で送る%' OR body LIKE '%相手を指定%'`)===0,'T07 断ったメッセージは保存されない');
await raw('/api/follow',{method:'POST',auth:TK.ben,body:{handle:'amy'}});
r=await raw('/api/dm/send',{method:'POST',auth:TK.amy,body:{conv,body:'フォローしたら送れる'}});ok(r[0]===200,'ベンがフォローすればまた送れる');

/* 2. 知らない人への最初のメッセージは1日20人まで。許可しても戻らない（T11） */
const convs=[];
for(let i=0;i<20;i++){r=await raw('/api/dm/send',{method:'POST',auth:TK.sender,body:{to:'r'+String(i).padStart(2,'0'),body:'はじめまして'+i,cid:'cid-first-'+i+'-xxxxxxxx'}});ok(r[0]===200,'T11 '+(i+1)+'人目は送れる（'+r[0]+'）');convs.push(r[1].conv)}
r=await raw('/api/dm/send',{method:'POST',auth:TK.sender,body:{to:'r20',body:'21人目'}});ok(r[0]===429,'T11 21人目は断る（'+r[0]+'）');
ok(await c1(`SELECT COUNT(*) AS c FROM dm_convs WHERE owner='u_sender'`)===20,'T11 断ったとき空の会話を残さない');
ok((await raw('/api/dm/'+convs[0]+'/accept',{method:'POST',auth:TK.r00}))[0]===200,'1人目が許可する');
r=await raw('/api/dm/send',{method:'POST',auth:TK.sender,body:{to:'r20',body:'許可のあとの21人目'}});ok(r[0]===429,'T11 許可しても上限は戻らない（'+r[0]+'）');
ok((await raw('/api/dm/'+convs[1]+'/decline',{method:'POST',auth:TK.r01}))[0]===200,'2人目が断る');
r=await raw('/api/dm/send',{method:'POST',auth:TK.sender,body:{to:'r20',body:'断られたあとの21人目'}});ok(r[0]===429,'T11 断られても戻らない');
r=await raw('/api/dm/send',{method:'POST',auth:TK.sender,body:{conv:convs[0],body:'許可された会話は、ふつうに送れる'}});ok(r[0]===200,'許可された会話はふつうのメッセージ（上限に数えない）');
r=await raw('/api/dm/send',{method:'POST',auth:TK.sender,body:{to:'r05',body:'数えた相手への送り直し'}});ok(r[0]===200,'すでに数えた相手へは、上限があっても送れる');
ok(await c1(`SELECT COUNT(*) AS c FROM dm_req_log WHERE uid='u_sender'`)===20,'記録は相手ごとに1件（20件）');
ok(await c1(`SELECT COUNT(*) AS c FROM dm_req_log WHERE rk LIKE 'u_%'`)===0,'記録に相手の uid そのものを持たない');
/* 24時間たつと、また送れる */
clock+=25*3600e3;
r=await raw('/api/dm/send',{method:'POST',auth:TK.sender,body:{to:'r20',body:'1日あとの新しい相手'}});ok(r[0]===200,'24時間あとは新しい相手に送れる（'+r[0]+'）');

/* 3. 同時に送っても上限を超えない（T12）。別の人で：18人に送ったあと、同時に5人 */
const S2=TK.amy;ipN+=0;
/* amy は ben と会話がある。ほかの相手に17人 */
let sent=0;for(let i=0;i<24;i++){}
const burst=[];
/* 上限まで残り2人の状態を作る：sender2 = ben。r00〜r17 に18人 */
for(let i=0;i<18;i++){r=await raw('/api/dm/send',{method:'POST',auth:TK.ben,body:{to:'r'+String(i).padStart(2,'0'),body:'ベンのはじめまして'+i}});ok(r[0]===200,'準備 '+i+' 人目（'+r[0]+'）')}
/* 5つを同時に。2人だけ通る。2秒に1件の決まり（2026/12/02 から同時でも1件だけ通る）はここでは止めて、20人の上限だけを見る */
env.DM_RATE_MS='0';clock+=5e3;const rs=await Promise.all(['r18','r19','r20','r21','r22'].map(async(h,i)=>{
  const hh={'content-type':'application/json','cf-connecting-ip':'10.6.0.'+i,origin:'null',authorization:'Bearer '+TK.ben};
  const x=await w.fetch(new Request('https://x.dev/api/dm/send',{method:'POST',headers:hh,body:JSON.stringify({to:h,body:'同時'+i})}),env,{waitUntil(){}});return x.status}));
const okN=rs.filter(s=>s===200).length;
ok(okN===2,'T12 同時の5件のうち通るのは残りの2件だけ（通った='+okN+' '+rs.join(',')+'）');
ok(await c1(`SELECT COUNT(*) AS c FROM dm_req_log WHERE uid='u_ben'`)===20,'T12 記録は20件まで');
delete env.DM_RATE_MS;

/* 4. 送り直しと番号の使い回し・途中の失敗（T13） */
const cidA='cid-retry-aaaaaaaa';
r=await raw('/api/dm/send',{method:'POST',auth:TK.amy,body:{conv,body:'一度だけ届く',cid:cidA}});ok(r[0]===200,'cid つきで送る');const first=r[1].msg.id;
r=await raw('/api/dm/send',{method:'POST',auth:TK.amy,body:{conv,body:'一度だけ届く',cid:cidA}});ok(r[0]===200&&r[1].dup&&r[1].msg.id===first,'T13 同じ番号・同じ中身の送り直しは1件のまま');
ok(await c1(`SELECT COUNT(*) AS c FROM dm_msgs WHERE cid='${cidA}'`)===1,'T13 保存は1件');
r=await raw('/api/dm/send',{method:'POST',auth:TK.amy,body:{conv,body:'中身を変えた',cid:cidA}});ok(r[0]===409,'T13 同じ番号で中身が違えば断る（'+r[0]+'）');
const g=(await raw('/api/dm/group',{method:'POST',auth:TK.amy,body:{title:'別の会話',handles:['ben']}}))[1].conv;
r=await raw('/api/dm/send',{method:'POST',auth:TK.amy,body:{conv:g,body:'一度だけ届く',cid:cidA}});ok(r[0]===409,'T13 同じ番号を別の会話に使えば断る（'+r[0]+'）');
r=await raw('/api/dm/send',{method:'POST',auth:TK.ben,body:{conv,body:'一度だけ届く',cid:cidA}});ok(r[0]!==200||!r[1].dup,'T13 番号は送った人ごと（ほかの人の番号に当たらない）');
/* 途中で止まった送信のまねき：メッセージだけ残り、会話の最後・未読が古い */
const cidB='cid-partial-bbbbbbb';r=await raw('/api/dm/send',{method:'POST',auth:TK.amy,body:{conv,body:'途中で止まった送信',cid:cidB}});
await db.prepare(`UPDATE dm_convs SET last_at=1,last_body='古い',last_uid='x' WHERE id=?`).bind(conv).run();
await db.prepare(`UPDATE dm_members SET last_read=0 WHERE conv_id=? AND uid='u_amy'`).bind(conv).run();
r=await raw('/api/dm/send',{method:'POST',auth:TK.amy,body:{conv,body:'途中で止まった送信',cid:cidB}});ok(r[0]===200&&r[1].dup,'T13 止まったあとの送り直しは成功');
const cv=await db.prepare(`SELECT last_body,last_uid FROM dm_convs WHERE id=?`).bind(conv).first();ok(cv.last_body==='途中で止まった送信'&&cv.last_uid==='u_amy','T13 送り直しで会話の最後のメッセージが直る');
ok((await db.prepare(`SELECT last_read FROM dm_members WHERE conv_id=? AND uid='u_amy'`).bind(conv).first()).last_read>0,'T13 自分の既読も直る');
/* 保存の取引が失敗したら、メッセージも会話も残らない。送り直すと1件だけ */
const realBatch=db.batch;let boom=1;db.batch=async l=>{if(boom&&l.some(s=>/INSERT OR IGNORE INTO dm_msgs/.test(s.sql))){boom=0;throw new Error('injected')}return realBatch(l)};
const cidC='cid-fault-cccccccc';
let thrown=false;try{r=await raw('/api/dm/send',{method:'POST',auth:TK.r21,body:{to:'r22',body:'失敗する送信',cid:cidC}})}catch(e){thrown=true}
ok(thrown||r[0]>=500,'T13 取引の失敗は成功にならない');
ok(await c1(`SELECT COUNT(*) AS c FROM dm_msgs WHERE cid='${cidC}'`)===0&&await c1(`SELECT COUNT(*) AS c FROM dm_convs WHERE pair='${['u_r21','u_r22'].sort().join('|')}'`)===0,'T13 失敗したら、メッセージも空の会話も残らない');
r=await raw('/api/dm/send',{method:'POST',auth:TK.r21,body:{to:'r22',body:'失敗する送信',cid:cidC}});ok(r[0]===200,'T13 送り直すと届く');
ok(await c1(`SELECT COUNT(*) AS c FROM dm_req_log WHERE uid='u_r21'`)===1,'T13 失敗と送り直しで上限を2回数えない');
db.batch=realBatch;
/* 5. G03 通報されたメッセージの写し：送った人がアカウントを消しても運営者が確かめられる・片づけたら消える・90日で消える */
{for(const h of['evs','evr','evq']){TK[h]=await tok('u_'+h);await raw('/api/me',{method:'POST',auth:TK[h],body:{handle:h,name:h,bio:'',agree:true}})}
  const adm=async p=>{clock+=3e3;const x=await w.fetch(new Request('https://x.dev'+p.path,{method:p.method||'GET',headers:{'content-type':'application/json','x-admin-token':'admin-secret-123','cf-connecting-ip':'10.77.0.'+(++ipN&255)},body:p.body?JSON.stringify(p.body):undefined}),env,{waitUntil(){}});return[x.status,await x.json().catch(()=>({}))]};
  let q=await raw('/api/dm/send',{method:'POST',auth:TK.evs,body:{to:'evr',body:'あらしの文'}});const cv=q[1].conv,mid=q[1].msg.id;
  ok((await raw(`/api/dm/${cv}/msg/${mid}/report`,{method:'POST',auth:TK.evr,body:{reason:'迷惑行為'}}))[0]===200,'通報');
  ok((await raw('/api/me/delete',{method:'POST',auth:TK.evs}))[0]===200,'送った人がアカウントを消す');
  ok(await c1(`SELECT COUNT(*) AS c FROM dm_msgs WHERE id=${mid}`)===0,'（前提）メッセージそのものは消えた');
  q=await adm({path:'/api/admin/reports/evidence?target='+mid});
  ok(q[0]===200&&q[1].message.body==='あらしの文'&&q[1].message.kept===true&&q[1].message.from==='@evs','G03 消えたあとも、通報された1件は写しで確かめられる '+JSON.stringify(q));
  /* 通報されていないメッセージの写しは作らない */
  q=await raw('/api/dm/send',{method:'POST',auth:TK.evq,body:{to:'evr',body:'ふつうの文'}});
  ok(await c1(`SELECT COUNT(*) AS c FROM dm_evidence WHERE body='ふつうの文'`)===0,'G03 通報されていないメッセージは写さない');
  /* 片づけたら写しも消える */
  ok((await adm({path:'/api/admin/dismiss',method:'POST',body:{kind:'dm',id:mid}}))[0]===200,'通報を片づける');
  ok(await c1(`SELECT COUNT(*) AS c FROM dm_evidence WHERE msg_id=${mid}`)===0,'G03 片づけたら写しも消える');
  /* 90日で消える */
  q=await raw('/api/dm/send',{method:'POST',auth:TK.evq,body:{to:'evr',body:'もう1つのあらし'}});const m2=q[1].msg.id;
  await raw(`/api/dm/${q[1].conv}/msg/${m2}/report`,{method:'POST',auth:TK.evr,body:{reason:'迷惑行為'}});
  ok(await c1(`SELECT COUNT(*) AS c FROM dm_evidence WHERE msg_id=${m2}`)===1,'写しがある');
  clock+=91*864e5;await WM.__ai.socialCleanup(db,env);
  ok(await c1(`SELECT COUNT(*) AS c FROM dm_evidence WHERE msg_id=${m2}`)===0,'G03 写しは90日で消える')}
console.log(process.exitCode?'dmint: NG':`dmint: OK（${n}項目）`);
