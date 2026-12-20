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
| `POST` | `/api/variations/:id/promote` | One-tap approve a variation onto the Main Grid queue |
| `GET` | `/api/main-grid-queue` | Variations approved and waiting to publish |
| `POST` | `/api/variations/:id/main-grid-complete` | Mark a queued variation published with its Instagram URL and `frameIoSynced: true` |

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

Unsynced variations have `metricsSynced: false` and the UI labels them **Pending vidIQ sync**. Do not invent view counts, watch time, or retention.

## Studio views

- Winner cards rank overlay hooks, topic angles, and music by Views, Watch Time / Retention, Saves, Shares, or Likes.
- Every variation has an inline **Why it worked** note, stored in Postgres and included in dashboard search.
- **Music** lists each track’s reel count and average views, saves, shares, likes, and watch time.
- **Calendar** shows the Trial-to-Main-Grid pipeline by Pacific day and 30-minute slot, and flags same-day Trial + Main Grid overlap for one source Reel plus same-source variations closer than 2 reels apart.

`PUT /api/variations/:id` accepts `whyItWorked`, `topicAngle`, and `scheduledAt`.

## Seeded reels

On startup the app upserts the full `@thejoeaquino` catalog: 65 source reels and 247 variations, with real vidIQ lifetime metrics for the 50 completed Instagram posts. Thumbnails are served from `/thumbs/`. Main Grid status is preserved on Reel 43 V5 Final Copy, Reel 44 V5 Final Copy, Reel 49 V3 Final Copy, and Fathom 26 With Music.
