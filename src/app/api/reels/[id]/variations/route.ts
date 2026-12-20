import { json, requireViewer } from "@/lib/auth";
import { createVariation } from "@/lib/mutations";
import { isRecord, readJson } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const { id } = await context.params;
  try {
    const body = await readJson(request);
    if (!isRecord(body)) return json({ error: "Expected a JSON object" }, 400);
    const variation = await createVariation(id, body);
    return json({ variation }, 201);
  } catch (error) {
    const message = error instanceof Error ? error.message : "error";
    if (message === "payload_too_large") return json({ error: "Payload too large" }, 413);
    if (message === "reel_not_found") return json({ error: "Reel not found" }, 404);
    console.error("POST /api/reels/:id/variations failed", message);
    return json({ error: "Could not create variation" }, 500);
  }
}
