// Bounded tactical scenarios (src/js/89-battle-scenarios.js): independent expected values for
// order (priority / Tailwind / Trick Room), Protect chains, screens and screen breaking, delayed
// Future Sight / Wish / Yawn, Poltergeist's item condition, per-hit multi-hit HP, Toxic residual,
// Encore / Taunt / hazards bookkeeping, contact punishment, result statuses, determinism, and the
// tactical coverage audit over every selectable form (separate from immediate-action coverage).
import {chromium} from 'playwright';
import path from 'node:path';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const URL0='file://'+path.join(ROOT,'dist/index.html');
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
const pg=await (await b.newContext({viewport:{width:390,height:844},locale:'ja-JP'})).newPage();
const errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.route(/^https?:/,r=>r.abort());
await pg.goto(URL0+'#/');await pg.waitForTimeout(700);
let n=0,bad=0;const ok=(c,m)=>{n++;if(!c){bad++;console.error('NG',m)}};

const R=await pg.evaluate(()=>{
  const o={};
  const N=s=>P.find(x=>x.n===s),gar=N('ガブリアス');
  const S=(p,ids,x={})=>{const m=mkMon(p,x.side||'me',{ab:x.ab||'pressure',item:x.item||null,moves:ids.filter(id=>MV[id]).map(mvObj),sp:x.sp||[2,32,0,0,0,32],up:x.up??1,dn:x.dn??3});if(x.hp){m.max=m.hp=x.hp}return m;};
  const run=(me,op,line,set,t)=>scScenario(me,op,line,{setMoves:set,turns:t});
  const ev=(r,path,t)=>r.value[path].turns[t-1].events;
  const bc=(a,id,d,roll,x={})=>bcalc(a,mvObj(id),d,{r:roll,format:'single',...x}).dmg;

  // 1. Tailwind: slower side doubles speed for the 3 turns after use, then expires.
  {const me=S(gar,[89],{sp:[2,32,0,0,0,0],hp:9999}),op=S(gar,[337],{side:'op',sp:[2,32,0,0,0,32],hp:9999});
   const sm=effSpd(me,op),so=effSpd(op,me);o.twPre=so>sm&&2*sm>so;
   const r=run(me,op,[366,89,89,89,89],[366,89],5);
   o.tw=r.ok&&['worst','best'].every(p=>{const T=r.value[p].turns;
     return JSON.stringify(T.map(x=>x.order))===JSON.stringify([['op','me'],['me','op'],['me','op'],['me','op'],['op','me']])
       &&T[0].field.tw.me===3&&T[3].field.tw.me===0;});}

  // 2. Trick Room: -7 priority on use, slower first for the next four turns; reusing it ends it.
  {const me=S(gar,[89],{sp:[2,32,0,0,0,0],hp:9999}),op=S(gar,[337],{side:'op',sp:[2,32,0,0,0,32],hp:9999});
   const r=run(me,op,[433,89,89,89,89],[433,89],5);
   o.tr=r.ok&&JSON.stringify(r.value.worst.turns.map(x=>x.order))===JSON.stringify([['op','me'],['me','op'],['me','op'],['me','op'],['me','op']]);
   const r2=run(me,op,[433,433,89],[433,89],3);
   o.trToggle=r2.ok&&ev(r2,'worst',2).indexOf('me:trickroom-off')>=0&&JSON.stringify(r2.value.worst.turns[2].order)===JSON.stringify(['op','me']);}

  // 3. Protect: +4 priority blocks the hit; a consecutive Protect fails in the worst path only.
  {const me=S(gar,[89],{hp:9999}),op=S(gar,[337],{side:'op',hp:9999});
   const r=run(me,op,[182,182,89],[182,89],3);
   o.protect=r.ok&&r.value.worst.turns[0].order[0]==='me'&&ev(r,'worst',1).indexOf('op:blocked')>=0
     &&ev(r,'worst',2).indexOf('me:protect-fail')>=0&&ev(r,'worst',2).some(e=>e.indexOf('op:hit:337:')===0)
     &&ev(r,'best',2).indexOf('op:blocked')>=0;}

  // 4. Reflect halves the foe's physical hit (independent bcalc with screen); Brick Break removes it.
  {const me=S(gar,[89],{sp:[2,32,0,0,0,32],hp:9999}),op=S(gar,[337],{side:'op',sp:[2,32,0,0,0,0],hp:9999});
   const r=run(me,op,[115,89],[115,89],2);
   const want=bc(op,337,me,100,{screen:true});
   o.reflect=r.ok&&ev(r,'worst',2).indexOf('op:hit:337:'+want)>=0&&want<bc(op,337,me,100);
   const opB=S(gar,[280],{side:'op',sp:[2,32,0,0,0,0],hp:9999});
   const r2=run(me,opB,[115,89],[115,89],1);
   o.brickBreak=r2.ok&&ev(r2,'worst',1).indexOf('op:screens-broken')>=0&&ev(r2,'worst',1).indexOf('op:hit:280:'+bc(opB,280,me,100))>=0;}

  // 5. Future Sight lands at the end of the second turn after use, ignoring nothing else; one at a time.
  {const me=S(gar,[248,89],{hp:9999}),op=S(gar,[337],{side:'op',hp:9999});
   const r=run(me,op,[248,89,89],[248,89],3);
   o.fs=r.ok&&ev(r,'worst',1).indexOf('me:futuresight-set')>=0&&!ev(r,'worst',2).some(e=>e.indexOf('futuresight-hit')>=0)
     &&ev(r,'worst',3).indexOf('me:futuresight-hit:'+bc(me,248,op,85))>=0&&ev(r,'best',3).indexOf('me:futuresight-hit:'+bc(me,248,op,100))>=0;
   const r2=run(me,op,[248,248],[248,89],2);
   o.fsOnce=r2.ok&&ev(r2,'worst',2).indexOf('me:futuresight-fail')>=0;}

  // 6. Wish heals floor(max/2) of the wisher at the end of the next turn.
  {const me=S(gar,[89]),op=S(gar,[],{side:'op'});const hp0=Math.floor(me.max*0.3);me.hp=hp0;
   const r=run(me,op,[273,89],[273,89],2);
   o.wish=r.ok&&r.value.worst.meHP===Math.min(me.max,hp0+Math.floor(me.max/2))&&ev(r,'worst',1).indexOf('me:wish-set')>=0
     &&!ev(r,'worst',1).some(e=>e.indexOf('wish-heal')>=0);}

  // 7. Yawn: asleep at the end of the next turn; 1 skipped turn (worst) vs 3 (best).
  {const me=S(gar,[89],{hp:9999}),op=S(gar,[337],{side:'op',hp:9999});
   const r=run(me,op,[281,89,89,89,89],[281,89],5);
   o.yawn=r.ok&&ev(r,'worst',2).indexOf('op:fell-asleep:1')>=0&&ev(r,'worst',3).indexOf('op:asleep')>=0
     &&ev(r,'worst',4).indexOf('op:woke')>=0&&ev(r,'best',2).indexOf('op:fell-asleep:3')>=0
     &&[3,4,5].every(t=>ev(r,'best',t).indexOf('op:asleep')>=0);}

  // 8. Poltergeist fails on an itemless foe; with Leftovers it hits for the plain bcalc damage, then Leftovers heals.
  {const me=S(gar,[809],{hp:9999}),op=S(gar,[337],{side:'op'});
   const r=run(me,op,[809],[809],1);
   o.poltNoItem=r.ok&&ev(r,'worst',1).indexOf('me:poltergeist-fail')>=0&&r.value.worst.oppHP===op.max;
   const op2=S(gar,[337],{side:'op',item:'leftovers'}),d=bc(me,809,op2,85);
   const r2=run(me,op2,[809],[809],1);
   o.poltItem=r2.ok&&r2.value.worst.oppHP===Math.min(op2.max,op2.max-d+Math.max(1,Math.floor(op2.max/16)));}

  // 9. Multi-hit (Icicle Spear 2–5): pessimistic = 2 minimum hits, optimistic = 5 maximum hits.
  {const me=S(gar,[333],{hp:9999}),op=S(gar,[337],{side:'op',hp:9999});
   const r=run(me,op,[333],[333],1);
   o.multi=r.ok&&r.value.worst.oppHP===9999-2*bc(me,333,op,85)&&r.value.best.oppHP===9999-5*bc(me,333,op,100);}

  // 10. Toxic: badly-poisoned residual floor(max*n/16) on consecutive turns.
  {const me=S(gar,[89],{hp:9999}),op=S(gar,[337],{side:'op',hp:9999});
   const r=run(me,op,[92,89,89],[92,89],3);
   o.toxic=r.ok&&[1,2,3].every(t=>ev(r,'worst',t).indexOf('op:poison:'+Math.floor(9999*t/16))>=0);}

  // 11. Encore needs a previous move; then the foe is locked; Taunt and hazards bookkeeping.
  {const me=S(gar,[89],{sp:[2,32,0,0,0,32],hp:9999}),op=S(gar,[337],{side:'op',sp:[2,32,0,0,0,0],hp:9999});
   const r=run(me,op,[227,227,89],[227,89],3);
   o.encore=r.ok&&ev(r,'worst',1).indexOf('me:encore-fail')>=0&&ev(r,'worst',2).indexOf('me:encore:337')>=0&&r.value.worst.turns[1].field.enc.op===2;
   const rt=run(me,op,[269,269],[269,89],2);
   o.taunt=rt.ok&&ev(rt,'worst',1).indexOf('me:taunt')>=0&&ev(rt,'worst',2).indexOf('me:taunt-fail')>=0;
   const rh=run(me,op,[446,446],[446,89],2);
   o.hazard=rh.ok&&ev(rh,'worst',1).indexOf('me:hazard-set-no-entry:446')>=0&&ev(rh,'worst',2).indexOf('me:hazard-fail:446')>=0;}

  // 12. Contact punishment: Rough Skin chips floor(max/8) per contact hit.
  {const me=S(gar,[337]),op=S(gar,[89],{side:'op',ab:'rough-skin',hp:9999});
   const r=run(me,op,[337],[337],1);
   o.roughSkin=r.ok&&ev(r,'worst',1).indexOf('me:contact-chip:'+Math.floor(me.max/8))>=0;}

  // 13. Result statuses and determinism.
  {const me=S(gar,[89]),op=S(gar,[337],{side:'op'});
   o.stUnsupported=run(me,op,[194],[194,89],1).status==='unsupported';
   o.stBadLine=run(me,op,[],[89],1).status==='invalid';
   o.stNotInSet=run(me,op,[337],[89],1).status==='invalid';
   const ms=S(gar,[89,337],{item:'choicescarf'});
   o.stChoice=scScenario(ms,op,[89,337],{setMoves:[89,337]}).status==='invalid';
   const a=run(me,op,[89,89],[89],2),b2=run(me,op,[89,89],[89],2);
   o.deterministic=a.status==='estimated'&&JSON.stringify(a.value)===JSON.stringify(b2.value)&&a.evidence.assumptions.indexOf('all-actions-hit')>=0;
   o.weatherRestored=B.weather===null||B.weather===undefined||typeof B.weather==='object';}
  return o;
});
for(const [k,v] of Object.entries(R))ok(v===true,'scenario: '+k+' = '+JSON.stringify(v));

// Tactical coverage over every selectable form (separate metric from immediate-action coverage).
const T=await pg.evaluate(()=>{
  const forms=[...new Map([...P,...MEGAP].map(p=>[p.no,p])).values()];
  const rows=[],reasons={};const inconsistent=[];let inversions=0;
  const t0=performance.now();
  for(const p of forms){
    let s=null;try{const g=monGuide(p,{parts:true});s=g.sets.find(x=>x.fmt==='single'&&!x.live&&!x.usage);}catch(e){}
    if(!s){rows.push({no:p.no,status:'no-set'});continue}
    const r=scTacticalEval(p,s);
    rows.push({no:p.no,status:r.status});
    if(!r.ok){const k=r.reason||r.status;reasons[k]=(reasons[k]||0)+1}
    else{if(r.value.consistent===false)inconsistent.push(p.no);inversions+=r.value.inversions||0;}
  }
  const counts=rows.reduce((a,x)=>(a[x.status]=(a[x.status]||0)+1,a),{});
  return {total:rows.length,counts,evaluated:rows.filter(x=>x.status==='estimated'||x.status==='verified').length,reasons,inconsistent,inversions,ms:Math.round(performance.now()-t0)};
});
console.log('tactical coverage '+JSON.stringify(T));
// Tactical-scenario coverage floor (separate from the immediate-action floors 199/226 in dexpage.mjs).
const TACTICAL_COVER_FLOOR=254;
ok(T.total===346,'tactical audit covers all 346 forms');
ok(T.evaluated>=TACTICAL_COVER_FLOOR,'tactical coverage floor '+T.evaluated+'/'+TACTICAL_COVER_FLOOR);
ok(!T.inconsistent.length,'every evaluated scenario path is internally consistent '+JSON.stringify(T.inconsistent));
ok(!(T.counts.failed>0),'no failed tactical evaluations '+JSON.stringify(T.counts));
ok(!errs.length,'no page errors: '+errs.join(' | '));
await b.close();
if(bad){console.error('scenarios: '+bad+'/'+n+' NG');process.exit(1);}
console.log('scenarios: OK（'+n+'項目）');
