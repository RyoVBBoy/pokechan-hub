// G02：ログインしている人が通信の途中で変わっても、前の人のデータを今の人に入れない・送らない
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
    if(p==='/api/push/unsub')return new Response(JSON.stringify({ok:true}),{status:200});
    if(!uid)return new Response(JSON.stringify({error:'login'}),{status:401});
    if(p==='/api/battles')return new Response(JSON.stringify({battles:uid==='A'?[{id:1,fmt:'single',result:'win',opp:[445],my:[6],opp_sel:[445],my_sel:[6],info:{},created_at:1}]:[]}),{status:200,headers:{'Content-Type':'application/json'}});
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
/* ⑥ G04：通知をオフにする。外せなかったのに「オフにしました」と出さない／オフラインでのログアウトは、つながったら端末の鍵で外す */
await pg.evaluate(()=>{acAuthChanged(__user('A'));window.__toasts=[];window.toast=t=>__toasts.push(t);localStorage.removeItem('pcpushunsub');
  window.__mk=(unOk)=>({endpoint:'https://push.example.com/off1',toJSON:()=>({endpoint:'https://push.example.com/off1',keys:{auth:'AAAAAAAAAAAAAAAAAAAAAA',p256dh:'x'}}),unsubscribe:async()=>{if(unOk==='throw')throw new Error('x');return unOk}});
  window.__srvDown=false;const f0=window.fetch;window.fetch=async(u,o)=>{if(__srvDown)throw new TypeError('Failed to fetch');return f0(u,o)}});
let po=await pg.evaluate(async()=>{PUSH.sub=__mk(true);__srvDown=false;const r=await pushOff();return{r,t:__toasts.slice(-1)[0],sub:!!PUSH.sub,q:localStorage.getItem('pcpushunsub')}});
ok(po.r===true&&po.t==='通知をオフにしました'&&!po.sub&&!po.q,'両方できたときだけ「オフにしました」 '+JSON.stringify(po));
po=await pg.evaluate(async()=>{PUSH.sub=__mk(true);__srvDown=true;const r=await pushOff();return{r,t:__toasts.slice(-1)[0],sub:!!PUSH.sub,q:JSON.parse(localStorage.getItem('pcpushunsub')||'[]')}});
ok(po.r===true&&/つながったときに消します/.test(po.t)&&po.q.length===1&&po.q[0].auth,'サーバーから外せなければ、そう知らせて端末の鍵を残す '+JSON.stringify(po));
po=await pg.evaluate(async()=>{PUSH.sub=__mk('throw');__srvDown=true;const r=await pushOff();return{r,t:__toasts.slice(-1)[0],sub:!!PUSH.sub}});
ok(po.r===false&&/できませんでした/.test(po.t)&&po.sub,'どちらもできなければ「できませんでした」で、オンのまま '+JSON.stringify(po));
po=await pg.evaluate(async()=>{__srvDown=false;__log.length=0;acAuthChanged(null);await pushFlushPending();return{q:localStorage.getItem('pcpushunsub'),calls:__log.filter(l=>l[1]==='/api/push/unsub').length}});
ok(!po.q&&po.calls>=1,'つながったら /api/push/unsub で外し、残りを消す '+JSON.stringify(po));
/* オフラインのままログアウト：宛先の鍵を残し、ログアウトは止めない */
po=await pg.evaluate(async()=>{acAuthChanged(__user('A'));PUSH.sub=__mk(true);__srvDown=true;window.__order=[];AUTH.fb={au:{signOut:async()=>{__order.push('signOut');acAuthChanged(null)}},auth:{}};
  window.userFlush=async()=>true;await acSignOut();return{o:__order.join(),q:JSON.parse(localStorage.getItem('pcpushunsub')||'[]').length}});
ok(po.o==='signOut'&&po.q===1,'オフラインでもログアウトでき、外す宛先を残す '+JSON.stringify(po));
/* 同じ人がまた通知の登録をしたら、残した「外す」は取り消す（自分の宛先を消さない） */
po=await pg.evaluate(async()=>{__srvDown=false;acAuthChanged(__user('A'));AUTH.profile={handle:'a'};PUSH_SYNC='';
  Object.defineProperty(window,'Notification',{value:{permission:'granted'},configurable:true});pushResync();await new Promise(r=>setTimeout(r,300));return localStorage.getItem('pcpushunsub')});
ok(!po,'登録し直したら、その宛先の「外す」は取り消す '+po);
ok(await pg.evaluate(async()=>(await pushOwnerOf('pa')).length===16),'持ち主の印は16文字');
/* ⑦ G02：同じ人がログアウトしてまたログインした（その途中で前の通信が返った）：前のログインの答えは入れない */
await pg.evaluate(()=>{__srvDown=false;acAuthChanged(__user('A'));for(const k of Object.keys(FAV))delete FAV[k];favSave()});
await pg.evaluate(()=>{__srv.A.favs={'25':{on:1,at:99}};__delay=300;window.__p=favPull()});
await pg.waitForTimeout(60);
await pg.evaluate(()=>{acAuthChanged(null);acForget();acAuthChanged(__user('A'))});
const fr2=await pg.evaluate(()=>window.__p);
const has25=await pg.evaluate(()=>!!FAV['25']);
ok(fr2===false&&!has25,'同じ人のログインし直し：前のログインの答えを入れない '+JSON.stringify([fr2,has25]));
/* プロフィールの読み込みも同じ */
await pg.evaluate(()=>{__delay=300;AUTH.profile=undefined;window.__p=loadProfile(true).then(()=>'ok',e=>e&&e.stale?'stale':'err')});
await pg.waitForTimeout(60);
await pg.evaluate(()=>{acAuthChanged(__user('B'))});
ok(await pg.evaluate(()=>window.__p)==='stale','プロフィール：切りかえの途中の答えは捨てる');
await pg.evaluate(()=>{__delay=0});
ok(await pg.evaluate(()=>{acAuthChanged(__user('A'));MEDIA_T.abc='tok';acAuthChanged(__user('B'));const a=Object.keys(MEDIA_T).length;return a===0}),'G01 アカウントが変わったら、前の人の画像の札を捨てる');
/* 振り返り（対戦の記録の一覧）：切りかえの途中の答えを、次の人の画面に出さない・「読み込めませんでした」とも言わない */
await pg.evaluate(()=>{acAuthChanged(__user('A'));const d=document.createElement('div');d.id='rp-stats';d.textContent='SENTINEL';document.body.appendChild(d);__delay=300;window.__p=rpLoad()});
await pg.waitForTimeout(60);await pg.evaluate(()=>{acAuthChanged(__user('B'))});await pg.evaluate(()=>window.__p);
const rp=await pg.evaluate(()=>{const t=document.getElementById('rp-stats').textContent;document.getElementById('rp-stats').remove();__delay=0;return t});
ok(rp==='SENTINEL','振り返り：切りかえの途中の記録を出さず、失敗とも言わない（'+rp.slice(0,40)+'）');
ok(errs.length===0,'画面のエラー '+errs.join('|'));
await b.close();
console.log(ng?'acctswitch: NG':'acctswitch: OK（'+n+'項目）');process.exit(ng?1:0);
