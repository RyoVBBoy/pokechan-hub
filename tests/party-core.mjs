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
  o.synergyWx=pcSynergy(garchomp,[ttar],{weather:'rain'}).evidence.assumptions.indexOf('weather:rain')>=0;
  o.role=(()=>{const r=pcRole({no:garchomp.no});return r.ok&&r.value;})();
  o.strat=(()=>{const r=pcStrategies([{no:garchomp.no},{no:ttar.no}]);return r.ok;})();
  // Win conditions from reviewed tables (set with Swords Dance = setup-sweep carrier)
  const wc=pcWinConditions([{no:garchomp.no,set:{moves:[14,89,444,242]}},{no:ttar.no,set:{moves:[242,444,89,276]}}]);
  o.winCon=wc.status==='verified'&&wc.value.some(x=>x.kind==='setup-sweep'&&x.carriers.indexOf(garchomp.no)>=0);
  o.winConNoSets=pcWinConditions([{no:garchomp.no},{no:ttar.no}]).status==='unsupported';
  // Selection (needs >=3)
  o.selNeedThree=pcSelection([{no:garchomp.no}]).status==='invalid';
  const team=['ガブリアス','サーフゴー','アシレーヌ','ドドゲザン','ウルガモス','カイリュー'].map(N).filter(Boolean).map(p=>({no:p.no}));
  o.selection=(()=>{const r=pcSelection(team);return r.ok||r.status==='failed';})(); // ok shape or guarded fail (never throw)
  // Objective vector — honest partial when an opponent cannot be built
  const built=[S(garchomp,[89]),S(ttar,[242]),S(N('カイリュー'),[200])].map((mon,i)=>({no:mon.p.no,mon}));
  const ov=pcObjectiveVector(built,pcOpponentPool(8),{buildOpp:no=>S(byNo[no],[33],{side:'op'})});
  o.objective=ov.ok&&ov.value.vector.length===3&&ov.value.vector.every(v=>v.score>=0&&v.score<=1);
  const ovPartial=pcObjectiveVector(built,pcOpponentPool(8),{buildOpp:()=>null});
  o.objectivePartial=ovPartial.status==='unsupported'||ovPartial.status==='partial';
  return o;
});
for(const [k,v] of Object.entries(R))ok(v,'party-core: '+k+' = '+JSON.stringify(v));
ok(!errs.length,'no page errors: '+errs.join(' | '));
console.log('party-core results '+JSON.stringify(R));
await b.close();
if(bad){console.error('party-core: '+bad+'/'+n+' NG');process.exit(1);}
console.log('party-core: OK（'+n+'項目）');
