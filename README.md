# Forma — Gym Workout & Diet Planner

An editorial, evidence-based workout and nutrition planning web application built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, and **GSAP**.

**Live Demo:** https://forma-gym-planner.vercel.app  
**Repository:** https://github.com/ambativjathin/forma-gym-planner

> **Not medical advice.** All training splits, calorie/macro estimates, and meal suggestions are educational tools based on published guidelines (WHO, ACSM, Mifflin-St Jeor, ISSN). Consult a qualified healthcare professional before starting any new fitness or nutrition program, especially if you are under 18, pregnant/nursing, or managing a medical condition.

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Architecture & Data Sources](#architecture--data-sources)
- [Local Setup](#local-setup)
- [Deployment (Vercel & Google OAuth)](#deployment-vercel--google-oauth)
- [Testing](#testing)
- [Legal & Privacy](#legal--privacy)
- [License](#license)

---

## Features

- **Google OAuth + Guest Mode & Custom Display Name**: Sign in with Google via NextAuth.js (or continue immediately as Guest) with user-scoped persistence in `localStorage` and a custom Display Name option.
- **Quick 2-Step Onboarding + Health Check**: Starts with Goal, Training Days, Equipment, and Diet (`veg, non-veg, eggetarian, vegan or Jain`), followed by a short health check (real age, height, weight, pregnancy/nursing, injuries, medical conditions) and an explicit not-medical-advice acknowledgement before generating any plan (full 4-step preferences remain available anytime).
- **Smart Split Recommender (`src/lib/rules/splitRecommender.ts`)**: Day-, experience-, and recovery-aware split recommendations with side-by-side comparison, pros/cons, weekly sets per muscle, and WHO/ACSM/Schoenfeld citations.
- **Interactive Anatomical Body Diagram**: Clickable front and back SVG muscle selector for all 11 muscle groups (`chest`, `back`, `shoulders`, `biceps`, `triceps`, `forearms`, `core`, `glutes`, `quads`, `hamstrings`, `calves`).
- **Daily Workout Planner, Warm-Ups, Recovery & Downloads**:
  - Mon–Sun Daily Planner view + `All Sessions` template manager.
  - Muscle-specific dynamic warm-up drills and injury-aware rest-day active recovery drills.
  - Embedded coaching demos (YouTube Data API v3 with YouTube Search fallback), exercise swapping, custom sessions, multiple weekly schedules (create/switch/delete), non-blocking recovery warnings, and `.txt` workout downloads.
- **Weekly Planner & Progress Tracking**: Drag-and-drop weekly calendar for workouts, meals, and rest days; repeat weekly; mark done; reschedule missed sessions without breaking the base split; body weight & lift performance logs (with estimated 1RM); `.ics` calendar export and printable PDF layout.
- **Weekly Diet Rotation, Recipes & Nutrition Cross-Referencing**:
  - Mifflin-St Jeor BMR/TDEE with strict safety guardrails (blocks calorie deficits for under-18, pregnant/nursing, medical conditions, or low BMI).
  - Strict Jain/vegan/allergy/disliked-food filtering, daily variety across Mon–Sun, weekly rotation (Week 1–4+), portion scaling, meal swaps, step-by-step **recipes**, and Day/Week grocery lists.
  - Live cross-referencing across **USDA FoodData Central**, **Open Food Facts**, and **IFCT 2017 (ICMR-NIN)** with conflict/missing data flags.
- **Food Scanning & Daily Intake Meter**:
  - Three food logging paths (**Photo Scan**, **Barcode Scan** via Open Food Facts, and **Search / Manual Entry** with Indian dishes, recent, and favourite foods), all passing through a mandatory **Review Screen** with portion sliders, match swapping, and diet/allergy conflict warnings.
- **Exercise Library (`/exercises` & `/exercises/[id]`)**: 1,324 exercises imported from `hasaneyldrm/exercises-dataset` (MIT-licensed metadata & English instructions only — **Option A**: Gym visual images/GIFs are excluded to respect the dataset's media license exception; demos use YouTube Data API v3 or YouTube Search fallback).
- **Live Workout Mode (`/workouts/live`)**: Full-screen one-handed session runner with set logging, automatic rest timer, Screen Wake Lock, per-set autosave, smart equipment swaps ("machine busy/missing"), and workout summary.
- **Progress, Recovery & Coach Chat (`/planner` & `/coach`)**: Estimated 1RM & PR charts, auto-progression & deload suggestions, weekly muscle volume heatmap on the anatomical diagram, offline PWA sync queue, reminders, daily readiness check-in, private body measurements & progress photos, store-section grocery list + batch-cooking prep, shareable `/share` plan links, toggleable achievements, i18n setup (`src/lib/i18n/messages.ts`), and server-side `/api/coach` chat with medical safety guardrails.

---

## Tech Stack

- **Framework**: Next.js 16 (App Router), React 19, TypeScript
- **Styling**: Tailwind CSS v4 (light & dark themes)
- **Animations**: GSAP + `ScrollTrigger` + `@gsap/react` (`useGSAP`, respecting `prefers-reduced-motion`)
- **Auth**: NextAuth.js (Google Provider + Guest fallback)
- **Icons**: Lucide React
- **Testing**: Vitest

---

## Architecture & Data Sources

- **Storage Layer (`src/lib/storage/`)**: `StorageAdapter` interface backed by `LocalStorageAdapter` for v1, decoupled from UI and domain logic so a database adapter can be swapped in later.
- **Server-Side API Routes (`src/app/api/`)**:
  - `/api/auth/[...nextauth]` & `/api/auth/status`: Google OAuth session handling.
  - `/api/exercises`: `wger.de` REST API v2 with 1-hour server cache and curated NSCA/ACSM fallback.
  - `/api/videos`: YouTube Data API v3 search preferring reputable coaching channels, with safe search-link fallback.
  - `/api/nutrition`: Searches the imported local Indian & sourced food index (`public/data/foods-index.json`, built from Anuvaad INDB CC BY 4.0, USDA FoodData Central CC0 1.0, Open Food Facts India ODbL 1.0, and Forma Standard Recipes), and cross-references live USDA FoodData Central and Open Food Facts APIs, flagging conflicting (>20% calorie variance) or missing data (`null`, shown as "not available").
- **Food Import Pipeline (`npm run import:foods`)**:
  - `scripts/import-foods.mjs` fetches, validates, deduplicates, and normalises per-100g / per-100ml nutrition data from **Anuvaad INDB (CC BY 4.0)**, **USDA FoodData Central (CC0 1.0)**, **Open Food Facts India (ODbL 1.0)**, and **Forma Standard Recipes** (`src/lib/nutrition/standardRecipes.mjs`).
  - Applies automated Jain-friendly (no meat/fish/egg, no alliums, no root/tuber vegetables), diet (`vegetarian`, `eggetarian`, `vegan`, `non_vegetarian`, `jain`), and allergen (`dairy`, `gluten`, `nuts`, `soy`, `eggs`, `fish`, `shellfish`, `sesame`) tagging via `src/lib/nutrition/foodRules.mjs`.
  - Outputs the lazy-loaded compact index `public/data/foods-index.json`, recipe breakdown `public/data/foods-recipes.json`, and validation/outlier report `src/data/foodImportReport.json`.
  - **IFCT 2017 (ICMR-NIN)** is NOT bundled or redistributed; it is used solely as a non-redistributed validation reference.
  - `/api/nutrition/barcode`: Open Food Facts barcode lookup with caching.
  - `/api/food-scan`: Server-side AI vision route returning structured food item & portion JSON only (rate-limited, discards photos after analysis).
  - `/api/coach`: Server-side AI Coach route with rate limiting, medical safety guardrails, and user confirmation before plan edits.

---

## Local Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Create `.env.local` in the project root (all keys are used **server-side only**):
   ```env
   NEXTAUTH_URL=http://localhost:3000
   NEXTAUTH_SECRET=your-random-32-char-secret
   GOOGLE_CLIENT_ID=
   GOOGLE_CLIENT_SECRET=
   YOUTUBE_API_KEY=
   USDA_API_KEY=
   GEMINI_API_KEY=
   OPENAI_API_KEY=
   ```
   - Without `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`, the app runs in **Guest (Local Storage)** mode.
   - Without `YOUTUBE_API_KEY`, exercise and warm-up demos provide a direct **YouTube Search** link.
   - Without `USDA_API_KEY`, nutrition lookup uses `DEMO_KEY` alongside Open Food Facts and IFCT 2017.
   - `GEMINI_API_KEY` (or `OPENAI_API_KEY`) enables server-side photo food recognition in `/api/food-scan`. Without either key, photo scan gracefully prompts the user to search or enter foods manually.

3. **Run development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

---

## Deployment (Vercel & Google OAuth)

1. Push the repository to GitHub (`.env.local` is ignored via `.gitignore`).
2. Import the repository in Vercel and add the production environment variables under **Settings → Environment Variables**:
   - `NEXTAUTH_URL` = `https://forma-gym-planner.vercel.app`
   - `NEXTAUTH_SECRET` = *(random 32+ character secret)*
   - `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET`
   - `YOUTUBE_API_KEY` *(optional)*
   - `USDA_API_KEY` *(optional)*
3. In Google Cloud Console, add `https://forma-gym-planner.vercel.app` to **Authorized JavaScript origins** and `https://forma-gym-planner.vercel.app/api/auth/callback/google` to **Authorized redirect URIs**.

---

## Testing

```bash
npx tsc --noEmit
npm test
npm run build
```

Unit tests cover:
- `src/lib/rules/__tests__/splitRecommender.test.ts` (split rules, day limits, priority muscles)
- `src/lib/nutrition/__tests__/calculator.test.ts` (Mifflin-St Jeor & safety guardrails)
- `src/lib/nutrition/__tests__/dietFilter.test.ts` (Jain/vegan/allergy filtering & weekly rotation)

---

## Legal & Privacy

- [Privacy Policy](/legal/privacy) (`src/app/legal/privacy/page.tsx`)
- [Terms of Use & Medical Disclaimer](/legal/terms) (`src/app/legal/terms/page.tsx`)

---

## License

MIT
