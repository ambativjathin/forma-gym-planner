"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { BatteryCharging, Camera, Ruler, Trash2 } from "lucide-react";
import type {
  BodyMeasurement,
  DailyCheckIn,
  ProgressPhotoRecord,
} from "@/types/fitness";
import { fitnessRepo } from "@/lib/storage/repository";
import { calculateReadinessScore } from "@/lib/recovery/readiness";
import { compressFoodPhoto } from "@/lib/nutrition/imageCompress";
import { getTodayLocalIso } from "./DailyIntakeMeter";

interface RecoveryAndBodyPanelProps {
  userScope: string;
  onReadinessChange?: (score: number) => void;
}

export function RecoveryAndBodyPanel({
  userScope,
  onReadinessChange,
}: RecoveryAndBodyPanelProps) {
  const todayIso = getTodayLocalIso();
  const [sleepHours, setSleepHours] = useState(7.5);
  const [soreness, setSoreness] = useState(2);
  const [energy, setEnergy] = useState(4);
  const [waterLiters, setWaterLiters] = useState(2.5);
  const [checkInSaved, setCheckInSaved] = useState(false);

  const [measurements, setMeasurements] = useState<BodyMeasurement[]>([]);
  const [waistCm, setWaistCm] = useState("");
  const [chestCm, setChestCm] = useState("");
  const [hipsCm, setHipsCm] = useState("");
  const [armsCm, setArmsCm] = useState("");

  const [photos, setPhotos] = useState<ProgressPhotoRecord[]>([]);
  const [beforeId, setBeforeId] = useState("");
  const [afterId, setAfterId] = useState("");
  const [photoLabel, setPhotoLabel] = useState("Check-in");
  const photoInputRef = useRef<HTMLInputElement>(null);

  const readiness = useMemo(
    () =>
      calculateReadinessScore({
        sleepHours,
        soreness,
        energy,
        waterLiters,
      }),
    [sleepHours, soreness, energy, waterLiters]
  );

  useEffect(() => {
    const savedCheckIns = fitnessRepo.getCheckIns(userScope);
    const todayRec = savedCheckIns.find((c) => c.date === todayIso);
    if (todayRec) {
      setSleepHours(todayRec.sleepHours);
      setSoreness(todayRec.soreness);
      setEnergy(todayRec.energy);
      setWaterLiters(todayRec.waterLiters);
      onReadinessChange?.(todayRec.readinessScore);
    }
    setMeasurements(fitnessRepo.getMeasurements(userScope));
    const savedPhotos = fitnessRepo.getProgressPhotos(userScope);
    setPhotos(savedPhotos);
    if (savedPhotos.length >= 2) {
      setBeforeId(savedPhotos[0].id);
      setAfterId(savedPhotos[savedPhotos.length - 1].id);
    } else if (savedPhotos.length === 1) {
      setBeforeId(savedPhotos[0].id);
    }
  }, [userScope, todayIso]);

  const handleSaveCheckIn = (e: React.FormEvent) => {
    e.preventDefault();
    const record: DailyCheckIn = {
      date: todayIso,
      sleepHours,
      soreness,
      energy,
      waterLiters,
      readinessScore: readiness.score,
      updatedAt: new Date().toISOString(),
    };
    const existing = fitnessRepo
      .getCheckIns(userScope)
      .filter((c) => c.date !== todayIso);
    fitnessRepo.saveCheckIns(userScope, [...existing, record]);
    onReadinessChange?.(readiness.score);
    setCheckInSaved(true);
    setTimeout(() => setCheckInSaved(false), 2500);
  };

  const handleSaveMeasurement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!waistCm && !chestCm && !hipsCm && !armsCm) return;
    const rec: BodyMeasurement = {
      id: `meas_${Date.now()}`,
      date: todayIso,
      waistCm: waistCm ? Number(waistCm) : undefined,
      chestCm: chestCm ? Number(chestCm) : undefined,
      hipsCm: hipsCm ? Number(hipsCm) : undefined,
      armsCm: armsCm ? Number(armsCm) : undefined,
    };
    const next = [rec, ...measurements];
    setMeasurements(next);
    fitnessRepo.saveMeasurements(userScope, next);
    setWaistCm("");
    setChestCm("");
    setHipsCm("");
    setArmsCm("");
  };

  const handleDeleteMeasurement = (id: string) => {
    const next = measurements.filter((m) => m.id !== id);
    setMeasurements(next);
    fitnessRepo.saveMeasurements(userScope, next);
  };

  const handleAddPhoto = async (file: File | undefined) => {
    if (!file) return;
    try {
      const compressed = await compressFoodPhoto(file, 800, 0.72);
      const rec: ProgressPhotoRecord = {
        id: `pphoto_${Date.now()}`,
        date: todayIso,
        label: photoLabel.trim() || "Check-in",
        dataUrl: compressed.dataUrl,
      };
      const next = [...photos, rec];
      setPhotos(next);
      fitnessRepo.saveProgressPhotos(userScope, next);
      if (next.length === 1) setBeforeId(rec.id);
      else setAfterId(rec.id);
    } catch {
      // ignore invalid image
    }
  };

  const handleDeletePhoto = (id: string) => {
    const next = photos.filter((p) => p.id !== id);
    setPhotos(next);
    fitnessRepo.saveProgressPhotos(userScope, next);
    if (beforeId === id) setBeforeId(next[0]?.id ?? "");
    if (afterId === id) setAfterId(next[next.length - 1]?.id ?? "");
  };

  const beforePhoto = photos.find((p) => p.id === beforeId) ?? null;
  const afterPhoto = photos.find((p) => p.id === afterId) ?? null;

  return (
    <section
      id="recovery-body"
      className="no-print nb-card bg-[var(--surface)] p-5 sm:p-6 space-y-6"
    >
      <div className="border-b-[3px] border-[var(--border)] pb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-mono font-bold uppercase text-[var(--muted)]">
            Recovery &amp; Private Body Logs
          </p>
          <h2 className="font-display text-2xl font-bold">
            Daily Readiness, Measurements &amp; Photos
          </h2>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 border-[2px] border-[var(--border)] px-3 py-1 text-xs font-mono font-bold ${
            readiness.level === "high"
              ? "bg-[var(--olive)] text-[#141414]"
              : readiness.level === "moderate"
              ? "bg-[var(--mustard)] text-[#141414]"
              : "bg-[var(--terracotta)] text-[#141414]"
          }`}
        >
          <BatteryCharging className="h-4 w-4" />
          Readiness: {readiness.score}/100 ({readiness.level})
        </span>
      </div>

      {/* Daily Check-In */}
      <form
        onSubmit={handleSaveCheckIn}
        className="border-[2px] border-[var(--border)] bg-[var(--bg)] p-4 space-y-3"
      >
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <label className="space-y-1">
            <span className="font-mono font-bold">Sleep (hrs)</span>
            <input
              type="number"
              min={0}
              max={14}
              step="0.5"
              value={sleepHours}
              onChange={(e) => setSleepHours(Number(e.target.value) || 0)}
              className="nb-input w-full px-2.5 py-1.5 text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="font-mono font-bold">Soreness (1–5)</span>
            <input
              type="number"
              min={1}
              max={5}
              value={soreness}
              onChange={(e) => setSoreness(Number(e.target.value) || 1)}
              className="nb-input w-full px-2.5 py-1.5 text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="font-mono font-bold">Energy (1–5)</span>
            <input
              type="number"
              min={1}
              max={5}
              value={energy}
              onChange={(e) => setEnergy(Number(e.target.value) || 1)}
              className="nb-input w-full px-2.5 py-1.5 text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="font-mono font-bold">Water (L)</span>
            <input
              type="number"
              min={0}
              max={8}
              step="0.25"
              value={waterLiters}
              onChange={(e) => setWaterLiters(Number(e.target.value) || 0)}
              className="nb-input w-full px-2.5 py-1.5 text-sm"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <p className="text-xs font-medium">{readiness.suggestion}</p>
          <button
            type="submit"
            className="nb-btn bg-[var(--terracotta)] text-[#141414] px-3.5 py-1.5 text-xs font-bold"
          >
            {checkInSaved ? "Saved!" : "Save Daily Check-In"}
          </button>
        </div>
      </form>

      {/* Measurements & Private Progress Photos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="border-[2px] border-[var(--border)] bg-[var(--bg)] p-4 space-y-3">
          <h3 className="font-display text-base font-bold flex items-center gap-1.5">
            <Ruler className="h-4 w-4" /> Body Measurements (cm)
          </h3>
          <form onSubmit={handleSaveMeasurement} className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <input
              type="number"
              step="0.5"
              placeholder="Waist cm"
              value={waistCm}
              onChange={(e) => setWaistCm(e.target.value)}
              className="nb-input px-2 py-1.5"
            />
            <input
              type="number"
              step="0.5"
              placeholder="Chest cm"
              value={chestCm}
              onChange={(e) => setChestCm(e.target.value)}
              className="nb-input px-2 py-1.5"
            />
            <input
              type="number"
              step="0.5"
              placeholder="Hips cm"
              value={hipsCm}
              onChange={(e) => setHipsCm(e.target.value)}
              className="nb-input px-2 py-1.5"
            />
            <input
              type="number"
              step="0.5"
              placeholder="Arms cm"
              value={armsCm}
              onChange={(e) => setArmsCm(e.target.value)}
              className="nb-input px-2 py-1.5"
            />
            <button
              type="submit"
              className="nb-btn col-span-2 sm:col-span-4 bg-[var(--olive)] text-[#141414] py-1.5 font-bold"
            >
              Log Measurements
            </button>
          </form>

          <div className="space-y-1.5 max-h-36 overflow-y-auto text-xs">
            {measurements.length === 0 ? (
              <p className="text-[var(--muted)]">No measurements logged yet.</p>
            ) : (
              measurements.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5"
                >
                  <span className="font-mono">
                    {m.date} ·{" "}
                    {[
                      m.waistCm ? `Waist ${m.waistCm}` : null,
                      m.chestCm ? `Chest ${m.chestCm}` : null,
                      m.hipsCm ? `Hips ${m.hipsCm}` : null,
                      m.armsCm ? `Arms ${m.armsCm}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}{" "}
                    cm
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeleteMeasurement(m.id)}
                    aria-label="Delete measurement"
                    className="p-1 hover:text-[var(--terracotta)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Private Progress Photos (Before vs After) */}
        <div className="border-[2px] border-[var(--border)] bg-[var(--bg)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold flex items-center gap-1.5">
              <Camera className="h-4 w-4" /> Progress Photos (Private, Local Only)
            </h3>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <input
              type="text"
              value={photoLabel}
              onChange={(e) => setPhotoLabel(e.target.value)}
              placeholder="Label (e.g. Week 1)"
              className="nb-input flex-1 px-2.5 py-1.5"
            />
            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              className="nb-btn bg-[var(--mustard)] text-[#141414] px-3 py-1.5 font-bold"
            >
              Add Photo
            </button>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => handleAddPhoto(e.target.files?.[0])}
            />
          </div>

          {photos.length === 0 ? (
            <p className="text-xs text-[var(--muted)]">
              Photos stay strictly on this device and can be deleted anytime.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="font-mono font-bold block mb-1">Before</label>
                  <select
                    value={beforeId}
                    onChange={(e) => setBeforeId(e.target.value)}
                    className="nb-input w-full px-2 py-1"
                  >
                    {photos.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.date} · {p.label}
                      </option>
                    ))}
                  </select>
                  {beforePhoto && (
                    <div className="mt-1.5 relative border border-[var(--border)]">
                      <img
                        src={beforePhoto.dataUrl}
                        alt={`Before ${beforePhoto.label}`}
                        className="w-full h-32 object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => handleDeletePhoto(beforePhoto.id)}
                        aria-label="Delete before photo"
                        className="absolute top-1 right-1 nb-btn bg-[var(--surface)] p-1"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <label className="font-mono font-bold block mb-1">After</label>
                  <select
                    value={afterId}
                    onChange={(e) => setAfterId(e.target.value)}
                    className="nb-input w-full px-2 py-1"
                  >
                    {photos.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.date} · {p.label}
                      </option>
                    ))}
                  </select>
                  {afterPhoto && (
                    <div className="mt-1.5 relative border border-[var(--border)]">
                      <img
                        src={afterPhoto.dataUrl}
                        alt={`After ${afterPhoto.label}`}
                        className="w-full h-32 object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => handleDeletePhoto(afterPhoto.id)}
                        aria-label="Delete after photo"
                        className="absolute top-1 right-1 nb-btn bg-[var(--surface)] p-1"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
