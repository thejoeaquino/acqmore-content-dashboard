import type { Insights, Kpis, RankedItem, SourceReel, Variation } from "./types";

function avg(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, n) => sum + n, 0) / values.length;
}

function rankGroups(
  variations: Variation[],
  keyOf: (v: Variation) => string,
  limit = 5,
): RankedItem[] {
  const groups = new Map<string, Variation[]>();
  for (const variation of variations) {
    const key = keyOf(variation).trim();
    if (!key) continue;
    const list = groups.get(key) ?? [];
    list.push(variation);
    groups.set(key, list);
  }
  return [...groups.entries()]
    .map(([key, list]) => {
      const retentions = list
        .map((v) => v.retentionPct)
        .filter((n): n is number => n != null && n > 0);
      return {
        key,
        label: key,
        count: list.length,
        avgViews: Math.round(avg(list.map((v) => v.views))),
        avgEngagement: Math.round(avg(list.map((v) => v.engagement)) * 10) / 10,
        avgRetention: retentions.length ? Math.round(avg(retentions) * 10) / 10 : null,
        avgScore: Math.round(avg(list.map((v) => v.winnerScore))),
        pending: list.every((v) => v.metricsPending),
      };
    })
    .sort((a, b) => {
      if (a.pending !== b.pending) return a.pending ? 1 : -1;
      if (b.avgScore !== a.avgScore) return b.avgScore - a.avgScore;
      if (b.avgViews !== a.avgViews) return b.avgViews - a.avgViews;
      return b.count - a.count;
    })
    .slice(0, limit);
}

export function computeKpis(reels: SourceReel[]): Kpis {
  const variations = reels.flatMap((reel) => reel.variations);
  return {
    sourceReels: reels.length,
    variations: variations.length,
    activeTrial: variations.filter((v) => v.statusTrial).length,
    mainGrid: variations.filter((v) => v.statusMain).length,
    linkedin: variations.filter((v) => v.statusLinkedin).length,
    unposted: variations.filter((v) => !v.statusTrial && !v.statusMain && !v.statusLinkedin).length,
  };
}

export function computeInsights(reels: SourceReel[]): Insights {
  const variations = reels.flatMap((reel) =>
    reel.variations.map((variation) => ({ reel, variation })),
  );
  const flat = variations.map((item) => item.variation);
  return {
    topHooks: rankGroups(flat, (v) => v.overlayHook),
    topMusic: rankGroups(flat, (v) => v.musicTrack),
    topFormats: rankGroups(flat, (v) => v.format, 8),
    readyToPromote: variations
      .filter(({ variation }) => variation.statusTrial && !variation.statusMain)
      .sort((a, b) => {
        if (a.variation.metricsPending !== b.variation.metricsPending) {
          return a.variation.metricsPending ? 1 : -1;
        }
        if (b.variation.winnerScore !== a.variation.winnerScore) {
          return b.variation.winnerScore - a.variation.winnerScore;
        }
        const aTime = a.variation.trialPostedAt ? Date.parse(a.variation.trialPostedAt) : 0;
        const bTime = b.variation.trialPostedAt ? Date.parse(b.variation.trialPostedAt) : 0;
        return bTime - aTime;
      })
      .map(({ reel, variation }) => ({
        variationId: variation.id,
        reelId: reel.id,
        reelTitle: reel.title,
        label: variation.label,
        overlayHook: variation.overlayHook || reel.coreIdea,
        format: variation.format || reel.format,
        views: variation.views,
        winnerScore: variation.winnerScore,
        metricsPending: variation.metricsPending,
        trialPostedAt: variation.trialPostedAt,
      })),
  };
}
