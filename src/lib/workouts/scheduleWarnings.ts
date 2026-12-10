import type {
  DayOfWeek,
  MuscleGroup,
  ScheduleWarning,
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

const DAY_LABELS: Record<DayOfWeek, string> = {
  mon: "Mon",
  tue: "Tue",
  wed: "Wed",
  thu: "Thu",
  fri: "Fri",
  sat: "Sat",
  sun: "Sun",
};

export function analyzeScheduleWarnings(
  schedule: WeeklySchedule,
  sessions: WorkoutSession[]
): ScheduleWarning[] {
  const warnings: ScheduleWarning[] = [];
  const sessionMap = new Map(sessions.map((s) => [s.id, s]));

  // 1. Check for no rest day
  const restOrRecoveryCount = ORDERED_DAYS.filter(
    (d) =>
      schedule.days[d]?.type === "rest" ||
      schedule.days[d]?.type === "recovery"
  ).length;

  if (restOrRecoveryCount === 0) {
    warnings.push({
      id: "no_rest_day",
      severity: "warning",
      title: "No rest day scheduled",
      message:
        "All 7 days are set to workouts. Consider at least 1 rest or light recovery day to support central nervous system and tissue recovery.",
    });
  }

  // 2. Back-to-back hard muscle training
  const backToBackPairs = new Set<string>();
  for (let i = 0; i < ORDERED_DAYS.length; i++) {
    const today = ORDERED_DAYS[i];
    const nextDay = ORDERED_DAYS[(i + 1) % ORDERED_DAYS.length];
    const s1 =
      schedule.days[today]?.type === "workout" && schedule.days[today].sessionId
        ? sessionMap.get(schedule.days[today].sessionId!)
        : undefined;
    const s2 =
      schedule.days[nextDay]?.type === "workout" &&
      schedule.days[nextDay].sessionId
        ? sessionMap.get(schedule.days[nextDay].sessionId!)
        : undefined;

    if (!s1 || !s2) continue;

    const m1 = new Set(s1.exercises.map((e) => e.primaryMuscle));
    const m2 = new Set(s2.exercises.map((e) => e.primaryMuscle));
    for (const muscle of m1) {
      if (m2.has(muscle)) {
        const key = `${muscle}_${today}_${nextDay}`;
        if (!backToBackPairs.has(key)) {
          backToBackPairs.add(key);
          warnings.push({
            id: `b2b_${key}`,
            severity: "warning",
            title: `Back-to-back ${muscle} training`,
            message: `${muscle.charAt(0).toUpperCase() + muscle.slice(1)} is trained on both ${DAY_LABELS[today]} and ${DAY_LABELS[nextDay]}. Consider spacing hard sessions 48h apart.`,
          });
        }
      }
    }
  }

  // 3. Weekly sets per muscle (undertrained / overloaded)
  const weeklySets: Partial<Record<MuscleGroup, number>> = {};
  for (const day of ORDERED_DAYS) {
    const slot = schedule.days[day];
    if (slot?.type === "workout" && slot.sessionId) {
      const sess = sessionMap.get(slot.sessionId);
      if (sess) {
        for (const ex of sess.exercises) {
          weeklySets[ex.primaryMuscle] =
            (weeklySets[ex.primaryMuscle] ?? 0) + ex.sets;
        }
      }
    }
  }

  const majorMuscles: MuscleGroup[] = [
    "chest",
    "back",
    "shoulders",
    "quads",
    "hamstrings",
  ];
  for (const m of majorMuscles) {
    const sets = weeklySets[m] ?? 0;
    if (sets > 0 && sets < 4) {
      warnings.push({
        id: `under_${m}`,
        severity: "info",
        title: `Low weekly volume for ${m}`,
        message: `${m} currently has ${sets} direct sets/week. Most guidelines suggest 6–12+ sets/week for balanced progress.`,
      });
    } else if (sets > 22) {
      warnings.push({
        id: `over_${m}`,
        severity: "warning",
        title: `High weekly volume for ${m}`,
        message: `${m} has ${sets} direct sets/week, which may exceed recovery capacity for most lifters.`,
      });
    }
  }

  return warnings;
}
