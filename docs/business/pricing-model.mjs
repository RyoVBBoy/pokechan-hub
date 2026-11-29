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
