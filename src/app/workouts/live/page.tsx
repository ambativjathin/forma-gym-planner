import { Suspense } from "react";
import type { Metadata } from "next";
import { LiveWorkoutRunner } from "@/components/LiveWorkoutRunner";

export const metadata: Metadata = {
  title: "Live Workout Tracker — Forma",
  description:
    "Log sets, reps, weights, and rest timers in real time with offline autosave.",
  alternates: { canonical: "/workouts/live" },
  openGraph: {
    title: "Live Workout Tracker — Forma",
    description:
      "Log sets, reps, weights, and rest timers in real time with offline autosave.",
    url: "https://forma-gym-planner.vercel.app/workouts/live",
  },
};

export default function LiveWorkoutPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[400px] rounded-lg border border-[#252830] bg-[#15171B] p-6 animate-pulse text-sm text-[#9296A1]">
          Loading live workout...
        </div>
      }
    >
      <LiveWorkoutRunner />
    </Suspense>
  );
}
