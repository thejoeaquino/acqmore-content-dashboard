import { json, requireViewer } from "@/lib/auth";
import { completeMainGrid } from "@/lib/mutations";
import { isRecord, readJson } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const { id } = await context.params;
  try {
    const body = await readJson(request).catch(() => ({}));
    const payload = isRecord(body) ? body : {};
    const variation = await completeMainGrid(id, {
      instagramUrl: typeof payload.instagramUrl === "string" ? payload.instagramUrl : undefined,
      frameIoSynced: payload.frameIoSynced === false ? false : true,
      postedAt: typeof payload.postedAt === "string" ? payload.postedAt : null,
    });
    if (!variation) return json({ error: "Variation not found" }, 404);
    return json({ variation });
  } catch (error) {
    console.error("POST main-grid-complete failed", error instanceof Error ? error.message : "error");
    return json({ error: "Could not mark Main Grid post complete" }, 500);
  }
}
