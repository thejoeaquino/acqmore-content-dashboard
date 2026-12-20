import catalog from "../data/reels_master.json";
import { sql } from "./db";
import { flagsFromPostingStatus, postingStatusFromCatalog } from "./status";
import { classifyTopic } from "./topics";

const CATALOG_VERSION = "2026-12-20-catalog-v2";
const TOPICS_VERSION = "2026-12-20-topics-v2";
const POSTING_STATUS_VERSION = "2026-12-20-posting-status-v1";

type CatalogMetrics = {
  views?: number | null;
  likes?: number | null;
  comments?: number | null;
  shares?: number | null;
  saves?: number | null;
  reach?: number | null;
};

type CatalogVariation = {
  label: string;
  overlayHook?: string | null;
  caption?: string | null;
  plannedCaption?: string | null;
  musicTrack?: string | null;
  statuses?: string[];
  postedAt?: string | null;
  instagramUrl?: string | null;
  frameIoUrl?: string | null;
  thumbnailFile?: string | null;
  metrics?: CatalogMetrics | null;
  notes?: string | null;
  filename?: string | null;
  vidiqUnpublished?: Array<{ state?: string; plannedFor?: string | null }>;
};

type CatalogReel = {
  id: string;
  reelNumber?: number;
  title: string;
  format: string;
  sourceFile?: string | null;
  sourceClipName?: string | null;
  coreIdea?: string | null;
  defaultCaption?: string | null;
  thumbnailFile?: string | null;
  frameIoFolderUrl?: string | null;
  variations: CatalogVariation[];
};

const PRESERVE_MAIN_GRID: Array<{ reelId: string; label: string }> = [
  { reelId: "Reel 43", label: "V5 Final Copy" },
  { reelId: "Reel 44", label: "V5 Final Copy" },
  { reelId: "Reel 49", label: "V3 Final Copy" },
  { reelId: "Fathom 26", label: "With Music" },
];

function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function reelIdFor(catalogId: string): string {
  return slug(catalogId);
}

export function variationIdFor(catalogId: string, label: string): string {
  return `var-${slug(catalogId)}-${slug(label)}`;
}

function thumbUrl(file: string | null | undefined): string {
  if (!file) return "";
  const name = file.replace(/^thumbs\//, "");
  return name ? `/thumbs/${name}` : "";
}

function metricNumber(value: number | null | undefined): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function metricsSynced(metrics: CatalogMetrics | null | undefined): boolean {
  if (!metrics) return false;
  return [metrics.views, metrics.likes, metrics.comments, metrics.shares, metrics.saves, metrics.reach].some(
    (value) => typeof value === "number",
  );
}

function sourceLabel(reel: CatalogReel): string {
  if (reel.sourceClipName) return reel.sourceClipName;
  const path = reel.sourceFile ?? "";
  const parts = path.split("/");
  return parts[parts.length - 1] || "";
}

async function catalogLoaded(): Promise<boolean> {
  const rows = await sql<{ value: string }>("select value from catalog_meta where key = $1", ["version"]);
  return rows[0]?.value === CATALOG_VERSION;
}

export async function ensureSeed(): Promise<void> {
  await sql(`create table if not exists catalog_meta (key text primary key, value text not null)`);
  if (await catalogLoaded()) {
    await preserveMainGrid();
    await refreshTopics();
    await syncPostingStatuses();
    return;
  }

  await sql("delete from source_reels");

  const reels = (catalog as { reels: CatalogReel[] }).reels;
  for (const reel of reels) {
    const id = reelIdFor(reel.id);
    await sql(
      `insert into source_reels
        (id, code, title, format, source_file, core_idea, caption, frameio_url, client_name, notes)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [
        id,
        reel.id,
        reel.title,
        reel.format,
        sourceLabel(reel),
        reel.coreIdea ?? "",
        reel.defaultCaption ?? "",
        reel.frameIoFolderUrl ?? "",
        "",
        "",
      ],
    );

    let sort = 0;
    for (const variation of reel.variations) {
      sort += 1;
      const posting = postingStatusFromCatalog(variation.statuses);
      const flags = flagsFromPostingStatus(posting);
      const trial = flags.statusTrial;
      const main = flags.statusMain;
      const linkedin = (variation.statuses ?? []).includes("LinkedIn");
      const queue = flags.statusQueue && !linkedin;
      const synced = metricsSynced(variation.metrics);
      const postedAt = variation.postedAt ?? null;
      const scheduledAt =
        variation.vidiqUnpublished?.find((item) => item.state === "scheduled" && item.plannedFor)?.plannedFor ?? null;
      const topic = classifyTopic(
        [reel.title, reel.coreIdea, variation.overlayHook],
        [variation.caption || variation.plannedCaption || reel.defaultCaption],
      );
      await sql(
        `insert into variations (
           id, reel_id, label, title, format, status_queue, status_trial, status_main, status_linkedin,
           trial_posted_at, main_posted_at, overlay_hook, caption, music_track, core_idea, speed,
           frameio_url, instagram_url, thumbnail_url, views, likes, comments, shares, saves, reach,
           metrics_synced, notes, sort_order, main_grid_requested, main_grid_status, frame_io_synced,
           why_it_worked, topic_angle, scheduled_at
         ) values (
           $1,$2,$3,$4,$5,$6,$7,$8,$9,
           $10,$11,$12,$13,$14,$15,'',
           $16,$17,$18,$19,$20,$21,$22,$23,$24,
           $25,$26,$27,$28,$29,false,
           '',$30,$31
         )`,
        [
          variationIdFor(reel.id, variation.label),
          id,
          variation.label,
          `${reel.id} ${variation.label}`,
          reel.format,
          queue,
          trial,
          main,
          linkedin,
          trial ? postedAt : null,
          main ? postedAt : null,
          variation.overlayHook ?? "",
          variation.caption || variation.plannedCaption || reel.defaultCaption || "",
          variation.musicTrack ?? "",
          reel.coreIdea ?? "",
          variation.frameIoUrl || reel.frameIoFolderUrl || "",
          variation.instagramUrl ?? "",
          thumbUrl(variation.thumbnailFile || reel.thumbnailFile),
          metricNumber(variation.metrics?.views),
          metricNumber(variation.metrics?.likes),
          metricNumber(variation.metrics?.comments),
          metricNumber(variation.metrics?.shares),
          metricNumber(variation.metrics?.saves),
          metricNumber(variation.metrics?.reach),
          synced,
          variation.notes ?? "",
          sort,
          main,
          main ? "published" : "",
          topic,
          scheduledAt,
        ],
      );
    }
  }

  await preserveMainGrid();
  await sql(
    `insert into catalog_meta (key, value) values ($1, $2)
     on conflict (key) do update set value = excluded.value`,
    ["version", CATALOG_VERSION],
  );
  await refreshTopics();
  await sql(
    `insert into catalog_meta (key, value) values ($1, $2)
     on conflict (key) do update set value = excluded.value`,
    ["posting_status_version", POSTING_STATUS_VERSION],
  );
}

async function syncPostingStatuses(): Promise<void> {
  const current = await sql<{ value: string }>("select value from catalog_meta where key = $1", ["posting_status_version"]);
  if (current[0]?.value === POSTING_STATUS_VERSION) return;
  const reels = (catalog as { reels: CatalogReel[] }).reels;
  for (const reel of reels) {
    for (const variation of reel.variations) {
      const flags = flagsFromPostingStatus(postingStatusFromCatalog(variation.statuses));
      await sql(
        `update variations set
           status_trial = $2,
           status_main = $3,
           status_queue = $4,
           updated_at = now()
         where id = $1`,
        [variationIdFor(reel.id, variation.label), flags.statusTrial, flags.statusMain, flags.statusQueue],
      );
    }
  }
  await preserveMainGrid();
  await sql(
    `insert into catalog_meta (key, value) values ($1, $2)
     on conflict (key) do update set value = excluded.value`,
    ["posting_status_version", POSTING_STATUS_VERSION],
  );
}

async function refreshTopics(): Promise<void> {
  const current = await sql<{ value: string }>("select value from catalog_meta where key = $1", ["topics_version"]);
  if (current[0]?.value === TOPICS_VERSION) return;
  const rows = await sql<{
    id: string;
    reel_title: string;
    reel_idea: string;
    overlay_hook: string;
    caption: string;
    core_idea: string;
  }>(
    `select v.id, r.title as reel_title, r.core_idea as reel_idea, v.overlay_hook, v.caption, v.core_idea
     from variations v
     join source_reels r on r.id = v.reel_id`,
  );
  for (const row of rows) {
    const topic = classifyTopic(
      [row.reel_title, row.reel_idea, row.core_idea, row.overlay_hook],
      [row.caption],
    );
    await sql(`update variations set topic_angle = $2 where id = $1`, [row.id, topic]);
  }
  await sql(
    `insert into catalog_meta (key, value) values ($1, $2)
     on conflict (key) do update set value = excluded.value`,
    ["topics_version", TOPICS_VERSION],
  );
}

async function preserveMainGrid(): Promise<void> {
  for (const item of PRESERVE_MAIN_GRID) {
    const id = variationIdFor(item.reelId, item.label);
    await sql(
      `update variations set
         status_main = true,
         status_queue = false,
         main_grid_requested = true,
         main_grid_status = case when main_grid_status = 'queued_for_publish' then main_grid_status else 'published' end,
         main_posted_at = coalesce(main_posted_at, trial_posted_at, now()),
         updated_at = now()
       where id = $1`,
      [id],
    );
  }
}
