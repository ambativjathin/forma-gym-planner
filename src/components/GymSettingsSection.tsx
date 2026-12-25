"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, Check, Dumbbell, Plus, RefreshCw } from "lucide-react";
import type { WorkoutSession } from "@/types/fitness";
import { fitnessRepo } from "@/lib/storage/repository";
import {
  sanitizeEquipmentText,
  type CustomExerciseItem,
  type EquipmentCatalogItem,
  type GymPresetId,
  type GymProfile,
  type GymStore,
} from "@/lib/equipment/types";
import { GYM_PRESETS, createGymFromPreset } from "@/lib/equipment/presets";
import { loadEquipmentCatalog } from "@/lib/equipment/catalogue";
import {
  scanSessionsForGymCompatibility,
  type FlaggedExerciseIssue,
} from "@/lib/equipment/sessionScanner";
import { GymEquipmentPicker } from "./GymEquipmentPicker";

interface GymSettingsSectionProps {
  userScope: string;
  onStatus: (msg: string) => void;
}

export function GymSettingsSection({ userScope, onStatus }: GymSettingsSectionProps) {
  const [store, setStore] = useState<GymStore>(() => fitnessRepo.getGymStore(userScope));
  const [editing, setEditing] = useState(false);
  const [addingGym, setAddingGym] = useState(false);
  const [newGymName, setNewGymName] = useState("");
  const [newGymPreset, setNewGymPreset] = useState<GymPresetId>("home_dumbbells");
  const [flaggedIssues, setFlaggedIssues] = useState<FlaggedExerciseIssue[]>([]);
  const [catalogCache, setCatalogCache] = useState<EquipmentCatalogItem[]>([]);

  const activeGym = useMemo(
    () => store.gyms.find((g) => g.id === store.activeGymId) ?? store.gyms[0] ?? null,
    [store]
  );

  const runCompatibilityScan = async (targetGym: GymProfile) => {
    try {
      let cat = catalogCache;
      if (!cat.length) {
        const file = await loadEquipmentCatalog();
        cat = file.items;
        setCatalogCache(cat);
      }
      const sessions = fitnessRepo.getSessions(userScope);
      const profile = fitnessRepo.getProfile(userScope);
      const issues = scanSessionsForGymCompatibility(
        sessions,
        targetGym,
        cat,
        profile?.injuries ?? []
      );
      setFlaggedIssues(issues);
    } catch {
      setFlaggedIssues([]);
    }
  };

  const persistStore = (next: GymStore) => {
    fitnessRepo.saveGymStore(userScope, next);
    setStore(next);
  };

  const handleSwitchGym = async (gymId: string) => {
    const nextGym = store.gyms.find((g) => g.id === gymId);
    if (!nextGym) return;
    const nextStore: GymStore = {
      ...store,
      activeGymId: gymId,
      updatedAt: new Date().toISOString(),
    };
    persistStore(nextStore);
    await runCompatibilityScan(nextGym);
    onStatus(`Switched active gym to "${nextGym.name}".`);
  };

  const handleUpdateActiveGym = (updated: GymProfile) => {
    const nextStore: GymStore = {
      ...store,
      gyms: store.gyms.map((g) => (g.id === updated.id ? updated : g)),
      updatedAt: new Date().toISOString(),
    };
    persistStore(nextStore);
    void runCompatibilityScan(updated);
  };

  const handleAddGym = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = sanitizeEquipmentText(newGymName, 60) || "New Gym";
    const created = createGymFromPreset(newGymPreset, name);
    const nextStore: GymStore = {
      ...store,
      activeGymId: created.id,
      gyms: [...store.gyms, created],
      updatedAt: new Date().toISOString(),
    };
    persistStore(nextStore);
    setNewGymName("");
    setAddingGym(false);
    setEditing(false);
    await runCompatibilityScan(created);
    onStatus(`Added "${created.name}" and set it active.`);
  };

  const handleCreateCustomExercise = (exercise: CustomExerciseItem) => {
    const existing = fitnessRepo.getCustomExercises(userScope);
    fitnessRepo.saveCustomExercises(userScope, [exercise, ...existing]);
    onStatus(`Saved custom exercise "${exercise.name}".`);
  };

  const handleOneTapSwap = (issue: FlaggedExerciseIssue) => {
    if (!issue.suggestedSwap) return;
    const sessions = fitnessRepo.getSessions(userScope);
    const updated: WorkoutSession[] = sessions.map((s) =>
      s.id !== issue.sessionId
        ? s
        : {
            ...s,
            exercises: s.exercises.map((ex) =>
              ex.id === issue.exerciseId ? issue.suggestedSwap! : ex
            ),
            updatedAt: new Date().toISOString(),
          }
    );
    fitnessRepo.saveSessions(userScope, updated);
    setFlaggedIssues((prev) =>
      prev.filter(
        (i) => !(i.sessionId === issue.sessionId && i.exerciseId === issue.exerciseId)
      )
    );
    onStatus(`Swapped "${issue.exerciseName}" → "${issue.suggestedSwap.name}".`);
  };

  return (
    <section className="rounded-lg border border-[#252830] bg-[#15171B] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-md bg-[#1C1F26] border border-[#252830] flex items-center justify-center">
            <Dumbbell className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#EDEDEF]">My Gyms &amp; Equipment</h2>
            <p className="text-xs text-[#9296A1]">
              Active: {activeGym?.name ?? "Default"} ·{" "}
              {activeGym?.constraints.weightUnit.toUpperCase() ?? "KG"} ·{" "}
              {activeGym?.selectedEquipmentIds.length ?? 0} items
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAddingGym((v) => !v)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-[#252830] bg-[#1C1F26] text-xs font-medium text-[#EDEDEF] hover:border-[#323640]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add gym
          </button>
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="px-3 py-1.5 rounded-md bg-[#F59E0B] text-[#0B0C0E] text-xs font-semibold"
          >
            {editing ? "Done editing" : "Edit my gym"}
          </button>
        </div>
      </div>

      {/* Saved gyms switcher */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Switch saved gym">
        {store.gyms.map((g) => {
          const isActive = g.id === activeGym?.id;
          return (
            <button
              key={g.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => handleSwitchGym(g.id)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                isActive
                  ? "border-[#F59E0B] bg-[#F59E0B]/10 text-[#F59E0B]"
                  : "border-[#252830] bg-[#0B0C0E] text-[#9296A1] hover:text-[#EDEDEF]"
              }`}
            >
              {isActive && <Check className="h-3 w-3" aria-hidden="true" />}
              <span>{g.name}</span>
              <span className="font-mono text-[10px] opacity-75">
                ({g.constraints.weightUnit})
              </span>
            </button>
          );
        })}
      </div>

      {/* Add new gym inline form */}
      {addingGym && (
        <form
          onSubmit={handleAddGym}
          className="rounded-md border border-[#252830] bg-[#0B0C0E] p-3.5 flex flex-wrap items-end gap-3"
        >
          <label className="flex-1 min-w-[160px] space-y-1 text-xs">
            <span className="text-[11px] text-[#9296A1]">Gym name</span>
            <input
              type="text"
              required
              maxLength={60}
              value={newGymName}
              onChange={(e) => setNewGymName(e.target.value)}
              placeholder="e.g. College gym, Home"
              className="w-full rounded border border-[#252830] bg-[#15171B] px-2.5 py-1.5 text-xs text-[#EDEDEF]"
            />
          </label>
          <label className="min-w-[160px] space-y-1 text-xs">
            <span className="text-[11px] text-[#9296A1]">Starting preset</span>
            <select
              value={newGymPreset}
              onChange={(e) => setNewGymPreset(e.target.value as GymPresetId)}
              className="w-full rounded border border-[#252830] bg-[#15171B] px-2.5 py-1.5 text-xs text-[#EDEDEF]"
            >
              {GYM_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            className="rounded bg-[#F59E0B] px-3 py-1.5 text-xs font-semibold text-[#0B0C0E]"
          >
            Save gym
          </button>
        </form>
      )}

      {/* Compatibility warnings after gym switch / edit */}
      {flaggedIssues.length > 0 && (
        <div
          role="status"
          className="rounded-md border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3.5 space-y-2 text-xs"
        >
          <div className="flex items-center gap-2 text-[#F59E0B] font-semibold">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {flaggedIssues.length} scheduled exercise
              {flaggedIssues.length === 1 ? "" : "s"} need a swap for {activeGym?.name}
            </span>
          </div>
          <p className="text-[11px] text-[#C8CBD3]">
            Workout history is unchanged. Tap Swap to update your scheduled session.
          </p>
          <ul className="space-y-1.5">
            {flaggedIssues.slice(0, 6).map((issue) => (
              <li
                key={`${issue.sessionId}_${issue.exerciseId}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#252830] bg-[#0B0C0E] px-2.5 py-2"
              >
                <div>
                  <span className="font-medium text-[#EDEDEF]">{issue.exerciseName}</span>
                  <span className="ml-2 text-[11px] text-[#9296A1]">
                    ({issue.sessionName})
                  </span>
                </div>
                {issue.suggestedSwap ? (
                  <button
                    type="button"
                    onClick={() => handleOneTapSwap(issue)}
                    className="inline-flex items-center gap-1 rounded bg-[#F59E0B] px-2.5 py-1 text-[11px] font-semibold text-[#0B0C0E]"
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
                    Swap → {issue.suggestedSwap.name}
                  </button>
                ) : (
                  <span className="text-[11px] text-[#9296A1]">No auto-swap found</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Full Editor */}
      {editing && activeGym && (
        <div className="pt-3 border-t border-[#252830]">
          <GymEquipmentPicker
            gym={activeGym}
            onChange={handleUpdateActiveGym}
            onCreateCustomExercise={handleCreateCustomExercise}
            defaultExpanded={true}
            compact={true}
          />
        </div>
      )}
    </section>
  );
}
