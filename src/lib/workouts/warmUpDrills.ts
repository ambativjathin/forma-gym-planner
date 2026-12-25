import type { MuscleGroup } from "@/types/fitness";

export type WarmUpSplitType =
  | "push"
  | "pull"
  | "legs"
  | "upper"
  | "lower"
  | "full_body"
  | "custom";

export type WarmUpJoint =
  | "shoulder"
  | "thoracic"
  | "hip"
  | "knee"
  | "ankle"
  | "wrist"
  | "elbow"
  | "lower_back"
  | "neck";

export type WarmUpPhase = "general" | "mobility" | "ramp_up";

export interface WarmUpDrill {
  id: string;
  name: string;
  phase: WarmUpPhase;
  joints: WarmUpJoint[];
  muscles: MuscleGroup[];
  splitTags: WarmUpSplitType[];
  /** Equipment IDs from public/data/equipment.json. Any match satisfies the drill; empty means bodyweight. */
  equipmentNeeded: string[];
  contraindications: string[];
  timedSeconds?: number;
  sets: number;
  reps?: string;
  estimatedSeconds: number;
  steps: string[];
  cue: string;
  sourceLabel: string;
}

const d = (
  id: string,
  name: string,
  phase: WarmUpPhase,
  joints: WarmUpJoint[],
  muscles: MuscleGroup[],
  splitTags: WarmUpSplitType[],
  equipmentNeeded: string[],
  contraindications: string[],
  opts: {
    timedSeconds?: number;
    sets: number;
    reps?: string;
    estimatedSeconds: number;
    steps: string[];
    cue: string;
    sourceLabel?: string;
  }
): WarmUpDrill => ({
  id,
  name,
  phase,
  joints,
  muscles,
  splitTags,
  equipmentNeeded,
  contraindications,
  timedSeconds: opts.timedSeconds,
  sets: opts.sets,
  reps: opts.reps,
  estimatedSeconds: opts.estimatedSeconds,
  steps: opts.steps,
  cue: opts.cue,
  sourceLabel: opts.sourceLabel ?? "Forma original warm-up curation",
});

/** 44 curated warm-up drills written in Forma's own wording (no copied text, no GIFs). */
export const WARM_UP_DRILLS: WarmUpDrill[] = [
  // ── GENERAL WARM-UP: CARDIO EQUIPMENT (7) ─────────────────────────────
  d("gen-treadmill-walk", "Easy Incline Treadmill Walk", "general", ["hip", "knee", "ankle"], ["quads", "hamstrings", "calves", "glutes"], ["push", "pull", "legs", "upper", "lower", "full_body", "custom"], ["cardio-treadmill", "cardio-curved-treadmill"], ["ankle"], {
    timedSeconds: 210, sets: 1, estimatedSeconds: 210,
    steps: ["Set a gentle incline (2–4%) and comfortable brisk pace.", "Swing arms naturally and breathe steadily through the nose.", "Keep posture tall with relaxed shoulders."],
    cue: "Conversational pace — warm, not winded.",
  }),
  d("gen-bike-spin", "Easy Stationary Cycling", "general", ["hip", "knee", "ankle"], ["quads", "hamstrings", "calves"], ["push", "pull", "legs", "upper", "lower", "full_body", "custom"], ["cardio-upright-bike", "cardio-spin-bike", "cardio-recumbent-bike"], [], {
    timedSeconds: 210, sets: 1, estimatedSeconds: 210,
    steps: ["Adjust seat height so your knee stays slightly bent at the bottom.", "Pedal at light resistance, 75–90 rpm.", "Gradually warm up your legs and raise heart rate slightly."],
    cue: "Smooth circles, easy resistance.",
  }),
  d("gen-air-bike", "Light Air Bike Spin", "general", ["shoulder", "elbow", "hip", "knee"], ["quads", "shoulders", "back", "core"], ["push", "pull", "upper", "full_body", "custom"], ["cardio-air-bike"], [], {
    timedSeconds: 180, sets: 1, estimatedSeconds: 180,
    steps: ["Sit upright and hold both handles lightly.", "Push and pull with arms while pedaling smoothly.", "Stay at an easy pace that raises body temperature gradually."],
    cue: "Easy effort — save your lungs for lifting.",
  }),
  d("gen-rower", "Easy Rowing Ergometer", "general", ["hip", "knee", "shoulder", "lower_back"], ["back", "quads", "hamstrings", "core"], ["pull", "upper", "lower", "full_body", "custom"], ["cardio-rower"], ["lower_back"], {
    timedSeconds: 210, sets: 1, estimatedSeconds: 210,
    steps: ["Drive with the legs first, lean slightly back, then pull the handle to lower ribs.", "Return in reverse order: arms, torso, then bend knees.", "Keep strokes unhurried at 20–24 strokes/min."],
    cue: "Legs, hinge, pull — relaxed grip.",
  }),
  d("gen-elliptical", "Easy Elliptical Glide", "general", ["hip", "knee", "ankle", "shoulder"], ["quads", "glutes", "shoulders"], ["push", "pull", "legs", "upper", "lower", "full_body", "custom"], ["cardio-elliptical", "cardio-arc-trainer"], [], {
    timedSeconds: 210, sets: 1, estimatedSeconds: 210,
    steps: ["Keep heels down and push evenly through the midfoot.", "Use light handle pressure for gentle upper-body movement.", "Maintain steady nasal breathing throughout."],
    cue: "Light resistance, upright chest.",
  }),
  d("gen-jump-rope", "Light Jump Rope", "general", ["ankle", "knee", "wrist", "shoulder"], ["calves", "shoulders", "forearms"], ["push", "pull", "legs", "upper", "lower", "full_body", "custom"], ["cardio-jump-rope-speed", "cardio-jump-rope-weighted"], ["knee", "ankle"], {
    timedSeconds: 150, sets: 1, estimatedSeconds: 150,
    steps: ["Keep elbows tucked near your ribs and turn the rope from the wrists.", "Make small, quiet hops on the balls of your feet.", "Pause briefly to shake out calves if they tighten."],
    cue: "Low, quiet hops and loose wrists.",
  }),
  d("gen-stair-climber", "Slow Stair Climber", "general", ["hip", "knee", "ankle"], ["glutes", "quads", "calves"], ["legs", "lower", "full_body", "custom"], ["cardio-stair-climber", "cardio-mini-stepper"], ["knee"], {
    timedSeconds: 180, sets: 1, estimatedSeconds: 180,
    steps: ["Step deliberately with the whole foot on each stair.", "Avoid leaning heavily on the rails; use fingertips for balance only.", "Stay at a calm, low level."],
    cue: "Whole foot down, tall torso.",
  }),

  // ── GENERAL WARM-UP: BODYWEIGHT FALLBACKS (5) ─────────────────────────
  d("gen-march-in-place", "Brisk March with Arm Swings", "general", ["hip", "knee", "ankle", "shoulder"], ["quads", "glutes", "shoulders", "core"], ["push", "pull", "legs", "upper", "lower", "full_body", "custom"], [], [], {
    timedSeconds: 150, sets: 1, estimatedSeconds: 150,
    steps: ["Stand tall and lift knees toward hip height alternately.", "Swing the opposite arm forward and back naturally.", "Keep tempo brisk enough to feel warm."],
    cue: "Opposite arm, opposite knee, stay light.",
  }),
  d("gen-jumping-jacks", "Jumping Jacks (Low-Impact Option)", "general", ["shoulder", "hip", "knee", "ankle"], ["calves", "shoulders", "glutes"], ["push", "pull", "legs", "upper", "lower", "full_body", "custom"], [], ["knee", "ankle"], {
    timedSeconds: 90, sets: 1, estimatedSeconds: 90,
    steps: ["Step or hop feet out while raising arms overhead.", "Return feet together and lower arms smoothly.", "Keep knees soft and land quietly."],
    cue: "Step side-to-side if you prefer zero impact.",
  }),
  d("gen-step-jacks", "No-Impact Step Jacks", "general", ["shoulder", "hip"], ["shoulders", "glutes", "core"], ["push", "pull", "legs", "upper", "lower", "full_body", "custom"], [], [], {
    timedSeconds: 120, sets: 1, estimatedSeconds: 120,
    steps: ["Step your right foot out while sweeping both arms overhead.", "Return to center, then repeat to the left.", "Keep rhythm brisk and controlled."],
    cue: "Continuous tempo, zero joint impact.",
  }),
  d("gen-high-knees-slow", "Controlled High-Knee Walk", "general", ["hip", "knee", "ankle"], ["quads", "glutes", "core"], ["legs", "lower", "full_body", "custom"], [], ["hip"], {
    timedSeconds: 90, sets: 1, estimatedSeconds: 90,
    steps: ["Drive one knee up toward your chest while rising gently on the standing foot.", "Alternate legs smoothly while bracing your core.", "Avoid rounding the lower back."],
    cue: "Tall chest, pull knee up without leaning back.",
  }),
  d("gen-arm-march-shadow", "Easy Shadow Boxing & Footwork", "general", ["shoulder", "elbow", "thoracic", "hip", "ankle"], ["shoulders", "core", "calves"], ["push", "pull", "upper", "full_body", "custom"], [], [], {
    timedSeconds: 120, sets: 1, estimatedSeconds: 120,
    steps: ["Shift weight gently from foot to foot in a soft athletic stance.", "Throw light, relaxed straight punches and cross-body reaches.", "Let your ribcage rotate smoothly with each reach."],
    cue: "Loose shoulders, playful tempo.",
  }),

  // ── DYNAMIC MOBILITY: PUSH / SHOULDER / THORACIC (9) ──────────────────
  d("mob-shoulder-circles", "Forward & Backward Shoulder Circles", "mobility", ["shoulder", "thoracic"], ["shoulders", "back"], ["push", "pull", "upper", "full_body", "custom"], [], [], {
    sets: 2, reps: "10 each direction", estimatedSeconds: 45,
    steps: ["Stand tall with arms relaxed at your sides.", "Roll shoulders slowly up, back, and down in full smooth circles.", "Reverse direction after completing the first set."],
    cue: "Big, smooth circles without shrugging your neck.",
  }),
  d("mob-arm-circles", "Controlled Arm Circles", "mobility", ["shoulder"], ["shoulders", "chest"], ["push", "upper", "full_body", "custom"], [], ["shoulder"], {
    sets: 2, reps: "10/direction", estimatedSeconds: 45,
    steps: ["Extend arms straight out to your sides at shoulder height.", "Start with small circles and gradually widen the arc.", "Reverse direction cleanly."],
    cue: "Keep ribs down while arms sweep.",
  }),
  d("mob-band-pull-apart", "Band Pull-Aparts", "mobility", ["shoulder", "thoracic"], ["shoulders", "back"], ["push", "pull", "upper", "full_body", "custom"], ["band-pullup-assist", "band-flat-therapy", "band-tube-handles"], [], {
    sets: 2, reps: "12–15", estimatedSeconds: 55,
    steps: ["Hold a light band at shoulder height with straight arms.", "Pull the band apart until it lightly touches your chest by squeezing shoulder blades together.", "Control the return slowly without letting shoulders shrug."],
    cue: "Lead with shoulder blades, not lower back arch.",
  }),
  d("mob-wall-slides", "Scapular Wall Slides", "mobility", ["shoulder", "thoracic"], ["shoulders", "back"], ["push", "upper", "full_body", "custom"], [], ["shoulder"], {
    sets: 2, reps: "10", estimatedSeconds: 60,
    steps: ["Stand with back, head, and ribs gently resting against a wall.", "Bring elbows and backs of hands toward the wall in a goal-post shape.", "Slide arms upward as far as comfortable without arching your back, then return."],
    cue: "Keep lower ribs softly tucked.",
  }),
  d("mob-scapular-pushups", "Scapular Push-Ups", "mobility", ["shoulder", "thoracic", "wrist"], ["chest", "shoulders", "core"], ["push", "upper", "full_body", "custom"], [], ["wrist"], {
    sets: 2, reps: "10–12", estimatedSeconds: 50,
    steps: ["Hold a high plank (or incline hands on a bench) with elbows straight.", "Let your chest sink slightly so shoulder blades draw together.", "Push the floor away to spread shoulder blades wide around the ribs."],
    cue: "Arms stay straight — only the shoulder blades move.",
  }),
  d("mob-open-book", "Side-Lying Thoracic Open-Books", "mobility", ["thoracic", "shoulder"], ["back", "chest", "shoulders"], ["push", "pull", "upper", "full_body", "custom"], [], [], {
    sets: 2, reps: "6/side", estimatedSeconds: 70,
    steps: ["Lie on your side with top knee bent and resting on the floor.", "Extend both arms straight in front of you.", "Arc the top arm up and over behind you while letting your eyes follow your hand."],
    cue: "Keep the bent knee pinned down to isolate upper back rotation.",
  }),
  d("mob-wrist-circles", "Wrist Rocks & Circles", "mobility", ["wrist"], ["forearms"], ["push", "pull", "upper", "full_body", "custom"], [], ["wrist"], {
    sets: 2, reps: "8 each way", estimatedSeconds: 45,
    steps: ["Kneel on all fours with palms flat under shoulders.", "Shift weight gently forward, side-to-side, and back within comfort.", "Follow with slow wrist circles in both directions."],
    cue: "Gentle pressure only — warm the wrists, never force pain.",
  }),
  d("mob-band-dislocate", "Band Shoulder Pass-Throughs", "mobility", ["shoulder", "thoracic"], ["shoulders", "chest", "back"], ["push", "upper", "full_body", "custom"], ["band-pullup-assist", "mob-dowel-pvc", "band-flat-therapy"], ["shoulder"], {
    sets: 2, reps: "8–10", estimatedSeconds: 55,
    steps: ["Grip a band or dowel very wide in front of your thighs.", "Keep elbows straight as you lift up and over behind your head.", "Stop wherever range feels smooth and return slowly."],
    cue: "Widen grip if your shoulders feel pinched.",
  }),
  d("mob-wall-angel-floor", "Quadruped Thoracic Rotation", "mobility", ["thoracic", "shoulder", "wrist"], ["back", "core", "shoulders"], ["push", "pull", "upper", "full_body", "custom"], [], [], {
    sets: 2, reps: "6/side", estimatedSeconds: 60,
    steps: ["Start on hands and knees with a neutral spine.", "Place one hand lightly behind your head.", "Rotate elbow toward the ceiling, then gently down toward the opposite wrist."],
    cue: "Hips stay level while the upper back turns.",
  }),

  // ── DYNAMIC MOBILITY: PULL / BACK / ELBOW (7) ─────────────────────────
  d("mob-cat-cow", "Cat-Cow Spinal Waves", "mobility", ["thoracic", "lower_back"], ["back", "core"], ["pull", "push", "upper", "lower", "full_body", "legs", "custom"], [], [], {
    sets: 2, reps: "8 slow cycles", estimatedSeconds: 60,
    steps: ["Start on hands and knees with hands under shoulders and knees under hips.", "Inhale as you gently lower the belly and lift the chest forward.", "Exhale as you round the spine softly toward the ceiling."],
    cue: "Move smoothly through every segment of your spine.",
  }),
  d("mob-scapular-pulls", "Scapular Pull-Ups (Active Hang)", "mobility", ["shoulder", "elbow", "thoracic"], ["back", "forearms"], ["pull", "upper", "full_body", "custom"], ["pull-up-bar-station", "bw-outdoor-pullup-rig", "pull-up-bar-doorway"], ["shoulder", "elbow"], {
    sets: 2, reps: "8", estimatedSeconds: 55,
    steps: ["Hang from a bar with straight arms and a full grip.", "Without bending elbows, draw shoulder blades down away from your ears.", "Pause 1 second, then relax back up smoothly."],
    cue: "Arms stay long — think 'pockets down'.",
  }),
  d("mob-dead-hang", "Short Dead Hang", "mobility", ["shoulder", "wrist", "elbow"], ["forearms", "back", "shoulders"], ["pull", "upper", "full_body", "custom"], ["pull-up-bar-station", "bw-outdoor-pullup-rig", "pull-up-bar-doorway"], ["shoulder"], {
    timedSeconds: 20, sets: 2, estimatedSeconds: 50,
    steps: ["Grip the pull-up bar slightly wider than shoulder width.", "Let feet gently lift off the ground or keep toes resting lightly.", "Breathe calmly while letting shoulders decompress."],
    cue: "Keep toes supported if your shoulders feel tight.",
  }),
  d("mob-band-face-pull", "Light Band Face Pulls", "mobility", ["shoulder", "thoracic"], ["shoulders", "back"], ["pull", "push", "upper", "full_body", "custom"], ["band-pullup-assist", "band-tube-handles", "band-flat-therapy"], [], {
    sets: 2, reps: "12–15", estimatedSeconds: 55,
    steps: ["Anchor or hold a light band at face height.", "Pull toward your forehead while flaring elbows out and rotating thumbs back.", "Hold the squeeze for a beat before returning."],
    cue: "Double-bicep finish position with calm ribs.",
  }),
  d("mob-band-row-pulse", "Light Band Rows", "mobility", ["shoulder", "elbow", "thoracic"], ["back", "biceps"], ["pull", "upper", "full_body", "custom"], ["band-pullup-assist", "band-tube-handles"], [], {
    sets: 2, reps: "12", estimatedSeconds: 50,
    steps: ["Loop a light band around a sturdy post or seated feet.", "Pull elbows smoothly past your sides while squeezing shoulder blades together.", "Control the return completely."],
    cue: "Chest tall, shoulders away from ears.",
  }),
  d("mob-elbow-wrist-floss", "Forearm & Elbow Tendon Warm-Up", "mobility", ["elbow", "wrist"], ["forearms", "biceps", "triceps"], ["pull", "push", "upper", "custom"], [], [], {
    sets: 2, reps: "10", estimatedSeconds: 45,
    steps: ["Extend arms forward, open fingers wide, then make gentle fists.", "Flex and extend wrists slowly, then perform light unloaded arm curls.", "Keep speed controlled and range easy."],
    cue: "Light blood flow for elbows and forearms.",
  }),
  d("mob-ytw-raises", "Standing Prone-Style Y-T-W", "mobility", ["shoulder", "thoracic"], ["shoulders", "back"], ["pull", "push", "upper", "full_body", "custom"], [], [], {
    sets: 2, reps: "6 each letter", estimatedSeconds: 60,
    steps: ["Hinge slightly forward at the hips with a flat back.", "Raise thumbs up into a Y, out to a T, then bend elbows into a W.", "Pause briefly at the top of each shape."],
    cue: "No weight needed — feel the upper back wake up.",
  }),

  // ── DYNAMIC MOBILITY: LEGS / HIPS / ANKLES (12) ───────────────────────
  d("mob-leg-swings-fb", "Front-to-Back Leg Swings", "mobility", ["hip"], ["hamstrings", "glutes", "quads"], ["legs", "lower", "full_body", "custom"], [], ["hip", "lower_back"], {
    sets: 2, reps: "10/leg", estimatedSeconds: 55,
    steps: ["Hold a wall or rack lightly with one hand for balance.", "Swing your outside leg forward and back in a smooth pendulum.", "Gradually increase height without rounding or arching the spine."],
    cue: "Stay tall — let the hip swing, not the lower back.",
  }),
  d("mob-leg-swings-lat", "Side-to-Side Leg Swings", "mobility", ["hip"], ["glutes", "quads"], ["legs", "lower", "full_body", "custom"], [], ["hip"], {
    sets: 2, reps: "10/leg", estimatedSeconds: 55,
    steps: ["Face a wall or rack and place both hands on it for support.", "Swing one leg smoothly across the front of your body and out to the side.", "Keep toes pointing forward and torso upright."],
    cue: "Smooth arc across the body, stay controlled.",
  }),
  d("mob-hip-circles", "Standing Hip Circles", "mobility", ["hip"], ["glutes", "core"], ["legs", "lower", "full_body", "custom"], [], [], {
    sets: 2, reps: "8/direction", estimatedSeconds: 45,
    steps: ["Stand with feet slightly wider than hips, hands on hips.", "Trace wide, slow circles with your pelvis clockwise then counter-clockwise.", "Keep knees soft throughout."],
    cue: "Smooth, unhurried range around both hips.",
  }),
  d("mob-90-90-switches", "Seated 90/90 Hip Switches", "mobility", ["hip", "knee"], ["glutes", "hamstrings"], ["legs", "lower", "full_body", "custom"], [], ["knee", "hip"], {
    sets: 2, reps: "6/side", estimatedSeconds: 65,
    steps: ["Sit on the floor with both knees bent roughly at 90 degrees.", "Use hands behind you for light support if needed.", "Rotate both knees smoothly to the opposite side until they touch the floor."],
    cue: "Tall chest — lift knees cleanly through center.",
  }),
  d("mob-bw-squats", "Tempo Bodyweight Squats", "mobility", ["hip", "knee", "ankle"], ["quads", "glutes", "hamstrings"], ["legs", "lower", "full_body", "custom"], [], ["knee"], {
    sets: 2, reps: "8–10", estimatedSeconds: 60,
    steps: ["Stand with feet roughly shoulder width apart, toes slightly out.", "Lower slowly over 2–3 seconds while keeping heels glued to the floor.", "Pause briefly at a comfortable depth, then stand tall."],
    cue: "Knees track over toes, chest stays proud.",
  }),
  d("mob-glute-bridges", "Bodyweight Glute Bridges", "mobility", ["hip", "lower_back"], ["glutes", "hamstrings", "core"], ["legs", "lower", "full_body", "custom"], [], [], {
    sets: 2, reps: "10–12", estimatedSeconds: 60,
    steps: ["Lie on your back with knees bent and feet flat near hips.", "Drive through your heels to lift hips until thighs and torso align.", "Squeeze glutes at the top for 1 second, then lower with control."],
    cue: "Ribs down — finish with glutes, not arched lower back.",
  }),
  d("mob-ankle-rocks", "Knee-to-Wall Ankle Rocks", "mobility", ["ankle", "knee"], ["calves"], ["legs", "lower", "full_body", "custom"], [], ["ankle"], {
    sets: 2, reps: "10/side", estimatedSeconds: 55,
    steps: ["Kneel in a half-kneeling stance facing a wall or rack.", "Keep your front heel planted flat and gently drive your knee toward the wall.", "Pause for a second, then rock back smoothly."],
    cue: "Heel never lifts — nudge range a bit further each rep.",
  }),
  d("mob-worlds-greatest", "World's Greatest Stretch (Dynamic)", "mobility", ["hip", "thoracic", "ankle", "shoulder"], ["glutes", "hamstrings", "core", "back"], ["legs", "lower", "full_body", "custom"], [], ["hip", "knee"], {
    sets: 2, reps: "4/side", estimatedSeconds: 70,
    steps: ["Step into a long lunge with back knee lightly off the floor or resting.", "Bring inside elbow toward the front ankle, then rotate that arm upward.", "Step back and switch sides smoothly (no long static hold)."],
    cue: "Flow through each rep — 2 seconds per position.",
  }),
  d("mob-inchworms", "Slow Inchworm Walkouts", "mobility", ["thoracic", "shoulder", "hip", "wrist"], ["hamstrings", "core", "shoulders"], ["legs", "lower", "full_body", "upper", "custom"], [], ["wrist", "lower_back"], {
    sets: 2, reps: "5", estimatedSeconds: 65,
    steps: ["Hinge down toward your toes with soft knees.", "Walk hands forward until you reach a strong high plank.", "Walk hands or feet back to standing smoothly."],
    cue: "Brace your core briefly in the plank.",
  }),
  d("mob-band-monster-walk", "Mini-Band Lateral Monster Walks", "mobility", ["hip", "knee"], ["glutes", "quads"], ["legs", "lower", "full_body", "custom"], ["band-mini-loop", "gear-hip-circle"], [], {
    sets: 2, reps: "10 steps/side", estimatedSeconds: 55,
    steps: ["Place a light mini-band above knees or ankles.", "Drop into a quarter-squat stance with neutral toes.", "Take controlled side steps keeping gentle tension on the band."],
    cue: "Don't let knees cave inward on each step.",
  }),
  d("mob-reverse-lunge-reach", "Reverse Lunge with Overhead Reach", "mobility", ["hip", "knee", "ankle", "thoracic", "shoulder"], ["quads", "glutes", "core"], ["legs", "lower", "full_body", "custom"], [], ["knee"], {
    sets: 2, reps: "5/side", estimatedSeconds: 60,
    steps: ["Step one foot gently back into a shallow reverse lunge.", "Reach both arms overhead to open the front of the hip.", "Step back to standing and alternate sides."],
    cue: "Smooth balance, light depth.",
  }),
  d("mob-good-morning-bw", "Bodyweight Hip Hinge (Good Morning)", "mobility", ["hip", "lower_back"], ["hamstrings", "glutes", "back"], ["legs", "lower", "pull", "full_body", "custom"], [], ["lower_back"], {
    sets: 2, reps: "10", estimatedSeconds: 50,
    steps: ["Stand with soft knees and hands lightly behind ears or across chest.", "Push hips straight back while keeping your spine long and neutral.", "Stop when you feel a mild hamstring stretch, then drive hips forward."],
    cue: "Long spine — imagine closing a car door with your hips.",
  }),

  // ── CORE & STABILITY PREP (4) ─────────────────────────────────────────
  d("mob-dead-bug", "Slow Dead Bug", "mobility", ["lower_back", "hip", "shoulder"], ["core"], ["push", "pull", "legs", "upper", "lower", "full_body", "custom"], [], [], {
    sets: 2, reps: "6/side", estimatedSeconds: 60,
    steps: ["Lie on your back with knees bent at 90 degrees and arms pointing straight up.", "Gently press your lower back toward the floor.", "Extend opposite arm and leg slowly, then return before switching."],
    cue: "Move only as far as your lower back stays quiet.",
  }),
  d("mob-bird-dog", "Bird-Dog Hold & Reach", "mobility", ["lower_back", "shoulder", "hip"], ["core", "glutes", "back"], ["pull", "legs", "lower", "full_body", "custom"], [], ["wrist"], {
    sets: 2, reps: "6/side", estimatedSeconds: 60,
    steps: ["Start on hands and knees with a flat, neutral back.", "Reach opposite arm forward and leg back until level with torso.", "Hold 1–2 seconds without shifting hips, then switch."],
    cue: "Reach long, not high.",
  }),
  d("mob-neck-rolls", "Gentle Neck Turns & Tilts", "mobility", ["neck"], ["shoulders"], ["push", "pull", "upper", "custom"], [], ["neck"], {
    sets: 1, reps: "6 each way", estimatedSeconds: 35,
    steps: ["Sit or stand tall with shoulders dropped.", "Slowly turn chin left and right, then tilt ear toward each shoulder.", "Avoid forcing range or rolling the neck rapidly."],
    cue: "Slow, gentle motion only.",
  }),
  d("mob-calf-raises-bw", "Controlled Bodyweight Calf Raises", "mobility", ["ankle"], ["calves"], ["legs", "lower", "full_body", "custom"], [], ["ankle"], {
    sets: 2, reps: "12", estimatedSeconds: 40,
    steps: ["Stand with feet hip width apart near a wall for light balance.", "Rise smoothly onto the balls of your feet and lower slowly.", "Keep weight centered across the big toe and second toe."],
    cue: "Full controlled ankle motion.",
  }),
];
