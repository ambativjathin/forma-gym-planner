import { Suspense } from "react";
import { DietWorkspace } from "@/components/DietWorkspace";

export default function DietPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4 animate-pulse">
          <div className="h-8 w-64 rounded bg-[var(--surface-alt)]" />
          <div className="h-64 rounded-lg bg-[var(--surface-alt)]" />
        </div>
      }
    >
      <DietWorkspace />
    </Suspense>
  );
}
