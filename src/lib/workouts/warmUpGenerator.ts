import type {
  ExerciseItem,
  ExperienceLevel,
  LiftLog,
  MuscleGroup,
  WorkoutSession,
} from "@/types/fitness";
import {
  DEFAULT_KG_CONSTRAINTS,
  convertWeightFromKg,
  convertWeightToKg,
  getSmallestPlateStep,
  roundToIncrement,
  type GymConstraints,
  type GymProfile,
  type WeightUnit,
} from "@/lib/equipment/types";
import {
  WARM_UP_DRILLS,
  type WarmUpDrill,
  type WarmUpJoint,
  type WarmUpSplitType,
} from "./warmUpDrills";

export interface RampUpSet {
  setNumber: number;
  targetWeightKg: number;
  displayWeight: string;
  percentOfWorking: number;
  reps: string;
  isBarOnly: boolean;
  isEstimate: boolean;
  note: string;
}

export interface GeneratedWarmUpPlan {
  splitType: WarmUpSplitType;
  estimatedMinutes: number; // always clamped within 5–10 min for standard sessions
  estimatedSeconds: number;
  general: WarmUpDrill[];
  mobility: WarmUpDrill[];
  rampUpExerciseName: string | null;
  rampUpIsMachine: boolean;
  rampUpSets: RampUpSet[];
  hasEstimate: boolean;
  safetyNote: string;
  educationalNote: string;
  removedForInjuries: string[];
}

const INJURY_SYNONYMS: Record<string, (WarmUpJoint | string)[]> = {
  shoulder: ["shoulder"],
  rotator: ["shoulder"],
  impingement: ["shoulder"],
  chest: ["shoulder"],
  knee: ["knee"],
  patella: ["knee"],
  acl: ["knee"],
  meniscus: ["knee"],
  back: ["lower_back"],
  "lower back": ["lower_back"],
  lumbar: ["lower_back"],
  spine: ["lower_back"],
  disc: ["lower_back"],
  sciatica: ["lower_back"],
  wrist: ["wrist"],
  carpal: ["wrist"],
  elbow: ["elbow"],
  tendon: ["elbow", "wrist"],
  tennis: ["elbow"],
  ankle: ["ankle"],
  achilles: ["ankle"],
  shin: ["ankle"],
  hip: ["hip"],
  groin: ["hip"],
  neck: ["neck"],
  cervical: ["neck"],
};

/** Detect injury tags from both structured selections and free-text entries. */
export function extractInjuryTags(injuries: string[]): Set<string> {
  const tags = new Set<string>();
  for (const raw of injuries) {
    const clean = raw.toLowerCase().trim();
    if (!clean) continue;
    for (const [needle, mapped] of Object.entries(INJURY_SYNONYMS)) {
      if (clean.includes(needle)) {
        for (const t of mapped) tags.add(t);
      }
    }
    // Also add exact normalized tokens for free-text fallback matching
    tags.add(clean);
  }
  return tags;
}

export function isDrillSafeForInjuries(
  drill: WarmUpDrill,
  injuryTags: Set<string>
): boolean {
  if (injuryTags.size === 0) return true;
  for (const contra of drill.contraindications) {
    const c = contra.toLowerCase();
    if (injuryTags.has(c)) return false;
  }
  for (const joint of drill.joints) {
    if (injuryTags.has(joint)) {
      // Only remove drills that list the joint as contraindicated OR match a free-text area on loaded/high-stress moves
      if (drill.contraindications.includes(joint)) return false;
    }
  }
  return true;
}

export function detectSplitType(
  sessionName: string,
  focusMuscles: MuscleGroup[]
): WarmUpSplitType {
  const name = sessionName.toLowerCase();
  if (name.includes("push")) return "push";
  if (name.includes("pull")) return "pull";
  if (name.includes("leg")) return "legs";
  if (name.includes("upper")) return "upper";
  if (name.includes("lower")) return "lower";
  if (name.includes("full body") || name.includes("full_body")) return "full_body";

  const hasPush = focusMuscles.some((m) => m === "chest" || m === "shoulders" || m === "triceps");
  const hasPull = focusMuscles.some((m) => m === "back" || m === "biceps" || m === "forearms");
  const hasLower = focusMuscles.some((m) =>
    ["quads", "hamstrings", "glutes", "calves"].includes(m)
  );

  if (hasLower && (hasPush || hasPull)) return "full_body";
  if (hasLower && !hasPush && !hasPull) return "legs";
  if (hasPush && hasPull) return "upper";
  if (hasPush) return "push";
  if (hasPull) return "pull";
  return "custom";
}

function isBodyweightExercise(ex: ExerciseItem): boolean {
  const name = ex.name.toLowerCase();
  if (ex.equipmentRaw?.toLowerCase() === "body weight") return true;
  if (ex.equipment.length === 1 && ex.equipment[0] === "bodyweight") return true;
  if (/\b(push-?up|pull-?up|chin-?up|plank|dip|crunch|dead bug|bird-?dog|glute bridge)\b/i.test(name)) {
    return !/\b(weighted|machine|cable|assisted|barbell|dumbbell)\b/i.test(name);
  }
  return false;
}

function isIsolationExercise(ex: ExerciseItem): boolean {
  const name = ex.name.toLowerCase();
  return /\b(curl|raise|fly|flye|extension|kickback|shrug|pushdown|crossover|pullover|abduction|adduction|calf)\b/i.test(
    name
  );
}

function isMachineExercise(ex: ExerciseItem): boolean {
  const name = ex.name.toLowerCase();
  if (ex.equipmentRaw?.toLowerCase().includes("machine")) return true;
  if (ex.equipmentRaw?.toLowerCase() === "sled machine") return true;
  return /\b(machine|leg press|hack squat|smith|cable|pulldown|pec deck|butterfly|assisted)\b/i.test(
    name
  );
}

function isBarbellExercise(ex: ExerciseItem): boolean {
  const name = ex.name.toLowerCase();
  if (isMachineExercise(ex)) return false;
  if (ex.equipmentRaw?.toLowerCase().includes("barbell")) return true;
  return /\b(barbell|bench press|back squat|front squat|deadlift|overhead press|romanian deadlift|bent-over row)\b/i.test(
    name
  );
}

/** Find the first loaded compound exercise of the session (skips bodyweight & isolation starters). */
export function selectFirstLoadedCompound(
  exercises: ExerciseItem[]
): ExerciseItem | null {
  for (const ex of exercises) {
    if (!isBodyweightExercise(ex) && !isIsolationExercise(ex)) {
      return ex;
    }
  }
  // Fallback to first non-bodyweight exercise if session is entirely isolation
  return exercises.find((ex) => !isBodyweightExercise(ex)) ?? null;
}

function formatUnit(val: number, unit: WeightUnit): string {
  const clean = Number.isInteger(val) ? String(val) : val.toFixed(1).replace(/\.0$/, "");
  return `${clean} ${unit}`;
}

export function generateRampUpSets(options: {
  exercise: ExerciseItem | null;
  lastLiftLog?: LiftLog | null;
  experience: ExperienceLevel;
  constraints?: GymConstraints;
}): { sets: RampUpSet[]; isMachine: boolean; hasEstimate: boolean } {
  const { exercise, lastLiftLog, experience } = options;
  if (!exercise) return { sets: [], isMachine: false, hasEstimate: false };

  const constraints = options.constraints ?? DEFAULT_KG_CONSTRAINTS;
  const unit = constraints.weightUnit;
  const isMachine = isMachineExercise(exercise);
  const isBarbell = isBarbellExercise(exercise);
  const barWeightInUnit = constraints.barbellWeight;
  const stepInUnit = isBarbell
    ? getSmallestPlateStep(constraints.availablePlates)
    : constraints.dumbbellIncrement;

  const hasHistory = Boolean(lastLiftLog && lastLiftLog.weightKg > 0);
  const workingKg = hasHistory
    ? lastLiftLog!.weightKg
    : exercise.weightKg && exercise.weightKg > 0
    ? exercise.weightKg
    : isBarbell
    ? convertWeightToKg(barWeightInUnit * 1.4, unit)
    : isMachine
    ? 30
    : 12;

  const isEstimate = !hasHistory;
  const workingInUnit = convertWeightFromKg(workingKg, unit);
  const minFloorInUnit = isBarbell ? Math.min(barWeightInUnit, workingInUnit) : Math.min(stepInUnit, workingInUnit);

  // Beginner with no history on barbell: bar only + 1 light set
  if (experience === "beginner" && isEstimate && isBarbell) {
    const lightWeight = Math.min(
      workingInUnit,
      Math.max(barWeightInUnit, roundToIncrement(workingInUnit * 0.75, stepInUnit))
    );
    const rawList: { w: number; reps: string; pct: number; barOnly: boolean; note: string }[] = [
      { w: barWeightInUnit, reps: "8–10", pct: Math.round((barWeightInUnit / Math.max(workingInUnit, 1)) * 100), barOnly: true, note: "Empty bar (estimate)" },
    ];
    if (lightWeight > barWeightInUnit) {
      rawList.push({
        w: lightWeight,
        reps: "5",
        pct: Math.round((lightWeight / Math.max(workingInUnit, 1)) * 100),
        barOnly: false,
        note: "Light groove set (estimate)",
      });
    }
    return {
      isMachine: false,
      hasEstimate: true,
      sets: rawList.map((r, i) => ({
        setNumber: i + 1,
        targetWeightKg: convertWeightToKg(r.w, unit),
        displayWeight: formatUnit(r.w, unit),
        percentOfWorking: Math.min(100, r.pct),
        reps: r.reps,
        isBarOnly: r.barOnly,
        isEstimate: true,
        note: r.note,
      })),
    };
  }

  // Machines get 1 or 2 light sets
  const planSpecs = isMachine
    ? [
        { pct: 0.45, reps: "8–10", label: "Light feel set" },
        { pct: 0.7, reps: "5", label: "Moderate ramp" },
      ]
    : [
        { pct: 0.5, reps: "8", label: "Easy groove" },
        { pct: 0.7, reps: "5", label: "Moderate ramp" },
        { pct: 0.85, reps: "2–3", label: "Potentiation" },
      ];

  const seenRounded = new Set<number>();
  const built: RampUpSet[] = [];

  for (const spec of planSpecs) {
    let target = roundToIncrement(workingInUnit * spec.pct, stepInUnit);
    // Clamp strictly: never below empty bar (for barbell) and never above working weight
    if (target < minFloorInUnit) target = minFloorInUnit;
    if (target > workingInUnit) target = workingInUnit;
    // Drop ramp sets equal to working weight if we already have at least 1 set,
    // and drop duplicate sets that collide after rounding.
    if (seenRounded.has(target)) continue;
    if (target === workingInUnit && built.length > 0) continue;
    seenRounded.add(target);

    const isBarOnly = isBarbell && target === barWeightInUnit;
    built.push({
      setNumber: built.length + 1,
      targetWeightKg: convertWeightToKg(target, unit),
      displayWeight: formatUnit(target, unit),
      percentOfWorking: Math.min(100, Math.round((target / Math.max(workingInUnit, 1)) * 100)),
      reps: spec.reps,
      isBarOnly,
      isEstimate,
      note: `${isBarOnly ? "Empty bar" : spec.label}${isEstimate ? " (estimate)" : ""}`,
    });
  }

  return { sets: built, isMachine, hasEstimate: isEstimate };
}

export interface GenerateWarmUpInput {
  session: Pick<WorkoutSession, "name" | "focusMuscles" | "exercises">;
  gym?: GymProfile | null;
  experience: ExperienceLevel;
  minutesPerSession?: number;
  injuries?: string[];
  liftLogs?: LiftLog[];
  forceSplitType?: WarmUpSplitType;
}

export function generateSessionWarmUp(input: GenerateWarmUpInput): GeneratedWarmUpPlan {
  const {
    session,
    gym,
    experience,
    minutesPerSession = 45,
    injuries = [],
    liftLogs = [],
    forceSplitType,
  } = input;

  const splitType = forceSplitType ?? detectSplitType(session.name, session.focusMuscles);
  const availableEq = new Set<string>(gym?.selectedEquipmentIds ?? []);
  const injuryTags = extractInjuryTags(injuries);
  const removedForInjuries: string[] = [];

  const hasRequiredEquipment = (drill: WarmUpDrill): boolean => {
    if (drill.equipmentNeeded.length === 0) return true;
    return drill.equipmentNeeded.some((id) => availableEq.has(id));
  };

  // 1. General warm-up (3–5 min target; prefer equipment they have, else bodyweight)
  const generalEquip = WARM_UP_DRILLS.filter(
    (d) =>
      d.phase === "general" &&
      d.equipmentNeeded.length > 0 &&
      hasRequiredEquipment(d) &&
      d.splitTags.includes(splitType)
  );
  const generalSafeEquip = generalEquip.filter((d) => {
    const safe = isDrillSafeForInjuries(d, injuryTags);
    if (!safe) removedForInjuries.push(d.name);
    return safe;
  });

  const generalBodyweight = WARM_UP_DRILLS.filter(
    (d) =>
      d.phase === "general" &&
      d.equipmentNeeded.length === 0 &&
      d.splitTags.includes(splitType)
  );
  const generalSafeBw = generalBodyweight.filter((d) => {
    const safe = isDrillSafeForInjuries(d, injuryTags);
    if (!safe) removedForInjuries.push(d.name);
    return safe;
  });

  const chosenGeneral: WarmUpDrill[] = [];
  if (generalSafeEquip.length > 0) {
    chosenGeneral.push(generalSafeEquip[0]);
  } else if (generalSafeBw.length > 0) {
    chosenGeneral.push(generalSafeBw[0]);
    // Add a second short bodyweight move if first is < 150s
    if (generalSafeBw[0].estimatedSeconds < 150 && generalSafeBw[1]) {
      chosenGeneral.push(generalSafeBw[1]);
    }
  } else {
    // Ultimate safe fallback
    const march = WARM_UP_DRILLS.find((d) => d.id === "gen-march-in-place");
    if (march) chosenGeneral.push(march);
  }

  // 2. Dynamic mobility (split/muscle specific, no long static stretches)
  const mobilityCandidates = WARM_UP_DRILLS.filter(
    (d) => d.phase === "mobility" && hasRequiredEquipment(d) && d.splitTags.includes(splitType)
  );
  const mobilitySafe = mobilityCandidates.filter((d) => {
    const safe = isDrillSafeForInjuries(d, injuryTags);
    if (!safe) removedForInjuries.push(d.name);
    return safe;
  });

  const targetMobilityCount = minutesPerSession <= 35 ? 3 : 4;
  const chosenMobility = mobilitySafe.slice(0, targetMobilityCount);

  // Ensure at least 2 mobility drills even under heavy injury filters
  if (chosenMobility.length < 2) {
    const fallbackMob = WARM_UP_DRILLS.filter(
      (d) =>
        d.phase === "mobility" &&
        d.equipmentNeeded.length === 0 &&
        !chosenMobility.some((c) => c.id === d.id) &&
        isDrillSafeForInjuries(d, injuryTags)
    );
    while (chosenMobility.length < 2 && fallbackMob.length > 0) {
      chosenMobility.push(fallbackMob.shift()!);
    }
  }

  // 3. Ramp-up sets on first loaded compound exercise
  const firstCompound = selectFirstLoadedCompound(session.exercises);
  const matchingLog = firstCompound
    ? liftLogs
        .filter((l) => l.exerciseName.toLowerCase() === firstCompound.name.toLowerCase())
        .sort((a, b) => b.date.localeCompare(a.date))[0] ?? null
    : null;

  const ramp = generateRampUpSets({
    exercise: firstCompound,
    lastLiftLog: matchingLog,
    experience,
    constraints: gym?.constraints,
  });

  const generalSec = chosenGeneral.reduce((acc, d) => acc + d.estimatedSeconds, 0);
  const mobilitySec = chosenMobility.reduce((acc, d) => acc + d.estimatedSeconds, 0);
  const rampSec = ramp.sets.length * 45;
  const rawTotalSec = generalSec + mobilitySec + rampSec;
  const clampedMinutes = Math.max(5, Math.min(10, Math.round(rawTotalSec / 60)));

  return {
    splitType,
    estimatedMinutes: clampedMinutes,
    estimatedSeconds: rawTotalSec,
    general: chosenGeneral,
    mobility: chosenMobility,
    rampUpExerciseName: firstCompound?.name ?? null,
    rampUpIsMachine: ramp.isMachine,
    rampUpSets: ramp.sets,
    hasEstimate: ramp.hasEstimate,
    safetyNote:
      "Pain? Stop and skip any drill that causes sharp discomfort. A warm-up helps you feel prepared and move smoothly, though it cannot guarantee injury prevention.",
    educationalNote:
      "Dynamic warm-up: raise core temperature, move joints through range, and ease into your first compound lift. Save longer static stretches for after training.",
    removedForInjuries: [...new Set(removedForInjuries)],
  };
}
