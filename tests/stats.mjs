// 実数値の計算と、ほかの人の育成を取りこむときの決まり（2026/12/01 監査）
// Lv50・個体値31：HP＝種族値＋能力ポイント＋75、ほか＝floor((種族値＋能力ポイント＋20)×性格補正)。能力ポイントは1つ32まで・合計66まで
import {chromium} from 'playwright';
import path from 'node:path';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
let n=0;const ok=(c,m)=>{n++;if(!c){console.error('NG',m);process.exitCode=1}};
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
const pg=await (await b.newContext({locale:'ja-JP'})).newPage();
await pg.route('**/*',r=>new URL(r.request().url()).protocol==='file:'?r.continue():r.fulfill({status:404,body:''}));
await pg.goto('file://'+path.join(ROOT,'dist/index.html')+'#/');await pg.waitForFunction(()=>typeof calcStats==='function'&&typeof cleanSet==='function');
/* 1. すべてのポケモン・メガの姿・性格（上がる・下がる・補正なし）・能力ポイント0と32で、整数の計算と同じ */
const r1=await pg.evaluate(()=>{const bad=[];let cnt=0;
  for(const p of [...P,...MEGAP])for(let up=-1;up<=5;up++)for(let dn=-1;dn<=5;dn++)for(const v of [0,32]){
    const sp=[v,v,0,0,0,0].map((x,i)=>i===0?v:i===1?Math.min(32,66-v):x);
    const got=calcStats(p,sp,up,dn);cnt++;
    p.s.forEach((bs,i)=>{const raw=bs+sp[i]+(i===0?75:20);const m=up===dn?10:i===up?11:i===dn?9:10;const exp=i===0?raw:Math.floor(raw*m/10);if(got[i]!==exp)bad.push([p.n,i,up,dn,got[i],exp])})}
  return {cnt,bad:bad.slice(0,5),n:bad.length}});
ok(r1.n===0,`実数値の計算（${r1.cnt}通り）が整数の計算と同じ `+JSON.stringify(r1.bad));
/* 2. 赤・青の印：いまの値が、1つ前（能力ポイントが1少ない）より2上がった＝赤（上がる性格）、上がらなかった＝青（下がる性格）。式で確かめる */
const r2=await pg.evaluate(()=>{const bad=[];
  for(const p of P)for(let i=1;i<6;i++)for(const [up,dn] of [[i,i===1?2:1],[i===1?2:1,i]])for(let v=0;v<=32;v++){
    const sp=[0,0,0,0,0,0];sp[i]=v;const raw=p.s[i]+v+20,m=i===up?11:9;
    const d=Math.floor(raw*m/10)-Math.floor((raw-1)*m/10);
    const exp=i===up&&d===2?'red':i===dn&&d===0?'blue':'';const mk=natMark(p,sp,up,dn,i);if(mk!==exp)bad.push([p.n,i,up,dn,v,d,mk])}
  return bad.slice(0,5)});
ok(!r2.length,'赤・青の印が「いまの1ポイントで2上がった／上がらなかった」と合う（全ポケモン・0〜32） '+JSON.stringify(r2));
/* 3. ほかの人の育成（上位パーティの登録）を写すとき：覚えない技・持てない特性を外す、能力ポイントは整数・1つ32・合計66 */
const r3=await pg.evaluate(()=>{
  const g=P.find(p=>p.n==='ガブリアス');const ls=lsOf(g);const bad=Object.keys(MD).map(Number).find(id=>!ls.includes(id)&&MV[id]);
  const good=ls.find(id=>MV[id]);const abG=ABD[g.no][0][0];const abX=Object.keys(ABN).find(k=>!ABD[g.no].some(([a])=>a===k)&&!MEGAP.some(m=>m.base===g.no&&m.ab===k));
  const meg=MEGAP.find(m=>m.base===g.no);
  const set={ab:{k:abX},it:null,mv:[{id:good},{id:bad}],sp:[2.7,32,0,0,0,40],up:1,dn:3};
  const c=cleanSet(set,g.no),c0=cleanSet(set);
  const cm=meg?cleanSet({ab:{k:meg.ab},mv:[],sp:[0,0,0,0,0,0]},g.no):null;
  const over=cleanSet({mv:[],sp:[32,32,32,0,0,0]},g.no);
  const ok2=cleanSet({ab:{k:abG},mv:[{id:good}],sp:[0,0,0,0,0,0]},g.no);
  return {mv:c.mv.map(x=>x.id),good,bad,ab:c.ab,sp:c.sp,old:c0.mv.length,megAb:cm&&cm.ab&&cm.ab.k,megExp:meg&&meg.ab,over:over.sp,keep:ok2.ab&&ok2.ab.k,abG}});
ok(r3.mv.length===1&&r3.mv[0]===r3.good,'覚えない技は外す（番号を渡したとき） '+JSON.stringify(r3));
ok(r3.old===2,'番号を渡さないときは前と同じ（覚えるかは見ない）');
ok(r3.ab===null,'持てない特性は外す');
ok(r3.keep===r3.abG,'持てる特性は残す');
ok(!r3.megExp||r3.megAb===r3.megExp,'メガシンカの姿の特性は通す');
ok(JSON.stringify(r3.sp)===JSON.stringify([2,32,0,0,0,32]),'能力ポイントは整数・1つ32まで '+JSON.stringify(r3.sp));
ok(r3.over===null,'合計66を超える能力ポイントは使わない');
await b.close();
console.log(process.exitCode?'stats: NG':`stats: OK（${n}項目）`);
