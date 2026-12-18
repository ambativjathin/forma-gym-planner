"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Download,
  MessageSquare,
  RotateCcw,
  Trash2,
  User,
  Utensils,
} from "lucide-react";
import { fitnessRepo } from "@/lib/storage/repository";
import { useHydrated } from "@/lib/hooks/useHydrated";
import { useAuthScope } from "./AuthProvider";
import { RemindersPanel } from "./RemindersPanel";

export function SettingsWorkspace() {
  const { userScope, isGoogleSignedIn, user, signInWithGoogle, signOutUser } =
    useAuthScope();
  const hydrated = useHydrated();
  const [confirmClear, setConfirmClear] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const profile = hydrated ? fitnessRepo.getProfile(userScope) : null;
  const prefs = hydrated
    ? fitnessRepo.getTrackerPreferences(userScope)
    : { hideCalories: false, keepScannedPhotos: false };

  const [hideCalories, setHideCalories] = useState(false);
  const [keepPhotos, setKeepPhotos] = useState(false);

  React.useEffect(() => {
    if (!hydrated) return;
    const saved = fitnessRepo.getTrackerPreferences(userScope);
    setHideCalories(saved.hideCalories);
    setKeepPhotos(saved.keepScannedPhotos);
  }, [hydrated, userScope]);

  const handleExport = () => {
    const bundle = fitnessRepo.exportBundle(userScope);
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `forma-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg("Exported local data backup.");
  };

  const handleClearAll = async () => {
    let cloudStatus = "";
    if (isGoogleSignedIn) {
      try {
        const res = await fetch("/api/sync", { method: "DELETE" });
        if (res.ok) {
          const data = (await res.json()) as {
            cloudSyncEnabled?: boolean;
            deleted?: boolean;
          };
          cloudStatus = data.cloudSyncEnabled && data.deleted
            ? " Cloud backup deleted."
            : " Cloud sync was not enabled on this server.";
        } else {
          cloudStatus = " Cloud backup could not be deleted (please retry).";
        }
      } catch {
        cloudStatus = " Cloud backup could not be reached (please retry).";
      }
    }
    fitnessRepo.clearAll(userScope);
    setConfirmClear(false);
    setStatusMsg(`All local data cleared.${cloudStatus}`);
    window.dispatchEvent(new Event("forma-profile-updated"));
  };

  if (!hydrated) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 w-48 rounded bg-[#15171B]" />
        <div className="h-48 rounded-lg bg-[#15171B]" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#EDEDEF]">
          Settings
        </h1>
        <p className="text-sm text-[#9296A1]">
          Profile, nutrition preferences, reminders, and local data controls.
        </p>
      </header>

      {statusMsg && (
        <div className="rounded-lg border border-[#252830] bg-[#15171B] px-4 py-3 text-xs text-[#EDEDEF] flex items-center justify-between">
          <span>{statusMsg}</span>
          <button
            type="button"
            onClick={() => setStatusMsg(null)}
            className="text-[#9296A1] hover:text-[#EDEDEF]"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Profile & Account */}
      <section className="rounded-lg border border-[#252830] bg-[#15171B] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-md bg-[#1C1F26] border border-[#252830] flex items-center justify-center">
              <User className="h-4 w-4 text-[#9296A1]" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#EDEDEF]">
                {profile?.name?.trim() || user?.name || "Guest Profile"}
              </h2>
              <p className="text-xs text-[#9296A1]">
                {isGoogleSignedIn
                  ? `Signed in as ${user?.email}`
                  : "Stored locally on this device"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isGoogleSignedIn ? (
              <button
                type="button"
                onClick={signOutUser}
                className="px-3 py-1.5 rounded-md border border-[#252830] bg-[#1C1F26] text-xs font-medium text-[#EDEDEF] hover:border-[#323640] cursor-pointer"
              >
                Sign out
              </button>
            ) : (
              <button
                type="button"
                onClick={signInWithGoogle}
                className="px-3 py-1.5 rounded-md border border-[#252830] bg-[#1C1F26] text-xs font-medium text-[#EDEDEF] hover:border-[#323640] cursor-pointer"
              >
                Sign in with Google
              </button>
            )}
            <Link
              href="/?edit=1"
              className="px-3 py-1.5 rounded-md border border-[#252830] bg-[#1C1F26] text-xs font-medium text-[#EDEDEF] hover:border-[#323640]"
            >
              Edit Profile
            </Link>
          </div>
        </div>

        {profile?.onboardingCompleted && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[#252830] text-xs">
            <div>
              <span className="text-[#9296A1] block">Goal</span>
              <span className="font-medium capitalize text-[#EDEDEF]">
                {profile.goal.replace(/_/g, " ")}
              </span>
            </div>
            <div>
              <span className="text-[#9296A1] block">Split Target</span>
              <span className="font-mono font-medium text-[#EDEDEF]">
                {profile.trainingDaysPerWeek}d/wk · {profile.minutesPerSession}m
              </span>
            </div>
            <div>
              <span className="text-[#9296A1] block">Equipment</span>
              <span className="font-medium capitalize text-[#EDEDEF]">
                {profile.equipment.replace(/_/g, " ")}
              </span>
            </div>
            <div>
              <span className="text-[#9296A1] block">Diet</span>
              <span className="font-medium capitalize text-[#EDEDEF]">
                {profile.dietType.replace(/_/g, " ")}
              </span>
            </div>
          </div>
        )}
      </section>

      {/* Quick Access to Tools */}
      <section className="rounded-lg border border-[#252830] bg-[#15171B] p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[#EDEDEF]">
          Connected Tools
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <Link
            href="/diet"
            className="flex items-center gap-2.5 p-3 rounded-md bg-[#1C1F26] border border-[#252830] hover:border-[#323640] text-xs font-medium text-[#EDEDEF]"
          >
            <Utensils className="h-4 w-4 text-[#9296A1]" />
            Diet &amp; Intake
          </Link>
          <Link
            href="/exercises"
            className="flex items-center gap-2.5 p-3 rounded-md bg-[#1C1F26] border border-[#252830] hover:border-[#323640] text-xs font-medium text-[#EDEDEF]"
          >
            <BookOpen className="h-4 w-4 text-[#9296A1]" />
            Exercise Library
          </Link>
          <Link
            href="/coach"
            className="flex items-center gap-2.5 p-3 rounded-md bg-[#1C1F26] border border-[#252830] hover:border-[#323640] text-xs font-medium text-[#EDEDEF]"
          >
            <MessageSquare className="h-4 w-4 text-[#9296A1]" />
            Forma Coach
          </Link>
        </div>
      </section>

      {/* Tracker Preferences */}
      <section className="rounded-lg border border-[#252830] bg-[#15171B] p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[#EDEDEF]">
          Nutrition &amp; Privacy
        </h2>
        <label className="flex items-center justify-between gap-3 text-xs text-[#EDEDEF] cursor-pointer py-1">
          <span>Hide calorie numbers (show macros and food groups only)</span>
          <input
            type="checkbox"
            checked={hideCalories}
            onChange={(e) => {
              const next = { hideCalories: e.target.checked, keepScannedPhotos: keepPhotos };
              setHideCalories(e.target.checked);
              fitnessRepo.saveTrackerPreferences(userScope, next);
            }}
            className="h-4 w-4 accent-[#F59E0B]"
          />
        </label>
        <label className="flex items-center justify-between gap-3 text-xs text-[#EDEDEF] cursor-pointer py-1">
          <span>Keep scanned meal photos locally on this device</span>
          <input
            type="checkbox"
            checked={keepPhotos}
            onChange={(e) => {
              const next = { hideCalories, keepScannedPhotos: e.target.checked };
              setKeepPhotos(e.target.checked);
              fitnessRepo.saveTrackerPreferences(userScope, next);
            }}
            className="h-4 w-4 accent-[#F59E0B]"
          />
        </label>
      </section>

      {/* Reminders */}
      <RemindersPanel missedCount={0} />

      {/* Data Backup & Reset */}
      <section className="rounded-lg border border-[#252830] bg-[#15171B] p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[#EDEDEF]">Data Management</h2>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#252830] bg-[#1C1F26] text-xs font-medium text-[#EDEDEF] hover:border-[#323640] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON Backup
          </button>

          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#252830] bg-[#1C1F26] text-xs font-medium text-[#EF4444] hover:border-[#EF4444]/60 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete All Data
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClearAll}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#252830] bg-[#1C1F26] text-xs font-medium text-[#EF4444] hover:border-[#EF4444]/60 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Confirm Delete All Data
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#252830] bg-[#1C1F26] text-xs font-medium text-[#9296A1] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Cancel
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
