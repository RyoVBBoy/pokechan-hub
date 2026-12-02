// G07（T33・T34）：計算の共有の写し 版2（送る→サーバーで確かめる→受け取って開く→計算）と、計算の手直しが作り直しで消えないこと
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
const TK={};for(const [id,h] of [['uA','alice'],['uB','bob']]){TK[h]=await tok(id);await raw('/api/me',{method:'POST',auth:TK[h],body:{handle:h,name:h,bio:'',agree:true}})}
const post=async(body,who='alice')=>{clock+=16e3;return raw('/api/notes',{method:'POST',auth:TK[who],body})};
Date.now=realNow;
const {chromium}=await import('playwright');
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
const pg=await (await b.newContext({locale:'ja-JP'})).newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.goto(URL0+'#/calc');await pg.waitForTimeout(1200);
/* 送る人：ふつうでない条件をたくさん入れる */
const sent=await pg.evaluate(()=>{calcInit();CS.a=calcX(445);CS.d=calcX(149,'common');
  const lm=lsOf(byNo[445]).find(id=>MV[id]&&!CS.a.moves.some(m=>+m.id===id)&&MV[id][2]>0);   /* 4つの技に無い、覚える攻撃技 */
  CS.a.moves=[...CS.a.moves,mvObj(lm)];CS.mv=lm;
  CS.a.stg.atk=2;CS.d.stg.def=-1;CS.crit=true;CS.weather='sand';CS.screen=true;CS.aHP=60;CS.dHP=55;CS.dSt='par';CS.burn=true;CS.aSt='brn';CS.protean=false;CS.hits=0;
  const R=calcResult();const lo=Math.min(...R.r),hi=Math.max(...R.r);
  return{att:{game:'pokechamp',kind:'calc',v:CALC_SNAP_V,data:calcSnap({lo:+(lo/R.d.max*100).toFixed(1),hi:+(hi/R.d.max*100).toFixed(1),ko:'x'})},sig:JSON.stringify([R.r,R.d.max,CS.a.stg,CS.d.stg,CALC_COND_KEYS.map(k=>k==='disgOff'?!!CS[k]:CS[k]),FMT]),lm}});
ok(sent.att.v===2&&sent.att.data.c&&sent.att.data.a.stg.atk===2,'版2の写しに条件と能力ランクが入る');
/* サーバー：受け付けて、そのまま返す */
const [s1,j1]=await post({body:'計算の共有',att:sent.att});ok(s1===200,'サーバーが版2を受け付ける（'+s1+' '+JSON.stringify(j1).slice(0,120)+'）');
const got=(await raw('/api/notes/'+j1.id,{}))[1].note.att;
ok(got&&got.v===2&&got.data.c.weather==='sand'&&got.data.c.aHP===60&&got.data.a.stg.atk===2&&got.data.d.stg.def===-1&&got.data.mv===sent.lm,'サーバーから返った写しに条件が残る');
/* 決まりの外の条件は断る */
for(const [lab,f] of [['天気が知らない値',d=>d.c.weather='hail'],['ランクが7',d=>d.a.stg.atk=7],['HPが0',d=>d.c.aHP=0],['条件が文字',d=>d.c.crit='yes'],['姿が持ち物と合わない',d=>d.a.form=10033]]){
  const a=JSON.parse(JSON.stringify(sent.att));f(a.data);const [s]=await post({body:'x',att:a});ok(s===400,'版2：'+lab+'は断る（'+s+'）')}
/* 受け取る人：いまの画面は別の条件（はれ・急所なし・壁なし・ランク0）。開くと写しの条件だけになる */
const back=await pg.evaluate(att=>{calcInit();CS.weather='sun';CS.crit=false;CS.screen=false;CS.cnt=3;CS.cond=true;
  calcRestore(att.v,att.data);const R=calcResult();return{sig:JSON.stringify([R.r,R.d.max,CS.a.stg,CS.d.stg,CALC_COND_KEYS.map(k=>k==='disgOff'?!!CS[k]:CS[k]),FMT]),cnt:CS.cnt,cond:CS.cond,note:CS.snap&&CS.snap.note,mv:CS.mv}},got);
ok(back.sig===sent.sig,'受け取って開くと、送った人と同じ計算の状態になる（受け取った人の条件を引きつがない）\n'+sent.sig+'\n'+back.sig);
ok(back.cnt===0&&back.cond===false,'受け取った人の数える技・条件つきの設定は残らない');
ok(back.mv===sent.lm,'4つの技に無くても、選んでいた技（覚える技）で開く');
const calcSame=await pg.evaluate(()=>{const R=calcResult();return !!R&&calcNotes(R).some(t=>/送った人の計算/.test(t))});
ok(calcSame,'結果の下に「送った人の計算で、確かめた値ではない」と出す');
/* 版1：入っていない条件をはっきり出し、まっさらな状態で開く */
const v1={a:{no:445,set:{ab:'rough-skin',it:'choicescarf',mv:[89],sp:null,up:-1,dn:-1}},d:{no:149,set:null},mv:89,fmt:'single',res:{lo:10,hi:20,ko:''}};
const r1=await pg.evaluate(d=>{calcInit();CS.weather='rain';CS.crit=true;CS.a.stg.atk=4;calcRestore(1,d);return{w:CS.weather,c:CS.crit,stg:CS.a.stg.atk,note:CS.snap.note,notes:calcNotes(calcResult()).join(' ')}},v1);
ok(r1.w===''&&r1.c===false&&r1.stg===0,'版1も、受け取った人の天気・急所・ランクを引きつがない');
ok(/前の版/.test(r1.note)&&/前の版/.test(r1.notes),'版1は、入っていない条件があることを結果の下に出す');
const html=await pg.evaluate(()=>attHTML({game:'pokechamp',kind:'calc',v:2,data:{a:{no:445},d:{no:149},mv:89,fmt:'single',res:{lo:1,hi:2},c:{}}}));
ok(/送った人の画面での計算/.test(html)&&!/表示できません/.test(html),'投稿の中の版2の計算の札が出る');
/* 手直しが、作り直し（形式の切りかえ・集計の到着）で消えない（T33） */
const keep=await pg.evaluate(()=>{calcInit();CS.a=calcX(445);const X=CS.a;
  X.item='lifeorb';X.tch={item:1};X.edited=true;X.stg.atk=2;X.up=3;X.dn=1;X.tch.nat=1;X.sp=[0,0,0,0,0,0];X.tch.sp=1;
  CS.a=calcRe(CS.a);const Y=CS.a;
  const kept={item:Y.item,atk:Y.stg.atk,up:Y.up,dn:Y.dn,sp:Y.sp.join()};
  /* わざと選び直したら戻る */
  CS.a=calcX(445);return{kept,reset:{item:CS.a.item,atk:CS.a.stg.atk}}});
ok(keep.kept.item==='lifeorb'&&keep.kept.atk===2&&keep.kept.up===3&&keep.kept.dn===1&&keep.kept.sp==='0,0,0,0,0,0','作り直しても、手で変えた持ち物・性格・能力ポイントと能力ランクは残る '+JSON.stringify(keep.kept));
ok(keep.reset.atk===0,'ポケモンを選び直したときだけ、まっさらに戻る');
/* 命中と倒せる確率（T35）：命中が100%未満の技では、倒せる確率が「当たった場合」だと書き、命中を入れた確率を別に出す */
const acc=await pg.evaluate(()=>{calcInit();CS.a=calcX(445);CS.d=calcX(149,'common');
  const id=lsOf(byNo[445]).find(i=>MV[i]&&MV[i][2]>0&&mvObj(i).acc>0&&mvObj(i).acc<100&&!['populationbomb','tripleaxel'].includes(mkey(mvObj(i))));
  CS.a.moves=[...CS.a.moves,mvObj(id)];CS.mv=id;const R=calcResult();return{acc:R.acc,n:R.ko.n,notes:calcNotes(R).join(' ')}});
ok(acc.acc<100&&/当たった場合の確率/.test(acc.notes)&&/続けて当たって倒せる確率は約/.test(acc.notes),'命中100%未満：倒せる確率は当たった場合と書き、命中を入れた確率も出す '+JSON.stringify(acc).slice(0,200));
const acc2=await pg.evaluate(()=>{calcInit();CS.a=calcX(445);CS.d=calcX(149,'common');CS.mv=89;const R=calcResult();return calcNotes(R).join(' ')});
ok(!/当たった場合の確率/.test(acc2),'命中100%の技には出さない');
ok(errs.length===0,'画面のエラー '+errs.join('|'));
await b.close();
console.log(process.exitCode?'calcsnap: NG':'calcsnap: OK（'+n+'項目）');
