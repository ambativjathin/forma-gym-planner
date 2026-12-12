"use client";

import React, { useEffect, useState } from "react";
import { Trophy } from "lucide-react";
import { t } from "@/lib/i18n/messages";

const PREF_KEY = "forma_show_achievements";

interface AchievementsBannerProps {
  workoutsCompleted: number;
  foodLogsCount: number;
  checkInsCount: number;
}

export function AchievementsBanner({
  workoutsCompleted,
  foodLogsCount,
  checkInsCount,
}: AchievementsBannerProps) {
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(PREF_KEY);
      if (raw === "false") setEnabled(false);
    } catch {
      // ignore
    }
  }, []);

  const toggle = (val: boolean) => {
    setEnabled(val);
    try {
      localStorage.setItem(PREF_KEY, String(val));
    } catch {
      // ignore
    }
  };

  const badges = [
    {
      label: "First Session Logged",
      earned: workoutsCompleted >= 1,
    },
    {
      label: "3+ Sessions Completed",
      earned: workoutsCompleted >= 3,
    },
    {
      label: "Nutrition Tracker Active",
      earned: foodLogsCount >= 1,
    },
    {
      label: "Readiness Check-In",
      earned: checkInsCount >= 1,
    },
  ];

  return (
    <section className="no-print nb-card bg-[var(--surface)] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-[var(--mustard)]" />
          <h2 className="font-display text-base font-bold">
            {t("achievements.title")}
          </h2>
        </div>

        <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => toggle(e.target.checked)}
            className="h-3.5 w-3.5 accent-[var(--terracotta)]"
          />
          <span>{t("achievements.toggle")}</span>
        </label>
      </div>

      {enabled && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2 text-xs">
            {badges.map((b) => (
              <span
                key={b.label}
                className={`border-[2px] border-[var(--border)] px-2.5 py-1 font-mono font-bold ${
                  b.earned
                    ? "bg-[var(--olive)] text-[#141414]"
                    : "bg-[var(--bg)] text-[var(--muted)]"
                }`}
              >
                {b.earned ? "✓ " : ""}
                {b.label}
              </span>
            ))}
          </div>
          <p className="text-[11px] text-[var(--muted)]">
            Every session counts toward your long-term consistency — rest days and schedule shifts are part of smart training.
          </p>
        </div>
      )}
    </section>
  );
}
