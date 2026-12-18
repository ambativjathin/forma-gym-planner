"use client";

import React, { useEffect, useState } from "react";
import { Bell, BellOff, CalendarClock, WifiOff } from "lucide-react";

interface ReminderSettings {
  workoutEnabled: boolean;
  workoutTime: string;
  mealEnabled: boolean;
  mealTime: string;
}

const REMINDER_KEY = "forma_reminder_settings";

export function RemindersPanel({
  missedCount,
  onRescheduleMissed,
}: {
  missedCount: number;
  onRescheduleMissed?: () => void;
}) {
  const [settings, setSettings] = useState<ReminderSettings>(() => {
    const defaults: ReminderSettings = {
      workoutEnabled: false,
      workoutTime: "18:00",
      mealEnabled: false,
      mealTime: "13:00",
    };
    if (typeof window === "undefined") return defaults;
    try {
      const saved = window.localStorage.getItem(REMINDER_KEY);
      if (saved) return { ...defaults, ...(JSON.parse(saved) as Partial<ReminderSettings>) };
    } catch {
      // ignore storage errors
    }
    return defaults;
  });
  const [permission, setPermission] = useState<string>(() => {
    if (typeof Notification !== "undefined") return Notification.permission;
    return "unsupported";
  });
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [testNotice, setTestNotice] = useState<string | null>(null);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const updateSettings = (next: ReminderSettings) => {
    setSettings(next);
    try {
      localStorage.setItem(REMINDER_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const requestNotificationPermission = async () => {
    if (typeof Notification === "undefined") {
      setPermission("unsupported");
      setTestNotice(
        "Browser notifications are not supported here. Reminders will appear as in-app banners."
      );
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result === "granted") {
        new Notification("Forma Reminders Enabled", {
          body: "You will receive workout and meal reminders while installed or open.",
          icon: "/icon-192.png",
        });
        setTestNotice("Notifications enabled.");
      } else {
        setTestNotice(
          "Notification permission denied. Forma will show in-app reminder banners instead."
        );
      }
    } catch {
      setTestNotice("Could not request notification permission.");
    }
  };

  return (
    <section className="no-print rounded-lg border border-[#252830] bg-[#15171B] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#252830] pb-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-wider text-[#9296A1]">
            Offline Mode &amp; Reminders (In-App Only)
          </p>
          <h2 className="text-sm font-semibold text-[#EDEDEF] mt-0.5">
            Workout &amp; Meal Reminders
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {!isOnline && (
            <span className="inline-flex items-center gap-1 rounded border border-[#252830] bg-[#F59E0B] text-[#0B0C0E] px-2.5 py-1 text-xs font-mono font-bold">
              <WifiOff className="h-3.5 w-3.5" /> Offline (Autosaving Locally)
            </span>
          )}
          <button
            type="button"
            onClick={requestNotificationPermission}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#252830] bg-[#1C1F26] px-3 py-1.5 text-xs font-medium text-[#EDEDEF] hover:border-[#323640] cursor-pointer"
          >
            {permission === "granted" ? (
              <Bell className="h-3.5 w-3.5 text-[#22C55E]" />
            ) : (
              <BellOff className="h-3.5 w-3.5 text-[#9296A1]" />
            )}
            {permission === "granted"
              ? "Notifications Active"
              : "Enable Notifications"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div className="rounded-md border border-[#252830] bg-[#0B0C0E] p-3 flex items-center justify-between gap-2">
          <label className="flex items-center gap-2 font-medium text-[#EDEDEF] cursor-pointer">
            <input
              type="checkbox"
              checked={settings.workoutEnabled}
              onChange={(e) =>
                updateSettings({ ...settings, workoutEnabled: e.target.checked })
              }
              className="h-4 w-4 accent-[#F59E0B]"
            />
            Workout Reminder
          </label>
          <input
            type="time"
            aria-label="Workout reminder time"
            value={settings.workoutTime}
            onChange={(e) =>
              updateSettings({ ...settings, workoutTime: e.target.value })
            }
            className="rounded border border-[#252830] bg-[#15171B] px-2 py-1 font-mono text-[#EDEDEF]"
          />
        </div>

        <div className="rounded-md border border-[#252830] bg-[#0B0C0E] p-3 flex items-center justify-between gap-2">
          <label className="flex items-center gap-2 font-medium text-[#EDEDEF] cursor-pointer">
            <input
              type="checkbox"
              checked={settings.mealEnabled}
              onChange={(e) =>
                updateSettings({ ...settings, mealEnabled: e.target.checked })
              }
              className="h-4 w-4 accent-[#F59E0B]"
            />
            Meal Log Reminder
          </label>
          <input
            type="time"
            aria-label="Meal reminder time"
            value={settings.mealTime}
            onChange={(e) =>
              updateSettings({ ...settings, mealTime: e.target.value })
            }
            className="rounded border border-[#252830] bg-[#15171B] px-2 py-1 font-mono text-[#EDEDEF]"
          />
        </div>
      </div>

      {missedCount > 0 && onRescheduleMissed && (
        <div className="rounded-md border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#EDEDEF]">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 shrink-0 text-[#F59E0B]" />
            <span>
              You have <strong>{missedCount}</strong> unfinished workout
              {missedCount > 1 ? "s" : ""} this week. Move them forward without
              breaking your base split.
            </span>
          </div>
          <button
            type="button"
            onClick={onRescheduleMissed}
            className="rounded-md bg-[#F59E0B] text-[#0B0C0E] px-3 py-1 font-semibold cursor-pointer"
          >
            Reschedule to Next Open Day
          </button>
        </div>
      )}

      <p className="text-[11px] text-[#9296A1]">
        Reminder preferences are saved locally on this device (in-app only;
        background push scheduling is not active yet). On iOS/iPadOS, web
        notifications require adding Forma to your Home Screen.
      </p>

      {testNotice && (
        <p className="text-xs font-medium text-[var(--terracotta)]">
          {testNotice}
        </p>
      )}
    </section>
  );
}
