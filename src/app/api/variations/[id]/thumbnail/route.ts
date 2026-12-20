import { json, requireViewer } from "@/lib/auth";
import { readThumbnail, saveThumbnail } from "@/lib/mutations";
import { isRecord, readJson } from "@/lib/validate";

export const dynamic = "force-dynamic";

const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const MAX_BYTES = 1_200_000;

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const { id } = await context.params;
  const thumb = await readThumbnail(id);
  if (!thumb) return json({ error: "Thumbnail not found" }, 404);
  return new Response(new Uint8Array(thumb.bytes), {
    headers: {
      "content-type": thumb.mime,
      "cache-control": "private, no-store",
    },
  });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const { id } = await context.params;
  try {
    const body = await readJson(request, 1_800_000);
    if (!isRecord(body) || typeof body.dataUrl !== "string") {
      return json({ error: "Expected dataUrl" }, 400);
    }
    const match = /^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/.exec(body.dataUrl);
    if (!match) return json({ error: "Upload a JPEG, PNG, WebP, or GIF image" }, 400);
    const mime = match[1];
    if (!ALLOWED.has(mime)) return json({ error: "Unsupported image type" }, 400);
    const bytes = Buffer.from(match[2].replace(/\s/g, ""), "base64");
    if (bytes.length === 0 || bytes.length > MAX_BYTES) {
      return json({ error: "Image must be under 1.2 MB" }, 413);
    }
    const variation = await saveThumbnail(id, bytes, mime);
    if (!variation) return json({ error: "Variation not found" }, 404);
    return json({ variation });
  } catch (error) {
    const message = error instanceof Error ? error.message : "error";
    if (message === "payload_too_large") return json({ error: "Payload too large" }, 413);
    console.error("POST thumbnail failed", message);
    return json({ error: "Could not save thumbnail" }, 500);
  }
}
