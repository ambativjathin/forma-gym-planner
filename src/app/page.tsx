import Link from "next/link";
import { ArrowDownRight } from "lucide-react";
import { OnboardingWizard } from "@/components/OnboardingWizard";

export default function HomePage() {
  return (
    <div className="space-y-12">
      {/* Bold Asymmetric Neo-Brutalist Landing Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch border-b-[3px] border-[var(--border)] pb-10">
        <div className="lg:col-span-7 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <span className="inline-block px-2.5 py-1 text-xs font-mono font-bold uppercase tracking-wider bg-[var(--mustard)] text-[#141414] rounded-[2px]">
              Forma · Workout &amp; Diet Planner
            </span>
            <h1
              className="text-4xl sm:text-6xl font-bold tracking-tight leading-[1.02]"
              style={{ fontFamily: "var(--font-archivo), var(--font-space), sans-serif" }}
            >
              Train with structure. Eat with clarity.
            </h1>
            <p className="text-base sm:text-lg text-[var(--muted)] max-w-xl">
              Build injury-aware workout splits (skips exercises you flag) and
              personalized veg, non-veg, eggetarian, vegan or Jain meal
              plans—no sign-in required.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href="#plan-builder"
              className="nb-btn inline-flex items-center gap-2 bg-[var(--terracotta)] text-[#141414] px-6 py-3 text-sm font-bold"
            >
              Build my plan
              <ArrowDownRight className="h-4 w-4" />
            </a>
            <Link
              href="/share?sample=1"
              className="nb-btn inline-flex items-center bg-[var(--mustard)] text-[#141414] px-5 py-3 text-sm font-bold"
            >
              View a sample plan
            </Link>
            <Link
              href="/workouts"
              className="nb-btn inline-flex items-center bg-[var(--surface)] text-[var(--ink)] px-5 py-3 text-sm font-bold hover:bg-[var(--mustard)] hover:text-[#141414]"
            >
              Browse workouts
            </Link>
          </div>
        </div>

        <div className="lg:col-span-5 nb-card p-5 flex flex-col justify-between gap-4 bg-[var(--surface)]">
          <div className="space-y-3">
            <span className="inline-block px-2 py-0.5 text-[11px] font-mono font-bold uppercase bg-[var(--olive)] text-[#141414] rounded-[2px]">
              What You Get
            </span>
            <div className="divide-y-2 divide-[var(--border)] border-t-2 border-b-2 border-[var(--border)]">
              <div className="py-2.5 flex items-center justify-between gap-2 text-xs">
                <span className="font-bold">Smart Split Recommender</span>
                <span className="font-mono bg-[var(--surface-alt)] px-2 py-0.5 rounded-[2px]">
                  1–6 Days
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-bold">Injury-Aware Workouts</span>
                  <span className="block text-[11px] text-[var(--muted)]">
                    Skips exercises you flag
                  </span>
                </div>
                <span className="font-mono bg-[var(--surface-alt)] px-2 py-0.5 rounded-[2px]">
                  11 Muscles
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2 text-xs">
                <span className="font-bold">Weekly Meal Rotation</span>
                <span className="font-mono bg-[var(--surface-alt)] px-2 py-0.5 rounded-[2px]">
                  Veg · Non-Veg · Egg · Vegan · Jain
                </span>
              </div>
            </div>
          </div>
          <p className="text-xs font-mono text-[var(--muted)]">
            Guest mode: your data is saved on this device.
          </p>
        </div>
      </section>

      {/* Product Preview */}
      <section
        aria-label="Forma weekly plan preview"
        className="nb-card bg-[var(--surface)] p-4 sm:p-5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-mono font-bold uppercase text-[var(--muted)]">
            Product Preview — Generated Weekly Split &amp; Daily Intake
          </span>
          <Link
            href="/share?sample=1"
            className="text-xs font-mono font-bold underline text-[var(--terracotta)]"
          >
            Open read-only sample plan →
          </Link>
        </div>
        <div className="border-[2px] border-[var(--border)] overflow-hidden">
          <img
            src="/forma-preview.png"
            width={1200}
            height={630}
            alt="Forma generated weekly Upper/Lower workout split and daily nutrition intake preview"
            className="w-full h-auto block"
          />
        </div>
      </section>

      <div id="plan-builder">
        <OnboardingWizard />
      </div>
    </div>
  );
}
