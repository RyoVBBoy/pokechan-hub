// Party Check shared core (src/js/88-party-core.js): result-status taxonomy, reproducible
// evidence, status aggregation, input-contract validators, and thin adapters over the reviewed
// engines (dgMatch / metaOpps / prScore / bdMon / teamArch / dgSelect / win-conditions / objectives).
// The core is dormant in the live app; this suite is its validation.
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
  // --- Spine: taxonomy + aggregation rules ---
  o.statusFrozen=PC_STATUS.VERIFIED==='verified'&&PC_STATUS.FAILED==='failed'&&Object.isFrozen(PC_STATUS);
  o.rankTerminal=PC_STATUS_RANK.failed>PC_STATUS_RANK.invalid&&PC_STATUS_RANK.invalid>PC_STATUS_RANK.unsupported;
  o.cb=[
    pcCombineStatus(['verified','verified'])==='verified',
    pcCombineStatus(['verified','estimated'])==='estimated',
    pcCombineStatus(['verified','partial'])==='partial',
    pcCombineStatus(['verified','unsupported'])==='partial',
    pcCombineStatus(['unsupported','unsupported'])==='unsupported',
    pcCombineStatus(['estimated','failed'])==='failed',
    pcCombineStatus(['verified','invalid'])==='invalid',
    pcCombineStatus(['unsupported','invalid'])==='invalid',
    pcCombineStatus(['failed','invalid'])==='failed',
    pcCombineStatus([])==='unsupported'
  ].every(Boolean);
  // --- Result + evidence shape ---
  const res=pcResult('verified',{x:1},{evidence:pcEvidence({engine:'t',assumptions:['a'],refs:['r'],device:false}),reason:null});
  o.result=res.ok===true&&res.status==='verified'&&res.value.x===1&&res.evidence.engine==='t'&&res.evidence.device===false&&res.evidence.assumptions[0]==='a';
  o.resultBadStatus=pcResult('nonsense',1).status==='failed';
  o.evidenceDefaultDevice=pcEvidence({engine:'t'}).device===false; // reference-model, never device-verified by default
  o.okSet=pcResult('estimated',1).ok&&pcResult('partial',1).ok&&!pcResult('unsupported',1).ok&&!pcResult('failed',1).ok&&!pcResult('invalid',1).ok;
  // --- pcTry guards throws ---
  o.tryThrow=pcTry('x',()=>{throw new Error('boom')}).status==='failed';
  o.tryMalformed=pcTry('x',()=>({notAResult:1})).status==='failed';
  o.tryPass=pcTry('x',()=>pcResult('verified',5)).value===5;
  // --- pcCombine aggregates values + status ---
  const comb=pcCombine([pcResult('verified',1),pcResult('estimated',2)]);
  o.combine=comb.status==='estimated'&&comb.value.length===2&&comb.evidence.inputs.count===2;
  // --- Intent / hard-lock validators ---
  o.intentNull=pcValidateIntent(null).status==='verified';
  o.intentOk=pcValidateIntent({archetype:'rain',winCon:'sweep',weight:{coverage:2,speed:1}}).status==='verified';
  o.intentBadType=pcValidateIntent(42).status==='invalid';
  o.intentBadWeight=pcValidateIntent({weight:{coverage:'x'}}).status==='invalid';
  o.lockNull=pcValidateLocks([{no:1}],null).status==='verified';
  o.lockOk=pcValidateLocks([{no:1},{no:2}],{slots:[0],moves:[{slot:1,id:14}],mega:'none'}).status==='verified';
  o.lockSlotOob=pcValidateLocks([{no:1}],{slots:[3]}).status==='invalid';
  o.lockMoveOob=pcValidateLocks([{no:1}],{moves:[{slot:9,id:14}]}).status==='invalid';
  o.lockMegaBad=pcValidateLocks([{no:1}],{mega:'sometimes'}).status==='invalid';
  o.lockMegaNum=pcValidateLocks([{no:1}],{mega:10034}).value.mega===10034;

  // --- Adapters over live engines ---
  const N=s=>P.find(x=>x.n===s);
  const S=(p,ids,opt={})=>mkMon(p,opt.side||'me',{ab:opt.ab||(ABD[p.no]||[[null]])[0][0],item:opt.item||null,moves:(ids||[]).map(mvObj),sp:opt.sp||[2,32,0,0,0,32],up:opt.up??1,dn:opt.dn??3});
  const garchomp=N('ガブリアス'),ttar=N('バンギラス');
  // Battle-state matchup
  const mm=pcVersus(S(garchomp,[89]),S(ttar,[242],{side:'op'}));
  o.matchup=mm.status==='estimated'&&typeof mm.value.outcome==='string'&&mm.evidence.assumptions.indexOf('opp-set-assumed')>=0&&mm.ok;
  o.matchupConfirmed=pcVersus(S(garchomp,[89]),S(ttar,[242],{side:'op'}),{oppSetConfirmed:true}).status==='verified';
  o.matchupInvalid=pcVersus(null,S(ttar,[242])).status==='invalid';
  // Opponent pool — deterministic + invariant
  const poolA=pcOpponentPool(20),poolB=pcOpponentPool(20);
  o.pool=poolA.ok&&Array.isArray(poolA.value)&&poolA.value.length>0&&typeof poolA.value[0].no==='number';
  o.poolInvariant=JSON.stringify(poolA.value)===JSON.stringify(poolB.value);
  // Synergy / role / strategy
  o.synergy=pcSynergy(garchomp,[ttar]).status==='estimated';
  // Review fix: a conditional (weather/field) request is not answered with the unconditional score.
  {const u=pcSynergy(garchomp,[ttar]),c=pcSynergy(garchomp,[ttar],{weather:'rain'}),f=pcSynergy(garchomp,[ttar],{terrain:'grassy'});
   o.synergyUnconditional=u.value.conditional===false&&u.evidence.assumptions.indexOf('unconditional')>=0;
   o.synergyWx=c.status==='unsupported'&&c.reason==='conditional-context-not-evaluated'&&c.value===null&&f.status==='unsupported';}
  o.role=(()=>{const r=pcRole({no:garchomp.no});return r.ok&&r.value;})();
  o.strat=(()=>{const r=pcStrategies([{no:garchomp.no},{no:ttar.no}]);return r.ok;})();
  // Win conditions from reviewed tables (set with Swords Dance = setup-sweep carrier)
  // Review fix: owning a setup / recovery move is a candidate, never a verified win condition.
  const gset={ab:'rough-skin',item:null,moves:[14,89,444,242],sp:[2,32,0,0,0,32],up:1,dn:3};
  const wc=pcWinConditions([{no:garchomp.no,set:gset},{no:ttar.no,set:{moves:[242,444,89,276]}},{no:N('カイリュー').no,set:{moves:[200,355,89,349]}}]);
  o.winConNeverVerified=wc.status!=='verified'&&wc.value.every(x=>x.status!=='verified');
  o.winCon=wc.value.some(x=>x.kind==='setup-sweep'&&x.carrier===garchomp.no&&x.move===14);
  o.winConStallOwnershipOnly=wc.value.filter(x=>x.kind==='stall').every(x=>x.basis==='move-ownership'&&x.reason==='ownership-only'&&!x.demonstrated.length);
  // Every 'demonstrated' claim is reproduced independently with the scenario engine: [setup,attack]
  // wins in the pessimistic path and the plain attack does not.
  o.winConDemoReproduced=wc.value.filter(x=>x.basis==='scenario').every(x=>x.demonstrated.every(d=>{
    const f=GM_FIXTURES.find(z=>z.no===d.opp),e=[{no:garchomp.no,set:gset}].find(z=>z.no===x.carrier)||null;if(!e)return true;
    const me=mkMon(byNo[e.no],'me',{...e.set,moves:e.set.moves.filter(id=>MV[id]).map(mvObj)}),op=mkMon(byNo[f.no],'op',{...f,item:f.item||null,moves:f.moves.map(mvObj)});
    const a=scScenario(me,op,[x.move,89],{setMoves:e.set.moves,turns:4}),b=scScenario(me,op,[89],{setMoves:e.set.moves,turns:4});
    return a.value.worst.outcome==='win'&&b.value.worst.outcome!=='win';}));
  // A positive demonstration with independent damage values: vs a passive Snorlax, three plain
  // Earthquakes (min roll) do not KO, Swords Dance then two +2 Earthquakes (min roll) do.
  {const sn=N('カビゴン'),set={ab:'rough-skin',item:null,moves:[14,89],sp:[2,32,0,0,0,32],up:1,dn:3},f={no:sn.no,ab:'immunity',moves:[],sp:[32,0,32,0,2,0],up:2,dn:1};
   const me=mkMon(garchomp,'me',{...set,moves:[mvObj(89)]}),op=mkMon(sn,'op',{...f,moves:[]}),me2={...me,stg:{...me.stg,atk:2}};
   const d0=bcalc(me,mvObj(89),op,{r:85,format:'single'}).dmg,d2=bcalc(me2,mvObj(89),op,{r:85,format:'single'}).dmg;
   const w=pcWinConditions([{no:garchomp.no,set}],{opponents:[f],turns:3});
   o.winConDemoIndependent=3*d0<op.max&&2*d2>=op.max&&w.value[0].basis==='scenario'&&w.value[0].demonstrated[0].opp===sn.no
     &&w.value[0].demonstrated[0].setupWinTurn===3&&w.value[0].status==='estimated'&&w.status==='estimated';
   // Recovery ownership stays a candidate even when present.
   const ws=pcWinConditions([{no:garchomp.no,set:{...set,moves:[105,89]}}],{opponents:[f],turns:3});
   o.winConStallCandidate=ws.value.some(x=>x.kind==='stall'&&x.basis==='move-ownership'&&x.status==='estimated')&&ws.status!=='verified';}
  o.winConEvidence=Array.isArray(wc.evidence.inputs.opponents)&&wc.evidence.inputs.opponents.length===GM_FIXTURES.length&&wc.evidence.assumptions.indexOf('ownership-is-candidate-only')>=0;
  o.winConNoSets=pcWinConditions([{no:garchomp.no},{no:ttar.no}]).status==='unsupported';
  // Selection (needs >=3)
  o.selNeedThree=pcSelection([{no:garchomp.no}]).status==='invalid';
  const team=['ガブリアス','サーフゴー','アシレーヌ','ドドゲザン','ウルガモス','カイリュー'].map(N).filter(Boolean).map(p=>({no:p.no}));
  o.selection=(()=>{const r=pcSelection(team);return r.ok||r.status==='failed';})(); // ok shape or guarded fail (never throw)
  // Objective vector — honest partial when an opponent cannot be built
  const built=[S(garchomp,[89]),S(ttar,[242]),S(N('カイリュー'),[200])].map((mon,i)=>({no:mon.p.no,mon}));
  const ov=pcObjectiveVector(built,pcOpponentPool(8),{buildOpp:no=>S(byNo[no],[33],{side:'op'})});
  o.objective=ov.ok&&ov.value.vector.length===3&&ov.value.vector.every(v=>v.score>=0&&v.score<=1&&v.lower<=v.upper&&v.total===8);
  const ovPartial=pcObjectiveVector(built,pcOpponentPool(8),{buildOpp:()=>null});
  o.objectivePartial=ovPartial.status==='unsupported'||ovPartial.status==='partial';
  // Review fix: missing opponents stay in the denominator as unknown; they never count as success.
  o.objectiveAllMissing=ovPartial.value===null||ovPartial.value.vector.every(v=>v.yes===0&&v.unknown===8&&v.lower===0&&v.upper===1);
  const pool8=pcOpponentPool(8),half=new Set(pool8.value.filter((_,i)=>i%2===0).map(x=>x.no));
  const ovHalf=pcObjectiveVector(built,pool8,{buildOpp:no=>half.has(no)?S(byNo[no],[33],{side:'op'}):null});
  o.objectiveHalf=ovHalf.status==='partial'&&ovHalf.value.vector.every(v=>v.total===8&&v.unknown>=8-half.size&&v.yes+v.unknown<=8&&v.score===v.yes/8)
    &&ovHalf.value.per.filter(x=>!x.evaluated).length>=8-half.size;
  const ovFull=pcObjectiveVector(built,pool8,{buildOpp:no=>S(byNo[no],[33],{side:'op'})});
  const d1=pcObjectiveDelta(ovHalf,ovFull),d2=pcObjectiveDelta(ovFull,ovFull);
  // Filling in unknowns can never be reported as an improvement unless the proven lower bound beats the old upper bound.
  o.objectiveDeltaNoFalseGain=d1.ok&&d1.value.axes.every(x=>x.verdict!=='improved'||x.after[0]>x.before[1]);
  o.objectiveDeltaEqual=d2.ok&&d2.value.axes.every(x=>x.verdict==='equal')&&d2.value.improved===false;
  o.objectiveDeltaPool=pcObjectiveDelta(ovFull,pcObjectiveVector(built,pcOpponentPool(6),{buildOpp:no=>S(byNo[no],[33],{side:'op'})})).reason==='pool-mismatch';
  o.objectiveEvidence=ovFull.evidence.inputs.team.length===3&&ovFull.evidence.inputs.opponents.length===8&&ovFull.evidence.inputs.opponents[0].moves[0]===33;

  // --- Hard locks: full contract and enforcement before scoring ---
  {const base=[{no:garchomp.no,set:{ab:'rough-skin',item:'lifeorb',moves:[89,200,444,14],sp:[2,32,0,0,0,32],up:1,dn:3}},{no:ttar.no,set:{ab:'sand-stream',item:'leftovers',moves:[242,444,89,276],sp:[32,32,0,0,2,0],up:1,dn:4}}];
   const V=l=>pcValidateLocks(base,l);
   o.lockFull=V({mons:[{slot:0,no:garchomp.no}],moves:[{slot:0,id:89}],abilities:[{slot:1,ab:'sand-stream'}],items:[{slot:0,item:'lifeorb'},1],
     sp:[{slot:0,sp:[2,32,0,0,0,32]}],nature:[{slot:0,up:1,dn:3},{slot:1,up:-1,dn:-1}],mega:'auto'}).status==='verified';
   o.lockBad=[
     [{bogus:[]},'lock-unknown-key:bogus'],
     [{mons:[{slot:0,no:-5}]},'lock-mon-unknown'],
     [{mons:[{slot:0,no:garchomp.no},{slot:0,no:ttar.no}]},'lock-mon-conflict'],
     [{moves:[{slot:0,id:94}]},'lock-move-not-learnable'],
     [{moves:[89,200,444,14,242].map(id=>({slot:0,id}))},'lock-moves-over-4'],
     [{abilities:[{slot:0,ab:'sand-stream'}]},'lock-ability-not-holdable'],
     // M-D（main bdd5536 以降）でこだわりハチマキは持てるようになったので、ゲームにない持ち物で確かめる
     [{items:[{slot:0,item:'heavydutyboots'}]},'lock-item-not-holdable'],
     [{items:[{slot:0,item:'leftovers'},{slot:1,item:'leftovers'}]},'lock-item-duplicate'],
     [{sp:[{slot:0,sp:[33,0,0,0,0,0]}]},'lock-sp-invalid'],
     [{sp:[{slot:0,sp:[32,32,32,0,0,0]}]},'lock-sp-invalid'],
     [{nature:[{slot:0,up:2,dn:2}]},'lock-nature-invalid'],
     [{mega:'none',items:[{slot:0,item:'garchompite'}]},'lock-mega-conflict']
   ].map(([l,r])=>{const x=V(l);return x.status==='invalid'&&x.reason===r?true:[r,x.status,x.reason]});
   o.lockBadAll=o.lockBad.every(x=>x===true);
   // A locked form changes which moves/abilities are legal.
   o.lockFormAware=V({mons:[{slot:0,no:ttar.no}],abilities:[{slot:0,ab:'sand-stream'}]}).status==='verified';
   const cand=JSON.parse(JSON.stringify(base));cand[0].set.moves=[89,200,444,242];cand[0].set.item='choicescarf';cand[1].set.up=2;
   const lc=pcLockCheck(base,cand,{moves:[{slot:0,id:14}],items:[0],nature:[{slot:1,up:1,dn:4}],slots:[1]});
   const kinds=lc.value&&lc.value.violations.map(v=>v.lock).sort().join(',');
   o.lockEnforce=lc.status==='invalid'&&kinds==='item,move,nature,slot';
   o.lockPass=pcLockCheck(base,base,{moves:[{slot:0,id:14}],items:[0,{slot:1,item:'leftovers'}],slots:[0,1],mega:'none'}).status==='verified';
   const bm=base.map(e=>({...e,mon:mkMon(byNo[e.no],'me',{...e.set,moves:e.set.moves.filter(id=>MV[id]).map(mvObj)})})),cm=cand.map(e=>({...e,mon:mkMon(byNo[e.no],'me',{...e.set,moves:e.set.moves.filter(id=>MV[id]).map(mvObj)})}));
   const ovL=pcObjectiveVector(cm,pool8,{baseline:bm,locks:{moves:[{slot:0,id:14}]},buildOpp:no=>S(byNo[no],[33],{side:'op'})});
   o.lockBeforeScoring=ovL.status==='invalid'&&ovL.reason==='lock-violated'&&!(ovL.value&&ovL.value.vector);}

  // --- Reproducible evidence: actual inputs, conditions and versions ---
  {const me=S(garchomp,[89]),op=S(ttar,[242],{side:'op'}),sc=scScenario(me,op,[89],{setMoves:[89],turns:2}),vs=pcVersus(me,op);
   const ver=sc.evidence.versions;
   o.evVersions=ver&&ver.core===PC_CORE_VERSION&&ver.scenario===SC_ENGINE_VERSION&&/^[0-9a-f]{8}$/.test(ver.data.moves)&&/^[0-9a-f]{8}$/.test(ver.data.learnsets)&&ver.data.usage===MVP_DATA.version;
   o.evInputs=sc.evidence.inputs.me.moves[0]===89&&sc.evidence.inputs.op.no===ttar.no&&sc.evidence.inputs.op.stats.length===6&&sc.evidence.inputs.conditions.opponentPolicy==='max-damage-reviewed-attack'&&sc.evidence.inputs.turns===2;
   o.evVersus=vs.evidence.inputs.me.no===garchomp.no&&vs.evidence.inputs.opp.moves[0]===242&&vs.evidence.versions.core===PC_CORE_VERSION;
   o.evStable=JSON.stringify(pcDataVersion())===JSON.stringify(pcDataVersion());}
  return o;
});
for(const [k,v] of Object.entries(R))ok(v,'party-core: '+k+' = '+JSON.stringify(v));
ok(!errs.length,'no page errors: '+errs.join(' | '));
console.log('party-core results '+JSON.stringify(R));
await b.close();
if(bad){console.error('party-core: '+bad+'/'+n+' NG');process.exit(1);}
console.log('party-core: OK（'+n+'項目）');
