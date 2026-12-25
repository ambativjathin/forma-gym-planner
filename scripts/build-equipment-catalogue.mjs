#!/usr/bin/env node
/**
 * Builds public/data/equipment.json by transforming and deduplicating a curated
 * factual equipment list. No scraping, no copied descriptions or images.
 *
 * Sources & licences recorded per item:
 * - "Forma bundled exercise dataset (hasaneyldrm/exercises-dataset)" | "MIT License (text/metadata only)"
 * - "Free Exercise DB (yuhonas/free-exercise-db)" | "The Unlicense (Public Domain, JSON labels only)"
 * - "Original Forma curation" | "Forma repository original work"
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const OUT_PATH = path.join(ROOT, "public", "data", "equipment.json");

const SRC_DATASET = {
  source: "hasaneyldrm/exercises-dataset",
  licence: "MIT License (text/metadata only)",
};
const SRC_FREE_DB = {
  source: "yuhonas/free-exercise-db",
  licence: "The Unlicense (Public Domain, JSON labels only)",
};
const SRC_FORMA = {
  source: "Original Forma curation",
  licence: "Forma repository original work",
};

const VALID_CATEGORIES = [
  "free_weights",
  "benches_racks",
  "selectorized_machines",
  "plate_loaded_machines",
  "cables_attachments",
  "cardio",
  "bodyweight_calisthenics",
  "bands_small_gear",
  "functional_strongman",
  "mobility_recovery",
];

// Compact builder: [id, name, category, aliases, movementTags, mainMuscles, datasetEquipmentGroups, datasetEquipmentRaw, srcObj]
const item = (
  id,
  name,
  category,
  aliases,
  movementTags,
  mainMuscles,
  datasetEquipmentGroups,
  datasetEquipmentRaw,
  src = SRC_FORMA
) => ({
  id,
  name,
  category,
  aliases,
  movementTags,
  mainMuscles,
  datasetEquipmentGroups,
  datasetEquipmentRaw,
  source: src.source,
  licence: src.licence,
});

const RAW_ITEMS = [
  // ── 1. FREE WEIGHTS (26) ──────────────────────────────────────────────
  item("dumbbells-hex", "Dumbbells (Hex / Rubber)", "free_weights", ["db", "dbs", "hex dumbbell", "fixed dumbbell", "hand weights", "dumbells"], ["push", "pull", "hinge", "squat", "carry", "isolation"], ["chest", "back", "shoulders", "biceps", "triceps", "quads", "hamstrings", "glutes"], ["Dumbbell"], ["dumbbell"], SRC_DATASET),
  item("dumbbells-adjustable", "Adjustable Dumbbells", "free_weights", ["selectorized dumbbell", "dial dumbbell", "powerblock", "bowflex dumbbell", "spinlock dumbbell", "home dumbbell"], ["push", "pull", "hinge", "squat", "carry", "isolation"], ["chest", "back", "shoulders", "biceps", "triceps", "quads", "hamstrings"], ["Dumbbell"], ["dumbbell"], SRC_FORMA),
  item("dumbbells-pro-style", "Pro-Style Urethane Dumbbells", "free_weights", ["round dumbbell", "gym dumbbell", "urethane db", "chrome dumbbell"], ["push", "pull", "hinge", "squat", "isolation"], ["chest", "back", "shoulders", "biceps", "triceps", "quads"], ["Dumbbell"], ["dumbbell"], SRC_FORMA),
  item("barbell-olympic-20", "Olympic Barbell (20 kg / 45 lb)", "free_weights", ["olympic bar", "bb", "straight bar", "mens barbell", "standard olympic rod", "long rod"], ["push", "pull", "hinge", "squat"], ["chest", "back", "quads", "hamstrings", "glutes", "shoulders"], ["Barbell"], ["barbell", "olympic barbell"], SRC_DATASET),
  item("barbell-womens-15", "Women's Olympic Barbell (15 kg / 35 lb)", "free_weights", ["15kg bar", "womens bar", "15 kg rod", "light olympic bar"], ["push", "pull", "hinge", "squat"], ["chest", "back", "quads", "hamstrings", "glutes", "shoulders"], ["Barbell"], ["barbell", "olympic barbell"], SRC_FORMA),
  item("barbell-standard", "Standard Straight Barbell (25 mm / 30 mm)", "free_weights", ["home barbell", "non-olympic bar", "indian rod", "normal rod", "plain bar"], ["push", "pull", "hinge", "squat"], ["chest", "back", "quads", "hamstrings", "biceps"], ["Barbell"], ["barbell"], SRC_FORMA),
  item("barbell-fixed-straight", "Fixed-Weight Straight Barbells", "free_weights", ["preloaded barbell", "rack barbell", "fixed rod", "straight preset bar"], ["pull", "push", "isolation"], ["biceps", "triceps", "shoulders", "back"], ["Barbell"], ["barbell"], SRC_FORMA),
  item("ez-curl-bar", "EZ Curl Bar", "free_weights", ["ez bar", "zig zag bar", "zigzag rod", "w bar", "cambered curl bar", "curl rod"], ["isolation", "pull", "push"], ["biceps", "triceps", "forearms"], ["Barbell"], ["ez barbell"], SRC_DATASET),
  item("fixed-ez-bar", "Fixed-Weight EZ Bars", "free_weights", ["preloaded ez bar", "preset curl bar", "fixed zig zag"], ["isolation", "pull", "push"], ["biceps", "triceps", "forearms"], ["Barbell"], ["ez barbell"], SRC_FORMA),
  item("trap-bar", "Trap Bar (Hex Bar)", "free_weights", ["hex bar", "shrug bar", "deadlift hex bar", "open trap bar"], ["hinge", "squat", "carry"], ["hamstrings", "glutes", "quads", "back"], ["Other"], ["trap bar"], SRC_DATASET),
  item("swiss-bar", "Swiss / Football Bar", "free_weights", ["multi-grip bar", "neutral grip barbell", "football bar"], ["push", "pull"], ["chest", "shoulders", "triceps", "back"], ["Barbell"], ["barbell"], SRC_FORMA),
  item("safety-squat-bar", "Safety Squat Bar (SSB)", "free_weights", ["ssb", "yoke bar", "cambered squat bar"], ["squat", "hinge"], ["quads", "glutes", "hamstrings", "core"], ["Barbell"], ["barbell"], SRC_FORMA),
  item("cambered-bar", "Cambered Barbell", "free_weights", ["arched barbell", "bench camber bar", "curved squat bar"], ["squat", "push"], ["quads", "glutes", "chest"], ["Barbell"], ["barbell"], SRC_FORMA),
  item("technique-bar", "Technique Bar (5–10 kg)", "free_weights", ["training bar", "aluminum bar", "starter rod"], ["squat", "hinge", "push", "pull"], ["core", "quads", "shoulders"], ["Barbell"], ["barbell"], SRC_FORMA),
  item("short-bar", "Short Sleeve Barbell", "free_weights", ["compact barbell", "apartment bar", "5 ft rod"], ["push", "pull", "hinge", "squat"], ["chest", "back", "quads", "biceps"], ["Barbell"], ["barbell"], SRC_FORMA),
  item("kettlebell-cast-iron", "Kettlebells (Cast Iron)", "free_weights", ["kb", "kettle bell", "russian kettlebell", "hardstyle kettlebell"], ["hinge", "squat", "push", "pull", "carry", "conditioning"], ["glutes", "hamstrings", "shoulders", "core", "back"], ["Kettlebell"], ["kettlebell"], SRC_DATASET),
  item("kettlebell-competition", "Competition Kettlebells", "free_weights", ["comp kb", "pro kettlebell", "steel kettlebell"], ["hinge", "squat", "push", "conditioning"], ["glutes", "hamstrings", "shoulders", "core"], ["Kettlebell"], ["kettlebell"], SRC_FORMA),
  item("kettlebell-adjustable", "Adjustable Kettlebell", "free_weights", ["dial kettlebell", "modular kb", "home kettlebell"], ["hinge", "squat", "push", "pull", "carry"], ["glutes", "hamstrings", "shoulders", "core"], ["Kettlebell"], ["kettlebell"], SRC_FORMA),
  item("weight-plates-bumper", "Bumper Weight Plates", "free_weights", ["bumper plates", "rubber plates", "olympic plates", "hi-temp plates"], ["hinge", "squat", "push", "pull"], ["quads", "hamstrings", "glutes", "chest", "back"], ["Barbell"], ["barbell", "olympic barbell"], SRC_FREE_DB),
  item("weight-plates-iron", "Cast Iron Weight Plates", "free_weights", ["iron plates", "calibrated plates", "steel plates", "metal plates", "weight discs"], ["hinge", "squat", "push", "pull"], ["quads", "hamstrings", "glutes", "chest", "back"], ["Barbell", "Other"], ["barbell", "weighted"], SRC_FREE_DB),
  item("weight-plates-fractional", "Fractional / Micro Plates (0.5–1.25 kg)", "free_weights", ["micro plates", "change plates", "small plates", "1.25kg plates", "0.5kg plates"], ["push", "pull", "hinge", "squat"], ["chest", "back", "shoulders", "quads"], ["Barbell"], ["barbell"], SRC_FORMA),
  item("clubbell", "Clubbell / Indian Club (Mugdar)", "free_weights", ["mugdar", "mudgar", "indian club", "gada", "mace", "karlakattai", "steel club"], ["rotation", "mobility", "pull", "conditioning"], ["shoulders", "forearms", "core", "back"], ["Other"], ["hammer"], SRC_FORMA),
  item("steel-mace", "Steel Mace (Gada)", "free_weights", ["gada", "macebell", "hanuman gada", "warrior mace"], ["rotation", "conditioning", "core"], ["shoulders", "core", "forearms", "back"], ["Other"], ["hammer"], SRC_FORMA),
  item("weight-vest", "Weighted Vest", "free_weights", ["weight vest", "ruck vest", "plate carrier vest"], ["push", "pull", "squat", "conditioning"], ["core", "quads", "chest", "back"], ["Other"], ["weighted"], SRC_DATASET),
  item("dip-belt", "Dip / Pull-Up Weight Belt", "free_weights", ["weighted belt", "chain belt", "loading belt"], ["push", "pull"], ["chest", "triceps", "back"], ["Other"], ["weighted"], SRC_FORMA),
  item("ankle-weights", "Ankle / Wrist Weights", "free_weights", ["leg weights", "strap weights", "cuff weights"], ["isolation", "core"], ["glutes", "hamstrings", "core", "shoulders"], ["Other"], ["weighted"], SRC_FORMA),

  // ── 2. BENCHES & RACKS (24) ───────────────────────────────────────────
  item("bench-flat", "Flat Weight Bench", "benches_racks", ["flat bench", "press bench", "gym bench"], ["push", "pull", "isolation"], ["chest", "shoulders", "triceps", "back"], ["Dumbbell", "Barbell"], ["dumbbell", "barbell"], SRC_FREE_DB),
  item("bench-adjustable", "Adjustable FID Bench", "benches_racks", ["adjustable bench", "incline decline bench", "fid bench", "multi-angle bench"], ["push", "pull", "isolation"], ["chest", "shoulders", "triceps", "back"], ["Dumbbell", "Barbell"], ["dumbbell", "barbell"], SRC_FREE_DB),
  item("bench-incline-olympic", "Olympic Incline Bench Press Station", "benches_racks", ["incline bench press", "incline barbell bench", "upper chest bench"], ["push"], ["chest", "shoulders", "triceps"], ["Barbell"], ["barbell"], SRC_FORMA),
  item("bench-decline-olympic", "Olympic Decline Bench Press Station", "benches_racks", ["decline bench press", "decline barbell bench", "lower chest bench"], ["push"], ["chest", "triceps"], ["Barbell"], ["barbell"], SRC_FORMA),
  item("bench-flat-olympic", "Olympic Flat Bench Press Station", "benches_racks", ["bench press station", "flat barbell bench", "chest bench"], ["push"], ["chest", "shoulders", "triceps"], ["Barbell"], ["barbell"], SRC_FORMA),
  item("bench-utility-seat", "Seated Utility Bench (90°)", "benches_racks", ["shoulder press bench", "upright bench", "seated bench", "military press bench"], ["push", "isolation"], ["shoulders", "triceps", "biceps"], ["Dumbbell"], ["dumbbell"], SRC_FORMA),
  item("bench-preacher-curl", "Preacher Curl Bench (Scott Bench)", "benches_racks", ["preacher bench", "scott bench", "arm curl bench", "bicep bench", "larry scott bench"], ["isolation", "pull"], ["biceps", "forearms"], ["Barbell", "Dumbbell"], ["ez barbell", "barbell", "dumbbell"], SRC_FORMA),
  item("bench-hyperextension", "45° Hyperextension / Roman Chair", "benches_racks", ["roman chair", "back extension bench", "hyper bench", "lower back bench", "45 degree back extension"], ["hinge", "core"], ["hamstrings", "glutes", "back", "core"], ["Bodyweight", "Other"], ["body weight", "weighted"], SRC_FORMA),
  item("bench-ghd", "Glute-Ham Developer (GHD)", "benches_racks", ["ghd", "glute ham raise", "ghr bench"], ["hinge", "core"], ["hamstrings", "glutes", "core"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("bench-sissy-squat", "Sissy Squat Bench", "benches_racks", ["sissy squat stand", "quad isolator bench"], ["squat", "isolation"], ["quads"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("bench-decline-ab", "Decline Ab / Sit-Up Bench", "benches_racks", ["ab bench", "sit up bench", "crunch bench", "decline situp bench"], ["core"], ["core"], ["Bodyweight", "Other"], ["body weight", "weighted"], SRC_FORMA),
  item("bench-nordic", "Nordic Curl Bench / Strap", "benches_racks", ["nordic hamstring bench", "hamstring curl attachment"], ["hinge", "isolation"], ["hamstrings"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("bench-hip-thrust", "Hip Thrust Bench / Box", "benches_racks", ["glute bridge bench", "hip thrust pad", "booty bench"], ["hinge"], ["glutes", "hamstrings"], ["Barbell", "Bodyweight"], ["barbell", "body weight"], SRC_FORMA),
  item("rack-power-cage", "Power Rack / Power Cage", "benches_racks", ["power rack", "squat cage", "full rack", "cage rack"], ["squat", "push", "pull", "hinge"], ["quads", "glutes", "chest", "back", "shoulders"], ["Barbell", "Bodyweight"], ["barbell", "body weight"], SRC_FREE_DB),
  item("rack-half-rack", "Half Rack", "benches_racks", ["combo rack", "half cage", "open squat rack"], ["squat", "push", "pull"], ["quads", "glutes", "chest", "back", "shoulders"], ["Barbell"], ["barbell"], SRC_FORMA),
  item("rack-squat-stands", "Squat Stands (Independent / Pair)", "benches_racks", ["squat rack", "barbell stand", "free standing rack"], ["squat", "push"], ["quads", "glutes", "chest", "shoulders"], ["Barbell"], ["barbell"], SRC_FORMA),
  item("rack-wall-foldable", "Wall-Mounted Folding Squat Rack", "benches_racks", ["folding rack", "garage rack", "wall rack"], ["squat", "push", "pull"], ["quads", "chest", "back", "shoulders"], ["Barbell", "Bodyweight"], ["barbell", "body weight"], SRC_FORMA),
  item("smith-machine", "Smith Machine", "benches_racks", ["smith rack", "guided barbell", "fixed bar machine", "smith press"], ["squat", "push", "hinge", "pull"], ["chest", "quads", "glutes", "shoulders", "back"], ["Machine"], ["smith machine"], SRC_DATASET),
  item("smith-counterbalanced", "Counterbalanced Smith Machine", "benches_racks", ["angled smith machine", "linear bearing smith"], ["squat", "push", "hinge"], ["chest", "quads", "glutes", "shoulders"], ["Machine"], ["smith machine"], SRC_FORMA),
  item("pull-up-bar-station", "Pull-Up Bar / Chin-Up Station", "benches_racks", ["pullup bar", "chin up bar", "pull up rod", "horizontal bar", "monkey bar"], ["pull", "core"], ["back", "biceps", "forearms", "core"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("pull-up-bar-doorway", "Doorway Pull-Up Bar", "benches_racks", ["door pull up bar", "home chinup bar", "tension bar"], ["pull", "core"], ["back", "biceps", "core"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("dip-station", "Dip Station / Parallel Dip Bars", "benches_racks", ["dip bars", "parallel bars", "dips stand", "tricep dip stand"], ["push", "core"], ["chest", "triceps", "shoulders", "core"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("captains-chair", "Captain's Chair (Power Tower)", "benches_racks", ["power tower", "knee raise station", "roman tower", "leg raise stand", "vkr tower"], ["core", "pull", "push"], ["core", "back", "chest", "triceps"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("landmine-attachment", "Landmine Attachment", "benches_racks", ["landmine", "t-bar pivot", "corner barbell pivot", "post landmine"], ["push", "pull", "hinge", "rotation"], ["back", "shoulders", "core", "quads", "glutes"], ["Barbell"], ["barbell"], SRC_FORMA),

  // ── 3. SELECTORIZED (PIN-LOADED) MACHINES (32) ────────────────────────
  item("sel-chest-press", "Chest Press Machine (Seated)", "selectorized_machines", ["seated chest press", "machine bench press", "horizontal chest press", "pin chest press"], ["push"], ["chest", "shoulders", "triceps"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("sel-incline-chest-press", "Incline Chest Press Machine", "selectorized_machines", ["seated incline press", "upper chest machine"], ["push"], ["chest", "shoulders", "triceps"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("sel-pec-deck", "Pec Deck / Butterfly Machine", "selectorized_machines", ["pec deck", "butterfly machine", "chest fly machine", "pec fly", "butterfly"], ["isolation", "push"], ["chest"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("sel-rear-delt", "Rear Delt / Reverse Fly Machine", "selectorized_machines", ["reverse pec deck", "rear delt fly", "reverse butterfly", "rear shoulder machine"], ["isolation", "pull"], ["shoulders", "back"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("sel-shoulder-press", "Shoulder Press Machine (Overhead)", "selectorized_machines", ["overhead press machine", "military press machine", "seated shoulder machine", "deltoid press"], ["push"], ["shoulders", "triceps"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("sel-lateral-raise", "Lateral Raise Machine", "selectorized_machines", ["side raise machine", "side delt machine", "delt raise machine"], ["isolation"], ["shoulders"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("sel-lat-pulldown", "Lat Pulldown Machine", "selectorized_machines", ["lat pulldown", "pulldown machine", "wide grip pulldown", "back pulldown", "lat machine"], ["pull"], ["back", "biceps"], ["Cable", "Machine"], ["cable", "leverage machine"], SRC_FORMA),
  item("sel-seated-row", "Seated Cable / Machine Row", "selectorized_machines", ["seated row", "low row", "mid row machine", "chest supported machine row", "horizontal row"], ["pull"], ["back", "biceps"], ["Cable", "Machine"], ["cable", "leverage machine"], SRC_FORMA),
  item("sel-high-row", "High Row Machine (Pin-Loaded)", "selectorized_machines", ["upper back row", "diverging high row"], ["pull"], ["back", "shoulders", "biceps"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("sel-pullover-machine", "Pullover Machine", "selectorized_machines", ["nautilus pullover", "lat pullover machine"], ["pull"], ["back", "chest"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("sel-assisted-pullup-dip", "Assisted Pull-Up / Dip Machine", "selectorized_machines", ["assisted pullup", "gravitron", "assisted dip", "counterweight chin up", "knee pad pullup"], ["pull", "push"], ["back", "biceps", "chest", "triceps"], ["Machine"], ["assisted"], SRC_DATASET),
  item("sel-bicep-curl", "Bicep Curl Machine (Preacher)", "selectorized_machines", ["arm curl machine", "seated curl machine", "machine preacher curl"], ["isolation", "pull"], ["biceps"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("sel-tricep-extension", "Tricep Extension Machine", "selectorized_machines", ["seated tricep machine", "arm extension machine", "tricep press machine"], ["isolation", "push"], ["triceps"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("sel-tricep-dip", "Seated Dip Machine", "selectorized_machines", ["tricep dip machine", "machine dip"], ["push", "isolation"], ["triceps", "chest"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("sel-shrug-machine", "Shrug Machine (Selectorized)", "selectorized_machines", ["trap machine", "shoulder shrug machine"], ["pull", "isolation"], ["shoulders", "back"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("sel-leg-press-horizontal", "Horizontal Leg Press Machine", "selectorized_machines", ["seated leg press", "pin leg press", "cable leg press"], ["squat"], ["quads", "glutes", "hamstrings"], ["Machine"], ["sled machine", "leverage machine"], SRC_FORMA),
  item("sel-leg-extension", "Leg Extension Machine", "selectorized_machines", ["quad extension", "knee extension machine", "leg ext"], ["isolation", "squat"], ["quads"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("sel-leg-curl-seated", "Seated Leg Curl Machine", "selectorized_machines", ["hamstring curl seated", "seated hamstring machine"], ["isolation", "hinge"], ["hamstrings"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("sel-leg-curl-lying", "Lying Leg Curl Machine", "selectorized_machines", ["prone leg curl", "lying hamstring curl"], ["isolation", "hinge"], ["hamstrings"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("sel-leg-curl-standing", "Standing Single-Leg Curl Machine", "selectorized_machines", ["single leg curl machine", "standing hamstring curl"], ["isolation", "hinge"], ["hamstrings"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("sel-hip-abduction", "Hip Abduction Machine (Outer Thigh)", "selectorized_machines", ["abductor machine", "outer thigh machine", "good girl bad girl outer"], ["isolation"], ["glutes"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("sel-hip-adduction", "Hip Adduction Machine (Inner Thigh)", "selectorized_machines", ["adductor machine", "inner thigh machine", "thigh master machine"], ["isolation"], ["glutes", "quads"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("sel-glute-kickback", "Glute Kickback Machine", "selectorized_machines", ["booty kickback machine", "hip extension machine", "rear kick machine"], ["isolation", "hinge"], ["glutes", "hamstrings"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("sel-standing-calf-raise", "Standing Calf Raise Machine", "selectorized_machines", ["calf machine standing", "shoulder pad calf raise"], ["isolation"], ["calves"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("sel-seated-calf-raise-sel", "Seated Calf Raise Machine (Pin-Loaded)", "selectorized_machines", ["selectorized calf raise", "pin calf machine"], ["isolation"], ["calves"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("sel-ab-crunch", "Ab Crunch Machine", "selectorized_machines", ["abdominal crunch machine", "seated ab machine", "abs machine", "ab coaster"], ["core"], ["core"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("sel-torso-rotation", "Torso Rotation Machine", "selectorized_machines", ["rotary torso", "oblique twist machine", "ab twist machine"], ["rotation", "core"], ["core"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("sel-back-extension", "Back Extension Machine (Lower Back)", "selectorized_machines", ["lumbar extension machine", "hyperextension machine", "lower back machine"], ["hinge", "core"], ["back", "glutes", "hamstrings"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("sel-multi-hip", "Multi-Hip Machine", "selectorized_machines", ["4-way hip machine", "hip flexor machine"], ["isolation"], ["glutes", "hamstrings", "quads"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("sel-neck-machine", "4-Way Neck Machine", "selectorized_machines", ["neck strengthener", "cervical machine"], ["isolation"], ["shoulders", "back"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("sel-forearm-wrist", "Wrist Roller / Forearm Machine", "selectorized_machines", ["grip machine", "forearm machine", "wrist curl machine"], ["isolation"], ["forearms"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("sel-functional-trainer-combo", "All-in-One Multi-Gym Station", "selectorized_machines", ["home gym machine", "multi station gym", "4 station gym", "universal gym"], ["push", "pull", "squat", "isolation"], ["chest", "back", "shoulders", "quads", "biceps", "triceps"], ["Cable", "Machine"], ["cable", "leverage machine"], SRC_FORMA),

  // ── 4. PLATE-LOADED MACHINES (22) ─────────────────────────────────────
  item("pl-leg-press-45", "45° Leg Press Machine", "plate_loaded_machines", ["leg press 45", "45 degree leg press", "angled leg press", "sled leg press", "plate leg press"], ["squat"], ["quads", "glutes", "hamstrings"], ["Machine"], ["sled machine"], SRC_DATASET),
  item("pl-vertical-leg-press", "Vertical Leg Press", "plate_loaded_machines", ["vertical press", "straight up leg press"], ["squat"], ["quads", "glutes", "hamstrings"], ["Machine"], ["sled machine"], SRC_FORMA),
  item("pl-hack-squat", "Hack Squat Machine", "plate_loaded_machines", ["hack squat", "linear hack squat", "angled hack squat", "reverse hack squat"], ["squat"], ["quads", "glutes"], ["Machine"], ["sled machine"], SRC_FORMA),
  item("pl-pendulum-squat", "Pendulum Squat Machine", "plate_loaded_machines", ["pendulum squat", "lever squat"], ["squat"], ["quads", "glutes"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("pl-v-squat", "V-Squat Machine", "plate_loaded_machines", ["v squat", "power squat machine", "front squat machine"], ["squat"], ["quads", "glutes"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("pl-belt-squat", "Belt Squat Machine", "plate_loaded_machines", ["pit shark", "hip belt squat"], ["squat"], ["quads", "glutes"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("pl-hip-thrust", "Plate-Loaded Hip Thrust Machine", "plate_loaded_machines", ["glute drive", "booty builder", "hip thrust machine"], ["hinge"], ["glutes", "hamstrings"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("pl-seated-calf-raise", "Plate-Loaded Seated Calf Raise", "plate_loaded_machines", ["seated calf raise", "calf block machine"], ["isolation"], ["calves"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("pl-donkey-calf", "Donkey Calf Raise Machine", "plate_loaded_machines", ["donkey calf", "bent over calf machine"], ["isolation"], ["calves"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("pl-chest-press", "Plate-Loaded Chest Press (Hammer-Style)", "plate_loaded_machines", ["iso-lateral chest press", "hammer chest press", "leverage chest press"], ["push"], ["chest", "shoulders", "triceps"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("pl-incline-press", "Plate-Loaded Incline Press", "plate_loaded_machines", ["iso-lateral incline press", "hammer incline", "plate incline bench"], ["push"], ["chest", "shoulders", "triceps"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("pl-decline-press", "Plate-Loaded Decline Press", "plate_loaded_machines", ["iso-lateral decline press", "hammer decline", "plate decline"], ["push"], ["chest", "triceps"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("pl-shoulder-press", "Plate-Loaded Shoulder Press", "plate_loaded_machines", ["iso-lateral shoulder press", "hammer shoulder press", "leverage overhead press"], ["push"], ["shoulders", "triceps"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("pl-high-row", "Plate-Loaded High Row", "plate_loaded_machines", ["iso-lateral high row", "hammer high row", "lat high row"], ["pull"], ["back", "biceps"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("pl-low-row", "Plate-Loaded Low Row", "plate_loaded_machines", ["iso-lateral low row", "hammer low row", "mid row leverage"], ["pull"], ["back", "biceps"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("pl-dy-row", "Plate-Loaded D.Y. / Underhand Row", "plate_loaded_machines", ["dorian yates row machine", "underhand leverage row"], ["pull"], ["back", "biceps"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("pl-t-bar-row", "Chest-Supported T-Bar Row", "plate_loaded_machines", ["t bar row", "t-bar machine", "chest supported row", "incline t bar"], ["pull"], ["back", "biceps", "shoulders"], ["Machine", "Barbell"], ["leverage machine", "barbell"], SRC_FORMA),
  item("pl-front-pulldown", "Plate-Loaded Iso-Lateral Pulldown", "plate_loaded_machines", ["hammer pulldown", "plate lat pulldown", "front pulldown"], ["pull"], ["back", "biceps"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("pl-reverse-hyper", "Reverse Hyperextension Machine", "plate_loaded_machines", ["reverse hyper", "louie simmons machine"], ["hinge", "core"], ["glutes", "hamstrings", "back"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("pl-shrug-leverage", "Plate-Loaded Shrug / Deadlift Machine", "plate_loaded_machines", ["leverage deadlift", "standing shrug machine", "hex deadlift machine"], ["hinge", "pull"], ["back", "shoulders", "hamstrings", "glutes"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("pl-bicep-preacher", "Plate-Loaded Preacher Curl", "plate_loaded_machines", ["leverage arm curl", "plate curl machine"], ["isolation", "pull"], ["biceps"], ["Machine"], ["leverage machine"], SRC_FORMA),
  item("pl-tibialis-bar", "Tibialis Raise Bar / Machine", "plate_loaded_machines", ["tib bar", "shin raise machine"], ["isolation"], ["calves"], ["Other"], ["weighted"], SRC_FORMA),

  // ── 5. CABLE MACHINES & ATTACHMENTS (22) ──────────────────────────────
  item("cable-functional-trainer", "Dual Adjustable Pulley (Functional Trainer)", "cables_attachments", ["functional trainer", "dual pulley", "dap machine", "cable column", "cable tower"], ["push", "pull", "rotation", "isolation", "core"], ["chest", "back", "shoulders", "biceps", "triceps", "core"], ["Cable"], ["cable"], SRC_DATASET),
  item("cable-crossover", "Cable Crossover Machine", "cables_attachments", ["cable crossover", "cable fly station", "twin pulley tower", "cable station"], ["push", "pull", "isolation", "rotation"], ["chest", "back", "shoulders", "core", "biceps", "triceps"], ["Cable"], ["cable"], SRC_DATASET),
  item("cable-single-column", "Single Adjustable Cable Column", "cables_attachments", ["single pulley", "single cable tower", "wall cable machine"], ["push", "pull", "isolation", "rotation"], ["shoulders", "back", "triceps", "biceps", "core"], ["Cable"], ["cable"], SRC_FORMA),
  item("cable-high-low-pulley", "High/Low Pulley Combo Stack", "cables_attachments", ["pulley stack", "lat row cable stack"], ["pull", "push", "isolation"], ["back", "biceps", "triceps"], ["Cable"], ["cable"], SRC_FORMA),
  item("cable-att-rope", "Tricep Rope Attachment", "cables_attachments", ["rope attachment", "tricep rope", "face pull rope", "double rope"], ["push", "pull", "isolation"], ["triceps", "shoulders", "back", "core"], ["Cable"], ["cable", "rope"], SRC_FORMA),
  item("cable-att-lat-bar", "Wide Lat Pulldown Bar", "cables_attachments", ["lat bar", "curved lat bar", "pulldown rod"], ["pull"], ["back", "biceps"], ["Cable"], ["cable"], SRC_FORMA),
  item("cable-att-v-bar", "V-Bar / Close-Grip Triangle Handle", "cables_attachments", ["v bar", "v-grip", "triangle handle", "close grip attachment", "row handle"], ["pull", "push"], ["back", "triceps", "biceps"], ["Cable"], ["cable"], SRC_FORMA),
  item("cable-att-straight-bar", "Short Straight Cable Bar", "cables_attachments", ["straight handle", "pushdown bar", "curl bar attachment"], ["push", "pull", "isolation"], ["triceps", "biceps"], ["Cable"], ["cable"], SRC_FORMA),
  item("cable-att-ez-bar", "EZ / Cambered Cable Bar", "cables_attachments", ["ez attachment", "angled pushdown bar"], ["isolation", "pull", "push"], ["biceps", "triceps"], ["Cable"], ["cable"], SRC_FORMA),
  item("cable-att-d-handle", "Single D-Handle (Stirrup)", "cables_attachments", ["d handle", "single grip", "cable handle", "stirrup handle"], ["push", "pull", "isolation", "rotation"], ["chest", "back", "shoulders", "biceps", "triceps"], ["Cable"], ["cable"], SRC_FORMA),
  item("cable-att-mag-grip", "MAG-Style Neutral/Wide Grip Handles", "cables_attachments", ["mag grip", "max advantage grip", "ergonomic row handle"], ["pull"], ["back", "biceps"], ["Cable"], ["cable"], SRC_FORMA),
  item("cable-att-ankle-strap", "Ankle Cuff / Strap Attachment", "cables_attachments", ["ankle strap", "cable kickback cuff", "glute cuff"], ["isolation", "hinge"], ["glutes", "hamstrings", "quads"], ["Cable"], ["cable"], SRC_FORMA),
  item("cable-att-wrist-cuff", "Wrist Cuff Attachment", "cables_attachments", ["cable cuff", "forearm cuff", "lateral raise cuff"], ["isolation"], ["shoulders", "chest"], ["Cable"], ["cable"], SRC_FORMA),
  item("cable-att-ab-strap", "Ab Crunch Harness / Dual Straps", "cables_attachments", ["ab harness", "hanging ab straps", "cable crunch strap"], ["core"], ["core"], ["Cable"], ["cable"], SRC_FORMA),
  item("cable-att-long-rope", "Long Single/Dual Battle-Style Cable Rope", "cables_attachments", ["extra long tricep rope", "overhead extension rope"], ["push", "pull", "isolation"], ["triceps", "shoulders", "back"], ["Cable"], ["cable"], SRC_FORMA),
  item("cable-att-dual-v", "Dual Rotating Row Bar", "cables_attachments", ["double d handle", "wide neutral row bar"], ["pull"], ["back"], ["Cable"], ["cable"], SRC_FORMA),
  item("cable-att-multi-bar", "Long Multi-Purpose Straight Bar", "cables_attachments", ["wide straight bar", "cable barbell attachment"], ["squat", "pull", "push"], ["back", "quads", "chest"], ["Cable"], ["cable"], SRC_FORMA),
  item("cable-belt-squat-att", "Cable Hip Belt", "cables_attachments", ["belt squat strap", "cable squat belt"], ["squat", "hinge"], ["quads", "glutes"], ["Cable"], ["cable"], SRC_FORMA),
  item("cable-fly-double-strap", "Long Nylon Fly Straps", "cables_attachments", ["fly strap", "crossover strap"], ["isolation", "push"], ["chest", "shoulders"], ["Cable"], ["cable"], SRC_FORMA),
  item("cable-t-bar-handle", "Landmine / T-Bar Dual Grip Handle", "cables_attachments", ["landmine handle", "t bar attachment"], ["pull"], ["back"], ["Barbell"], ["barbell"], SRC_FORMA),
  item("cable-landmine-press", "Landmine Viking Press Attachment", "cables_attachments", ["viking press", "shoulder horn attachment"], ["push"], ["shoulders", "triceps", "chest"], ["Barbell"], ["barbell"], SRC_FORMA),
  item("cable-extension-pin", "Weight Stack Adder Pin / Gym Pin", "cables_attachments", ["gym pin", "stack extender", "micro stack plate"], ["push", "pull", "isolation"], ["chest", "back", "shoulders"], ["Cable", "Machine"], ["cable", "leverage machine"], SRC_FORMA),

  // ── 6. CARDIO (18) ────────────────────────────────────────────────────
  item("cardio-treadmill", "Treadmill (Motorized)", "cardio", ["running machine", "tread mill", "jogging machine", "incline treadmill"], ["cardio", "conditioning"], ["quads", "hamstrings", "calves", "glutes"], ["Bodyweight"], ["body weight"], SRC_FREE_DB),
  item("cardio-curved-treadmill", "Curved Manual Treadmill", "cardio", ["assault runner", "air runner", "non-motorized treadmill"], ["cardio", "conditioning"], ["quads", "hamstrings", "glutes", "calves"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("cardio-upright-bike", "Stationary Upright Bike", "cardio", ["exercise bike", "upright bike", "static cycle", "gym cycle"], ["cardio", "conditioning"], ["quads", "hamstrings", "calves"], ["Other"], ["stationary bike"], SRC_DATASET),
  item("cardio-recumbent-bike", "Recumbent Exercise Bike", "cardio", ["reclined bike", "seated cycle", "back support bike"], ["cardio", "conditioning"], ["quads", "glutes", "hamstrings"], ["Other"], ["stationary bike"], SRC_FORMA),
  item("cardio-spin-bike", "Spin Bike / Indoor Cycling Bike", "cardio", ["spinning bike", "flywheel bike", "peloton style bike"], ["cardio", "conditioning"], ["quads", "hamstrings", "calves", "glutes"], ["Other"], ["stationary bike"], SRC_FORMA),
  item("cardio-air-bike", "Air Bike (Assault / Fan Bike)", "cardio", ["assault bike", "echo bike", "fan bike", "airdyne"], ["cardio", "conditioning"], ["quads", "glutes", "shoulders", "core", "back"], ["Other"], ["stationary bike"], SRC_FORMA),
  item("cardio-rower", "Rowing Machine (Ergometer)", "cardio", ["rower", "concept2", "indoor rower", "rowing erg"], ["cardio", "conditioning", "pull"], ["back", "quads", "hamstrings", "core", "biceps"], ["Other"], ["skierg machine"], SRC_FREE_DB),
  item("cardio-elliptical", "Elliptical Cross Trainer", "cardio", ["cross trainer", "elliptical", "orbitrek", "efx"], ["cardio", "conditioning"], ["quads", "glutes", "hamstrings", "shoulders"], ["Other"], ["elliptical machine"], SRC_DATASET),
  item("cardio-stair-climber", "Stair Climber / Stepmill", "cardio", ["stairmaster", "stepmill", "escalator machine", "stair stepper"], ["cardio", "conditioning"], ["glutes", "quads", "hamstrings", "calves"], ["Other"], ["stepmill machine"], SRC_DATASET),
  item("cardio-ski-erg", "SkiErg Machine", "cardio", ["skierg", "ski ergometer", "nordic ski machine"], ["cardio", "conditioning", "pull", "core"], ["back", "core", "shoulders", "triceps"], ["Other"], ["skierg machine"], SRC_DATASET),
  item("cardio-upper-erg", "Upper Body Ergometer (Arm Bike)", "cardio", ["arm ergometer", "hand bike", "ube"], ["cardio", "conditioning"], ["shoulders", "back", "chest", "core"], ["Other"], ["upper body ergometer"], SRC_DATASET),
  item("cardio-arc-trainer", "Arc Trainer", "cardio", ["cybex arc", "incline stride machine"], ["cardio", "conditioning"], ["glutes", "quads", "hamstrings"], ["Other"], ["elliptical machine"], SRC_FORMA),
  item("cardio-step-deck", "Aerobic Step Platform / Riser", "cardio", ["step board", "aerobic stepper", "reebok step", "step bench"], ["cardio", "squat", "conditioning"], ["quads", "glutes", "calves"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("cardio-jump-rope-speed", "Speed Jump Rope", "cardio", ["skipping rope", "speed rope", "double under rope", "wire rope"], ["cardio", "conditioning"], ["calves", "shoulders", "forearms"], ["Other"], ["rope"], SRC_DATASET),
  item("cardio-jump-rope-weighted", "Weighted Jump Rope", "cardio", ["heavy skipping rope", "muay thai rope"], ["cardio", "conditioning"], ["calves", "shoulders", "forearms", "core"], ["Other"], ["rope"], SRC_FORMA),
  item("cardio-mini-stepper", "Mini Hydraulic Stepper", "cardio", ["portable stepper", "home stepper"], ["cardio"], ["quads", "glutes", "calves"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("cardio-versaclimber", "Vertical Climber", "cardio", ["versaclimber", "climbing machine"], ["cardio", "conditioning"], ["quads", "glutes", "shoulders", "core"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("cardio-jacobs-ladder", "Climbing Ladder Machine", "cardio", ["jacobs ladder", "endless ladder"], ["cardio", "conditioning"], ["quads", "glutes", "shoulders", "back"], ["Bodyweight"], ["body weight"], SRC_FORMA),

  // ── 7. BODYWEIGHT & CALISTHENICS GEAR (16) ────────────────────────────
  item("bw-rings", "Gymnastic Rings", "bodyweight_calisthenics", ["wooden rings", "calisthenics rings", "olympic rings"], ["pull", "push", "core"], ["back", "chest", "shoulders", "biceps", "triceps", "core"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("bw-parallettes-low", "Low Parallettes / Push-Up Bars", "bodyweight_calisthenics", ["parallettes", "pushup handles", "push up stands", "calisthenics bars"], ["push", "core"], ["chest", "shoulders", "triceps", "core"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("bw-parallettes-high", "High Parallettes / P-Bars", "bodyweight_calisthenics", ["high p-bars", "mini parallel bars", "dip parallettes"], ["push", "core"], ["chest", "triceps", "shoulders", "core"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("bw-wall-stall-bars", "Stall Bars (Swedish Ladder)", "bodyweight_calisthenics", ["swedish wall", "gymnastic wall bars", "ladder bar"], ["core", "mobility", "pull"], ["core", "back", "shoulders"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("bw-outdoor-pullup-rig", "Calisthenics Pull-Up Rig", "bodyweight_calisthenics", ["street workout bar", "park pullup bar", "outdoor rig"], ["pull", "core"], ["back", "biceps", "forearms", "core"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("bw-outdoor-p-bars", "Outdoor Parallel Bars", "bodyweight_calisthenics", ["park dip bars", "calisthenics parallel bars"], ["push", "core"], ["chest", "triceps", "shoulders", "core"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("bw-monkey-bars", "Monkey Bars / Overhead Ladder", "bodyweight_calisthenics", ["overhead bars", "park ladder"], ["pull", "core"], ["back", "forearms", "core"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("bw-wall-box-anchor", "Wall Space (Handstand / Wall Sit)", "bodyweight_calisthenics", ["flat wall", "wall support", "wall slide space"], ["push", "core", "mobility"], ["shoulders", "quads", "core"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("bw-ab-slings", "Hanging Ab Straps / Slings", "bodyweight_calisthenics", ["ab slings", "hanging knee raise straps"], ["core"], ["core"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("bw-floor-mat", "Exercise / Yoga Mat", "bodyweight_calisthenics", ["yoga mat", "workout mat", "gym mat", "pilates mat"], ["core", "mobility"], ["core", "glutes", "hamstrings"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("bw-park-bench", "Park Bench / Sturdy Box (Incline Surface)", "bodyweight_calisthenics", ["sturdy bench", "elevated box", "step up bench"], ["push", "squat", "core"], ["chest", "triceps", "quads", "glutes"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("bw-pegboard", "Climbing Pegboard", "bodyweight_calisthenics", ["peg board", "grip wall board"], ["pull", "core"], ["back", "biceps", "forearms", "core"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("bw-pullup-grip-blocks", "Grip / Pinch Blocks & Hangboard", "bodyweight_calisthenics", ["hangboard", "rock climbing board", "fingerboard", "cannonball grips"], ["pull"], ["forearms", "back"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("bw-sliders", "Core / Gliding Sliders", "bodyweight_calisthenics", ["gliding discs", "furniture sliders", "valsides"], ["core", "hinge", "push"], ["core", "hamstrings", "chest"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("bw-parallettes-rotating", "Rotating Push-Up Handles", "bodyweight_calisthenics", ["perfect pushup", "swivel pushup bars"], ["push"], ["chest", "shoulders", "triceps"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("bw-bodyweight-only", "Open Floor Space (No Equipment)", "bodyweight_calisthenics", ["floor", "no equipment", "bodyweight", "body weight", "home floor"], ["push", "pull", "squat", "hinge", "core", "mobility", "cardio"], ["chest", "back", "quads", "hamstrings", "glutes", "core", "shoulders"], ["Bodyweight"], ["body weight"], SRC_DATASET),

  // ── 8. BANDS & SMALL GEAR (20) ────────────────────────────────────────
  item("band-pullup-assist", "Long Loop Resistance Bands (Superbands)", "bands_small_gear", ["resistance band", "pullup band", "assist band", "power band", "theraband loop"], ["pull", "push", "mobility", "isolation"], ["back", "shoulders", "chest", "glutes"], ["Bands"], ["band", "resistance band"], SRC_DATASET),
  item("band-tube-handles", "Tube Resistance Bands with Handles", "bands_small_gear", ["tube bands", "band kit", "home resistance bands", "toning tube"], ["push", "pull", "isolation"], ["chest", "back", "shoulders", "biceps", "triceps"], ["Bands"], ["resistance band", "band"], SRC_DATASET),
  item("band-mini-loop", "Mini Loop / Booty Bands", "bands_small_gear", ["mini band", "hip circle band", "glute band", "fabric loop band"], ["isolation", "mobility", "squat"], ["glutes", "hamstrings", "quads"], ["Bands"], ["band"], SRC_FORMA),
  item("band-flat-therapy", "Flat Therapy / Rehab Band", "bands_small_gear", ["theraband", "physio band", "flat resistance band", "pt band"], ["mobility", "isolation"], ["shoulders", "glutes", "forearms"], ["Bands"], ["resistance band", "band"], SRC_FORMA),
  item("band-figure-8", "Figure-8 Resistance Band", "bands_small_gear", ["8 band", "chest expander band"], ["pull", "isolation"], ["back", "shoulders", "chest"], ["Bands"], ["band"], SRC_FORMA),
  item("gear-trx-suspension", "Suspension Trainer (TRX-Style)", "bands_small_gear", ["trx", "suspension straps", "bodyweight straps", "gym straps"], ["pull", "push", "core", "squat"], ["back", "core", "chest", "shoulders", "glutes"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("gear-ab-wheel", "Ab Wheel / Core Roller", "bands_small_gear", ["ab roller", "abs wheel", "rollout wheel", "wheel roller"], ["core"], ["core", "shoulders", "back"], ["Other"], ["wheel roller"], SRC_DATASET),
  item("gear-medicine-ball", "Medicine Ball", "bands_small_gear", ["med ball", "weighted ball", "rubber med ball"], ["core", "rotation", "conditioning", "push"], ["core", "shoulders", "chest", "glutes"], ["Other"], ["medicine ball"], SRC_DATASET),
  item("gear-slam-ball", "Slam Ball (No-Bounce)", "bands_small_gear", ["dead ball", "d-ball", "crossfit slam ball"], ["conditioning", "core", "hinge"], ["core", "back", "shoulders", "glutes"], ["Other"], ["medicine ball"], SRC_FORMA),
  item("gear-wall-ball", "Wall Ball (Soft Med Ball)", "bands_small_gear", ["soft med ball", "squat toss ball"], ["squat", "push", "conditioning"], ["quads", "glutes", "shoulders", "core"], ["Other"], ["medicine ball"], SRC_FORMA),
  item("gear-stability-ball", "Stability Ball (Swiss / Gym Ball)", "bands_small_gear", ["swiss ball", "exercise ball", "yoga ball", "balance ball", "birthing ball"], ["core", "mobility", "hinge"], ["core", "hamstrings", "glutes", "chest"], ["Other"], ["stability ball"], SRC_DATASET),
  item("gear-bosu", "BOSU Balance Trainer", "bands_small_gear", ["bosu ball", "half ball", "balance dome"], ["core", "squat", "mobility"], ["core", "quads", "calves", "glutes"], ["Other"], ["bosu ball"], SRC_DATASET),
  item("gear-balance-board", "Wobble / Balance Board", "bands_small_gear", ["balance disc", "wobble disc", "ankle board"], ["mobility", "core"], ["calves", "core", "glutes"], ["Other"], ["bosu ball"], SRC_FORMA),
  item("gear-grip-strengthener", "Hand Grip Strengthener", "bands_small_gear", ["gripper", "crush gripper", "captains of crush", "forearm gripper"], ["isolation"], ["forearms"], ["Other"], ["weighted"], SRC_FORMA),
  item("gear-wrist-roller", "Handheld Wrist Roller", "bands_small_gear", ["forearm roller", "rope wrist roller"], ["isolation"], ["forearms"], ["Other"], ["roller"], SRC_FORMA),
  item("gear-hip-circle", "Thick Fabric Hip Circle", "bands_small_gear", ["sling shot hip band", "heavy glute band"], ["squat", "mobility"], ["glutes", "hamstrings"], ["Bands"], ["band"], SRC_FORMA),
  item("gear-door-anchor", "Resistance Band Door Anchor", "bands_small_gear", ["band anchor", "door strap"], ["push", "pull"], ["back", "chest", "shoulders"], ["Bands"], ["band"], SRC_FORMA),
  item("gear-push-pad", "Squat Barbell Pad / Hip Thrust Pad", "bands_small_gear", ["bar pad", "neck pad", "foam bar cushion"], ["squat", "hinge"], ["glutes", "quads"], ["Barbell"], ["barbell"], SRC_FORMA),
  item("gear-fat-grips", "Thick Bar Grips (Fat Gripz-Style)", "bands_small_gear", ["fat grip", "thick grip sleeves", "silicone bar grip"], ["pull", "push"], ["forearms", "biceps", "triceps"], ["Dumbbell", "Barbell"], ["dumbbell", "barbell"], SRC_FORMA),
  item("gear-lifting-straps", "Lifting Straps / Versas", "bands_small_gear", ["wrist straps", "deadlift straps", "pulling straps"], ["pull", "hinge"], ["back", "forearms", "hamstrings"], ["Barbell", "Dumbbell"], ["barbell", "dumbbell"], SRC_FORMA),

  // ── 9. FUNCTIONAL & STRONGMAN GEAR (16) ───────────────────────────────
  item("func-push-sled", "Push Sled / Prowler", "functional_strongman", ["sled", "prowler", "turf sled", "weighted sled"], ["conditioning", "squat", "push"], ["quads", "glutes", "hamstrings", "calves", "core"], ["Other"], ["sled machine"], SRC_FORMA),
  item("func-pull-sled", "Pull Sled / Drag Sled with Harness", "functional_strongman", ["drag sled", "sprint sled", "sled harness"], ["conditioning", "hinge", "pull"], ["hamstrings", "glutes", "quads", "back"], ["Other"], ["sled machine"], SRC_FORMA),
  item("func-tank-sled", "Magnetic Resistance Push Sled", "functional_strongman", ["torque tank", "wheel sled"], ["conditioning", "push"], ["quads", "glutes", "shoulders", "core"], ["Other"], ["sled machine"], SRC_FORMA),
  item("func-battle-ropes", "Battle Ropes", "functional_strongman", ["heavy rope", "conditioning rope", "battling ropes", "wave rope"], ["conditioning", "core"], ["shoulders", "core", "forearms", "back"], ["Other"], ["rope"], SRC_DATASET),
  item("func-plyo-box-wood", "Wooden Plyo Box (3-in-1)", "functional_strongman", ["plyo box", "jump box", "box jump platform", "plyometric box"], ["conditioning", "squat"], ["quads", "glutes", "calves"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("func-plyo-box-soft", "Soft Foam Plyo Box", "functional_strongman", ["foam jump box", "soft plyometric box"], ["conditioning", "squat"], ["quads", "glutes", "calves"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("func-tire", "Strongman Flip Tire", "functional_strongman", ["tyre", "tractor tire", "tire flip", "gym tyre"], ["hinge", "conditioning", "push"], ["glutes", "hamstrings", "quads", "back", "shoulders"], ["Other"], ["tire"], SRC_DATASET),
  item("func-sledgehammer", "Sledgehammer (Tire Slam)", "functional_strongman", ["gym hammer", "tire hammer", "weighted hammer"], ["conditioning", "rotation", "core"], ["core", "shoulders", "back", "forearms"], ["Other"], ["hammer"], SRC_DATASET),
  item("func-sandbag-strongman", "Strongman Sandbag", "functional_strongman", ["sandbag", "powerbag", "bulgarian bag", "sand bag"], ["carry", "hinge", "squat", "conditioning"], ["core", "back", "glutes", "hamstrings", "quads"], ["Other"], ["weighted"], SRC_FORMA),
  item("func-bulgarian-bag", "Bulgarian Bag", "functional_strongman", ["crescent bag", "wrestling bag"], ["rotation", "conditioning", "squat"], ["shoulders", "core", "quads", "back"], ["Other"], ["weighted"], SRC_FORMA),
  item("func-farmers-handles", "Farmer's Walk Handles", "functional_strongman", ["farmers carry", "carry handles", "farmer walk bars"], ["carry", "core"], ["forearms", "core", "shoulders", "back", "glutes"], ["Other"], ["weighted"], SRC_FORMA),
  item("func-yoke", "Strongman Yoke", "functional_strongman", ["super yoke", "yoke walk frame"], ["carry", "squat", "core"], ["quads", "glutes", "core", "back"], ["Other"], ["weighted"], SRC_FORMA),
  item("func-log-bar", "Strongman Log Bar", "functional_strongman", ["log press", "strongman log"], ["push", "hinge"], ["shoulders", "triceps", "chest", "back"], ["Barbell"], ["barbell"], SRC_FORMA),
  item("func-axle-bar", "Axle / Fat Barbell", "functional_strongman", ["axle bar", "thick straight bar"], ["hinge", "push", "pull"], ["forearms", "back", "shoulders", "hamstrings"], ["Barbell"], ["barbell"], SRC_FORMA),
  item("func-agility-ladder", "Agility Ladder & Cones", "functional_strongman", ["speed ladder", "footwork ladder", "training cones"], ["conditioning", "cardio"], ["calves", "quads"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("func-hurdles", "Mini Agility Hurdles", "functional_strongman", ["plyo hurdles", "speed hurdles"], ["conditioning", "squat"], ["quads", "glutes", "calves"], ["Bodyweight"], ["body weight"], SRC_FORMA),

  // ── 10. MOBILITY & RECOVERY GEAR (16) ─────────────────────────────────
  item("mob-foam-roller", "Foam Roller (Standard / Grid)", "mobility_recovery", ["foam roll", "rumble roller", "trigger point roller", "muscle roller"], ["mobility"], ["back", "quads", "hamstrings", "glutes", "calves"], ["Other"], ["roller"], SRC_DATASET),
  item("mob-foam-roller-vib", "Vibrating Foam Roller", "mobility_recovery", ["electric roller", "vibration roller"], ["mobility"], ["back", "quads", "hamstrings", "calves"], ["Other"], ["roller"], SRC_FORMA),
  item("mob-lacrosse-ball", "Lacrosse / Trigger Point Ball", "mobility_recovery", ["massage ball", "spiky ball", "myofascial ball", "peanut ball"], ["mobility"], ["shoulders", "glutes", "back", "calves"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("mob-yoga-strap", "Yoga / Stretching Strap", "mobility_recovery", ["stretch strap", "mobility strap", "stretch belt", "d-ring strap"], ["mobility"], ["hamstrings", "shoulders", "glutes"], ["Bands"], ["band"], SRC_FORMA),
  item("mob-yoga-blocks", "Yoga Blocks (Foam / Cork)", "mobility_recovery", ["stretch block", "foam block", "cork block"], ["mobility"], ["hamstrings", "glutes", "shoulders", "core"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("mob-slant-board", "Slant Board / Calf Stretch Wedge", "mobility_recovery", ["wedge board", "squat wedge", "incline calf board", "kneeovertoes wedge"], ["mobility", "squat"], ["calves", "quads"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("mob-dowel-pvc", "Mobility Dowel / PVC Pipe", "mobility_recovery", ["pvc pipe", "wooden stick", "shoulder dislocate stick", "mobility stick", "broomstick"], ["mobility"], ["shoulders", "back", "core"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("mob-massage-gun", "Percussion Massage Gun", "mobility_recovery", ["theragun", "hypervolt", "massage gun", "recovery gun"], ["mobility"], ["quads", "hamstrings", "glutes", "shoulders", "back"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("mob-peanut-roller", "Double Peanut Massage Ball", "mobility_recovery", ["duoball", "spine roller", "thoracic peanut"], ["mobility"], ["back", "shoulders"], ["Other"], ["roller"], SRC_FORMA),
  item("mob-roller-stick", "Handheld Muscle Roller Stick", "mobility_recovery", ["massage stick", "leg roller stick", "tiger tail"], ["mobility"], ["quads", "calves", "hamstrings"], ["Other"], ["roller"], SRC_FORMA),
  item("mob-stretching-cage", "Stretching / Flexibility Cage", "mobility_recovery", ["stretch station", "flexibility rack"], ["mobility"], ["hamstrings", "glutes", "shoulders", "back"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("mob-back-wheel", "Yoga / Back Stretch Wheel", "mobility_recovery", ["chirp wheel", "spine wheel", "dharma wheel"], ["mobility"], ["back", "shoulders", "chest"], ["Other"], ["roller"], SRC_FORMA),
  item("mob-bolster", "Yoga Bolster / Foam Cushion", "mobility_recovery", ["stretch bolster", "knee pad cushion"], ["mobility"], ["back", "glutes", "hamstrings"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("mob-wrist-wrap-mob", "Ankle / Wrist Mobility Straps", "mobility_recovery", ["floss band", "voodoo floss", "compression floss band"], ["mobility"], ["calves", "quads", "shoulders", "forearms"], ["Bands"], ["band"], SRC_FORMA),
  item("mob-inversion-table", "Inversion Table", "mobility_recovery", ["back inversion bench", "spine decompression table"], ["mobility"], ["back", "core"], ["Bodyweight"], ["body weight"], SRC_FORMA),
  item("mob-calf-stretcher", "Rocker Calf Stretcher", "mobility_recovery", ["foot rocker", "achilles stretcher"], ["mobility"], ["calves"], ["Bodyweight"], ["body weight"], SRC_FORMA),
];

// Validate uniqueness and schema
const seenIds = new Set();
const seenNames = new Set();
for (const entry of RAW_ITEMS) {
  if (!entry.id || seenIds.has(entry.id)) {
    throw new Error(`Duplicate or empty id: ${entry.id}`);
  }
  if (!entry.name || seenNames.has(entry.name.toLowerCase())) {
    throw new Error(`Duplicate or empty name: ${entry.name}`);
  }
  if (!VALID_CATEGORIES.includes(entry.category)) {
    throw new Error(`Invalid category "${entry.category}" on ${entry.id}`);
  }
  seenIds.add(entry.id);
  seenNames.add(entry.name.toLowerCase());
}

// Verify all raw equipment values from exercises-dataset.json are covered
const exDatasetPath = path.join(ROOT, "public", "data", "exercises-dataset.json");
if (fs.existsSync(exDatasetPath)) {
  const exData = JSON.parse(fs.readFileSync(exDatasetPath, "utf8"));
  const datasetRaws = new Set(exData.map((e) => String(e.equipmentRaw || "").toLowerCase()).filter(Boolean));
  const coveredRaws = new Set();
  for (const entry of RAW_ITEMS) {
    for (const r of entry.datasetEquipmentRaw) coveredRaws.add(r.toLowerCase());
  }
  const missing = [...datasetRaws].filter((r) => !coveredRaws.has(r));
  if (missing.length > 0) {
    throw new Error(`Uncovered dataset equipmentRaw values: ${missing.join(", ")}`);
  }
}

const byCategory = {};
const bySource = {};
for (const entry of RAW_ITEMS) {
  byCategory[entry.category] = (byCategory[entry.category] || 0) + 1;
  bySource[entry.source] = (bySource[entry.source] || 0) + 1;
}

const output = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString().slice(0, 10),
  totalItems: RAW_ITEMS.length,
  sources: [
    {
      name: SRC_DATASET.source,
      licence: SRC_DATASET.licence,
      url: "https://github.com/hasaneyldrm/exercises-dataset",
      count: bySource[SRC_DATASET.source] || 0,
    },
    {
      name: SRC_FREE_DB.source,
      licence: SRC_FREE_DB.licence,
      url: "https://github.com/yuhonas/free-exercise-db",
      count: bySource[SRC_FREE_DB.source] || 0,
    },
    {
      name: SRC_FORMA.source,
      licence: SRC_FORMA.licence,
      url: "https://github.com/ambativjathin/forma-gym-planner",
      count: bySource[SRC_FORMA.source] || 0,
    },
  ],
  countsByCategory: byCategory,
  items: RAW_ITEMS,
};

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
fs.writeFileSync(OUT_PATH, JSON.stringify(output, null, 2) + "\n", "utf8");
console.log(`Wrote ${RAW_ITEMS.length} deduplicated equipment items to ${OUT_PATH}`);
console.log("By category:", byCategory);
