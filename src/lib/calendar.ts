import type { SourceReel, Variation } from "./types";

export type CalendarEvent = {
  id: string;
  reelId: string;
  reelTitle: string;
  label: string;
  kind: "Trial" | "Main Grid" | "Scheduled" | "LinkedIn";
  at: string;
  day: string;
  slot: string;
  variation: Variation;
};

export type CalendarWarning = {
  id: string;
  day: string;
  reelTitle: string;
  message: string;
  eventIds: string[];
};

function ptParts(iso: string): { day: string; slot: string; minutes: number } | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  const hour = Number(get("hour"));
  const minute = Number(get("minute"));
  const slotMinute = minute < 30 ? "00" : "30";
  return {
    day: `${get("year")}-${get("month")}-${get("day")}`,
    slot: `${String(hour).padStart(2, "0")}:${slotMinute}`,
    minutes: hour * 60 + minute,
  };
}

export function buildCalendar(reels: SourceReel[]): { events: CalendarEvent[]; warnings: CalendarWarning[] } {
  const events: CalendarEvent[] = [];
  for (const reel of reels) {
    for (const variation of reel.variations) {
      const stamps: Array<{ kind: CalendarEvent["kind"]; at: string | null }> = [
        { kind: "Trial", at: variation.statusTrial ? variation.trialPostedAt : null },
        { kind: "Main Grid", at: variation.statusMain ? variation.mainPostedAt : null },
        { kind: "LinkedIn", at: variation.statusLinkedin ? variation.linkedinPostedAt : null },
        {
          kind: "Scheduled",
          at: variation.trialPostedAt || variation.mainPostedAt ? null : variation.scheduledAt,
        },
      ];
      for (const stamp of stamps) {
        if (!stamp.at) continue;
        const parts = ptParts(stamp.at);
        if (!parts) continue;
        events.push({
          id: `${variation.id}-${stamp.kind}-${stamp.at}`,
          reelId: reel.id,
          reelTitle: reel.title,
          label: variation.label,
          kind: stamp.kind,
          at: stamp.at,
          day: parts.day,
          slot: parts.slot,
          variation,
        });
      }
    }
  }
  events.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));

  const warnings: CalendarWarning[] = [];
  const byDayReel = new Map<string, CalendarEvent[]>();
  for (const event of events) {
    const key = `${event.day}|${event.reelId}`;
    const list = byDayReel.get(key) ?? [];
    list.push(event);
    byDayReel.set(key, list);
  }
  for (const [key, list] of byDayReel) {
    const hasTrial = list.some((event) => event.kind === "Trial" || event.kind === "Scheduled");
    const hasMain = list.some((event) => event.kind === "Main Grid");
    if (hasTrial && hasMain) {
      warnings.push({
        id: `overlap-${key}`,
        day: list[0].day,
        reelTitle: list[0].reelTitle,
        message: `${list[0].reelTitle} has both a Trial Reel and a Main Grid post on this day.`,
        eventIds: list.filter((event) => event.kind !== "LinkedIn").map((event) => event.id),
      });
    }
  }

  const sequence = events.filter((event) => event.kind !== "LinkedIn");
  for (let i = 0; i < sequence.length; i += 1) {
    for (let j = i + 1; j < sequence.length; j += 1) {
      const gap = j - i - 1;
      if (gap >= 2) break;
      if (sequence[i].reelId !== sequence[j].reelId) continue;
      if (sequence[i].variation.id === sequence[j].variation.id && sequence[i].kind !== sequence[j].kind) continue;
      warnings.push({
        id: `spacing-${sequence[i].id}-${sequence[j].id}`,
        day: sequence[j].day,
        reelTitle: sequence[i].reelTitle,
        message: `${sequence[i].reelTitle} ${sequence[i].label} and ${sequence[j].label} are ${gap} reel${gap === 1 ? "" : "s"} apart. Keep at least 2 reels between variations of the same source.`,
        eventIds: [sequence[i].id, sequence[j].id],
      });
    }
  }

  return { events, warnings };
}
