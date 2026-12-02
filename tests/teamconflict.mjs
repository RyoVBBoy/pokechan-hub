// G02：2台の端末（ブラウザの別々の保存）と本物のサーバーの処理（worker を Node で動かし、D1 は Node の SQLite）で、パーティの同期を確かめる
// ①別々の枠の変更は両方残る ②同じ枠の重なりは、新しい方を残し、もう一方を「重なった変更を戻す」で戻せる（黙って捨てない）
// ③端末の時計がずれていても、実際にあとで変えた方が残る ④オフラインで変えた分は、つながったあとほかの端末の変更と合わさる
import {chromium} from 'playwright';
import path from 'node:path';
import {makeD1} from './d1mock.mjs';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const URL0='file://'+path.join(ROOT,'dist/index.html');
const PID='pokechan-test';
const enc=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const kp=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...(await crypto.subtle.exportKey('jwk',kp.publicKey)),kid:'k1',use:'sig',alg:'RS256'};
const T0=Math.floor(Date.now()/1000);
const tok=async uid=>{const h=enc({alg:'RS256',kid:'k1',typ:'JWT'}),p=enc({iss:'https://securetoken.google.com/'+PID,aud:PID,sub:uid,iat:T0-10,exp:T0+86400,auth_time:T0-10,email:uid+'@example.com'});
  return h+'.'+p+'.'+Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',kp.privateKey,new TextEncoder().encode(h+'.'+p))).toString('base64url')};
globalThis.caches={default:{match:async()=>null,put:async()=>{}}};
const realFetch=globalThis.fetch;
globalThis.fetch=async(u,o)=>String(u).includes('securetoken@system.gserviceaccount.com')?new Response(JSON.stringify({keys:[jwk]})):new Response('',{status:404});
const w=(await import(path.join(ROOT,'worker/dist/worker.js'))).default;
const env={DB:makeD1(),FIREBASE_PROJECT_ID:PID,APP_TOKEN:'t'};
let n=0,ng=0;const ok=(c,m)=>{n++;if(!c){ng++;console.log('NG '+m)}};
const TK=await tok('u_amy');
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
const errs=[];
const dev=async(skewMs)=>{
  const ctx=await b.newContext({viewport:{width:390,height:844},locale:'ja-JP'});
  if(skewMs)await ctx.addInitScript(ms=>{const d=Date.now;Date.now=()=>d()+ms},skewMs);
  const pg=await ctx.newPage();pg.on('pageerror',e=>errs.push(e.message));
  pg.__off=false;
  await pg.route('https://pokechan-tap.pokechan.workers.dev/**',async r=>{
    if(pg.__off)return r.abort('internetdisconnected');
    const q=r.request(),h={};for(const [k,v] of Object.entries(q.headers()))h[k]=v;h['cf-connecting-ip']='10.3.0.1';
    const res=await w.fetch(new Request(q.url(),{method:q.method(),headers:h,body:q.method()==='POST'?q.postData():undefined}),env,{waitUntil(){}});
    const body=await res.text();r.fulfill({status:res.status,headers:{'content-type':'application/json','access-control-allow-origin':'*'},body})});
  await pg.goto(URL0+'#/team');await pg.waitForTimeout(900);
  await pg.evaluate(t=>{window.twAuth=async()=>({handle:'amy'});window.__toasts=[];const t0=window.toast;window.toast=m=>{__toasts.push(m);try{t0(m)}catch(e){}};
    acAuthChanged({uid:'u_amy',getIdToken:async()=>t});AUTH.profile={handle:'amy'};clearTimeout(SYNC.t)},TK);
  await pg.waitForTimeout(300);await settle(pg);
  return pg};
const settle=async pg=>{for(let i=0;i<60;i++){if(!(await pg.evaluate(()=>SYNC.busy)))break;await pg.waitForTimeout(100)}};
const sync=async pg=>{await settle(pg);await pg.evaluate(()=>{clearTimeout(SYNC.t);SYNC.busy=false;return teamSync(true)});await pg.waitForTimeout(150);await settle(pg)};
const edit=(pg,slot,nos,name)=>pg.evaluate(([slot,nos,name])=>{switchTeam(slot);team=nos.map(no=>({no,sel:true}));if(name!=null)TEAMS.list[slot].name=name;saveTeam();clearTimeout(SYNC.t)},[slot,nos,name]);
const slots=pg=>pg.evaluate(()=>TEAMS.list.map(s=>s.team.map(x=>x.no).join(',')));
const srvSlots=async()=>{const r=await env.DB.prepare(`SELECT teams FROM user_data WHERE uid='u_amy'`).first();return r?JSON.parse(r.teams).list.map(s=>s.team.map(x=>x.no).join(',')):null};
await new Promise(r=>setTimeout(r,10));
await (async()=>{await env.DB.prepare('SELECT 1').first().catch(()=>{});})();
/* プロフィールを作る（パーティの保存はプロフィールがなくてもよいが、ふつうの流れに合わせる） */
await w.fetch(new Request('https://x.dev/api/me',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+TK,'cf-connecting-ip':'10.3.0.9'},body:JSON.stringify({handle:'amy',name:'amy',bio:'',agree:true})}),env,{waitUntil(){}});
const A=await dev(0),B=await dev(3*3600e3);  /* B は時計が3時間進んでいる */
/* 最初：A が枠0を作って送る → B が読む */
await edit(A,0,[445]);await sync(A);await sync(B);
ok((await slots(B))[0]==='445','はじめ：B に A のパーティが入る '+JSON.stringify(await slots(B)));
ok(await B.evaluate(()=>Math.abs(SYNC.skew+3*3600e3)<60e3),'B はサーバーとの時計のずれ（約3時間）を知る');
/* ① 別々の枠：A は枠0、B は枠1 を、お互いに合わせる前に変える */
await edit(A,0,[445,6]);await edit(B,1,[149]);
await sync(A);await sync(B);await sync(A);
ok(JSON.stringify(await srvSlots())===JSON.stringify(['445,6','149','']),'① 別々の枠の変更は、サーバーで両方残る '+JSON.stringify(await srvSlots()));
ok(JSON.stringify(await slots(A))===JSON.stringify(['445,6','149',''])&&JSON.stringify(await slots(B))===JSON.stringify(['445,6','149','']),'① 両方の端末に両方の変更が入る '+JSON.stringify([await slots(A),await slots(B)]));
ok(await A.evaluate(()=>teamConflicts().length===0)&&await B.evaluate(()=>teamConflicts().length===0),'① 別々の枠では「重なった」と言わない');
/* ② 同じ枠：A が枠0 を X に、少しあとに B が枠0 を Y に（時計のずれは B の中で直る） */
await edit(A,0,[25]);await new Promise(r=>setTimeout(r,50));await edit(B,0,[150]);
await sync(A);await sync(B);await sync(A);
const s2=await srvSlots();
ok(s2[0]==='150','② 同じ枠：あとで変えた B が残る '+JSON.stringify(s2));
const cfB=await B.evaluate(()=>teamConflicts());
ok(cfB.length===1&&cfB[0].team.map(x=>x.no).join()==='25'&&cfB[0].slot===0,'② 残らなかった A の変更は、捨てずに「重なった変更」に入る（B の端末） '+JSON.stringify(cfB));
ok(await B.evaluate(()=>__toasts.some(t=>/重なった変更を戻す/.test(t))),'② 重なったことを知らせる');
await B.evaluate(()=>{location.hash='#/team'});await B.waitForTimeout(400);await B.evaluate(()=>syncBadge());
ok(await B.evaluate(()=>!!document.querySelector('[data-tconf="0"]')),'② パーティの画面に「重なった変更を戻す」');
await B.click('[data-tconf="0"]');await B.waitForTimeout(300);
const rb=await slots(B);
ok(rb.includes('25')&&rb[0]==='150','② 戻すと、空いている枠に入る（残った方はそのまま） '+JSON.stringify(rb));
ok(await B.evaluate(()=>teamConflicts().length===0),'② 戻したら「重なった変更」から消える');
await sync(B);await sync(A);
ok((await slots(A)).includes('25'),'② 戻したものは、ほかの端末にも入る '+JSON.stringify(await slots(A)));
/* ③ 時計のずれ：B（時計が3時間進んでいる）が先に枠2を変え、あとで A（正しい時計）が同じ枠を変える → 実際にあとで変えた A が残る */
const free=(await slots(A)).findIndex(x=>!x);const fs=free<0?2:free;
await edit(B,fs,[248]);await new Promise(r=>setTimeout(r,60));await edit(A,fs,[249]);
await sync(B);await sync(A);await sync(B);
ok((await srvSlots())[fs]==='249','③ 時計が進んでいる端末の古い変更が、あとの変更に勝たない '+JSON.stringify(await srvSlots()));
/* ④ オフラインで変えた分 */
A.__off=true;
const offSlot=0;await edit(A,offSlot,[445,149,6]);await sync(A);
ok(await A.evaluate(()=>SYNC.state==='err'),'④ オフラインでは「保存できない」の状態になる（保存済みにしない）');
const other=(await slots(B)).findIndex((x,i)=>i!==offSlot&&x!=='25'&&i!==fs);const os=other<0?1:other;
await edit(B,os,[700]);await sync(B);
A.__off=false;await sync(A);await sync(B);
const s4=await srvSlots();
ok(s4[offSlot]==='445,149,6'&&s4[os]==='700','④ オフラインの変更と、ほかの端末の変更が両方残る '+JSON.stringify(s4));
ok(errs.length===0,'画面のエラー '+errs.join('|'));
await b.close();globalThis.fetch=realFetch;
console.log(ng?'teamconflict: NG':'teamconflict: OK（'+n+'項目）');process.exit(ng?1:0);
