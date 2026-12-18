import { Suspense } from "react";
import type { Metadata } from "next";
import { ExerciseLibrary } from "@/components/ExerciseLibrary";

export const metadata: Metadata = {
  title: "Exercise Library — Forma",
  description:
    "Browse 1,316 exercises filtered by muscle group, equipment, and estimated difficulty with form cues and YouTube demos.",
  alternates: { canonical: "/exercises" },
  openGraph: {
    title: "Exercise Library — Forma",
    description:
      "Browse 1,316 exercises filtered by muscle group, equipment, and estimated difficulty with form cues and YouTube demos.",
    url: "https://forma-gym-planner.vercel.app/exercises",
  },
};

export default function ExercisesPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[640px] rounded-lg border border-[#252830] bg-[#15171B] p-6 animate-pulse text-sm text-[#9296A1]">
          Loading Exercise Library...
        </div>
      }
    >
      <ExerciseLibrary />
    </Suspense>
  );
}
