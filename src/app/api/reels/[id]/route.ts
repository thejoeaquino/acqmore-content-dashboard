import { json, requireViewer } from "@/lib/auth";
import { deleteReel, updateReel } from "@/lib/mutations";
import { getReel } from "@/lib/queries";
import { isRecord, readJson } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const { id } = await context.params;
  const reel = await getReel(id);
  if (!reel) return json({ error: "Reel not found" }, 404);
  return json({ reel });
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const { id } = await context.params;
  try {
    const body = await readJson(request);
    if (!isRecord(body)) return json({ error: "Expected a JSON object" }, 400);
    const reel = await updateReel(id, body);
    if (!reel) return json({ error: "Reel not found" }, 404);
    return json({ reel });
  } catch (error) {
    const message = error instanceof Error ? error.message : "error";
    if (message === "payload_too_large") return json({ error: "Payload too large" }, 413);
    console.error("PUT /api/reels/:id failed", message);
    return json({ error: "Could not update reel" }, 500);
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const { id } = await context.params;
  const ok = await deleteReel(id);
  if (!ok) return json({ error: "Reel not found" }, 404);
  return json({ ok: true });
}
