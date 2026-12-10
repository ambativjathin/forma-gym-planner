# Forma — Gym Workout & Diet Planner

An editorial, evidence-based workout and nutrition planning web application built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, and **GSAP**.

> **Not medical advice.** All training splits, calorie/macro estimates, and meal suggestions are educational tools based on published guidelines (WHO, ACSM, Mifflin-St Jeor, ISSN). Consult a qualified healthcare professional before starting any new fitness or nutrition program, especially if you are under 18, pregnant/nursing, or managing a medical condition.

---

## Features

- **Google OAuth + Guest Mode**: Sign in with Google via NextAuth.js (or continue immediately as Guest) with user-scoped persistence in `localStorage`.
- **Separated Storage Layer**: `src/lib/storage/` defines a `StorageAdapter` interface (`LocalStorageAdapter` for v1) so a database backend can be swapped in without modifying UI or domain logic.
- **Multi-Step Onboarding**: Collects age, sex, height/weight (with `cm`/`ft-in` & `kg`/`lbs` toggles), activity level, goal, experience, equipment, training days/preferred days/session duration, priority muscles, injuries, medical conditions, diet type (Vegetarian, Non-Vegetarian, Eggetarian, Vegan, Jain), allergies, disliked foods, Indian & international cuisines, and budget.
- **Smart Split Recommender (`src/lib/rules/splitRecommender.ts`)**: Day- and recovery-aware split recommendations with side-by-side comparison, pros/cons, weekly sets per muscle, WHO/ACSM/Schoenfeld citations, and unit tests.
- **Interactive Front & Back Body Diagram**: Clickable SVG muscle selector for all 11 muscle groups (`chest`, `back`, `shoulders`, `biceps`, `triceps`, `forearms`, `core`, `glutes`, `quads`, `hamstrings`, `calves`).
- **Workouts, Swaps & Coaching Videos**: Cross-referenced with `wger.de` API + injury-safe exercise catalog, progressive overload guidance, custom session/schedule builder with non-blocking recovery warnings, and YouTube Data API v3 coaching demos (with safe YouTube search link fallback—never hardcoded or invented video IDs).
- **Weekly Planner & Progress Tracking**: Drag-and-drop weekly calendar for workouts, meals, and rest days; repeat weekly; mark done; reschedule missed sessions without breaking the base split; body weight & lift performance logs; `.ics` calendar export and printable PDF layout.
- **Diet Planner & Nutrition Cross-Referencing**: Mifflin-St Jeor BMR/TDEE with strict safety guardrails (blocks calorie deficits for under-18, pregnant/nursing, medical conditions, or low BMI), strict Jain/vegan/allergy/disliked-food filtering, portion scaling, meal swaps, grocery list, and live cross-referencing across **USDA FoodData Central**, **Open Food Facts**, and **IFCT 2017 (ICMR-NIN)** with conflict/missing data flags.

---

## Setup & Installation

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env.local` and fill in any optional API keys (all keys are used **server-side only**):
   ```env
   NEXTAUTH_URL=http://localhost:3000
   NEXTAUTH_SECRET=your-random-secret
   GOOGLE_CLIENT_ID=
   GOOGLE_CLIENT_SECRET=
   YOUTUBE_API_KEY=
   USDA_API_KEY=
   ```
   - Without `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`, the app runs seamlessly in **Guest (Local Storage)** mode.
   - Without `YOUTUBE_API_KEY`, exercise demos provide a direct **YouTube Search** link instead of embedding unverified video IDs.
   - Without `USDA_API_KEY`, the nutrition cross-referencer uses `DEMO_KEY` alongside Open Food Facts and IFCT 2017.

3. **Run development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

4. **Run unit tests & type-check**:
   ```bash
   npx tsc --noEmit
   npm test
   ```
