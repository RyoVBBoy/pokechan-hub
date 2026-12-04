/* Bounded tactical scenarios — Stage 4-B (dormant in the live UI; consumed by the Party Check core).

   A deterministic, bounded (≤ SC_MAX_TURNS) single-format 1-on-1 turn engine with explicit battle
   and field state. It is NOT a full battle simulator: no switching, no partners, no weather/terrain
   setters, no critical hits, no secondary-effect chances, and every action is assumed to hit (the
   product of accuracies is reported separately as hitProb). Every number comes from the reviewed
   primitives already used by the calculator and the integrated objective (hitRemainingDist, accOf,
   effSpd/effPri, reviewed residual/status/setup/heal/post-hit helpers, gmAttackReviewed +
   gmAttackGuardOk). This file adds only the state machine those primitives did not have:
   action order (priority, Tailwind ×2, Trick Room reversal); Protect/Detect chains; Reflect /
   Light Screen and screen-breaking; Taunt and Encore (forced last move); hazards (laid, but with no
   entry effect because nobody switches); delayed Future Sight / Wish / Yawn; Poltergeist's held-item
   condition; per-hit HP for multi-hit attacks; contact punishment (Rough Skin / Iron Barbs /
   Rocky Helmet); Sitrus Berry; and Showdown's residual order (future move → Wish → Leftovers →
   burn/poison → Yawn → timed effects).

   Each scenario runs twice, as a pessimistic and an optimistic path for "our" side:
     worst — our minimum rolls / their maximum rolls, speed ties go to them, a sleep we cause lasts
             the minimum (1 turn), a consecutive Protect fails, their full paralysis never happens;
     best  — the opposite in every case.
   Recoil is pessimistic on its own in each path. These are two scenario PATHS built from locally
   pessimistic / optimistic choices — NOT global bounds. Order-dependent interactions (moving first
   can drop our own Defense before the foe's hit, or waste a heal at full HP) and HP thresholds
   (Torrent/Blaze-style pinch abilities, Sitrus Berry) can make the pessimistic path end better in
   some quantity. Consumers must present them as two scenarios, never as a guaranteed range.
   Reference model (champions-mod-derived), never device-verified. */

// Bumped whenever a state-transition rule changes (recorded in every result's evidence).
const SC_ENGINE_VERSION='4b.2';
const SC_MAX_TURNS=5;
const SC_STATUS_PRI=Object.freeze({182:4,197:4,433:-7});
const SC_PROTECT=Object.freeze(new Set([182,197]));
const SC_PROTECT_BYPASS=Object.freeze(new Set([364]));
const SC_SCREEN_BREAK=Object.freeze(new Set([280,706]));
const SC_SLEEP_IMMUNE_AB=Object.freeze(new Set(['insomnia','vital-spirit','comatose','purifying-salt','sweet-veil']));
const SC_CONTACT_PUNISH_AB=Object.freeze(new Set(['rough-skin','iron-barbs']));
const SC_HAZARD_MAX=Object.freeze({446:1,191:3,390:2});
// Attacks admitted only by this engine, each with an explicit metadata guard.
// Crash (136/916), type loss (682/892) and Gigaton Hammer (893) are guarded by the same metadata
// table the immediate objective uses (GM_FIRST_ACTION: power, accuracy, category, type).
const scFirstActionGuard=id=>m=>{const e=typeof GM_FIRST_ACTION!=='undefined'&&GM_FIRST_ACTION[id];
  return !!e&&m.pow===e[0]&&m.acc===e[1]&&m.cls===e[2]&&m.t===e[3]&&m.maxH===1&&!m.pri;};
const SC_CRASH=Object.freeze(new Set([136,916]));
const SC_TYPE_LOSS=Object.freeze({682:'ほのお',892:'でんき'});
const SC_NO_REPEAT=Object.freeze(new Set([893]));
const SC_EXTRA_ATTACKS=Object.freeze({
  136:scFirstActionGuard(136),916:scFirstActionGuard(916),682:scFirstActionGuard(682),
  892:scFirstActionGuard(892),893:scFirstActionGuard(893),
  809:m=>m.pow===110&&m.acc===90&&m.cls===0&&m.t==='ゴースト'&&m.maxH===1&&!m.pri,
  248:m=>m.pow===120&&m.acc===100&&m.cls===1&&m.t==='エスパー'&&m.maxH===1&&!m.pri});
const SC_STATUS_KIND=id=>
  SC_PROTECT.has(id)?'protect':id===366?'tailwind':id===433?'trickroom':id===273?'wish':id===281?'yawn':
  id===355?'roost':id===115?'reflect':id===113?'lightscreen':SC_HAZARD_MAX[id]?'hazard':id===269?'taunt':id===227?'encore':
  [86,261,92,137].indexOf(id)>=0?'inflict':
  (typeof REVIEWED_SETUP!=='undefined'&&Object.prototype.hasOwnProperty.call(REVIEWED_SETUP,id))?'setup':
  (typeof REVIEWED_DIRECT_HEAL!=='undefined'&&REVIEWED_DIRECT_HEAL.has(id))?'heal':null;

/* Is this move modelled by the scenario engine at all (independent of the opponent)? */
function scMoveModeled(id){
  if(MV[id]){const m=mvObj(id);
    if(SC_EXTRA_ATTACKS[id])return SC_EXTRA_ATTACKS[id](m);
    return gmAttackReviewed(id);}
  return !!SC_STATUS_KIND(id);
}

function scSide(mon){
  return {...mon,stg:{...mon.stg},hp:mon.hp,status:mon.status||null,toxN:0,item:mon.item||null,
    protChain:0,protecting:false,roostWas:null,prevMove:null,drowsy:0,sleepLeft:0,lastMove:null,moved:false,fainted:mon.hp<=0};
}

/* One damaging use (any hit count) on the current states. Same enumeration as hitRemainingDist
   (hit counts x per-hit rolls through hitStep), but the target's post-hit state is kept with its HP:
   consumed Focus Sash / resist berry / Air Balloon, broken Disguise and on-hit stage changes
   (Stamina, Weak Armor). Returns {hp,item,disg,stg} for the requested HP extreme, or null when the
   reviewed primitives cannot evaluate it, or when paths with that same HP disagree on the post-hit
   state (the scenario would otherwise continue from an impossible combination). */
function scHitOutcome(att,m,def,pick,screen){
  if(m.prot||[att,def].some(x=>CALC_UNIMPL.indexOf(x.ab)>=0||CALC_UNVERIFIED[x.ab]||CALC_UNIMPL_IT.indexOf(x.item)>=0))return null;
  if(!moveUsable(m,{a:att,d:def}).ok)return null;
  const o={format:'single',crit:false,protean:false,noNext:true,screen:!!screen,surv:true},k=mkey(m);
  const ends=[];
  for(const [n] of hitCountDist(att,m,def,o)){
    const pb=att.ab==='parental-bond'&&n===1&&!MCHG.has(k)&&fixedDmg(att,m,def)==null;
    // raw: the uncapped damage rolled so far, used only to break ties between equal-HP paths
    // (e.g. Focus Sash at 1 HP after a KO roll vs a roll of exactly HP-1 that leaves the sash).
    let states=[{st:hsInit(def,pb),raw:0}];
    for(let i=0;i<(pb?2:n);i++){
      const next=new Map();
      for(const v of states){
        if(v.st.dead||v.st.stop){next.set(JSON.stringify(v),v);continue}
        for(let r=85;r<=100;r++){const {x,ns}=hitStep(att,m,def,i,r,false,o,v.st);const w={st:ns,raw:v.raw+(x.disg?0:(x.dmg||0))};next.set(JSON.stringify(w),w)}
      }
      states=[...next.values()];
    }
    ends.push(...states);
  }
  if(!ends.length)return null;
  const hpOf=v=>Math.max(0,Math.min(def.max,v.st.hp));
  if(ends.some(v=>!Number.isFinite(v.st.hp)||!Number.isFinite(v.raw)))return null;
  const hps=ends.map(hpOf),hp=pick==='max'?Math.max(...hps):Math.min(...hps);
  let at=ends.filter(v=>hpOf(v)===hp);
  const raws=at.map(v=>v.raw),raw=pick==='max'?Math.min(...raws):Math.max(...raws);
  at=at.filter(v=>v.raw===raw).map(v=>v.st);
  const sig=st=>JSON.stringify([st.item||null,!!st.disg,st.stg||{}]);
  if(new Set(at.map(sig)).size>1)return null;
  return {hp,item:at[0].item||null,disg:!!at[0].disg,stg:{...(at[0].stg||{})}};
}
function scHitRemaining(att,m,def,pick,screen){const x=scHitOutcome(att,m,def,pick,screen);return x?x.hp:null}
const scPick=(bound,attackerIsMe)=>(bound==='worst')===attackerIsMe?'max':'min';
function scActionPri(st,id){
  if(MV[id])return effPri(st,mvObj(id));
  return (SC_STATUS_PRI[id]||0)+(st.ab==='prankster'?1:0);
}
const scScreenFor=(field,side,m)=>m.cls===0?field.scr[side].ref>0:m.cls===1?field.scr[side].ls>0:false;

/* Opponent policy: Encore forces its last move; otherwise the reviewed attack leaving us with the
   least HP (max roll, current screens), lowest id on ties. */
function scOppChoice(op,me,field){
  if(field.enc.op.left>0&&field.enc.op.move!=null)return field.enc.op.move;
  let best=null;
  for(const m of op.moves||[]){
    if(!m||!MV[m.id])continue;
    // Direct-damage extras are eligible when their own guard and precondition hold (never Poltergeist
    // or Future Sight, whose damage is conditional or delayed).
    const extra=SC_CRASH.has(m.id)||SC_TYPE_LOSS[m.id]||SC_NO_REPEAT.has(m.id);
    if(extra){if(!SC_EXTRA_ATTACKS[m.id](m)||(SC_TYPE_LOSS[m.id]&&op.p.t.indexOf(SC_TYPE_LOSS[m.id])<0)||(SC_NO_REPEAT.has(m.id)&&op.lastMove===m.id))continue;}
    else if(!gmAttackReviewed(m.id)||!gmAttackGuardOk(m,op,me))continue;
    const r=scHitRemaining(op,m,me,'min',scScreenFor(field,'me',m));if(r==null)continue;
    if(!best||r<best.r||(r===best.r&&m.id<best.m.id))best={m,r};
  }
  return best?best.m.id:null;
}

function scSimulate(me0,op0,line,bound,opt){
  const H=Math.max(1,Math.min(SC_MAX_TURNS,opt.turns|0||3));
  const S={me:scSide(me0),op:scSide(op0)};
  const field={tw:{me:0,op:0},tr:0,futures:[],wishes:[],
    scr:{me:{ref:0,ls:0},op:{ref:0,ls:0}},haz:{me:{},op:{}},taunt:{me:0,op:0},
    enc:{me:{left:0,move:null},op:{left:0,move:null}}};
  const log=[];let hitProb=1;
  const fail=code=>({unsupported:code});
  const other=k=>k==='me'?'op':'me';
  const faintCheck=ev=>{for(const k of ['me','op'])if(S[k].hp<=0&&!S[k].fainted){S[k].hp=0;S[k].fainted=true;ev.push(k+':fainted')}};
  for(let t=1;t<=H;t++){
    if(S.me.fainted||S.op.fainted)break;
    S.me.moved=false;S.op.moved=false;
    const acts=[{k:'me',id:line[Math.min(t-1,line.length-1)]},{k:'op',id:scOppChoice(S.op,S.me,field)}];
    const key=a=>{
      if(a.id==null)return {p:-99,s:0};
      const st=S[a.k],o=S[other(a.k)];
      return {p:scActionPri(st,a.id),s:effSpd(st,o)*(field.tw[a.k]>0?2:1)};
    };
    acts.sort((x,y)=>{const a=key(x),b=key(y);
      if(a.p!==b.p)return b.p-a.p;
      if(a.s!==b.s)return field.tr>0?a.s-b.s:b.s-a.s;
      return (x.k==='me')===(bound==='best')?-1:1;});
    const turn={t,order:acts.map(a=>a.k),events:[]},ev=turn.events;
    for(const a of acts){
      const k=a.k,o=other(k),isMe=k==='me';
      let st=S[k];const tg=S[o];
      if(st.fainted||a.id==null)continue;
      // Encore applied mid-turn redirects a target that has not moved yet.
      let id=a.id;
      if(field.enc[k].left>0&&field.enc[k].move!=null)id=field.enc[k].move;
      if(st.status==='slp'){if(st.sleepLeft>0){st.sleepLeft--;ev.push(k+':asleep');continue}st.status=null;ev.push(k+':woke')}
      if(st.status==='par'&&!isMe&&bound==='best'){ev.push(k+':full-para');st.moved=true;continue}
      st.prevMove=st.lastMove;st.moved=true;st.lastMove=id;
      if(!SC_PROTECT.has(id))st.protChain=0;
      if(MV[id]){
        const m=mvObj(id),extra=SC_EXTRA_ATTACKS[id];
        if(extra){if(!extra(m))return fail('metadata:'+id);}
        else if(!gmAttackReviewed(id)||!gmAttackGuardOk(m,st,tg))return fail('attack:'+id);
        if(id===809&&!tg.item){ev.push(k+':poltergeist-fail');continue}
        // Burn Up / Double Shock fail outright unless the user still has the type (Showdown onTryMove).
        if(SC_TYPE_LOSS[id]&&st.p.t.indexOf(SC_TYPE_LOSS[id])<0){ev.push(k+':typeloss-fail:'+id);continue}
        if(SC_NO_REPEAT.has(id)&&st.prevMove===id)return fail('consecutive-lock:'+id);
        // Crash moves: blocked by Protect or a type immunity -> the user loses floor(max/2) (min 1).
        const crash=()=>{if(st.ab!=='magic-guard'){const c=Math.max(1,Math.floor(st.max/2));st.hp=Math.max(0,st.hp-c);ev.push(k+':crash:'+c)}};
        if(SC_CRASH.has(id)&&!(tg.protecting&&!SC_PROTECT_BYPASS.has(id))&&mult(hitType(st,m,tg),tg.p.t)===0){ev.push(k+':immune');crash();faintCheck(ev);continue}
        if(id===248){
          if(field.futures.some(f=>f.to===o)){ev.push(k+':futuresight-fail');continue}
          const acc=accOf(st,m,tg);if(!Number.isFinite(acc))return fail('accuracy:'+id);
          hitProb*=Math.min(1,acc/100);field.futures.push({from:k,to:o,at:t+2,id});ev.push(k+':futuresight-set');continue;
        }
        if(tg.protecting&&st.ab==='unseen-fist'&&mfl(m,'c'))return fail('unseen-fist-protect');
        if(tg.protecting&&!SC_PROTECT_BYPASS.has(id)){ev.push(k+':blocked');if(SC_CRASH.has(id)){crash();faintCheck(ev)}continue}
        const acc=accOf(st,m,tg);if(!Number.isFinite(acc))return fail('accuracy:'+id);
        hitProb*=Math.min(1,acc/100);
        if(SC_SCREEN_BREAK.has(id)&&(field.scr[o].ref||field.scr[o].ls)){field.scr[o]={ref:0,ls:0};ev.push(k+':screens-broken')}
        const contact=mfl(m,'c')&&st.ab!=='long-reach';
        const punish=contact&&(SC_CONTACT_PUNISH_AB.has(tg.ab)||tg.item==='rockyhelmet');
        if(punish&&m.maxH>1)return fail('contact-punish-multihit');
        if(m.maxH>1&&tg.item==='sitrusberry')return fail('multihit-sitrus');
        const before=tg.hp,out=scHitOutcome(st,m,tg,scPick(bound,isMe),scScreenFor(field,o,m));
        if(!out)return fail('damage:'+id);
        const rem=out.hp,dealt=Math.max(0,before-rem),connected=dealt>0||out.disg!==!!tg.disg;
        let post=st,postT={...tg,hp:rem,item:out.item,disg:out.disg,stg:{...out.stg}};
        if(out.item!==(tg.item||null))ev.push(o+':item-consumed:'+tg.item);
        // A Normal Gem is used up by the Normal-type move it boosts.
        if(st.item==='normalgem'&&hitType(st,m,tg)==='ノーマル')post={...post,item:null};
        // Showdown order within one use: damage (target berry), drain, stat changes, contact
        // punishment (DamagingHit), then after the move recoil, Steel Beam's cost and Life Orb; a
        // Sitrus Berry is checked after each HP change and nothing applies to a fainted attacker.
        if(Object.prototype.hasOwnProperty.call(REVIEWED_RECOIL,id)&&(tg.item||tg.disg))return fail('recoil-fixture');
        if(Object.prototype.hasOwnProperty.call(REVIEWED_DRAIN,id)){
          if(tg.item||tg.disg)return fail('drain-fixture');
          post=reviewedDrainAfterHit(post,m,dealt,tg);if(!post)return fail('drain:'+id);
        }
        if(Object.prototype.hasOwnProperty.call(REVIEWED_SELF_STAGES,id)){
          if(!REVIEWED_POST_STAGE_AB.has(st.ab))return fail('post-stage-ability');
          post=reviewedSelfStageAfterHit(post,m,connected);if(!post)return fail('self-stage:'+id);
        }
        if(Object.prototype.hasOwnProperty.call(REVIEWED_TARGET_STAGES,id)){
          postT=reviewedTargetStageAfterHit(post,m,postT,connected);if(!postT)return fail('target-stage:'+id);
        }
        const keep=x=>({protChain:x.protChain,protecting:x.protecting,drowsy:x.drowsy,sleepLeft:x.sleepLeft,toxN:x.toxN,lastMove:x.lastMove,prevMove:x.prevMove,roostWas:x.roostWas,p:x.p});
        S[k]={...st,...post,stg:{...post.stg},...keep(st),moved:true};
        S[o]={...tg,...postT,stg:{...postT.stg},hp:postT.hp,...keep(tg),moved:tg.moved};
        scBerry(S[o],S[k]);
        if(punish){
          const div=SC_CONTACT_PUNISH_AB.has(tg.ab)?8:6,chip=Math.max(1,Math.floor(S[k].max/div));
          if(S[k].ab!=='magic-guard'){S[k].hp=Math.max(0,S[k].hp-chip);ev.push(k+':contact-chip:'+chip)}
        }
        scBerry(S[k],S[o]);
        const after=(fn,code)=>{if(S[k].hp<=0)return true;const x=fn(S[k]);if(!x)return false;
          S[k]={...S[k],...x,stg:{...x.stg},...keep(S[k]),moved:true};scBerry(S[k],S[o]);return true};
        // Recoil comes from the damage actually dealt in this same path (never a different roll).
        if(Object.prototype.hasOwnProperty.call(REVIEWED_RECOIL,id)&&!after(x=>reviewedMoveRecoilAfterHit(x,m,dealt)))return fail('recoil:'+id);
        if(id===796&&!after(x=>reviewedSteelBeamCost(x,m,true)))return fail('steelbeam');
        if(S[k].item==='lifeorb'&&!after(x=>reviewedLifeOrbAfterHit(x,m,connected)))return fail('lifeorb');
        ev.push(k+':hit:'+id+':'+dealt);
        // Type loss after a connecting hit (Showdown self.onHit: the type becomes '???').
        if(SC_TYPE_LOSS[id]&&connected){const lose=SC_TYPE_LOSS[id];
          S[k].p={...S[k].p,t:S[k].p.t.map(x=>x===lose?'???':x)};
          if(S[k].roostWas)S[k].roostWas=S[k].roostWas.map(x=>x===lose?'???':x);
          ev.push(k+':typeloss:'+lose)}
      }else{
        const kind=SC_STATUS_KIND(id);
        if(!kind)return fail('status:'+id);
        const targeted=['yawn','inflict','taunt','encore'].indexOf(kind)>=0;
        if(targeted&&tg.protecting){ev.push(k+':blocked');continue}
        if(targeted&&tg.ab==='magic-bounce')return fail('magic-bounce:'+id);
        const prankBlock=targeted&&st.ab==='prankster'&&tg.p.t.indexOf('あく')>=0;
        if(kind==='protect'){
          if(st.protChain===0||bound==='best'){st.protecting=true;st.protChain++;ev.push(k+':protect')}
          else{st.protChain=0;ev.push(k+':protect-fail')}
        }else if(kind==='tailwind'){
          if(field.tw[k]>0)ev.push(k+':tailwind-fail');else{field.tw[k]=4;ev.push(k+':tailwind')}
        }else if(kind==='trickroom'){
          field.tr=field.tr>0?0:5;ev.push(k+':trickroom-'+(field.tr?'on':'off'));
        }else if(kind==='roost'){
          // Roost: heals round(max/2) (as Recover); on success the user is not Flying-type for the rest
          // of the turn (pure Flying becomes Normal, Gen 5+). Fails at full HP (no type change).
          if(st.hp>=st.max){ev.push(k+':roost-fail');}
          else{const nh=Math.min(st.max,st.hp+Math.round(st.max/2));
            const was=st.p.t,t2=was.filter(x=>x!=='ひこう');
            S[k]={...st,hp:nh,roostWas:t2.length!==was.length?was:null,p:t2.length!==was.length?{...st.p,t:t2.length?t2:['ノーマル']}:st.p};
            ev.push(k+':roost:'+(nh-st.hp)+(S[k].roostWas?':grounded':''))}
        }else if(kind==='reflect'||kind==='lightscreen'){
          const f=kind==='reflect'?'ref':'ls';
          if(field.scr[k][f]>0)ev.push(k+':'+kind+'-fail');else{field.scr[k][f]=st.item==='lightclay'?8:5;ev.push(k+':'+kind)}
        }else if(kind==='hazard'){
          const h=field.haz[o];h[id]=h[id]||0;
          if(h[id]>=SC_HAZARD_MAX[id])ev.push(k+':hazard-fail:'+id);
          else{h[id]++;ev.push(k+':hazard-set-no-entry:'+id)}
        }else if(kind==='wish'){
          if(field.wishes.some(w=>w.to===k))ev.push(k+':wish-fail');
          else{field.wishes.push({to:k,at:t+1,hp:Math.floor(st.max/2)});ev.push(k+':wish-set')}
        }else if(kind==='yawn'){
          if(tg.status||tg.drowsy||SC_SLEEP_IMMUNE_AB.has(tg.ab)||tg.ab==='good-as-gold'||prankBlock)ev.push(k+':yawn-fail');
          else{tg.drowsy=2;ev.push(k+':yawn')}
        }else if(kind==='taunt'){
          if(field.taunt[o]>0||['oblivious','aroma-veil','good-as-gold'].indexOf(tg.ab)>=0||prankBlock)ev.push(k+':taunt-fail');
          else{field.taunt[o]=tg.moved?4:3;ev.push(k+':taunt')}
        }else if(kind==='encore'){
          if(field.enc[o].left>0||tg.lastMove==null||!MV[tg.lastMove]||['aroma-veil','good-as-gold'].indexOf(tg.ab)>=0||prankBlock)ev.push(k+':encore-fail');
          else{field.enc[o]={left:tg.moved?4:3,move:tg.lastMove};ev.push(k+':encore:'+tg.lastMove)}
        }else if(kind==='inflict'){
          const v=reviewedStatusState(st,id,tg);if(!v)return fail('inflict:'+id);
          const acc=reviewedStatusAccuracy(st,id,tg);if(acc==null)return fail('inflict-acc:'+id);
          if(v.blocked){ev.push(k+':inflict-blocked');continue}
          hitProb*=Math.min(1,acc/100);
          S[o]={...tg,status:v.state.status,toxN:v.state.status==='tox'?0:tg.toxN};
          ev.push(k+':inflict:'+v.state.status);
        }else if(kind==='setup'){
          const x=reviewedSetupState(st,id,tg);if(!x)return fail('setup:'+id);
          S[k]={...st,...x,stg:{...x.stg}};ev.push(k+':setup:'+id);
        }else if(kind==='heal'){
          const x=reviewedDirectHeal(st,id,true);if(!x)return fail('heal:'+id);
          S[k]={...st,hp:x.hp};ev.push(k+':heal:'+id);
        }
      }
      faintCheck(ev);
    }
    // Residual phase, Showdown order: future move, Wish, Leftovers, burn/poison, Yawn, timed effects.
    for(const f of field.futures.filter(f=>f.at===t)){
      const src=S[f.from],dst=S[f.to];if(dst.fainted)continue;
      const fo=scHitOutcome(src,mvObj(f.id),dst,scPick(bound,f.from==='me'),scScreenFor(field,f.to,mvObj(f.id)));
      if(!fo)return fail('futuresight-damage');
      ev.push(f.from+':futuresight-hit:'+(dst.hp-fo.hp));S[f.to]={...dst,hp:fo.hp,item:fo.item,disg:fo.disg,stg:{...fo.stg}};
      scBerry(S[f.to],S[f.from]);
    }
    faintCheck(ev);
    field.futures=field.futures.filter(f=>f.at>t);
    for(const w of field.wishes.filter(w=>w.at===t)){
      const dst=S[w.to];if(dst.fainted||dst.hp>=dst.max)continue;
      const nh=Math.min(dst.max,dst.hp+w.hp);ev.push(w.to+':wish-heal:'+(nh-dst.hp));S[w.to]={...dst,hp:nh};
    }
    faintCheck(ev);
    field.wishes=field.wishes.filter(w=>w.at>t);
    for(const k of ['me','op']){const s=S[k];if(s.fainted||s.item!=='leftovers')continue;
      const x=reviewedLeftoversEnd(s);if(!x)return fail('leftovers');if(x.hp!==s.hp)ev.push(k+':leftovers:'+(x.hp-s.hp));S[k]={...s,hp:x.hp}}
    faintCheck(ev);
    for(const k of ['me','op']){const s=S[k];if(s.fainted||!s.status)continue;
      if(s.status==='brn'){const x=reviewedBurnEnd(scNoItem(s));if(!x)return fail('burn-residual');S[k]={...s,hp:x.hp};ev.push(k+':burn:'+x.loss)}
      else if(s.status==='psn'||s.status==='tox'){const x=reviewedPoisonEnd(scNoItem(s));if(!x)return fail('poison-residual');S[k]={...s,hp:x.hp,toxN:x.toxN};ev.push(k+':poison:'+x.loss)}
      scBerry(S[k],S[k==='me'?'op':'me']);}
    faintCheck(ev);
    for(const k of ['me','op']){const s=S[k];if(s.fainted||!s.drowsy)continue;
      s.drowsy--;
      if(s.drowsy===0&&!s.status){const ours=k==='op';s.status='slp';s.sleepLeft=(bound==='worst')===ours?1:3;ev.push(k+':fell-asleep:'+s.sleepLeft)}}
    for(const k of ['me','op']){
      if(field.tw[k]>0)field.tw[k]--;
      if(field.scr[k].ref>0)field.scr[k].ref--;if(field.scr[k].ls>0)field.scr[k].ls--;
      if(field.taunt[k]>0)field.taunt[k]--;
      if(field.enc[k].left>0){field.enc[k].left--;if(!field.enc[k].left)field.enc[k].move=null}
    }
    if(field.tr>0)field.tr--;
    for(const k of ['me','op']){S[k].protecting=false;if(S[k].roostWas){S[k].p={...S[k].p,t:S[k].roostWas};S[k].roostWas=null}}
    faintCheck(ev);
    turn.field={tw:{...field.tw},tr:field.tr,scr:{me:{...field.scr.me},op:{...field.scr.op}},taunt:{...field.taunt},enc:{me:field.enc.me.left,op:field.enc.op.left}};
    log.push(turn);
  }
  const meF=log.findIndex(x=>x.events.indexOf('me:fainted')>=0),opF=log.findIndex(x=>x.events.indexOf('op:fainted')>=0);
  const outcome=opF>=0&&(meF<0||opF<meF)?'win':meF>=0&&(opF<0||meF<opF)?'loss':meF>=0&&opF===meF?'trade':'ongoing';
  return {outcome,meHP:S.me.hp,oppHP:S.op.hp,meMax:S.me.max,oppMax:S.op.max,
    meFaintTurn:meF>=0?meF+1:null,oppFaintTurn:opF>=0?opF+1:null,hitProb,turns:log};
}

/* Burn/poison residual loss does not depend on any selectable held item (CH_ITEMS has no Black
   Sludge / Toxic Orb); the reviewed helpers refuse held items, so they are called on an item-free copy
   and items are handled by the scenario itself (Leftovers before, Sitrus after). */
const scNoItem=s=>({...s,item:null});
/* Sitrus Berry after a hit (Gen 9: heals 1/4 at ≤1/2 HP, once; Unnerve blocks). Mutates the side copy. */
function scBerry(s,foe){
  if(s.fainted||s.hp<=0||s.item!=='sitrusberry'||s.hp*2>s.max||(foe&&foe.ab==='unnerve'))return;
  s.hp=Math.min(s.max,s.hp+Math.floor(s.max/4));s.item=null;
}

const SC_ASSUMPTIONS=Object.freeze(['no-switching','opp-max-damage-policy','all-actions-hit','no-crit','no-secondary-chance','no-weather-terrain','fixed-ev-spread']);

/* Scenario with both bounds, returned as a PcResult (88-party-core) so the Party Check core consumes
   it directly. line: our move ids per turn (the last repeats). opt.setMoves: the full registered set. */
function scScenario(me,op,line,opt){
  opt=opt||{};
  return pcTry('scScenario',()=>{
    if(!me||!op||me.formErr||op.formErr)return pcResult(PC_STATUS.INVALID,null,{reason:'missing-mon'});
    if(!Array.isArray(line)||!line.length||line.some(id=>!Number.isInteger(id)))return pcResult(PC_STATUS.INVALID,null,{reason:'bad-line'});
    const lineIds=line.slice(0,SC_MAX_TURNS);
    if(/^choice/.test(me.item||'')&&new Set(lineIds).size>1)return pcResult(PC_STATUS.INVALID,null,{reason:'choice-lock'});
    const known=Array.isArray(opt.setMoves)?opt.setMoves:(me.moves||[]).map(m=>m&&m.id);
    if(lineIds.some(id=>known.indexOf(id)<0))return pcResult(PC_STATUS.INVALID,null,{reason:'move-not-in-set'});
    const H=Math.max(1,Math.min(SC_MAX_TURNS,opt.turns|0||3)),full=Array.from({length:H},(_,i)=>lineIds[Math.min(i,lineIds.length-1)]);
    if(full.some((id,i)=>i>0&&SC_NO_REPEAT.has(id)&&full[i-1]===id))return pcResult(PC_STATUS.INVALID,null,{reason:'consecutive-lock'});
    const unm=lineIds.filter(id=>!scMoveModeled(id));
    if(unm.length)return pcResult(PC_STATUS.UNSUPPORTED,null,{reason:'unmodelled-move',evidence:pcEvidence({engine:'scScenario',inputs:{moves:unm}})});
    const w0=B.weather;B.weather=null;
    let worst,best;
    try{worst=scSimulate(me,op,lineIds,'worst',opt);best=scSimulate(me,op,lineIds,'best',opt);}
    finally{B.weather=w0;}
    if(worst.unsupported||best.unsupported)
      return pcResult(PC_STATUS.UNSUPPORTED,null,{reason:worst.unsupported||best.unsupported,evidence:pcEvidence({engine:'scScenario',inputs:{line:lineIds}})});
    return pcResult(PC_STATUS.ESTIMATED,{worst,best,line:lineIds},
      {evidence:pcEvidence({engine:'scScenario',inputs:{me:pcMonInputs(me),op:pcMonInputs(op),line:lineIds,turns:H,
        conditions:{weather:null,terrain:null,screens:null,hazards:null,opponentPolicy:'max-damage-reviewed-attack',bounds:['worst','best']}},
        assumptions:SC_ASSUMPTIONS.slice(),refs:['hitStep','effSpd','reviewedResiduals']})});
  });
}

/* Default tactical lines for one registered set: every move is exercised once — an attack on its
   own, a non-attack followed by the set's first attack (so its effect is played out) — repeated
   when a Choice item locks the user. */
function scDefaultLines(set){
  const ids=(set&&set.moves)||[];const firstAtk=ids.find(id=>MV[id]);
  const choice=/^choice/.test((set&&set.item)||'');
  const other=id=>ids.find(x=>MV[x]&&x!==id&&!SC_NO_REPEAT.has(x));
  return ids.map(id=>SC_NO_REPEAT.has(id)?(other(id)&&!choice?[id,other(id)]:[id]):choice||MV[id]||!firstAtk?[id]:[id,firstAtk]);
}

/* Tactical evaluation of one form's registered set against the reviewed benchmark opponents.
   Aggregated with pcCombine: a single unmodelled move or opponent makes the whole result partial
   or unsupported instead of being hidden. */
function scTacticalEval(p,set,opt){
  opt=opt||{};
  return pcTry('scTacticalEval',()=>{
    if(!p||!set||!Array.isArray(set.moves)||!set.moves.length)return pcResult(PC_STATUS.INVALID,null,{reason:'missing-set'});
    const me=mkMon(p,'me',{...set,moves:set.moves.filter(id=>MV[id]).map(mvObj)});
    if(me.formErr)return pcResult(PC_STATUS.INVALID,null,{reason:'form-error'});
    const opps=(opt.opponents||GM_FIXTURES).map(f=>mkMon(byNo[f.no],'op',{...f,item:f.item||null,moves:f.moves.filter(id=>MV[id]).map(mvObj)}));
    const lines=scDefaultLines(set),rows=[];
    // A default line forced to repeat a no-repeat move (Choice item or no other attack) would need
    // Struggle/disable handling, which is not modelled: unsupported, not a user input error.
    for(const op of opps)for(const line of lines){const r=scScenario(me,op,line,{setMoves:set.moves,turns:opt.turns||3});
      rows.push(r.status===PC_STATUS.INVALID&&r.reason==='consecutive-lock'?pcResult(PC_STATUS.UNSUPPORTED,null,{reason:'forced-consecutive-lock'}):r);}
    const agg=pcCombine(rows,{engine:'scTacticalEval'});
    const reasons=rows.filter(r=>!r.ok).map(r=>r.reason);
    // Path ordering self-check (skipped where a threshold item can legitimately invert end HP).
    // Internal consistency of every evaluated path (a genuine invariant), plus an informational
    // count of paths where the pessimistic scenario ends better (expected: see header).
    const okRows=rows.filter(r=>r.ok);
    const consistent=okRows.every(r=>['worst','best'].every(k=>scPathConsistent(r.value[k],opt.turns||3)));
    const inversions=okRows.filter(r=>r.value.worst.meHP>r.value.best.meHP||r.value.worst.oppHP<r.value.best.oppHP).length;
    return pcResult(agg.status,{rows:rows.length,ok:okRows.length,reasons:[...new Set(reasons)],consistent,inversions},
      {reason:reasons[0]||null,evidence:pcEvidence({engine:'scTacticalEval',inputs:{no:p.no,set:{ab:set.ab||null,item:set.item||null,moves:set.moves.slice(),sp:set.sp||null,up:set.up??null,dn:set.dn??null},
        lines,turns:opt.turns||3,opponents:opps.map(pcMonInputs)},assumptions:SC_ASSUMPTIONS.slice()})});
  });
}

/* Invariant of one path: HP within [0,max], fainted exactly when HP reaches 0 and only once, the turn
   count within the horizon, the outcome matching the faint turns, and hitProb a probability. */
function scPathConsistent(x,H){
  if(!x||!Array.isArray(x.turns)||x.turns.length<1||x.turns.length>Math.min(SC_MAX_TURNS,H))return false;
  if(!(x.meHP>=0&&x.meHP<=x.meMax&&x.oppHP>=0&&x.oppHP<=x.oppMax))return false;
  if(!(x.hitProb>=0&&x.hitProb<=1))return false;
  const fm=x.turns.filter(t=>t.events.indexOf('me:fainted')>=0).length,fo=x.turns.filter(t=>t.events.indexOf('op:fainted')>=0).length;
  if(fm>1||fo>1||(fm===1)!==(x.meHP===0)||(fo===1)!==(x.oppHP===0))return false;
  const want=x.oppFaintTurn&&(!x.meFaintTurn||x.oppFaintTurn<x.meFaintTurn)?'win':x.meFaintTurn&&(!x.oppFaintTurn||x.meFaintTurn<x.oppFaintTurn)?'loss':x.meFaintTurn&&x.meFaintTurn===x.oppFaintTurn?'trade':'ongoing';
  return want===x.outcome;
}

/* ---- Party Check core connection -------------------------------------------
   Two separate metrics, never mixed: 'immediate' (one action, pcVersus / integrated objective) and
   'tactical' (bounded fixed-line scenarios here). pcTactical evaluates every member's registered set
   with scTacticalEval and aggregates with pcCombine, so an unmodelled member downgrades the team to
   partial instead of disappearing. A member without a registered set is unsupported (no invented
   moves). Party Check UI does not read this yet. */
const PC_METRIC=Object.freeze({IMMEDIATE:'immediate',TACTICAL:'tactical'});
function pcTactical(entries,opt){
  opt=opt||{};
  return pcTry('pcTactical',()=>{
    if(!Array.isArray(entries)||!entries.length)return pcResult(PC_STATUS.INVALID,null,{reason:'missing-team'});
    const rows=entries.map(e=>{
      const p=e&&byNo[e.no];
      if(!p)return pcResult(PC_STATUS.INVALID,null,{reason:'missing-mon'});
      const set=e.set;
      if(!set||!Array.isArray(set.moves)||!set.moves.length)return pcResult(PC_STATUS.UNSUPPORTED,null,{reason:'no-registered-set'});
      return scTacticalEval(p,set,opt);
    });
    const members=rows.map((r,i)=>({no:entries[i]&&entries[i].no,status:r.status,reason:r.reason,
      scenarios:r.value?r.value.rows:0,evaluated:r.value?r.value.ok:0,reasons:r.value?r.value.reasons:[r.reason].filter(Boolean)}));
    const agg=pcCombine(rows,{engine:'pcTactical'});
    return pcResult(agg.status,{metric:PC_METRIC.TACTICAL,members,
      evaluated:members.filter(m=>PC_OK.has(m.status)).length,total:members.length,
      consistent:rows.every(r=>!r.ok||r.value.consistent)},
      {reason:rows.find(r=>!r.ok)?.reason||null,
       evidence:pcEvidence({engine:'pcTactical',inputs:{members:entries.map(e=>e&&{no:e.no,set:e.set?{ab:e.set.ab||null,item:e.set.item||null,moves:(e.set.moves||[]).slice(),sp:e.set.sp||null,up:e.set.up??null,dn:e.set.dn??null}:null}),turns:opt.turns||3},assumptions:SC_ASSUMPTIONS.slice(),refs:['scTacticalEval']})});
  });
}
