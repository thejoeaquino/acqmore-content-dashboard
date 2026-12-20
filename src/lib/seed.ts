import { sql } from "./db";

type SeedVariation = {
  id: string;
  label: string;
  sortOrder: number;
  statusQueue?: boolean;
  statusTrial?: boolean;
  statusMain?: boolean;
  trialPostedAt?: string | null;
  mainPostedAt?: string | null;
  overlayHook?: string;
  musicTrack?: string;
  speed?: string;
  instagramUrl?: string;
  notes?: string;
};

type SeedReel = {
  id: string;
  code: string;
  title: string;
  format: string;
  sourceFile?: string;
  coreIdea: string;
  caption: string;
  frameioUrl?: string;
  clientName?: string;
  instagramUrl?: string;
  variations: SeedVariation[];
};

const REELS: SeedReel[] = [
  {
    id: "reel-42",
    code: "42",
    title: "Reel 42",
    format: "Sit-Down / Walk Value",
    sourceFile: "IMG_9056",
    coreIdea: "Closer problem vs. lead-quality problem inside ads",
    caption:
      "Every founder who tells me they have a closer problem almost always has a lead-quality problem inside their ads.",
    frameioUrl:
      "https://next.frame.io/project/ebed5d94-b179-40df-8228-86f0eebf3233/c2a085d2-7e9a-40f6-9bcf-ec349eacba18",
    variations: [
      { id: "var-42-v1", label: "V1", sortOrder: 1, statusQueue: true },
      { id: "var-42-v2", label: "V2", sortOrder: 2, statusQueue: true },
      {
        id: "var-42-v3",
        label: "V3",
        sortOrder: 3,
        statusQueue: false,
        statusTrial: true,
        trialPostedAt: "2026-12-20T13:30:00-08:00",
      },
      { id: "var-42-v4", label: "V4", sortOrder: 4, statusQueue: true },
    ],
  },
  {
    id: "reel-43",
    code: "43",
    title: "Reel 43",
    format: "Sit-Down / Walk Value",
    sourceFile: "IMG_9066",
    coreIdea: "Better Closers / Stopped selling -> greatest year in profit",
    caption: "The moment we stopped selling, my business had the greatest year in profit.",
    variations: [
      { id: "var-43-v1", label: "V1", sortOrder: 1, statusQueue: true },
      {
        id: "var-43-v2",
        label: "V2",
        sortOrder: 2,
        statusQueue: false,
        statusTrial: true,
        trialPostedAt: "2026-12-20T15:30:00-08:00",
      },
      { id: "var-43-v3", label: "V3", sortOrder: 3, statusQueue: true },
      {
        id: "var-43-v4",
        label: "V4",
        sortOrder: 4,
        statusQueue: false,
        statusTrial: true,
        trialPostedAt: "2026-12-20T14:00:00-08:00",
      },
      {
        id: "var-43-v5",
        label: "V5 - Final Copy",
        sortOrder: 5,
        statusQueue: false,
        statusMain: true,
        mainPostedAt: "2026-12-19T11:00:00-08:00",
        musicTrack: "V2 music",
        speed: "1.15x",
      },
    ],
  },
  {
    id: "reel-44",
    code: "44",
    title: "Reel 44",
    format: "Sit-Down / Walk Value",
    sourceFile: "M.MOV",
    coreIdea: "Handing off ads",
    caption:
      "Every founder I watch hand off their ads says the exact same thing... I should have done this a year ago.",
    variations: [
      { id: "var-44-v1", label: "V1", sortOrder: 1, statusQueue: true },
      {
        id: "var-44-v2",
        label: "V2",
        sortOrder: 2,
        statusQueue: false,
        statusTrial: true,
        trialPostedAt: "2026-12-20T15:00:00-08:00",
      },
      { id: "var-44-v3", label: "V3", sortOrder: 3, statusQueue: true },
      { id: "var-44-v4", label: "V4", sortOrder: 4, statusQueue: true },
      {
        id: "var-44-v5",
        label: "V5 - Final Copy",
        sortOrder: 5,
        statusQueue: false,
        statusMain: true,
        mainPostedAt: "2026-12-19T14:00:00-08:00",
        musicTrack: "V2 music",
        speed: "1.15x",
      },
    ],
  },
  {
    id: "reel-45",
    code: "45",
    title: "Reel 45",
    format: "Sit-Down / Walk Value",
    coreIdea: "Solid high-ticket fulfillment doesn't need thousands of pieces of content",
    caption:
      "If your high-ticket fulfillment is solid, you don't need thousands of pieces of content to bring in the right people.",
    variations: [
      {
        id: "var-45-v5",
        label: "V5 - Final Copy",
        sortOrder: 5,
        statusQueue: false,
        statusTrial: true,
        trialPostedAt: "2026-12-20T12:00:00-08:00",
        overlayHook: "You don't need more content to sell high-ticket.",
        musicTrack: "V2 music",
        speed: "1.15x",
      },
    ],
  },
  {
    id: "reel-46",
    code: "46",
    title: "Reel 46",
    format: "Sit-Down / Walk Value",
    sourceFile: "DJI 0007",
    coreIdea: "Choosing mentors who fear the Lord",
    caption:
      "I used to think a mentor's results were enough, but I learned to check whether they actually fear the Lord.",
    variations: [
      {
        id: "var-46-v1",
        label: "V1",
        sortOrder: 1,
        statusQueue: false,
        statusTrial: true,
        trialPostedAt: "2026-12-18T12:00:00-08:00",
        notes: "Posted Fri Dec 18. Exact time was not logged.",
      },
      {
        id: "var-46-v2",
        label: "V2",
        sortOrder: 2,
        statusQueue: false,
        statusTrial: true,
        trialPostedAt: "2026-12-20T14:30:00-08:00",
      },
    ],
  },
  {
    id: "reel-48",
    code: "48",
    title: "Reel 48",
    format: "Sit-Down / Walk Value",
    coreIdea: "Building a business as a man of God",
    caption:
      "For a long time, I didn't know who to talk to about building a business while still being a man of God.",
    variations: [
      {
        id: "var-48-v3",
        label: "V3",
        sortOrder: 3,
        statusQueue: false,
        statusTrial: true,
        trialPostedAt: "2026-12-20T11:00:00-08:00",
        instagramUrl: "https://www.instagram.com/reel/DhLm-ssIdRk/",
      },
      {
        id: "var-48-v4",
        label: "V4",
        sortOrder: 4,
        statusQueue: false,
        statusTrial: true,
        trialPostedAt: "2026-12-20T12:30:00-08:00",
      },
    ],
  },
  {
    id: "reel-49",
    code: "49",
    title: "Reel 49",
    format: "Sit-Down / Walk Value",
    sourceFile: "DJI 0049",
    coreIdea: "Talking about Jesus in business",
    caption:
      "I used to feel like business wasn't the place to talk about Christ, but it's always the right place to talk about Him.",
    variations: [
      {
        id: "var-49-v3",
        label: "V3 - Final Copy",
        sortOrder: 3,
        statusQueue: false,
        statusMain: true,
        mainPostedAt: "2026-12-20T11:00:00-08:00",
        overlayHook: "Should you not be talking about Jesus in business?",
        musicTrack: "Emotional Track 12",
        speed: "1.15x",
        instagramUrl: "https://www.instagram.com/reel/DhLm-xYBsXd/",
      },
    ],
  },
  {
    id: "reel-51",
    code: "51",
    title: "Reel 51",
    format: "Sit-Down / Walk Value",
    sourceFile: "DJI 0054",
    coreIdea: "Organic content vs paid ads in front of exact buyers",
    caption:
      "I used to watch founders post organic every day wondering why nobody booked... until they put paid ads in front of the exact buyers they wanted.",
    variations: [
      {
        id: "var-51-v3",
        label: "V3",
        sortOrder: 3,
        statusQueue: false,
        statusTrial: true,
        trialPostedAt: "2026-12-20T11:30:00-08:00",
        instagramUrl: "https://www.instagram.com/reel/DhLqHxdCPR0/",
      },
      {
        id: "var-51-v4",
        label: "V4",
        sortOrder: 4,
        statusQueue: false,
        statusTrial: true,
        trialPostedAt: "2026-12-20T13:00:00-08:00",
      },
    ],
  },
  {
    id: "reel-fathom-26",
    code: "Fathom 26",
    title: "Fathom 26",
    format: "Fathom",
    clientName: "Rambod",
    coreIdea: "How Retargeting Actually Works",
    caption:
      "I used to think cold ads did the selling, but retargeting is where people actually get to know you.",
    instagramUrl: "https://www.instagram.com/reel/DhJSbvNBKFb/",
    variations: [
      {
        id: "var-fathom-26-v1",
        label: "V1",
        sortOrder: 1,
        statusQueue: false,
        statusTrial: true,
        statusMain: true,
        trialPostedAt: "2026-12-20T14:15:00-08:00",
        mainPostedAt: "2026-12-20T14:15:00-08:00",
        instagramUrl: "https://www.instagram.com/reel/DhJSbvNBKFb/",
        notes: "Graduated from Trial Reel to Main Grid on Sun Dec 20, 2:15 PM PT.",
      },
    ],
  },
];

export async function ensureSeed(): Promise<void> {
  const rows = await sql<{ count: string | number }>("select count(*)::int as count from source_reels");
  if (Number(rows[0]?.count ?? 0) > 0) return;

  for (const reel of REELS) {
    await sql(
      `insert into source_reels
        (id, code, title, format, source_file, core_idea, caption, frameio_url, client_name)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       on conflict (id) do nothing`,
      [
        reel.id,
        reel.code,
        reel.title,
        reel.format,
        reel.sourceFile ?? "",
        reel.coreIdea,
        reel.caption,
        reel.frameioUrl ?? "",
        reel.clientName ?? "",
      ],
    );
    for (const variation of reel.variations) {
      const trial = Boolean(variation.statusTrial);
      const main = Boolean(variation.statusMain);
      const queue = variation.statusQueue ?? !(trial || main);
      await sql(
        `insert into variations (
           id, reel_id, label, title, format, status_queue, status_trial, status_main, status_linkedin,
           trial_posted_at, main_posted_at, overlay_hook, caption, music_track, core_idea, speed,
           frameio_url, instagram_url, notes, sort_order
         ) values (
           $1,$2,$3,$4,$5,$6,$7,$8,false,
           $9,$10,$11,$12,$13,$14,$15,
           $16,$17,$18,$19
         )
         on conflict (id) do nothing`,
        [
          variation.id,
          reel.id,
          variation.label,
          `${reel.title} ${variation.label}`,
          reel.format,
          queue,
          trial,
          main,
          variation.trialPostedAt ?? null,
          variation.mainPostedAt ?? null,
          variation.overlayHook ?? "",
          reel.caption,
          variation.musicTrack ?? "",
          reel.coreIdea,
          variation.speed ?? "",
          reel.frameioUrl ?? "",
          variation.instagramUrl ?? reel.instagramUrl ?? "",
          variation.notes ?? "",
          variation.sortOrder,
        ],
      );
    }
  }
}
