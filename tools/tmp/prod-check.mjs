/* 本番の確かめ：node prod.mjs <URL（https://… か file://…/index.html）> <label>。同じ計算を本番と手元の公開物で流して比べる */
import { chromium } from 'playwright';
const URL0=process.argv[2],label=process.argv[3]||URL0;
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
const TEAMS={v:2,cur:0,updated:1700000000000,list:[{name:'本番確認',at:1700000000000,team:[
 {no:445,sel:true,set:{ab:{n:'さめはだ',k:'rough-skin'},it:{n:'いのちのたま',k:'lifeorb'},mv:[{id:89},{id:337},{id:444},{id:182}],sp:[2,32,0,0,0,32],up:1,dn:3,src:'manual'}},
 {no:143,sel:true,set:{ab:{n:'あついしぼう',k:'thick-fat'},it:null,mv:[{id:34},{id:89}],up:1,dn:3,src:'import'}},
 {no:727,sel:true},{no:351},{no:279,set:{ab:{n:'あめふらし',k:'drizzle'},mv:[{id:57}],sp:[32,0,0,32,2,0],up:3,dn:1,src:'copy'}},{no:10152}]},{name:'',team:[]},{name:'',team:[]}]};
const res={label,errs:[]};
const ctx=await b.newContext({viewport:{width:390,height:844},locale:'ja-JP',isMobile:true,hasTouch:true});
await ctx.addInitScript(T=>{if(sessionStorage.getItem('seeded'))return;sessionStorage.setItem('seeded','1');localStorage.setItem('pcstart','1');localStorage.setItem('pcteams',JSON.stringify(T));localStorage.setItem('pcfavs',JSON.stringify({445:{on:1,at:1},6:{on:0,at:2}}));localStorage.setItem('pcmemo',JSON.stringify({v:1,mon:{445:{t:'本番確認のメモ',at:1}},type:{},party:{}}))},TEAMS);
const pg=await ctx.newPage();pg.on('pageerror',e=>res.errs.push(e.message));
const ready=()=>pg.waitForFunction(()=>document.readyState==='complete'&&typeof route==='function'&&typeof favOn==='function'&&!!document.querySelector('#view *'),null,{timeout:60000});
await pg.goto(URL0+'#/');await ready();
res.asset=await pg.evaluate(()=>[...document.scripts].map(s=>s.src.split('/').pop()).filter(Boolean).join(','));
res.calc=await pg.evaluate(()=>{const out={};const pairs=[[445,149],[149,445],[887,983],[1000,10034],[727,970],[350,445]];
 for(const [x,y] of pairs){const a=byNo[x],d=byNo[y];if(!a||!d){out[x+'>'+y]='na';continue}
  const A=mkMon(a,'me',chooseSet(a,true,'single')),D=mkMon(d,'opp',chooseSet(d,true,'single'));const h=estHit(A,D);out[x+'>'+y]=JSON.stringify(h&&{p:h.pct??h.p,m:h.mv&&(h.mv.id||h.mv)})}return out});
res.builds=await pg.evaluate(()=>{const o={};for(const no of [445,149,10034,351,279]){const g=monGuide(byNo[no],{parts:true});o[no]=(g.sets||[]).map(s=>[s.fmt,s.item,(s.moves||[]).join('/'),(s.sp||[]).join('/'),s.nat||s.up+'-'+s.dn].join('|'))}return o});
res.apAlt=await pg.evaluate(()=>{if(typeof bcApAlts!=='function')return 'none';const o={};for(const no of [445,351]){const p=byNo[no],s=monGuide(p,{parts:true}).sets.find(x=>x.sp);if(!s){o[no]='noset';continue}const r=bcApAlts({...s,form:p.no,no:p.no,moves:s.moves,fmt:s.fmt||'single'});o[no]=r.err?'err:'+r.err:r.uncomparable?'uncomparable:'+r.why.join(','):(r.alts||[]).map(a=>a.verdict+':'+a.sp.join('/')).join(';')}return o});
res.select=await pg.evaluate(()=>{try{const r=dgSelect(team);const t=r&&(r.best||r.list&&r.list[0]||r[0]);return JSON.stringify(t&&(t.pick||t.sel||t.nos||t.idx||t))?.slice(0,200)}catch(e){return 'err:'+e.message}});
res.scen=await pg.evaluate(()=>{if(typeof scTacticalEval!=='function')return 'none';const o={};for(const no of [445,149]){const p=byNo[no],s=monGuide(p,{parts:true}).sets.find(x=>x.fmt==='single'&&!x.live&&!x.usage);const r=scTacticalEval(p,s);o[no]=r.status+(r.ok?':'+JSON.stringify(r.value).length:':'+r.reason)}return o});
/* パーティの画面とチェック（診断） */
await pg.evaluate(()=>location.hash='#/team');await pg.waitForFunction(()=>document.querySelector('#tt-seg [data-tt="check"]'),null,{timeout:60000});
res.team=await pg.evaluate(()=>team.map(x=>x.no).join(','));
let t=Date.now();await pg.evaluate(()=>document.querySelector('#tt-seg [data-tt="check"]').click());
await pg.waitForFunction(()=>{const x=document.getElementById('tt-pages');return x&&!x.querySelector('.tt-load')&&(document.getElementById('dgu-sum')||/診断|読み込め/.test(x.innerText))},null,{timeout:120000}).catch(()=>{});
res.diag={ms:Date.now()-t,sum:await pg.evaluate(()=>!!document.getElementById('dgu-sum')),txt:await pg.evaluate(()=>(document.getElementById('dgu-sum')||document.getElementById('tt-pages')).innerText.slice(0,120))};
/* 図鑑の型・ほかの案 */
await pg.evaluate(()=>location.hash='#/p/445');await pg.waitForFunction(()=>document.querySelector('#seg [data-i="4"]'),null,{timeout:60000});
await pg.evaluate(()=>document.querySelector('#seg [data-i="4"]').click());await pg.waitForFunction(()=>document.querySelector('[data-dpf]'),null,{timeout:60000});
res.dexBuilds={cards:await pg.evaluate(()=>document.querySelectorAll('[data-useset]').length),labels:await pg.evaluate(()=>[...new Set([...document.querySelectorAll('.gset-meta')].map(e=>e.innerText.replace(/\s+/g,' ').slice(0,40)))].slice(0,4))};
if(await pg.evaluate(()=>!!document.querySelector('details[data-apalt]'))){await pg.evaluate(()=>document.querySelector('details[data-apalt]').open=true);await pg.waitForFunction(()=>!/計算中|開くと/.test(document.querySelector('details[data-apalt] .apalt-b').textContent),null,{timeout:60000});res.dexAlt=await pg.evaluate(()=>document.querySelector('details[data-apalt] .apalt-b').innerText.slice(0,100))}else res.dexAlt='none';
/* ダメージ計算の画面 */
await pg.evaluate(()=>location.hash='#/calc');await pg.waitForFunction(()=>document.querySelector('.cv-vs')||document.querySelector('#view .koBadge,#view [class*=cv-]'),null,{timeout:60000});
res.calcView=await pg.evaluate(()=>(document.querySelector('#view').innerText.match(/\d+(\.\d+)?%/)||[''])[0]);
/* 保存：読み直しの前後 */
const snap=()=>pg.evaluate(()=>({t:localStorage.getItem('pcteams'),f:localStorage.getItem('pcfavs'),m:localStorage.getItem('pcmemo')}));
await pg.evaluate(()=>{favSet(25,true)});const s0=await snap();
await pg.reload();await ready();const s1=await snap();
res.persist={teams:s0.t===s1.t,favs:s0.f===s1.f,memo:s0.m===s1.m,fav25:await pg.evaluate(()=>favOn(25)&&favOn(445)&&!favOn(6)),memo445:await pg.evaluate(()=>MEMO.mon[445]&&MEMO.mon[445].t),teamLen:await pg.evaluate(()=>team.length)};
res.nullEvent=await pg.evaluate(()=>{dispatchEvent(new StorageEvent('storage',{key:null,storageArea:localStorage}));return{fav:favOn(25),team:team.length,memo:!!(MEMO.mon[445])}});
console.log(JSON.stringify(res));await b.close();
