import { json, requireViewer } from "@/lib/auth";
import { deleteVariation, updateVariation } from "@/lib/mutations";
import { getVariation } from "@/lib/queries";
import { isRecord, readJson } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const { id } = await context.params;
  const variation = await getVariation(id);
  if (!variation) return json({ error: "Variation not found" }, 404);
  return json({ variation });
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const { id } = await context.params;
  try {
    const body = await readJson(request);
    if (!isRecord(body)) return json({ error: "Expected a JSON object" }, 400);
    const variation = await updateVariation(id, body);
    if (!variation) return json({ error: "Variation not found" }, 404);
    return json({ variation });
  } catch (error) {
    const message = error instanceof Error ? error.message : "error";
    if (message === "payload_too_large") return json({ error: "Payload too large" }, 413);
    console.error("PUT /api/variations/:id failed", message);
    return json({ error: "Could not update variation" }, 500);
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const { id } = await context.params;
  const ok = await deleteVariation(id);
  if (!ok) return json({ error: "Variation not found" }, 404);
  return json({ ok: true });
}
