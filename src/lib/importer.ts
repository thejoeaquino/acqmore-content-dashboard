import { sql } from "./db";
import { createReel, createVariation, updateReel, updateVariation } from "./mutations";
import { getReel, getVariation, listDashboard, readyDb } from "./queries";
import type { DashboardPayload } from "./types";
import { isRecord } from "./validate";

function asList(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isRecord).slice(0, 400);
}

export async function importPayload(body: unknown): Promise<DashboardPayload & { imported: { reels: number; variations: number } }> {
  await readyDb();
  if (!isRecord(body)) throw new Error("invalid_payload");

  let reelCount = 0;
  let variationCount = 0;

  const reels = asList(body.reels);
  for (const reel of reels) {
    const id = typeof reel.id === "string" ? reel.id.trim() : "";
    if (id && (await getReel(id))) {
      await updateReel(id, reel);
      reelCount += 1;
      for (const variation of asList(reel.variations)) {
        const variationId = typeof variation.id === "string" ? variation.id.trim() : "";
        if (variationId && (await getVariation(variationId))) {
          await updateVariation(variationId, variation);
        } else {
          await createVariation(id, variation);
        }
        variationCount += 1;
      }
    } else {
      const created = await createReel(reel);
      reelCount += 1;
      variationCount += created.variations.length;
    }
  }

  for (const variation of asList(body.variations)) {
    const variationId = typeof variation.id === "string" ? variation.id.trim() : "";
    if (variationId && (await getVariation(variationId))) {
      await updateVariation(variationId, variation);
      variationCount += 1;
      continue;
    }
    const reelId = typeof variation.reelId === "string" ? variation.reelId.trim() : "";
    if (reelId && (await getReel(reelId))) {
      await createVariation(reelId, variation);
      variationCount += 1;
    }
  }

  const dashboard = await listDashboard();
  return { ...dashboard, imported: { reels: reelCount, variations: variationCount } };
}

export async function exportPayload(): Promise<DashboardPayload & { exportedAt: string; account: string }> {
  const dashboard = await listDashboard();
  return {
    ...dashboard,
    exportedAt: new Date().toISOString(),
    account: "@thejoeaquino",
  };
}

export async function reelExists(id: string): Promise<boolean> {
  const rows = await sql<{ id: string }>("select id from source_reels where id = $1", [id]);
  return rows.length > 0;
}
