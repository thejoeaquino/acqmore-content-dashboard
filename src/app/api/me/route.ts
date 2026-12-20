import { json, requireViewer, viewerLabel } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  return json({ viewer: viewerLabel(identity) });
}
