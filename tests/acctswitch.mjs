// G02（T08・T09 の一部）：ログインしている人が通信の途中で変わっても、前の人のデータを今の人に入れない・送らない
// 本物の authFetch を使い、fetch だけをにせのサーバー（人ごとに別の中身・返事をわざとおくらせる）に置きかえる。
import {chromium} from 'playwright';
import path from 'node:path';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const URL0='file://'+path.join(ROOT,'dist/index.html');
let ng=0,n=0;const ok=(c,m)=>{n++;if(!c){ng++;console.log('NG '+m)}};
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
const ctx=await b.newContext({viewport:{width:390,height:844},locale:'ja-JP'});
const errs=[];
const pg=await ctx.newPage();pg.on('pageerror',e=>errs.push(e.message));
await pg.goto(URL0+'#/team');await pg.waitForTimeout(900);
await pg.evaluate(()=>{
  window.__srv={A:{teams:{cur:0,list:[{name:'Aの',team:[{no:445}],at:5e12},{name:'',team:[],at:0},{name:'',team:[],at:0}]},updated_at:5e12,favs:null,memo:null},
                B:{teams:null,updated_at:0,favs:null,memo:null}};
  window.__delay=0;window.__log=[];
  window.fetch=async(url,o)=>{
    const tok=(o&&o.headers&&o.headers.Authorization||'').replace('Bearer ','');const uid=tok==='tokA'?'A':tok==='tokB'?'B':null;
    const p=String(url).replace(/^.*?(\/api\/)/,'/api/');
    __log.push([uid,p,o&&o.method||'GET']);
    const d=__delay;if(d)await new Promise(r=>setTimeout(r,d));
    if(!uid)return new Response(JSON.stringify({error:'login'}),{status:401});
    const s=__srv[uid];let out={};
    if(p==='/api/me/teams'){
      if(o&&o.body){const bd=JSON.parse(o.body);s.teams=bd.teams;s.updated_at=bd.updated_at;out={ok:true}}
      else out={teams:s.teams,updated_at:s.updated_at,now:Date.now()};
    }else if(p==='/api/me/favs'){if(o&&o.body){s.favs=JSON.parse(o.body).favs;out={ok:true}}else out={favs:s.favs}}
    else if(p==='/api/me/memo'){if(o&&o.body){s.memo=JSON.parse(o.body).memo;out={ok:true}}else out={memo:s.memo}}
    return new Response(JSON.stringify(out),{status:200,headers:{'Content-Type':'application/json'}});
  };
  window.twAuth=async()=>AUTH.user?{handle:'t'}:null;
  window.__user=uid=>({uid,getIdToken:async()=>'tok'+uid});
});
/* ① A が読み込み中に B へ切りかわる：A のパーティは B の端末に入らず、B のサーバーにも送られない */
await pg.evaluate(()=>{acAuthChanged(__user('A'))});
await pg.evaluate(()=>{clearTimeout(SYNC.t);SYNC.busy=false;SYNC.at=0;__delay=300;window.__p=teamSync(true)});
await pg.waitForTimeout(80);
await pg.evaluate(()=>{acAuthChanged(__user('B'))});   // A の通信がまだ終わっていない
await pg.evaluate(()=>window.__p);
await pg.waitForTimeout(900);   // B の最初の同期（50ms後に自動で始まる）まで
let st=await pg.evaluate(()=>({teams:TEAMS.list.map(s=>s.team.map(x=>x.no).join()),owner:localStorage.getItem('pcowner'),srvB:__srv.B.teams&&__srv.B.teams.list.map(s=>s.team.length),state:SYNC.state}));
ok(st.teams.every(x=>x===''),'切りかえの途中：Aのパーティが Bの端末に入りました '+JSON.stringify(st));
ok(!st.srvB||st.srvB.every(x=>x===0),'切りかえの途中：Aのパーティが Bのサーバーに送られました '+JSON.stringify(st));
ok(st.owner==='B','端末の持ち主が B になっていません');
ok(st.state!=='err','途中の切りかえを「保存できませんでした」にしました（state='+st.state+'）');
const logB=await pg.evaluate(()=>__log.filter(l=>l[0]==='B'&&l[1]==='/api/me/teams').length);
ok(logB>=1,'切りかえたあと、Bの分を読み直していません');
/* ② B の書きこみ（POST）の途中で A に戻る：返事を待たずに B の中身が A の端末に入らない */
await pg.evaluate(()=>{__delay=0;team=[{no:149,sel:true}];saveTeam()});
await pg.evaluate(()=>{__delay=300;clearTimeout(SYNC.t);SYNC.busy=false;window.__p=teamSync(true)});
await pg.waitForTimeout(100);
await pg.evaluate(()=>{acAuthChanged(__user('A'))});
await pg.evaluate(()=>window.__p);await pg.waitForTimeout(900);
st=await pg.evaluate(()=>({teams:TEAMS.list.map(s=>s.team.map(x=>x.no).join()),srvA:__srv.A.teams.list.map(s=>s.team.map(x=>x.no).join()),owner:localStorage.getItem('pcowner')}));
ok(!st.teams.some(x=>x.includes('149')),'BからAへ：Bのパーティが Aの端末に入りました '+JSON.stringify(st));
ok(!st.srvA.some(x=>x.includes('149')),'BからAへ：Bのパーティが Aのサーバーに送られました '+JSON.stringify(st));
ok(st.teams[0]==='445','Aに戻ったら、Aのパーティが読み込まれません '+JSON.stringify(st));
/* ③ お気に入り・メモの読み込み中に切りかえ：前の人の分を入れない */
await pg.evaluate(()=>{__srv.A.favs={'6':{on:1,at:9}};__delay=300;window.__p=favPull()});
await pg.waitForTimeout(60);
await pg.evaluate(()=>{acAuthChanged(__user('B'))});
const fr=await pg.evaluate(()=>window.__p);
const fv=await pg.evaluate(()=>JSON.stringify(FAV));
ok(!fv.includes('"6"'),'お気に入りの読み込み中に切りかえ：Aのお気に入りが入りました '+fv);
ok(fr===false,'切りかえで捨てた読み込みを「成功」にしました');
/* ④ ログアウト（user=null）でも同じ */
await pg.evaluate(()=>{__srv.B.memo={mon:{'6':{s:'Bのメモ',at:9}},type:{},party:{}};__delay=300;window.__p=memoPull()});
await pg.waitForTimeout(60);
await pg.evaluate(()=>{acAuthChanged(null);acForget()});
await pg.evaluate(()=>window.__p);
const mm=await pg.evaluate(()=>JSON.stringify(MEMO.mon));
ok(!mm.includes('Bのメモ'),'ログアウト中の読み込み：メモが端末に残りました '+mm);
/* ⑤ G04：ログアウトの前に、この端末の通知の宛先をいまの人から外す（外さないと、ログアウトしたあともその人宛ての通知が届く） */
await pg.evaluate(()=>{acAuthChanged(__user('A'));__log.length=0;__delay=0;PUSH.sub={endpoint:'https://push.example.com/x'};PUSH.ready=true;
  window.__order=[];AUTH.fb={au:{signOut:async()=>{__order.push('signOut');acAuthChanged(null)}},auth:{}};
  const f0=window.fetch;window.fetch=async(u,o)=>{if(String(u).includes('/api/me/push/delete'))__order.push('detach');return f0(u,o)}});
await pg.evaluate(()=>acSignOut());
const ord=await pg.evaluate(()=>__order.join('>'));
ok(ord==='detach>signOut','G04 ログアウトの前に宛先を外す（順番：'+ord+'）');
ok(errs.length===0,'画面のエラー '+errs.join('|'));
await b.close();
console.log(ng?'acctswitch: NG':'acctswitch: OK（'+n+'項目）');process.exit(ng?1:0);
