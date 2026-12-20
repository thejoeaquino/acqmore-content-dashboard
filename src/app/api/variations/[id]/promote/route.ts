import { json, requireViewer } from "@/lib/auth";
import { promoteVariation } from "@/lib/mutations";
import { isRecord, readJson } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const { id } = await context.params;
  try {
    const body = await readJson(request).catch(() => ({}));
    const postedAt = isRecord(body) && typeof body.postedAt === "string" ? body.postedAt : null;
    const variation = await promoteVariation(id, postedAt);
    if (!variation) return json({ error: "Variation not found" }, 404);
    return json({
      variation,
      mainGridRequested: variation.mainGridRequested,
      mainGridStatus: variation.mainGridStatus,
      mainGridRequestedAt: variation.mainGridRequestedAt,
    });
  } catch (error) {
    console.error("POST promote failed", error instanceof Error ? error.message : "error");
    return json({ error: "Could not queue variation for Main Grid" }, 500);
  }
}
