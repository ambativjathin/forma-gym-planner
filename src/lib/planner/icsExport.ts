import type { DayOfWeek, PlannerEntry } from "@/types/fitness";

const DAY_OFFSETS: Record<DayOfWeek, number> = {
  mon: 0,
  tue: 1,
  wed: 2,
  thu: 3,
  fri: 4,
  sat: 5,
  sun: 6,
};

function formatIcsDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}${m}${d}`;
}

function escapeIcs(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,");
}

export function generateWeeklyIcs(
  entries: PlannerEntry[],
  weekStartIso: string
): string {
  const baseDate = new Date(`${weekStartIso}T09:00:00Z`);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Forma Gym & Diet Planner//EN",
    "CALSCALE:GREGORIAN",
  ];

  for (const entry of entries) {
    const offset = DAY_OFFSETS[entry.day] ?? 0;
    const eventDate = new Date(baseDate.getTime() + offset * 86400000);
    const nextDate = new Date(eventDate.getTime() + 86400000);
    const dtStart = formatIcsDate(eventDate);
    const dtEnd = formatIcsDate(nextDate);

    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${entry.id}@forma-planner.local`);
    lines.push(`DTSTAMP:${formatIcsDate(new Date())}T000000Z`);
    lines.push(`DTSTART;VALUE=DATE:${dtStart}`);
    lines.push(`DTEND;VALUE=DATE:${dtEnd}`);
    lines.push(
      `SUMMARY:${escapeIcs(`[${entry.kind.toUpperCase()}] ${entry.title}`)}`
    );
    lines.push(
      `STATUS:${entry.completed ? "CONFIRMED" : "TENTATIVE"}`
    );
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}
