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
/* 3. 送信の番号の使い回し：同じ人が同じ番号で別の文を送ったら断る（G03。2つに増やさない・文を書きかえない） */
{clock+=3e3;const a=await raw('/api/dm/send',{method:'POST',auth:TK.bob,body:{to:'carol',body:'もとの文',cid:'reuseCID00001'}});
  clock+=3e3;const b=await raw('/api/dm/send',{method:'POST',auth:TK.bob,body:{to:'carol',body:'書きかえた文',cid:'reuseCID00001'}});
  ok(b[0]===409&&!b[1].dup&&(await env.DB.prepare(`SELECT COUNT(*) AS c FROM dm_msgs WHERE cid='reuseCID00001'`).first()).c===1&&(await env.DB.prepare(`SELECT body FROM dm_msgs WHERE cid='reuseCID00001'`).first()).body==='もとの文','G03 同じ番号で別の文は断る（2つに増やさない・もとの文は変えない）');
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
/* 5. 前からの投稿・メッセージにも、検索用にそろえた本文を少しずつ入れる（1時間に1回・500件ずつ）。入れている途中も結果は欠けない・権限はそのまま */
{const N=1050,t0=clock;const st=[];
  for(let i=0;i<N;i++)st.push(db.prepare(`INSERT INTO notes(uid,body,created_at,hidden,game) VALUES('u_bob',?,?,0,'pokechamp')`).bind(i%3===0?`ガブリアス古い投稿${i}`:`ほかの話${i}`,t0+i));
  await db.batch(st);
  await db.prepare(`UPDATE notes SET bnorm=NULL WHERE body LIKE '%古い投稿%' OR body LIKE 'ほかの話%'`).run();
  const conv=(await db.prepare(`SELECT conv_id FROM dm_members WHERE uid='u_carol' LIMIT 1`).first()).conv_id;
  await db.prepare(`INSERT INTO dm_msgs(conv_id,uid,body,created_at) VALUES(?,?,?,?)`).bind(conv,'u_bob','ガブリアスの古いメッセージ',t0).run();
  const q=async s=>(await raw('/api/search?q='+encodeURIComponent(s),{}))[1];
  ok(!(await q('がぶりあす古い')).notes.length,'入れる前は、ひらがなでは前の投稿が見つからない（前の作り）');
  ok((await q('ガブリアス古い')).notes.length===20,'入れる前も、同じ書き方なら見つかる（欠けない）');
  const waits=[];const run=()=>w.scheduled({cron:'47 * * * *',scheduledTime:Date.now()},env,{waitUntil(p){waits.push(p)}}).then(()=>Promise.all(waits.splice(0)));
  await run();ok(await c(`SELECT COUNT(*) AS c FROM notes WHERE bnorm IS NULL`)>0,'1回に500件まで（全部を一度にしない）');
  await run();await run();
  ok(!await c(`SELECT COUNT(*) AS c FROM notes WHERE bnorm IS NULL`)&&!await c(`SELECT COUNT(*) AS c FROM dm_msgs WHERE bnorm IS NULL`),'数回で全部に入る');
  const p1=await q('がぶりあす古い');ok(p1.notes.length===20&&p1.next,'入れたあとは、ひらがなで前の投稿も見つかる（20件ずつ）');
  let seen=new Set(p1.notes.map(x=>x.id)),nx=p1.next,pages=1;
  while(nx&&pages<30){const pj=(await raw('/api/search?q='+encodeURIComponent('がぶりあす古い')+'&before='+nx,{}))[1];pj.notes.forEach(x=>seen.add(x.id));nx=pj.next;pages++}
  ok(seen.size===Math.ceil(N/3),'続きを読むと、重ならず全部そろう '+seen.size);
  ok((await raw('/api/dm/search?q='+encodeURIComponent('がぶりあす'),{auth:TK.carol}))[1].results.some(r=>r.body.includes('古いメッセージ')),'前のメッセージもひらがなで見つかる');
  ok(!(await raw('/api/dm/search?q='+encodeURIComponent('がぶりあす'),{auth:TK.alice}))[1].results.some(r=>r.body.includes('古いメッセージ')),'入っていない会話のメッセージは見つからない（権限はそのまま）');
  const before=(await db.prepare(`SELECT bnorm FROM notes WHERE body='ガブリアス古い投稿0'`).first()).bnorm;await db.prepare(`UPDATE notes SET bnorm='手で入れた' WHERE body='ガブリアス古い投稿0'`).run();
  await run();ok((await db.prepare(`SELECT bnorm FROM notes WHERE body='ガブリアス古い投稿0'`).first()).bnorm==='手で入れた','入っている行は書きかえない');
  const t=performance.now();await q('がぶりあす古い');const dt=performance.now()-t;ok(dt<2000,'検索の速さ（1000件で2秒未満） '+Math.round(dt)+'ms')}
console.log(process.exitCode?'reaudit: NG':`reaudit: OK（${n}項目）`);
