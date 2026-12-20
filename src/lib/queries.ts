import { sql } from "./db";
import { computeInsights, computeKpis } from "./insights";
import { mapReel, mapVariation, VARIATION_SELECT, type ReelRow, type VariationRow } from "./map";
import { ensureSeed } from "./seed";
import type { DashboardPayload, SourceReel, Variation } from "./types";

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
       case when code ~ '^[0-9]+$' then code::int else 1000 end,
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
