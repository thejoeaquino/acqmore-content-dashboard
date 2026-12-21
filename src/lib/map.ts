import { withComputed } from "./score";
import { postingStatusOf } from "./status";
import type { SourceReel, Variation } from "./types";

export type ReelRow = {
  id: string;
  code: string;
  title: string;
  format: string;
  source_file: string;
  core_idea: string;
  caption: string;
  frameio_url: string;
  client_name: string;
  notes: string;
  created_at: Date | string;
  updated_at: Date | string;
};

export type VariationRow = {
  id: string;
  reel_id: string;
  label: string;
  title: string;
  format: string;
  status_queue: boolean;
  status_trial: boolean;
  status_main: boolean;
  status_linkedin: boolean;
  trial_posted_at: Date | string | null;
  main_posted_at: Date | string | null;
  linkedin_posted_at: Date | string | null;
  overlay_hook: string;
  caption: string;
  music_track: string;
  core_idea: string;
  speed: string;
  frameio_url: string;
  instagram_url: string;
  linkedin_url: string;
  thumbnail_url: string;
  thumbnail_mime: string;
  has_thumbnail: boolean;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  reach: number;
  metrics_synced: boolean;
  avg_watch_time_sec: string | number | null;
  retention_pct: string | number | null;
  notes: string;
  why_it_worked: string;
  topic_angle: string;
  scheduled_at: Date | string | null;
  sort_order: number;
  main_grid_requested: boolean;
  main_grid_status: string;
  main_grid_requested_at: Date | string | null;
  frame_io_synced: boolean;
  created_at: Date | string;
  updated_at: Date | string;
};

function iso(value: Date | string | null | undefined): string | null {
  if (value == null || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

function num(value: string | number | null | undefined): number | null {
  if (value == null || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

export function mapVariation(row: VariationRow): Variation {
  const thumbnailUrl = row.has_thumbnail
    ? `/api/variations/${encodeURIComponent(row.id)}/thumbnail`
    : row.thumbnail_url;
  return withComputed({
    id: row.id,
    reelId: row.reel_id,
    label: row.label,
    title: row.title,
    format: row.format,
    statusQueue: row.status_queue,
    statusTrial: row.status_trial,
    statusMain: row.status_main,
    statusLinkedin: row.status_linkedin,
    postingStatus: postingStatusOf({ statusTrial: row.status_trial, statusMain: row.status_main }),
    trialPostedAt: iso(row.trial_posted_at),
    mainPostedAt: iso(row.main_posted_at),
    linkedinPostedAt: iso(row.linkedin_posted_at),
    overlayHook: row.overlay_hook,
    caption: row.caption,
    musicTrack: row.music_track,
    coreIdea: row.core_idea,
    speed: row.speed,
    frameioUrl: row.frameio_url,
    instagramUrl: row.instagram_url,
    linkedinUrl: row.linkedin_url,
    thumbnailUrl,
    hasUploadedThumbnail: row.has_thumbnail,
    views: Number(row.views) || 0,
    likes: Number(row.likes) || 0,
    comments: Number(row.comments) || 0,
    shares: Number(row.shares) || 0,
    saves: Number(row.saves) || 0,
    reach: Number(row.reach) || 0,
    metricsSynced: Boolean(row.metrics_synced),
    avgWatchTimeSec: num(row.avg_watch_time_sec),
    retentionPct: num(row.retention_pct),
    notes: row.notes,
    whyItWorked: row.why_it_worked ?? "",
    topicAngle: row.topic_angle ?? "",
    scheduledAt: iso(row.scheduled_at),
    sortOrder: Number(row.sort_order) || 0,
    mainGridRequested: Boolean(row.main_grid_requested),
    mainGridStatus:
      row.main_grid_status === "queued_for_publish" || row.main_grid_status === "published"
        ? row.main_grid_status
        : row.status_main
          ? "published"
          : "",
    mainGridRequestedAt: iso(row.main_grid_requested_at),
    frameIoSynced: Boolean(row.frame_io_synced),
    createdAt: iso(row.created_at) ?? new Date().toISOString(),
    updatedAt: iso(row.updated_at) ?? new Date().toISOString(),
  });
}

export function mapReel(row: ReelRow, variations: Variation[]): SourceReel {
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    format: row.format,
    sourceFile: row.source_file,
    coreIdea: row.core_idea,
    caption: row.caption,
    frameioUrl: row.frameio_url,
    clientName: row.client_name,
    notes: row.notes,
    createdAt: iso(row.created_at) ?? new Date().toISOString(),
    updatedAt: iso(row.updated_at) ?? new Date().toISOString(),
    variations,
  };
}

export const VARIATION_SELECT = `
  id, reel_id, label, title, format,
  status_queue, status_trial, status_main, status_linkedin,
  trial_posted_at, main_posted_at, linkedin_posted_at,
  overlay_hook, caption, music_track, core_idea, speed,
  frameio_url, instagram_url, linkedin_url, thumbnail_url, thumbnail_mime,
  (thumbnail_bytes is not null) as has_thumbnail,
  views, likes, comments, shares, saves, reach, metrics_synced, avg_watch_time_sec, retention_pct,
  notes, why_it_worked, topic_angle, scheduled_at, sort_order, main_grid_requested, main_grid_status, main_grid_requested_at, frame_io_synced,
  created_at, updated_at
`;
