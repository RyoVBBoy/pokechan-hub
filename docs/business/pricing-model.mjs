// Standalone scenario calculator; no billing, network, user data or production changes.
// All amounts are JPY; fees use gross receipts, revenue excludes assumed consumption tax.
export function scenario({price=480,members=0,aiPerMember=0,freeAiCost=0,fixed=0,feeRate=.05,taxRate=.10,refundRate=0,otherRevenue=0}={}){
  const values=[price,members,aiPerMember,freeAiCost,fixed,feeRate,taxRate,refundRate,otherRevenue];
  if(!values.every(Number.isFinite)||values.some(v=>v<0)||price>500||!Number.isInteger(members)||feeRate>1||refundRate>1)throw new RangeError('Invalid scenario');
  const gross=price*members,receipts=gross*(1-refundRate),net=receipts/(1+taxRate);
  const costs=gross*feeRate+members*aiPerMember+freeAiCost+fixed;
  const profit=net+otherRevenue-costs;
  return {gross,net,costs,monthlyProfit:profit,annualizedProfit:profit*12};
}


// Minimum average paid membership for a hypothetical annual operating profit.
export function requiredMembers(options={},annualTarget=10000000){
  if(!Number.isFinite(annualTarget)||annualTarget<0)throw new RangeError('Invalid annual target');
  const zero=scenario({...options,members:0});
  const one=scenario({...options,members:1});
  const contribution=one.monthlyProfit-zero.monthlyProfit;
  if(zero.annualizedProfit>=annualTarget)return 0;
  if(contribution<=0)return null;
  const n=Math.ceil((annualTarget/12-zero.monthlyProfit)/contribution);
  if(!Number.isSafeInteger(n))return null;
  return n;
}
