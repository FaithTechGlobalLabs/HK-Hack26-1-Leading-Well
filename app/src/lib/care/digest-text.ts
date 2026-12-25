import en from "../../../messages/en.json";
import { dateInputValue } from "../pilot/scorecard";
import type { WeeklyDigest, WeeklyDigestItem } from "./digest";

type FollowUpStatus = Extract<WeeklyDigestItem, { kind: "follow_up" }>["status"];

const followUpStatusLabel: Record<FollowUpStatus, string> = {
  open: en.leaderHub.open,
  contacted: en.leaderHub.contacted,
};

function itemLine(item: WeeklyDigestItem): string {
  switch (item.kind) {
    case "follow_up":
      return `- ${en.care.kinds.follow_up} (${followUpStatusLabel[item.status]}), due ${dateInputValue(item.dueAt)}: ${item.title}`;
    case "support_request": {
      const label = en.care.kinds.support_request;
      const date = dateInputValue(item.occurredAt);
      const body = item.body?.trim();
      return body ? `- ${label} (${date}): ${body}` : `- ${label} (${date})`;
    }
    case "signal":
      return `- Signal: ${en.care.signals[item.code]}`;
  }
}

export function formatWeeklyDigestText({
  groupName,
  digest,
}: {
  groupName: string;
  digest: WeeklyDigest;
}): string {
  const range = en.leader.weeklyRange
    .replace("{start}", dateInputValue(digest.weekStart))
    .replace("{end}", dateInputValue(new Date(Date.parse(digest.weekEnd) - 1).toISOString()));
  const header = `${groupName.trim()}\n${en.leader.weeklyTitle} (${range})`;
  if (digest.items.length === 0) return `${header}\n\n${en.leader.weeklyEmpty}`;
  return `${header}\n\n${digest.items.map(itemLine).join("\n")}`;
}
