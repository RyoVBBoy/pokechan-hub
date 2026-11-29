import assert from 'node:assert/strict';
import {scenario,requiredMembers} from './pricing-model.mjs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7);
const v=scenario({price:480,members:2500,aiPerMember:60,freeAiCost:50000,fixed:100000});
near(v.gross,1200000); near(v.net,1200000/1.1);
near(v.costs,360000);near(v.monthlyProfit,1200000/1.1-360000);
near(v.annualizedProfit,v.monthlyProfit*12);
near(scenario({members:0,fixed:10000}).annualizedProfit,-120000);
near(scenario({price:500,members:100,refundRate:.1,otherRevenue:1000}).net,45000/1.1);
for(const patch of [{price:501},{members:-1},{members:1.5},{feeRate:1.1},{refundRate:1.1},{fixed:NaN},{aiPerMember:-1}])assert.throws(()=>scenario(patch),RangeError);
console.log('Pricing scenario tests passed');

for(const price of [300,390,480,500]){
  const options={price,aiPerMember:60,freeAiCost:50000,fixed:100000};
  const n=requiredMembers(options);
  assert.ok(Number.isSafeInteger(n)&&n>0);
  assert.ok(scenario({...options,members:n}).annualizedProfit>=10000000);
  assert.ok(scenario({...options,members:n-1}).annualizedProfit<10000000);
}
assert.equal(requiredMembers({price:300,aiPerMember:300}),null);
assert.equal(requiredMembers({otherRevenue:1000000}),0);
assert.throws(()=>requiredMembers({},-1),RangeError);
