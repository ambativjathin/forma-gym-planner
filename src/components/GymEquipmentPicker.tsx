"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type { MuscleGroup } from "@/types/fitness";
import {
  ALLOWED_MUSCLES,
  DEFAULT_KG_CONSTRAINTS,
  DEFAULT_LB_CONSTRAINTS,
  EQUIPMENT_CATEGORIES,
  EQUIPMENT_CATEGORY_LABELS,
  MOVEMENT_TAGS,
  sanitizeEquipmentText,
  type CustomEquipmentItem,
  type CustomExerciseItem,
  type EquipmentCatalogItem,
  type EquipmentCategory,
  type GymPresetId,
  type GymProfile,
  type MovementTag,
  type WeightUnit,
} from "@/lib/equipment/types";
import { GYM_PRESETS, createGymFromPreset } from "@/lib/equipment/presets";
import {
  loadEquipmentCatalog,
  searchEquipmentCatalog,
} from "@/lib/equipment/catalogue";
import { matchExercisesForCustomEquipment } from "@/lib/equipment/sessionScanner";
import { createId } from "@/lib/utils/id";

interface GymEquipmentPickerProps {
  gym: GymProfile;
  onChange: (updated: GymProfile) => void;
  onCreateCustomExercise?: (exercise: CustomExerciseItem) => void;
  defaultExpanded?: boolean;
  compact?: boolean;
}

export function GymEquipmentPicker({
  gym,
  onChange,
  onCreateCustomExercise,
  defaultExpanded = false,
  compact = false,
}: GymEquipmentPickerProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [catalog, setCatalog] = useState<EquipmentCatalogItem[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [openCategories, setOpenCategories] = useState<Record<string, boolean>>({
    free_weights: true,
    benches_racks: true,
  });

  // Add custom equipment form state
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customCategory, setCustomCategory] = useState<EquipmentCategory>("selectorized_machines");
  const [customNotes, setCustomNotes] = useState("");
  const [customMinW, setCustomMinW] = useState("");
  const [customMaxW, setCustomMaxW] = useState("");
  const [customInc, setCustomInc] = useState("");
  const [customTags, setCustomTags] = useState<MovementTag[]>([]);
  const [customMuscles, setCustomMuscles] = useState<MuscleGroup[]>([]);
  const [aiSuggestedFlag, setAiSuggestedFlag] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiMessage, setAiMessage] = useState<string | null>(null);
  const [confirmTagsChecked, setConfirmTagsChecked] = useState(false);

  // Inline custom exercise creation state
  const [customExName, setCustomExName] = useState("");
  const [customExMuscle, setCustomExMuscle] = useState<MuscleGroup>("chest");
  const [customExEqId, setCustomExEqId] = useState<string | null>(null);

  // Lazy-load equipment.json only when picker is expanded
  useEffect(() => {
    if (!expanded || catalog.length > 0) return;
    let cancelled = false;
    loadEquipmentCatalog()
      .then((file) => {
        if (!cancelled) {
          setCatalog(file.items);
          setLoadError(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError("Could not load equipment catalogue. Check your connection or retry.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingCatalog(false);
      });
    return () => {
      cancelled = true;
    };
  }, [expanded, catalog.length]);

  const selectedSet = useMemo(() => new Set(gym.selectedEquipmentIds), [gym.selectedEquipmentIds]);

  const filteredItems = useMemo(() => {
    if (!catalog.length) return [];
    return searchEquipmentCatalog(catalog, searchQuery);
  }, [catalog, searchQuery]);

  const groupedItems = useMemo(() => {
    const map = new Map<EquipmentCategory, EquipmentCatalogItem[]>();
    for (const cat of EQUIPMENT_CATEGORIES) map.set(cat, []);
    for (const item of filteredItems) {
      const bucket = map.get(item.category);
      if (bucket) bucket.push(item);
    }
    return map;
  }, [filteredItems]);

  const applyPreset = (presetId: GymPresetId) => {
    const next = createGymFromPreset(presetId, gym.name || undefined, {
      id: gym.id,
      constraints: gym.constraints,
    });
    onChange({
      ...next,
      customEquipment: gym.customEquipment,
    });
  };

  const toggleItem = (id: string) => {
    const next = new Set(selectedSet);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange({
      ...gym,
      presetId: "custom",
      selectedEquipmentIds: [...next],
      updatedAt: new Date().toISOString(),
    });
  };

  const toggleSelectAllCategory = (cat: EquipmentCategory) => {
    const items = groupedItems.get(cat) ?? [];
    if (!items.length) return;
    const allSelected = items.every((i) => selectedSet.has(i.id));
    const next = new Set(selectedSet);
    for (const i of items) {
      if (allSelected) next.delete(i.id);
      else next.add(i.id);
    }
    onChange({
      ...gym,
      presetId: "custom",
      selectedEquipmentIds: [...next],
      updatedAt: new Date().toISOString(),
    });
  };

  const handleUnitChange = (unit: WeightUnit) => {
    if (unit === gym.constraints.weightUnit) return;
    const base = unit === "lb" ? DEFAULT_LB_CONSTRAINTS : DEFAULT_KG_CONSTRAINTS;
    onChange({
      ...gym,
      constraints: {
        ...base,
        availablePlates: [...base.availablePlates],
      },
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAiSuggest = async () => {
    const cleaned = sanitizeEquipmentText(customName, 60);
    if (cleaned.length < 2) {
      setAiMessage("Enter an equipment name first.");
      return;
    }
    setAiBusy(true);
    setAiMessage(null);
    try {
      const res = await fetch("/api/equipment/suggest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: cleaned,
          notes: sanitizeEquipmentText(customNotes, 200),
        }),
      });
      const data = (await res.json()) as {
        category?: EquipmentCategory | null;
        movementTags?: MovementTag[];
        mainMuscles?: MuscleGroup[];
        aiAvailable?: boolean;
        error?: string;
      };
      if (!res.ok) {
        setAiMessage(data.error || "Suggestion unavailable. You can fill the fields manually.");
        return;
      }
      if (data.category) setCustomCategory(data.category);
      if (Array.isArray(data.movementTags) && data.movementTags.length > 0) {
        setCustomTags(data.movementTags);
      }
      if (Array.isArray(data.mainMuscles) && data.mainMuscles.length > 0) {
        setCustomMuscles(data.mainMuscles);
      }
      setAiSuggestedFlag(true);
      setConfirmTagsChecked(false);
      setAiMessage(
        data.aiAvailable === false
          ? "AI suggestions are not configured right now—fill the fields manually below."
          : "Suggested fields filled below. Review, edit if needed, and confirm before saving."
      );
    } catch {
      setAiMessage("Could not reach suggestion service. Fill fields manually.");
    } finally {
      setAiBusy(false);
    }
  };

  const handleAddCustomItem = (e: React.FormEvent) => {
    e.preventDefault();
    const name = sanitizeEquipmentText(customName, 60);
    if (!name) return;
    const notes = sanitizeEquipmentText(customNotes, 200);
    const minW = customMinW ? Number(customMinW) : undefined;
    const maxW = customMaxW ? Number(customMaxW) : undefined;
    const inc = customInc ? Number(customInc) : undefined;

    const item: CustomEquipmentItem = {
      id: createId("ceq"),
      name,
      category: customCategory,
      notes: notes || undefined,
      minWeight: Number.isFinite(minW) && (minW ?? 0) >= 0 ? minW : undefined,
      maxWeight: Number.isFinite(maxW) && (maxW ?? 0) >= 0 ? maxW : undefined,
      increment: Number.isFinite(inc) && (inc ?? 0) > 0 ? inc : undefined,
      movementTags: customTags,
      mainMuscles: customMuscles,
      movementConfirmed: confirmTagsChecked && customTags.length > 0,
      aiSuggested: aiSuggestedFlag || undefined,
      createdAt: new Date().toISOString(),
    };

    onChange({
      ...gym,
      customEquipment: [...gym.customEquipment, item],
      updatedAt: new Date().toISOString(),
    });
    setCustomName("");
    setCustomNotes("");
    setCustomMinW("");
    setCustomMaxW("");
    setCustomInc("");
    setCustomTags([]);
    setCustomMuscles([]);
    setAiSuggestedFlag(false);
    setConfirmTagsChecked(false);
    setAiMessage(null);
    setShowCustomForm(false);
  };

  const removeCustomItem = (id: string) => {
    onChange({
      ...gym,
      customEquipment: gym.customEquipment.filter((c) => c.id !== id),
      updatedAt: new Date().toISOString(),
    });
  };

  const toggleConfirmCustomTags = (id: string) => {
    onChange({
      ...gym,
      customEquipment: gym.customEquipment.map((c) =>
        c.id === id ? { ...c, movementConfirmed: !c.movementConfirmed } : c
      ),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSaveCustomExercise = (eq: CustomEquipmentItem) => {
    const cleaned = sanitizeEquipmentText(customExName, 60);
    if (!cleaned || !onCreateCustomExercise) return;
    onCreateCustomExercise({
      id: createId("cex"),
      name: cleaned,
      primaryMuscle: customExMuscle,
      customEquipmentId: eq.id,
      equipmentName: eq.name,
      createdAt: new Date().toISOString(),
    });
    setCustomExName("");
    setCustomExEqId(null);
  };

  const unit = gym.constraints.weightUnit;
  const barbellOptions = unit === "lb" ? [35, 45] : [15, 20];

  return (
    <div className="space-y-4">
      {/* Presets */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#EDEDEF]">
            Pick a preset to start fast
          </span>
          <span className="text-[11px] font-mono text-[#9296A1]">
            {gym.selectedEquipmentIds.length} items selected
            {gym.customEquipment.length > 0 ? ` + ${gym.customEquipment.length} custom` : ""}
          </span>
        </div>
        <div className={`grid gap-2 ${compact ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"}`}>
          {GYM_PRESETS.map((preset) => {
            const active = gym.presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                onClick={() => applyPreset(preset.id)}
                className={`text-left rounded-md border p-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B] ${
                  active
                    ? "border-[#F59E0B] bg-[#F59E0B]/10 text-[#EDEDEF]"
                    : "border-[#252830] bg-[#0B0C0E] text-[#EDEDEF] hover:border-[#3A3F4B]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold">{preset.label}</span>
                  {active && <Check className="h-3.5 w-3.5 text-[#F59E0B] shrink-0" aria-hidden="true" />}
                </div>
                <p className="mt-1 text-[11px] text-[#9296A1] leading-snug">
                  {preset.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Constraints: weight unit, barbell weight, dumbbell range/increment, plates */}
      <div className="rounded-md border border-[#252830] bg-[#0B0C0E] p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#EDEDEF]">
            Optional weight &amp; bar settings
          </span>
          <div className="inline-flex rounded border border-[#252830] bg-[#15171B] p-0.5" role="group" aria-label="Weight unit">
            {(["kg", "lb"] as WeightUnit[]).map((u) => (
              <button
                key={u}
                type="button"
                aria-pressed={unit === u}
                onClick={() => handleUnitChange(u)}
                className={`px-2.5 py-1 text-[11px] font-mono rounded transition-colors ${
                  unit === u
                    ? "bg-[#F59E0B] text-[#0B0C0E] font-semibold"
                    : "text-[#9296A1] hover:text-[#EDEDEF]"
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-[11px] text-[#9296A1]">Barbell weight</span>
            <select
              value={gym.constraints.barbellWeight}
              onChange={(e) =>
                onChange({
                  ...gym,
                  constraints: { ...gym.constraints, barbellWeight: Number(e.target.value) },
                  updatedAt: new Date().toISOString(),
                })
              }
              className="w-full rounded border border-[#252830] bg-[#15171B] px-2.5 py-1.5 text-xs text-[#EDEDEF]"
            >
              {barbellOptions.map((bw) => (
                <option key={bw} value={bw}>
                  {bw} {unit}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-[#9296A1]">Dumbbell step ({unit})</span>
            <input
              type="number"
              min={0.5}
              max={25}
              step={0.5}
              value={gym.constraints.dumbbellIncrement}
              onChange={(e) =>
                onChange({
                  ...gym,
                  constraints: {
                    ...gym.constraints,
                    dumbbellIncrement: Math.max(0.5, Number(e.target.value) || 1),
                  },
                  updatedAt: new Date().toISOString(),
                })
              }
              className="w-full rounded border border-[#252830] bg-[#15171B] px-2.5 py-1.5 text-xs text-[#EDEDEF]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-[#9296A1]">Max dumbbell ({unit})</span>
            <input
              type="number"
              min={2}
              max={250}
              step={1}
              value={gym.constraints.dumbbellMax}
              onChange={(e) =>
                onChange({
                  ...gym,
                  constraints: {
                    ...gym.constraints,
                    dumbbellMax: Math.max(2, Number(e.target.value) || 20),
                  },
                  updatedAt: new Date().toISOString(),
                })
              }
              className="w-full rounded border border-[#252830] bg-[#15171B] px-2.5 py-1.5 text-xs text-[#EDEDEF]"
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-[11px] text-[#9296A1]">
            Available plates per side ({unit}, comma-separated)
          </span>
          <input
            type="text"
            value={gym.constraints.availablePlates.join(", ")}
            onChange={(e) => {
              const plates = e.target.value
                .split(",")
                .map((s) => Number(s.trim()))
                .filter((n) => Number.isFinite(n) && n > 0 && n <= 100);
              onChange({
                ...gym,
                constraints: {
                  ...gym.constraints,
                  availablePlates: plates,
                },
                updatedAt: new Date().toISOString(),
              });
            }}
            placeholder={unit === "lb" ? "2.5, 5, 10, 25, 45" : "1.25, 2.5, 5, 10, 15, 20"}
            className="w-full rounded border border-[#252830] bg-[#15171B] px-2.5 py-1.5 text-xs font-mono text-[#EDEDEF]"
          />
        </label>
      </div>

      {/* Collapsible Customize my gym */}
      <div className="rounded-md border border-[#252830] bg-[#0B0C0E] overflow-hidden">
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => {
            if (!expanded && catalog.length === 0) setLoadingCatalog(true);
            setExpanded((v) => !v);
          }}
          className="w-full flex items-center justify-between px-4 py-3 text-left text-xs font-semibold text-[#EDEDEF] hover:bg-[#15171B] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B]"
        >
          <span>Customize my gym (full equipment picker)</span>
          {expanded ? (
            <ChevronUp className="h-4 w-4 text-[#9296A1]" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#9296A1]" aria-hidden="true" />
          )}
        </button>

        {expanded && (
          <div className="border-t border-[#252830] p-4 space-y-4">
            {/* Search bar */}
            <div className="relative">
              <Search
                className="h-3.5 w-3.5 text-[#9296A1] absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search equipment"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder='Search equipment or alias (e.g. "pec deck", "butterfly", "leg press 45")'
                className="w-full rounded-md border border-[#252830] bg-[#15171B] pl-9 pr-3 py-2 text-xs text-[#EDEDEF] placeholder:text-[#6E7380] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B]"
              />
            </div>

            {loadingCatalog && (
              <p className="text-xs text-[#9296A1]">Loading equipment catalogue…</p>
            )}
            {loadError && (
              <p className="text-xs text-red-400" role="alert">
                {loadError}
              </p>
            )}

            {/* Category accordions */}
            {!loadingCatalog && catalog.length > 0 && (
              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {EQUIPMENT_CATEGORIES.map((cat) => {
                  const items = groupedItems.get(cat) ?? [];
                  if (items.length === 0) return null;
                  const selectedInCat = items.filter((i) => selectedSet.has(i.id)).length;
                  const allSelected = selectedInCat === items.length;
                  const isOpen = searchQuery.trim().length > 0 || Boolean(openCategories[cat]);
                  return (
                    <div key={cat} className="rounded border border-[#252830] bg-[#15171B]">
                      <div className="flex items-center justify-between gap-2 px-3 py-2">
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() =>
                            setOpenCategories((prev) => ({ ...prev, [cat]: !prev[cat] }))
                          }
                          className="flex-1 flex items-center gap-2 text-left text-xs font-medium text-[#EDEDEF]"
                        >
                          <span>{EQUIPMENT_CATEGORY_LABELS[cat]}</span>
                          <span className="font-mono text-[10px] text-[#9296A1]">
                            {selectedInCat}/{items.length}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleSelectAllCategory(cat)}
                          className="text-[11px] font-medium text-[#F59E0B] hover:underline whitespace-nowrap"
                        >
                          {allSelected ? "Clear category" : "Select all in this category"}
                        </button>
                      </div>
                      {isOpen && (
                        <div className="border-t border-[#252830] p-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {items.map((item) => {
                            const checked = selectedSet.has(item.id);
                            return (
                              <label
                                key={item.id}
                                className={`flex items-start gap-2 rounded px-2 py-1.5 text-xs cursor-pointer transition-colors ${
                                  checked
                                    ? "bg-[#F59E0B]/10 text-[#EDEDEF]"
                                    : "hover:bg-[#1C1F26] text-[#C8CBD3]"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleItem(item.id)}
                                  className="mt-0.5 accent-[#F59E0B]"
                                />
                                <span className="min-w-0">
                                  <span className="block leading-tight">{item.name}</span>
                                  {item.aliases.length > 0 && (
                                    <span className="block text-[10px] text-[#7D828E] truncate">
                                      {item.aliases.slice(0, 3).join(", ")}
                                    </span>
                                  )}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
                {filteredItems.length === 0 && (
                  <p className="text-xs text-[#9296A1] py-2">
                    No matching items found. Add it as custom equipment below.
                  </p>
                )}
              </div>
            )}

            {/* Saved custom equipment list */}
            {gym.customEquipment.length > 0 && (
              <div className="space-y-2 border-t border-[#252830] pt-3">
                <p className="text-xs font-semibold text-[#EDEDEF]">Your custom equipment</p>
                <div className="space-y-2">
                  {gym.customEquipment.map((eq) => {
                    const match = matchExercisesForCustomEquipment(
                      eq.movementTags,
                      eq.movementConfirmed
                    );
                    return (
                      <div
                        key={eq.id}
                        className="rounded border border-[#252830] bg-[#15171B] p-2.5 text-xs space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="font-medium text-[#EDEDEF] break-words">
                              {eq.name}
                            </span>
                            {eq.aiSuggested && (
                              <span className="ml-2 inline-block rounded bg-[#F59E0B]/15 px-1.5 py-0.5 text-[10px] font-mono text-[#F59E0B]">
                                suggested
                              </span>
                            )}
                            <p className="text-[11px] text-[#9296A1]">
                              {EQUIPMENT_CATEGORY_LABELS[eq.category]}
                              {eq.notes ? ` · ${eq.notes}` : ""}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeCustomItem(eq.id)}
                            aria-label={`Remove ${eq.name}`}
                            className="text-[#9296A1] hover:text-red-400 p-1"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          {eq.movementConfirmed && eq.movementTags.length > 0 ? (
                            <span className="text-emerald-400">
                              {match.matchedByMovement
                                ? `matched by movement (${eq.movementTags.join(", ")})`
                                : "no exercises matched"}
                            </span>
                          ) : (
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[#9296A1]">no exercises matched</span>
                              {eq.movementTags.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => toggleConfirmCustomTags(eq.id)}
                                  className="text-[#F59E0B] underline"
                                >
                                  Confirm tags ({eq.movementTags.join(", ")})
                                </button>
                              )}
                            </div>
                          )}

                          {onCreateCustomExercise && (
                            <button
                              type="button"
                              onClick={() => setCustomExEqId(customExEqId === eq.id ? null : eq.id)}
                              className="text-[#F59E0B] hover:underline"
                            >
                              + Create custom exercise
                            </button>
                          )}
                        </div>

                        {customExEqId === eq.id && onCreateCustomExercise && (
                          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#252830]">
                            <input
                              type="text"
                              maxLength={60}
                              value={customExName}
                              onChange={(e) => setCustomExName(e.target.value)}
                              placeholder="Exercise name"
                              className="flex-1 min-w-[140px] rounded border border-[#252830] bg-[#0B0C0E] px-2 py-1 text-xs text-[#EDEDEF]"
                            />
                            <select
                              value={customExMuscle}
                              onChange={(e) => setCustomExMuscle(e.target.value as MuscleGroup)}
                              className="rounded border border-[#252830] bg-[#0B0C0E] px-2 py-1 text-xs text-[#EDEDEF]"
                            >
                              {ALLOWED_MUSCLES.map((m) => (
                                <option key={m} value={m}>
                                  {m}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => handleSaveCustomExercise(eq)}
                              className="rounded bg-[#F59E0B] px-2.5 py-1 text-xs font-semibold text-[#0B0C0E]"
                            >
                              Save
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Can't find it? Add custom equipment */}
            <div className="border-t border-[#252830] pt-3">
              {!showCustomForm ? (
                <button
                  type="button"
                  onClick={() => setShowCustomForm(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F59E0B] hover:underline"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Can&apos;t find it? Add custom equipment
                </button>
              ) : (
                <form
                  onSubmit={handleAddCustomItem}
                  className="rounded-md border border-[#252830] bg-[#15171B] p-3.5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold text-[#EDEDEF]">
                      Add custom equipment
                    </h4>
                    <button
                      type="button"
                      aria-label="Close custom equipment form"
                      onClick={() => setShowCustomForm(false)}
                      className="text-[#9296A1] hover:text-[#EDEDEF]"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label className="space-y-1 text-xs">
                      <span className="text-[11px] text-[#9296A1]">Name (max 60 chars)</span>
                      <input
                        type="text"
                        required
                        maxLength={60}
                        value={customName}
                        onChange={(e) => {
                          setCustomName(e.target.value);
                          setAiSuggestedFlag(false);
                        }}
                        placeholder="e.g. Vertical Leg Press"
                        className="w-full rounded border border-[#252830] bg-[#0B0C0E] px-2.5 py-1.5 text-xs text-[#EDEDEF]"
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="text-[11px] text-[#9296A1]">Category</span>
                      <select
                        value={customCategory}
                        onChange={(e) => setCustomCategory(e.target.value as EquipmentCategory)}
                        className="w-full rounded border border-[#252830] bg-[#0B0C0E] px-2.5 py-1.5 text-xs text-[#EDEDEF]"
                      >
                        {EQUIPMENT_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {EQUIPMENT_CATEGORY_LABELS[cat]}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="block space-y-1 text-xs">
                    <span className="text-[11px] text-[#9296A1]">Optional notes (max 200 chars)</span>
                    <input
                      type="text"
                      maxLength={200}
                      value={customNotes}
                      onChange={(e) => setCustomNotes(e.target.value)}
                      placeholder="Stack limit, brand style, pin spacing..."
                      className="w-full rounded border border-[#252830] bg-[#0B0C0E] px-2.5 py-1.5 text-xs text-[#EDEDEF]"
                    />
                  </label>

                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <label className="space-y-1">
                      <span className="text-[11px] text-[#9296A1]">Min ({unit})</span>
                      <input
                        type="number"
                        min={0}
                        value={customMinW}
                        onChange={(e) => setCustomMinW(e.target.value)}
                        className="w-full rounded border border-[#252830] bg-[#0B0C0E] px-2 py-1 text-xs text-[#EDEDEF]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-[#9296A1]">Max ({unit})</span>
                      <input
                        type="number"
                        min={0}
                        value={customMaxW}
                        onChange={(e) => setCustomMaxW(e.target.value)}
                        className="w-full rounded border border-[#252830] bg-[#0B0C0E] px-2 py-1 text-xs text-[#EDEDEF]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-[#9296A1]">Step ({unit})</span>
                      <input
                        type="number"
                        min={0.5}
                        step={0.5}
                        value={customInc}
                        onChange={(e) => setCustomInc(e.target.value)}
                        className="w-full rounded border border-[#252830] bg-[#0B0C0E] px-2 py-1 text-xs text-[#EDEDEF]"
                      />
                    </label>
                  </div>

                  {/* AI-assisted suggestion */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={aiBusy}
                      onClick={handleAiSuggest}
                      className="inline-flex items-center gap-1.5 rounded border border-[#252830] bg-[#0B0C0E] px-2.5 py-1.5 text-[11px] font-medium text-[#EDEDEF] hover:border-[#F59E0B] disabled:opacity-60"
                    >
                      <Sparkles className="h-3 w-3 text-[#F59E0B]" aria-hidden="true" />
                      {aiBusy ? "Suggesting…" : "Suggest tags with AI"}
                    </button>
                    {aiSuggestedFlag && (
                      <span className="rounded bg-[#F59E0B]/15 px-1.5 py-0.5 text-[10px] font-mono text-[#F59E0B]">
                        suggested — edit &amp; confirm
                      </span>
                    )}
                  </div>
                  {aiMessage && (
                    <p className="text-[11px] text-[#9296A1]">{aiMessage}</p>
                  )}

                  {/* Movement tags */}
                  <div className="space-y-1">
                    <span className="text-[11px] text-[#9296A1]">Movement tags</span>
                    <div className="flex flex-wrap gap-1.5">
                      {MOVEMENT_TAGS.map((tag) => {
                        const on = customTags.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            aria-pressed={on}
                            onClick={() =>
                              setCustomTags((prev) =>
                                prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
                              )
                            }
                            className={`rounded border px-2 py-0.5 text-[11px] transition-colors ${
                              on
                                ? "border-[#F59E0B] bg-[#F59E0B]/15 text-[#F59E0B]"
                                : "border-[#252830] bg-[#0B0C0E] text-[#9296A1]"
                            }`}
                          >
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Main muscles */}
                  <div className="space-y-1">
                    <span className="text-[11px] text-[#9296A1]">Main muscles</span>
                    <div className="flex flex-wrap gap-1.5">
                      {ALLOWED_MUSCLES.map((m) => {
                        const on = customMuscles.includes(m);
                        return (
                          <button
                            key={m}
                            type="button"
                            aria-pressed={on}
                            onClick={() =>
                              setCustomMuscles((prev) =>
                                prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]
                              )
                            }
                            className={`rounded border px-2 py-0.5 text-[11px] transition-colors ${
                              on
                                ? "border-[#F59E0B] bg-[#F59E0B]/15 text-[#F59E0B]"
                                : "border-[#252830] bg-[#0B0C0E] text-[#9296A1]"
                            }`}
                          >
                            {m}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {customTags.length > 0 && (
                    <label className="flex items-start gap-2 text-[11px] text-[#EDEDEF]">
                      <input
                        type="checkbox"
                        checked={confirmTagsChecked}
                        onChange={(e) => setConfirmTagsChecked(e.target.checked)}
                        className="mt-0.5 accent-[#F59E0B]"
                      />
                      <span>
                        Confirm these movement tags for exercise matching (otherwise saved as unmatched).
                      </span>
                    </label>
                  )}

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCustomForm(false)}
                      className="rounded border border-[#252830] px-3 py-1.5 text-xs text-[#9296A1] hover:text-[#EDEDEF]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="rounded bg-[#F59E0B] px-3 py-1.5 text-xs font-semibold text-[#0B0C0E]"
                    >
                      Add equipment
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
