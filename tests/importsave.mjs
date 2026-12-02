// G07：画像から取り込むとき、いまのパーティを黙って消さない／能力ポイントと性格が一通りに決まらないときは知らせる
import {chromium} from 'playwright';
import path from 'node:path';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const URL0='file://'+path.join(ROOT,'dist/index.html');
let ng=0,n=0;const ok=(c,m)=>{n++;if(!c){ng++;console.log('NG '+m)}};
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
const ctx=await b.newContext({viewport:{width:390,height:844},locale:'ja-JP'});
const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.goto(URL0+'#/team');await pg.waitForTimeout(900);
const slotsOf=()=>pg.evaluate(()=>TEAMS.list.map(s=>s.team.map(x=>x.no).join()).join('|')+' cur='+TEAMS.cur);
const prep=(withTeams)=>pg.evaluate(w=>{
  TEAMS.list=Array.from({length:TEAM_N},()=>({name:'',team:[],at:0}));TEAMS.cur=0;
  w.forEach((no,i)=>{TEAMS.list[i].team=[{no,sel:true}]});team=TEAMS.list[0].team.map(x=>({...x}));saveTeam(true);
  window.__ask=0;window.__askAns=false;window.askConfirm=async()=>{window.__ask++;return window.__askAns};
  IM={slots:[{pos:0,no:445,nameRaw:'ガブリアス'}],kinds:[]};IMPORT_NEXT=null},withTeams);
/* ① 空いている枠があれば、そこに入れる（いまのパーティはそのまま・確かめもしない） */
await prep([6]);
await pg.evaluate(()=>imSave());await pg.waitForTimeout(200);
let st=await slotsOf();
ok(st.startsWith('6|445|')&&await pg.evaluate(()=>window.__ask)===0,'空きがあれば空いている枠へ。いまのは残る（'+st+'）');
/* ② 空きがなければ確かめる：やめれば何も変えない */
await prep([6,25,149]);
await pg.evaluate(()=>{window.__askAns=false;return imSave()});await pg.waitForTimeout(200);
st=await slotsOf();
ok(st.startsWith('6|25|149')&&await pg.evaluate(()=>window.__ask)===1,'空きがなければ確かめる。やめれば何も変えない（'+st+'）');
/* ③ 置きかえてよいと答えたら置きかわる */
await pg.evaluate(()=>{window.__askAns=true;IM={slots:[{pos:0,no:445,nameRaw:'ガブリアス'}],kinds:[]};return imSave()});await pg.waitForTimeout(200);
st=await slotsOf();
ok(st.startsWith('445|25|149'),'置きかえてよいなら取り込んだものになる（'+st+'）');
/* ④ 数値に合う組み合わせが複数あるとき amb が2以上になり、カードに注意が出る */
const amb=await pg.evaluate(()=>{
  /* 読めた能力ポイントなし（spr=null）で、性格の補正がある数値を作る：同じ数値になる別の（能力ポイント・性格）の組み合わせを探す */
  let seed=12345;const rnd=()=>(seed=(seed*1103515245+12345)&0x7fffffff)/0x7fffffff;
  for(const p of P.slice(0,150)){for(let t=0;t<40;t++){
    const sp=[Math.floor(rnd()*20),...Array.from({length:5},()=>Math.floor(rnd()*14))];const up=1+Math.floor(rnd()*5);let dn=1+Math.floor(rnd()*5);if(dn===up)dn=up%5+1;
    const vals=[p.s[0]+sp[0]+75,...[1,2,3,4,5].map(i=>Math.floor((p.s[i]+sp[i]+20)*(i===up?1.1:i===dn?.9:1)))];
    const r=solveStats(p,vals,null);if(r&&r.amb>1)return{no:p.no,amb:r.amb,vals}}}
  return null});
ok(!!amb,'一通りに決まらない例が見つかる（能力ポイントなしで読んだとき）');
if(amb){
  const html=await pg.evaluate(a=>{const p=byNo[a.no],vals=a.vals;
    const sl={pos:0,no:p.no,nameRaw:p.n,nameConf:1,vals,spr:null};sl.solve=solveStats(p,vals,null);return imCard(sl,0)},amb);
  ok(/通りあります/.test(html),'一通りに決まらないとき、カードに確かめてほしい注意が出る');
}
ok(await pg.evaluate(()=>{const p=byNo[445],vals=[p.s[0]+75+10,p.s[1]+20+24,p.s[2]+20,p.s[3]+20,p.s[4]+20,p.s[5]+20+24];const r=solveStats(p,vals,[10,24,0,0,0,24]);return !!r&&r.sp[0]===10&&r.sp[1]===24&&r.sp[5]===24}),'能力ポイントが読めていれば、その値に決まる');
/* ⑤ 端末・サーバー・共有から入る育成の形を確かめる（cleanTeam） */
const cl=await pg.evaluate(()=>{
  const ok1={no:445,sel:true,set:{sp:[10,20,0,0,0,32],up:1,dn:2,vals:[1,2,3,4,5,6],mv:[{id:1},{id:2},{id:3},{id:4}],it:{k:'x'}}};
  const bad={no:149,sel:true,set:{sp:[32,32,32,0,0,0],up:1,dn:2,vals:[1,2,3,4,5,6],mv:[{id:1},{id:2},{id:3},{id:4},{id:5},{id:6},{n:'x'}]}};
  const bad2={no:6,sel:true,set:{sp:[40,0,0,0,0,0]}};const bad3={no:25,sel:true,set:'<script>'};
  const r=cleanTeam([ok1,bad,bad2,bad3,{no:1},{no:2},{no:3},{no:4}]);
  return{n:r.length,ok1:r[0].set,bad:r[1].set,bad2:r[2].set,bad3:r[3].set}});
ok(cl.n===6,'6匹までに切る（'+cl.n+'）');
ok(JSON.stringify(cl.ok1.sp)==='[10,20,0,0,0,32]'&&cl.ok1.up===1&&cl.ok1.mv.length===4&&cl.ok1.it.k==='x','決まりに合う育成はそのまま');
ok(cl.bad.sp===undefined&&cl.bad.vals===undefined&&cl.bad.up===undefined&&cl.bad.mv.length===4,'合計66を超える能力ポイントは外し、技は4つまで（'+JSON.stringify(cl.bad)+'）');
ok(cl.bad2.sp===undefined,'1つが32を超える能力ポイントは外す');
ok(cl.bad3===undefined,'形のおかしい育成は捨てる');
/* ⑥ 指示書の例：種族値がすべて100、実数値 [175,132,120,120,120,120]。補正なし＋攻撃12 と、攻撃↑防御↓＋防御14 の両方が出る（T37） */
const ex=await pg.evaluate(()=>{const p={no:-1,s:[100,100,100,100,100,100]};const r=solveStats(p,[175,132,120,120,120,120],null);
  return{amb:r.amb,c:r.cands.map(c=>[c.up,c.dn,c.sp.join(',')])}});
ok(ex.amb>=2,'指示書の例：一通りに決まらないと数える（'+ex.amb+'）');
ok(ex.c.some(c=>c[0]===c[1]&&c[2]==='0,12,0,0,0,0'),'指示書の例：補正なし＋攻撃12 が候補にある '+JSON.stringify(ex.c));
ok(ex.c.some(c=>c[0]===1&&c[1]===2&&c[2]==='0,0,14,0,0,0'),'指示書の例：攻撃↑防御↓＋防御14 が候補にある');
ok(await pg.evaluate(()=>{const p={no:-1,s:[100,100,100,100,100,100]};const r=solveStats(p,[175,132,120,120,120,120],[0,12,0,0,0,0]);return r.amb===1&&r.up===r.dn}),'読めた能力ポイントがあれば、それで1つに絞れる');
/* 同じ性格の中の幅（補正で切り捨てが起きると、2つの値が同じ実数値になる） */
ok(await pg.evaluate(()=>{const p={no:-1,s:[100,100,100,100,100,100]};
  /* 補正0.9の能力は、となり合う2つの値が同じ実数値になることがある（攻撃↑防御↓で、防御に幅） */
  for(let s=0;s<32;s++){const v=Math.floor((120+s)*.9);if(Math.floor((121+s)*.9)===v){const r=solveStats(p,[175,132,v,120,120,120],null);return !!r&&r.cands.some(c=>c.up===1&&c.dn===2&&c.range[2][0]!==c.range[2][1])}}return false}),'同じ性格の中の幅も数える（range）');
/* 取り込みの欄：候補のボタンで選び直せる */
await pg.goto(URL0+'#/import');await pg.waitForTimeout(700);
await pg.evaluate(()=>{const p=byNo[445];const vals=[p.s[0]+75,...[1,2,3,4,5].map(i=>Math.floor((p.s[i]+20)))];
  IM={slots:Array.from({length:6},(_,i)=>({pos:i,nameRaw:''})),kinds:['ステータス画面']};
  /* 補正なしで全部0 → 上がる・下がるの組み合わせで同じになることがある数値をさがす */
  let seed=7;const rnd=()=>(seed=(seed*1103515245+12345)&0x7fffffff)/0x7fffffff;
  for(let t=0;t<400;t++){const sp=[3,...Array.from({length:5},()=>Math.floor(rnd()*12))];const up=1+Math.floor(rnd()*5);let dn=1+Math.floor(rnd()*5);if(dn===up)dn=up%5+1;
    const v=[p.s[0]+sp[0]+75,...[1,2,3,4,5].map(i=>Math.floor((p.s[i]+sp[i]+20)*(i===up?1.1:i===dn?.9:1)))];const r=solveStats(p,v,null);
    if(r&&r.amb>1&&r.cands.length>1){Object.assign(IM.slots[0],{nameRaw:'ガブリアス',vals:v,spr:null});break}}
  IM.slots.forEach(imResolve);IM.mix=imMixCheck(IM.slots);imDraw()});
const nb=await pg.$$eval('[data-cand]',x=>x.length);
ok(nb>=2,'取り込みの欄に候補のボタンが出る（'+nb+'）');
if(nb>=2){const before=await pg.evaluate(()=>[IM.slots[0].solve.up,IM.slots[0].solve.dn].join());
  await pg.click('[data-cand="1"]');const after=await pg.evaluate(()=>[IM.slots[0].solve.up,IM.slots[0].solve.dn,IM.slots[0].solve.picked].join());
  ok(after!==before+',true'&&/true$/.test(after),'候補のボタンで選び直せる（'+before+' → '+after+'）')}
/* ⑦ 2枚の画像の名前が違う（別のパーティ）→ 警告と確かめ。やめれば保存しない（T36） */
await pg.evaluate(()=>{IM={slots:Array.from({length:6},(_,i)=>({pos:i,nameRaw:''})),kinds:['能力画面','ステータス画面']};
  IM.slots[0]=Object.assign(IM.slots[0],{nameRaw:'ガブリアス',nm:{ab:'ガブリアス',stat:'カイリュー'}});
  IM.slots[1]=Object.assign(IM.slots[1],{nameRaw:'リザードン',nm:{ab:'リザードン',stat:'リザードン'}});
  IM.slots.forEach(imResolve);IM.mix=imMixCheck(IM.slots);imDraw()});
ok(await pg.$('#im-mix')!==null,'2枚の画像で名前が違うと警告が出る');
ok(await pg.evaluate(()=>IM.mix.length===1&&IM.mix[0].pos===0&&IM.mix[0].sure),'食い違いは1匹目だけ（同じ名前の2匹目は食い違いにしない）');
await pg.evaluate(()=>{TEAMS.list=Array.from({length:TEAM_N},()=>({name:'',team:[],at:0}));TEAMS.cur=0;TEAMS.list[0].team=[{no:6,sel:true}];team=[{no:6,sel:true}];saveTeam(true);
  window.__ask=0;window.askConfirm=async()=>{window.__ask++;return false}});
await pg.evaluate(()=>imSave());await pg.waitForTimeout(150);
ok(await pg.evaluate(()=>window.__ask===1&&TEAMS.list.map(s=>s.team.map(x=>x.no).join()).join('|')==='6||'),'食い違いを確かめて、やめれば何も保存しない');
/* ⑧ 決まりに合わない育成は、取り込みでも保存しない */
await pg.evaluate(()=>{IM={slots:Array.from({length:6},(_,i)=>({pos:i,nameRaw:''})),kinds:['能力画面']};IM.slots[0]=Object.assign(IM.slots[0],{nameRaw:'ガブリアス'});IM.slots.forEach(imResolve);
  IM.slots[0].it={n:'リザードナイトX',k:'charizarditex',c:1};IM.mix=[];window.askConfirm=async()=>true});
await pg.evaluate(()=>imSave());await pg.waitForTimeout(150);
ok(await pg.evaluate(()=>TEAMS.list.map(s=>s.team.map(x=>x.no).join()).join('|')==='6||'),'ほかの種族のメガストーンを持つ取り込みは保存しない');
/* ⑨ useTeam（共有・上位パーティ・型の例を入れる入口）：決まりに合わなければ確かめる。やめれば入れない／同意すれば空にして入れる */
await pg.evaluate(()=>{window.__ask=0;window.askConfirm=async()=>{window.__ask++;return false}});
const r1=await pg.evaluate(()=>useTeam('x',[{no:445,set:{ab:{k:'levitate'},mv:[{id:89},{id:89}]}}]));
ok(r1===false&&await pg.evaluate(()=>window.__ask===1&&TEAMS.list.map(s=>s.team.map(x=>x.no).join()).join('|')==='6||'),'決まりに合わない共有は、確かめてやめれば入れない');
await pg.evaluate(()=>{window.askConfirm=async()=>true});
await pg.evaluate(()=>useTeam('x',[{no:445,set:{ab:{k:'levitate'},it:{k:'choicescarf'},mv:[{id:89},{id:89}],sp:[0,0,0,0,0,0],up:0,dn:2}}]));await pg.waitForTimeout(200);
const put=await pg.evaluate(()=>{const s=TEAMS.list.find(x=>x.team.some(m=>m.no===445));const m=s&&s.team.find(m=>m.no===445);return m&&m.set});
ok(put&&put.ab===null&&put.mv.length===1&&put.up===-1&&put.dn===-1&&put.it&&put.it.k==='choicescarf','同意すれば、合わない項目（特性・重なる技・HPの性格）だけ空にして入れる '+JSON.stringify(put));
/* ⑩ 編集の画面：決まりに合わない値を保存していたら出す（消さずに held） */
await pg.evaluate(()=>{TEAMS.list[0].team=cleanTeam([{no:445,sel:true,set:{sp:[32,32,32,0,0,0],up:1,dn:2,mv:[{id:89}]}}]);switchTeam(1);switchTeam(0)});
await pg.goto(URL0+'#/edit/0');await pg.waitForTimeout(600);
ok(/32,32,32/.test(await pg.evaluate(()=>(document.getElementById('ed-legal')||{}).textContent||'')),'編集の画面に、前に保存した決まりに合わない値を出す');
ok(errs.length===0,'画面のエラー '+errs.join('|'));
await b.close();
console.log(ng?'importsave: NG':'importsave: OK（'+n+'項目）');process.exit(ng?1:0);
