export const KCET_MAX = 180;
export const PUC_MAX = 600;
export const MAX_RANK = 250000;

export const RANK_CURVE = [
  [200, 1],
  [190, 50],
  [180, 400],
  [170, 1500],
  [160, 4000],
  [150, 8000],
  [140, 14000],
  [130, 22000],
  [120, 32000],
  [110, 45000],
  [100, 60000],
  [80, 100000],
  [60, 150000],
  [0, MAX_RANK],
];

export function compositeScore(kcet, puc) {
  return (kcet / KCET_MAX) * 100 + (puc / PUC_MAX) * 100;
}

export function estimateRank(score) {
  const s = Math.max(0, Math.min(200, score));
  for (let i = 0; i < RANK_CURVE.length - 1; i += 1) {
    const [hiScore, hiRank] = RANK_CURVE[i];
    const [loScore, loRank] = RANK_CURVE[i + 1];
    if (s <= hiScore && s >= loScore) {
      const t = (hiScore - s) / (hiScore - loScore);
      return Math.round(hiRank + t * (loRank - hiRank));
    }
  }
  return MAX_RANK;
}

export function scoreForRank(rank) {
  const r = Math.max(1, Math.min(MAX_RANK, rank));
  for (let i = 0; i < RANK_CURVE.length - 1; i += 1) {
    const [hiScore, hiRank] = RANK_CURVE[i];
    const [loScore, loRank] = RANK_CURVE[i + 1];
    if (r >= hiRank && r <= loRank) {
      const t = (r - hiRank) / (loRank - hiRank);
      return hiScore - t * (hiScore - loScore);
    }
  }
  return 0;
}

export function kcetNeeded(rank, puc) {
  const score = scoreForRank(rank);
  return (score - (puc / PUC_MAX) * 100) * (KCET_MAX / 100);
}

export function formatNumber(n) {
  return new Intl.NumberFormat("en-IN").format(Math.round(n));
}
