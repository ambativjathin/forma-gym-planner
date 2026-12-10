import Link from "next/link";
import { ArrowDownRight } from "lucide-react";
import { OnboardingWizard } from "@/components/OnboardingWizard";

export default function HomePage() {
  return (
    <div className="space-y-10">
      <section className="border-b border-[var(--border)] pb-7 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-3 max-w-2xl">
          <p className="text-xs font-mono uppercase tracking-widest text-[var(--terracotta)]">
            Forma · Workout & Diet Planner
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight leading-tight">
            Train with structure. Eat with clarity.
          </h1>
          <p className="text-sm sm:text-base text-[var(--muted)]">
            Build injury-aware workout splits and personalized vegetarian,
            eggetarian, vegan, or Jain meal plans—no sign-in required.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <a
            href="#plan-builder"
            className="inline-flex items-center gap-2 rounded-md bg-[var(--terracotta)] hover:bg-[var(--terracotta-hover)] text-white px-5 py-2.5 text-sm font-semibold transition-colors"
          >
            Build my plan
            <ArrowDownRight className="h-4 w-4" />
          </a>
          <Link
            href="/workouts"
            className="inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-medium hover:border-[var(--ink)] transition-colors"
          >
            Browse workouts
          </Link>
        </div>
      </section>

      <div id="plan-builder">
        <OnboardingWizard />
      </div>
    </div>
  );
}
