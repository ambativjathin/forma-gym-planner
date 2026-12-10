import type { PlannerEntry } from "@/types/fitness";
import { addDaysToLocalIso, getDayIsoInWeek } from "./weekDates";

function toIcsCompactDate(isoDate: string): string {
  return isoDate.replace(/-/g, "");
}

function escapeIcs(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,");
}

export function generateWeeklyIcs(
  entries: PlannerEntry[],
  weekStartIso: string
): string {
  const now = new Date();
  const stampDate = `${now.getUTCFullYear()}${String(
    now.getUTCMonth() + 1
  ).padStart(2, "0")}${String(now.getUTCDate()).padStart(2, "0")}T${String(
    now.getUTCHours()
  ).padStart(2, "0")}${String(now.getUTCMinutes()).padStart(2, "0")}00Z`;

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Forma Gym & Diet Planner//EN",
    "CALSCALE:GREGORIAN",
  ];

  for (const entry of entries) {
    const startIso = getDayIsoInWeek(weekStartIso, entry.day);
    const endIso = addDaysToLocalIso(startIso, 1);

    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${entry.id}@forma-planner.local`);
    lines.push(`DTSTAMP:${stampDate}`);
    lines.push(`DTSTART;VALUE=DATE:${toIcsCompactDate(startIso)}`);
    lines.push(`DTEND;VALUE=DATE:${toIcsCompactDate(endIso)}`);
    lines.push(
      `SUMMARY:${escapeIcs(`[${entry.kind.toUpperCase()}] ${entry.title}`)}`
    );
    lines.push(`STATUS:${entry.completed ? "CONFIRMED" : "TENTATIVE"}`);
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}
