import { Suspense } from "react";
import { LiveWorkoutRunner } from "@/components/LiveWorkoutRunner";

export default function LiveWorkoutPage() {
  return (
    <Suspense
      fallback={
        <div className="nb-card bg-[var(--surface)] p-6 animate-pulse">
          Loading live workout...
        </div>
      }
    >
      <LiveWorkoutRunner />
    </Suspense>
  );
}
