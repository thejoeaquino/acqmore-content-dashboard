export const POSTING_STATUSES = ["trial", "main", "unposted"] as const;

export type PostingStatus = (typeof POSTING_STATUSES)[number];

export const POSTING_STATUS_LABELS: Record<PostingStatus, string> = {
  trial: "Trial Reels",
  main: "Main Grid",
  unposted: "Not Posted",
};

export function isPostingStatus(value: unknown): value is PostingStatus {
  return value === "trial" || value === "main" || value === "unposted";
}

export function postingStatusLabel(status: PostingStatus): string {
  return POSTING_STATUS_LABELS[status];
}

export function postingStatusOf(variation: { statusTrial: boolean; statusMain: boolean }): PostingStatus {
  if (variation.statusMain) return "main";
  if (variation.statusTrial) return "trial";
  return "unposted";
}

export function flagsFromPostingStatus(status: PostingStatus): {
  statusTrial: boolean;
  statusMain: boolean;
  statusQueue: boolean;
} {
  if (status === "main") return { statusTrial: false, statusMain: true, statusQueue: false };
  if (status === "trial") return { statusTrial: true, statusMain: false, statusQueue: false };
  return { statusTrial: false, statusMain: false, statusQueue: true };
}

function normalizeStatus(value: string): string {
  return value.trim().toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
}

export function postingStatusFromInternal(value: unknown): PostingStatus | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const normalized = normalizeStatus(value);
  if (normalized === "posted on main grid" || normalized === "main grid") return "main";
  if (
    normalized === "published on trial reels" ||
    normalized === "published on trial reel" ||
    normalized === "trial reel" ||
    normalized === "trial reels"
  ) {
    return "trial";
  }
  if (isPostingStatus(value)) return value;
  return "unposted";
}

export function postingStatusFromBody(body: Record<string, unknown>): PostingStatus | null {
  if (isPostingStatus(body.postingStatus)) return body.postingStatus;
  const internal =
    body.internalStatus ??
    body.internal_status ??
    body["Internal Status"] ??
    body.frameIoStatus ??
    body.frameioStatus;
  return postingStatusFromInternal(internal);
}

export function postingStatusFromCatalog(
  statuses: string[] | undefined,
  postingStatus?: string | null,
): PostingStatus {
  const explicit = postingStatusFromInternal(postingStatus);
  if (explicit) return explicit;
  const list = statuses ?? [];
  if (list.some((status) => postingStatusFromInternal(status) === "main")) return "main";
  if (list.some((status) => postingStatusFromInternal(status) === "trial")) return "trial";
  return "unposted";
}
