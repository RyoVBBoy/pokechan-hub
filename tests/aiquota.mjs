// G05（T29〜T31）：外部の AI を呼ぶ前の枠取り（同時に送っても1日の上限・費用の上限を超えない）。AI は本物を呼ばず、にせの返事で数える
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
const w=(await import(path.join(ROOT,'worker/dist/worker.js'))).default;
const db=makeD1();const env={DB:db,FIREBASE_PROJECT_ID:PID,APP_TOKEN:'t',ADMIN_TOKEN:'admin-secret-123',GEMINI_API_KEY:'test-key',EXT_AI_OPP_USER:'5',EXT_AI_OPP_TRIES:'8',EXT_AI_OPP_GLOBAL:'40'};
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
ok(okN===5&&ngN===15,'T29 同時の20件のうち通るのは上限の5件だけ（通った '+okN+'・断った '+ngN+'）');
ok(aiCalls===5,'T29 AI を呼んだ回数も5回だけ（'+aiCalls+'回）');
ok(await c1(`SELECT COUNT(*) AS c FROM opp_reads WHERE uid='u_u1'`)===5,'T29 成功の記録は5件');
/* 2. 上限を超えた人にも、試した回数が残る（同じ人が断られ続けても、AI は呼ばれない） */
aiCalls=0;rs=await Promise.all(Array.from({length:3},()=>shot(TK.u1)));
ok(rs.every(r=>r[0]===429)&&aiCalls===0,'T29 上限のあとは AI を呼ばない');
/* 3. AI が失敗したときは成功の枠を戻す。ただし「試した回数」は戻さない（失敗を送り続けて費用をかけさせない） */
aiMode='fail';aiCalls=0;aiDelay=0;
let f=await shot(TK.u2);ok(f[0]===503||f[0]===502,'AI が失敗すると失敗を返す（'+f[0]+'）');
ok(await c1(`SELECT COUNT(*) AS c FROM opp_reads WHERE uid='u_u2'`)===0,'T30 失敗では成功の枠を使わない（戻す）');
ok(await c1(`SELECT COUNT(*) AS c FROM ext_ai_try WHERE uid='u_u2'`)===1,'T30 試した回数は残る');
for(let i=0;i<9;i++)await shot(TK.u2);
ok(await c1(`SELECT COUNT(*) AS c FROM ext_ai_try WHERE uid='u_u2'`)<=8,'T30 試せる回数（8）を超えない（'+await c1(`SELECT COUNT(*) AS c FROM ext_ai_try WHERE uid='u_u2'`)+'）');
const before=aiCalls;f=await shot(TK.u2);ok(f[0]===429&&aiCalls===before,'T30 失敗を続けても、試せる回数のあとは AI を呼ばない（'+f[0]+'）');
/* 4. 全員の1日の合計（ここでは12に下げる）：u1 の試行8＋u2 の試行8で、すでに16件に達しているので、別の人は断る */
env.EXT_AI_OPP_GLOBAL='12';aiMode='ok';aiCalls=0;f=await shot(TK.u3);
ok(f[0]===503&&f[1].busy===true&&aiCalls===0,'T31 全員の1日の合計に達したら、別の人にも AI を呼ばない（'+f[0]+'・busy='+f[1].busy+'）');
/* 5. 24時間たてば戻る */
clock+=25*3600e3;aiCalls=0;f=await shot(TK.u3);ok(f[0]===200&&aiCalls===1,'T31 24時間たつと、また読める（'+f[0]+'）');
console.log(process.exitCode?'aiquota: NG':'aiquota: OK（'+n+'項目）');
