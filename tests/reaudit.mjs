// 第1〜3段の変更の再点検（2026/12/02）：乱用・送り直し・失敗・前の版の画面との食い違い。サーバーだけ
import path from 'node:path';
import {makeD1} from './d1mock.mjs';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const URL0='file://'+path.join(ROOT,'dist/index.html');
const PID='pokechan-test',SHOT=process.env.SHOT||'';
const enc=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const kp=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...(await crypto.subtle.exportKey('jwk',kp.publicKey)),kid:'k1',use:'sig',alg:'RS256'};
const T0=Math.floor(Date.now()/1000);
const tok=async uid=>{const h=enc({alg:'RS256',kid:'k1',typ:'JWT'}),p=enc({iss:'https://securetoken.google.com/'+PID,aud:PID,sub:uid,iat:T0-10,exp:T0+3600,auth_time:T0-10,email:uid+'@example.com'});
  return h+'.'+p+'.'+Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',kp.privateKey,new TextEncoder().encode(h+'.'+p))).toString('base64url')};
globalThis.caches={default:{match:async()=>null,put:async()=>{}}};
const realFetch=globalThis.fetch;
globalThis.fetch=async u=>String(u).includes('securetoken@system.gserviceaccount.com')?new Response(JSON.stringify({keys:[jwk]})):new Response('',{status:404});
const w=(await import(path.join(ROOT,'worker/dist/worker.js'))).default;
const env={DB:makeD1(),FIREBASE_PROJECT_ID:PID,APP_TOKEN:'t',ADMIN_TOKEN:'admin-secret-123'};
let clock=Date.now()-6e4;const realNow=Date.now;Date.now=()=>clock;
const call=async(p,t,body)=>{clock+=3e3;const h={'content-type':'application/json','cf-connecting-ip':'10.1.0.1',origin:'null'};if(t)h.authorization='Bearer '+t;
  const r=await w.fetch(new Request('https://x.dev'+p,{method:body?'POST':'GET',headers:h,body:body?JSON.stringify(body):undefined}),env,{waitUntil(){}});return[r.status,await r.json().catch(()=>({}))]};
let n=0;const fail=m=>{console.error('NG',m);process.exitCode=1};const ok=(c,m)=>{n++;if(!c)fail(m)};

let ipN=0;
/* 管理用の合言葉の総当たり止め（同じ接続元で8回）に当たらないよう、呼ぶたびに接続元を変える */
const raw=async(p,{method='GET',body,auth,admin}={})=>{clock+=3e3;const h={'content-type':'application/json','cf-connecting-ip':'10.7.'+((++ipN>>8)&255)+'.'+(ipN&255),origin:'null'};
  if(auth)h.authorization='Bearer '+auth;if(admin)h['x-admin-token']=admin;
  const r=await w.fetch(new Request('https://x.dev'+p,{method,headers:h,body:body?JSON.stringify(body):undefined}),env,{waitUntil(){}});return[r.status,await r.json().catch(()=>({}))]};
const TK={};
const users=['alice','bob','carol',...Array.from({length:22},(_,i)=>'s'+String(i).padStart(2,'0'))];
for(const h of users){TK[h]=await tok('u_'+h);await raw('/api/me',{method:'POST',auth:TK[h],body:{handle:h,name:h,bio:'',agree:true}})}
const db=env.DB,c=async q=>(await db.prepare(q).first()).c;
/* 1. 知らない人への最初のメッセージは1日20人まで。断ったときに空の会話を残さない。フォローし合う人は数えない */
{let last;for(let i=0;i<21;i++){clock+=3e3;last=await raw('/api/dm/send',{method:'POST',auth:TK.alice,body:{to:'s'+String(i).padStart(2,'0'),body:'はじめまして'}});if(i<20)ok(last[0]===200,'リクエスト '+(i+1)+'人目は送れる')}
  ok(last[0]===429,'21人目は断る '+JSON.stringify(last));
  ok(!await c(`SELECT COUNT(*) AS c FROM dm_convs WHERE pair LIKE '%u_s20%'`),'断ったときに空の会話を残さない');
  await raw('/api/follow',{method:'POST',auth:TK.s21,body:{handle:'alice'}});clock+=3e3;
  ok((await raw('/api/dm/send',{method:'POST',auth:TK.alice,body:{to:'s21',body:'フォローありがとう'}}))[0]===200,'フォローしてくれた人には、上限のあとも送れる');
  clock+=3e3;ok((await raw('/api/dm/send',{method:'POST',auth:TK.alice,body:{to:'s00',body:'2通目'}}))[0]===200,'すでにある会話には送れる')}
/* 2. 前の版の画面（新しい項目を送らない）でも動く */
{clock+=16e3;const n1=await raw('/api/notes',{method:'POST',auth:TK.bob,body:{body:'前の版の投稿'}});ok(n1[0]===200,'cid・game・att なしの投稿');
  const g=(await raw('/api/notes/'+n1[1].id,{}))[1].note;ok(g.game==='pokechamp'&&!g.att,'前の版の投稿はポケモンチャンピオンズ・添付なし');
  await raw('/api/follow',{method:'POST',auth:TK.carol,body:{handle:'bob'}});clock+=3e3;
  const d1=await raw('/api/dm/send',{method:'POST',auth:TK.bob,body:{to:'carol',body:'前の版のメッセージ'}});ok(d1[0]===200&&!d1[1].dup,'cid なしのメッセージ');
  const l=(await raw('/api/dm',{auth:TK.carol}))[1];ok(l.convs.some(x=>x.id===d1[1].conv),'kind なしの一覧（前の版）に、フォローしている人の会話が出る');
  await raw('/api/me/favs',{method:'POST',auth:TK.bob,body:{favs:{'6':{on:1,at:9000}}}});
  await raw('/api/me/favs',{method:'POST',auth:TK.bob,body:{favs:{'6':{on:0,at:100},'25':{on:1}}}});
  const f=(await raw('/api/me/favs',{auth:TK.bob}))[1].favs;ok(f['6'].on===1&&f['25'],'前の版の古い中身を送られても、新しいほうを残す '+JSON.stringify(f))}
/* 3. 送信の番号の使い回し：同じ人が同じ番号で別の文を送っても、前の1件を返す（2つに増やさない・文を書きかえない） */
{clock+=3e3;const a=await raw('/api/dm/send',{method:'POST',auth:TK.bob,body:{to:'carol',body:'もとの文',cid:'reuseCID00001'}});
  clock+=3e3;const b=await raw('/api/dm/send',{method:'POST',auth:TK.bob,body:{to:'carol',body:'書きかえた文',cid:'reuseCID00001'}});
  ok(b[1].dup&&b[1].msg.id===a[1].msg.id&&b[1].msg.body==='もとの文','同じ番号は前の1件（中身は変えない）');
  clock+=16e3;const n=await raw('/api/notes',{method:'POST',auth:TK.bob,body:{body:'もとの投稿',cid:'noteReuse0001'}});
  clock+=16e3;const n2=await raw('/api/notes',{method:'POST',auth:TK.bob,body:{body:'別の投稿',cid:'noteReuse0001'}});
  ok(n2[1].dup&&n2[1].id===n[1].id&&(await raw('/api/notes/'+n[1].id,{}))[1].note.body==='もとの投稿','投稿も同じ（書きかえない）');
  await raw(`/api/notes/${n[1].id}/delete`,{method:'POST',auth:TK.bob});clock+=16e3;
  const n3=await raw('/api/notes',{method:'POST',auth:TK.bob,body:{body:'消したあと',cid:'noteReuse0001'}});ok(n3[0]===200&&!n3[1].dup,'消した投稿の番号は、また使える')}
/* 4. 添付：会話に入っていない人はグループに送れない（添付つきでも） */
{const gr=await raw('/api/dm/group',{method:'POST',auth:TK.bob,body:{title:'添付の確認',handles:['carol']}});
  const team={game:'pokechamp',kind:'team',v:1,data:{name:'x',mons:[{no:445}]}};clock+=3e3;
  ok((await raw('/api/dm/send',{method:'POST',auth:TK.alice,body:{conv:gr[1].conv,body:'',att:team}}))[0]===404,'メンバーでない人は添付つきでも送れない');
  ok((await raw('/api/dm/send',{method:'POST',auth:TK.carol,body:{conv:gr[1].conv,body:'',att:team}}))[0]===200,'メンバーは送れる')}
console.log(process.exitCode?'reaudit: NG':`reaudit: OK（${n}項目）`);
