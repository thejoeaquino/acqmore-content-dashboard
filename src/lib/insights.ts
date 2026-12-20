import type { Insights, Kpis, RankedItem, SourceReel, Variation, WinnerMetric } from "./types";

function avg(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, n) => sum + n, 0) / values.length;
}

function metricValue(item: RankedItem, metric: WinnerMetric): number | null {
  if (metric === "views") return item.avgViews;
  if (metric === "likes") return item.avgLikes;
  if (metric === "shares") return item.avgShares;
  if (metric === "saves") return item.avgSaves;
  if (item.avgRetention != null) return item.avgRetention;
  if (item.avgWatchTime != null) return item.avgWatchTime;
  return null;
}

export function rankGroups(
  variations: Variation[],
  keyOf: (v: Variation) => string,
  limit = 5,
  metric: WinnerMetric = "views",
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
      const scored = list.filter((v) => !v.metricsPending);
      const basis = scored.length ? scored : list;
      const retentions = basis.map((v) => v.retentionPct).filter((n): n is number => n != null && n > 0);
      const watches = basis.map((v) => v.avgWatchTimeSec).filter((n): n is number => n != null && n > 0);
      const item: RankedItem = {
        key,
        label: key,
        count: list.length,
        avgViews: Math.round(avg(basis.map((v) => v.views))),
        avgLikes: Math.round(avg(basis.map((v) => v.likes)) * 10) / 10,
        avgShares: Math.round(avg(basis.map((v) => v.shares)) * 10) / 10,
        avgSaves: Math.round(avg(basis.map((v) => v.saves)) * 10) / 10,
        avgWatchTime: watches.length ? Math.round(avg(watches) * 10) / 10 : null,
        avgEngagement: Math.round(avg(basis.map((v) => v.engagement)) * 10) / 10,
        avgRetention: retentions.length ? Math.round(avg(retentions) * 10) / 10 : null,
        avgScore: Math.round(avg(basis.map((v) => v.winnerScore))),
        pending: scored.length === 0,
        metricPending: false,
      };
      item.metricPending = metric === "retention" && metricValue(item, metric) == null;
      return item;
    })
    .sort((a, b) => {
      if (a.pending !== b.pending) return a.pending ? 1 : -1;
      if (a.metricPending !== b.metricPending) return a.metricPending ? 1 : -1;
      const left = metricValue(a, metric) ?? -1;
      const right = metricValue(b, metric) ?? -1;
      if (right !== left) return right - left;
      if (b.avgViews !== a.avgViews) return b.avgViews - a.avgViews;
      return b.count - a.count;
    })
    .slice(0, limit);
}

export function metricLabel(metric: WinnerMetric): string {
  if (metric === "retention") return "Watch Time / Retention";
  return metric[0].toUpperCase() + metric.slice(1);
}

export function rankedMetricText(item: RankedItem, metric: WinnerMetric): string {
  if (item.pending) return "Pending vidIQ sync";
  if (metric === "retention") {
    if (item.avgRetention != null) return `${item.avgRetention}% retention`;
    if (item.avgWatchTime != null) return `${item.avgWatchTime}s watch time`;
    return "Watch time pending vidIQ sync";
  }
  if (metric === "views") return `${item.avgViews} avg views`;
  if (metric === "likes") return `${item.avgLikes} avg likes`;
  if (metric === "shares") return `${item.avgShares} avg shares`;
  return `${item.avgSaves} avg saves`;
}

export function computeKpis(reels: SourceReel[]): Kpis {
  const variations = reels.flatMap((reel) => reel.variations);
  return {
    sourceReels: reels.length,
    variations: variations.length,
    activeTrial: variations.filter((v) => v.postingStatus === "trial").length,
    mainGrid: variations.filter((v) => v.postingStatus === "main").length,
    linkedin: variations.filter((v) => v.statusLinkedin).length,
    unposted: variations.filter((v) => v.postingStatus === "unposted").length,
  };
}

export function computeInsights(reels: SourceReel[], metric: WinnerMetric = "views"): Insights {
  const variations = reels.flatMap((reel) =>
    reel.variations.map((variation) => ({ reel, variation })),
  );
  const flat = variations.map((item) => item.variation);
  return {
    topHooks: rankGroups(flat, (v) => v.overlayHook, 6, metric),
    topMusic: rankGroups(flat, (v) => v.musicTrack, 6, metric),
    topFormats: rankGroups(flat, (v) => v.format, 8, metric),
    topTopics: rankGroups(flat, (v) => v.topicAngle, 8, metric),
    readyToPromote: variations
      .filter(({ variation }) => variation.statusTrial && !variation.statusMain && variation.mainGridStatus !== "published")
      .sort((a, b) => {
        if (a.variation.metricsPending !== b.variation.metricsPending) {
          return a.variation.metricsPending ? 1 : -1;
        }
        if (b.variation.views !== a.variation.views) {
          return b.variation.views - a.variation.views;
        }
        if (b.variation.winnerScore !== a.variation.winnerScore) {
          return b.variation.winnerScore - a.variation.winnerScore;
        }
        const aTime = a.variation.trialPostedAt ? Date.parse(a.variation.trialPostedAt) : 0;
        const bTime = b.variation.trialPostedAt ? Date.parse(b.variation.trialPostedAt) : 0;
        return bTime - aTime;
      })
      .slice(0, 8)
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
        mainGridRequested: variation.mainGridRequested,
        mainGridStatus: variation.mainGridStatus,
        frameIoSynced: variation.frameIoSynced,
      })),
  };
}
