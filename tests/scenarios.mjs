// Bounded tactical scenarios (src/js/89-battle-scenarios.js): independent expected values for
// order (priority / Tailwind / Trick Room), Protect chains, screens and screen breaking, delayed
// Future Sight / Wish / Yawn, Poltergeist's item condition, per-hit multi-hit HP, Toxic residual,
// Encore / Taunt / hazards bookkeeping, contact punishment, result statuses, determinism, and the
// tactical coverage audit over every selectable form (separate from immediate-action coverage).
import {assertBuilt} from './build-guard.mjs';
assertBuilt();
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

  // 14. Roost: heals round(max/2); for the rest of that turn the user is not Flying (independent
  //     bcalc on a copy without Flying); the type is back on the next turn.
  {const dra=N('カイリュー'),rock=[444,157,317].find(id=>MV[id]&&gmAttackReviewed(id));o.rockMove=!!rock;
   const me=S(dra,[337],{sp:[2,32,0,0,0,32],hp:9999}),op=S(gar,[rock],{side:'op',sp:[2,32,0,0,0,0],hp:9999});me.hp=4000;
   const r=run(me,op,[355,337],[355,337],2);
   const grounded={...me,p:{...me.p,t:me.p.t.filter(x=>x!=='ひこう')}};
   const w1=bc(op,rock,grounded,100),w0=bc(op,rock,me,100);
   o.roost=r.ok&&r.value.worst.turns[0].order[0]==='me'&&ev(r,'worst',1).indexOf('me:roost:'+Math.round(9999/2)+':grounded')>=0
     &&ev(r,'worst',1).indexOf('op:hit:'+rock+':'+w1)>=0&&w1<w0&&ev(r,'worst',2).indexOf('op:hit:'+rock+':'+w0)>=0;
   const full=S(dra,[337],{sp:[2,32,0,0,0,32],hp:9999});
   const rf=run(full,op,[355],[355,337],1);
   o.roostFull=rf.ok&&ev(rf,'worst',1).indexOf('me:roost-fail')>=0&&ev(rf,'worst',1).indexOf('op:hit:'+rock+':'+w0)>=0;}

  // 15. Crash moves: a type immunity or Protect makes the user lose floor(max/2).
  {const gen=N('ゲンガー'),me=S(gar,[136],{hp:9999}),op=S(gen,[],{side:'op',hp:9999});
   const r=run(me,op,[136],[136],1);
   o.crashImmune=r.ok&&ev(r,'worst',1).indexOf('me:crash:4999')>=0&&r.value.worst.meHP===9999-4999&&r.value.worst.oppHP===9999;
   const me2=S(gar,[89],{hp:9999}),op2=S(gar,[136],{side:'op',hp:9999});
   const r2=run(me2,op2,[182,89],[182,89],1);
   o.crashProtect=r2.ok&&ev(r2,'worst',1).indexOf('op:blocked')>=0&&ev(r2,'worst',1).indexOf('op:crash:4999')>=0;
   const me3=S(gar,[136],{hp:9999}),op3=S(gar,[],{side:'op',hp:9999});
   const r3=run(me3,op3,[136],[136],1);
   o.crashHit=r3.ok&&ev(r3,'worst',1).indexOf('me:hit:136:'+bc(me3,136,op3,85))>=0&&!ev(r3,'worst',1).some(e=>e.indexOf('crash')>=0)&&r3.value.worst.hitProb===0.9;}

  // 16. Burn Up: STAB hit, then the user loses Fire (neutral to the foe's Ground move) and the
  //     next Burn Up fails.
  {const arc=N('ウインディ'),me=S(arc,[682],{sp:[2,32,0,0,0,32],hp:9999}),op=S(gar,[89],{side:'op',sp:[2,32,0,0,0,0],hp:9999});
   const r=run(me,op,[682,682],[682],2);
   const lost={...me,p:{...me.p,t:me.p.t.map(x=>x==='ほのお'?'???':x)}};
   const want=bc(op,89,lost,100);
   o.burnUp=r.ok&&r.value.worst.turns[0].order[0]==='me'&&ev(r,'worst',1).indexOf('me:hit:682:'+bc(me,682,op,85))>=0
     &&ev(r,'worst',1).indexOf('me:typeloss:ほのお')>=0&&ev(r,'worst',1).indexOf('op:hit:89:'+want)>=0&&want<bc(op,89,me,100)
     &&ev(r,'worst',2).indexOf('me:typeloss-fail:682')>=0;
   o.burnUpNoType=run(S(gar,[682],{hp:9999}),op,[682],[682],1).value.worst.turns[0].events.indexOf('me:typeloss-fail:682')>=0;}

  // 17. Gigaton Hammer cannot be used twice in a row: such a line is invalid; the default line alternates.
  {const me=S(gar,[893,89],{hp:9999}),op=S(gar,[337],{side:'op',hp:9999});
   o.gigaInvalid=run(me,op,[893,893],[893,89],2).reason==='consecutive-lock'&&run(me,op,[893],[893,89],2).status==='invalid';
   const r=run(me,op,[893,89],[893,89],3);
   o.gigaOk=r.ok&&ev(r,'worst',1).indexOf('me:hit:893:'+bc(me,893,op,85))>=0;
   o.gigaLines=JSON.stringify(scDefaultLines({moves:[893,89]}))===JSON.stringify([[893,89],[89]]);}

  // 18. Party Check core connection: team-level tactical metric, kept separate from immediate.
  {const g=monGuide(gar,{parts:true}).sets.find(x=>x.fmt==='single'&&!x.live&&!x.usage);
   const t1=pcTactical([{no:gar.no,set:g}]),t2=pcTactical([{no:gar.no,set:g},{no:gar.no}]);
   o.pcTactical=t1.ok&&t1.value.metric==='tactical'&&t1.value.total===1&&t1.evidence.engine==='pcTactical'
     &&t2.status==='partial'&&t2.value.members[1].reason==='no-registered-set'&&t2.value.evaluated===1
     &&pcTactical([]).status==='invalid'&&pcTactical([{no:-12345,set:g}]).status==='invalid'
     &&PC_METRIC.IMMEDIATE==='immediate'&&JSON.stringify(pcTactical([{no:gar.no,set:g}]).value)===JSON.stringify(t1.value);}

  // 19. Review fix: recoil derives from the damage actually dealt in the same path.
  {const me=S(gar,[38],{hp:9999}),op=S(gar,[],{side:'op',hp:9999});
   const r=run(me,op,[38],[38],1);
   o.recoilPathOk=r.ok&&['worst','best'].every(pth=>{const e=ev(r,pth,1).find(x=>x.indexOf('me:hit:38:')===0);const dealt=+e.split(':')[3];
     const want=pth==='worst'?bc(me,38,op,85):bc(me,38,op,100);
     return dealt===want&&r.value[pth].meHP===9999-Math.max(1,Math.round(dealt*33/100));});}

  // 20. Item consumption: a resist berry halves only the first super-effective hit.
  {const arc=N('ウインディ'),me=S(gar,[89],{hp:9999}),op=S(arc,[],{side:'op',item:'shucaberry',hp:9999});
   const r=run(me,op,[89,89],[89],2);
   const opNo={...op,item:null},d1=bc(me,89,op,85),d2=bc(me,89,opNo,85);
   o.resistBerryOnce=r.ok&&d1<d2&&ev(r,'worst',1).indexOf('me:hit:89:'+d1)>=0&&ev(r,'worst',1).indexOf('op:item-consumed:shucaberry')>=0
     &&ev(r,'worst',2).indexOf('me:hit:89:'+d2)>=0;
   // Poltergeist then fails because the berry is gone.
   const me2=S(gar,[89,809],{hp:9999}),r2=run(me2,op,[89,809],[89,809],2);
   o.poltAfterConsume=r2.ok&&ev(r2,'worst',2).indexOf('me:poltergeist-fail')>=0;}

  // 21. Focus Sash: survives at 1 from full HP once, then is gone.
  {const me=S(gar,[89],{hp:9999}),op=S(N('ウインディ'),[],{side:'op',item:'focussash'});
   const r=run(me,op,[89,89],[89],2);
   o.sashOnce=r.ok&&ev(r,'worst',1).indexOf('op:item-consumed:focussash')>=0&&r.value.worst.turns[0].events.indexOf('op:fainted')<0
     &&r.value.worst.oppFaintTurn===2;}

  // 22. Sitrus Berry is checked after residual damage (Toxic tick crosses half HP).
  {const me=S(gar,[89],{hp:9999}),op=S(gar,[],{side:'op',item:'sitrusberry',hp:1600});op.hp=801;op.status='psn';
   const r=run(me,op,[182],[182,89],1);
   o.sitrusAfterResidual=r.ok&&ev(r,'worst',1).indexOf('op:poison:200')>=0&&r.value.worst.oppHP===801-200+400;}

  // 23. Attacker order: contact chip, Sitrus, then recoil (Showdown order), never recoil first.
  {const me=S(gar,[38],{item:'sitrusberry',hp:1000}),op=S(gar,[],{side:'op',ab:'rough-skin',hp:9999});me.hp=520;
   const r=run(me,op,[38],[38],1);
   o.chipBerryRecoil=r.ok&&['worst','best'].every(pth=>{const e=ev(r,pth,1).find(x=>x.indexOf('me:hit:38:')===0),dealt=+e.split(':')[3];
     let hp=520-125;if(hp*2<=1000)hp+=250;hp-=Math.max(1,Math.round(dealt*33/100));return r.value[pth].meHP===Math.max(0,hp);});}

  // 24. A fainted Pokemon receives no residual healing (Future Sight KO, then Leftovers).
  {const me=S(gar,[248,89],{hp:9999}),op=S(gar,[],{side:'op',item:'leftovers',hp:160});op.hp=1;
   const fs=bc(me,248,op,85);o.fsKills=fs>1+2*10;
   const r=run(me,op,[248,182,182],[248,182,89],3);
   o.noHealAfterFaint=r.ok&&r.value.worst.oppHP===0&&r.value.worst.oppFaintTurn===3&&ev(r,'worst',3).indexOf('me:futuresight-hit:21')>=0
     &&!ev(r,'worst',3).some(e=>e.indexOf('op:leftovers')===0);}

  // 25. Normal Gem is used up by the boosted Normal move; multi-hit into Sitrus is unsupported.
  {const nm=[...GM_ATTACK_SETS.simple].find(id=>MV[id]&&mvObj(id).t==='ノーマル'&&mvObj(id).cls===0&&!REVIEWED_RECOIL[id]);
   const me=S(gar,[nm],{item:'normalgem',hp:9999}),op=S(gar,[],{side:'op',hp:9999});
   const r=run(me,op,[nm,nm],[nm],2),meNo={...me,item:null};
   o.gemOnce=!!nm&&r.ok&&ev(r,'worst',1).indexOf('me:hit:'+nm+':'+bc(me,nm,op,85))>=0&&ev(r,'worst',2).indexOf('me:hit:'+nm+':'+bc(meNo,nm,op,85))>=0&&bc(me,nm,op,85)>bc(meNo,nm,op,85);
   const r2=run(S(gar,[333],{hp:9999}),S(gar,[],{side:'op',item:'sitrusberry',hp:9999}),[333],[333],1);
   o.multiSitrus=r2.status==='unsupported'&&r2.reason==='multihit-sitrus';}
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
const TACTICAL_COVER_FLOOR=266;
// M-D で姿が増えた（M-C の346→いまのデータ）。決まった数ではなく、図鑑と同じ数をすべて見たかを確かめる
const FORMS_NOW=await pg.evaluate(()=>new Set([...P,...MEGAP].map(p=>p.no)).size);
ok(T.total===FORMS_NOW&&FORMS_NOW>=346,'tactical audit covers all '+FORMS_NOW+' forms');
ok(T.evaluated>=TACTICAL_COVER_FLOOR,'tactical coverage floor '+T.evaluated+'/'+TACTICAL_COVER_FLOOR);
ok(!T.inconsistent.length,'every evaluated scenario path is internally consistent '+JSON.stringify(T.inconsistent));
ok(!(T.counts.failed>0),'no failed tactical evaluations '+JSON.stringify(T.counts));
ok(!errs.length,'no page errors: '+errs.join(' | '));
await b.close();
if(bad){console.error('scenarios: '+bad+'/'+n+' NG');process.exit(1);}
console.log('scenarios: OK（'+n+'項目）');
