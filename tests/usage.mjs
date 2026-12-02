// G08：当サイトの使用率と対戦の記録（形式ごと・重なりなし・補正なしの性格・一部の失敗を完全と言わない・1人で数字を動かせない・1日200件を同時でも超えない）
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
const c1=async q=>(await db.prepare(q).first()).c;
const TK={};for(const h of['ua','ub','uc','ud']){TK[h]=await tok('u_'+h);await raw('/api/me',{method:'POST',auth:TK[h],body:{handle:h,name:h,bio:'',agree:true}})}
const battle=(h,fmt,opp,extra={})=>raw('/api/battles',{method:'POST',auth:TK[h],body:{fmt,result:'win',opp,my:[1,4,7],opp_sel:opp.slice(0,fmt==='double'?4:3),my_sel:[1,4,7].slice(0,3),...extra}});
const O=[445,149,6,25,130,94];
/* 1. 同じ6匹をシングルとダブルで記録 → それぞれの形式に1回ずつ（前は形式を見ず、ダブルの分が数えられなかった） */
await battle('ua','single',O);clock+=13e4;await battle('ua','double',O);clock+=13e4;
ok(await c1(`SELECT COUNT(*) AS c FROM usage_seen WHERE uid='u_ua' AND fmt='single'`)===1&&await c1(`SELECT COUNT(*) AS c FROM usage_seen WHERE uid='u_ua' AND fmt='double'`)===1,'G08 同じ日・同じ6匹でも、形式が違えば別に数える');
/* 2. 同じ人・同じ形式・同じ日・同じ6匹を同時に5回 → 1回 */
await Promise.all(Array.from({length:5},(_,i)=>raw('/api/battles',{method:'POST',auth:TK.ub,body:{fmt:'single',result:i%2?'win':'lose',opp:O,my:[1,4,7],opp_sel:[445],my_sel:[1]}})));
ok(await c1(`SELECT COUNT(*) AS c FROM usage_seen WHERE uid='u_ub' AND fmt='single'`)===1,'G08 同時に送っても、同じ人・同じ日・同じ6匹は1回');
/* 3. 1人が何日も同じ相手を記録しても、1匹は「人×日」で数える。3人未満のポケモンは出さない */
await battle('uc','single',O);
let r=await raw('/api/usage?fmt=single',{});
const g=r[1].seen.find(x=>x[0]===445);
ok(r[0]===200&&r[1].v===3&&g&&g[1]===3&&g[3]===3,'G08 3人が見たポケモンが出て、数は「人×日」 '+JSON.stringify(g));
ok(Array.isArray(r[1].method.seen_columns)&&r[1].method.min_users===3&&r[1].method.window_days===30&&/neutral/.test(r[1].method.nature),'G08 集計のしかた（期間・人数の下限・数え方・性格・姿）を返す');
ok(r[1].partial===false&&Array.isArray(r[1].errors),'G08 一部が読めなかったかを返す');
/* 4. 保存したパーティ：形式が分からないと明記し、補正なしの性格も数える */
const set=(up,dn)=>({it:{k:'choicescarf'},mv:[{id:89}],up,dn,sp:[0,32,0,0,2,32]});
for(const [h,up,dn] of [['ua',1,3],['ub',-1,-1],['uc',2,2],['ud',null,null]]){
  await raw('/api/me/teams',{method:'POST',auth:TK[h],body:{teams:{cur:0,list:[{name:'',team:[{no:445,set:{...set(up,dn)}}],at:1}]},updated_at:clock,base:0}});clock+=3e3}
clock+=7*3600e3;r=await raw('/api/usage?fmt=double',{});const sb=r[1].saved_builds[445];
ok(r[1].saved_fmt==='unspecified','G08 保存したパーティは形式が分からないと明記');
ok(sb&&sb.n===4&&sb.nat_n===3&&sb.nat.some(x=>x[0]==='neutral'),'G08 補正なしの性格を数え、分からない性格は数えない '+JSON.stringify(sb&&{n:sb.n,nat_n:sb.nat_n,nat:sb.nat}));
/* 5. 集めの一部が失敗したら、完全な集計として覚えない。前の完全な集計があれば、それを古いと明記して返す */
clock+=7*3600e3;
const prep=db.prepare.bind(db);db.prepare=q=>{if(/FROM battles WHERE fmt=\? AND created_at>\?/.test(q))throw new Error('d1 down');return prep(q)};
r=await raw('/api/usage?fmt=single',{});db.prepare=prep;
ok(r[0]===200&&r[1].stale===true&&Array.isArray(r[1].refresh_failed)&&r[1].refresh_failed.includes('battles'),'G08 一部が失敗したら、前の集計を古いと明記して返す '+JSON.stringify({stale:r[1].stale,f:r[1].refresh_failed}));
const cached=await db.prepare(`SELECT data FROM usage_cache WHERE fmt='single'`).first();ok(!JSON.parse(cached.data).partial,'G08 一部だけの集計は覚えない');
/* 6. 対戦の記録の1日200件は、同時に送っても超えない */
await db.prepare(`CREATE TABLE IF NOT EXISTS battles(id INTEGER PRIMARY KEY AUTOINCREMENT,uid TEXT,fmt TEXT,result TEXT,my TEXT,opp TEXT,my_sel TEXT,opp_sel TEXT,opp_info TEXT,created_at INTEGER)`).run();
for(let i=0;i<197;i++)await db.prepare(`INSERT INTO battles(uid,fmt,result,my,opp,my_sel,opp_sel,opp_info,created_at) VALUES('u_ud','single','win','[]','[1]','[]','[]','{}',?)`).bind(clock).run();
const rs=await Promise.all(Array.from({length:8},(_,i)=>raw('/api/battles',{method:'POST',auth:TK.ud,body:{fmt:'single',result:'win',opp:[445+i],my:[1],opp_sel:[],my_sel:[]}})));
ok(await c1(`SELECT COUNT(*) AS c FROM battles WHERE uid='u_ud'`)===200&&rs.filter(x=>x[0]===429).length===5,'G08 1日200件を同時でも超えない '+rs.map(x=>x[0]).join(','));
console.log(process.exitCode?'usage: NG':'usage: OK（'+n+'項目）');
