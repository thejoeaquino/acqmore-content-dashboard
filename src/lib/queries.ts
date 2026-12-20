import { sql } from "./db";
import { computeInsights, computeKpis } from "./insights";
import { mapReel, mapVariation, VARIATION_SELECT, type ReelRow, type VariationRow } from "./map";
import { ensureSeed } from "./seed";
import type { DashboardPayload, MainGridQueueItem, SourceReel, Variation } from "./types";

let ready: Promise<void> | null = null;

export async function readyDb(): Promise<void> {
  ready ??= ensureSeed().catch((error: unknown) => {
    ready = null;
    throw error;
  });
  await ready;
}

export async function listDashboard(): Promise<DashboardPayload> {
  await readyDb();
  const reelRows = await sql<ReelRow>(
    `select id, code, title, format, source_file, core_idea, caption, frameio_url, client_name, notes, created_at, updated_at
     from source_reels
     order by
       case when code like 'Reel %' then 0 when code like 'Fathom %' then 1 when code like 'Ad %' then 2 else 3 end,
       case when code ~ '[0-9]+' then substring(code from '[0-9]+')::int else 1000 end,
       code`,
  );
  const variationRows = await sql<VariationRow>(
    `select ${VARIATION_SELECT} from variations order by sort_order, label`,
  );
  const byReel = new Map<string, Variation[]>();
  for (const row of variationRows) {
    const list = byReel.get(row.reel_id) ?? [];
    list.push(mapVariation(row));
    byReel.set(row.reel_id, list);
  }
  const reels = reelRows.map((row) => mapReel(row, byReel.get(row.id) ?? []));
  return { reels, kpis: computeKpis(reels), insights: computeInsights(reels) };
}

export async function getReel(id: string): Promise<SourceReel | null> {
  await readyDb();
  const reelRows = await sql<ReelRow>(
    `select id, code, title, format, source_file, core_idea, caption, frameio_url, client_name, notes, created_at, updated_at
     from source_reels where id = $1`,
    [id],
  );
  if (!reelRows[0]) return null;
  const variationRows = await sql<VariationRow>(
    `select ${VARIATION_SELECT} from variations where reel_id = $1 order by sort_order, label`,
    [id],
  );
  return mapReel(reelRows[0], variationRows.map(mapVariation));
}

export async function getVariation(id: string): Promise<Variation | null> {
  await readyDb();
  const rows = await sql<VariationRow>(`select ${VARIATION_SELECT} from variations where id = $1`, [id]);
  return rows[0] ? mapVariation(rows[0]) : null;
}

export async function listMainGridQueue(): Promise<MainGridQueueItem[]> {
  await readyDb();
  const rows = await sql<VariationRow & { reel_title: string; reel_code: string }>(
    `select v.id, v.reel_id, v.label, v.title, v.format,
            v.status_queue, v.status_trial, v.status_main, v.status_linkedin,
            v.trial_posted_at, v.main_posted_at, v.linkedin_posted_at,
            v.overlay_hook, v.caption, v.music_track, v.core_idea, v.speed,
            v.frameio_url, v.instagram_url, v.linkedin_url, v.thumbnail_url, v.thumbnail_mime,
            (v.thumbnail_bytes is not null) as has_thumbnail,
            v.views, v.likes, v.comments, v.shares, v.saves, v.reach, v.metrics_synced,
            v.avg_watch_time_sec, v.retention_pct, v.notes, v.why_it_worked, v.topic_angle, v.scheduled_at, v.sort_order,
            v.main_grid_requested, v.main_grid_status, v.main_grid_requested_at, v.frame_io_synced,
            v.created_at, v.updated_at,
            r.title as reel_title, r.code as reel_code
     from variations v
     join source_reels r on r.id = v.reel_id
     where v.main_grid_status = 'queued_for_publish'
     order by v.main_grid_requested_at desc nulls last, r.code, v.sort_order`,
  );
  return rows.map((row) => {
    const variation = mapVariation(row);
    return {
      variationId: variation.id,
      reelId: variation.reelId,
      reelTitle: row.reel_title,
      label: variation.label,
      format: variation.format,
      overlayHook: variation.overlayHook,
      mainGridRequested: variation.mainGridRequested,
      mainGridStatus: variation.mainGridStatus,
      mainGridRequestedAt: variation.mainGridRequestedAt,
      instagramUrl: variation.instagramUrl,
      frameIoSynced: variation.frameIoSynced,
      views: variation.views,
    };
  });
}
