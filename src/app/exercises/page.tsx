import { Suspense } from "react";
import { ExerciseLibrary } from "@/components/ExerciseLibrary";

export default function ExercisesPage() {
  return (
    <Suspense
      fallback={
        <div className="nb-card bg-[var(--surface)] p-6 animate-pulse">
          Loading Exercise Library...
        </div>
      }
    >
      <ExerciseLibrary />
    </Suspense>
  );
}
