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
/* Versions recorded in every evidence object so a result can be re-run on the same engine and data:
   the core/scenario engine versions (bumped whenever a rule changes) and fingerprints of the data
   tables the engines read (moves, species stats/types, learnsets, abilities, usage snapshot). */
const PC_CORE_VERSION='4b.2';
let PC_DATA_FP=null;
function pcHash(str){let h=0x811c9dc5;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619)>>>0}return h.toString(16).padStart(8,'0')}
function pcDataVersion(){
  if(PC_DATA_FP)return PC_DATA_FP;
  const fp=x=>{try{return x===undefined?null:pcHash(JSON.stringify(x))}catch(e){return null}};
  PC_DATA_FP=Object.freeze({
    moves:fp(typeof MV!=='undefined'?MV:undefined),
    species:fp(typeof P!=='undefined'?P.map(p=>[p.no,p.t,p.s]):undefined),
    megas:fp(typeof MEGAP!=='undefined'?MEGAP.map(p=>[p.no,p.t,p.s]):undefined),
    learnsets:fp(typeof LSD!=='undefined'?LSD:undefined),
    abilities:fp(typeof ABD!=='undefined'?ABD:undefined),
    usage:(typeof MVP_DATA!=='undefined'&&MVP_DATA.version)||null,
    stats:(typeof SRC!=='undefined'&&SRC.stats&&SRC.stats.date)||null});
  return PC_DATA_FP;
}
function pcEvidence(o){
  o=o||{};
  return {engine:o.engine||'unknown',inputs:o.inputs===undefined?null:o.inputs,
    assumptions:Array.isArray(o.assumptions)?o.assumptions.slice():[],
    refs:Array.isArray(o.refs)?o.refs.slice():[],device:!!o.device,
    versions:{core:PC_CORE_VERSION,scenario:typeof SC_ENGINE_VERSION!=='undefined'?SC_ENGINE_VERSION:null,data:pcDataVersion()}};
}
/* The exact battle inputs of a built mon (form, ability, item, moves, SP, nature, stages, HP, status). */
function pcMonInputs(m){
  if(!m||!m.p)return null;
  return {no:m.p.no,ab:m.ab||null,item:m.item||null,moves:(m.moves||[]).map(x=>x&&x.id).filter(Number.isInteger),
    sp:Array.isArray(m.sp)?m.sp.slice():null,up:m.up??null,dn:m.dn??null,stg:m.stg?{...m.stg}:null,
    stats:Array.isArray(m.st)?m.st.slice():null,hp:m.hp,max:m.max,status:m.status||null,types:Array.isArray(m.p.t)?m.p.t.slice():null};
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
      {evidence:pcEvidence({engine:'dgMatch',inputs:{me:pcMonInputs(me),opp:pcMonInputs(opp),weather:(typeof B!=='undefined'&&B.weather)||null},assumptions:assume,refs:['bcalc','dgMatch']})});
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

/* ---- Synergy (unconditional) -------------------------------------------------
   Delegates to prScore (type complement, roles, setters/users, usage pairs). This is an
   UNCONDITIONAL heuristic score: prScore has no weather/terrain/field input, so a request for a
   conditional evaluation (opt.weather / opt.terrain / opt.field / opt.context) is not silently
   answered with the unconditional score — it is UNSUPPORTED until an engine applies the condition. */
const PC_SYNERGY_CONTEXT_KEYS=Object.freeze(['weather','terrain','field','context','trickRoom','tailwind']);
function pcSynergy(candidate,team,opt){
  opt=opt||{};
  return pcTry('prScore',()=>{
    if(!candidate)return pcResult(PC_STATUS.INVALID,null,{reason:'missing-candidate'});
    const ctx=PC_SYNERGY_CONTEXT_KEYS.filter(k=>opt[k]!=null&&opt[k]!==false);
    if(ctx.length)return pcResult(PC_STATUS.UNSUPPORTED,null,{reason:'conditional-context-not-evaluated',
      evidence:pcEvidence({engine:'prScore',inputs:{candidate:candidate.no,context:ctx.reduce((a,k)=>(a[k]=opt[k],a),{})}})});
    const v=prScore(candidate,team||[]);
    if(!v||!Array.isArray(v.R))return pcResult(PC_STATUS.FAILED,null,{reason:'no-score'});
    const score=v.R.reduce((a,x)=>a+(x&&typeof x.pts==='number'?x.pts:0),0);
    return pcResult(PC_STATUS.ESTIMATED,{score,conditional:false,tags:v.R.map(x=>x&&x.k).filter(Boolean)},
      {evidence:pcEvidence({engine:'prScore',inputs:{candidate:candidate.no,team:(team||[]).map(x=>x&&x.no)},assumptions:['type-and-usage-heuristic','unconditional']})});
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
   Owning a setup or recovery move is only a CANDIDATE, never a verified win condition. A setup
   candidate is DEMONSTRATED only when the bounded scenario engine (89-battle-scenarios) shows that,
   against a reviewed benchmark opponent, the line [setup, attack] wins in the pessimistic path while
   the same attack used from turn 1 does not — i.e. the setup itself creates the win. Scenario results
   are estimates (fixed lines, assumed sets), so even a demonstrated win condition is ESTIMATED.
   Recovery ('stall') is reported as an ownership-only candidate: the engine does not yet score
   a sustained heal-attack rotation, so it is never demonstrated here. */
function pcWinConditions(entries,opt){
  opt=opt||{};
  return pcTry('winConditions',()=>{
    if(!Array.isArray(entries)||!entries.length)return pcResult(PC_STATUS.INVALID,null,{reason:'empty-team'});
    const setupIds=(typeof REVIEWED_SETUP!=='undefined')?Object.keys(REVIEWED_SETUP).map(Number):[];
    const healIds=(typeof REVIEWED_DIRECT_HEAL!=='undefined')?[...REVIEWED_DIRECT_HEAL]:[];
    const canScenario=typeof scScenario==='function'&&typeof GM_FIXTURES!=='undefined';
    const value=[],childStatus=[];let known=0;
    for(const e of entries){
      const set=e&&e.set,moves=set&&Array.isArray(set.moves)?set.moves:null,p=e&&byNo[e.no];
      if(!moves||!p)continue;known++;
      const atk=moves.find(id=>MV[id]);
      for(const id of moves.filter(x=>setupIds.indexOf(x)>=0)){
        const w={kind:'setup-sweep',carrier:e.no,move:id,basis:'move-ownership',demonstrated:[],status:PC_STATUS.ESTIMATED,reason:'not-demonstrated'};
        if(canScenario&&atk){
          const me=mkMon(p,'me',{...set,moves:moves.filter(x=>MV[x]).map(mvObj)});
          const rows=[];
          for(const f of (opt.opponents||GM_FIXTURES)){
            const op=mkMon(byNo[f.no],'op',{...f,item:f.item||null,moves:f.moves.filter(x=>MV[x]).map(mvObj)});
            const a=scScenario(me,op,[id,atk],{setMoves:moves,turns:opt.turns||4}),b=scScenario(me,op,[atk],{setMoves:moves,turns:opt.turns||4});
            rows.push(a,b);
            if(a.ok&&b.ok&&a.value.worst.outcome==='win'&&b.value.worst.outcome!=='win')w.demonstrated.push({opp:f.no,setupWinTurn:a.value.worst.oppFaintTurn,plain:b.value.worst.outcome});
          }
          const st=pcCombineStatus(rows.map(r=>r.status));childStatus.push(st);
          if(w.demonstrated.length){w.basis='scenario';w.reason=null}
          else if(st===PC_STATUS.UNSUPPORTED){w.status=PC_STATUS.UNSUPPORTED;w.reason='scenario-unsupported'}
        }else if(!atk){w.reason='no-attack-to-follow'}
        value.push(w);
      }
      for(const id of moves.filter(x=>healIds.indexOf(x)>=0))
        value.push({kind:'stall',carrier:e.no,move:id,basis:'move-ownership',demonstrated:[],status:PC_STATUS.ESTIMATED,reason:'ownership-only'});
    }
    if(!known)return pcResult(PC_STATUS.UNSUPPORTED,[],{reason:'no-registered-sets',evidence:pcEvidence({engine:'winConditions',inputs:{known,total:entries.length}})});
    // Never VERIFIED: the best this can be is an estimate.
    const st=value.some(w=>w.status===PC_STATUS.UNSUPPORTED)?PC_STATUS.PARTIAL:PC_STATUS.ESTIMATED;
    return pcResult(st,value,{reason:value.some(w=>w.demonstrated.length)?null:'no-demonstrated-win-condition',
      evidence:pcEvidence({engine:'winConditions',inputs:{known,total:entries.length,sets:entries.map(e=>e&&e.set?{no:e.no,moves:e.set.moves,ab:e.set.ab||null,item:e.set.item||null}:null),
        opponents:(opt.opponents||(typeof GM_FIXTURES!=='undefined'?GM_FIXTURES:[])).map(f=>({no:f.no,ab:f.ab,item:f.item||null,moves:f.moves})),turns:opt.turns||4},
        assumptions:['ownership-is-candidate-only','scenario-fixed-lines'],refs:['REVIEWED_SETUP','REVIEWED_DIRECT_HEAL','scScenario']})});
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
/* Hard locks. Contract (every list entry names a party slot):
     slots:[i]                       the whole member is fixed (form + full set) — legacy
     mons:[{slot,no}]                Pokémon / form (byNo key; Mega forms use their own number)
     moves:[{slot,id}]               this move must be in the set (max 4 per slot)
     abilities:[{slot,ab}]           ability key
     items:[{slot,item}] | [i]       held item key; a bare slot index fixes the current item (legacy)
     sp:[{slot,sp:[h,a,b,c,d,s]}]    stat points (SP): integers 0..SP_CAP each, total <= SP_TOTAL
     nature:[{slot,up,dn}]           nature as raised/lowered stat index (1..5), or -1/-1 neutral
     mega:'auto'|'none'|megaNo
   pcValidateLocks checks shape and legality against the locked (or current) form: learnable move,
   holdable ability, an item that exists in the game (or this form's Mega Stone), SP limits, a real
   nature, and no contradictory locks. pcLockCheck enforces them on a candidate team; optimisers and
   pcObjectiveVector call it BEFORE scoring, so a violating candidate is never evaluated. */
const PC_LOCK_KEYS=Object.freeze(['slots','mons','moves','abilities','items','sp','nature','mega']);
function pcLockForm(entries,locks,slot){
  const m=(locks.mons||[]).find(x=>x&&x.slot===slot);
  return m?byNo[m.no]:(entries&&entries[slot]?byNo[entries[slot].no]:null);
}
function pcValidateLocks(entries,locks){
  const empty={slots:[],mons:[],moves:[],abilities:[],items:[],sp:[],nature:[],mega:'auto'};
  if(locks==null)return pcResult(PC_STATUS.VERIFIED,empty);
  if(typeof locks!=='object'||Array.isArray(locks))return pcResult(PC_STATUS.INVALID,null,{reason:'locks-not-object'});
  const unknown=Object.keys(locks).filter(k=>PC_LOCK_KEYS.indexOf(k)<0);
  if(unknown.length)return pcResult(PC_STATUS.INVALID,null,{reason:'lock-unknown-key:'+unknown[0]});
  const n=Array.isArray(entries)?entries.length:0;
  const slotOk=i=>Number.isInteger(i)&&i>=0&&i<n;
  const list=k=>locks[k]==null?[]:locks[k];
  for(const k of PC_LOCK_KEYS.filter(k=>k!=='mega'))if(!Array.isArray(list(k)))return pcResult(PC_STATUS.INVALID,null,{reason:'lock-'+k+'-not-array'});
  const bad=r=>pcResult(PC_STATUS.INVALID,null,{reason:r});
  if(list('slots').some(i=>!slotOk(i)))return bad('lock-slot-oob');
  for(const x of list('mons')){
    if(!x||!slotOk(x.slot))return bad('lock-mon-slot-oob');
    if(!Number.isInteger(x.no)||!byNo[x.no])return bad('lock-mon-unknown');
  }
  const perSlot=(k,f)=>{const seen={};for(const x of list(k)){if(seen[x.slot]!==undefined&&seen[x.slot]!==f(x))return true;seen[x.slot]=f(x)}return false};
  if(perSlot('mons',x=>x.no))return bad('lock-mon-conflict');
  for(const x of list('moves')){
    if(!x||!slotOk(x.slot))return bad('lock-move-slot-oob');
    if(!Number.isInteger(x.id)||!(MD[x.id]||MV[x.id]))return bad('lock-move-unknown');
    const f=pcLockForm(entries,locks,x.slot);
    if(f&&typeof lsOf==='function'&&!lsOf(f).includes(x.id))return bad('lock-move-not-learnable');
  }
  for(let i=0;i<n;i++)if(new Set(list('moves').filter(x=>x.slot===i).map(x=>x.id)).size>4)return bad('lock-moves-over-4');
  for(const x of list('abilities')){
    if(!x||!slotOk(x.slot))return bad('lock-ability-slot-oob');
    const f=pcLockForm(entries,locks,x.slot),abs=f&&typeof ABD!=='undefined'?(ABD[f.no]||[]).map(a=>a[0]):[];
    if(typeof x.ab!=='string'||!x.ab)return bad('lock-ability-unknown');
    if(f&&abs.length&&abs.indexOf(x.ab)<0)return bad('lock-ability-not-holdable');
  }
  if(perSlot('abilities',x=>x.ab))return bad('lock-ability-conflict');
  for(const x of list('items')){
    if(Number.isInteger(x)){if(!slotOk(x))return bad('lock-item-slot-oob');continue}
    if(!x||!slotOk(x.slot))return bad('lock-item-slot-oob');
    const f=pcLockForm(entries,locks,x.slot);
    const stone=typeof isStone==='function'&&isStone(x.item);
    if(!(CH_ITEMS.has(x.item)||(stone&&f&&(megaOf(f.no,x.item)||Object.values(MEGA[x.item]).indexOf(f.no)>=0))))return bad('lock-item-not-holdable');
  }
  if(perSlot('items',x=>Number.isInteger(x)?'#cur':x.item))return bad('lock-item-conflict');
  const keyed=list('items').filter(x=>!Number.isInteger(x)),cur=new Set(list('items').filter(Number.isInteger));
  if(keyed.some(x=>cur.has(x.slot)))return bad('lock-item-conflict');
  const keyItems=keyed.map(x=>x.item);
  if(new Set(keyItems).size!==keyItems.length)return bad('lock-item-duplicate');
  for(const x of list('sp')){
    if(!x||!slotOk(x.slot))return bad('lock-sp-slot-oob');
    if(!Array.isArray(x.sp)||x.sp.length!==6||x.sp.some(v=>!Number.isInteger(v)||v<0||v>SP_CAP)||x.sp.reduce((a,b)=>a+b,0)>SP_TOTAL)return bad('lock-sp-invalid');
  }
  if(perSlot('sp',x=>JSON.stringify(x.sp)))return bad('lock-sp-conflict');
  for(const x of list('nature')){
    if(!x||!slotOk(x.slot))return bad('lock-nature-slot-oob');
    const neutral=x.up===-1&&x.dn===-1,okIdx=v=>Number.isInteger(v)&&v>=1&&v<=5;
    if(!(neutral||(okIdx(x.up)&&okIdx(x.dn)&&x.up!==x.dn)))return bad('lock-nature-invalid');
  }
  if(perSlot('nature',x=>x.up+'/'+x.dn))return bad('lock-nature-conflict');
  const mega=locks.mega==null?'auto':locks.mega;
  if(!(mega==='auto'||mega==='none'||(Number.isInteger(mega)&&byNo[mega])))return bad('lock-mega');
  if(mega==='none'&&keyed.some(x=>typeof isStone==='function'&&isStone(x.item)))return bad('lock-mega-conflict');
  const out={mega};for(const k of PC_LOCK_KEYS.filter(k=>k!=='mega'))out[k]=list(k).map(x=>typeof x==='object'?{...x,...(x.sp?{sp:x.sp.slice()}:{})}:x);
  return pcResult(PC_STATUS.VERIFIED,out);
}
/* Enforce validated locks on a candidate team against the baseline it was derived from.
   Returns VERIFIED {ok:true} or INVALID with every violation listed (slot, lock, expected, actual). */
function pcLockCheck(baseline,candidate,locks){
  const v=pcValidateLocks(baseline,locks);
  if(!v.ok)return v;
  const L=v.value,viol=[],eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  if(!Array.isArray(candidate)||candidate.length!==(baseline||[]).length)return pcResult(PC_STATUS.INVALID,null,{reason:'lock-team-size'});
  const set=i=>(candidate[i]&&candidate[i].set)||{};
  const pick=e=>e?{no:e.no,set:e.set?{ab:e.set.ab||null,item:e.set.item||null,moves:(e.set.moves||[]).slice(),sp:e.set.sp||null,up:e.set.up??null,dn:e.set.dn??null}:null}:null;
  for(const i of L.slots)if(!eq(pick(baseline[i]),pick(candidate[i])))viol.push({slot:i,lock:'slot'});
  for(const x of L.mons)if(!candidate[x.slot]||candidate[x.slot].no!==x.no)viol.push({slot:x.slot,lock:'mon',want:x.no,got:candidate[x.slot]&&candidate[x.slot].no});
  for(const x of L.moves)if((set(x.slot).moves||[]).indexOf(x.id)<0)viol.push({slot:x.slot,lock:'move',want:x.id});
  for(const x of L.abilities)if(set(x.slot).ab!==x.ab)viol.push({slot:x.slot,lock:'ability',want:x.ab,got:set(x.slot).ab||null});
  for(const x of L.items){
    if(Number.isInteger(x)){const w=(baseline[x].set||{}).item||null;if((set(x).item||null)!==w)viol.push({slot:x,lock:'item',want:w,got:set(x).item||null});continue}
    if(set(x.slot).item!==x.item)viol.push({slot:x.slot,lock:'item',want:x.item,got:set(x.slot).item||null});
  }
  for(const x of L.sp)if(!eq(set(x.slot).sp||null,x.sp))viol.push({slot:x.slot,lock:'sp',want:x.sp,got:set(x.slot).sp||null});
  for(const x of L.nature)if((set(x.slot).up??-1)!==x.up||(set(x.slot).dn??-1)!==x.dn)viol.push({slot:x.slot,lock:'nature',want:[x.up,x.dn],got:[set(x.slot).up??-1,set(x.slot).dn??-1]});
  const megas=candidate.map(e=>e&&e.set&&e.set.item&&typeof isStone==='function'&&isStone(e.set.item)?megaOf(e.no,e.set.item):null).filter(Boolean);
  if(L.mega==='none'&&megas.length)viol.push({lock:'mega',want:'none',got:megas.map(m=>m.no)});
  if(Number.isInteger(L.mega)&&!megas.some(m=>m.no===L.mega))viol.push({lock:'mega',want:L.mega,got:megas.map(m=>m.no)});
  if(viol.length)return pcResult(PC_STATUS.INVALID,{violations:viol},{reason:'lock-violated',evidence:pcEvidence({engine:'pcLockCheck',inputs:{locks:L}})});
  return pcResult(PC_STATUS.VERIFIED,{ok:true},{evidence:pcEvidence({engine:'pcLockCheck',inputs:{locks:L}})});
}

/* ---- Multi-objective evaluation (reference aggregation) ---------------------
   The shared SCORING primitive optimisers use, so search and display agree. Denominator = every
   opponent in the pool, including ones that could not be built or evaluated. Each axis is reported
   as an interval: lower = proven successes / pool, upper = (successes + unknown) / pool; `score` is
   the conservative lower bound. An opponent is 'unknown' on an axis when no evaluated member
   achieves it and at least one member's matchup could not be evaluated — missing evaluations are
   never counted as successes. Locks (opt.locks, against opt.baseline or entries) are enforced first:
   a violating team is INVALID and never scored. */
function pcObjectiveVector(entries,pool,opt){
  opt=opt||{};
  return pcTry('objectiveVector',()=>{
    if(!Array.isArray(entries)||!entries.length)return pcResult(PC_STATUS.INVALID,null,{reason:'empty-team'});
    if(opt.locks!=null){const lc=pcLockCheck(opt.baseline||entries,entries,opt.locks);if(!lc.ok)return lc;}
    const poolRes=pool||pcOpponentPool(opt.poolSize||20);
    if(!poolRes.ok)return pcResult(poolRes.status,null,{reason:poolRes.reason||'pool-unavailable',evidence:poolRes.evidence});
    const built=entries.map(e=>e&&e.mon).filter(Boolean);
    if(built.length!==entries.length)return pcResult(PC_STATUS.INVALID,null,{reason:'mon-not-built'});
    const AX=['coverage','speed','defense'];
    const has={coverage:v=>['ko_fast','tank','wall','switch'].indexOf(v.outcome)>=0,
      speed:v=>['ko_fast','tank','wall','switch'].indexOf(v.outcome)>=0&&v.first>0,
      defense:v=>v.outcome==='wall'||v.outcome==='tank'};
    const childStatuses=[poolRes.status],tally={},per=[],oppInputs=[];
    for(const k of AX)tally[k]={yes:0,unknown:0};
    for(const op of poolRes.value){
      const o=opt.buildOpp&&opt.buildOpp(op.no);
      oppInputs.push(o?pcMonInputs(o):{no:op.no,built:false});
      if(!o){childStatuses.push(PC_STATUS.UNSUPPORTED);for(const k of AX)tally[k].unknown++;per.push({no:op.no,evaluated:false});continue}
      const res=built.map(me=>pcVersus(me,o,opt));res.forEach(r=>childStatuses.push(r.status));
      const okv=res.filter(r=>r.ok&&r.value).map(r=>r.value),anyMissing=res.some(r=>!r.ok||!r.value);
      const row={no:op.no,evaluated:!anyMissing};
      for(const k of AX){
        if(okv.some(has[k])){tally[k].yes++;row[k]=true}
        else if(anyMissing){tally[k].unknown++;row[k]=null}
        else row[k]=false;
      }
      per.push(row);
    }
    const total=poolRes.value.length,w=k=>(opt.weight&&opt.weight[k])||1;
    const vector=AX.map(k=>({key:k,weight:w(k),score:total?tally[k].yes/total:0,
      lower:total?tally[k].yes/total:0,upper:total?(tally[k].yes+tally[k].unknown)/total:0,
      yes:tally[k].yes,unknown:tally[k].unknown,total}));
    return pcResult(pcCombineStatus(childStatuses),{vector,opponents:total,evaluated:per.filter(x=>x.evaluated).length,per},
      {evidence:pcEvidence({engine:'objectiveVector',inputs:{team:built.map(pcMonInputs),pool:poolRes.value.map(x=>x.no),opponents:oppInputs,weather:(typeof B!=='undefined'&&B.weather)||null},refs:['dgMatch','metaOpps']})});
  });
}
/* Compare two objective vectors over the SAME pool. An axis improves only when the new lower bound
   exceeds the old upper bound (unknowns cannot create an improvement), worsens when the new upper
   bound is below the old lower bound, is 'equal' when both are fully evaluated and equal, otherwise
   'indeterminate'. */
function pcObjectiveDelta(before,after){
  return pcTry('objectiveDelta',()=>{
    if(!before||!after||!before.ok||!after.ok)return pcResult(PC_STATUS.UNSUPPORTED,null,{reason:'objective-unavailable'});
    const pb=before.evidence&&before.evidence.inputs&&before.evidence.inputs.pool,pa=after.evidence&&after.evidence.inputs&&after.evidence.inputs.pool;
    if(!Array.isArray(pb)||JSON.stringify(pb)!==JSON.stringify(pa))return pcResult(PC_STATUS.INVALID,null,{reason:'pool-mismatch'});
    const axes=before.value.vector.map(b=>{const a=after.value.vector.find(x=>x.key===b.key);
      const verdict=a.lower>b.upper?'improved':a.upper<b.lower?'worsened':(!a.unknown&&!b.unknown&&a.yes===b.yes)?'equal':'indeterminate';
      return {key:b.key,verdict,before:[b.lower,b.upper],after:[a.lower,a.upper]};});
    const st=pcCombineStatus([before.status,after.status]);
    return pcResult(st,{axes,improved:axes.some(x=>x.verdict==='improved')&&!axes.some(x=>x.verdict==='worsened')},
      {evidence:pcEvidence({engine:'objectiveDelta',inputs:{pool:pb}})});
  });
}
