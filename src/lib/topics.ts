export const TOPIC_ANGLES = [
  "Faith in Business",
  "Ads Manager / Lead Quality",
  "Closers",
  "Retargeting",
  "High-Ticket Content",
  "Other",
] as const;

export type TopicAngle = (typeof TOPIC_ANGLES)[number];

function classifyText(text: string): TopicAngle {
  const value = text.toLowerCase();
  if (/\b(jesus|christ|lord|faith|prayer|man of god)\b/.test(value) || /\bgod\b/.test(value)) {
    return "Faith in Business";
  }
  if (/retarget/.test(value)) return "Retargeting";
  if (/\b(closer|closers|show rate|sales team)\b/.test(value)) return "Closers";
  if (/(ads manager|lead quality|\bleads\b|meta ads|campaign|roas|ad copy|follower ads|cold ads|broke leads|qualified leads)/.test(value)) {
    return "Ads Manager / Lead Quality";
  }
  if (/(high-ticket|high ticket|youtube|stories|\bcontent\b|\breels\b|\bvsl\b|\boffer\b)/.test(value)) {
    return "High-Ticket Content";
  }
  return "Other";
}

export function classifyTopic(
  primary: Array<string | null | undefined>,
  fallback: Array<string | null | undefined> = [],
): TopicAngle {
  const primaryTopic = classifyText(primary.filter(Boolean).join(" "));
  if (primaryTopic !== "Other") return primaryTopic;
  return classifyText(fallback.filter(Boolean).join(" "));
}
