// どの呼び出しも、合言葉・ログイン・本人・会話のメンバーを確かめているか（2026/12/01 監査）。サーバーだけ（画面なし）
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
for(const [id,h] of [['uA','alice'],['uB','bob'],['uC','carol']]){TK[h]=await tok(id);ok((await raw('/api/me',{method:'POST',auth:TK[h],body:{handle:h,name:h,bio:'',agree:true}}))[0]===200,'プロフィール '+h)}
/* 1. 管理用：合言葉なし・違う合言葉・ふつうのログインでは、どれも 401（中身を返さない） */
const ADMIN=[['GET','/api/admin/banned'],['GET','/api/admin/collect'],['GET','/api/admin/hits'],['GET','/api/admin/news'],['GET','/api/admin/quota'],['GET','/api/admin/recent'],['GET','/api/admin/reports'],['GET','/api/admin/season-teams'],['GET','/api/admin/tips'],['GET','/api/admin/contacts'],
  ['POST','/api/admin/ban'],['POST','/api/admin/collect/decide'],['POST','/api/admin/collect/find'],['POST','/api/admin/collect/list'],['POST','/api/admin/collect/run'],['POST','/api/admin/collect/source'],['POST','/api/admin/delete'],['POST','/api/admin/dismiss'],
  ['POST','/api/admin/news/post'],['POST','/api/admin/news/run'],['POST','/api/admin/news/src'],['POST','/api/admin/rankbot'],['POST','/api/admin/season-teams'],['POST','/api/admin/seasons'],['POST','/api/admin/tips/hide'],['POST','/api/admin/tips/post'],['POST','/api/admin/official']];
for(const [m,p] of ADMIN){
  for(const [lab,o] of [['合言葉なし',{}],['違う合言葉',{admin:'wrong-token-xxxx'}],['ふつうのログイン',{auth:TK.alice}]]){
    const [s,j]=await raw(p,{method:m,body:m==='POST'?{}:undefined,...o});ok(s===401||s===403,`${m} ${p}：${lab}で断る（${s}）`);ok(!JSON.stringify(j).match(/"(reports|notes|users|hits|contacts|banned)":\[/),`${p}：${lab}で中身を返さない`)}}
/* 2. ログインが要るもの：ログインなしでは 401 */
const NEED=[['GET','/api/me'],['POST','/api/me'],['POST','/api/me/avatar'],['GET','/api/me/bookmarks'],['POST','/api/me/card'],['POST','/api/me/delete'],['POST','/api/me/dmfrom'],['POST','/api/me/dmreceipts'],['GET','/api/me/favs'],['GET','/api/me/memo'],['POST','/api/me/private'],
  ['POST','/api/me/relation'],['GET','/api/me/relations'],['GET','/api/me/teams'],['POST','/api/me/teams'],['GET','/api/dm'],['POST','/api/dm/group'],['GET','/api/dm/search?q=a'],['POST','/api/dm/send'],['GET','/api/dm/unread'],['GET','/api/dm/1'],['GET','/api/dm/with/bob'],
  ['POST','/api/dm/1/read'],['POST','/api/dm/1/leave'],['GET','/api/dm/1/msg/1'],['POST','/api/dm/1/msg/1/report'],['POST','/api/follow'],['POST','/api/follow/answer'],['GET','/api/follow/requests'],['GET','/api/notifs'],['POST','/api/notifs/seen'],
  ['POST','/api/notes'],['POST','/api/notes/1/like'],['POST','/api/notes/1/repost'],['POST','/api/notes/1/bookmark'],['POST','/api/notes/1/delete'],['POST','/api/notes/1/report'],['GET','/api/battles'],['POST','/api/battles'],['POST','/api/battles/1/delete'],['POST','/api/media'],
  ['POST','/api/dm/1/accept'],['POST','/api/dm/1/decline'],['GET','/api/me/gdata?game=testgame&kind=favs'],['POST','/api/me/gdata?game=testgame&kind=favs'],['POST','/api/me/pushpreview'],['GET','/api/me/relations'],['POST','/api/me/relation']];
for(const [m,p] of NEED){const [s]=await raw(p,{method:m,body:m==='POST'?{}:undefined});ok(s===401||(p==='/api/media'&&s>=400),`${m} ${p}：ログインなしは断る（${s}）`)}
/* 3. ほかの人のもの（オブジェクトごとの確かめ） */
const an=(await raw('/api/notes',{method:'POST',auth:TK.alice,body:{body:'アリスの投稿'}}))[1].id;
ok((await raw(`/api/notes/${an}/delete`,{method:'POST',auth:TK.bob}))[0]===404,'ほかの人の投稿は消せない');
ok((await raw(`/api/notes/${an}`,{}))[0]===200,'（消えていない）');
const dm=(await raw('/api/dm/send',{method:'POST',auth:TK.alice,body:{to:'bob',body:'ボブへのひみつ'}}))[1];ok(dm.conv>0,'1対1の会話');
for(const [m,p] of [['POST',`/api/dm/${dm.conv}/accept`],['POST',`/api/dm/${dm.conv}/decline`],['GET',`/api/dm/${dm.conv}`],['GET',`/api/dm/${dm.conv}/msg/${dm.msg.id}`],['POST',`/api/dm/${dm.conv}/msg/${dm.msg.id}/report`],['POST',`/api/dm/${dm.conv}/leave`]]){
  const [s,j]=await raw(p,{method:m,auth:TK.carol,body:m==='POST'?{}:undefined});ok(s===404&&!JSON.stringify(j).includes('ひみつ'),`${m} ${p}：会話に入っていない人は 404（${s}）`)}
ok((await raw('/api/dm/send',{method:'POST',auth:TK.carol,body:{conv:dm.conv,body:'わりこみ'}}))[0]===404,'入っていない会話には送れない');
await raw(`/api/dm/${dm.conv}/read`,{method:'POST',auth:TK.carol});
ok(!(await env.DB.prepare(`SELECT COUNT(*) AS c FROM dm_members WHERE conv_id=? AND uid='uC'`).bind(dm.conv).first()).c,'既読の呼び出しでメンバーにならない');
ok((await raw('/api/dm/search?q='+encodeURIComponent('ひみつ'),{auth:TK.carol}))[1].results.length===0,'ほかの人の会話は検索に出ない');
const bt=await raw('/api/battles',{method:'POST',auth:TK.alice,body:{fmt:'single',result:'win',mine:[3,6,9],opp:[25,26,94],picked:[3,6,9],opp_picked:[25,26,94]}});
if(bt[0]===200){const id=bt[1].id||bt[1].battle&&bt[1].battle.id;
  ok((await raw('/api/battles',{auth:TK.bob}))[1].battles?.every(b=>b.id!==id)!==false,'ほかの人の対戦の記録は一覧に出ない');
  if(id)ok((await raw(`/api/battles/${id}/delete`,{method:'POST',auth:TK.bob}))[0]===404,'ほかの人の対戦の記録は消せない')}
ok((await raw('/api/me/relation',{method:'POST',auth:TK.bob,body:{handle:'alice',kind:'block'}}))[0]===200,'ブロック');
ok((await raw('/api/me/relations',{auth:TK.alice}))[1].block.length===0,'ブロックされたことは、された側の一覧に出ない');
/* 4. 停止中のアカウントは書けない */
await env.DB.prepare(`UPDATE users SET banned=1 WHERE uid='uC'`).run();
for(const [m,p,b] of [['POST','/api/notes',{body:'x'}],['POST','/api/dm/send',{to:'alice',body:'x'}],['POST','/api/me/relation',{handle:'alice',kind:'mute'}],['POST','/api/follow',{handle:'alice'}]]){
  const [s]=await raw(p,{method:m,auth:TK.carol,body:b});ok(s===403,`停止中は ${p} を断る（${s}）`)}
/* 5. 多ゲームの準備：投稿のゲーム（指定なし＝ポケモンチャンピオンズ、一覧にないゲームは断る、?game= でしぼる） */
{clock+=16e3;const p1=(await raw('/api/notes',{method:'POST',auth:TK.alice,body:{body:'ゲームなしの投稿'}}))[1].id;
  clock+=16e3;const p2=(await raw('/api/notes',{method:'POST',auth:TK.alice,body:{body:'共通の投稿',game:''}}))[1].id;
  ok((await raw('/api/notes',{method:'POST',auth:TK.alice,body:{body:'知らないゲーム',game:'efootball'}}))[0]===400,'一覧にないゲームの投稿は断る');
  ok((await raw('/api/notes',{method:'POST',auth:TK.alice,body:{body:'へんな値',game:"x' OR 1=1--"}}))[0]===400,'おかしな値も断る');
  const [,a]=await raw('/api/notes/'+p1,{});ok(a.note.game==='pokechamp','指定なしはポケモンチャンピオンズ '+a.note.game);
  const tl=g=>raw('/api/tl'+(g===undefined?'':'?game='+encodeURIComponent(g)),{}).then(r=>r[1]);
  let j=await tl();ok(j.notes.some(x=>x.id===p1)&&j.notes.some(x=>x.id===p2),'しぼらなければ全部');
  j=await tl('pokechamp');ok(j.notes.some(x=>x.id===p1)&&!j.notes.some(x=>x.id===p2),'ゲームでしぼれる');
  j=await tl('');ok(!j.notes.some(x=>x.id===p1)&&j.notes.some(x=>x.id===p2),'共通の投稿だけにもしぼれる');
  ok((await raw('/api/tl?game=efootball',{}))[0]===400,'一覧にないゲームでしぼるのは断る');
  ok((await raw('/api/search?q='+encodeURIComponent('投稿')+'&game=pokechamp',{}))[1].notes.every(x=>x.game==='pokechamp'),'検索もゲームでしぼれる')}
/* 6. 2つの端末がほぼ同時に送っても、両方の変更が残る（お気に入り・戦術メモ） */
{await raw('/api/me/favs',{method:'POST',auth:TK.alice,body:{favs:{'6':{on:1,at:1000}}}});
  /* 端末A：6を外す（at 2000）、端末B：古い状態のまま25を足す（6 は at 1000 のまま） */
  await raw('/api/me/favs',{method:'POST',auth:TK.alice,body:{favs:{'6':{on:0,at:2000}}}});
  await raw('/api/me/favs',{method:'POST',auth:TK.alice,body:{favs:{'6':{on:1,at:1000},'25':{on:1,at:2100}}}});
  const f=(await raw('/api/me/favs',{auth:TK.alice}))[1].favs;
  ok(f['6'].on===0&&f['25'].on===1,'お気に入り：先の端末の「外した」もあとの端末の「足した」も残る '+JSON.stringify(f));
  await raw('/api/me/memo',{method:'POST',auth:TK.alice,body:{memo:{mon:{'445':{t:'A端末のメモ',at:3000}}}}});
  await raw('/api/me/memo',{method:'POST',auth:TK.alice,body:{memo:{mon:{'445':{t:'古いメモ',at:100},'727':{t:'B端末のメモ',at:3100}}}}});
  const m=(await raw('/api/me/memo',{auth:TK.alice}))[1].memo;
  ok(m.mon['445'].t==='A端末のメモ'&&m.mon['727'].t==='B端末のメモ','戦術メモ：新しいほうを1つずつ残す '+JSON.stringify(m.mon));
  ok(!(await raw('/api/me/favs',{auth:TK.bob}))[1].favs?.['25'],'ほかの人のお気に入りと混ざらない')}
/* 7. アカウントを消すと、ほかの表の uid も残らない（2026/12/01） */
{TK.dave=await tok('uD');await raw('/api/me',{method:'POST',auth:TK.dave,body:{handle:'dave',name:'dave',bio:'',agree:true}});
  const db=env.DB;
  for(const q of ['CREATE TABLE IF NOT EXISTS opp_reads(uid TEXT NOT NULL,created_at INTEGER)','CREATE TABLE IF NOT EXISTS replay_reads(uid TEXT NOT NULL,created_at INTEGER)',
    'CREATE TABLE IF NOT EXISTS usage_seen(uid TEXT NOT NULL,fmt TEXT,nos TEXT,src TEXT,day TEXT,created_at INTEGER)','CREATE TABLE IF NOT EXISTS push_sent(k TEXT PRIMARY KEY,at INTEGER)',
    'CREATE TABLE IF NOT EXISTS contacts(id INTEGER PRIMARY KEY AUTOINCREMENT,kind TEXT,body TEXT,page TEXT,reply TEXT,uid TEXT,who TEXT,ua TEXT,st TEXT DEFAULT \'new\',note TEXT,created_at INTEGER)'])await db.prepare(q).run();
  await db.prepare(`INSERT INTO opp_reads VALUES('uD',1)`).run();await db.prepare(`INSERT INTO replay_reads VALUES('uD',1)`).run();
  await db.prepare(`INSERT INTO usage_seen VALUES('uD','single','[1]','x','d',1)`).run();/* 時刻はいま（古い時刻だと、通知を送るときのたまの掃除〔2%〕で消え、テストがときどき落ちた） */
  await db.prepare(`INSERT INTO push_sent VALUES('uD|like:1',?)`).bind(Date.now()).run();
  await db.prepare(`INSERT INTO push_sent VALUES('uDX|like:1',?)`).bind(Date.now()).run();await db.prepare(`INSERT INTO contacts(kind,body,uid) VALUES('bug','本文','uD')`).run();
  const g=await raw('/api/dm/group',{method:'POST',auth:TK.dave,body:{title:'daveのグループ',handles:['alice','bob']}});
  ok((await raw('/api/me/delete',{method:'POST',auth:TK.dave}))[0]===200,'アカウントを消せる');
  const c=async(q)=>(await db.prepare(q).first()).c;
  ok(!await c(`SELECT COUNT(*) AS c FROM opp_reads WHERE uid='uD'`)&&!await c(`SELECT COUNT(*) AS c FROM replay_reads WHERE uid='uD'`)&&!await c(`SELECT COUNT(*) AS c FROM usage_seen WHERE uid='uD'`),'読み取りの回数・集計のもとを消す');
  ok(!await c(`SELECT COUNT(*) AS c FROM push_sent WHERE k LIKE 'uD|%'`)&&await c(`SELECT COUNT(*) AS c FROM push_sent WHERE k='uDX|like:1'`)===1,'通知の記録を消す（ほかの人の分は消さない）');
  ok(await c(`SELECT COUNT(*) AS c FROM contacts WHERE uid='uD'`)===0&&await c(`SELECT COUNT(*) AS c FROM contacts WHERE body='本文'`)===1,'お問い合わせは残し、この人とのつながりだけ外す');
  if(g[0]===200)ok(await c(`SELECT COUNT(*) AS c FROM dm_convs WHERE owner='uD'`)===0&&await c(`SELECT COUNT(*) AS c FROM dm_convs WHERE id=${g[1].conv}`)===1,'グループはほかのメンバーのために残し、作った人の印を外す');
  const all=(await db.prepare(`SELECT name FROM sqlite_master WHERE type='table'`).all()).results.map(r=>r.name);
  const left=[];for(const t of all){const cols=(await db.prepare(`PRAGMA table_info(${t})`).all()).results.map(r=>r.name);
    for(const col of cols.filter(x=>['uid','src','dst','actor','target','owner'].includes(x))){if(await c(`SELECT COUNT(*) AS c FROM ${t} WHERE ${col}='uD'`))left.push(t+'.'+col)}}
  ok(!left.length,'どの表にも uid が残らない '+left.join(','))}

/* 8. G01：画像・ブックマーク・通報の認可（非公開アカウント・フォロー・ブロック・署名つきの札） */
{
  const JPG=new Uint8Array([0xFF,0xD8,0xFF,0xE0,...Array(300).fill(7)]);
  const up=async t=>{clock+=3e3;const r=await w.fetch(new Request('https://x.dev/api/media?w=4&h=3',{method:'POST',headers:{'content-type':'application/octet-stream','cf-connecting-ip':'10.8.8.'+(++ipN&255),authorization:'Bearer '+t},body:JPG}),env,{waitUntil(){}});return(await r.json()).key};
  const get=async(k,{auth,t}={})=>{clock+=3e3;const h={'cf-connecting-ip':'10.8.9.'+(++ipN&255)};if(auth)h.authorization='Bearer '+auth;const r=await w.fetch(new Request('https://x.dev/m/'+k+(t?'?t='+encodeURIComponent(t):''),{headers:h}),env,{waitUntil(){}});await r.arrayBuffer();return[r.status,r.headers.get('cache-control')||'']};
  for(const [id,h] of [['uP','penny'],['uQ','quinn'],['uR','rex'],['uS','sam'],['uT','tess']]){TK[h]=await tok(id);ok((await raw('/api/me',{method:'POST',auth:TK[h],body:{handle:h,name:h,bio:'',agree:true}}))[0]===200,'G01 プロフィール '+h)}
  const k1=await up(TK.penny);const pn=(await raw('/api/notes',{method:'POST',auth:TK.penny,body:{body:'ペニーの画像つき',media:[k1]}}))[1].id;
  const [s0,c0]=await get(k1);ok(s0===200&&/public/.test(c0)&&!/max-age=3600/.test(c0),'公開のうちは、ログインなしでも画像が見られる（共有の保存は60秒まで）'+c0);
  ok((await raw('/api/me/private',{method:'POST',auth:TK.penny,body:{on:true}}))[0]===200,'ペニーを非公開に');
  ok((await get(k1))[0]===404,'T01 非公開にした直後から、ログインなしでは画像が出ない');
  ok((await get(k1,{auth:TK.rex}))[0]===404,'T01 フォローしていない人には出ない');
  await raw('/api/follow',{method:'POST',auth:TK.sam,body:{handle:'penny'}});
  ok((await get(k1,{auth:TK.sam}))[0]===404,'T01 リクエスト中（許可前）の人には出ない');
  await raw('/api/follow',{method:'POST',auth:TK.quinn,body:{handle:'penny'}});await raw('/api/follow/answer',{method:'POST',auth:TK.penny,body:{handle:'quinn',ok:true}});
  const [sq,cq]=await get(k1,{auth:TK.quinn});ok(sq===200&&/no-store/.test(cq)&&!/public/.test(cq),'T02 許可されたフォロワーには出る。共有の保存には入らない（no-store）'+cq);
  ok((await get(k1,{auth:TK.penny}))[0]===200,'T02 本人には出る');
  /* 札の鍵がないとき（閉じたまま） */
  const env2={...env,ADMIN_TOKEN:''};clock+=3e3;{const r=await w.fetch(new Request('https://x.dev/m/'+k1,{headers:{authorization:'Bearer '+TK.penny,'cf-connecting-ip':'10.8.7.2'}}),env2,{waitUntil(){}});await r.arrayBuffer();ok(r.status===200,'本人は、札の鍵がなくても(状態'+r.status+') Authorization で見られる')}
  const nq=(await raw('/api/notes/'+pn,{auth:TK.quinn}))[1].note;ok(nq&&nq.media[0]&&nq.media[0].t,'T02 許可された人の投稿の読み出しに、署名つきの札がつく');
  const tq=nq.media[0].t;
  ok((await get(k1,{t:tq}))[0]===200,'T02 札つきなら <img> のまま（Authorization なし）で見られる');
  ok((await get(k1,{t:tq.slice(0,-2)+'00'}))[0]===404,'T01 書きかえた札は使えない');
  const nr=(await raw('/api/notes/'+pn,{auth:TK.rex}));ok(nr[0]===404,'T01 許可されていない人は投稿そのものが 404');
  const nanon=(await raw('/api/notes/'+pn,{}));ok(nanon[0]===404,'T01 ログインなしも 404');
  ok(!JSON.stringify((await raw('/api/tl',{auth:TK.rex}))[1]).includes('"t":"'),'T04 許可されていない人の一覧に札が出ない');
  /* 使えるのは30分まで（時計をすすめる）。 */
  clock+=31*60*1e3;ok((await get(k1,{t:tq}))[0]===404,'T04 期限の切れた札は使えない');clock-=0;
  /* G01（2026/12/02 作り直し）：札はその1枚だけ・アドレスに uid を出さない・フォローを外したら期限の前でも通らない */
  {const k2=await up(TK.penny),k3=await up(TK.penny);
    const pn2=(await raw('/api/notes',{method:'POST',auth:TK.penny,body:{body:'2枚の画像',media:[k2,k3]}}))[1].id;
    const nm=(await raw('/api/notes/'+pn2,{auth:TK.quinn}))[1].note.media;const t2=nm.find(x=>x.k===k2).t,t3=nm.find(x=>x.k===k3).t;
    ok(t2&&t3&&t2!==t3,'G01 画像ごとに別の札');
    ok((await get(k2,{t:t2}))[0]===200&&(await get(k3,{t:t2}))[0]===404,'G01 1枚目の札で2枚目は見られない（ほかの画像に使い回せない）');
    ok(!t2.includes('uQ')&&!decodeURIComponent(t2).includes('uQ')&&!Buffer.from(t2.replace(/-/g,'+').replace(/_/g,'/'),'base64').toString('latin1').includes('uQ'),'G01 札（アドレス）に見ている人の uid が出ない');
    ok((await get(k2,{t:t2+'A'}))[0]===404&&(await get(k2,{t:'x'.repeat(60)}))[0]===404,'G01 形のおかしい札は使えない');
    /* フォローを外す（見ている側が外す）→ 期限の前でも通らない */
    await raw('/api/follow',{method:'POST',auth:TK.quinn,body:{handle:'penny',on:false}});
    ok((await get(k2,{t:t2}))[0]===404,'G01 フォローを外したら、前にもらった札（期限の前）でも見られない');
    await raw('/api/follow',{method:'POST',auth:TK.quinn,body:{handle:'penny'}});await raw('/api/follow/answer',{method:'POST',auth:TK.penny,body:{handle:'quinn',ok:true}});
    ok((await get(k2,{t:t2}))[0]===200,'G01 また許可されれば見られる（その時点の関係で決まる）');
    /* 公開に戻すと、ログインなしでも見られる（公開の画像はだれでも）。また非公開にするとすぐ見られない */
    await raw('/api/me/private',{method:'POST',auth:TK.penny,body:{on:false}});
    const [sp,cp]=await get(k2);ok(sp===200&&/public/.test(cp),'G01 公開に戻すと、ログインなしでも見られる（共有の保存は60秒まで）');
    await raw('/api/me/private',{method:'POST',auth:TK.penny,body:{on:true}});
    ok((await get(k2))[0]===404,'G01 また非公開にすると、ログインなしでは見られない（サーバーの答えは、その時点の設定）');
    /* 公開の画像でも、ログインして見ている人とブロックの関係があれば見せない（投稿の見え方と同じ）。ログインなしは見られる */
    const kp=await up(TK.rex);const rn=(await raw('/api/notes',{method:'POST',auth:TK.rex,body:{body:'レックスの公開の画像',media:[kp]}}))[1].id;
    await raw('/api/me/relation',{method:'POST',auth:TK.rex,body:{handle:'sam',kind:'block'}});
    ok((await raw('/api/notes/'+rn,{auth:TK.sam}))[0]===404,'（前提）ブロックした人の投稿は、ログインして見ると見えない');
    ok((await get(kp,{auth:TK.sam}))[0]===404,'G01 公開の画像でも、ブロックの関係にある人がログインして見ると出ない');
    ok((await get(kp))[0]===200,'G01 公開の画像は、ログインなしならだれでも見られる（今までどおり）');
    await raw('/api/me/relation',{method:'POST',auth:TK.rex,body:{handle:'sam',kind:'none'}})}
  /* ブロック・フォロワーの削除 */
  await raw('/api/follow',{method:'POST',auth:TK.tess,body:{handle:'penny'}});await raw('/api/follow/answer',{method:'POST',auth:TK.penny,body:{handle:'tess',ok:true}});
  const tt=(await raw('/api/notes/'+pn,{auth:TK.tess}))[1].note.media[0].t;ok((await get(k1,{t:tt}))[0]===200,'T03 ブロックの前は見られる');
  ok((await raw('/api/me/relation',{method:'POST',auth:TK.penny,body:{handle:'tess',kind:'block'}}))[0]===200,'ペニーがテスをブロック');
  ok((await get(k1,{t:tt}))[0]===404&&(await get(k1,{auth:TK.tess}))[0]===404,'T03 ブロックしたら、前にもらった札でも出ない');
  /* ブックマーク・通報 */
  ok((await raw('/api/notes/'+pn+'/bookmark',{method:'POST',auth:TK.rex,body:{on:true}}))[0]===404,'T05 見られない投稿はブックマークできない');
  ok((await raw('/api/notes/'+pn+'/bookmark',{method:'POST',auth:TK.quinn,body:{on:true}}))[0]===200,'T05 許可されたフォロワーはできる');
  const rc=async()=>(await env.DB.prepare(`SELECT COUNT(*) AS c FROM reports WHERE kind='note' AND target=?`).bind(pn).first()).c;
  ok((await raw('/api/notes/'+pn+'/report',{method:'POST',auth:TK.rex,body:{reason:'その他'}}))[0]===404&&await rc()===0,'T06 見られない投稿は通報できない（通報の記録も作らない）');
  ok((await raw('/api/notes/'+pn+'/report',{method:'POST',auth:TK.quinn,body:{reason:'その他'}}))[0]===200&&await rc()===1,'T06 見られる人は通報できる');
  /* あとで見られなくなっても、前のブックマークは外せる */
  ok((await raw('/api/me/relation',{method:'POST',auth:TK.penny,body:{handle:'quinn',kind:'block'}}))[0]===200,'ペニーがクインをブロック');
  ok((await raw('/api/notes/'+pn+'/bookmark',{method:'POST',auth:TK.quinn,body:{on:false}}))[0]===200,'T05 見られなくなったあとも、ブックマークは外せる');
  /* 管理者は、通報の見直しのために見られる（ふつうの利用者の認可とは別） */
  clock+=3e3;{const r=await w.fetch(new Request('https://x.dev/m/'+k1,{headers:{'x-admin-token':'admin-secret-123','cf-connecting-ip':'10.8.7.1'}}),env,{waitUntil(){}});await r.arrayBuffer();ok(r.status===200&&/no-store/.test(r.headers.get('cache-control')),'管理者の確認は別の道（no-store）')}
}

/* 9. G06：管理者の確かめ（個人のログイン・2段階認証・直近のログイン・取り消し・画像の道・通報された DM の本文） */
{
  const tokAdm=async(uid,{mfa=true,authAgo=5,expIn=3600}={})=>{const h=enc({alg:'RS256',kid:'k1',typ:'JWT'}),nowS=Math.floor(clock/1000),p=enc({iss:'https://securetoken.google.com/'+PID,aud:PID,sub:uid,iat:nowS-10,exp:nowS+expIn,auth_time:nowS-authAgo,email:uid+'@example.com',firebase:mfa?{sign_in_provider:'google.com',sign_in_second_factor:'totp'}:{sign_in_provider:'google.com'}});
    return h+'.'+p+'.'+Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',kp.privateKey,new TextEncoder().encode(h+'.'+p))).toString('base64url')};
  const rq=async(e,p,{method='GET',body,auth,admin,ip}={})=>{clock+=3e3;const h={'content-type':'application/json','cf-connecting-ip':ip||'10.9.'+((++ipN>>8)&255)+'.'+(ipN&255),origin:'null'};if(auth)h.authorization='Bearer '+auth;if(admin)h['x-admin-token']=admin;
    const r=await w.fetch(new Request('https://x.dev'+p,{method,headers:h,body:body?JSON.stringify(body):undefined}),e,{waitUntil(){}});return[r.status,await r.json().catch(()=>({}))]};
  const eP={...env,ADMIN_UIDS:'uAdm1'};
  ok((await rq(eP,'/api/admin/reports',{auth:await tokAdm('uAdm1',{mfa:false})}))[0]===403,'T25 2段階認証なしの個人ログインは入れない');
  ok((await rq(eP,'/api/admin/reports',{auth:await tokAdm('uNobody')}))[0]===401,'T24 ADMIN_UIDS にない人は入れない（2段階認証があっても）');
  ok((await rq(eP,'/api/admin/reports',{auth:await tokAdm('uAdm1')}))[0]===200,'T24 個人のログイン＋2段階認証で入れる');
  const old=await tokAdm('uAdm1',{authAgo:900});
  ok((await rq(eP,'/api/admin/reports',{auth:old}))[0]===200,'見るだけなら、少し前のログインでもよい');
  ok((await rq(eP,'/api/admin/dismiss',{method:'POST',auth:old,body:{kind:'note',id:999}}))[1].reauth===true,'T26 重い操作は直近5分以内のログインが要る（'+'reauth）');
  ok((await rq(eP,'/api/admin/dismiss',{method:'POST',auth:await tokAdm('uAdm1'),body:{kind:'note',id:999}}))[0]===200,'T26 直近のログインなら通る');
  const lg=await env.DB.prepare(`SELECT who,action FROM admin_log WHERE action='dismiss' ORDER BY id DESC LIMIT 1`).first();
  ok(lg&&lg.who==='uid:uAdm1','T26 だれが操作したかが記録に残る（'+JSON.stringify(lg)+'）');
  ok((await rq({...eP,ADMIN_UIDS:'uOther'},'/api/admin/reports',{auth:await tokAdm('uAdm1')}))[0]===401,'T25 ADMIN_UIDS から外すとすぐ使えなくなる（取り消し）');
  /* G06（2026/12/02）：期限切れのログイン・2段階認証の外し方の設定・管理者がだれもいない設定（閉じたまま） */
  ok((await rq(eP,'/api/admin/reports',{auth:await tokAdm('uAdm1',{expIn:-60})}))[0]===401,'G06 期限の切れたログインでは入れない');
  ok((await rq({...eP,ADMIN_MFA_REQUIRED:'0'},'/api/admin/reports',{auth:await tokAdm('uAdm1',{mfa:false})}))[0]===403,'G06 設定で2段階認証を外せない');
  ok((await rq({...env,ADMIN_REQUIRE_PERSONAL:'1'},'/api/admin/reports',{auth:await tokAdm('uAdm1')}))[0]===401&&(await rq({...env,ADMIN_REQUIRE_PERSONAL:'1'},'/api/admin/reports',{admin:'admin-secret-123'}))[0]===401,'G06 個人のログイン必須で ADMIN_UIDS が空なら、だれも入れない（閉じたまま）');
  ok((await rq({...env,ADMIN_TOKEN:'short'},'/api/admin/reports',{admin:'short'}))[0]===401,'G06 短すぎる合言葉（12文字未満）は使えない');
  const eR={...env,ADMIN_UIDS:'uAdm1',ADMIN_REQUIRE_PERSONAL:'1'};
  ok((await rq(eR,'/api/admin/reports',{admin:'admin-secret-123'}))[0]===401,'T24 個人のログインを必須にすると、共有の合言葉は使えない');
  ok((await rq(eR,'/api/admin/reports',{auth:await tokAdm('uAdm1')}))[0]===200,'T24 個人のログインは使える');
  /* 画像の道も同じ決まり：総当たり止め・個人のログイン */
  const kk=await(async()=>{clock+=3e3;const r=await w.fetch(new Request('https://x.dev/api/media?w=4&h=3',{method:'POST',headers:{'content-type':'application/octet-stream','cf-connecting-ip':'10.9.99.1',authorization:'Bearer '+TK.alice},body:new Uint8Array([0xFF,0xD8,0xFF,0xE0,...Array(300).fill(7)])}),env,{waitUntil(){}});return(await r.json()).key})();
  const mget=async(e,{admin,auth,ip}={})=>{clock+=3e3;const h={'cf-connecting-ip':ip};if(admin)h['x-admin-token']=admin;if(auth)h.authorization='Bearer '+auth;const r=await w.fetch(new Request('https://x.dev/m/'+kk,{headers:h}),e,{waitUntil(){}});await r.arrayBuffer();return r.status};
  ok(await mget(env,{admin:'admin-secret-123',ip:'10.99.0.1'})===200,'T24 画像：正しい合言葉で管理者は見られる');
  for(let i=0;i<8;i++)await mget(env,{admin:'wrong-token-'+i+'xxxx',ip:'10.99.0.2'});
  ok(await mget(env,{admin:'admin-secret-123',ip:'10.99.0.2'})!==200,'T24 画像の道にも総当たり止めが効く（まちがえ続けた接続元は止まる）');
  ok(await mget(eR,{admin:'admin-secret-123',ip:'10.99.0.3'})!==200,'T24 個人のログイン必須のとき、画像の道も共有の合言葉では見られない');
  ok(await mget(eR,{auth:await tokAdm('uAdm1'),ip:'10.99.0.4'})===200,'T24 画像：個人のログインなら見られる');
  ok((await env.DB.prepare(`SELECT COUNT(*) AS c FROM admin_log WHERE action='media_view'`).first()).c>=2,'T26 管理者が画像を見たことが記録に残る');
  /* 通報された DM の本文（T27・T28） */
  for(const [id,h] of [['uZ1','zed1'],['uZ2','zed2']]){TK[h]=await tok(id);await raw('/api/me',{method:'POST',auth:TK[h],body:{handle:h,name:h,bio:'',agree:true}})}
  const dm1=(await raw('/api/dm/send',{method:'POST',auth:TK.zed1,body:{to:'zed2',body:'ふつうのひみつ'}}))[1],dm2=(await raw('/api/dm/send',{method:'POST',auth:TK.zed1,body:{conv:dm1.conv,body:'通報されるメッセージ'}}))[1];
  ok((await raw(`/api/dm/${dm1.conv}/msg/${dm2.msg.id}/report`,{method:'POST',auth:TK.zed2,body:{reason:'その他'}}))[0]===200,'zed2 が1件を通報');
  const lst=await rq(env,'/api/admin/reports',{admin:'admin-secret-123',ip:'10.99.1.1'});
  ok(!JSON.stringify(lst[1]).includes('通報されるメッセージ')&&!JSON.stringify(lst[1]).includes('ふつうのひみつ'),'T27 通報の一覧に、メッセージの本文は出ない');
  ok((await rq(env,'/api/admin/reports/evidence?target='+dm1.msg.id,{admin:'admin-secret-123',ip:'10.99.1.1'}))[0]===404,'T27 通報されていないふつうのメッセージは、管理者でも読めない');
  const evb=await rq(env,'/api/admin/reports/evidence?target='+dm2.msg.id,{admin:'admin-secret-123',ip:'10.99.1.1'});
  ok(evb[0]===200&&evb[1].message.body==='通報されるメッセージ'&&!JSON.stringify(evb[1]).includes('ふつうのひみつ'),'T28 通報された1件だけ読める（ほかのメッセージは混ざらない）');
  const el=await env.DB.prepare(`SELECT who,action,detail FROM admin_log WHERE action='dm_evidence' ORDER BY id DESC LIMIT 1`).first();
  ok(el&&/^[0-9a-f]{16}$/.test(el.who)&&!String(el.detail).includes('通報')&&!String(el.detail).includes('ひみつ'),'T28 本文を開いた記録が残る（本文は記録しない）');
  ok((await rq(env,'/api/admin/reports/evidence?target='+dm2.msg.id,{auth:TK.alice,ip:'10.99.1.2'}))[0]===401,'T28 ふつうの利用者は本文を読めない');
}
console.log(process.exitCode?'authz: NG':`authz: OK（${n}項目）`);
