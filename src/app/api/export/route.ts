import { json, requireViewer } from "@/lib/auth";
import { exportPayload } from "@/lib/importer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  try {
    return json(await exportPayload());
  } catch (error) {
    console.error("GET /api/export failed", error instanceof Error ? error.message : "error");
    return json({ error: "Could not export data" }, 500);
  }
}
