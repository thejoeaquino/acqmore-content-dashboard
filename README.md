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

- Grouped view lists every Frame.io variation under its parent source Reel. New uploads, including later Fathom clips and DJI source files, attach to that parent on import.
- Each variation has a status dropdown with **Trial Reels**, **Main Grid**, and **Not Posted**. The top filter shows All, Trial Reels, Main Grid, or Not Posted.
- Frame.io `Internal Status` maps automatically: `published on trial reels` becomes Trial Reels, `Posted on Main Grid` becomes Main Grid, and any other value becomes Not Posted. A dropdown change is saved in Postgres. A later metric-only vidIQ sync leaves that status unchanged. A sync that sends `internalStatus` or `postingStatus` updates it.
- The card and table views show Views, Watch Time, Saves, and Posting Date. Watch time stays **Pending vidIQ sync** until vidIQ provides it.
- Winner cards rank overlay hooks, topic angles, and music by Views, Watch Time / Retention, Saves, Shares, or Likes.
- Every variation has an inline **Why it worked** note, stored in Postgres and included in dashboard search.
- **Music** lists each track’s reel count and average views, saves, shares, likes, and watch time.
- **Calendar** shows the Trial-to-Main-Grid pipeline by Pacific day and 30-minute slot, and flags same-day Trial + Main Grid overlap for one source Reel plus same-source variations closer than 2 reels apart.

`PUT /api/variations/:id` accepts `whyItWorked`, `topicAngle`, `scheduledAt`, `postingStatus` (`trial`, `main`, or `unposted`), and Frame.io `internalStatus`.

`POST /api/import` also accepts Frame.io uploads that are not in the catalog yet:

```json
{
  "assets": [
    {
      "parentReel": "Fathom 36",
      "label": "With Music",
      "internalStatus": "published on trial reels",
      "frameioUrl": "https://next.frame.io/project/ebed5d94-b179-40df-8228-86f0eebf3233"
    }
  ]
}
```

If the parent reel is new, the import creates it and groups the variation under that parent.

## Seeded reels

On startup the app loads the `@thejoeaquino` catalog: 193 parent reels and 529 variations, including the 10 Ads parents. Thumbnails are served from `/thumbs/`. Each variation’s `postingStatus` is Trial Reels, Main Grid, or Not Posted. Synced rows carry real vidIQ views, saves, average watch time, and posting date. Main Grid in this catalog is Reel 43 V5 Final Copy, Reel 44 V5 Final Copy, Reel 49 V3 Final Copy, and Fathom 26 With Music. 105 variations have a matched Instagram post.
