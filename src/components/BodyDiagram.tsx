"use client";

import React, { useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import type { MuscleGroup } from "@/types/fitness";

gsap.registerPlugin(useGSAP);

interface BodyDiagramProps {
  selectedMuscles: MuscleGroup[];
  onToggleMuscle: (muscle: MuscleGroup) => void;
  heatmap?: Partial<
    Record<
      MuscleGroup,
      { weeklySets: number; status: "neglected" | "optimal" | "overworked" }
    >
  >;
}

const MUSCLE_LABELS: Record<MuscleGroup, string> = {
  chest: "Chest (Pectorals)",
  back: "Back (Lats, Traps & Rhomboids)",
  shoulders: "Shoulders (Deltoids)",
  biceps: "Biceps",
  triceps: "Triceps",
  forearms: "Forearms",
  core: "Core (Abs & Obliques)",
  glutes: "Glutes",
  quads: "Quadriceps",
  hamstrings: "Hamstrings",
  calves: "Calves",
};

const SHORT_LABELS: Record<MuscleGroup, string> = {
  chest: "Chest",
  back: "Back",
  shoulders: "Shoulders",
  biceps: "Biceps",
  triceps: "Triceps",
  forearms: "Forearms",
  core: "Core",
  glutes: "Glutes",
  quads: "Quads",
  hamstrings: "Hamstrings",
  calves: "Calves",
};

const ALL_MUSCLES: MuscleGroup[] = [
  "chest",
  "back",
  "shoulders",
  "biceps",
  "triceps",
  "forearms",
  "core",
  "glutes",
  "quads",
  "hamstrings",
  "calves",
];

export function BodyDiagram({
  selectedMuscles,
  onToggleMuscle,
  heatmap,
}: BodyDiagramProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoveredMuscle, setHoveredMuscle] = useState<MuscleGroup | null>(null);

  useGSAP(
    () => {
      const reduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      if (reduced || !containerRef.current) return;
      const activeEls = containerRef.current.querySelectorAll(
        "[data-muscle-active='true']"
      );
      if (activeEls.length > 0) {
        gsap.fromTo(
          activeEls,
          { scale: 0.97, transformOrigin: "center center" },
          { scale: 1, duration: 0.25, ease: "power2.out" }
        );
      }
    },
    { scope: containerRef, dependencies: [selectedMuscles] }
  );

  const isSelected = (m: MuscleGroup) => selectedMuscles.includes(m);

  const muscleFill = (m: MuscleGroup) => {
    if (heatmap && heatmap[m]) {
      const status = heatmap[m]!.status;
      if (status === "overworked") return "var(--terracotta)";
      if (status === "optimal") return "var(--olive)";
      return "var(--mustard)";
    }
    return isSelected(m)
      ? "var(--terracotta)"
      : hoveredMuscle === m
      ? "var(--mustard)"
      : "var(--surface-alt)";
  };

  const muscleStroke = () => "var(--ink)";

  const groupProps = (m: MuscleGroup) => ({
    role: "button" as const,
    tabIndex: 0,
    "aria-label": `Toggle ${MUSCLE_LABELS[m]}`,
    "aria-pressed": isSelected(m),
    "data-muscle-active": isSelected(m),
    onClick: () => onToggleMuscle(m),
    onMouseEnter: () => setHoveredMuscle(m),
    onMouseLeave: () => setHoveredMuscle(null),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onToggleMuscle(m);
      }
    },
    className: "cursor-pointer transition-colors outline-none",
  });

  return (
    <div ref={containerRef} className="space-y-4">
      <div className="flex items-center justify-between text-xs">
        <span className="text-[var(--muted)]">
          Hover or click any muscle region on the front or back silhouette.
        </span>
        <span className="font-mono text-[var(--terracotta)] min-h-[1rem]">
          {hoveredMuscle ? MUSCLE_LABELS[hoveredMuscle] : ""}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        {/* FRONT VIEW */}
        <div className="nb-card p-4 flex flex-col items-center">
          <span className="text-xs font-mono font-bold uppercase tracking-wider px-2 py-0.5 bg-[var(--dusty-blue)] text-[#141414] rounded-[2px] mb-3">
            Front View
          </span>
          <svg
            viewBox="0 0 240 400"
            className="w-full max-w-[220px] h-auto select-none"
            role="img"
            aria-label="Front anatomical muscle diagram"
          >
            {/* Head, Jaw & Neck */}
            <path
              d="M104 18 C104 8, 136 8, 136 18 L135 36 C134 45, 127 50, 120 50 C113 50, 106 45, 105 36 Z"
              fill="var(--surface-alt)"
              stroke="var(--border)"
              strokeWidth="2.4"
            />
            <path
              d="M109 49 L105 64 L135 64 L131 49 Z"
              fill="var(--surface-alt)"
              stroke="var(--border)"
              strokeWidth="1.2"
            />

            {/* Shoulders (Anterior/Lateral Delts) */}
            <g {...groupProps("shoulders")}>
              <path
                d="M84 64 C70 64, 56 72, 54 88 C58 95, 67 96, 75 88 L84 74 Z"
                fill={muscleFill("shoulders")}
                stroke={muscleStroke()}
                strokeWidth="2.4"
              />
              <path
                d="M156 64 C170 64, 184 72, 186 88 C182 95, 173 96, 165 88 L156 74 Z"
                fill={muscleFill("shoulders")}
                stroke={muscleStroke()}
                strokeWidth="2.4"
              />
            </g>

            {/* Chest (Pectoralis Major Left & Right) */}
            <g {...groupProps("chest")}>
              <path
                d="M84 68 L118 72 L118 106 C103 108, 86 104, 78 93 L82 74 Z"
                fill={muscleFill("chest")}
                stroke={muscleStroke()}
                strokeWidth="2.4"
              />
              <path
                d="M156 68 L122 72 L122 106 C137 108, 154 104, 162 93 L158 74 Z"
                fill={muscleFill("chest")}
                stroke={muscleStroke()}
                strokeWidth="2.4"
              />
            </g>

            {/* Core (Rectus Abdominis & Obliques) */}
            <g {...groupProps("core")}>
              <path
                d="M95 108 L145 108 L141 178 L120 186 L99 178 Z"
                fill={muscleFill("core")}
                stroke={muscleStroke()}
                strokeWidth="2.4"
              />
              {/* Linea alba & ab segments */}
              <line
                x1="120"
                y1="109"
                x2="120"
                y2="184"
                stroke={muscleStroke()}
                strokeWidth="1"
              />
              <line
                x1="99"
                y1="127"
                x2="141"
                y2="127"
                stroke={muscleStroke()}
                strokeWidth="0.9"
              />
              <line
                x1="100"
                y1="146"
                x2="140"
                y2="146"
                stroke={muscleStroke()}
                strokeWidth="0.9"
              />
              <line
                x1="101"
                y1="164"
                x2="139"
                y2="164"
                stroke={muscleStroke()}
                strokeWidth="0.9"
              />
              {/* Obliques */}
              <path
                d="M82 106 L94 110 L97 175 L84 168 Z"
                fill={muscleFill("core")}
                stroke={muscleStroke()}
                strokeWidth="1.2"
              />
              <path
                d="M158 106 L146 110 L143 175 L156 168 Z"
                fill={muscleFill("core")}
                stroke={muscleStroke()}
                strokeWidth="1.2"
              />
            </g>

            {/* Biceps */}
            <g {...groupProps("biceps")}>
              <path
                d="M55 92 C48 106, 48 126, 54 142 L68 140 C72 124, 72 106, 72 93 Z"
                fill={muscleFill("biceps")}
                stroke={muscleStroke()}
                strokeWidth="2.4"
              />
              <path
                d="M185 92 C192 106, 192 126, 186 142 L172 140 C168 124, 168 106, 168 93 Z"
                fill={muscleFill("biceps")}
                stroke={muscleStroke()}
                strokeWidth="2.4"
              />
            </g>

            {/* Forearms */}
            <g {...groupProps("forearms")}>
              <path
                d="M53 145 C44 162, 42 184, 46 202 L58 202 C63 184, 66 164, 67 144 Z"
                fill={muscleFill("forearms")}
                stroke={muscleStroke()}
                strokeWidth="2.4"
              />
              <path
                d="M187 145 C196 162, 198 184, 194 202 L182 202 C177 184, 174 164, 173 144 Z"
                fill={muscleFill("forearms")}
                stroke={muscleStroke()}
                strokeWidth="2.4"
              />
            </g>

            {/* Quads (Rectus Femoris + Vastus Lateralis/Medialis) */}
            <g {...groupProps("quads")}>
              <path
                d="M84 182 L116 190 L113 274 C101 278, 88 274, 82 262 C77 236, 78 206, 84 182 Z"
                fill={muscleFill("quads")}
                stroke={muscleStroke()}
                strokeWidth="2.4"
              />
              <path
                d="M156 182 L124 190 L127 274 C139 278, 152 274, 158 262 C163 236, 162 206, 156 182 Z"
                fill={muscleFill("quads")}
                stroke={muscleStroke()}
                strokeWidth="2.4"
              />
              <line
                x1="98"
                y1="194"
                x2="96"
                y2="266"
                stroke={muscleStroke()}
                strokeWidth="0.9"
              />
              <line
                x1="142"
                y1="194"
                x2="144"
                y2="266"
                stroke={muscleStroke()}
                strokeWidth="0.9"
              />
            </g>

            {/* Knees */}
            <ellipse
              cx="98"
              cy="283"
              rx="11"
              ry="7"
              fill="var(--surface-alt)"
              stroke="var(--border)"
            />
            <ellipse
              cx="142"
              cy="283"
              rx="11"
              ry="7"
              fill="var(--surface-alt)"
              stroke="var(--border)"
            />

            {/* Calves (Front Tibialis / Gastroc) */}
            <g {...groupProps("calves")}>
              <path
                d="M86 293 C80 312, 82 336, 90 364 L104 364 C109 336, 111 312, 108 293 Z"
                fill={muscleFill("calves")}
                stroke={muscleStroke()}
                strokeWidth="2.4"
              />
              <path
                d="M154 293 C160 312, 158 336, 150 364 L136 364 C131 336, 129 312, 132 293 Z"
                fill={muscleFill("calves")}
                stroke={muscleStroke()}
                strokeWidth="2.4"
              />
            </g>
          </svg>
        </div>

        {/* BACK VIEW */}
        <div className="nb-card p-4 flex flex-col items-center">
          <span className="text-xs font-mono font-bold uppercase tracking-wider px-2 py-0.5 bg-[var(--olive)] text-[#141414] rounded-[2px] mb-3">
            Back View
          </span>
          <svg
            viewBox="0 0 240 400"
            className="w-full max-w-[220px] h-auto select-none"
            role="img"
            aria-label="Back anatomical muscle diagram"
          >
            {/* Head & Neck */}
            <path
              d="M104 18 C104 8, 136 8, 136 18 L135 36 C134 45, 127 50, 120 50 C113 50, 106 45, 105 36 Z"
              fill="var(--surface-alt)"
              stroke="var(--border)"
              strokeWidth="2.4"
            />

            {/* Rear Shoulders */}
            <g {...groupProps("shoulders")}>
              <path
                d="M84 64 C69 64, 56 72, 54 88 C58 95, 67 96, 75 88 L84 74 Z"
                fill={muscleFill("shoulders")}
                stroke={muscleStroke()}
                strokeWidth="2.4"
              />
              <path
                d="M156 64 C171 64, 184 72, 186 88 C182 95, 173 96, 165 88 L156 74 Z"
                fill={muscleFill("shoulders")}
                stroke={muscleStroke()}
                strokeWidth="2.4"
              />
            </g>

            {/* Back (Traps + Lats + Erectors) */}
            <g {...groupProps("back")}>
              {/* Upper Traps */}
              <path
                d="M108 50 L132 50 L152 68 L120 96 L88 68 Z"
                fill={muscleFill("back")}
                stroke={muscleStroke()}
                strokeWidth="2.4"
              />
              {/* Lats & Mid-Back */}
              <path
                d="M84 70 L118 96 L118 164 L92 160 C82 132, 78 102, 84 70 Z"
                fill={muscleFill("back")}
                stroke={muscleStroke()}
                strokeWidth="2.4"
              />
              <path
                d="M156 70 L122 96 L122 164 L148 160 C158 132, 162 102, 156 70 Z"
                fill={muscleFill("back")}
                stroke={muscleStroke()}
                strokeWidth="2.4"
              />
            </g>

            {/* Triceps */}
            <g {...groupProps("triceps")}>
              <path
                d="M55 92 C48 106, 48 126, 54 142 L68 140 C72 124, 72 106, 72 93 Z"
                fill={muscleFill("triceps")}
                stroke={muscleStroke()}
                strokeWidth="2.4"
              />
              <path
                d="M185 92 C192 106, 192 126, 186 142 L172 140 C168 124, 168 106, 168 93 Z"
                fill={muscleFill("triceps")}
                stroke={muscleStroke()}
                strokeWidth="2.4"
              />
            </g>

            {/* Forearms */}
            <g {...groupProps("forearms")}>
              <path
                d="M53 145 C44 162, 42 184, 46 202 L58 202 C63 184, 66 164, 67 144 Z"
                fill={muscleFill("forearms")}
                stroke={muscleStroke()}
                strokeWidth="2.4"
              />
              <path
                d="M187 145 C196 162, 198 184, 194 202 L182 202 C177 184, 174 164, 173 144 Z"
                fill={muscleFill("forearms")}
                stroke={muscleStroke()}
                strokeWidth="2.4"
              />
            </g>

            {/* Glutes */}
            <g {...groupProps("glutes")}>
              <path
                d="M88 164 L118 168 L118 204 C102 208, 86 202, 82 186 Z"
                fill={muscleFill("glutes")}
                stroke={muscleStroke()}
                strokeWidth="2.4"
              />
              <path
                d="M152 164 L122 168 L122 204 C138 208, 154 202, 158 186 Z"
                fill={muscleFill("glutes")}
                stroke={muscleStroke()}
                strokeWidth="2.4"
              />
            </g>

            {/* Hamstrings */}
            <g {...groupProps("hamstrings")}>
              <path
                d="M84 202 C95 208, 108 208, 116 206 L112 276 L86 274 C80 250, 80 226, 84 202 Z"
                fill={muscleFill("hamstrings")}
                stroke={muscleStroke()}
                strokeWidth="2.4"
              />
              <path
                d="M156 202 C145 208, 132 208, 124 206 L128 276 L154 274 C160 250, 160 226, 156 202 Z"
                fill={muscleFill("hamstrings")}
                stroke={muscleStroke()}
                strokeWidth="2.4"
              />
            </g>

            {/* Calves (Gastrocnemius) */}
            <g {...groupProps("calves")}>
              <path
                d="M87 288 C78 308, 80 328, 88 358 L104 358 C111 328, 112 308, 107 288 Z"
                fill={muscleFill("calves")}
                stroke={muscleStroke()}
                strokeWidth="2.4"
              />
              <path
                d="M153 288 C162 308, 160 328, 152 358 L136 358 C129 328, 128 308, 133 288 Z"
                fill={muscleFill("calves")}
                stroke={muscleStroke()}
                strokeWidth="2.4"
              />
            </g>
          </svg>
        </div>
      </div>

      {/* Accessible Neo-Brutalist pill selectors */}
      <div className="flex flex-wrap gap-2">
        {ALL_MUSCLES.map((m) => {
          const active = isSelected(m);
          return (
            <button
              key={m}
              type="button"
              onClick={() => onToggleMuscle(m)}
              className={`nb-btn px-3 py-1.5 text-xs font-bold cursor-pointer ${
                active
                  ? "bg-[var(--terracotta)] text-[#141414]"
                  : "bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--mustard)] hover:text-[#141414]"
              }`}
            >
              {SHORT_LABELS[m]}
            </button>
          );
        })}
      </div>
    </div>
  );
}
