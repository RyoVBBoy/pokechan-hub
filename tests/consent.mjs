// G10：利用規約・プライバシーポリシーの版と同意（同意した版が古い人は、見ることはできるが書きこめない）。サーバー＋画面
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
const w=(await import(path.join(ROOT,'worker/dist/worker.js'))).default;
const db=makeD1();const env={DB:db,FIREBASE_PROJECT_ID:PID,APP_TOKEN:'t',ADMIN_TOKEN:'admin-secret-123'};
let clock=Date.now()-6e4;Date.now=()=>clock;
let ipN=0,n=0;const ok=(c,m)=>{n++;if(!c){console.error('NG',m);process.exitCode=1}};
const raw=async(p,{method='GET',body,auth}={})=>{clock+=3e3;const h={'content-type':'application/json','cf-connecting-ip':'10.5.'+((++ipN>>8)&255)+'.'+(ipN&255),origin:'null'};if(auth)h.authorization='Bearer '+auth;
  const r=await w.fetch(new Request('https://x.dev'+p,{method,headers:h,body:body?JSON.stringify(body):undefined}),env,{waitUntil(){}});return[r.status,await r.json().catch(()=>({}))]};
import fs from 'node:fs';
const c1=async q=>(await db.prepare(q).first()).c;
const TK={};for(const h of['old','neu']){TK[h]=await tok('u_'+h);ok((await raw('/api/me',{method:'POST',auth:TK[h],body:{handle:h,name:h,bio:'',agree:true}}))[0]===200,'プロフィール '+h)}
const ver=(fs.readFileSync(path.join(ROOT,'worker/src/auth.js'),'utf8').match(/const LEGAL_VER='([^']+)'/)||[])[1];
const sver=(fs.readFileSync(path.join(ROOT,'src/js/30-legal.js'),'utf8').match(/const LEGAL_VER='([^']+)'/)||[])[1];
ok(ver&&ver===sver,'サーバーとサイトの版が同じ（'+ver+'・'+sver+'）');
ok(await c1(`SELECT COUNT(*) AS c FROM users WHERE uid='u_neu' AND agree_ver='${ver}'`)===1,'新しく作った人は、いまの版に同意した記録');
let r=await raw('/api/me',{auth:TK.neu});ok(r[1].user.need_consent===false,'いまの版に同意した人は、同意のお願いなし');
/* 前の版に同意した人（前からの利用者）をまねる */
await db.prepare(`UPDATE users SET agree_ver=NULL WHERE uid='u_old'`).run();
r=await raw('/api/me',{auth:TK.old});ok(r[1].user.need_consent===true&&r[1].user.legal_ver===ver,'前の版の人には、同意のお願い '+JSON.stringify(r[1].user));
r=await raw('/api/notes',{method:'POST',auth:TK.old,body:{body:'書けるかな'}});ok(r[0]===403&&r[1].consent===true,'G10 前の版のままでは投稿できない（'+r[0]+'）');
r=await raw('/api/dm/send',{method:'POST',auth:TK.old,body:{to:'neu',body:'こんにちは'}});ok(r[0]===403&&r[1].consent===true,'G10 前の版のままではメッセージを送れない（'+r[0]+'）');
r=await raw('/api/tl');ok(r[0]===200,'見ることはできる（タイムライン）');
r=await raw('/api/dm',{auth:TK.old});ok(r[0]===200,'見ることはできる（メッセージの一覧）');
r=await raw('/api/me/consent',{method:'POST',auth:TK.old,body:{ver:'1999-01-01'}});ok(r[0]===409,'古い版への同意は受けない（ページが古いとき）');
r=await raw('/api/me/consent',{method:'POST',auth:TK.old,body:{ver}});ok(r[0]===200&&r[1].user.need_consent===false,'いまの版に同意できる');
r=await raw('/api/notes',{method:'POST',auth:TK.old,body:{body:'同意したので書ける'}});ok(r[0]===200,'同意したあとは投稿できる（'+r[0]+'）');
console.log(process.exitCode?'consent: NG':'consent: OK（'+n+'項目）');
