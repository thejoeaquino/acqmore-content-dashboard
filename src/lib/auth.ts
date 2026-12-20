import { requireIdentity, type VerifiedIdentity } from "../../cursor/identity";

export async function requireViewer(request: Request): Promise<VerifiedIdentity | Response> {
  return requireIdentity(request);
}

export function json(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: { "cache-control": "private, no-store" },
  });
}

export function viewerLabel(identity: VerifiedIdentity): { name: string; email: string; kind: "person" | "key"; simulated: boolean } {
  return {
    name: identity.name || (identity.kind === "key" ? "API key" : "Signed in"),
    email: identity.email,
    kind: identity.kind,
    simulated: identity.simulated,
  };
}
