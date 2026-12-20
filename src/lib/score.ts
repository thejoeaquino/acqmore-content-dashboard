import type { Variation } from "./types";

export function engagementOf(v: Pick<Variation, "likes" | "comments" | "shares" | "saves">): number {
  return v.likes + v.comments * 2 + v.shares * 3 + v.saves * 3;
}

export function metricsPending(v: {
  views: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  avgWatchTimeSec: number | null;
  retentionPct: number | null;
}): boolean {
  return (
    v.views === 0 &&
    v.likes === 0 &&
    v.comments === 0 &&
    v.shares === 0 &&
    v.saves === 0 &&
    (v.avgWatchTimeSec == null || v.avgWatchTimeSec === 0) &&
    (v.retentionPct == null || v.retentionPct === 0)
  );
}

/** Higher is better. Views dominate; shares and saves weigh more than likes. */
export function winnerScore(v: {
  views: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  avgWatchTimeSec: number | null;
  retentionPct: number | null;
}): number {
  const engagement = engagementOf(v);
  const retention = v.retentionPct ?? 0;
  const watch = v.avgWatchTimeSec ?? 0;
  return Math.round(v.views + engagement * 12 + retention * 18 + watch * 2);
}

export function withComputed<T extends Omit<Variation, "winnerScore" | "engagement" | "metricsPending">>(
  v: T,
): T & Pick<Variation, "winnerScore" | "engagement" | "metricsPending"> {
  return {
    ...v,
    engagement: engagementOf(v),
    winnerScore: winnerScore(v),
    metricsPending: metricsPending(v),
  };
}
