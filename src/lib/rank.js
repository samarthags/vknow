// Preserves the illustrative KCET/PUC curve provided in the original VKnow code.
// Verify the PCM denominator, rank curve and official eligibility rules before production use.
export const KCET_MAX = 180;
export const PUC_MAX = 600;
export const MAX_RANK = 250000;
export const RANK_CURVE = [[200,1],[190,50],[180,400],[170,1500],[160,4000],[150,8000],[140,14000],[130,22000],[120,32000],[110,45000],[100,60000],[80,100000],[60,150000],[0,MAX_RANK]];
export const clamp = (n, a, b) => Math.max(a, Math.min(b,n));
export const formatNumber = n => new Intl.NumberFormat('en-IN').format(Math.round(n));
export function compositeScore(kcet,puc){return kcet/KCET_MAX*100+puc/PUC_MAX*100;}
export function estimateRank(score){
  const s=clamp(score,0,200);
  for(let i=0;i<RANK_CURVE.length-1;i++){const [hi,hr]=RANK_CURVE[i],[lo,lr]=RANK_CURVE[i+1];if(s<=hi&&s>=lo)return Math.round(hr+(hi-s)/(hi-lo)*(lr-hr));}
  return MAX_RANK;
}
export function scoreForRank(rank){
  const r=clamp(rank,1,MAX_RANK);
  for(let i=0;i<RANK_CURVE.length-1;i++){const [hi,hr]=RANK_CURVE[i],[lo,lr]=RANK_CURVE[i+1];if(r>=hr&&r<=lr)return hi-(r-hr)/(lr-hr)*(hi-lo);}
  return 0;
}
export function kcetNeeded(rank,puc){return (scoreForRank(rank)-puc/PUC_MAX*100)*KCET_MAX/100;}
export function calculateRank(kcet,puc){const score=compositeScore(kcet,puc),rank=estimateRank(score);return {kcet,puc,score,rank,low:Math.max(1,Math.round(rank*.85)),high:Math.min(MAX_RANK,Math.round(rank*1.15))};}
export function calculateMarks(rank,puc){return {rank,puc,needed:kcetNeeded(rank,puc),safe:kcetNeeded(Math.max(1,Math.round(rank*.85)),puc)};}
