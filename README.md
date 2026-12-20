# ACQMORE Content Performance Dashboard

Studio dashboard for `@thejoeaquino` Trial Reels, Main Grid posts, and LinkedIn. Erick can edit every field in the UI. Carina can sync vidIQ metrics through the JSON API.

## Local run

```bash
env -u DATABASE_URL npm run dev
```

Open `http://127.0.0.1:43123`.

Local development uses PGlite in `.pglite/`. The published app uses Postgres via `DATABASE_URL`.

## REST API

All routes require the published app's Grok Bot sign-in, or a team API key that has been given access to the app.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/reels` | All source reels, variations, KPIs, and winner insights |
| `POST` | `/api/reels` | Create a source reel, optionally with `variations` |
| `PUT` | `/api/variations/:id` | Update any variation field or metric |
| `POST` | `/api/import` | Bulk upsert reels and variations |
| `GET` | `/api/export` | Full JSON export |

Metric updates can be sent as:

```json
{
  "variations": [
    {
      "id": "var-42-v3",
      "views": 1840,
      "likes": 92,
      "comments": 11,
      "shares": 7,
      "saves": 14,
      "avgWatchTimeSec": 8.4,
      "retentionPct": 41.2
    }
  ]
}
```

Zero metrics are real zeros until vidIQ is synced. The UI labels them **Pending vidIQ sync**. Do not invent view counts.

## Seeded reels

On first boot, if the database is empty, the app loads the Dec 18–20, 2026 `@thejoeaquino` reels: 42, 43, 44, 45, 46, 48, 49, 51, and Fathom 26.
