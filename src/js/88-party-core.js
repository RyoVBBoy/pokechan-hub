/* Party Check shared core — Stage 4 foundation (dormant; nothing in the live app calls it yet).

   Purpose: give the upcoming Party Check redesign ONE uniform result shape over the existing,
   reviewed battle-state and tactical engines (dgMatch / duel / metaOpps / prScore / bdMon /
   teamArch / dgSelect / mvpEvalTeam / REVIEWED_* tables). No damage/decision formula is
   duplicated here — every adapter delegates to a reviewed engine and only normalises its output
   and tags it with a status + reproducible evidence. This file adds behaviour to nothing; it is
   infrastructure the redesign will consume, so existing teams, coverage and features are untouched.

   All human-facing wording is the redesign UI's job: this layer emits only machine reason codes. */

/* ---- Result-status taxonomy -------------------------------------------------
   verified    computed by a reviewed engine with no unresolved assumption.
   estimated   computed, but a key input was assumed (opponent set / ability / EVs / data source).
   partial     aggregate where some parts are ok and at least one part is unsupported.
   unsupported a required mechanic is outside the reviewed engines (documented exclusion).
   invalid     inputs break a rule (illegal build, lock referencing a missing slot, bad args).
   failed      an engine threw or returned a malformed value. */
const PC_STATUS=Object.freeze({VERIFIED:'verified',ESTIMATED:'estimated',PARTIAL:'partial',UNSUPPORTED:'unsupported',INVALID:'invalid',FAILED:'failed'});
const PC_STATUS_RANK=Object.freeze({verified:0,estimated:1,partial:2,unsupported:3,invalid:4,failed:5});
const PC_OK=Object.freeze(new Set([PC_STATUS.VERIFIED,PC_STATUS.ESTIMATED,PC_STATUS.PARTIAL]));
const pcIsStatus=s=>Object.prototype.hasOwnProperty.call(PC_STATUS_RANK,s);

/* Reproducible evidence: enough to re-run the exact calculation and to justify it to the user.
   device:false marks every value as reference-model (champions-mod-derived), never device-verified.
   refs are machine keys the UI maps to links; assumptions are machine codes, never prose. */
function pcEvidence(o){
  o=o||{};
  return {engine:o.engine||'unknown',inputs:o.inputs===undefined?null:o.inputs,
    assumptions:Array.isArray(o.assumptions)?o.assumptions.slice():[],
    refs:Array.isArray(o.refs)?o.refs.slice():[],device:!!o.device};
}

/* Canonical result object. value is engine-specific; reason is a machine code. */
function pcResult(status,value,o){
  o=o||{};
  if(!pcIsStatus(status))status=PC_STATUS.FAILED;
  return {status,value:value===undefined?null:value,reason:o.reason||null,
    evidence:o.evidence||null,ok:PC_OK.has(status)};
}

/* Guard wrapper: run fn (which must return a pcResult); a throw becomes a FAILED result and is
   never propagated, so one broken matchup cannot abort a whole party evaluation. */
function pcTry(engine,fn,reason){
  try{const v=fn();
    if(!v||!pcIsStatus(v.status))return pcResult(PC_STATUS.FAILED,null,{reason:'malformed-result',evidence:pcEvidence({engine})});
    return v;
  }catch(e){return pcResult(PC_STATUS.FAILED,null,{reason:reason||'engine-threw',evidence:pcEvidence({engine,assumptions:[String((e&&e.message)||e)]})});}
}

/* Aggregate child statuses into one. Rules, in order:
   any failed -> failed; any invalid -> invalid;
   any unsupported -> partial if any child is ok, else unsupported;
   any partial -> partial; all verified -> verified; otherwise (any estimated) -> estimated.
   An empty set is unsupported (nothing was evaluable). */
function pcCombineStatus(statuses){
  if(!statuses.length)return PC_STATUS.UNSUPPORTED;
  if(statuses.indexOf(PC_STATUS.FAILED)>=0)return PC_STATUS.FAILED;
  if(statuses.indexOf(PC_STATUS.INVALID)>=0)return PC_STATUS.INVALID;
  const anyOk=statuses.some(s=>PC_OK.has(s));
  if(statuses.indexOf(PC_STATUS.UNSUPPORTED)>=0)return anyOk?PC_STATUS.PARTIAL:PC_STATUS.UNSUPPORTED;
  if(statuses.indexOf(PC_STATUS.PARTIAL)>=0)return PC_STATUS.PARTIAL;
  return statuses.every(s=>s===PC_STATUS.VERIFIED)?PC_STATUS.VERIFIED:PC_STATUS.ESTIMATED;
}
function pcCombine(results,o){
  o=o||{};
  const arr=(results||[]).filter(Boolean);
  const status=pcCombineStatus(arr.map(r=>r.status));
  return pcResult(status,o.value===undefined?arr.map(r=>r.value):o.value,
    {evidence:pcEvidence({engine:o.engine||'aggregate',inputs:{count:arr.length}})});
}

/* ---- Interface contracts (consumed/produced by the redesign) ----------------
   Documented as typedefs so producers and consumers agree before the UI exists.
   @typedef {{no:number, set?:object}} PcMon            a party/opponent slot (byNo key + optional reviewed set)
   @typedef {{slots?:number[], moves?:Array<{slot:number,id:number}>, items?:number[], mega?:('auto'|'none'|number)}} PcHardLocks
   @typedef {{archetype?:string, winCon?:string, weight?:object}} PcIntent        user's desired strategy/priorities
   @typedef {{status:string,value:*,reason:?string,evidence:?object,ok:boolean}} PcResult
   @typedef {{kind:string, carriers:number[], status:string}} PcWinCondition
   @typedef {{key:string, weight:number}} PcObjective                             a named axis for multi-objective optimisation */

/* ---- Battle-state adapter: one-on-one matchup -------------------------------
   Delegates to the reviewed dgMatch engine. Tagged estimated by default because the opponent's
   exact set/EVs are assumed unless the caller supplies a confirmed set (assumption codes recorded). */
function pcVersus(me,opp,opt){
  opt=opt||{};
  return pcTry('dgMatch',()=>{
    if(!me||!opp)return pcResult(PC_STATUS.INVALID,null,{reason:'missing-mon'});
    if(me.formErr||opp.formErr)return pcResult(PC_STATUS.INVALID,null,{reason:'form-error'});
    const m=dgMatch(me,opp);
    if(!m||typeof m.k!=='string')return pcResult(PC_STATUS.FAILED,null,{reason:'no-matchup'});
    const assume=[];
    if(!opt.oppSetConfirmed)assume.push('opp-set-assumed');
    assume.push('fixed-ev-spread');
    const value={outcome:m.k,first:m.first,spd:m.spd,switchIn:m.swIn,
      me:{min:m.myN,max:m.myNb},opp:{worst:m.opW,best:m.opB}};
    return pcResult(opt.oppSetConfirmed?PC_STATUS.VERIFIED:PC_STATUS.ESTIMATED,value,
      {evidence:pcEvidence({engine:'dgMatch',assumptions:assume,refs:['bcalc','dgMatch']})});
  });
}

/* ---- Invariant opponent pool ------------------------------------------------
   Delegates to metaOpps (deterministic given the loaded usage/top-team data). Status reflects the
   data source: verified-grade live usage vs a species-based fallback. The list is reproducible:
   the same loaded data yields the same pool, so the evidence records the source + size. */
function pcOpponentPool(n){
  return pcTry('metaOpps',()=>{
    const k=Math.max(1,Math.min(60,n|0||20));
    const live=(typeof metaOppsRanked==='function')&&metaOppsRanked();
    const pool=metaOpps(k).filter(Boolean).map(q=>({no:q.no}));
    if(!pool.length)return pcResult(PC_STATUS.UNSUPPORTED,[],{reason:'no-pool',evidence:pcEvidence({engine:'metaOpps'})});
    return pcResult(live?PC_STATUS.VERIFIED:PC_STATUS.ESTIMATED,pool,
      {reason:live?null:'species-fallback',
       evidence:pcEvidence({engine:'metaOpps',inputs:{n:k,size:pool.length},assumptions:live?[]:['no-usage-data']})});
  });
}

/* ---- Conditional synergy ----------------------------------------------------
   Delegates to prScore (pair/role/weather synergy). Estimated: uses type + usage heuristics.
   opt carries the conditional context (weather/field) the redesign varies; recorded as assumptions. */
function pcSynergy(candidate,team,opt){
  opt=opt||{};
  return pcTry('prScore',()=>{
    if(!candidate)return pcResult(PC_STATUS.INVALID,null,{reason:'missing-candidate'});
    const v=prScore(candidate,team||[]);
    if(!v||!Array.isArray(v.R))return pcResult(PC_STATUS.FAILED,null,{reason:'no-score'});
    const score=v.R.reduce((a,x)=>a+(x&&typeof x.pts==='number'?x.pts:0),0);
    const assume=['type-and-usage-heuristic'];
    if(opt.weather)assume.push('weather:'+opt.weather);
    return pcResult(PC_STATUS.ESTIMATED,{score,tags:v.R.map(x=>x&&x.k).filter(Boolean)},
      {evidence:pcEvidence({engine:'prScore',assumptions:assume})});
  });
}

/* ---- Role analysis ----------------------------------------------------------
   Delegates to bdMon (offence/defence split from EVs, else base stats). Deterministic -> verified
   when EVs are registered, estimated when it falls back to base stats. */
function pcRole(entry){
  return pcTry('bdMon',()=>{
    if(!entry)return pcResult(PC_STATUS.INVALID,null,{reason:'missing-entry'});
    const v=bdMon(entry);
    if(!v)return pcResult(PC_STATUS.FAILED,null,{reason:'no-role'});
    const fromEv=!!(entry.set&&Array.isArray(entry.set.sp));
    return pcResult(fromEv?PC_STATUS.VERIFIED:PC_STATUS.ESTIMATED,v,
      {evidence:pcEvidence({engine:'bdMon',assumptions:fromEv?[]:['base-stat-fallback']})});
  });
}

/* ---- Strategy detection (multiple strategies) -------------------------------
   Delegates to teamArch, which returns the detected archetypes (weather / Trick Room / Tailwind /
   matchup / cycle / setup). Estimated: inferred from registered moves/abilities, some assumed. */
function pcStrategies(entries){
  return pcTry('teamArch',()=>{
    if(!Array.isArray(entries)||!entries.length)return pcResult(PC_STATUS.INVALID,null,{reason:'empty-team'});
    const a=teamArch(entries);
    const list=Array.isArray(a)?a:(a&&a.list)||[];
    if(!list.length)return pcResult(PC_STATUS.ESTIMATED,[],{reason:'undetermined',evidence:pcEvidence({engine:'teamArch'})});
    return pcResult(PC_STATUS.ESTIMATED,list,{evidence:pcEvidence({engine:'teamArch',assumptions:['inferred-from-moves']})});
  });
}

/* ---- Win conditions ---------------------------------------------------------
   Derived from the reviewed tables already used across the app (setup moves, direct heal, priority),
   not a new heuristic: a slot is a setup-sweep carrier if its set holds a REVIEWED_SETUP move; a
   stall carrier if it holds a REVIEWED_DIRECT_HEAL move. Deterministic over registered sets. */
function pcWinConditions(entries){
  return pcTry('winConditions',()=>{
    if(!Array.isArray(entries)||!entries.length)return pcResult(PC_STATUS.INVALID,null,{reason:'empty-team'});
    const setupIds=(typeof REVIEWED_SETUP!=='undefined')?Object.keys(REVIEWED_SETUP).map(Number):[];
    const sweep=[],stall=[];let known=0;
    for(const e of entries){
      const moves=(e&&e.set&&Array.isArray(e.set.moves))?e.set.moves:null;
      if(moves)known++; else continue;
      if(moves.some(id=>setupIds.indexOf(id)>=0))sweep.push(e.no);
      if(typeof REVIEWED_DIRECT_HEAL!=='undefined'&&moves.some(id=>REVIEWED_DIRECT_HEAL.has(id)))stall.push(e.no);
    }
    const value=[];
    if(sweep.length)value.push({kind:'setup-sweep',carriers:sweep,status:PC_STATUS.VERIFIED});
    if(stall.length)value.push({kind:'stall',carriers:stall,status:PC_STATUS.VERIFIED});
    // No registered sets -> we cannot read win conditions from moves yet.
    const status=known?(value.length?PC_STATUS.VERIFIED:PC_STATUS.ESTIMATED):PC_STATUS.UNSUPPORTED;
    return pcResult(status,value,{reason:known?null:'no-registered-sets',
      evidence:pcEvidence({engine:'winConditions',inputs:{known,total:entries.length},refs:['REVIEWED_SETUP','REVIEWED_DIRECT_HEAL']})});
  });
}

/* ---- Selection evaluation ---------------------------------------------------
   Delegates to dgSelect (best selection + per-selection scoring over the invariant pool). */
function pcSelection(entries){
  return pcTry('dgSelect',()=>{
    if(!Array.isArray(entries)||entries.length<3)return pcResult(PC_STATUS.INVALID,null,{reason:'need-three'});
    const v=dgSelect(entries);
    if(!v||!Array.isArray(v.all)&&!v.best)return pcResult(PC_STATUS.FAILED,null,{reason:'no-selection'});
    return pcResult(PC_STATUS.ESTIMATED,v,{evidence:pcEvidence({engine:'dgSelect',assumptions:['opp-pool-assumed']})});
  });
}

/* ---- Input contracts: user intent & hard locks ------------------------------
   Validators, not computations: the redesign owns the UI that produces these. They return INVALID
   with a machine reason when a lock cannot be honoured, so optimisation never silently ignores it. */
function pcValidateIntent(intent){
  if(intent==null)return pcResult(PC_STATUS.VERIFIED,{archetype:null,winCon:null,weight:{}});
  if(typeof intent!=='object')return pcResult(PC_STATUS.INVALID,null,{reason:'intent-not-object'});
  const w=intent.weight;
  if(w!=null&&(typeof w!=='object'||Object.values(w).some(n=>typeof n!=='number'||!isFinite(n))))
    return pcResult(PC_STATUS.INVALID,null,{reason:'intent-weight'});
  return pcResult(PC_STATUS.VERIFIED,{archetype:intent.archetype||null,winCon:intent.winCon||null,weight:w||{}});
}
function pcValidateLocks(entries,locks){
  if(locks==null)return pcResult(PC_STATUS.VERIFIED,{slots:[],moves:[],items:[],mega:'auto'});
  if(typeof locks!=='object')return pcResult(PC_STATUS.INVALID,null,{reason:'locks-not-object'});
  const n=Array.isArray(entries)?entries.length:0;
  const slots=Array.isArray(locks.slots)?locks.slots:[];
  if(slots.some(i=>!Number.isInteger(i)||i<0||i>=n))return pcResult(PC_STATUS.INVALID,null,{reason:'lock-slot-oob'});
  const mv=Array.isArray(locks.moves)?locks.moves:[];
  if(mv.some(m=>!m||!Number.isInteger(m.slot)||m.slot<0||m.slot>=n))return pcResult(PC_STATUS.INVALID,null,{reason:'lock-move-slot-oob'});
  const mega=locks.mega==null?'auto':locks.mega;
  if(!(mega==='auto'||mega==='none'||Number.isInteger(mega)))return pcResult(PC_STATUS.INVALID,null,{reason:'lock-mega'});
  return pcResult(PC_STATUS.VERIFIED,{slots:slots.slice(),moves:mv.slice(),items:Array.isArray(locks.items)?locks.items.slice():[],mega});
}

/* ---- Multi-objective evaluation (reference aggregation) ---------------------
   The redesign's optimiser will search builds; Stage 4 provides the shared SCORING primitive it
   optimises against, so search and display agree. Given a team and an invariant opponent pool it
   produces one objective vector built only from reviewed matchups, with an aggregate status that
   honestly reflects any unevaluable opponent (partial) rather than hiding it. No team is mutated. */
function pcObjectiveVector(entries,pool,opt){
  opt=opt||{};
  return pcTry('objectiveVector',()=>{
    if(!Array.isArray(entries)||!entries.length)return pcResult(PC_STATUS.INVALID,null,{reason:'empty-team'});
    const poolRes=pool||pcOpponentPool(opt.poolSize||20);
    if(!poolRes.ok)return pcResult(poolRes.status,null,{reason:poolRes.reason||'pool-unavailable',evidence:poolRes.evidence});
    const built=entries.map(e=>e&&e.mon).filter(Boolean);
    if(built.length!==entries.length)return pcResult(PC_STATUS.INVALID,null,{reason:'mon-not-built'});
    const childStatuses=[];let cover=0,fast=0,wall=0,cnt=0;
    for(const op of poolRes.value){
      const o=opt.buildOpp&&opt.buildOpp(op.no);
      if(!o){childStatuses.push(PC_STATUS.UNSUPPORTED);continue;}
      let best=null;
      for(const me of built){
        const m=pcVersus(me,o,opt);childStatuses.push(m.status);
        if(!m.ok||!m.value)continue;
        const v=m.value;const good=v.outcome==='ko_fast'||v.outcome==='tank'||v.outcome==='wall'||v.outcome==='switch';
        if(good&&(!best||v.outcome==='ko_fast'))best=v;
      }
      cnt++;if(best){cover++;if(best.first>0)fast++;if(best.outcome==='wall'||best.outcome==='tank')wall++;}
    }
    const status=pcCombineStatus(childStatuses.concat([poolRes.status]));
    const vector=[
      {key:'coverage',weight:(opt.weight&&opt.weight.coverage)||1,score:cnt?cover/cnt:0},
      {key:'speed',weight:(opt.weight&&opt.weight.speed)||1,score:cnt?fast/cnt:0},
      {key:'defense',weight:(opt.weight&&opt.weight.defense)||1,score:cnt?wall/cnt:0}];
    return pcResult(status,{vector,opponents:cnt},
      {evidence:pcEvidence({engine:'objectiveVector',inputs:{opponents:cnt},refs:['dgMatch','metaOpps']})});
  });
}
