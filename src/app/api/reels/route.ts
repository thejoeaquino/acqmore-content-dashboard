import { json, requireViewer } from "@/lib/auth";
import { createReel } from "@/lib/mutations";
import { listDashboard } from "@/lib/queries";
import { isRecord, readJson } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  try {
    return json(await listDashboard());
  } catch (error) {
    console.error("GET /api/reels failed", error instanceof Error ? error.message : "error");
    return json({ error: "Could not load reels" }, 500);
  }
}

export async function POST(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  try {
    const body = await readJson(request);
    if (!isRecord(body)) return json({ error: "Expected a JSON object" }, 400);
    const reel = await createReel(body);
    return json({ reel }, 201);
  } catch (error) {
    const message = error instanceof Error ? error.message : "error";
    if (message === "payload_too_large") return json({ error: "Payload too large" }, 413);
    if (message === "code_required") return json({ error: "A reel code or title is required" }, 400);
    console.error("POST /api/reels failed", message);
    return json({ error: "Could not create reel" }, 500);
  }
}
