// G05：外部の AI を呼ぶ前の枠取り（同時に送っても1日の上限・費用の上限を超えない）。AI は本物を呼ばず、にせの返事で数える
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
let aiCalls=0,aiMode='ok',aiDelay=0;
globalThis.fetch=async(u,o)=>{u=String(u);
  if(u.includes('securetoken@system.gserviceaccount.com'))return new Response(JSON.stringify({keys:[jwk]}));
  if(u.includes('generativelanguage')&&u.includes('/models?'))return new Response(JSON.stringify({models:[{name:'models/gemini-2.5-flash',supportedGenerationMethods:['generateContent']}]}));
  if(u.includes('generativelanguage')&&u.includes(':generateContent')){aiCalls++;if(aiDelay)await new Promise(r=>setTimeout(r,aiDelay));
    if(aiMode==='fail')return new Response(JSON.stringify({error:{message:'quota'}}),{status:429});
    return new Response(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify({opponent:[{name:'ガブリアス',types:['ドラゴン','じめん'],confidence:.9}]})}]}}]}))}
  return new Response('',{status:404})};
const WM=await import(path.join(ROOT,'worker/dist/worker_test.js'));const w=WM.default;
const db=makeD1();const env={DB:db,FIREBASE_PROJECT_ID:PID,APP_TOKEN:'t',ADMIN_TOKEN:'admin-secret-123',/* G05：AI の切りかえ（はじめは止まっている）を、このテストでは入れる。AI の会社にはつながず、fetch をまねる */EXT_AI_CONTRACT_OK:'1',EXT_AI_OPP:'1',EXT_AI_REPLAY:'1',EXT_AI_OPERATOR:'1',EXT_AI_DAY_CALLS:'100000',EXT_AI_MONTH_CALLS:'100000',EXT_AI_CONCURRENCY:'50',GEMINI_API_KEY:'test-key',EXT_AI_OPP_USER:'5',EXT_AI_OPP_TRIES:'8',EXT_AI_OPP_GLOBAL:'40'};
let clock=Date.now()-6e4;Date.now=()=>clock;
let ipN=0,n=0;const ok=(c,m)=>{n++;if(!c){console.error('NG',m);process.exitCode=1}};

const raw=async(p,{method='GET',body,auth}={})=>{clock+=3e3;const h={'content-type':'application/json','cf-connecting-ip':'10.5.'+((++ipN>>8)&255)+'.'+(ipN&255),origin:'null'};if(auth)h.authorization='Bearer '+auth;
  const r=await w.fetch(new Request('https://x.dev'+p,{method,headers:h,body:body?JSON.stringify(body):undefined}),env,{waitUntil(){}});return[r.status,await r.json().catch(()=>({}))]};
const JPG=new Uint8Array([0xFF,0xD8,0xFF,0xE0,...Array(300).fill(7)]);
const shot=async t=>{clock+=3e3;const r=await w.fetch(new Request('https://x.dev/api/opp-read',{method:'POST',headers:{'content-type':'image/jpeg',authorization:'Bearer '+t,'cf-connecting-ip':'10.7.0.'+(++ipN&255)},body:JPG}),env,{waitUntil(){}});return[r.status,await r.json().catch(()=>({}))]};
const TK={};for(const h of['u1','u2','u3']){TK[h]=await tok('u_'+h);await raw('/api/me',{method:'POST',auth:TK[h],body:{handle:h,name:h,bio:'',agree:true}})}
const c1=async q=>(await db.prepare(q).first()).c;
/* 1. 同時に20件送っても、1人の1日の上限（5）を超えて AI を呼ばない（前は数える段を全部が通った） */
aiDelay=30;aiCalls=0;
let rs=await Promise.all(Array.from({length:20},()=>shot(TK.u1)));
const okN=rs.filter(r=>r[0]===200).length,ngN=rs.filter(r=>r[0]===429).length;
ok(okN===5&&ngN===15,'同時の20件のうち通るのは上限の5件だけ（通った '+okN+'・断った '+ngN+'）');
ok(aiCalls===5,'AI を呼んだ回数も5回だけ（'+aiCalls+'回）');
ok(await c1(`SELECT COUNT(*) AS c FROM opp_reads WHERE uid='u_u1'`)===5,'成功の記録は5件');
/* 2. 上限を超えた人にも、試した回数が残る（同じ人が断られ続けても、AI は呼ばれない） */
aiCalls=0;rs=await Promise.all(Array.from({length:3},()=>shot(TK.u1)));
ok(rs.every(r=>r[0]===429)&&aiCalls===0,'上限のあとは AI を呼ばない');
/* 3. AI が失敗したときは成功の枠を戻す。ただし「試した回数」は戻さない（失敗を送り続けて費用をかけさせない） */
aiMode='fail';aiCalls=0;aiDelay=0;
let f=await shot(TK.u2);ok(f[0]===503||f[0]===502,'AI が失敗すると失敗を返す（'+f[0]+'）');
ok(await c1(`SELECT COUNT(*) AS c FROM opp_reads WHERE uid='u_u2'`)===0,'失敗では成功の枠を使わない（戻す）');
ok(await c1(`SELECT COUNT(*) AS c FROM ext_ai_try WHERE uid='u_u2'`)===1,'試した回数は残る');
for(let i=0;i<9;i++)await shot(TK.u2);
ok(await c1(`SELECT COUNT(*) AS c FROM ext_ai_try WHERE uid='u_u2'`)<=8,'試せる回数（8）を超えない（'+await c1(`SELECT COUNT(*) AS c FROM ext_ai_try WHERE uid='u_u2'`)+'）');
const before=aiCalls;f=await shot(TK.u2);ok(f[0]===429&&aiCalls===before,'失敗を続けても、試せる回数のあとは AI を呼ばない（'+f[0]+'）');
/* 4. 全員の1日の合計（ここでは12に下げる）：u1 の試行8＋u2 の試行8で、すでに16件に達しているので、別の人は断る */
env.EXT_AI_OPP_GLOBAL='12';aiMode='ok';aiCalls=0;f=await shot(TK.u3);
ok(f[0]===503&&f[1].busy===true&&aiCalls===0,'全員の1日の合計に達したら、別の人にも AI を呼ばない（'+f[0]+'・busy='+f[1].busy+'）');
/* 5. 24時間たてば戻る */
clock+=25*3600e3;aiCalls=0;f=await shot(TK.u3);ok(f[0]===200&&aiCalls===1,'24時間たつと、また読める（'+f[0]+'）');

/* ---------- G05（2026/12/02）：AI の会社に送る1回1回の管理 ---------- */
clock+=26*3600e3;
const fresh=async h=>{TK[h]=await tok('u_'+h);await raw('/api/me',{method:'POST',auth:TK[h],body:{handle:h,name:h,bio:'',agree:true}})};
await fresh('v1');await fresh('v2');await fresh('v3');await fresh('v4');await fresh('v5');
env.EXT_AI_OPP_USER='100';env.EXT_AI_OPP_TRIES='100';env.EXT_AI_OPP_GLOBAL='1000';
/* ① はじめは止まっている（切りかえが無い）：送らない・手で入れる方法を案内する */
for(const [lab,patch] of [['契約の確認の印が無い',{EXT_AI_CONTRACT_OK:undefined}],['選出画面の読み取りの切りかえが無い',{EXT_AI_OPP:undefined}]]){
  const keep={...env};Object.assign(env,patch);for(const k of Object.keys(patch))if(patch[k]===undefined)delete env[k];
  aiCalls=0;const r=await shot(TK.v1);
  ok(r[0]===503&&r[1].disabled===true&&aiCalls===0,'G05 '+lab+'なら AI に送らない（'+r[0]+'・'+aiCalls+'回）');
  ok(/手で入れる|タイプで探して/.test(r[1].error||''),'G05 止めているときは、手で入れる方法を案内する');
  Object.keys(env).forEach(k=>delete env[k]);Object.assign(env,keep)}
ok(await c1(`SELECT COUNT(*) AS c FROM ext_ai_try WHERE uid='u_v1'`)===0,'G05 止めているときは、利用者の回数も使わない');
/* ② 1回の操作で送る数の上限（予備のモデルを含む）：会社がずっと混んでいても、3回で止める */
aiMode='fail';aiCalls=0;env.GEMINI_MODEL='gemini-x';
const M0=WM.default;let models=[{name:'models/gemini-2.5-flash'},{name:'models/gemini-3.0-flash'},{name:'models/gemini-3.1-flash'},{name:'models/gemini-3.2-flash'}];
const f0=globalThis.fetch;globalThis.fetch=async(u,o)=>{if(String(u).includes('/models?'))return new Response(JSON.stringify({models:models.map(m=>({...m,supportedGenerationMethods:['generateContent']}))}));return f0(u,o)};
let r=await shot(TK.v2);
const uncapped=aiCalls;ok(uncapped>=2,'（確かめの前提）上限を下げなければ予備のモデルにも送る（'+uncapped+'回）');
env.EXT_AI_OPP_MAX_CALLS='1';aiCalls=0;r=await shot(TK.v2);
ok(aiCalls===1,'G05 1回の操作で AI に送る数の上限を守る（上限1で '+aiCalls+'回）');delete env.EXT_AI_OPP_MAX_CALLS;
ok(r[0]===503,'G05 上限で止めたら、混雑として知らせる（'+r[0]+'）');
globalThis.fetch=f0;delete env.GEMINI_MODEL;aiMode='ok';
/* ③ 全体の1日の上限（AI に送る数）：上限で止め、利用者の回数は使わない（成功の枠を戻す） */
const dayK=async()=>{const d=new Date(clock+9*3600e3).toISOString().slice(0,10);const x=await db.prepare(`SELECT n FROM ext_ai_calls WHERE k=?`).bind('d|'+d).first();return x?x.n:0};
const used=await dayK();env.EXT_AI_DAY_CALLS=String(used+2);aiCalls=0;
r=await shot(TK.v3);ok(r[0]===200,'1日の上限の手前は読める');
r=await shot(TK.v3);ok(r[0]===200,'1日の上限ちょうどまで読める');
r=await shot(TK.v3);ok(r[0]===503&&aiCalls===2,'G05 全体の1日の上限を超えて AI に送らない（'+r[0]+'・'+aiCalls+'回）');
ok(await dayK()===used+2,'G05 数は上限を超えない（'+(await dayK())+'）');
ok(await c1(`SELECT COUNT(*) AS c FROM opp_reads WHERE uid='u_v3'`)===2,'G05 送れなかった操作は、利用者の成功の枠を使わない');
env.EXT_AI_DAY_CALLS='100000';
/* ④ 1か月の上限 */
const monN=async()=>{const m=new Date(clock+9*3600e3).toISOString().slice(0,7);const x=await db.prepare(`SELECT n FROM ext_ai_calls WHERE k=?`).bind('m|'+m).first();return x?x.n:0};
env.EXT_AI_MONTH_CALLS=String(await monN());aiCalls=0;const d0=await dayK();
r=await shot(TK.v4);ok(r[0]===503&&aiCalls===0,'G05 1か月の上限で止める（'+r[0]+'）');
ok(await dayK()===d0,'G05 1か月で止めたとき、1日の数も戻す');
env.EXT_AI_MONTH_CALLS='100000';
/* ⑤ 同時に送る数：1 にすると、同時の2つ目は混雑として止める（AI には1回だけ） */
env.EXT_AI_CONCURRENCY='1';aiDelay=200;aiCalls=0;
const both=await Promise.all([shot(TK.v5),(async()=>{await new Promise(r=>setTimeout(r,30));return shot(TK.v5)})()]);
ok(both.filter(x=>x[0]===200).length===1&&both.filter(x=>x[0]===503).length===1&&aiCalls===1,'G05 同時に送る数の上限（'+both.map(x=>x[0])+'・'+aiCalls+'回）');
r=await shot(TK.v5);ok(r[0]===200,'G05 終わった呼び出しは数えない（次は読める）');
env.EXT_AI_CONCURRENCY='50';aiDelay=0;
/* ⑥ 会社ごと・種類ごとの数が残る（お金の見積もりに使う） */
ok(!!await db.prepare(`SELECT n FROM ext_ai_calls WHERE k LIKE 'p|%|gemini|opp'`).first(),'G05 会社・種類ごとの数を数えている');
/* ⑦ 運営の処理（記事の集め直し・お知らせ）も同じ切りかえ：EXT_AI_OPERATOR が無ければ送らない */
{delete env.EXT_AI_OPERATOR;aiCalls=0;let threw=null;
  try{await WM.__ai.gemTextForTest(env,{contents:[{parts:[{text:'x'}]}]})}catch(e){threw=e}
  ok(threw&&threw.aiStop&&aiCalls===0,'G05 運営の処理も、切りかえが無ければ AI に送らない');
  env.EXT_AI_OPERATOR='1'}
console.log(process.exitCode?'aiquota: NG':'aiquota: OK（'+n+'項目）');
