"use client";

import { useEffect, useMemo, useState } from "react";
import { formatNumber, formatPt, fromDatetimeLocal, toDatetimeLocal } from "@/lib/format";
import { FORMATS, type DashboardPayload, type SourceReel, type Variation, type ViewerInfo } from "@/lib/types";
import { isSafeHttpUrl } from "@/lib/urls";

type ViewMode = "grouped" | "table";
type SortKey = "views" | "shares" | "saves" | "retentionPct" | "posted" | "winnerScore" | "label";

const emptyPayload: DashboardPayload = {
  reels: [],
  kpis: { sourceReels: 0, variations: 0, activeTrial: 0, mainGrid: 0, linkedin: 0, unposted: 0 },
  insights: { topHooks: [], topMusic: [], topFormats: [], readyToPromote: [] },
};

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
  });
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
  return data;
}

function postedAt(variation: Variation): string | null {
  return variation.mainPostedAt || variation.trialPostedAt || variation.linkedinPostedAt;
}

export function Dashboard() {
  const [data, setData] = useState<DashboardPayload>(emptyPayload);
  const [viewer, setViewer] = useState<ViewerInfo | null>(null);
  const [view, setView] = useState<ViewMode>("grouped");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [editing, setEditing] = useState<Variation | null>(null);
  const [editingReel, setEditingReel] = useState<SourceReel | null>(null);
  const [addingReel, setAddingReel] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [formatFilter, setFormatFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [musicFilter, setMusicFilter] = useState("all");
  const [sortKey, setSortKey] = useState<SortKey>("winnerScore");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  async function refresh() {
    const [payload, me] = await Promise.all([
      api<DashboardPayload>("/api/reels"),
      api<{ viewer: ViewerInfo }>("/api/me"),
    ]);
    setData(payload);
    setViewer(me.viewer);
  }

  useEffect(() => {
    const stored = window.localStorage.getItem("acqmore-theme");
    if (stored === "light" || stored === "dark") setTheme(stored);
    refresh()
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load dashboard"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem("acqmore-theme", theme);
  }, [theme]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const musicTracks = useMemo(() => {
    return [...new Set(data.reels.flatMap((reel) => reel.variations.map((v) => v.musicTrack).filter(Boolean)))].sort();
  }, [data.reels]);

  const flatRows = useMemo(() => {
    const rows = data.reels.flatMap((reel) => reel.variations.map((variation) => ({ reel, variation })));
    const filtered = rows.filter(({ reel, variation }) => {
      const hay = `${reel.title} ${reel.coreIdea} ${variation.overlayHook} ${variation.caption} ${variation.label}`.toLowerCase();
      if (query && !hay.includes(query.toLowerCase())) return false;
      if (formatFilter !== "all" && (variation.format || reel.format) !== formatFilter) return false;
      if (musicFilter !== "all" && variation.musicTrack !== musicFilter) return false;
      if (statusFilter === "trial" && !variation.statusTrial) return false;
      if (statusFilter === "main" && !variation.statusMain) return false;
      if (statusFilter === "linkedin" && !variation.statusLinkedin) return false;
      if (statusFilter === "unposted" && (variation.statusTrial || variation.statusMain || variation.statusLinkedin)) return false;
      return true;
    });
    return filtered.sort((a, b) => {
      const dir = sortDir === "asc" ? 1 : -1;
      if (sortKey === "label") return a.variation.label.localeCompare(b.variation.label) * dir;
      if (sortKey === "posted") {
        return ((Date.parse(postedAt(a.variation) || "") || 0) - (Date.parse(postedAt(b.variation) || "") || 0)) * dir;
      }
      const left = Number(a.variation[sortKey] ?? 0);
      const right = Number(b.variation[sortKey] ?? 0);
      return (left - right) * dir;
    });
  }, [data.reels, query, formatFilter, statusFilter, musicFilter, sortKey, sortDir]);

  function flash(message: string) {
    setToast(message);
  }

  async function reload(message?: string) {
    await refresh();
    if (message) flash(message);
  }

  async function patchVariation(id: string, body: Record<string, unknown>, message = "Saved") {
    await api(`/api/variations/${id}`, { method: "PUT", body: JSON.stringify(body) });
    await reload(message);
  }

  async function promote(id: string) {
    await api(`/api/variations/${id}/promote`, { method: "POST", body: JSON.stringify({}) });
    await reload("Promoted to Main Grid");
  }

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("desc");
    }
  }

  return (
    <div className="studio">
      <header className="topbar">
        <div className="brand">
          <strong>ACQMORE</strong>
          <h1>Content Performance</h1>
          <span>@thejoeaquino · Trial Reels, Main Grid, LinkedIn</span>
        </div>
        <div className="actions">
          <div className="seg">
            <button className={view === "grouped" ? "active" : ""} onClick={() => setView("grouped")}>Grouped</button>
            <button className={view === "table" ? "active" : ""} onClick={() => setView("table")}>Table</button>
          </div>
          <button className="btn primary" onClick={() => setAddingReel(true)}>+ Add Source Reel</button>
          <button className="btn" onClick={() => setSyncOpen(true)}>JSON Sync</button>
          <button className="btn ghost" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
            {theme === "dark" ? "Light" : "Dark"}
          </button>
          <span className="muted">{viewer ? viewer.name : "Studio"}</span>
        </div>
      </header>

      <main className="wrap">
        {loading ? <p className="muted">Loading the studio…</p> : null}
        {error ? <p className="pending">{error}</p> : null}
        {viewer?.simulated ? (
          <p className="muted">Local preview is using a simulated viewer. The published app uses Grok Bot sign-in.</p>
        ) : null}

        <section className="kpis">
          <Kpi label="Source Reels" value={data.kpis.sourceReels} />
          <Kpi label="Variations" value={data.kpis.variations} />
          <Kpi label="Active Trial Reels" value={data.kpis.activeTrial} />
          <Kpi label="Posted on Main Grid" value={data.kpis.mainGrid} />
          <Kpi label="Posted on LinkedIn" value={data.kpis.linkedin} />
          <Kpi label="Unposted / Queue" value={data.kpis.unposted} />
        </section>

        <section className="winners">
          <WinnerCard title="Top Overlay Hooks" items={data.insights.topHooks} metric="engagement" />
          <WinnerCard title="Top Music Tracks" items={data.insights.topMusic} metric="retention" />
          <WinnerCard title="Top Formats" items={data.insights.topFormats} metric="engagement" />
          <article className="winner">
            <h2>Ready to Promote</h2>
            {data.insights.readyToPromote.length === 0 ? <p className="empty">No Trial Reels waiting on Main Grid.</p> : null}
            <p className="muted" style={{ marginTop: 0 }}>{data.insights.readyToPromote.length} Trial Reel{data.insights.readyToPromote.length === 1 ? "" : "s"} not yet on Main Grid</p>
            {data.insights.readyToPromote.map((item) => (
              <div className="rank" key={item.variationId}>
                <div>
                  <div>{item.reelTitle} · {item.label}</div>
                  <small>{item.overlayHook}</small>
                  <div className="pending">{item.metricsPending ? "Pending vidIQ sync" : `${formatNumber(item.views)} views · score ${item.winnerScore}`}</div>
                </div>
                <button className="btn primary" onClick={() => promote(item.variationId)}>Promote to Main Grid</button>
              </div>
            ))}
          </article>
        </section>

        {view === "grouped" ? (
          <section style={{ display: "grid", gap: 14 }}>
            {data.reels.map((reel) => (
              <article className="reel" key={reel.id}>
                <div className="reel-head">
                  <div>
                    <h3>{reel.title}</h3>
                    <div className="meta">
                      {reel.format}
                      {reel.sourceFile ? ` · ${reel.sourceFile}` : ""}
                      {reel.clientName ? ` · Client: ${reel.clientName}` : ""}
                      <br />
                      {reel.coreIdea}
                      <br />
                      {reel.caption}
                    </div>
                  </div>
                  <div className="row-actions">
                    {isSafeHttpUrl(reel.frameioUrl) ? (
                      <a className="btn" href={reel.frameioUrl} target="_blank" rel="noreferrer">Frame.io</a>
                    ) : null}
                    <button className="btn" onClick={() => setEditingReel(reel)}>Edit Reel</button>
                    <button
                      className="btn"
                      onClick={async () => {
                        if (!window.confirm(`Delete ${reel.title} and all of its variations?`)) return;
                        await api(`/api/reels/${reel.id}`, { method: "DELETE" });
                        await reload("Reel deleted");
                      }}
                    >
                      Delete Reel
                    </button>
                    <button
                      className="btn"
                      onClick={async () => {
                        await api(`/api/reels/${reel.id}/variations`, { method: "POST", body: JSON.stringify({}) });
                        await reload("Variation added");
                      }}
                    >
                      + Add Variation
                    </button>
                  </div>
                </div>
                <div className="cards">
                  {reel.variations.map((variation) => (
                    <VariationCard
                      key={variation.id}
                      reel={reel}
                      variation={variation}
                      onOpen={() => setEditing(variation)}
                      onToggle={async (field) => {
                        await patchVariation(variation.id, { [field]: !variation[field] }, "Status updated");
                      }}
                      onPromote={() => promote(variation.id)}
                    />
                  ))}
                </div>
              </article>
            ))}
          </section>
        ) : (
          <section>
            <div className="filters">
              <input placeholder="Search hook, idea, caption" value={query} onChange={(e) => setQuery(e.target.value)} />
              <select value={formatFilter} onChange={(e) => setFormatFilter(e.target.value)}>
                <option value="all">All formats</option>
                {FORMATS.map((format) => <option key={format}>{format}</option>)}
              </select>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="all">All statuses</option>
                <option value="trial">Trial</option>
                <option value="main">Main Grid</option>
                <option value="linkedin">LinkedIn</option>
                <option value="unposted">Unposted</option>
              </select>
              <select value={musicFilter} onChange={(e) => setMusicFilter(e.target.value)}>
                <option value="all">All music</option>
                {musicTracks.map((track) => <option key={track}>{track}</option>)}
              </select>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th onClick={() => toggleSort("label")}>Variation</th>
                    <th>Format</th>
                    <th>Status</th>
                    <th>Hook</th>
                    <th>Music</th>
                    <th onClick={() => toggleSort("views")}>Views</th>
                    <th onClick={() => toggleSort("shares")}>Shares</th>
                    <th onClick={() => toggleSort("saves")}>Saves</th>
                    <th onClick={() => toggleSort("retentionPct")}>Retention</th>
                    <th onClick={() => toggleSort("winnerScore")}>Score</th>
                    <th onClick={() => toggleSort("posted")}>Posted</th>
                  </tr>
                </thead>
                <tbody>
                  {flatRows.length === 0 ? (
                    <tr><td colSpan={11} className="empty">No variations match these filters.</td></tr>
                  ) : null}
                  {flatRows.map(({ reel, variation }) => (
                    <tr key={variation.id} onClick={() => setEditing(variation)}>
                      <td>{reel.title} · {variation.label}</td>
                      <td>{variation.format || reel.format}</td>
                      <td>{statusLabel(variation)}</td>
                      <td>{variation.overlayHook || "—"}</td>
                      <td>{variation.musicTrack || "—"}</td>
                      <td>{variation.metricsPending ? "Pending" : formatNumber(variation.views)}</td>
                      <td>{variation.metricsPending ? "Pending" : formatNumber(variation.shares)}</td>
                      <td>{variation.metricsPending ? "Pending" : formatNumber(variation.saves)}</td>
                      <td>{variation.retentionPct ? `${variation.retentionPct}%` : "Pending"}</td>
                      <td>{variation.winnerScore}</td>
                      <td>{formatPt(postedAt(variation))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>

      {editing ? (
        <VariationEditor
          variation={editing}
          onClose={() => setEditing(null)}
          onSave={async (body) => {
            await patchVariation(editing.id, body, "Variation saved");
            setEditing(null);
          }}
          onUpload={async (dataUrl) => {
            await api(`/api/variations/${editing.id}/thumbnail`, { method: "POST", body: JSON.stringify({ dataUrl }) });
            await reload("Thumbnail uploaded");
            setEditing(null);
          }}
          onDelete={async () => {
            await api(`/api/variations/${editing.id}`, { method: "DELETE" });
            setEditing(null);
            await reload("Variation deleted");
          }}
        />
      ) : null}

      {editingReel ? (
        <ReelEditor
          reel={editingReel}
          onClose={() => setEditingReel(null)}
          onSave={async (body) => {
            await api(`/api/reels/${editingReel.id}`, { method: "PUT", body: JSON.stringify(body) });
            setEditingReel(null);
            await reload("Reel saved");
          }}
          onDelete={async () => {
            if (!window.confirm(`Delete ${editingReel.title} and all of its variations?`)) return;
            await api(`/api/reels/${editingReel.id}`, { method: "DELETE" });
            setEditingReel(null);
            await reload("Reel deleted");
          }}
        />
      ) : null}

      {addingReel ? (
        <ReelEditor
          onClose={() => setAddingReel(false)}
          onSave={async (body) => {
            await api("/api/reels", { method: "POST", body: JSON.stringify(body) });
            setAddingReel(false);
            await reload("Source Reel added");
          }}
        />
      ) : null}

      {syncOpen ? (
        <SyncModal
          onClose={() => setSyncOpen(false)}
          onImported={async () => {
            setSyncOpen(false);
            await reload("Import complete");
          }}
        />
      ) : null}

      {toast ? <div className="toast">{toast}</div> : null}
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: number }) {
  return (
    <div className="kpi">
      <b>{value}</b>
      <span>{label}</span>
    </div>
  );
}

function WinnerCard({
  title,
  items,
  metric,
}: {
  title: string;
  items: DashboardPayload["insights"]["topHooks"];
  metric: "engagement" | "retention";
}) {
  return (
    <article className="winner">
      <h2>{title}</h2>
      {items.length === 0 ? <p className="empty">Add hooks or music on variations to rank them.</p> : null}
      {items.map((item) => (
        <div className="rank" key={item.key}>
          <div>
            <div>{item.label}</div>
            <small>{item.count} variation{item.count === 1 ? "" : "s"}</small>
          </div>
          <div style={{ textAlign: "right" }}>
            {item.pending ? <div className="pending">Pending vidIQ sync</div> : (
              <>
                <div>{formatNumber(item.avgViews)} avg views</div>
                <small>
                  {metric === "retention"
                    ? item.avgRetention != null ? `${item.avgRetention}% retention` : "Retention pending"
                    : `${item.avgEngagement} avg engagement`}
                </small>
              </>
            )}
          </div>
        </div>
      ))}
    </article>
  );
}

function statusLabel(variation: Variation): string {
  const parts = [];
  if (variation.statusTrial) parts.push("Trial");
  if (variation.statusMain) parts.push("Main Grid");
  if (variation.statusLinkedin) parts.push("LinkedIn");
  return parts.join(" · ") || "Unposted / Queue";
}

function VariationCard({
  reel,
  variation,
  onOpen,
  onToggle,
  onPromote,
}: {
  reel: SourceReel;
  variation: Variation;
  onOpen: () => void;
  onToggle: (field: "statusTrial" | "statusMain" | "statusLinkedin") => void;
  onPromote: () => void;
}) {
  const frame = variation.frameioUrl || reel.frameioUrl;
  return (
    <article className="card">
      <div className="thumb" onClick={onOpen}>
        {variation.thumbnailUrl ? (
          // User-supplied and uploaded thumbnails are served as-is.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={variation.thumbnailUrl} alt="" />
        ) : null}
        <div className="hook">{variation.overlayHook || variation.coreIdea || reel.coreIdea}</div>
        <div className="thumb-links" onClick={(event) => event.stopPropagation()}>
          {isSafeHttpUrl(frame) ? <a href={frame} target="_blank" rel="noreferrer">Frame.io</a> : null}
          {isSafeHttpUrl(variation.instagramUrl) ? <a href={variation.instagramUrl} target="_blank" rel="noreferrer">IG</a> : null}
          {isSafeHttpUrl(variation.linkedinUrl) ? <a href={variation.linkedinUrl} target="_blank" rel="noreferrer">LI</a> : null}
        </div>
      </div>
      <div className="card-body">
        <div className="card-top">
          <strong>{variation.label}</strong>
          <span className="muted">Score {variation.winnerScore}</span>
        </div>
        <div className="pills">
          <button className={`pill ${!variation.statusTrial && !variation.statusMain && !variation.statusLinkedin ? "on queue" : ""}`}>Unposted / Queue</button>
          <button className={`pill ${variation.statusTrial ? "on trial" : ""}`} onClick={() => onToggle("statusTrial")}>Trial Reel</button>
          <button className={`pill ${variation.statusMain ? "on main" : ""}`} onClick={() => onToggle("statusMain")}>Main Grid</button>
          <button className={`pill ${variation.statusLinkedin ? "on linkedin" : ""}`} onClick={() => onToggle("statusLinkedin")}>LinkedIn</button>
        </div>
        <div className="meta">
          {variation.format || reel.format}
          {variation.musicTrack ? ` · ${variation.musicTrack}` : ""}
          {variation.speed ? ` · ${variation.speed}` : ""}
          <br />
          {variation.caption || reel.caption}
        </div>
        {variation.metricsPending ? <div className="pending">Pending vidIQ sync</div> : null}
        <div className="metrics">
          <div><b>{formatNumber(variation.views)}</b><span>Views</span></div>
          <div><b>{formatNumber(variation.likes)}</b><span>Likes</span></div>
          <div><b>{formatNumber(variation.comments)}</b><span>Comments</span></div>
          <div><b>{formatNumber(variation.shares)}</b><span>Shares</span></div>
          <div><b>{formatNumber(variation.saves)}</b><span>Saves</span></div>
          <div><b>{variation.retentionPct != null ? `${variation.retentionPct}%` : "—"}</b><span>Retention</span></div>
        </div>
        <div className="row-actions">
          <button className="btn" onClick={onOpen}>Edit</button>
          {variation.statusTrial && !variation.statusMain ? (
            <button className="btn primary" onClick={onPromote}>Promote to Main Grid</button>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function VariationEditor({
  variation,
  onClose,
  onSave,
  onUpload,
  onDelete,
}: {
  variation: Variation;
  onClose: () => void;
  onSave: (body: Record<string, unknown>) => Promise<void>;
  onUpload: (dataUrl: string) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [form, setForm] = useState(variation);
  const [saving, setSaving] = useState(false);

  function set<K extends keyof Variation>(key: K, value: Variation[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="drawer">
        <div className="reel-head">
          <h3>Edit {variation.label}</h3>
          <button className="btn" onClick={onClose}>Close</button>
        </div>
        <Field label="Title"><input value={form.title} onChange={(e) => set("title", e.target.value)} /></Field>
        <div className="grid-2">
          <Field label="Variation label"><input value={form.label} onChange={(e) => set("label", e.target.value)} /></Field>
          <Field label="Format">
            <select value={form.format} onChange={(e) => set("format", e.target.value)}>
              {FORMATS.map((format) => <option key={format}>{format}</option>)}
            </select>
          </Field>
        </div>
        <div className="pills" style={{ marginBottom: 12 }}>
          <button className={`pill ${form.statusTrial ? "on trial" : ""}`} onClick={() => set("statusTrial", !form.statusTrial)}>Trial Reel</button>
          <button className={`pill ${form.statusMain ? "on main" : ""}`} onClick={() => set("statusMain", !form.statusMain)}>Main Grid</button>
          <button className={`pill ${form.statusLinkedin ? "on linkedin" : ""}`} onClick={() => set("statusLinkedin", !form.statusLinkedin)}>LinkedIn</button>
        </div>
        <div className="grid-2">
          <Field label="Trial posted (PT)"><input type="datetime-local" value={toDatetimeLocal(form.trialPostedAt)} onChange={(e) => set("trialPostedAt", fromDatetimeLocal(e.target.value))} /></Field>
          <Field label="Main Grid posted (PT)"><input type="datetime-local" value={toDatetimeLocal(form.mainPostedAt)} onChange={(e) => set("mainPostedAt", fromDatetimeLocal(e.target.value))} /></Field>
        </div>
        <Field label="LinkedIn posted (PT)"><input type="datetime-local" value={toDatetimeLocal(form.linkedinPostedAt)} onChange={(e) => set("linkedinPostedAt", fromDatetimeLocal(e.target.value))} /></Field>
        <Field label="Overlay Hook"><textarea value={form.overlayHook} onChange={(e) => set("overlayHook", e.target.value)} /></Field>
        <Field label="One-liner Caption (Zero CTA)"><textarea value={form.caption} onChange={(e) => set("caption", e.target.value)} /></Field>
        <div className="grid-2">
          <Field label="Music Track"><input value={form.musicTrack} onChange={(e) => set("musicTrack", e.target.value)} /></Field>
          <Field label="Speed"><input value={form.speed} onChange={(e) => set("speed", e.target.value)} /></Field>
        </div>
        <Field label="Core Idea / Topic"><textarea value={form.coreIdea} onChange={(e) => set("coreIdea", e.target.value)} /></Field>
        <Field label="Frame.io URL"><input value={form.frameioUrl} onChange={(e) => set("frameioUrl", e.target.value)} /></Field>
        <Field label="Instagram URL"><input value={form.instagramUrl} onChange={(e) => set("instagramUrl", e.target.value)} /></Field>
        <Field label="LinkedIn URL"><input value={form.linkedinUrl} onChange={(e) => set("linkedinUrl", e.target.value)} /></Field>
        <Field label="Thumbnail URL"><input value={form.hasUploadedThumbnail ? "" : form.thumbnailUrl} onChange={(e) => set("thumbnailUrl", e.target.value)} placeholder="https://" /></Field>
        <Field label="Upload thumbnail">
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              const dataUrl = await fileToDataUrl(file);
              await onUpload(dataUrl);
            }}
          />
        </Field>
        <div className="grid-2">
          <Field label="Views"><input type="number" value={form.views} onChange={(e) => set("views", Number(e.target.value))} /></Field>
          <Field label="Likes"><input type="number" value={form.likes} onChange={(e) => set("likes", Number(e.target.value))} /></Field>
          <Field label="Comments"><input type="number" value={form.comments} onChange={(e) => set("comments", Number(e.target.value))} /></Field>
          <Field label="Shares"><input type="number" value={form.shares} onChange={(e) => set("shares", Number(e.target.value))} /></Field>
          <Field label="Saves"><input type="number" value={form.saves} onChange={(e) => set("saves", Number(e.target.value))} /></Field>
          <Field label="Avg watch time (sec)"><input type="number" value={form.avgWatchTimeSec ?? ""} onChange={(e) => set("avgWatchTimeSec", e.target.value === "" ? null : Number(e.target.value))} /></Field>
          <Field label="Retention %"><input type="number" value={form.retentionPct ?? ""} onChange={(e) => set("retentionPct", e.target.value === "" ? null : Number(e.target.value))} /></Field>
        </div>
        <Field label="Erick's notes"><textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
        <div className="row-actions">
          <button
            className="btn primary"
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              try {
                await onSave({
                  title: form.title,
                  label: form.label,
                  format: form.format,
                  statusTrial: form.statusTrial,
                  statusMain: form.statusMain,
                  statusLinkedin: form.statusLinkedin,
                  trialPostedAt: form.trialPostedAt,
                  mainPostedAt: form.mainPostedAt,
                  linkedinPostedAt: form.linkedinPostedAt,
                  overlayHook: form.overlayHook,
                  caption: form.caption,
                  musicTrack: form.musicTrack,
                  speed: form.speed,
                  coreIdea: form.coreIdea,
                  frameioUrl: form.frameioUrl,
                  instagramUrl: form.instagramUrl,
                  linkedinUrl: form.linkedinUrl,
                  thumbnailUrl: form.hasUploadedThumbnail ? undefined : form.thumbnailUrl,
                  views: form.views,
                  likes: form.likes,
                  comments: form.comments,
                  shares: form.shares,
                  saves: form.saves,
                  avgWatchTimeSec: form.avgWatchTimeSec,
                  retentionPct: form.retentionPct,
                  notes: form.notes,
                });
              } finally {
                setSaving(false);
              }
            }}
          >
            Save changes
          </button>
          <button className="btn" onClick={onDelete}>Delete</button>
        </div>
      </aside>
    </>
  );
}

function ReelEditor({
  reel,
  onClose,
  onSave,
  onDelete,
}: {
  reel?: SourceReel;
  onClose: () => void;
  onSave: (body: Record<string, unknown>) => Promise<void>;
  onDelete?: () => Promise<void>;
}) {
  const [form, setForm] = useState({
    code: reel?.code ?? "",
    title: reel?.title ?? "",
    format: reel?.format ?? "Sit-Down / Walk Value",
    sourceFile: reel?.sourceFile ?? "",
    coreIdea: reel?.coreIdea ?? "",
    caption: reel?.caption ?? "",
    frameioUrl: reel?.frameioUrl ?? "",
    clientName: reel?.clientName ?? "",
    notes: reel?.notes ?? "",
  });

  return (
    <>
      <div className="modal-backdrop" onClick={onClose} />
      <div className="modal">
        <div className="reel-head">
          <h3>{reel ? `Edit ${reel.title}` : "Add Source Reel"}</h3>
          <button className="btn" onClick={onClose}>Close</button>
        </div>
        <div className="grid-2">
          <Field label="Code"><input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="52" /></Field>
          <Field label="Title"><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Reel 52" /></Field>
        </div>
        <div className="grid-2">
          <Field label="Format">
            <select value={form.format} onChange={(e) => setForm({ ...form, format: e.target.value })}>
              {FORMATS.map((format) => <option key={format}>{format}</option>)}
            </select>
          </Field>
          <Field label="Source file"><input value={form.sourceFile} onChange={(e) => setForm({ ...form, sourceFile: e.target.value })} /></Field>
        </div>
        <Field label="Client"><input value={form.clientName} onChange={(e) => setForm({ ...form, clientName: e.target.value })} /></Field>
        <Field label="Core Idea / Topic"><textarea value={form.coreIdea} onChange={(e) => setForm({ ...form, coreIdea: e.target.value })} /></Field>
        <Field label="Caption"><textarea value={form.caption} onChange={(e) => setForm({ ...form, caption: e.target.value })} /></Field>
        <Field label="Frame.io URL"><input value={form.frameioUrl} onChange={(e) => setForm({ ...form, frameioUrl: e.target.value })} /></Field>
        <Field label="Notes"><textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
        <div className="row-actions">
          <button className="btn primary" onClick={() => onSave(form)}>{reel ? "Save reel" : "Create reel"}</button>
          {reel && onDelete ? <button className="btn" onClick={onDelete}>Delete reel</button> : null}
        </div>
      </div>
    </>
  );
}

function SyncModal({ onClose, onImported }: { onClose: () => void; onImported: () => Promise<void> }) {
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");

  return (
    <>
      <div className="modal-backdrop" onClick={onClose} />
      <div className="modal">
        <div className="reel-head">
          <h3>JSON Sync for Carina</h3>
          <button className="btn" onClick={onClose}>Close</button>
        </div>
        <p className="meta">
          Carina can push vidIQ metrics through the REST API or paste JSON here. Use variation ids such as <code>var-42-v3</code>.
          Metrics that are still 0 stay labeled Pending vidIQ sync.
        </p>
        <pre className="meta" style={{ whiteSpace: "pre-wrap" }}>{`GET  /api/reels
POST /api/reels
PUT  /api/variations/:id
POST /api/import
GET  /api/export

Import example:
{
  "variations": [
    { "id": "var-42-v3", "views": 1840, "likes": 92, "comments": 11, "shares": 7, "saves": 14, "retentionPct": 41.2 }
  ]
}`}</pre>
        <div className="row-actions" style={{ marginBottom: 10 }}>
          <button
            className="btn"
            onClick={async () => {
              const exported = await api<unknown>("/api/export");
              const blob = new Blob([JSON.stringify(exported, null, 2)], { type: "application/json" });
              const url = URL.createObjectURL(blob);
              const link = document.createElement("a");
              link.href = url;
              link.download = "acqmore-reels.json";
              link.click();
              URL.revokeObjectURL(url);
              setText(JSON.stringify(exported, null, 2));
            }}
          >
            Export JSON
          </button>
        </div>
        <Field label="Import JSON">
          <textarea style={{ minHeight: 180 }} value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
        {message ? <p className="pending">{message}</p> : null}
        <button
          className="btn primary"
          onClick={async () => {
            try {
              await api("/api/import", { method: "POST", body: text });
              await onImported();
            } catch (error) {
              setMessage(error instanceof Error ? error.message : "Import failed");
            }
          }}
        >
          Import JSON
        </button>
      </div>
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="field">
      <label>{label}</label>
      {children}
    </div>
  );
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read image"));
    reader.readAsDataURL(file);
  });
}
