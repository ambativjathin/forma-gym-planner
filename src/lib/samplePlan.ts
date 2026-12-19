export interface SharedPlanDay {
  day: string;
  kind: "workout" | "rest" | "meal";
  title: string;
  focus?: string;
}

export interface SharedPlanPayload {
  title: string;
  weekStartIso: string;
  dietNote?: string;
  days: SharedPlanDay[];
}

/**
 * Fixed, read-only sample weekly plan fixture.
 * Used by /share?sample=1 and the landing page preview image.
 * Never reads or merges any real user data or localStorage.
 */
export const SAMPLE_PLAN: SharedPlanPayload = {
  title: "Sample 4-Day Upper / Lower Plan",
  weekStartIso: "Example Week (Mon–Sun)",
  dietNote: "Vegetarian sample · ~2,100 kcal target (illustrative only)",
  days: [
    {
      day: "MON",
      kind: "workout",
      focus: "Upper A",
      title: "Bench Press, Row, OHP, Curls",
    },
    {
      day: "TUE",
      kind: "workout",
      focus: "Lower A",
      title: "Squat, RDL, Split Squat, Calves",
    },
    {
      day: "WED",
      kind: "rest",
      focus: "Recovery",
      title: "Rest & Light Mobility (15 min)",
    },
    {
      day: "THU",
      kind: "workout",
      focus: "Upper B",
      title: "Incline DB Press, Pulldown, Lateral Raise",
    },
    {
      day: "FRI",
      kind: "workout",
      focus: "Lower B",
      title: "Leg Press, Hamstring Curl, Glute Bridge",
    },
    {
      day: "SAT",
      kind: "meal",
      focus: "Prep",
      title: "Batch-Cook Prep + Easy Walk",
    },
    {
      day: "SUN",
      kind: "rest",
      focus: "Recovery",
      title: "Rest Day",
    },
  ],
};

/**
 * Resolves the payload for /share.
 * When sample=1, ALWAYS returns a clone of the fixed SAMPLE_PLAN fixture
 * and ignores any `plan` query parameter or user state.
 */
export function resolveSharedPlan(
  isSample: boolean,
  rawPlanParam: string | null
): SharedPlanPayload | null {
  if (isSample) {
    return {
      ...SAMPLE_PLAN,
      days: SAMPLE_PLAN.days.map((d) => ({ ...d })),
    };
  }
  if (!rawPlanParam) return null;
  try {
    const decoded =
      typeof atob === "function"
        ? decodeURIComponent(escape(atob(rawPlanParam)))
        : Buffer.from(rawPlanParam, "base64").toString("utf8");
    const parsed = JSON.parse(decoded) as Partial<SharedPlanPayload>;
    if (!parsed || typeof parsed !== "object") return null;
    return {
      title: typeof parsed.title === "string" ? parsed.title : "Shared Plan",
      weekStartIso:
        typeof parsed.weekStartIso === "string" ? parsed.weekStartIso : "",
      days: Array.isArray(parsed.days) ? parsed.days : [],
    };
  } catch {
    return null;
  }
}
