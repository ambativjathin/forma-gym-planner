"use client";

import React, { Suspense, useMemo } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Printer } from "lucide-react";
import { t } from "@/lib/i18n/messages";
import { resolveSharedPlan } from "@/lib/samplePlan";

function SharedPlanView() {
  const params = useSearchParams();
  const raw = params.get("plan");
  const isSample = params.get("sample") === "1";

  const payload = useMemo(
    () => resolveSharedPlan(isSample, raw),
    [raw, isSample]
  );

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          href={isSample ? "/" : "/planner"}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#252830] bg-[#15171B] hover:border-[#323640] px-3 py-1.5 text-xs font-medium text-[#EDEDEF] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          {isSample ? "Back to Forma" : "Back to Planner"}
        </Link>
        <div className="flex items-center gap-2">
          {isSample && (
            <Link
              href="/start"
              className="inline-flex items-center gap-1.5 rounded-md bg-[#F59E0B] hover:bg-[#D97706] px-3 py-1.5 text-xs font-semibold text-[#0B0C0E] transition-colors"
            >
              Build my plan
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#252830] bg-[#15171B] hover:border-[#323640] px-3 py-1.5 text-xs font-medium text-[#EDEDEF] transition-colors cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
            {t("share.print")}
          </button>
        </div>
      </div>

      <article className="rounded-lg border border-[#252830] bg-[#15171B] p-6 space-y-5">
        <div className="space-y-2">
          {isSample && (
            <span className="inline-block rounded-full border border-[#252830] bg-[#1C1F26] px-2.5 py-0.5 text-[11px] font-mono uppercase tracking-wider text-[#F59E0B]">
              Sample plan · Read-only example
            </span>
          )}
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-[#EDEDEF]">
            {payload?.title || t("share.title")}
          </h1>
          {payload?.weekStartIso && (
            <p className="text-xs font-mono text-[#9296A1]">
              {payload.weekStartIso}
            </p>
          )}
          {payload?.dietNote && (
            <p className="text-xs text-[#9296A1]">{payload.dietNote}</p>
          )}
        </div>

        {!payload || !payload.days?.length ? (
          <p className="text-sm text-[#9296A1]">{t("share.empty")}</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {payload.days.map((d, i) => (
              <div
                key={`${d.day}-${i}`}
                className="rounded-md border border-[#252830] bg-[#0B0C0E] p-3.5 text-sm space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-mono font-semibold uppercase text-[#9296A1]">
                    {d.day} · {d.kind}
                  </p>
                  {d.focus && (
                    <span className="text-[11px] font-mono text-[#F59E0B]">
                      {d.focus}
                    </span>
                  )}
                </div>
                <p className="font-medium text-[#EDEDEF]">{d.title}</p>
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
        <div className="rounded-lg border border-[#252830] bg-[#15171B] p-6 animate-pulse text-sm text-[#9296A1]">
          Loading shared plan...
        </div>
      }
    >
      <SharedPlanView />
    </Suspense>
  );
}
