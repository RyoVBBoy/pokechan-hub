// G07（T32・T33 の一部）：画像から取り込むとき、いまのパーティを黙って消さない／能力ポイントと性格が一通りに決まらないときは知らせる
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
ok(errs.length===0,'画面のエラー '+errs.join('|'));
await b.close();
console.log(ng?'importsave: NG':'importsave: OK（'+n+'項目）');process.exit(ng?1:0);
