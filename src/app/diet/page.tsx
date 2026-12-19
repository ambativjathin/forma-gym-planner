import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { DietWorkspace } from "@/components/DietWorkspace";

export const metadata: Metadata = {
  title: "Diet & Food Intake Tracker — Forma",
  description:
    "Track daily calories, macros, and micronutrients across Indian and global foods from Anuvaad INDB, USDA, and Open Food Facts.",
  alternates: { canonical: "/diet" },
  openGraph: {
    title: "Diet & Food Intake Tracker — Forma",
    description:
      "Track daily calories, macros, and micronutrients across Indian and global foods from Anuvaad INDB, USDA, and Open Food Facts.",
    url: "https://forma-gym-planner.vercel.app/diet",
  },
};

function DietSsrShell() {
  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-[#EDEDEF]">
          Diet &amp; Food Intake Tracker
        </h1>
        <p className="text-sm text-[#9296A1]">
          Search sourced Indian and global foods, scan barcodes, and track daily
          calories, macros and micronutrients.
        </p>
      </header>
      <div className="rounded-lg border border-[#252830] bg-[#15171B] p-4">
        <label htmlFor="diet-ssr-search" className="sr-only">
          Search foods
        </label>
        <input
          id="diet-ssr-search"
          type="search"
          readOnly
          placeholder="Search Indian dishes, USDA ingredients or packaged foods..."
          className="w-full rounded-md border border-[#252830] bg-[#0B0C0E] px-3.5 py-2.5 text-sm text-[#EDEDEF] placeholder:text-[#8A8E9B]"
        />
      </div>
      <div className="rounded-lg border border-[#252830] bg-[#15171B] p-6 space-y-3 max-w-xl">
        <h2 className="text-base font-semibold text-[#EDEDEF]">
          Enter your details to calculate nutrition targets
        </h2>
        <p className="text-sm text-[#9296A1]">
          Forma never estimates calories or meals from default age, height or
          weight. Complete your profile to see targets, recipes and
          diet-filtered meals.
        </p>
        <Link
          href="/start"
          className="inline-flex items-center rounded-md bg-[#F59E0B] hover:bg-[#D97706] text-[#0B0C0E] px-4 py-2 text-sm font-semibold transition-colors"
        >
          Build my plan
        </Link>
      </div>
    </div>
  );
}

export default function DietPage() {
  return (
    <Suspense fallback={<DietSsrShell />}>
      <DietWorkspace />
    </Suspense>
  );
}
