"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import { buildCalendar } from "@/lib/calendar";
import { formatNumber, formatPt, formatWatchTime, fromDatetimeLocal, toDatetimeLocal } from "@/lib/format";
import { computeInsights, rankGroups, rankedMetricText } from "@/lib/insights";
import { POSTING_STATUS_LABELS } from "@/lib/status";
import { FORMATS, type DashboardPayload, type PostingStatus, type SourceReel, type Variation, type ViewerInfo, type WinnerMetric } from "@/lib/types";
import { TOPIC_ANGLES } from "@/lib/topics";
import { isSafeHttpUrl } from "@/lib/urls";

type ViewMode = "grouped" | "table" | "music" | "calendar";
const WINNER_METRICS: WinnerMetric[] = ["views", "retention", "saves", "shares", "likes"];
type SortKey = "views" | "shares" | "saves" | "retentionPct" | "posted" | "winnerScore" | "label";

const emptyPayload: DashboardPayload = {
  reels: [],
  kpis: { sourceReels: 0, variations: 0, activeTrial: 0, mainGrid: 0, linkedin: 0, unposted: 0 },
  insights: { topHooks: [], topMusic: [], topFormats: [], topTopics: [], readyToPromote: [] },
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
  if (variation.postingStatus === "main") return variation.mainPostedAt || variation.trialPostedAt;
  if (variation.postingStatus === "trial") return variation.trialPostedAt;
  return variation.scheduledAt;
}

function postingDateLabel(variation: Variation): string {
  const when = postedAt(variation);
  if (when) return formatPt(when, false);
  return variation.postingStatus === "unposted" ? "Not posted" : "—";
}

function metricText(variation: Variation, value: number): string {
  return variation.metricsPending ? "Pending" : formatNumber(value);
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
  const [sortKey, setSortKey] = useState<SortKey>("label");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [winnerMetric, setWinnerMetric] = useState<WinnerMetric>("views");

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

  const visibleReels = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return data.reels
      .filter((reel) => formatFilter === "all" || reel.format === formatFilter)
      .map((reel) => {
        const variations = reel.variations.filter((variation) => {
          if (statusFilter !== "all" && variation.postingStatus !== statusFilter) return false;
          if (!needle) return true;
          const reelHit = `${reel.title} ${reel.code} ${reel.coreIdea} ${reel.caption} ${reel.format}`.toLowerCase().includes(needle);
          if (reelHit) return true;
          return `${variation.label} ${variation.overlayHook} ${variation.caption} ${variation.musicTrack} ${variation.coreIdea} ${variation.whyItWorked} ${variation.topicAngle}`.toLowerCase().includes(needle);
        });
        return { ...reel, variations };
      })
      .filter((reel) => reel.variations.length > 0);
  }, [data.reels, query, formatFilter, statusFilter]);

  const flatRows = useMemo(() => {
    const rows = data.reels.flatMap((reel) => reel.variations.map((variation) => ({ reel, variation })));
    const filtered = rows.filter(({ reel, variation }) => {
      const hay = `${reel.title} ${reel.coreIdea} ${variation.overlayHook} ${variation.caption} ${variation.label} ${variation.whyItWorked} ${variation.topicAngle} ${variation.musicTrack}`.toLowerCase();
      if (query && !hay.includes(query.toLowerCase())) return false;
      if (formatFilter !== "all" && (variation.format || reel.format) !== formatFilter) return false;
      if (musicFilter !== "all" && variation.musicTrack !== musicFilter) return false;
      if (statusFilter !== "all" && variation.postingStatus !== statusFilter) return false;
      return true;
    });
    const parentOrder = new Map(data.reels.map((reel, index) => [reel.id, index]));
    return filtered.sort((a, b) => {
      const parent = (parentOrder.get(a.reel.id) ?? 0) - (parentOrder.get(b.reel.id) ?? 0);
      if (parent !== 0) return parent;
      const dir = sortDir === "asc" ? 1 : -1;
      if (sortKey === "label") return a.variation.sortOrder - b.variation.sortOrder || a.variation.label.localeCompare(b.variation.label);
      if (sortKey === "posted") {
        return ((Date.parse(postedAt(a.variation) || "") || 0) - (Date.parse(postedAt(b.variation) || "") || 0)) * dir;
      }
      const left = Number(a.variation[sortKey] ?? 0);
      const right = Number(b.variation[sortKey] ?? 0);
      return (left - right) * dir;
    });
  }, [data.reels, query, formatFilter, statusFilter, musicFilter, sortKey, sortDir]);

  const insights = useMemo(() => computeInsights(data.reels, winnerMetric), [data.reels, winnerMetric]);
  const musicRows = useMemo(
    () => rankGroups(data.reels.flatMap((reel) => reel.variations), (variation) => variation.musicTrack, 40, winnerMetric),
    [data.reels, winnerMetric],
  );
  const calendar = useMemo(() => buildCalendar(data.reels), [data.reels]);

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
    await reload("Queued for Main Grid (Approved)");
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
            <button className={view === "music" ? "active" : ""} onClick={() => setView("music")}>Music</button>
            <button className={view === "calendar" ? "active" : ""} onClick={() => setView("calendar")}>Calendar</button>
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

        <section className="browse">
          <div>
            <div className="muted" style={{ marginBottom: 6 }}>Rank winners by</div>
            <div className="seg">
              {WINNER_METRICS.map((metric) => (
                <button key={metric} className={winnerMetric === metric ? "active" : ""} onClick={() => setWinnerMetric(metric)}>
                  {metric === "retention" ? "Watch Time / Retention" : metric[0].toUpperCase() + metric.slice(1)}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="winners">
          <WinnerCard title="Top Overlay Hooks" items={insights.topHooks} metric={winnerMetric} empty="Add overlay hooks to rank them." />
          <WinnerCard title="Top Topic Angles" items={insights.topTopics} metric={winnerMetric} empty="Topic angles appear once variations are classified." />
          <WinnerCard title="Top Music Tracks" items={insights.topMusic} metric={winnerMetric} empty="Add music tracks to rank them." />
          <article className="winner">
            <h2>Ready to Promote</h2>
            {insights.readyToPromote.length === 0 ? <p className="empty">No Trial Reels waiting on Main Grid.</p> : null}
            <p className="muted" style={{ marginTop: 0 }}>Top Trial Reels by views, not yet on Main Grid</p>
            {insights.readyToPromote.map((item) => (
              <div className="rank" key={item.variationId}>
                <div>
                  <div>{item.reelTitle} · {item.label}</div>
                  <small>{item.overlayHook}</small>
                  <div className="pending">{item.metricsPending ? "Pending vidIQ sync" : `${formatNumber(item.views)} views · score ${item.winnerScore}`}</div>
                </div>
                <MainGridButton
                  status={item.mainGridStatus}
                  requested={item.mainGridRequested}
                  frameIoSynced={item.frameIoSynced}
                  onPost={() => promote(item.variationId)}
                />
              </div>
            ))}
          </article>
        </section>

        <section className="browse">
          <div className="seg format-tabs">
            <button className={formatFilter === "all" ? "active" : ""} onClick={() => setFormatFilter("all")}>All</button>
            {FORMATS.map((format) => (
              <button key={format} className={formatFilter === format ? "active" : ""} onClick={() => setFormatFilter(format)}>
                {format}
              </button>
            ))}
          </div>
          <input
            className="search"
            placeholder="Search reels, hooks, captions, music, why it worked"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <label className="status-filter">
            <span>Status</span>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
              <option value="all">All</option>
              <option value="trial">Trial Reels</option>
              <option value="main">Main Grid</option>
              <option value="unposted">Not Posted</option>
            </select>
          </label>
        </section>

        {view === "grouped" ? (
          <section style={{ display: "grid", gap: 14 }}>
            {visibleReels.length === 0 ? <p className="empty">No reels match these filters.</p> : null}
            {visibleReels.map((reel) => (
              <article className="reel" key={reel.id}>
                <div className="reel-head">
                  <div>
                    <h3>{reel.title}</h3>
                    <div className="meta">
                      {reel.format}
                      {` · ${reel.variations.length} variation${reel.variations.length === 1 ? "" : "s"}`}
                      {reel.sourceFile ? ` · ${reel.sourceFile}` : ""}
                      {reel.coreIdea ? ` · ${reel.coreIdea}` : ""}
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
                      onStatus={(postingStatus) => patchVariation(variation.id, { postingStatus }, "Status updated")}
                      onPromote={() => promote(variation.id)}
                      onWhyItWorked={(value) => patchVariation(variation.id, { whyItWorked: value }, "Why it worked saved")}
                    />
                  ))}
                </div>
              </article>
            ))}
          </section>
        ) : view === "music" ? (
          <MusicPanel rows={musicRows} metric={winnerMetric} />
        ) : view === "calendar" ? (
          <CalendarPanel events={calendar.events} warnings={calendar.warnings} />
        ) : (
          <section>
            <div className="filters">
              <input placeholder="Search hook, idea, caption" value={query} onChange={(e) => setQuery(e.target.value)} />
              <select value={formatFilter} onChange={(e) => setFormatFilter(e.target.value)}>
                <option value="all">All formats</option>
                {FORMATS.map((format) => <option key={format}>{format}</option>)}
              </select>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
                <option value="all">All</option>
                <option value="trial">Trial Reels</option>
                <option value="main">Main Grid</option>
                <option value="unposted">Not Posted</option>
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
                    <th>Status</th>
                    <th onClick={() => toggleSort("views")}>Views</th>
                    <th>Watch Time</th>
                    <th onClick={() => toggleSort("saves")}>Saves</th>
                    <th onClick={() => toggleSort("posted")}>Posting Date</th>
                    <th>Why it worked</th>
                    <th>Frame.io</th>
                    <th>Main Grid</th>
                  </tr>
                </thead>
                <tbody>
                  {flatRows.length === 0 ? (
                    <tr><td colSpan={9} className="empty">No variations match these filters.</td></tr>
                  ) : null}
                  {flatRows.map(({ reel, variation }, index) => (
                    <Fragment key={variation.id}>
                    {index === 0 || flatRows[index - 1]?.reel.id !== reel.id ? (
                      <tr className="parent-row">
                        <td colSpan={9}>{reel.title} · {flatRows.filter((row) => row.reel.id === reel.id).length} variations</td>
                      </tr>
                    ) : null}
                    <tr onClick={() => setEditing(variation)}>
                      <td>{variation.label}</td>
                      <td onClick={(event) => event.stopPropagation()}>
                        <StatusSelect
                          value={variation.postingStatus}
                          onChange={(postingStatus) => patchVariation(variation.id, { postingStatus }, "Status updated")}
                        />
                      </td>
                      <td>{metricText(variation, variation.views)}</td>
                      <td>{formatWatchTime(variation.avgWatchTimeSec)}</td>
                      <td>{metricText(variation, variation.saves)}</td>
                      <td>{postingDateLabel(variation)}</td>
                      <td>{variation.whyItWorked || "—"}</td>
                      <td onClick={(event) => event.stopPropagation()}>
                        {isSafeHttpUrl(variation.frameioUrl || reel.frameioUrl) ? (
                          <a href={variation.frameioUrl || reel.frameioUrl} target="_blank" rel="noreferrer">Frame.io</a>
                        ) : "—"}
                      </td>
                      <td onClick={(event) => event.stopPropagation()}>
                        <MainGridButton
                          status={variation.mainGridStatus}
                          requested={variation.mainGridRequested}
                          posted={variation.postingStatus === "main"}
                          frameIoSynced={variation.frameIoSynced}
                          onPost={() => promote(variation.id)}
                        />
                      </td>
                    </tr>
                    </Fragment>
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
  empty,
}: {
  title: string;
  items: DashboardPayload["insights"]["topHooks"];
  metric: WinnerMetric;
  empty: string;
}) {
  return (
    <article className="winner">
      <h2>{title}</h2>
      {items.length === 0 ? <p className="empty">{empty}</p> : null}
      {items.map((item) => (
        <div className="rank" key={item.key}>
          <div>
            <div>{item.label}</div>
            <small>{item.count} variation{item.count === 1 ? "" : "s"}</small>
          </div>
          <div style={{ textAlign: "right" }}>
            {item.pending || item.metricPending ? <div className="pending">{rankedMetricText(item, metric)}</div> : (
              <>
                <div>{rankedMetricText(item, metric)}</div>
                <small>{formatNumber(item.avgViews)} avg views · {item.avgSaves} saves · {item.avgShares} shares</small>
              </>
            )}
          </div>
        </div>
      ))}
    </article>
  );
}

function MainGridButton({
  status,
  requested,
  posted,
  frameIoSynced,
  onPost,
}: {
  status: Variation["mainGridStatus"];
  requested: boolean;
  posted?: boolean;
  frameIoSynced: boolean;
  onPost: () => void;
}) {
  if (status === "published" || posted) {
    return (
      <span className="main-grid-state posted">
        Posted on Main Grid ✓
        {frameIoSynced ? <small>Frame.io synced</small> : null}
      </span>
    );
  }
  if (status === "queued_for_publish" || requested) {
    return <span className="main-grid-state queued">Queued for Main Grid (Approved)</span>;
  }
  return (
    <button className="btn primary" onClick={onPost}>
      Post to Main Grid
    </button>
  );
}

function StatusSelect({
  value,
  onChange,
}: {
  value: PostingStatus;
  onChange: (status: PostingStatus) => void;
}) {
  return (
    <select
      className={`status-select ${value}`}
      value={value}
      aria-label="Posting status"
      onClick={(event) => event.stopPropagation()}
      onChange={(event) => onChange(event.target.value as PostingStatus)}
    >
      <option value="trial">{POSTING_STATUS_LABELS.trial}</option>
      <option value="main">{POSTING_STATUS_LABELS.main}</option>
      <option value="unposted">{POSTING_STATUS_LABELS.unposted}</option>
    </select>
  );
}

function VariationCard({
  reel,
  variation,
  onOpen,
  onStatus,
  onPromote,
  onWhyItWorked,
}: {
  reel: SourceReel;
  variation: Variation;
  onOpen: () => void;
  onStatus: (status: PostingStatus) => void;
  onPromote: () => void;
  onWhyItWorked: (value: string) => void;
}) {
  const [why, setWhy] = useState(variation.whyItWorked);
  useEffect(() => setWhy(variation.whyItWorked), [variation.whyItWorked]);
  const frame = variation.frameioUrl || reel.frameioUrl;
  return (
    <article className="card">
      <div className="thumb" onClick={onOpen}>
        {variation.thumbnailUrl ? (
          // Catalog and uploaded thumbnails are served as-is.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={variation.thumbnailUrl} alt="" loading="lazy" />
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
          <StatusSelect value={variation.postingStatus} onChange={onStatus} />
        </div>
        <div className="metrics">
          <div><b>{metricText(variation, variation.views)}</b><span>Views</span></div>
          <div><b className={variation.avgWatchTimeSec == null ? "pending-metric" : ""}>{formatWatchTime(variation.avgWatchTimeSec)}</b><span>Watch Time</span></div>
          <div><b>{metricText(variation, variation.saves)}</b><span>Saves</span></div>
          <div><b>{postingDateLabel(variation)}</b><span>Posting Date</span></div>
        </div>
        <label className="why-field">
          <span>Why it worked</span>
          <textarea
            value={why}
            placeholder="gold text on dark background doubled saves"
            onChange={(e) => setWhy(e.target.value)}
            onBlur={() => {
              if (why !== variation.whyItWorked) onWhyItWorked(why);
            }}
          />
        </label>
        <div className="row-actions">
          <button className="btn" onClick={onOpen}>Edit</button>
          <MainGridButton
            status={variation.mainGridStatus}
            requested={variation.mainGridRequested}
            posted={variation.postingStatus === "main"}
            frameIoSynced={variation.frameIoSynced}
            onPost={onPromote}
          />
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
        <Field label="Status">
          <StatusSelect
            value={form.postingStatus}
            onChange={(postingStatus) => {
              setForm((current) => ({
                ...current,
                postingStatus,
                statusTrial: postingStatus === "trial",
                statusMain: postingStatus === "main",
                statusQueue: postingStatus === "unposted",
              }));
            }}
          />
        </Field>
        <div className="grid-2">
          <Field label="Trial posted (PT)"><input type="datetime-local" value={toDatetimeLocal(form.trialPostedAt)} onChange={(e) => set("trialPostedAt", fromDatetimeLocal(e.target.value))} /></Field>
          <Field label="Main Grid posted (PT)"><input type="datetime-local" value={toDatetimeLocal(form.mainPostedAt)} onChange={(e) => set("mainPostedAt", fromDatetimeLocal(e.target.value))} /></Field>
        </div>
        <Field label="LinkedIn posted (PT)"><input type="datetime-local" value={toDatetimeLocal(form.linkedinPostedAt)} onChange={(e) => set("linkedinPostedAt", fromDatetimeLocal(e.target.value))} /></Field>
        <Field label="Scheduled slot (PT)"><input type="datetime-local" value={toDatetimeLocal(form.scheduledAt)} onChange={(e) => set("scheduledAt", fromDatetimeLocal(e.target.value))} /></Field>
        <Field label="Overlay Hook"><textarea value={form.overlayHook} onChange={(e) => set("overlayHook", e.target.value)} /></Field>
        <Field label="One-liner Caption (Zero CTA)"><textarea value={form.caption} onChange={(e) => set("caption", e.target.value)} /></Field>
        <div className="grid-2">
          <Field label="Music Track"><input value={form.musicTrack} onChange={(e) => set("musicTrack", e.target.value)} /></Field>
          <Field label="Speed"><input value={form.speed} onChange={(e) => set("speed", e.target.value)} /></Field>
        </div>
        <Field label="Core Idea / Topic"><textarea value={form.coreIdea} onChange={(e) => set("coreIdea", e.target.value)} /></Field>
        <Field label="Topic angle">
          <select value={form.topicAngle} onChange={(e) => set("topicAngle", e.target.value)}>
            <option value="">Unassigned</option>
            {TOPIC_ANGLES.map((angle) => <option key={angle}>{angle}</option>)}
          </select>
        </Field>
        <Field label="Why it worked"><textarea value={form.whyItWorked} onChange={(e) => set("whyItWorked", e.target.value)} placeholder="gold text on dark background doubled saves" /></Field>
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
                  postingStatus: form.postingStatus,
                  statusLinkedin: form.statusLinkedin,
                  trialPostedAt: form.trialPostedAt,
                  mainPostedAt: form.mainPostedAt,
                  linkedinPostedAt: form.linkedinPostedAt,
                  scheduledAt: form.scheduledAt,
                  overlayHook: form.overlayHook,
                  caption: form.caption,
                  musicTrack: form.musicTrack,
                  speed: form.speed,
                  coreIdea: form.coreIdea,
                  topicAngle: form.topicAngle,
                  whyItWorked: form.whyItWorked,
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
    format: reel?.format ?? "Sit-Down Walk Value",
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
          Frame.io uploads can include <code>parentReel</code> and <code>internalStatus</code>. Metrics that are still unsynced stay labeled Pending vidIQ sync.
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

function MusicPanel({
  rows,
  metric,
}: {
  rows: DashboardPayload["insights"]["topMusic"];
  metric: WinnerMetric;
}) {
  const [sort, setSort] = useState<"views" | "saves" | "shares" | "watch" | "count">("views");
  const sorted = [...rows].sort((a, b) => {
    if (a.pending !== b.pending) return a.pending ? 1 : -1;
    const value = (row: (typeof rows)[number]) => {
      if (sort === "saves") return row.avgSaves;
      if (sort === "shares") return row.avgShares;
      if (sort === "watch") return row.avgWatchTime ?? row.avgRetention ?? -1;
      if (sort === "count") return row.count;
      return row.avgViews;
    };
    return value(b) - value(a) || b.avgViews - a.avgViews;
  });
  return (
    <section>
      <div className="browse" style={{ marginBottom: 10 }}>
        <p className="muted" style={{ margin: 0 }}>Average views, saves, shares, and watch time for each recorded track.</p>
        <div className="seg">
          {([
            ["views", "Views"],
            ["saves", "Saves"],
            ["shares", "Shares"],
            ["watch", "Watch Time"],
            ["count", "Reel count"],
          ] as const).map(([key, label]) => (
            <button key={key} className={sort === key ? "active" : ""} onClick={() => setSort(key)}>{label}</button>
          ))}
        </div>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Music track</th>
              <th>Reels</th>
              <th>Avg views</th>
              <th>Avg saves</th>
              <th>Avg shares</th>
              <th>Avg likes</th>
              <th>Watch time</th>
              <th>Winners rank</th>
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 ? <tr><td colSpan={8} className="empty">No music tracks recorded yet.</td></tr> : null}
            {sorted.map((row) => (
              <tr key={row.key}>
                <td>{row.label}</td>
                <td>{row.count}</td>
                <td>{row.pending ? "Pending" : formatNumber(row.avgViews)}</td>
                <td>{row.pending ? "Pending" : row.avgSaves}</td>
                <td>{row.pending ? "Pending" : row.avgShares}</td>
                <td>{row.pending ? "Pending" : row.avgLikes}</td>
                <td>{row.avgWatchTime != null ? `${row.avgWatchTime}s` : row.avgRetention != null ? `${row.avgRetention}%` : "Pending vidIQ sync"}</td>
                <td>{rankedMetricText(row, metric)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function CalendarPanel({
  events,
  warnings,
}: {
  events: ReturnType<typeof buildCalendar>["events"];
  warnings: ReturnType<typeof buildCalendar>["warnings"];
}) {
  const days = [...new Set(events.map((event) => event.day))];
  const warned = new Set(warnings.flatMap((warning) => warning.eventIds));
  return (
    <section className="calendar">
      <p className="muted" style={{ margin: 0 }}>Trial-to-Main-Grid pipeline by day and 30-minute slot, Pacific Time.</p>
      {warnings.length ? (
        <div className="calendar-warnings">
          {warnings.map((warning) => (
            <p key={warning.id} className="pending">{warning.day} · {warning.message}</p>
          ))}
        </div>
      ) : (
        <p className="muted">No same-day Trial + Main Grid overlaps or tight same-reel spacing.</p>
      )}
      {days.length === 0 ? <p className="empty">No Trial, Main Grid, LinkedIn, or scheduled slots yet.</p> : null}
      {days.map((day) => {
        const dayEvents = events.filter((event) => event.day === day);
        const slots = [...new Set(dayEvents.map((event) => event.slot))];
        const dayWarnings = warnings.filter((warning) => warning.day === day || warning.eventIds.some((id) => dayEvents.some((event) => event.id === id)));
        return (
          <article className={`reel ${dayWarnings.length ? "calendar-alert" : ""}`} key={day}>
            <h3>{day}</h3>
            {slots.map((slot) => (
              <div className="calendar-slot" key={slot}>
                <strong>{slot} PT</strong>
                <div className="calendar-events">
                  {dayEvents.filter((event) => event.slot === slot).map((event) => (
                    <span
                      className={`pill on ${event.kind === "Main Grid" ? "main" : event.kind === "LinkedIn" ? "linkedin" : event.kind === "Scheduled" ? "queue" : "trial"} ${warned.has(event.id) ? "calendar-hit" : ""}`}
                      key={event.id}
                    >
                      {event.reelTitle} · {event.label} · {event.kind}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </article>
        );
      })}
    </section>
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
