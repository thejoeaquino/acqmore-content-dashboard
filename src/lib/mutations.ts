import { sql } from "./db";
import { newId } from "./ids";
import { getReel, getVariation, readyDb } from "./queries";
import { flagsFromPostingStatus, postingStatusFromBody } from "./status";
import { classifyTopic } from "./topics";
import type { SourceReel, Variation } from "./types";
import { safeHttpUrl } from "./urls";
import {
  asBool,
  asInt,
  asNullableNumber,
  asShort,
  asString,
  asTimestamp,
  asUrl,
  isRecord,
} from "./validate";

function queueFromStatuses(trial: boolean, main: boolean, linkedin: boolean, queue?: boolean): boolean {
  if (trial || main || linkedin) return false;
  return queue ?? true;
}

export async function createReel(body: Record<string, unknown>): Promise<SourceReel> {
  await readyDb();
  const code = asShort(body.code)?.trim() || asShort(body.title)?.trim();
  if (!code) throw new Error("code_required");
  const id = asShort(body.id)?.trim() || newId("reel");
  const title = asShort(body.title)?.trim() || (code.toLowerCase().startsWith("fathom") ? code : `Reel ${code}`);
  const format = asShort(body.format)?.trim() || "Sit-Down Walk Value";
  await sql(
    `insert into source_reels
      (id, code, title, format, source_file, core_idea, caption, frameio_url, client_name, notes)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [
      id,
      code,
      title,
      format,
      asShort(body.sourceFile) ?? "",
      asString(body.coreIdea) ?? "",
      asString(body.caption) ?? "",
      asUrl(body.frameioUrl) ?? "",
      asShort(body.clientName) ?? "",
      asString(body.notes) ?? "",
    ],
  );
  const variations = Array.isArray(body.variations) ? body.variations : null;
  if (variations == null) {
    await createVariation(id, { label: "V1" });
  } else {
    for (const item of variations.slice(0, 40)) {
      if (isRecord(item)) await createVariation(id, item);
    }
  }
  const reel = await getReel(id);
  if (!reel) throw new Error("create_failed");
  return reel;
}

export async function updateReel(id: string, body: Record<string, unknown>): Promise<SourceReel | null> {
  await readyDb();
  const current = await getReel(id);
  if (!current) return null;
  await sql(
    `update source_reels set
       code = $2, title = $3, format = $4, source_file = $5, core_idea = $6, caption = $7,
       frameio_url = $8, client_name = $9, notes = $10, updated_at = now()
     where id = $1`,
    [
      id,
      asShort(body.code)?.trim() || current.code,
      asShort(body.title)?.trim() || current.title,
      asShort(body.format)?.trim() || current.format,
      asShort(body.sourceFile) ?? current.sourceFile,
      asString(body.coreIdea) ?? current.coreIdea,
      asString(body.caption) ?? current.caption,
      body.frameioUrl === undefined ? current.frameioUrl : (asUrl(body.frameioUrl) ?? ""),
      asShort(body.clientName) ?? current.clientName,
      asString(body.notes) ?? current.notes,
    ],
  );
  return getReel(id);
}

export async function deleteReel(id: string): Promise<boolean> {
  await readyDb();
  const rows = await sql<{ id: string }>("delete from source_reels where id = $1 returning id", [id]);
  return rows.length > 0;
}

export async function createVariation(reelId: string, body: Record<string, unknown>): Promise<Variation> {
  await readyDb();
  const reel = await getReel(reelId);
  if (!reel) throw new Error("reel_not_found");
  const id = asShort(body.id)?.trim() || newId("var");
  const label = asShort(body.label)?.trim() || `V${reel.variations.length + 1}`;
  const mapped = postingStatusFromBody(body);
  const mappedFlags = mapped ? flagsFromPostingStatus(mapped) : null;
  const trial = mappedFlags ? mappedFlags.statusTrial : (asBool(body.statusTrial) ?? false);
  const main = mappedFlags ? mappedFlags.statusMain : (asBool(body.statusMain) ?? false);
  const linkedin = asBool(body.statusLinkedin) ?? false;
  const queue = mappedFlags ? mappedFlags.statusQueue && !linkedin : queueFromStatuses(trial, main, linkedin, asBool(body.statusQueue));
  const sortOrder =
    asInt(body.sortOrder, 0, 1000) ??
    (reel.variations.reduce((max, v) => Math.max(max, v.sortOrder), 0) + 1);
  await sql(
    `insert into variations (
       id, reel_id, label, title, format, status_queue, status_trial, status_main, status_linkedin,
       trial_posted_at, main_posted_at, linkedin_posted_at, overlay_hook, caption, music_track, core_idea,
       speed, frameio_url, instagram_url, linkedin_url, thumbnail_url, views, likes, comments, shares, saves,
       avg_watch_time_sec, retention_pct, notes, sort_order, why_it_worked, topic_angle, scheduled_at
     ) values (
       $1,$2,$3,$4,$5,$6,$7,$8,$9,
       $10,$11,$12,$13,$14,$15,$16,
       $17,$18,$19,$20,$21,$22,$23,$24,$25,$26,
       $27,$28,$29,$30,$31,$32,$33
     )`,
    [
      id,
      reelId,
      label,
      asShort(body.title) ?? `${reel.title} ${label}`,
      asShort(body.format)?.trim() || reel.format,
      queue,
      trial,
      main,
      linkedin,
      asTimestamp(body.trialPostedAt) ?? null,
      asTimestamp(body.mainPostedAt) ?? null,
      asTimestamp(body.linkedinPostedAt) ?? null,
      asString(body.overlayHook) ?? "",
      asString(body.caption) ?? reel.caption,
      asShort(body.musicTrack) ?? "",
      asString(body.coreIdea) ?? reel.coreIdea,
      asShort(body.speed) ?? "",
      asUrl(body.frameioUrl) ?? reel.frameioUrl,
      asUrl(body.instagramUrl) ?? "",
      asUrl(body.linkedinUrl) ?? "",
      asUrl(body.thumbnailUrl) ?? "",
      asInt(body.views) ?? 0,
      asInt(body.likes) ?? 0,
      asInt(body.comments) ?? 0,
      asInt(body.shares) ?? 0,
      asInt(body.saves) ?? 0,
      asNullableNumber(body.avgWatchTimeSec, 0, 600) ?? null,
      asNullableNumber(body.retentionPct, 0, 100) ?? null,
      asString(body.notes) ?? "",
      sortOrder,
      asString(body.whyItWorked) ?? "",
      asShort(body.topicAngle)?.trim() ||
        classifyTopic(
          [reel.title, reel.coreIdea, asString(body.coreIdea), asString(body.overlayHook)],
          [asString(body.caption) ?? reel.caption],
        ),
      asTimestamp(body.scheduledAt) ?? null,
    ],
  );
  if (mapped === "main") {
    await sql(
      `update variations set main_grid_requested = true, main_grid_status = 'published', updated_at = now() where id = $1`,
      [id],
    );
  }
  const created = await getVariation(id);
  if (!created) throw new Error("create_failed");
  return created;
}

export async function updateVariation(id: string, body: Record<string, unknown>): Promise<Variation | null> {
  await readyDb();
  const current = await getVariation(id);
  if (!current) return null;

  const mapped = postingStatusFromBody(body);
  const mappedFlags = mapped ? flagsFromPostingStatus(mapped) : null;
  const trial = mappedFlags ? mappedFlags.statusTrial : (asBool(body.statusTrial) ?? current.statusTrial);
  const main = mappedFlags ? mappedFlags.statusMain : (asBool(body.statusMain) ?? current.statusMain);
  const linkedin = asBool(body.statusLinkedin) ?? current.statusLinkedin;
  const queue = mappedFlags
    ? mappedFlags.statusQueue && !linkedin
    : queueFromStatuses(trial, main, linkedin, asBool(body.statusQueue) ?? current.statusQueue);

  let trialPostedAt = body.trialPostedAt === undefined ? current.trialPostedAt : (asTimestamp(body.trialPostedAt) ?? null);
  let mainPostedAt = body.mainPostedAt === undefined ? current.mainPostedAt : (asTimestamp(body.mainPostedAt) ?? null);
  let linkedinPostedAt =
    body.linkedinPostedAt === undefined ? current.linkedinPostedAt : (asTimestamp(body.linkedinPostedAt) ?? null);

  if (trial && !trialPostedAt) trialPostedAt = new Date().toISOString();
  if (main && !mainPostedAt) mainPostedAt = new Date().toISOString();
  if (linkedin && !linkedinPostedAt) linkedinPostedAt = new Date().toISOString();

  if (mapped === "main") {
    await sql(
      `update variations set
         main_grid_requested = true,
         main_grid_status = 'published',
         updated_at = now()
       where id = $1`,
      [id],
    );
  } else if (mapped === "trial" || mapped === "unposted") {
    await sql(
      `update variations set
         main_grid_requested = case when main_grid_status = 'queued_for_publish' then main_grid_requested else false end,
         main_grid_status = case when main_grid_status = 'queued_for_publish' then main_grid_status else '' end,
         updated_at = now()
       where id = $1`,
      [id],
    );
  }

  const thumbnailUrl =
    body.thumbnailUrl === undefined
      ? current.hasUploadedThumbnail
        ? ""
        : current.thumbnailUrl
      : (asUrl(body.thumbnailUrl) ?? "");

  await sql(
    `update variations set
       label = $2, title = $3, format = $4,
       status_queue = $5, status_trial = $6, status_main = $7, status_linkedin = $8,
       trial_posted_at = $9, main_posted_at = $10, linkedin_posted_at = $11,
       overlay_hook = $12, caption = $13, music_track = $14, core_idea = $15, speed = $16,
       frameio_url = $17, instagram_url = $18, linkedin_url = $19, thumbnail_url = $20,
       views = $21, likes = $22, comments = $23, shares = $24, saves = $25,
       avg_watch_time_sec = $26, retention_pct = $27, notes = $28, sort_order = $29,
       why_it_worked = $30, topic_angle = $31, scheduled_at = $32,
       updated_at = now()
     where id = $1`,
    [
      id,
      asShort(body.label)?.trim() || current.label,
      asShort(body.title) ?? current.title,
      asShort(body.format)?.trim() || current.format,
      queue,
      trial,
      main,
      linkedin,
      trialPostedAt,
      mainPostedAt,
      linkedinPostedAt,
      asString(body.overlayHook) ?? current.overlayHook,
      asString(body.caption) ?? current.caption,
      asShort(body.musicTrack) ?? current.musicTrack,
      asString(body.coreIdea) ?? current.coreIdea,
      asShort(body.speed) ?? current.speed,
      body.frameioUrl === undefined ? current.frameioUrl : (asUrl(body.frameioUrl) ?? ""),
      body.instagramUrl === undefined ? current.instagramUrl : (asUrl(body.instagramUrl) ?? ""),
      body.linkedinUrl === undefined ? current.linkedinUrl : (asUrl(body.linkedinUrl) ?? ""),
      thumbnailUrl || (current.hasUploadedThumbnail ? "" : current.thumbnailUrl),
      asInt(body.views) ?? current.views,
      asInt(body.likes) ?? current.likes,
      asInt(body.comments) ?? current.comments,
      asInt(body.shares) ?? current.shares,
      asInt(body.saves) ?? current.saves,
      body.avgWatchTimeSec === undefined ? current.avgWatchTimeSec : (asNullableNumber(body.avgWatchTimeSec, 0, 600) ?? null),
      body.retentionPct === undefined ? current.retentionPct : (asNullableNumber(body.retentionPct, 0, 100) ?? null),
      asString(body.notes) ?? current.notes,
      asInt(body.sortOrder, 0, 1000) ?? current.sortOrder,
      asString(body.whyItWorked) ?? current.whyItWorked,
      asShort(body.topicAngle) ?? current.topicAngle,
      body.scheduledAt === undefined ? current.scheduledAt : (asTimestamp(body.scheduledAt) ?? null),
    ],
  );

  if (typeof body.thumbnailUrl === "string" && safeHttpUrl(body.thumbnailUrl)) {
    await sql(`update variations set thumbnail_bytes = null, thumbnail_mime = '' where id = $1`, [id]);
  }

  return getVariation(id);
}

export async function deleteVariation(id: string): Promise<boolean> {
  await readyDb();
  const rows = await sql<{ id: string }>("delete from variations where id = $1 returning id", [id]);
  return rows.length > 0;
}

export async function promoteVariation(id: string, postedAt?: string | null): Promise<Variation | null> {
  return queueMainGrid(id, postedAt);
}

export async function queueMainGrid(id: string, requestedAt?: string | null): Promise<Variation | null> {
  await readyDb();
  const current = await getVariation(id);
  if (!current) return null;
  if (current.mainGridStatus === "published" || current.statusMain) return current;
  const when = requestedAt ? asTimestamp(requestedAt) : new Date().toISOString();
  await sql(
    `update variations set
       main_grid_requested = true,
       main_grid_status = 'queued_for_publish',
       main_grid_requested_at = coalesce(main_grid_requested_at, $2::timestamptz),
       status_queue = false,
       updated_at = now()
     where id = $1`,
    [id, when ?? new Date().toISOString()],
  );
  return getVariation(id);
}

export async function completeMainGrid(
  id: string,
  input: { instagramUrl?: string; frameIoSynced?: boolean; postedAt?: string | null },
): Promise<Variation | null> {
  await readyDb();
  const current = await getVariation(id);
  if (!current) return null;
  const instagramUrl = input.instagramUrl ? (asUrl(input.instagramUrl) ?? current.instagramUrl) : current.instagramUrl;
  const when = input.postedAt ? asTimestamp(input.postedAt) : new Date().toISOString();
  await sql(
    `update variations set
       status_main = true,
       status_trial = false,
       status_queue = false,
       main_grid_requested = true,
       main_grid_status = 'published',
       frame_io_synced = $2,
       instagram_url = $3,
       main_posted_at = coalesce(main_posted_at, $4::timestamptz),
       updated_at = now()
     where id = $1`,
    [id, input.frameIoSynced !== false, instagramUrl, when ?? new Date().toISOString()],
  );
  return getVariation(id);
}

export async function saveThumbnail(id: string, bytes: Buffer, mime: string): Promise<Variation | null> {
  await readyDb();
  const current = await getVariation(id);
  if (!current) return null;
  await sql(
    `update variations set thumbnail_bytes = $2, thumbnail_mime = $3, thumbnail_url = '', updated_at = now() where id = $1`,
    [id, bytes, mime],
  );
  return getVariation(id);
}

export async function readThumbnail(id: string): Promise<{ bytes: Buffer; mime: string } | null> {
  await readyDb();
  const rows = await sql<{ thumbnail_bytes: Buffer | Uint8Array | null; thumbnail_mime: string }>(
    "select thumbnail_bytes, thumbnail_mime from variations where id = $1",
    [id],
  );
  const row = rows[0];
  if (!row?.thumbnail_bytes) return null;
  const bytes = Buffer.isBuffer(row.thumbnail_bytes) ? row.thumbnail_bytes : Buffer.from(row.thumbnail_bytes);
  return { bytes, mime: row.thumbnail_mime || "image/jpeg" };
}
