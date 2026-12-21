export const FORMATS = [
  "Sit-Down Walk Value",
  "Fathom",
  "Miro Split Screen",
  "Zach Format",
  "Ads",
] as const;

export type MainGridStatus = "" | "queued_for_publish" | "published";

export type PostingStatus = "trial" | "main" | "unposted";

export type FormatName = (typeof FORMATS)[number] | string;

export type SourceReel = {
  id: string;
  code: string;
  title: string;
  format: string;
  sourceFile: string;
  coreIdea: string;
  caption: string;
  frameioUrl: string;
  clientName: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  variations: Variation[];
};

export type Variation = {
  id: string;
  reelId: string;
  label: string;
  title: string;
  format: string;
  statusQueue: boolean;
  statusTrial: boolean;
  statusMain: boolean;
  statusLinkedin: boolean;
  postingStatus: PostingStatus;
  trialPostedAt: string | null;
  mainPostedAt: string | null;
  linkedinPostedAt: string | null;
  overlayHook: string;
  caption: string;
  musicTrack: string;
  coreIdea: string;
  speed: string;
  frameioUrl: string;
  instagramUrl: string;
  linkedinUrl: string;
  thumbnailUrl: string;
  hasUploadedThumbnail: boolean;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  reach: number;
  metricsSynced: boolean;
  avgWatchTimeSec: number | null;
  retentionPct: number | null;
  notes: string;
  whyItWorked: string;
  topicAngle: string;
  scheduledAt: string | null;
  sortOrder: number;
  winnerScore: number;
  engagement: number;
  metricsPending: boolean;
  mainGridRequested: boolean;
  mainGridStatus: MainGridStatus;
  mainGridRequestedAt: string | null;
  frameIoSynced: boolean;
  createdAt: string;
  updatedAt: string;
};

export type Kpis = {
  sourceReels: number;
  variations: number;
  activeTrial: number;
  mainGrid: number;
  linkedin: number;
  unposted: number;
};

export type WinnerMetric = "views" | "retention" | "saves" | "shares" | "likes";

export type RankedItem = {
  key: string;
  label: string;
  count: number;
  avgViews: number;
  avgLikes: number;
  avgShares: number;
  avgSaves: number;
  avgWatchTime: number | null;
  avgEngagement: number;
  avgRetention: number | null;
  avgScore: number;
  pending: boolean;
  metricPending: boolean;
};

export type PromoteCandidate = {
  variationId: string;
  reelId: string;
  reelTitle: string;
  label: string;
  overlayHook: string;
  format: string;
  views: number;
  winnerScore: number;
  metricsPending: boolean;
  trialPostedAt: string | null;
  mainGridRequested: boolean;
  mainGridStatus: MainGridStatus;
  frameIoSynced: boolean;
};

export type Insights = {
  topHooks: RankedItem[];
  topMusic: RankedItem[];
  topFormats: RankedItem[];
  topTopics: RankedItem[];
  readyToPromote: PromoteCandidate[];
};

export type MainGridQueueItem = {
  variationId: string;
  reelId: string;
  reelTitle: string;
  label: string;
  format: string;
  overlayHook: string;
  mainGridRequested: boolean;
  mainGridStatus: MainGridStatus;
  mainGridRequestedAt: string | null;
  instagramUrl: string;
  frameIoSynced: boolean;
  views: number;
};

export type DashboardPayload = {
  reels: SourceReel[];
  kpis: Kpis;
  insights: Insights;
};

export type ViewerInfo = {
  name: string;
  email: string;
  kind: "person" | "key";
  simulated: boolean;
};
