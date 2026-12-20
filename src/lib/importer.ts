import { sql } from "./db";
import { createReel, createVariation, updateReel, updateVariation } from "./mutations";
import { getReel, getVariation, listDashboard, readyDb } from "./queries";
import { reelIdFor, variationIdFor } from "./seed";
import type { DashboardPayload, SourceReel } from "./types";
import { isRecord } from "./validate";

function asList(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isRecord).slice(0, 400);
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function parentName(item: Record<string, unknown>): string {
  return (
    text(item.parentReel) ||
    text(item.parent) ||
    text(item.sourceReel) ||
    text(item.reel) ||
    text(item.reelCode) ||
    text(item.reelId)
  );
}

function variationLabel(item: Record<string, unknown>): string {
  return text(item.label) || text(item.name) || text(item.filename) || text(item.title) || "Variation";
}

function inferFormat(parent: string, item: Record<string, unknown>): string {
  const explicit = text(item.format);
  if (explicit) return explicit;
  if (/^fathom\b/i.test(parent)) return "Fathom";
  if (/\bdji\b/i.test(parent) || /\bdji\b/i.test(text(item.filename))) return "Sit-Down Walk Value";
  return "Sit-Down Walk Value";
}

async function findReel(parent: string): Promise<SourceReel | null> {
  if (!parent) return null;
  const slug = reelIdFor(parent);
  const rows = await sql<{ id: string }>(
    `select id from source_reels
     where id = $1 or id = $2 or lower(code) = lower($3) or lower(title) = lower($3)
     limit 1`,
    [parent, slug, parent],
  );
  if (!rows[0]) return null;
  return getReel(rows[0].id);
}

async function ensureParent(parent: string, item: Record<string, unknown>): Promise<SourceReel> {
  const existing = await findReel(parent);
  if (existing) return existing;
  return createReel({
    id: reelIdFor(parent),
    code: parent,
    title: parent,
    format: inferFormat(parent, item),
    sourceFile: text(item.sourceFile) || text(item.filename),
    frameioUrl: text(item.frameioUrl) || text(item.frameIoUrl) || text(item.frameIoFolderUrl),
    variations: [],
  });
}

async function findVariation(reel: SourceReel, item: Record<string, unknown>): Promise<string | null> {
  const id = text(item.id);
  if (id && (await getVariation(id))) return id;
  const label = variationLabel(item);
  const catalogId = variationIdFor(reel.code, label);
  if (await getVariation(catalogId)) return catalogId;
  const match = reel.variations.find((variation) => variation.label.toLowerCase() === label.toLowerCase());
  return match?.id ?? null;
}

async function upsertFrameAsset(item: Record<string, unknown>): Promise<boolean> {
  const parent = parentName(item);
  if (!parent) return false;
  const reel = await ensureParent(parent, item);
  const existingId = await findVariation(reel, item);
  const body = {
    ...item,
    label: variationLabel(item),
    frameioUrl: text(item.frameioUrl) || text(item.frameIoUrl) || reel.frameioUrl,
  };
  if (existingId) await updateVariation(existingId, body);
  else await createVariation(reel.id, body);
  return true;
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
      continue;
    }
    if (await upsertFrameAsset(variation)) variationCount += 1;
  }

  const frameAssets = [
    ...asList(body.assets),
    ...asList(body.uploads),
    ...asList(body.frameio),
    ...asList(body.frameIo),
  ];
  for (const asset of frameAssets) {
    if (await upsertFrameAsset(asset)) variationCount += 1;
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
