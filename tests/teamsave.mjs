// G02：パーティの同時保存（読んだときの版 base のままのときだけ入る）。サーバーだけ。画面なし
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
const TK={};for(const h of['ann','bob']){TK[h]=await tok('u_'+h);await raw('/api/me',{method:'POST',auth:TK[h],body:{handle:h,name:h,bio:'',agree:true}})}
const L=(a,b)=>({cur:0,list:[{name:'',team:a.map(no=>({no})),at:1},{name:'',team:b.map(no=>({no})),at:1},{name:'',team:[],at:0}]});
const put=(h,t,at,base)=>raw('/api/me/teams',{method:'POST',auth:TK[h],body:{teams:t,updated_at:at,...(base===undefined?{}:{base})}});
const get=async h=>(await raw('/api/me/teams',{auth:TK[h]}))[1];
const NOW=Date.now();
/* 1. はじめての保存（base 0）と、同じ版からの2つの保存：先の1つだけが入り、あとの方は409（読み直して合わせる） */
let r=await put('ann',L([445],[]),NOW+10,0);ok(r[0]===200,'最初の保存（base 0）が入る '+r[0]);
const v1=(await get('ann')).updated_at;ok(v1===NOW+10,'版が返る');
const [x,y]=await Promise.all([put('ann',L([445,6],[]),NOW+20,v1),put('ann',L([445],[149]),NOW+30,v1)]);
ok([x[0],y[0]].sort().join()==='200,409','同じ版から同時に来た2つは、1つだけ入る（'+x[0]+','+y[0]+'）');
let g=await get('ann');
const winner=x[0]===200?'x':'y';
ok(JSON.stringify(g.teams.list.map(s=>s.team.map(t=>t.no)))===JSON.stringify(winner==='x'?[[445,6],[],[]]:[[445],[149],[]]),'入ったのは先に来た1つ（もう一方に上書きされない）'+JSON.stringify(g.teams.list.map(s=>s.team.map(t=>t.no))));
const lose=winner==='x'?y:x;ok(lose[1].newer===true&&lose[1].updated_at===g.updated_at,'断った答えに、いまの版が入っている');
/* 2. 版が新しい（時計が先に進んでいる）側が、別の端末の変更を知らないまま上書きしない（前は時刻が新しければ通っていた） */
r=await put('ann',L([1],[2]),NOW+99999,v1);ok(r[0]===409,'古い版を読んだまま、時刻だけ新しい保存は通らない（'+r[0]+'）');
/* 3. 読み直して合わせた版（base＝いまの版）なら入る */
r=await put('ann',L([445,6],[149]),NOW+100000,g.updated_at);ok(r[0]===200,'読み直した版からの保存は入る');
/* 4. 前の版の端末（base なし）は前のきまり：いまより古くなければ入る。古ければ409 */
const cur=(await get('ann')).updated_at;
r=await put('ann',L([9],[]),cur-1);ok(r[0]===409,'base なし：古い時刻は409');
r=await put('ann',L([9],[]),cur+1);ok(r[0]===200,'base なし：新しい時刻は入る');
/* 5. 人ごとに別（bob の保存が ann に影響しない・bob のはじめての保存は base 0 で入る） */
r=await put('bob',L([25],[]),NOW+5,0);ok(r[0]===200,'別の人の最初の保存');
ok(JSON.stringify((await get('ann')).teams.list[0].team)===JSON.stringify([{no:9}]),'ほかの人の保存で変わらない');
/* 6. お気に入りだけ先に作った行（updated_at 0）にも最初の保存が入る */
r=await raw('/api/me/favs',{method:'POST',auth:TK.bob,body:{favs:{'6':{on:1,at:5}}}});ok(r[0]===200,'お気に入りの保存');
const TKc=await tok('u_cat');await raw('/api/me',{method:'POST',auth:TKc,body:{handle:'cat',name:'cat',bio:'',agree:true}});
await raw('/api/me/favs',{method:'POST',auth:TKc,body:{favs:{'6':{on:1,at:5}}}});
r=await raw('/api/me/teams',{method:'POST',auth:TKc,body:{teams:L([7],[]),updated_at:NOW+7,base:0}});ok(r[0]===200,'お気に入りだけある行に、はじめてのパーティが入る（'+r[0]+'）');
ok(JSON.stringify((await raw('/api/me/favs',{auth:TKc}))[1].favs)===JSON.stringify({'6':{on:1,at:5}}),'お気に入りは消えない');
/* 7. 前の版の端末（base なし）が、新しい版の端末がほかの枠に入れた変更を消さない（枠ごとに合わせる） */
{const TKd=await tok('u_dan');await raw('/api/me',{method:'POST',auth:TKd,body:{handle:'dan',name:'dan',bio:'',agree:true}});
  const S=(a,b,at0,at1)=>({cur:0,list:[{name:'',team:a.map(no=>({no})),at:at0},{name:'',team:b.map(no=>({no})),at:at1},{name:'',team:[],at:0}]});
  let q=await raw('/api/me/teams',{method:'POST',auth:TKd,body:{teams:S([1],[2],NOW+1,NOW+1),updated_at:NOW+1,base:0}});ok(q[0]===200,'dan の最初の保存');
  /* 新しい版の端末：枠1 を変える（時刻 NOW+50） */
  q=await raw('/api/me/teams',{method:'POST',auth:TKd,body:{teams:S([1],[3],NOW+1,NOW+50),updated_at:NOW+50,base:NOW+1}});ok(q[0]===200,'新しい版：枠1 の変更');
  /* 前の版の端末（2026/11/12〜12/02 の版＝枠の時刻 at は送るが base は送らない）：枠0 だけ変え、枠1 は古いまま全体を送る */
  q=await raw('/api/me/teams',{method:'POST',auth:TKd,body:{teams:S([9],[2],NOW+60,NOW+1),updated_at:NOW+60}});
  ok(q[0]===200,'前の版の保存は受け付ける（'+q[0]+'）');
  const g2=(await raw('/api/me/teams',{auth:TKd}))[1].teams.list.map(s=>s.team.map(t=>t.no).join());
  ok(g2[1]==='3','前の版の端末の保存で、新しい版がほかの枠に入れた変更を消さない '+JSON.stringify(g2));
  ok(g2[0]==='9','前の版の端末が変えた枠は入る '+JSON.stringify(g2))}
console.log(process.exitCode?'teamsave: NG':'teamsave: OK（'+n+'項目）');
