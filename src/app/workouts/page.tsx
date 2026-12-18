import type { Metadata } from "next";
import { WorkoutsWorkspace } from "@/components/WorkoutsWorkspace";

export const metadata: Metadata = {
  title: "Workout Programs & Splits — Forma",
  description:
    "Compare 1–6 day workout splits, customize routines, manage schedules, and swap exercises around flagged injuries.",
  alternates: { canonical: "/workouts" },
  openGraph: {
    title: "Workout Programs & Splits — Forma",
    description:
      "Compare 1–6 day workout splits, customize routines, manage schedules, and swap exercises around flagged injuries.",
    url: "https://forma-gym-planner.vercel.app/workouts",
  },
};

export default function WorkoutsPage() {
  return <WorkoutsWorkspace />;
}
