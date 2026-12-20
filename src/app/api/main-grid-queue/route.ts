import { json, requireViewer } from "@/lib/auth";
import { listMainGridQueue } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  try {
    const queue = await listMainGridQueue();
    return json({ queue, count: queue.length });
  } catch (error) {
    console.error("GET /api/main-grid-queue failed", error instanceof Error ? error.message : "error");
    return json({ error: "Could not load Main Grid queue" }, 500);
  }
}
