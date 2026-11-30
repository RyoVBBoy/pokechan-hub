import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateObservations,planFromObservations} from './observations.mjs';
const empty=JSON.parse(readFileSync(new URL('./observations.example.json',import.meta.url)));
assert.equal(validateObservations(empty).missing.length,8);
assert.equal(validateObservations(empty).aiUnitCost,null);
const valid={period:{from:'2026-11-01',to:'2026-11-30',timezone:'Asia/Tokyo'},source:{billingScopeMatched:true,billingProvider:'fixture provider',adminAggregate:'fixture aggregate'},observations:{recordedAiCalls:600,billedAiJPY:1200}};
assert.equal(validateObservations(valid).aiUnitCost,2);
assert.equal(validateObservations({...valid,source:{...valid.source,billingScopeMatched:false}}).aiUnitCost,null);
assert.equal(validateObservations({...valid,period:{...valid.period,from:'2026-02-30'}}).periodReady,false);
assert.equal(validateObservations({...valid,observations:{recordedAiCalls:0,billedAiJPY:0}}).aiUnitCost,null);
assert.deepEqual(validateObservations({...valid,observations:{recordedAiCalls:1.5,billedAiJPY:-1}}).invalid,['recordedAiCalls','billedAiJPY']);
console.log('Observation validation checks passed');

const plan={monthlyBudgetJPY:60,maxCalls:100};
assert.equal(planFromObservations(valid,plan),15);
assert.equal(planFromObservations(empty,plan),null);
assert.equal(planFromObservations({...valid,source:{...valid.source,billingScopeMatched:false}},plan),null);
assert.equal(planFromObservations({...valid,observations:{...valid.observations,visits:-1}},plan),null);
assert.equal(planFromObservations(valid,{...plan,maxCalls:10}),10);

const invalidRecord={...valid,observations:{...valid.observations,visits:-1}};
assert.equal(validateObservations(invalidRecord).costReady,false);
assert.equal(validateObservations(invalidRecord).aiUnitCost,null);

// Explicit reporting cutoff excludes today and future/invalid dates.
for(const asOfJstDate of ['2026-11-29','2026-11-30','2026-02-30','invalid']){
  assert.equal(validateObservations(valid,{asOfJstDate}).periodReady,false);
  assert.equal(planFromObservations(valid,{...plan,asOfJstDate}),null);
}
assert.equal(validateObservations(valid,{asOfJstDate:'2026-12-01'}).aiUnitCost,2);
assert.equal(planFromObservations(valid,{...plan,asOfJstDate:'2026-12-01'}),15);
