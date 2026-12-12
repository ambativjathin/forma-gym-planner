"use client";

import React, { Suspense, useMemo } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Printer } from "lucide-react";
import { t } from "@/lib/i18n/messages";

interface SharedPlanPayload {
  title?: string;
  weekStartIso?: string;
  days?: { day: string; kind: string; title: string }[];
}

const SAMPLE_PLAN: SharedPlanPayload = {
  title: "Sample 4-Day Upper / Lower Plan",
  weekStartIso: "Example Week (Mon–Sun)",
  days: [
    { day: "MON", kind: "workout", title: "Upper Body A (Bench Press, Row, OHP, Curls)" },
    { day: "TUE", kind: "workout", title: "Lower Body A (Squat, RDL, Split Squat, Calves)" },
    { day: "WED", kind: "rest", title: "Rest & Light Mobility (15 min)" },
    { day: "THU", kind: "workout", title: "Upper Body B (Incline DB Press, Pulldown, Lateral Raise)" },
    { day: "FRI", kind: "workout", title: "Lower Body B (Leg Press, Hamstring Curl, Glute Bridge)" },
    { day: "SAT", kind: "meal", title: "Batch-Cook Prep + Walk" },
    { day: "SUN", kind: "rest", title: "Rest Day" },
  ],
};

function SharedPlanView() {
  const params = useSearchParams();
  const raw = params.get("plan");
  const isSample = params.get("sample") === "1";

  const payload = useMemo<SharedPlanPayload | null>(() => {
    if (isSample) return SAMPLE_PLAN;
    if (!raw) return null;
    try {
      const jsonStr = decodeURIComponent(escape(atob(raw)));
      return JSON.parse(jsonStr) as SharedPlanPayload;
    } catch {
      return null;
    }
  }, [raw, isSample]);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/planner"
          className="nb-btn bg-[var(--surface)] px-3 py-1.5 text-xs font-bold"
        >
          ← Back to Planner
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="nb-btn inline-flex items-center gap-1.5 bg-[var(--terracotta)] text-[#141414] px-3 py-1.5 text-xs font-bold"
        >
          <Printer className="h-3.5 w-3.5" />
          {t("share.print")}
        </button>
      </div>

      <article className="nb-card bg-[var(--surface)] p-6 space-y-4">
        <h1 className="font-display text-3xl font-bold">
          {payload?.title || t("share.title")}
        </h1>
        {payload?.weekStartIso && (
          <p className="text-xs font-mono text-[var(--muted)]">
            Week of {payload.weekStartIso}
          </p>
        )}

        {!payload || !payload.days?.length ? (
          <p className="text-sm text-[var(--muted)]">{t("share.empty")}</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {payload.days.map((d, i) => (
              <div
                key={i}
                className="border-[2px] border-[var(--border)] bg-[var(--bg)] p-3 text-sm"
              >
                <p className="text-xs font-mono font-bold uppercase text-[var(--muted)]">
                  {d.day} · {d.kind}
                </p>
                <p className="font-bold mt-0.5">{d.title}</p>
              </div>
            ))}
          </div>
        )}
      </article>
    </div>
  );
}

export default function SharePage() {
  return (
    <Suspense
      fallback={
        <div className="nb-card bg-[var(--surface)] p-6 animate-pulse">
          Loading shared plan...
        </div>
      }
    >
      <SharedPlanView />
    </Suspense>
  );
}
