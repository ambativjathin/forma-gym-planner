import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { TodayDashboard } from "@/components/TodayDashboard";

export const metadata: Metadata = {
  title: "Forma — Gym & Nutrition Planner",
  description:
    "Calm, injury-aware workout splits, live session tracking, and personalized Indian & global nutrition planning.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "Forma — Gym & Nutrition Planner",
    description:
      "Calm, injury-aware workout splits, live session tracking, and personalized Indian & global nutrition planning.",
    url: "https://forma-gym-planner.vercel.app/",
  },
};

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>;
}) {
  const params = await searchParams;
  const forceEdit = params?.edit === "1";

  return (
    <Suspense
      fallback={
        <section className="space-y-6 py-4">
          <div className="space-y-3 max-w-2xl">
            <p className="text-xs font-mono uppercase tracking-widest text-[#F59E0B]">
              Local-First Fitness &amp; Nutrition
            </p>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-[#EDEDEF]">
              Build a safe, injury-aware workout split and meal plan.
            </h1>
            <p className="text-sm text-[#9296A1] leading-relaxed">
              Forma helps you pick a 1–6 day split that fits your schedule, logs
              sets and rest timers offline, and tracks Indian and global foods
              using sourced nutrition tables—never inventing calories or missing
              values.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#plan-builder"
                className="inline-flex items-center rounded-md bg-[#F59E0B] hover:bg-[#D97706] px-4 py-2 text-sm font-semibold text-[#0B0C0E] transition-colors"
              >
                Build my plan
              </a>
              <Link
                href="/share?sample=1"
                className="inline-flex items-center rounded-md border border-[#252830] bg-[#15171B] px-4 py-2 text-sm font-medium text-[#EDEDEF] hover:border-[#323640]"
              >
                View sample plan
              </Link>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="rounded-lg border border-[#252830] bg-[#15171B] p-4">
              <h2 className="text-sm font-semibold text-[#EDEDEF]">Smart Splits</h2>
              <p className="text-xs text-[#9296A1] mt-1">
                1–6 day routines that skip exercises matching flagged injuries.
              </p>
            </div>
            <div className="rounded-lg border border-[#252830] bg-[#15171B] p-4">
              <h2 className="text-sm font-semibold text-[#EDEDEF]">Sourced Nutrition</h2>
              <p className="text-xs text-[#9296A1] mt-1">
                Anuvaad INDB, USDA Foundation Foods, and Open Food Facts India.
              </p>
            </div>
            <div className="rounded-lg border border-[#252830] bg-[#15171B] p-4">
              <h2 className="text-sm font-semibold text-[#EDEDEF]">Safety Guardrails</h2>
              <p className="text-xs text-[#9296A1] mt-1">
                Blocks calorie deficits for under-18, pregnant, medical, or low-BMI profiles.
              </p>
            </div>
          </div>
        </section>
      }
    >
      <TodayDashboard forceEdit={forceEdit} />
    </Suspense>
  );
}
