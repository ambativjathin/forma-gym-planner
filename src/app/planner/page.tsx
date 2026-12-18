import type { Metadata } from "next";
import { PlannerWorkspace } from "@/components/PlannerWorkspace";

export const metadata: Metadata = {
  title: "Weekly Planner & Progress — Forma",
  description:
    "Schedule workouts Monday–Sunday in local time, export .ics calendars, and track lifts, weight, and readiness.",
  alternates: { canonical: "/planner" },
  openGraph: {
    title: "Weekly Planner & Progress — Forma",
    description:
      "Schedule workouts Monday–Sunday in local time, export .ics calendars, and track lifts, weight, and readiness.",
    url: "https://forma-gym-planner.vercel.app/planner",
  },
};

export default function PlannerPage() {
  return <PlannerWorkspace />;
}
