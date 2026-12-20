import { safeHttpUrl } from "./urls";

const MAX_TEXT = 4000;
const MAX_SHORT = 500;

export function asString(value: unknown, max = MAX_TEXT): string | undefined {
  if (value === undefined) return undefined;
  if (value === null) return "";
  if (typeof value !== "string") return undefined;
  return value.slice(0, max);
}

export function asShort(value: unknown): string | undefined {
  return asString(value, MAX_SHORT);
}

export function asBool(value: unknown): boolean | undefined {
  if (value === undefined) return undefined;
  if (typeof value === "boolean") return value;
  return undefined;
}

export function asInt(value: unknown, min = 0, max = 1_000_000_000): number | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return 0;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return undefined;
  return Math.min(max, Math.max(min, Math.round(n)));
}

export function asNullableNumber(value: unknown, min: number, max: number): number | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return undefined;
  return Math.min(max, Math.max(min, n));
}

export function asTimestamp(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (typeof value !== "string") return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toISOString();
}

export function asUrl(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  if (value === null) return "";
  if (typeof value !== "string") return undefined;
  if (value.trim() === "") return "";
  const safe = safeHttpUrl(value);
  return safe || undefined;
}

export async function readJson(request: Request, maxBytes = 1_500_000): Promise<unknown> {
  const length = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(length) && length > maxBytes) {
    throw new Error("payload_too_large");
  }
  const text = await request.text();
  if (text.length > maxBytes) throw new Error("payload_too_large");
  if (!text.trim()) return {};
  return JSON.parse(text) as unknown;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
