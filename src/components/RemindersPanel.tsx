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
  onRescheduleMissed: () => void;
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
    <section className="no-print nb-card bg-[var(--surface)] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-[2px] border-[var(--border)] pb-3">
        <div>
          <p className="text-xs font-mono font-bold uppercase text-[var(--muted)]">
            Offline Mode &amp; Reminders
          </p>
          <h2 className="font-display text-xl font-bold">
            Workout &amp; Meal Reminders
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {!isOnline && (
            <span className="inline-flex items-center gap-1 border-[2px] border-[var(--border)] bg-[var(--mustard)] text-[#141414] px-2.5 py-1 text-xs font-mono font-bold">
              <WifiOff className="h-3.5 w-3.5" /> Offline (Autosaving Locally)
            </span>
          )}
          <button
            type="button"
            onClick={requestNotificationPermission}
            className="nb-btn inline-flex items-center gap-1.5 bg-[var(--bg)] px-3 py-1.5 text-xs font-bold"
          >
            {permission === "granted" ? (
              <Bell className="h-3.5 w-3.5 text-[var(--olive)]" />
            ) : (
              <BellOff className="h-3.5 w-3.5" />
            )}
            {permission === "granted"
              ? "Notifications Active"
              : "Enable Notifications"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div className="border-[2px] border-[var(--border)] bg-[var(--bg)] p-3 flex items-center justify-between gap-2">
          <label className="flex items-center gap-2 font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={settings.workoutEnabled}
              onChange={(e) =>
                updateSettings({ ...settings, workoutEnabled: e.target.checked })
              }
              className="h-4 w-4 accent-[var(--terracotta)]"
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
            className="nb-input px-2 py-1 font-mono"
          />
        </div>

        <div className="border-[2px] border-[var(--border)] bg-[var(--bg)] p-3 flex items-center justify-between gap-2">
          <label className="flex items-center gap-2 font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={settings.mealEnabled}
              onChange={(e) =>
                updateSettings({ ...settings, mealEnabled: e.target.checked })
              }
              className="h-4 w-4 accent-[var(--terracotta)]"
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
            className="nb-input px-2 py-1 font-mono"
          />
        </div>
      </div>

      {missedCount > 0 && (
        <div className="border-[2px] border-[var(--border)] bg-[var(--mustard)]/25 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 shrink-0" />
            <span>
              You have <strong>{missedCount}</strong> unfinished workout
              {missedCount > 1 ? "s" : ""} this week. Move them forward without
              breaking your base split.
            </span>
          </div>
          <button
            type="button"
            onClick={onRescheduleMissed}
            className="nb-btn bg-[var(--terracotta)] text-[#141414] px-3 py-1 font-bold"
          >
            Reschedule to Next Open Day
          </button>
        </div>
      )}

      <p className="text-[11px] text-[var(--muted)]">
        On iOS/iPadOS, push/web notifications require installing Forma to your
        Home Screen first (Share → Add to Home Screen). If notification
        permission is denied, Forma degrades gracefully with in-app reminders.
      </p>

      {testNotice && (
        <p className="text-xs font-medium text-[var(--terracotta)]">
          {testNotice}
        </p>
      )}
    </section>
  );
}
