import { Suspense } from "react";
import type { Metadata } from "next";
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

export default function DietPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[480px] space-y-4 animate-pulse">
          <div className="h-8 w-64 rounded bg-[#15171B]" />
          <div className="h-64 rounded-lg bg-[#15171B]" />
        </div>
      }
    >
      <DietWorkspace />
    </Suspense>
  );
}
