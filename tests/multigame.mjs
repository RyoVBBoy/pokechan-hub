import {chromium} from 'playwright';
// 多ゲームの段取り2・4・5（2026/12/01）：ゲームごとの保存（サーバー・端末）・ゲームごとの数え方・タイムラインのしぼりこみ。テスト用の2つ目のゲームで確かめる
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
for(const [id,h] of [['uA','alice'],['uB','bob']]){TK[h]=await tok(id);ok((await raw('/api/me',{method:'POST',auth:TK[h],body:{handle:h,name:h,bio:'',agree:true}}))[0]===200,'プロフィール '+h)}
const G=(k,g='testgame')=>`/api/me/gdata?game=${g}&kind=${k}`;
/* 1. 有効でないゲーム・種類は断る、ポケモンチャンピオンズは前からの保存を使う */
ok((await raw(G('favs'),{auth:TK.alice}))[0]===400,'テスト用のゲームは、ふだんは使えない');
env.GK_TEST_GAME='1';
ok((await raw(G('favs','pokechamp'),{auth:TK.alice}))[0]===400,'ポケモンチャンピオンズはこの保存を使わない（前からの /api/me/favs 等）');
ok((await raw(G('secret'),{auth:TK.alice}))[0]===400,'知らない種類は断る');
ok((await raw(G('favs'),{}))[0]===401,'ログインしていなければ断る');
/* 2. 1つずつ新しいほうを残す */
await raw(G('favs'),{method:'POST',auth:TK.alice,body:{items:{p1:{v:{on:1},at:1000},p2:{v:{on:1},at:1000}}}});
await raw(G('favs'),{method:'POST',auth:TK.alice,body:{items:{p1:{v:null,at:2000},p2:{v:{on:0},at:500}}}});
let it=(await raw(G('favs'),{auth:TK.alice}))[1].items;
ok(it.p1.v===null&&it.p1.at===2000&&it.p2.v.on===1,'新しいほうを残す（古い送り直しで戻らない） '+JSON.stringify(it));
/* 3. 同時の保存：2つの端末が同時に送っても、両方が残る（読んで・合わせて・前と同じなら書く） */
await Promise.all(Array.from({length:6},(_,i)=>raw(G('teams'),{method:'POST',auth:TK.alice,body:{items:{['t'+i]:{v:{n:i},at:3000+i}}}})));
it=(await raw(G('teams'),{auth:TK.alice}))[1].items;ok(Object.keys(it).length===6,'同時に送った6つがすべて残る '+Object.keys(it).join(','));
await Promise.all([raw('/api/me/favs',{method:'POST',auth:TK.alice,body:{favs:{'6':{on:1,at:5000}}}}),raw('/api/me/favs',{method:'POST',auth:TK.alice,body:{favs:{'25':{on:1,at:5001}}}})]);
const fv=(await raw('/api/me/favs',{auth:TK.alice}))[1].favs;ok(fv['6']&&fv['25'],'ポケモンのお気に入りも同時の保存で両方残る '+JSON.stringify(fv));
/* 4. 人ごと・ゲームごと・種類ごとに分かれる */
ok(!Object.keys((await raw(G('favs'),{auth:TK.bob}))[1].items).length,'ほかの人の保存は見えない');
ok(!Object.keys((await raw(G('hist'),{auth:TK.alice}))[1].items).length,'種類ごとに分かれる');
ok(!(await raw('/api/me/favs',{auth:TK.alice}))[1].favs.p1,'ポケモンのお気に入りとは混ざらない');
/* 5. おかしな中身・大きすぎる値 */
await raw(G('memo'),{method:'POST',auth:TK.alice,body:{items:{'bad key!':{v:1,at:1},'ok':{v:'x'.repeat(5000),at:1},'k2':{v:'短いメモ',at:1}}}});
it=(await raw(G('memo'),{auth:TK.alice}))[1].items;ok(!it['bad key!']&&!it.ok&&it.k2.v==='短いメモ','おかしな鍵・大きすぎる値は入れない '+JSON.stringify(Object.keys(it)));
ok((await raw(G('memo'),{method:'POST',auth:TK.alice,body:{items:[1,2]}}))[0]===400,'形が違えば断る');
/* 6. アカウントを消すと消える */
await raw('/api/me/delete',{method:'POST',auth:TK.bob});ok(!(await env.DB.prepare(`SELECT COUNT(*) AS c FROM user_data WHERE uid='uB'`).first()).c,'アカウントを消すとゲームごとの保存も消える');
/* 7. ゲームごとの表示の合計（g:ゲーム）。前の数え方（p:画面）は同じ */
{const hit=b=>w.fetch(new Request('https://x.dev/api/hit',{method:'POST',headers:{'content-type':'text/plain','cf-connecting-ip':'10.8.0.1'},body:JSON.stringify(b)}),env,{waitUntil(){}});
  await hit({k:'dex',g:'pokechamp'});await hit({k:'tools',g:'testgame'});await hit({k:'tools',g:'nogame'});
  const rows=(await env.DB.prepare(`SELECT k,n FROM page_hits`).all()).results;const get=k=>(rows.find(r=>r.k===k)||{}).n||0;
  ok(get('g:pokechamp')===1&&get('g:testgame')===1&&!rows.some(r=>r.k==='g:nogame')&&get('p:dex')===1&&get('p:tools')===2,'ゲームごとの合計と、前からの画面ごとの数 '+JSON.stringify(rows))}
delete env.GK_TEST_GAME;
/* 8. 画面：端末の鍵はゲームごと、アカウントを変えると消える、ポケモンの保存はそのまま。タイムラインの「このゲームの投稿だけ」 */
{const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
  const ctx=await b.newContext({locale:'ja-JP'});await ctx.addInitScript(()=>{try{localStorage.setItem('pcstart','1')}catch(e){}});
  const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));
  await pg.route('**/*',r=>{const u=new URL(r.request().url());if(u.protocol==='file:')return r.continue();
    if(u.pathname==='/api/tl')return r.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*','Content-Type':'application/json'},body:JSON.stringify({notes:[],next:null,q:u.search})});
    return r.fulfill({status:404,body:''})});
  await pg.goto('file://'+path.join(ROOT,'dist/index.html')+'#/tools');await pg.waitForFunction(()=>typeof gsSet==='function');
  const r=await pg.evaluate(()=>{localStorage.setItem('pcfavs',JSON.stringify({'6':{on:1,at:1}}));
    gsSet('testgame','favs','card7',{on:1});gsSet('testgame','hist','card7',{n:1});
    const keys=Object.keys(localStorage).filter(k=>k.startsWith('gk.')).sort();
    let threw=false;try{gsSet('pokechamp','favs','6',1)}catch(e){threw=true}
    const l=gsList('testgame','favs');gsSet('testgame','favs','card7',null);const l2=gsList('testgame','favs');
    gsReset();return {keys,threw,l:l.map(x=>x.id),l2:l2.length,after:Object.keys(localStorage).filter(k=>k.startsWith('gk.')).length,pc:localStorage.getItem('pcfavs')}});
  ok(JSON.stringify(r.keys)==='["gk.testgame.favs","gk.testgame.hist"]','端末の鍵はゲームと種類ごと '+JSON.stringify(r.keys));
  ok(r.threw,'ポケモンチャンピオンズはこの部品で書かない（前からの保存のまま）');
  ok(r.l[0]==='card7'&&r.l2===0,'外したものは一覧に出ない');
  ok(r.after===0&&r.pc,'アカウントを変えたときにゲームごとの端末の保存を消す（ポケモンの保存は別の処理）');
  /* テスト用のゲームを足して、タイムラインのしぼりこみ */
  const req=[];pg.on('request',q=>{if(q.url().includes('/api/tl'))req.push(new URL(q.url()).search)});
  await pg.evaluate(()=>{GAMES.push({id:'testgame',name:'テストゲーム',en:'Test Game',short:'テスト',home:'#/tools',status:'ready',color:'#22aaff',desc:'テスト用',sym:'<circle cx="12" cy="12" r="7"/>',tabs:[['',I.home,'ホーム'],['tools',I.tool,'ツール']],fab:false,tools:()=>[]});location.hash='#/tl'});
  await pg.waitForSelector('#tl-gonly',{timeout:8000});
  ok(!await pg.$eval('#tl-gonly',e=>e.checked)&&!req.some(s=>s.includes('game=')),'はじめは全部（しぼらない）');
  await pg.click('#tl-gonly');await pg.waitForTimeout(500);
  ok(req.some(s=>s.includes('game=pokechamp')),'「このゲームの投稿だけ」で ?game= を付ける '+JSON.stringify(req));
  await pg.evaluate(()=>{GAMES.pop();location.hash='#/tools'});await pg.waitForTimeout(200);await pg.evaluate(()=>{location.hash='#/tl'});await pg.waitForTimeout(500);
  ok(!await pg.$('#tl-gonly'),'ゲームが1つのときは出さない');
  ok(!errs.length,'エラーなし '+errs.join(' / '));
  await b.close()}
console.log(process.exitCode?'multigame: NG':`multigame: OK（${n}項目）`);
