import { json, requireViewer } from "@/lib/auth";
import { importPayload } from "@/lib/importer";
import { readJson } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  try {
    const body = await readJson(request, 2_000_000);
    const result = await importPayload(body);
    return json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "error";
    if (message === "payload_too_large") return json({ error: "Payload too large" }, 413);
    if (message === "invalid_payload") return json({ error: "Expected a JSON object with reels or variations" }, 400);
    console.error("POST /api/import failed", message);
    return json({ error: "Could not import data" }, 500);
  }
}
