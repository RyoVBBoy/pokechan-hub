// G08（画面側）：当サイトの集計の読み直し・古い集計の知らせ・一部だけの集計を覚えない／上位パーティの一部の失敗・形式の切りかえ中の古い答え
import {chromium} from 'playwright';
import path from 'node:path';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
let n=0,ng=0;const ok=(c,m)=>{n++;if(!c){ng++;console.log('NG '+m)}};
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
const pg=await (await b.newContext({locale:'ja-JP'})).newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.goto('file://'+path.join(ROOT,'dist/index.html')+'#/meta');await pg.waitForTimeout(900);
const D=(fmt,o={})=>({fmt,v:3,days:30,previews:30,user_days:25,users:9,seen:[[445,20,80,6]],saved_builds:{},builds:{},saved_fmt:'unspecified',ranked_builds:{},battle_builds:{},partial:false,errors:[],method:{},at:Date.now(),...o});
await pg.evaluate(()=>{window.__usageNet=true;window.__resp=[];window.fetch=async u=>{const r=__resp.shift();if(!r)throw new TypeError('down');if(r==='fail')throw new TypeError('down');return new Response(JSON.stringify(r),{status:200})};
  USAGE.single=null;USAGE.double=null;USAGE.st={};USAGE.at={};localStorage.removeItem('pcusage3_single')});
/* ① 失敗したあと、1分たてば読み直す（前は二度と読まなかった） */
await pg.evaluate(()=>{__resp.push('fail');usageGet('single')});await pg.waitForTimeout(100);
ok(await pg.evaluate(()=>USAGE.st.single==='err'&&!USAGE.single),'失敗を「読み終わった」にしない');
await pg.evaluate(()=>{usageGet('single')});ok(await pg.evaluate(()=>__resp.length===0&&USAGE.st.single==='err'),'1分たつまでは読み直さない（何度も送らない）');
await pg.evaluate(d=>{USAGE.at.single=Date.now()-61e3;__resp.push(d);usageGet('single')},D('single'));await pg.waitForTimeout(100);
ok(await pg.evaluate(()=>!!USAGE.single&&USAGE.st.single==='done'),'G08 失敗のあと1分で読み直す');
ok(await pg.evaluate(()=>!!localStorage.getItem('pcusage3_single')),'完全な集計は覚える');
/* ② 一部だけの集計・古い集計は覚えず、画面にそう出す */
await pg.evaluate(d=>{USAGE.double=null;USAGE.st.double=null;localStorage.removeItem('pcusage3_double');__resp.push(d);usageGet('double')},D('double',{partial:true,errors:['battles']}));await pg.waitForTimeout(100);
ok(await pg.evaluate(()=>!!USAGE.double&&!localStorage.getItem('pcusage3_double')),'G08 一部だけの集計は覚えない');
const h=await pg.evaluate(()=>{FMT='double';return usageMetaHTML()});ok(/一部を読めませんでした/.test(h),'G08 一部だけの集計だと知らせる');
await pg.evaluate(d=>{USAGE.double=null;USAGE.st.double=null;__resp.push(d);usageGet('double')},D('double',{stale:true,stale_at:Date.now()-864e5}));await pg.waitForTimeout(100);
ok(/の集計を出しています/.test(await pg.evaluate(()=>usageMetaHTML())),'G08 古い集計を返されたら、そう知らせる');
ok(/人日/.test(await pg.evaluate(()=>usageMetaHTML()))&&/出されたかではありません/.test(await pg.evaluate(()=>usageMetaHTML())),'G08 数え方（人日）と、6匹にいた＝選出ではないことを書く');
/* ③ 別の形式の答えは、その形式の箱にだけ入る */
await pg.evaluate(d=>{USAGE.single=null;USAGE.st.single=null;localStorage.removeItem('pcusage3_single');__resp.push(d);usageGet('single')},D('double'));await pg.waitForTimeout(100);
ok(await pg.evaluate(()=>!USAGE.single||USAGE.single.fmt==='single'),'G08 形式の違う答えを入れない');
/* ④ 上位パーティ：読んでいる途中に形式を変えたら、前の形式の答えで置きかえない */
await pg.evaluate(()=>{localStorage.removeItem('pctopt2');window.authFetch=async p=>{if(p==='/api/seasons')return{seasons:[{id:1,name:'S1',n:5},{id:2,name:'S2',n:5}]};
  const fm=(p.match(/fmt=(\w+)/)||[])[1];await new Promise(r=>setTimeout(r,fm==='single'?400:50));
  if(window.__fail2&&p.startsWith('/api/seasons/2'))throw new Error('down');
  return{teams:Array.from({length:4},(_,i)=>({rank:i+1,source:'verified',team:[445,149,6,25].map(no=>({no:fm==='single'?no:no+1}))}))}}});
await pg.evaluate(()=>{FMT='single';window.__pA=topLoad(true)});await pg.waitForTimeout(30);
await pg.evaluate(()=>{FMT='double';window.__pB=topLoad(true)});
await pg.evaluate(()=>Promise.all([__pA,__pB]));
const t1=await pg.evaluate(()=>({fmt:TOPT.fmt,st:TOPT.st,nos:TOPT.teams&&TOPT.teams[0]&&TOPT.teams[0].team.map(x=>x.no)}));
ok(t1.fmt==='double'&&t1.st==='ok'&&t1.nos&&t1.nos.length>0&&t1.nos.every(n=>[446,150,7,26].includes(n)),'G08 形式を変えたあと、前の形式（シングル）の遅い答えで置きかえない '+JSON.stringify(t1));
/* ⑤ 一部のシーズンが読めなければ一部と記録し、端末に覚えない */
await pg.evaluate(()=>{localStorage.removeItem('pctopt2');window.__fail2=true;FMT='double'});await pg.evaluate(()=>topLoad(true));
const t2=await pg.evaluate(()=>({p:TOPT.partial,st:TOPT.st,c:localStorage.getItem('pctopt2')}));
ok(t2.st==='ok'&&Array.isArray(t2.p)&&t2.p.includes('S2')&&!t2.c,'G08 一部のシーズンが読めないときは一部と記録し、覚えない '+JSON.stringify(t2));
ok(errs.length===0,'画面のエラー '+errs.join('|'));
await b.close();console.log(ng?'usageclient: NG':'usageclient: OK（'+n+'項目）');process.exit(ng?1:0);
