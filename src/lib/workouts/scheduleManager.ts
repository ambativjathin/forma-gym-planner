import type {
  DayOfWeek,
  SplitId,
  WeeklySchedule,
  WorkoutSession,
} from "@/types/fitness";

const ORDERED_DAYS: DayOfWeek[] = [
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
  "sat",
  "sun",
];

const DEFAULT_DAY_SPREAD: Record<number, DayOfWeek[]> = {
  1: ["mon"],
  2: ["mon", "thu"],
  3: ["mon", "wed", "fri"],
  4: ["mon", "tue", "thu", "fri"],
  5: ["mon", "tue", "wed", "fri", "sat"],
  6: ["mon", "tue", "wed", "thu", "fri", "sat"],
};

export function getCanonicalDaysForSplit(
  splitId: SplitId,
  requestedDays: number
): number {
  switch (splitId) {
    case "full_body":
      return Math.max(1, Math.min(3, Math.round(requestedDays)));
    case "push_pull_legs":
      return 3;
    case "upper_lower":
      return 4;
    case "upper_lower_ppl":
      return 5;
    case "ppl_twice":
      return 6;
  }
}

export function formatSplitScheduleName(
  splitId: SplitId,
  dayCount: number
): string {
  const labels: Record<SplitId, string> = {
    full_body: "Full Body",
    push_pull_legs: "Push / Pull / Legs",
    upper_lower: "Upper / Lower",
    upper_lower_ppl: "Upper / Lower + PPL",
    ppl_twice: "Push / Pull / Legs 2x",
  };
  return `${labels[splitId]} (${dayCount}d)`;
}

export function buildScheduleFromSessions(
  name: string,
  splitId: SplitId,
  requestedDays: number,
  preferredDays: DayOfWeek[],
  sessions: WorkoutSession[],
  isActive: boolean,
  existingId?: string
): WeeklySchedule {
  const canonicalDays = getCanonicalDaysForSplit(splitId, requestedDays);
  const splitSessions = sessions.slice(0, canonicalDays);
  const targetDayCount =
    splitSessions.length > 0 ? splitSessions.length : canonicalDays;

  const activeDays =
    preferredDays.length >= targetDayCount
      ? preferredDays.slice(0, targetDayCount)
      : DEFAULT_DAY_SPREAD[targetDayCount] ??
        ORDERED_DAYS.slice(0, Math.min(targetDayCount, 6));

  const days = {} as WeeklySchedule["days"];
  let sessionIdx = 0;
  for (const d of ORDERED_DAYS) {
    if (activeDays.includes(d) && splitSessions.length > 0) {
      const sess = splitSessions[sessionIdx % splitSessions.length];
      days[d] = { type: "workout", sessionId: sess.id };
      sessionIdx++;
    } else {
      days[d] = { type: "rest" };
    }
  }

  const now = new Date().toISOString();
  return {
    id:
      existingId ??
      `sched_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    name,
    splitId,
    trainingDaysPerWeek: targetDayCount,
    days,
    isActive,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Reuses/updates an existing schedule for `splitId` if one exists, rather than
 * creating duplicate schedules every time the user switches splits.
 */
export function applySplitToSchedules(
  schedules: WeeklySchedule[],
  splitId: SplitId,
  requestedDays: number,
  preferredDays: DayOfWeek[],
  splitSessions: WorkoutSession[]
): WeeklySchedule[] {
  const dayCount = getCanonicalDaysForSplit(splitId, requestedDays);
  const matchingExisting = schedules.find((s) => s.splitId === splitId);
  const name =
    matchingExisting?.name && !/\(\d+d\)$/.test(matchingExisting.name)
      ? matchingExisting.name
      : formatSplitScheduleName(splitId, dayCount);

  const updated = buildScheduleFromSessions(
    name,
    splitId,
    dayCount,
    preferredDays,
    splitSessions,
    true,
    matchingExisting?.id
  );

  const others = schedules
    .filter((s) => s.id !== updated.id)
    .map((s) => ({ ...s, isActive: false }));

  return [updated, ...others];
}

/**
 * Safely removes exact duplicate schedules (same splitId & identical day-slot
 * signature or identical normalized name) while preserving unique custom schedules.
 */
export function deduplicateSchedules(
  schedules: WeeklySchedule[],
  sessions: WorkoutSession[]
): { schedules: WeeklySchedule[]; changed: boolean } {
  const validIds = new Set(sessions.map((s) => s.id));
  const seenKeys = new Set<string>();
  const cleaned: WeeklySchedule[] = [];
  let changed = false;

  for (const sched of schedules) {
    const daySig = ORDERED_DAYS.map((d) => {
      const slot = sched.days[d];
      return slot?.type === "workout"
        ? `w:${slot.sessionId ?? ""}`
        : slot?.type ?? "rest";
    }).join("|");
    const dedupKey = `${sched.name.trim().toLowerCase()}::${sched.splitId}::${daySig}`;

    if (seenKeys.has(dedupKey)) {
      changed = true;
      continue;
    }
    seenKeys.add(dedupKey);

    let idx = 0;
    const nextDays = { ...sched.days };
    for (const d of ORDERED_DAYS) {
      const slot = nextDays[d];
      if (
        slot?.type === "workout" &&
        (!slot.sessionId || !validIds.has(slot.sessionId))
      ) {
        if (sessions.length > 0) {
          nextDays[d] = {
            type: "workout",
            sessionId: sessions[idx % sessions.length].id,
          };
          idx++;
          changed = true;
        }
      }
    }

    // Also fix mismatched (Nd) labels where trainingDaysPerWeek != actual workout count
    const workoutCount = ORDERED_DAYS.filter(
      (d) => nextDays[d]?.type === "workout"
    ).length;
    let fixedName = sched.name;
    if (
      workoutCount > 0 &&
      /\(\d+d\)/.test(sched.name) &&
      !sched.name.includes(`(${workoutCount}d)`)
    ) {
      fixedName = sched.name.replace(/\(\d+d\)/, `(${workoutCount}d)`);
      changed = true;
    }

    cleaned.push({
      ...sched,
      name: fixedName,
      trainingDaysPerWeek: workoutCount || sched.trainingDaysPerWeek,
      days: nextDays,
    });
  }

  if (cleaned.length > 0 && !cleaned.some((s) => s.isActive)) {
    cleaned[0] = { ...cleaned[0], isActive: true };
    changed = true;
  }

  return { schedules: cleaned, changed };
}
