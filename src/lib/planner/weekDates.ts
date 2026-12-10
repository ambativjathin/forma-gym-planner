import type { DayOfWeek } from "@/types/fitness";

export function formatLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Returns the local Monday YYYY-MM-DD for the week containing `referenceDate`,
 * shifted by `offsetWeeks`. Never uses UTC `.toISOString()` so timezones like
 * IST (UTC+5:30) never shift Monday back to Sunday.
 */
export function getLocalMondayIso(
  offsetWeeks = 0,
  referenceDate: Date = new Date()
): string {
  const day = referenceDate.getDay(); // 0 = Sun, 1 = Mon .. 6 = Sat
  const diffToMon = (day === 0 ? -6 : 1 - day) + offsetWeeks * 7;
  const monday = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate() + diffToMon
  );
  return formatLocalIsoDate(monday);
}

const DAY_OFFSETS: Record<DayOfWeek, number> = {
  mon: 0,
  tue: 1,
  wed: 2,
  thu: 3,
  fri: 4,
  sat: 5,
  sun: 6,
};

export function addDaysToLocalIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + days);
  return formatLocalIsoDate(dt);
}

export function getDayIsoInWeek(weekStartMondayIso: string, day: DayOfWeek): string {
  return addDaysToLocalIso(weekStartMondayIso, DAY_OFFSETS[day] ?? 0);
}
