import { describe, expect, it } from "vitest";
import type { PlannerEntry } from "@/types/fitness";
import { generateWeeklyIcs } from "../icsExport";
import { getDayIsoInWeek, getLocalMondayIso } from "../weekDates";

describe("weekDates & .ics export in IST (UTC+5:30)", () => {
  it("computes Monday 2026-12-07 (not Sunday 2026-12-06) for early-morning IST dates", () => {
    // Thursday Dec 10, 2026 00:30 IST (which is Dec 9 19:00 UTC)
    const thuEarlyIst = new Date(2026, 11, 10, 0, 30, 0);
    expect(getLocalMondayIso(0, thuEarlyIst)).toBe("2026-12-07");

    // Monday Dec 7, 2026 00:15 IST (which is Dec 6 18:45 UTC — previously bugged by toISOString!)
    const monEarlyIst = new Date(2026, 11, 7, 0, 15, 0);
    expect(getLocalMondayIso(0, monEarlyIst)).toBe("2026-12-07");

    // Sunday Dec 13, 2026 belongs to the week starting Monday Dec 7, 2026
    const sunIst = new Date(2026, 11, 13, 23, 0, 0);
    expect(getLocalMondayIso(0, sunIst)).toBe("2026-12-07");
  });

  it("maps Mon-Sun and generates accurate local dates in .ics export", () => {
    const mon = "2026-12-07";
    expect(getDayIsoInWeek(mon, "mon")).toBe("2026-12-07");
    expect(getDayIsoInWeek(mon, "sun")).toBe("2026-12-13");

    const entries: PlannerEntry[] = [
      {
        id: "e1",
        weekStartIso: mon,
        day: "mon",
        kind: "workout",
        title: "Upper A",
        completed: false,
      },
      {
        id: "e2",
        weekStartIso: mon,
        day: "sun",
        kind: "rest",
        title: "Rest Day",
        completed: true,
      },
    ];

    const ics = generateWeeklyIcs(entries, mon);
    expect(ics).toContain("DTSTART;VALUE=DATE:20261207");
    expect(ics).toContain("DTEND;VALUE=DATE:20261208");
    expect(ics).toContain("DTSTART;VALUE=DATE:20261213");
    expect(ics).toContain("DTEND;VALUE=DATE:20261214");
  });
});
