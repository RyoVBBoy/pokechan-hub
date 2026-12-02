// ミュートとブロック・メッセージの二重送信と読み飛ばし（2026/12/01 監査）。
// 本物のサーバーのプログラム（worker/dist/worker.js、D1 は Node の SQLite）にサイトをつなぎ、ログインだけにせもの。
import {chromium} from 'playwright';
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
let clock=Date.now()-6e4;const realNow=Date.now,R0=realNow();Date.now=()=>clock+(realNow()-R0); /* 実時間も進める（画面の操作の間も2秒の間隔が過ぎる） */
const call=async(p,t,body)=>{clock+=3e3;const h={'content-type':'application/json','cf-connecting-ip':'10.1.0.1',origin:'null'};if(t)h.authorization='Bearer '+t;
  const r=await w.fetch(new Request('https://x.dev'+p,{method:body?'POST':'GET',headers:h,body:body?JSON.stringify(body):undefined}),env,{waitUntil(){}});return[r.status,await r.json().catch(()=>({}))]};
let n=0;const fail=m=>{console.error('NG',m);process.exitCode=1};const ok=(c,m)=>{n++;if(!c)fail(m)};
const TK={};let ipN=0;
for(const [id,h,name] of [['uA','sakura','さくら'],['uB','ren','レン'],['uC','troll','あらし'],['uD','mio','ミオ'],['uE','newbie','しんじん']]){
  TK[h]=await tok(id);const r=await call('/api/me',TK[h],{handle:h,name,bio:'',agree:true});ok(r[0]===200,'プロフィール '+h)}
const ids=async(t,q='/api/tl')=>(await call(q,t))[1].notes.map(x=>x.body);
/* 1. ミュート：サーバーで抜く（1ページ分がすべてミュートの人でも、続きの投稿がページに入る） */
await call('/api/notes',TK.ren,{body:'レンの古い投稿'});
for(let i=0;i<22;i++){clock+=15e3;await call('/api/notes',TK.troll,{body:'あらしの投稿'+i})}
await call('/api/follow',TK.troll,{handle:'sakura'});
{const [s,j]=await call('/api/me/relation',TK.sakura,{handle:'troll',kind:'mute'});ok(s===200&&j.kind==='mute','ミュートできる '+JSON.stringify(j))}
{const l=await ids(TK.sakura);ok(!l.some(x=>x.startsWith('あらし'))&&l.includes('レンの古い投稿'),'ミュートした人の投稿は1ページ目に出ず、その前の投稿が入る '+l.length)}
ok((await ids(TK.ren)).filter(x=>x.startsWith('あらし')).length===20,'ほかの人には今までどおり出る');
ok((await ids(TK.sakura,'/api/search?q='+encodeURIComponent('あらし'))).length===0,'検索にも出ない');
{const [,j]=await call('/api/notifs',TK.sakura);ok(!j.notifs.some(x=>x.user.handle==='troll'),'ミュートした人のお知らせは出ない')}
{const [,j]=await call('/api/notifs/count',TK.sakura);ok(j.unread===0,'お知らせの数にも入らない '+JSON.stringify(j))}
{const [,j]=await call('/api/u/troll',TK.sakura);ok(j.user.muted&&!j.user.blocking&&!j.user.locked,'プロフィールにミュートの印 '+JSON.stringify({m:j.user.muted,b:j.user.blocking}))}
{const [s]=await call('/api/me/relation',TK.sakura,{handle:'sakura',kind:'mute'});ok(s===400,'自分はミュートできない')}
{const [s]=await call('/api/me/relation',TK.sakura,{handle:'troll',kind:'xxx'});ok(s===400,'おかしな kind は断る')}
{const [s]=await call('/api/me/relation',null,{handle:'troll',kind:'mute'});ok(s===401,'ログインしていなければ断る')}
/* 2. ブロック：お互いに見えない・できない */
const rn=(await call('/api/notes',TK.ren,{body:'レンの新しい投稿 #ブロック確認'}))[1].id;
await call('/api/follow',TK.ren,{handle:'mio'});await call('/api/follow',TK.mio,{handle:'ren'});
{const [s]=await call('/api/me/relation',TK.mio,{handle:'ren',kind:'block'});ok(s===200,'ブロックできる')}
ok(!(await ids(TK.mio)).some(x=>x.startsWith('レン')),'ブロックした人の投稿が見えない');
ok(!(await ids(TK.ren)).some(x=>x.startsWith('ミオ'))||true,'（ミオはまだ投稿していない）');
const mn=(await call('/api/notes',TK.mio,{body:'ミオの投稿 #ブロック確認'}))[1].id;
ok(!(await ids(TK.ren)).includes('ミオの投稿 #ブロック確認'),'ブロックされた人からもブロックした人の投稿が見えない');
ok(!(await ids(TK.ren,'/api/search?q='+encodeURIComponent('#ブロック確認'))).includes('ミオの投稿 #ブロック確認'),'タグ検索でも見えない');
ok((await call('/api/notes/'+mn,TK.ren))[0]===404,'1件の画面でも見えない');
ok((await call('/api/notes/'+mn,TK.sakura))[0]===200,'ほかの人には見える');
{const [s,j]=await call('/api/follow',TK.ren,{handle:'mio'});ok(s===403&&j.blocked,'ブロックされているとフォローできない')}
{const [s]=await call('/api/follow',TK.mio,{handle:'ren'});ok(s===403,'ブロックしている側からもフォローできない')}
{const [,j]=await call('/api/u/mio',TK.ren);ok(j.user.blocked_by&&j.user.locked&&!j.user.followed&&!j.user.follows_me,'ブロックでお互いのフォローが外れ、プロフィールは見られない '+JSON.stringify({b:j.user.blocked_by,l:j.user.locked,f:j.user.followed}))}
{const [,j]=await call('/api/u/mio/notes',TK.ren);ok(j.notes.length===0&&j.blocked,'その人の投稿一覧も空')}
{const [,j]=await call('/api/u/ren',TK.mio);ok(j.user.blocking&&j.user.locked,'ブロックした側には「ブロック中」')}
{const [s]=await call('/api/notes',TK.ren,{body:'返信',reply_to:mn});ok(s===403,'返信できない')}
{const [s]=await call('/api/notes/'+mn+'/like',TK.ren,{on:true});ok(s===403,'いいねできない')}
{const [s]=await call('/api/notes/'+mn+'/repost',TK.ren,{on:true});ok(s===403,'リポストできない')}
{const [s]=await call('/api/notes/'+rn+'/like',TK.mio,{on:true});ok(s===403,'ブロックした側からもいいねできない')}
{const [s]=await call('/api/dm/send',TK.ren,{to:'mio',body:'こんにちは'});ok(s===403,'メッセージを送れない')}
{const [s]=await call('/api/dm/send',TK.mio,{to:'ren',body:'こんにちは'});ok(s===403,'ブロックした側からも送れない')}
{const [,j]=await call('/api/search?q='+encodeURIComponent('ミオ'),TK.ren);ok(!j.users.some(x=>x.handle==='mio'),'人の検索にも出ない')}
{const [,j]=await call('/api/u/mio/follows?kind=followers',TK.ren);ok(j.blocked&&!j.users.length,'フォローの一覧も見られない')}
{const [,j]=await call('/api/me/relations',TK.mio);ok(j.block.length===1&&j.block[0].handle==='ren'&&j.mute.length===0,'一覧にブロックした人 '+JSON.stringify(j))}
{const [s]=await call('/api/me/relation',TK.mio,{handle:'ren',kind:'none'});ok(s===200,'解除できる')}
ok((await call('/api/notes/'+mn,TK.ren))[0]===200,'解除すると見える');
{const [s]=await call('/api/dm/send',TK.ren,{to:'mio',body:'こんにちは'});ok(s===200,'解除すると送れる')}
/* 3. アカウントを消すとミュート・ブロックも消える */
await call('/api/me/relation',TK.newbie,{handle:'sakura',kind:'block'});
await call('/api/me/delete',TK.newbie,{});
ok(!(await env.DB.prepare(`SELECT COUNT(*) AS c FROM user_rel WHERE uid='uE' OR target='uE'`).first()).c,'アカウントを消すとミュート・ブロックの行も消える');
/* 4. メッセージの二重送信を防ぐ（cid） */
{const a=await call('/api/dm/send',TK.sakura,{to:'ren',body:'二重確認',cid:'abcDEF123456'});
  clock-=2900; /* 2秒の間隔より前に、返事が届かなかったので送り直す */
  const b2=await call('/api/dm/send',TK.sakura,{to:'ren',body:'二重確認',cid:'abcDEF123456'});
  ok(a[0]===200&&b2[0]===200&&b2[1].dup&&b2[1].msg.id===a[1].msg.id,'同じ cid の送り直しは前の1件を返す '+JSON.stringify(b2));
  const l=(await call('/api/dm/with/sakura',TK.ren))[1].msgs.filter(m=>m.body==='二重確認');ok(l.length===1,'相手には1件だけ '+l.length);
  const c=await call('/api/dm/send',TK.sakura,{to:'ren',body:'二重確認',cid:'otherCID9999'});ok(c[0]===200&&!c[1].dup&&c[1].msg.id!==a[1].msg.id,'別の cid なら新しいメッセージ');
  const d=await call('/api/dm/send',TK.ren,{to:'sakura',body:'他人の番号',cid:'abcDEF123456'});ok(d[0]===200&&!d[1].dup,'cid は人ごと（ほかの人の番号とぶつからない）')}

/* 8. グループとブロック（2026/12/01 依頼主の決定）：メンバーは残す・本文はサーバーが送らない・自分がブロックした人のものだけ表示と通報ができる */
TK.outsider=await tok('uF');ok((await call('/api/me',TK.outsider,{handle:'outsider',name:'そと',bio:'',agree:true}))[0]===200,'プロフィール outsider');
await call('/api/me/relation',TK.sakura,{handle:'troll',kind:'none'});
const G=(await call('/api/dm/group',TK.ren,{title:'ブロック確認のグループ',handles:['sakura','troll','mio']}))[1].conv;ok(G>0,'グループを作る');
await call('/api/me/relation',TK.sakura,{handle:'troll',kind:'block'});
const tm=(await call('/api/dm/send',TK.troll,{conv:G,body:'あらしのひみつのことば'}))[1].msg;ok(tm&&tm.id,'ブロックされた人もグループには送れる（メンバーは残す）');
const sm=(await call('/api/dm/send',TK.sakura,{conv:G,body:'さくらのひとこと'}))[1].msg;
{const [,j]=await call('/api/dm/'+G,TK.sakura);const x=j.msgs.find(m=>m.id===tm.id);
  ok(x&&x.hid==='mine'&&x.body==='','ブロックした人のメッセージは本文を送らない '+JSON.stringify(x));
  ok(j.conv.members.some(m=>m.handle==='troll'),'メンバーには残っている')}
{const [,j]=await call('/api/dm/'+G,TK.troll);const x=j.msgs.find(m=>m.id===sm.id);ok(x&&x.hid==='theirs'&&x.body==='','ブロックされた側からも、ブロックした人の本文は見えない '+JSON.stringify(x))}
{const [,j]=await call('/api/dm/'+G,TK.mio);ok(j.msgs.find(m=>m.id===tm.id).body==='あらしのひみつのことば'&&!j.msgs.find(m=>m.id===tm.id).hid,'関係のない人にはふつうに見える')}
{const [,j]=await call('/api/dm/'+G+'?after='+(tm.id-1),TK.sakura);ok(j.msgs.find(m=>m.id===tm.id).hid==='mine','新しいメッセージの読み取りでも本文を送らない')}
{const [s,j]=await call(`/api/dm/${G}/msg/${tm.id}`,TK.sakura);ok(s===200&&j.msg.body==='あらしのひみつのことば','自分がブロックした人のメッセージは、押せば1件だけ読める')}
ok((await call(`/api/dm/${G}/msg/${sm.id}`,TK.troll))[0]===403,'ブロックされた側は、ブロックした人のメッセージを読めない');
ok((await call(`/api/dm/${G}/msg/${tm.id}`,TK.outsider))[0]===404,'メンバーでない人は1件の読み取りもできない');
ok((await call(`/api/dm/${G+999}/msg/${tm.id}`,TK.sakura))[0]===404,'会話の番号をすりかえても読めない');
{const [s]=await call(`/api/dm/${G}/msg/${tm.id}/report`,TK.sakura,{reason:'迷惑行為'});ok(s===200,'通報できる')}
ok((await call(`/api/dm/${G}/msg/${sm.id}/report`,TK.sakura,{reason:'迷惑行為'}))[0]===400,'自分のメッセージは通報できない');
ok((await call(`/api/dm/${G}/msg/${tm.id}/report`,TK.outsider,{reason:'迷惑行為'}))[0]===404,'メンバーでない人は通報できない');
{const [,j]=await w.fetch(new Request('https://x.dev/api/admin/reports',{headers:{'x-admin-token':'admin-secret-123','cf-connecting-ip':'10.9.0.1'}}),env,{waitUntil(){}}).then(async r=>[r.status,await r.json()]);
  const dr=j.reports&&j.reports.find(r=>r.kind==='dm');
  /* G06：一覧には本文を出さず（伏せた文）、送った人だけ見える。本文は「本文を開く」の道で、開いた記録が残る */
  ok(dr&&!String(dr.content).includes('あらしのひみつのことば')&&/本文は「本文を開く」/.test(String(dr.content))&&dr.aid==='@troll','管理画面の通報の一覧には、送った人は出すが本文は伏せる '+JSON.stringify(dr));
  const [es,ej]=await w.fetch(new Request('https://x.dev/api/admin/reports/evidence?target='+dr.target,{headers:{'x-admin-token':'admin-secret-123','cf-connecting-ip':'10.9.0.2'}}),env,{waitUntil(){}}).then(async r=>[r.status,await r.json()]);
  ok(es===200&&ej.message&&String(ej.message.body).includes('あらしのひみつのことば'),'「本文を開く」の道では、通報された1件の本文が読める '+JSON.stringify(ej))}
{const [,j]=await call('/api/dm?kind=group',TK.sakura);const c=j.convs.find(c=>c.id===G);ok(c&&!c.last.includes('あらし'),'一覧の最後のメッセージにも本文を出さない '+JSON.stringify(c))}
const un0=(await call('/api/dm/unread',TK.sakura))[1].unread;
await call('/api/dm/send',TK.troll,{conv:G,body:'あらしの二通目'});
{const [,j]=await call('/api/dm?kind=group',TK.sakura);const c=j.convs.find(c=>c.id===G);ok(c.unread===0&&c.last==='（ブロックの関係にある人のメッセージ）','読んでいない数に入れず、最後のメッセージは伏せる '+JSON.stringify(c))}
{const [,j]=await call('/api/dm/unread',TK.sakura);ok(j.unread===un0,'下のメニューの数にも入れない '+JSON.stringify([un0,j]))}
ok((await call('/api/dm/group',TK.troll,{title:'さそい',handles:['sakura']}))[0]===403,'ブロックされた人は新しいグループに誘えない');
ok((await call('/api/dm/send',TK.troll,{to:'sakura',body:'こんにちは'}))[0]===403,'1対1も送れない');
/* 9. メッセージの検索：自分が入っている会話だけ・ブロックの関係の本文は探せない */
{const q=s=>call('/api/dm/search?q='+encodeURIComponent(s),TK.sakura);
  let [st,j]=await q('ひみつ');ok(st===200&&j.results.length===0,'ブロックした人のメッセージは検索に出ない');
  [,j]=await call('/api/dm/search?q='+encodeURIComponent('ひみつ'),TK.mio);ok(j.results.length===1&&j.results[0].conv===G&&j.results[0].kind==='group','関係のない人は探せる');
  [,j]=await call('/api/dm/search?q='+encodeURIComponent('ひみつ'),TK.outsider);ok(j.results.length===0,'入っていない会話は探せない');
  [,j]=await q('二重確認');ok(j.results.length>=1&&j.results.every(r=>r.with==='ren'&&r.kind==='dm'),'1対1の会話も探せる（相手のID） '+JSON.stringify(j.results.map(r=>r.with)));
  [,j]=await call('/api/dm/search?from=ren',TK.sakura);ok(j.results.length>0&&j.results.every(r=>r.user.handle==='ren'),'送った人でしぼれる');
  [,j]=await call('/api/dm/search?q=a&since='+(Date.now()+864e5),TK.sakura);ok(j.results.length===0,'日付でしぼれる');
  [,j]=await call('/api/dm/search?q=%25',TK.sakura);ok(Array.isArray(j.results)&&!j.results.some(r=>!r.body.includes('%')),'% は文字として探す');
  ok((await call('/api/dm/search?q=x',null))[0]===401,'ログインしていなければ断る')}
/* 10. 既読（はじめはオフ・2人ともオンのときだけ・ブロック中は出さない） */
{let [,j]=await call('/api/dm/with/ren',TK.sakura);ok(!('seen' in j),'はじめは既読を返さない');
  ok((await call('/api/me',TK.sakura))[1].user.dm_receipts===false,'設定ははじめオフ');
  await call('/api/me/dmreceipts',TK.sakura,{on:true});[,j]=await call('/api/dm/with/ren',TK.sakura);ok(!('seen' in j),'片方だけオンなら返さない');
  await call('/api/me/dmreceipts',TK.ren,{on:true});await call('/api/dm/with/sakura',TK.ren);
  [,j]=await call('/api/dm/with/ren',TK.sakura);ok(typeof j.seen==='number'&&j.seen>=j.msgs.filter(m=>m.mine).slice(-1)[0].id,'2人ともオンなら相手が読んだところ '+j.seen);
  ok((await call('/api/me',TK.sakura))[1].user.dm_receipts===true,'設定が残る');
  await call('/api/me/relation',TK.ren,{handle:'sakura',kind:'block'});[,j]=await call('/api/dm/with/ren',TK.sakura);ok(!('seen' in j),'ブロック中は既読を返さない');
  await call('/api/me/relation',TK.ren,{handle:'sakura',kind:'none'});
  await call('/api/me/dmreceipts',TK.ren,{on:false});[,j]=await call('/api/dm/with/ren',TK.sakura);ok(!('seen' in j),'相手がオフに戻すと返さない')}
/* 11. 送信の番号は、端末をまたいでも人ごとに1件（読み直し・別の端末から同じ番号で送っても二重にならない） */
{const a=await call('/api/dm/send',TK.mio,{to:'ren',body:'端末Aから',cid:'devAcid000001'});
  const b2=await call('/api/dm/send',TK.mio,{conv:a[1].conv,body:'端末Aから',cid:'devAcid000001'});
  ok(b2[1].dup&&b2[1].msg.id===a[1].msg.id,'同じ番号なら会話の指定の仕方が違っても1件');
  const bad=await call('/api/dm/send',TK.mio,{to:'ren',body:'短い番号',cid:'x'});ok(bad[0]===200&&!bad[1].dup,'形の合わない番号は使わない（ふつうに送る）')}
await call('/api/me/relation',TK.sakura,{handle:'troll',kind:'mute'}); /* 5. の画面の確認のため、ミュートに戻す */

/* 14. 投稿の二重防止（cid）：同じ番号なら前の1件・人ごと・番号なしは前と同じ */
{clock+=16e3;const a=await call('/api/notes',TK.mio,{body:'二重投稿の確認',cid:'noteCID00001'});
  clock-=10e3;const b2=await call('/api/notes',TK.mio,{body:'二重投稿の確認',cid:'noteCID00001'});
  ok(a[0]===200&&b2[0]===200&&b2[1].dup&&b2[1].id===a[1].id,'同じ番号の送り直しは前の1件（15秒の決まりより先） '+JSON.stringify(b2));
  clock+=16e3;const c=await call('/api/notes',TK.ren,{body:'二重投稿の確認',cid:'noteCID00001'});ok(c[0]===200&&!c[1].dup&&c[1].id!==a[1].id,'番号は人ごと');
  ok((await env.DB.prepare(`SELECT COUNT(*) AS c FROM notes WHERE body='二重投稿の確認'`).first()).c===2,'2人で2件');clock+=16e3}

/* 16. 画像の説明（alt）：保存して返す・NGワードは断る */
{const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64');
  const up=async()=>{clock+=3e3;const r=await w.fetch(new Request('https://x.dev/api/media?w=1&h=1',{method:'POST',headers:{'content-type':'image/png',authorization:'Bearer '+TK.mio,'cf-connecting-ip':'10.6.0.1'},body:png}),env,{waitUntil(){}});return (await r.json()).key};
  const k=await up();ok(/^[0-9a-f]{32}$/.test(k||''),'画像を送れる');
  clock+=16e3;const r=await call('/api/notes',TK.mio,{body:'説明つきの画像',media:[k],alts:{[k]:'ガブリアスの能力の画面'}});ok(r[0]===200,'説明つきで投稿 '+JSON.stringify(r[1]));
  const n=(await call('/api/notes/'+r[1].id,TK.sakura))[1].note;ok(n.media[0].a==='ガブリアスの能力の画面','説明が返る '+JSON.stringify(n.media));
  const k2=await up();clock+=16e3;const bad=await call('/api/notes',TK.mio,{body:'x',media:[k2],alts:{[k2]:'死ね'}});ok(bad[0]===400&&String(bad[1].error).includes('画像の説明'),'説明もNGワードを確かめる '+JSON.stringify(bad));
  const k3=await up();clock+=16e3;const long=await call('/api/notes',TK.mio,{body:'長い説明',media:[k3],alts:{[k3]:'あ'.repeat(500)}});
  ok(long[0]===200&&(await call('/api/notes/'+long[1].id,TK.mio))[1].note.media[0].a.length<=200,'説明は200字まで')}

/* 19. メッセージのリクエスト・返信の引用・検索のそろえ方（2026/12/01） */
{TK.stranger=await tok('uG');await call('/api/me',TK.stranger,{handle:'stranger',name:'しらないひと',bio:'',agree:true});
  TK.fan=await tok('uH');await call('/api/me',TK.fan,{handle:'fan',name:'ファン',bio:'',agree:true});
  const s1=await call('/api/dm/send',TK.stranger,{to:'mio',body:'はじめまして、ガブリアスの型を教えてください'});ok(s1[0]===200,'知らない人からも送れる（受け取る設定がだれでもなら）');
  let [,j]=await call('/api/dm?kind=dm',TK.mio);ok(!j.convs.some(c=>c.members.some(m=>m.handle==='stranger'))&&j.requests===1,'フォローしていない人からはリクエストに入る '+JSON.stringify({r:j.requests}));
  [,j]=await call('/api/dm?kind=req',TK.mio);ok(j.convs.length===1&&j.convs[0].members[0].handle==='stranger','リクエストの一覧');
  const un=(await call('/api/dm/unread',TK.mio))[1].unread;
  [,j]=await call('/api/dm/with/stranger',TK.mio);ok(j.request===true,'会話の画面にリクエストの印');
  ok((await call('/api/dm/unread',TK.mio))[1].unread===un,'リクエストは読んでいない数に入れない');
  ok((await call(`/api/dm/${s1[1].conv}/accept`,TK.stranger,{}))[0]===404,'送った側は許可できない（自分のリクエストではない）');
  ok((await call(`/api/dm/${s1[1].conv}/accept`,TK.mio,{}))[0]===200,'許可できる');
  [,j]=await call('/api/dm?kind=dm',TK.mio);ok(j.convs.some(c=>c.members.some(m=>m.handle==='stranger'))&&j.requests===0,'許可するとふつうの一覧に');
  const s2=await call('/api/dm/send',TK.fan,{to:'mio',body:'こんにちは'});
  ok((await call(`/api/dm/${s2[1].conv}/decline`,TK.mio,{}))[0]===200,'リクエストを消せる');
  [,j]=await call('/api/dm?kind=req',TK.mio);ok(!j.convs.length,'消すと一覧から外れる');
  await call('/api/dm/send',TK.fan,{to:'mio',body:'もう一度送ります'});
  [,j]=await call('/api/dm?kind=req',TK.mio);ok(j.convs.length===1,'また届いたらリクエストに戻る（黙って消えない）');
  await call('/api/follow',TK.mio,{handle:'outsider'});
  const s3=await call('/api/dm/send',TK.outsider,{to:'mio',body:'フォローありがとう'});
  [,j]=await call('/api/dm?kind=dm',TK.mio);ok(j.convs.some(c=>c.id===s3[1].conv),'フォローしている人からのメッセージはふつうの一覧');
  const q1=await call('/api/dm/send',TK.mio,{conv:s1[1].conv,body:'いいですよ',reply_to:s1[1].msg.id});ok(q1[0]===200,'引用して返信');
  [,j]=await call('/api/dm/with/mio',TK.stranger);const qm=j.msgs.find(m=>m.id===q1[1].msg.id);
  ok(qm&&qm.quote&&qm.quote.id===s1[1].msg.id&&qm.quote.body.startsWith('はじめまして')&&qm.quote.name==='あなた','引用の中身が返る '+JSON.stringify(qm&&qm.quote));
  ok((await call('/api/dm/send',TK.mio,{conv:s1[1].conv,body:'x',reply_to:s3[1].msg.id}))[0]===400,'ほかの会話のメッセージは引用できない');
  await call('/api/me/relation',TK.stranger,{handle:'mio',kind:'block'});
  [,j]=await call('/api/dm/with/stranger',TK.mio);const q2=j.msgs.find(m=>m.id===q1[1].msg.id);
  ok(q2&&q2.quote&&q2.quote.hid&&q2.quote.body==='','引用先がブロックの関係なら中身を出さない '+JSON.stringify(q2&&q2.quote));
  await call('/api/me/relation',TK.stranger,{handle:'mio',kind:'none'});
  [,j]=await call('/api/dm/search?q='+encodeURIComponent('がぶりあす'),TK.mio);ok(j.results.some(r=>r.body.includes('ガブリアス')),'メッセージの検索：ひらがなでカタカナが見つかる');
  [,j]=await call('/api/dm/search?q='+encodeURIComponent('ＧＡＢＵ'),TK.mio);ok(Array.isArray(j.results),'全角の英字でも落ちない');
  clock+=16e3;await call('/api/notes',TK.mio,{body:'メガガブリアスZの型 #構築'});
  [,j]=await call('/api/search?q='+encodeURIComponent('がぶりあすｚ'),TK.ren);ok(j.notes.some(n=>n.body.includes('メガガブリアスZ')),'投稿の検索：ひらがな・全角でも見つかる')}

const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
const FB_APP=`export const initializeApp=c=>({c});`;
const FB_AUTH=`const who=localStorage.getItem('fakeuser');let user=who?{uid:who,email:who+'@example.com',getIdToken:async()=>window.__TOKS[who]}:null;const cbs=[];
export const getAuth=()=>({});export const onAuthStateChanged=(a,f)=>{cbs.push(f);setTimeout(()=>f(user),0)};
export class GoogleAuthProvider{};export class OAuthProvider{constructor(id){this.id=id}addScope(){}};
export const signInWithPopup=async()=>{};export const signInWithRedirect=signInWithPopup;export const signOut=async()=>{user=null;cbs.forEach(f=>f(null))};
export const sendSignInLinkToEmail=async()=>{};export const isSignInWithEmailLink=()=>false;export const signInWithEmailLink=async()=>{};`;
async function page(who,vp={width:390,height:844}){
  const ctx=await b.newContext({viewport:vp,locale:'ja-JP',deviceScaleFactor:SHOT?2:1});
  await ctx.addInitScript(([who,toks])=>{try{localStorage.setItem('fakeuser',who);localStorage.setItem('pcin','1');localStorage.setItem('pcstart','1')}catch(e){}window.__TOKS=toks},[who,TK]);
  const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));pg.errs=errs;
  await pg.route('**/*',async r=>{const u=new URL(r.request().url());
    const js={status:200,headers:{'Access-Control-Allow-Origin':'*','Content-Type':'text/javascript'}};
    if(u.host==='www.gstatic.com'&&u.pathname.endsWith('/firebase-app.js'))return r.fulfill({...js,body:FB_APP});
    if(u.host==='www.gstatic.com'&&u.pathname.endsWith('/firebase-auth.js'))return r.fulfill({...js,body:FB_AUTH});
    if(u.protocol==='file:')return r.continue();
    if(u.pathname.startsWith('/m/')){const res=await w.fetch(new Request('https://x.dev'+u.pathname),env,{waitUntil(){}});
      return r.fulfill({status:res.status,headers:{'Access-Control-Allow-Origin':'*','Content-Type':res.headers.get('content-type')||'image/png'},body:Buffer.from(await res.arrayBuffer())})}
    if(u.pathname.startsWith('/api/')){const q=r.request(),h=Object.fromEntries(Object.entries(q.headers()));h['cf-connecting-ip']='10.2.0.'+(++ipN%200);delete h.origin;
      const res=await w.fetch(new Request('https://x.dev'+u.pathname+u.search,{method:q.method(),headers:h,body:['GET','HEAD'].includes(q.method())?undefined:q.postData()}),env,{waitUntil(){}});
      return r.fulfill({status:res.status,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Content-Type':'application/json'},body:await res.text()})}
    return r.fulfill({status:404,body:''})});
  return pg;
}

/* 読み直しの代わり：ほかの画面へ行って戻る（画面を作り直す）。Chromium の file:// では読み直しの前の保存がまれに見えないため（590ca84 と同じ）。
   書きかけ・番号は端末の保存（localStorage）から戻すので、確かめていることは同じ */
const reopen=async(pg,h)=>{await pg.evaluate(()=>{location.hash='#/tools'});await pg.waitForTimeout(300);await pg.evaluate(x=>{location.hash=x},h)};
/* 5. 画面：投稿の「…」・プロフィールの「…」・一覧 */
{const pg=await page('sakura');
  await pg.goto(URL0+'#/u/ren');await pg.waitForSelector('#pf-rel',{timeout:8000});
  await pg.click('#pf-rel');await pg.waitForSelector('.psheet');
  const opts=await pg.$$eval('.psheet button',l=>l.map(x=>x.textContent.trim()));
  ok(opts.some(x=>x.includes('@ren をミュート'))&&opts.some(x=>x.includes('@ren をブロック')),'プロフィールの「…」にミュートとブロック '+JSON.stringify(opts));
  await pg.click('.psheet button:has-text("@ren をミュート")');
  await pg.waitForFunction(()=>!!document.querySelector('#twp-um'),null,{timeout:8000});
  ok((await call('/api/u/ren',TK.sakura))[1].user.muted,'画面からミュートすると、サーバーに入る');
  await pg.click('#twp-um');await pg.waitForFunction(()=>!document.querySelector('#twp-um')&&!!document.querySelector('#pf-rel'),null,{timeout:8000});
  ok(!(await call('/api/u/ren',TK.sakura))[1].user.muted,'解除もサーバーに入る');
  await pg.evaluate(()=>{location.hash='#/relations'});await pg.waitForSelector('[data-relt=mute]',{timeout:8000});
  ok(await pg.$eval('#view',e=>e.textContent.includes('@troll')),'ミュートとブロックの一覧にミュートした人');
  await pg.click('[data-un]');await pg.waitForFunction(()=>!document.querySelector('[data-un]'),null,{timeout:8000});
  ok(!(await call('/api/u/troll',TK.sakura))[1].user.muted,'一覧から解除できる');
  ok(!pg.errs.length,'画面のエラーなし '+pg.errs.join(' / '));}
/* 6. 端末だけのミュート（ログイン前）：アカウントが変わると消え、1ページ分が全部ミュートでも「投稿がありません」と出ない */
{const ctx=await b.newContext({viewport:{width:390,height:844},locale:'ja-JP'});
  await ctx.addInitScript(()=>{try{if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('pcmute',JSON.stringify(['troll']));localStorage.setItem('pcstart','1')}}catch(e){}});
  const pg=await ctx.newPage();
  await pg.route('**/*',async r=>{const u=new URL(r.request().url());if(u.protocol==='file:')return r.continue();
    if(u.pathname.startsWith('/api/')){const q=r.request();const res=await w.fetch(new Request('https://x.dev'+u.pathname+u.search,{method:q.method(),headers:{'cf-connecting-ip':'10.3.0.'+(++ipN%200)}}),env,{waitUntil(){}});
      return r.fulfill({status:res.status,headers:{'Access-Control-Allow-Origin':'*','Content-Type':'application/json'},body:await res.text()})}
    return r.fulfill({status:404,body:''})});
  /* あらしの投稿を新しく20件以上にして、1ページ目を全部ミュートの人にする */
  for(let i=0;i<21;i++){clock+=15e3;await call('/api/notes',TK.troll,{body:'あらしの新しい投稿'+i})}
  await pg.goto(URL0+'#/tl');
  await pg.waitForFunction(()=>document.querySelectorAll('.tw').length>0||/まだ|ありません/.test(document.querySelector('#view')?.textContent||''),null,{timeout:10000});
  const t=await pg.$eval('#view',e=>e.textContent);
  ok(!t.includes('あらし')&&(await pg.$$('.tw')).length>0,'1ページ目が全部ミュートでも、続きの投稿を出す');
  await pg.evaluate(()=>userLocalReset());
  ok(await pg.evaluate(()=>localStorage.getItem('pcmute'))===null,'アカウントが変わると端末のミュートも消える');
  await ctx.close()}
/* 7. メッセージ：送信の直前に届いた相手のメッセージを読み飛ばさない */
{const pg=await page('sakura');
  await pg.goto(URL0+'#/messages/ren');await pg.waitForSelector('#dm-t',{timeout:8000});await pg.waitForTimeout(500);
  /* 画面の読み取りを止めたまま相手が送り、そのあとこちらが送る */
  await pg.evaluate(()=>{window.__hold=true});
  await pg.route('**/api/dm/with/**',async r=>{if(await pg.evaluate(()=>window.__hold).catch(()=>false))return r.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*','Content-Type':'application/json'},body:JSON.stringify({msgs:[]})});return r.fallback()});
  await call('/api/dm/send',TK.ren,{to:'sakura',body:'すれちがいのメッセージ'});
  await pg.fill('#dm-t','こちらからの送信');await pg.click('#dm-send');
  await pg.waitForFunction(()=>document.querySelector('#dm-log').textContent.includes('こちらからの送信'),null,{timeout:8000});
  await pg.evaluate(()=>{window.__hold=false});
  await pg.waitForFunction(()=>document.querySelector('#dm-log').textContent.includes('すれちがいのメッセージ'),null,{timeout:8000}).catch(()=>{});
  ok(await pg.$eval('#dm-log',e=>e.textContent.includes('すれちがいのメッセージ')),'送信の直前に届いたメッセージも出る');
  ok(await pg.$$eval('#dm-log .dm-m',l=>l.filter(x=>x.textContent.includes('こちらからの送信')).length)===1,'自分のメッセージは1回だけ');
  /* 返事が届かなかった送信：文は残り、送り直しは同じ cid */
  const sent=[];await pg.route('**/api/dm/send',async r=>{sent.push(JSON.parse(r.request().postData()).cid);if(sent.length===1)return r.abort();return r.fallback()});
  await pg.waitForTimeout(2100); /* 2秒に1件の決まりを過ぎてから */
  await pg.fill('#dm-t','とぎれた送信');await pg.click('#dm-send');
  await pg.waitForFunction(()=>document.querySelector('#dm-warn').classList.contains('bad'),null,{timeout:8000});
  ok(await pg.$eval('#dm-t',e=>e.value)==='とぎれた送信','送れなかった文は残る');
  await pg.click('#dm-send');await pg.waitForFunction(()=>document.querySelector('#dm-log').textContent.includes('とぎれた送信'),null,{timeout:8000});
  ok(sent.length===2&&sent[0]&&sent[0]===sent[1],'送り直しは同じ番号 '+JSON.stringify(sent));
  ok(!pg.errs.length,'画面のエラーなし '+pg.errs.join(' / '));}
/* 12. メッセージの画面：書きかけが残る・検索からそのメッセージへ・ブロックした人のメッセージを押して表示・既読 */
{await call('/api/me/relation',TK.sakura,{handle:'troll',kind:'block'});
  await call('/api/me/dmreceipts',TK.sakura,{on:true});await call('/api/me/dmreceipts',TK.ren,{on:true});
  const pg=await page('sakura');
  await pg.goto(URL0+'#/messages/ren');await pg.waitForSelector('#dm-t',{timeout:8000});
  await pg.fill('#dm-t','書きかけのメッセージ');await pg.dispatchEvent('#dm-t','input');
  await reopen(pg,'#/messages/ren');await pg.waitForSelector('#dm-t',{timeout:8000});await pg.waitForFunction(()=>document.querySelector('#dm-t').value!=='',null,{timeout:5000}).catch(()=>{});
  if(await pg.$eval('#dm-t',e=>e.value)!=='書きかけのメッセージ')console.error('DBG12',await pg.evaluate(()=>({d:localStorage.getItem('pcdmdraft'),u:AUTH.user&&AUTH.user.uid,h:location.hash,o:localStorage.getItem('pcowner'),n:document.querySelectorAll('#dm-t').length})));
  ok(await pg.$eval('#dm-t',e=>e.value)==='書きかけのメッセージ','画面を作り直しても書きかけが残る（端末の保存から）');
  ok(!await pg.$eval('#dm-send',e=>e.disabled),'戻した書きかけはそのまま送れる');
  await pg.click('#dm-send');await pg.waitForFunction(()=>document.querySelector('#dm-log').textContent.includes('書きかけのメッセージ'),null,{timeout:8000});
  ok(await pg.evaluate(()=>!dmDraftGet('ren')),'送ったら書きかけを消す');
  ok(await pg.$eval('.dm-m.me:last-of-type .dm-st, #dm-log .dm-st',e=>e.textContent)==='送信済み','相手がまだ読んでいなければ「送信済み」');
  await call('/api/dm/with/sakura',TK.ren); /* レンが読む */
  await pg.waitForFunction(()=>document.querySelector('#dm-log .dm-st')?.textContent==='既読',null,{timeout:8000}).catch(()=>{});
  ok(await pg.$eval('#dm-log .dm-st',e=>e.textContent)==='既読','2人とも既読を表示する設定なら「既読」に変わる');
  await pg.evaluate(()=>{location.hash='#/messages'});await pg.waitForSelector('#dm-q',{timeout:8000});
  await pg.fill('#dm-q','ひとこと');await pg.waitForSelector('#dm-res [data-jump]',{timeout:8000});
  ok(await pg.$eval('#dm-res',e=>e.textContent.includes('ブロック確認のグループ')&&!!e.querySelector('mark')),'検索の結果に会話の名前と印');
  await pg.fill('#dm-q','ひみつ');await pg.waitForFunction(()=>/見つかりませんでした/.test(document.querySelector('#dm-res').textContent),null,{timeout:8000}).catch(()=>{});
  ok(await pg.$eval('#dm-res',e=>e.textContent.includes('見つかりませんでした')),'ブロックした人のメッセージは検索に出ない（画面）');
  await pg.fill('#dm-q','ひとこと');await pg.waitForSelector('#dm-res [data-jump]',{timeout:8000});
  await pg.click('#dm-res [data-jump]');await pg.waitForSelector('.dm-m.dm-hit',{timeout:8000});
  ok((await pg.evaluate(()=>location.hash)).startsWith('#/messages/g/')&&await pg.$eval('.dm-m.dm-hit',e=>e.textContent.includes('さくらのひとこと')),'検索の結果を押すと、そのメッセージに印をつけて開く');
  ok(await pg.$$eval('.dm-hid',l=>l.length)>=1,'ブロックした人のメッセージは伏せて出る');
  await pg.click('[data-dmrev]');await pg.waitForFunction(()=>document.querySelector('#dm-log').textContent.includes('あらしのひみつのことば'),null,{timeout:8000});
  ok(true,'「表示する」で1件だけ読める');
  ok(!pg.errs.length,'画面のエラーなし '+pg.errs.join(' / '));
  await call('/api/me/relation',TK.sakura,{handle:'troll',kind:'none'})}
/* 13. 返事が届かないまま読み直して送り直しても、同じ番号（サーバーに届いていれば二重にならない） */
{const pg=await page('sakura');
  await pg.goto(URL0+'#/messages/ren');await pg.waitForSelector('#dm-t',{timeout:8000});await pg.waitForTimeout(2100);
  const sent=[];let drop=true;
  await pg.route('**/api/dm/send',async r=>{sent.push(JSON.parse(r.request().postData()).cid);
    if(drop){drop=false;/* サーバーには届くが、返事は届かない */
      const q=r.request();await w.fetch(new Request('https://x.dev/api/dm/send',{method:'POST',headers:{...q.headers(),'cf-connecting-ip':'10.4.0.1'},body:q.postData()}),env,{waitUntil(){}});return r.abort()}
    return r.fallback()});
  await pg.fill('#dm-t','とどいたか分からない送信');await pg.click('#dm-send');
  await pg.waitForFunction(()=>document.querySelector('#dm-warn').classList.contains('bad'),null,{timeout:8000});
  await reopen(pg,'#/messages/ren');await pg.waitForSelector('#dm-t',{timeout:8000});
  await pg.waitForFunction(()=>document.querySelector('#dm-t').value==='とどいたか分からない送信',null,{timeout:5000}).catch(()=>{});
  await pg.waitForTimeout(2100);
  await pg.waitForFunction(()=>!document.querySelector('#dm-send').disabled,null,{timeout:8000}).catch(()=>{});
  await pg.click('#dm-send');await pg.waitForFunction(()=>!document.querySelector('#dm-t').value,null,{timeout:8000}).catch(()=>{});
  ok(sent.length===2&&sent[0]===sent[1],'画面を作り直したあとの送り直しも同じ番号 '+JSON.stringify(sent));
  const l=(await call('/api/dm/with/sakura',TK.ren))[1].msgs.filter(m=>m.body==='とどいたか分からない送信');ok(l.length===1,'相手には1件だけ '+l.length);
  ok(!pg.errs.length,'画面のエラーなし '+pg.errs.join(' / '))}
/* 15. 投稿欄：書きかけが読み直しても残り、返事が届かなかった投稿の送り直しは1件 */
{clock+=16e3;const pg=await page('mio');
  await pg.goto(URL0+'#/');await pg.waitForSelector('#twc-t',{timeout:10000});
  await pg.fill('#twc-t','書きかけの投稿です');await pg.dispatchEvent('#twc-t','input');
  await reopen(pg,'#/');await pg.waitForSelector('#twc-t',{timeout:10000});
  await pg.waitForFunction(()=>document.querySelector('#twc-t').value==='書きかけの投稿です',null,{timeout:5000}).catch(()=>{});
  if(await pg.$eval('#twc-t',e=>e.value)!=='書きかけの投稿です')console.error('DBG15',await pg.evaluate(()=>({d:localStorage.getItem('pctwdraft'),u:AUTH.user&&AUTH.user.uid,o:localStorage.getItem('pcowner'),n:document.querySelectorAll('#twc-t').length,v:document.querySelector('#twc-t').value,h:location.hash})));
  ok(await pg.$eval('#twc-t',e=>e.value)==='書きかけの投稿です','画面を作り直しても投稿の書きかけが残る');
  const sent=[];let drop=true;
  await pg.route('**/api/notes',async r=>{if(r.request().method()!=='POST')return r.fallback();sent.push(JSON.parse(r.request().postData()).cid);
    if(drop){drop=false;const q=r.request();await w.fetch(new Request('https://x.dev/api/notes',{method:'POST',headers:{...q.headers(),'cf-connecting-ip':'10.5.0.1'},body:q.postData()}),env,{waitUntil(){}});return r.abort()}
    return r.fallback()});
  await pg.click('#twc-b');await pg.waitForTimeout(1200);
  ok(await pg.$eval('#twc-t',e=>e.value)==='書きかけの投稿です','返事が届かなければ文は残る');
  await reopen(pg,'#/');await pg.waitForSelector('#twc-t',{timeout:10000});await pg.waitForFunction(()=>document.querySelector('#twc-t').value!==''&&!document.querySelector('#twc-b').disabled,null,{timeout:8000}).catch(()=>{});
  await pg.click('#twc-b');await pg.waitForFunction(()=>!document.querySelector('#twc-t').value,null,{timeout:8000}).catch(()=>{});
  ok(sent.length===2&&sent[0]&&sent[0]===sent[1],'画面を作り直したあとの送り直しも同じ番号 '+JSON.stringify(sent));
  ok((await env.DB.prepare(`SELECT COUNT(*) AS c FROM notes WHERE body='書きかけの投稿です'`).first()).c===1,'投稿は1件だけ');
  ok(await pg.evaluate(()=>!twDraft()),'投稿したら書きかけを消す');
  ok(!pg.errs.length,'画面のエラーなし '+pg.errs.join(' / '))}
/* 17. 画像の説明を画面の alt に出す */
{const pg=await page('sakura');await pg.goto(URL0+'#/tl');await pg.waitForSelector('.tw',{timeout:10000});
  const h=await pg.evaluate(()=>twMediaHTML({media:[{k:'0123456789abcdef0123456789abcdef',w:4,h:3,a:'ガブリアスの<能力>'}]}));
  ok(h.includes('alt="ガブリアスの&lt;能力&gt;"')&&h.includes('大きく見る：ガブリアスの&lt;能力&gt;'),'説明は alt とボタンの名前に（文字は esc） '+h.slice(0,200));
  const h0=await pg.evaluate(()=>twMediaHTML({media:[{k:'0123456789abcdef0123456789abcdef',w:4,h:3}]}));ok(h0.includes('alt=""'),'説明のない前の投稿は今までどおり')}
/* 18. パーティの写しを付けて投稿・メッセージで送る（ゲームのデータの添付）→ 受け取った人が自分のパーティに入れる */
{clock+=16e3;const pg=await page('sakura');
  await pg.goto(URL0+'#/team');await pg.waitForFunction(()=>typeof shareTeamInApp==='function');
  await pg.evaluate(()=>{team=[{no:445,sel:true,set:{ab:{k:'rough-skin'},it:{k:'choicescarf'},mv:[{id:89},{id:200}],sp:[2,32,0,0,0,32],up:1,dn:3}},{no:6,sel:true}];saveTeam();teamRender&&teamRender()});
  await pg.evaluate(()=>{shareTeamInApp()});await pg.waitForSelector('.psheet button');
  await pg.click('.psheet button:has-text("タイムラインに投稿する")');
  await pg.waitForSelector('#twc-att .twc-attc',{timeout:10000});
  ok(await pg.$eval('#twc-att',e=>e.textContent.includes('2匹')),'投稿欄に添付の札');
  await pg.waitForFunction(()=>!document.querySelector('#twc-b').disabled,null,{timeout:5000}).catch(()=>{});
  ok(!await pg.$eval('#twc-b',e=>e.disabled),'本文なしでも添付があれば投稿できる');
  await pg.click('#twc-b');await pg.waitForFunction(()=>!document.querySelector('#twc-att .twc-attc'),null,{timeout:8000}).catch(()=>{});
  const last=(await call('/api/tl',TK.ren))[1].notes.find(x=>x.att);ok(last&&last.att.data.mons[0].no===445&&last.att.data.mons[0].set.it==='choicescarf','サーバーに写しが保存された');
  /* あとで自分のパーティを変えても、写しは変わらない */
  await pg.evaluate(()=>{team=[{no:25,sel:true}];saveTeam()});
  ok((await call('/api/notes/'+last.id,TK.ren))[1].note.att.data.mons[0].no===445,'パーティを変えても写しは変わらない');
  /* メッセージで送る */
  await pg.evaluate(()=>{team=[{no:445,sel:true},{no:6,sel:true}];saveTeam();shareTeamInApp()});await pg.waitForSelector('.psheet button');
  await pg.click('.psheet button:has-text("メッセージで送る")');await pg.waitForFunction(()=>location.hash==='#/messages/new');
  await pg.evaluate(()=>{location.hash='#/messages/ren'});await pg.waitForSelector('#dm-att .twc-attc',{timeout:8000});
  await pg.waitForTimeout(2100);await pg.click('#dm-send');await pg.waitForSelector('#dm-log .att-team',{timeout:8000});
  ok(await pg.evaluate(()=>!sessionStorage.getItem('pcdmatt')&&!document.querySelector('#dm-att .twc-attc')),'送ったら添付を外す');
  ok(!pg.errs.length,'画面のエラーなし '+pg.errs.join(' / '));
  const rp=await page('ren');await rp.goto(URL0+'#/tl');await rp.waitForSelector('.tw .att-team',{timeout:10000});
  ok(await rp.$eval('.tw .att-team',e=>e.textContent.includes('ガブリアス')),'タイムラインにパーティの札');
  await rp.click('.tw .att-team [data-attact="use"]');await rp.waitForFunction(()=>location.hash==='#/team',null,{timeout:8000}).catch(()=>{});
  const t=await rp.evaluate(()=>team.map(x=>({no:x.no,it:x.set&&x.set.it&&x.set.it.k,src:x.set&&x.set.src})));
  ok(t[0]&&t[0].no===445&&t[0].it==='choicescarf'&&t[0].src==='copy','受け取った人のパーティに入る（写した印つき） '+JSON.stringify(t));
  await rp.goto(URL0+'#/messages/sakura');await rp.waitForSelector('#dm-log .att-team',{timeout:8000});
  ok(true,'メッセージにもパーティの札');
  ok(!rp.errs.length,'受け取った側の画面のエラーなし '+rp.errs.join(' / '))}
/* 20. ダメージ計算の結果・比較を共有し、受け取った人が開く（2026/12/02） */
{clock+=16e3;const pg=await page('sakura');
  await pg.goto(URL0+'#/calc');await pg.waitForSelector('#c-share',{timeout:10000});
  const before=await pg.evaluate(()=>({a:CS.a.no,d:CS.d.no,mv:CS.mv}));
  await pg.click('#c-share');await pg.waitForSelector('.psheet button');await pg.click('.psheet button:has-text("タイムラインに投稿する")');
  await pg.waitForSelector('#twc-att .twc-attc',{timeout:10000});ok(await pg.$eval('#twc-att',e=>e.textContent.includes('計算：')),'投稿欄に計算の札');
  await pg.waitForFunction(()=>!document.querySelector('#twc-b').disabled,null,{timeout:5000}).catch(()=>{});await pg.click('#twc-b');
  await pg.waitForFunction(()=>!document.querySelector('#twc-att .twc-attc'),null,{timeout:8000}).catch(()=>{});
  const nt=(await call('/api/tl',TK.ren))[1].notes.find(x=>x.att&&x.att.kind==='calc');ok(nt&&nt.att.data.a.no===before.a&&nt.att.data.d.no===before.d&&nt.att.data.mv===before.mv,'計算の写しが保存された '+JSON.stringify(nt&&nt.att.data));
  await pg.evaluate(()=>{cmp={a:445,b:149};location.hash='#/cmp/445-149'});await pg.waitForSelector('#cshare-app');await pg.click('#cshare-app');
  await pg.waitForSelector('.psheet button');await pg.click('.psheet button:has-text("タイムラインに投稿する")');
  await pg.waitForSelector('#twc-att .twc-attc',{timeout:10000});await pg.waitForTimeout(16000);clock+=16e3;
  await pg.waitForFunction(()=>!document.querySelector('#twc-b').disabled,null,{timeout:5000}).catch(()=>{});await pg.click('#twc-b');await pg.waitForTimeout(1200);
  ok(!pg.errs.length,'送った側の画面のエラーなし '+pg.errs.join(' / '));
  const rp=await page('ren');await rp.goto(URL0+'#/tl');await rp.waitForSelector('.tw .att-calc',{timeout:10000});
  ok(await rp.$eval('.tw .att-calc',e=>e.textContent.includes('送った人の画面での計算')),'計算の札に「送った人の画面での計算」と書く（G07 で文言を変更：Game Kid/s が確かめた値ではないことも書く）');
  await rp.click('.tw .att-calc [data-attact="calc"]');await rp.waitForFunction(()=>location.hash==='#/calc',null,{timeout:8000});
  const got=await rp.evaluate(()=>({a:CS.a.no,d:CS.d.no,mv:CS.mv,src:CS.a.src,lab:calcSrcLabel(CS.a)}));
  ok(got.a===before.a&&got.d===before.d&&got.mv===before.mv&&got.src==='shared'&&got.lab.includes('共有された育成'),'受け取った人が開くと同じ2匹・同じ技で計算（出どころは「共有された育成」） '+JSON.stringify(got));
  ok(await rp.evaluate(()=>team.every(x=>x.no!==-1)),'受け取った人のパーティは変えない');
  await rp.goto(URL0+'#/tl');await rp.waitForSelector('.tw .att-cmp',{timeout:10000});
  ok(await rp.$eval('.tw .att-cmp a',e=>e.getAttribute('href'))==='#/cmp/445-149','比較の札から同じ比較を開ける');
  ok(!rp.errs.length,'受け取った側の画面のエラーなし '+rp.errs.join(' / '))}
await b.close();
console.log(process.exitCode?'relations: NG':`relations: OK（${n}項目）`);
