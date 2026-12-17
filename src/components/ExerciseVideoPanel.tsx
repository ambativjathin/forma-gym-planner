"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, ExternalLink, Play, X } from "lucide-react";
import type { ExerciseItem } from "@/types/fitness";

interface VideoResponse {
  videoId: string | null;
  title: string | null;
  channelTitle: string | null;
  searchUrl: string;
  source: string;
}

export function ExerciseVideoPanel({
  exercise,
  onClose,
}: {
  exercise: ExerciseItem;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [video, setVideo] = useState<VideoResponse | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(false);
      try {
        const res = await fetch(
          `/api/videos?exercise=${encodeURIComponent(exercise.name)}`
        );
        const data = (await res.json()) as VideoResponse;
        if (active) {
          setVideo(data);
          setLoading(false);
        }
      } catch {
        if (active) {
          setError(true);
          setLoading(false);
        }
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [exercise.name]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${exercise.name} demo and form cues`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl rounded-lg border border-[#252830] bg-[#15171B] p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 border-b border-[#252830] pb-3">
          <div>
            <span className="inline-block text-[11px] font-mono uppercase tracking-wider text-[#F59E0B]">
              {exercise.primaryMuscle}
            </span>
            <h3 className="text-lg font-semibold text-[#EDEDEF] mt-0.5">
              {exercise.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-md border border-[#252830] bg-[#1C1F26] text-[#9296A1] hover:text-[#EDEDEF] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Embedded Video Player */}
        <div className="rounded-md border border-[#252830] bg-[#0B0C0E] p-3">
          {loading ? (
            <div className="h-48 flex items-center justify-center text-xs text-[#9296A1]">
              Loading form demo video...
            </div>
          ) : error || !video ? (
            <div className="p-3 space-y-2 text-xs text-[#9296A1]">
              <p>Could not load embedded video.</p>
              <a
                href={`https://www.youtube.com/results?search_query=${encodeURIComponent(
                  `${exercise.name} proper form`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[#F59E0B] font-medium hover:underline"
              >
                Open on YouTube
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          ) : video.videoId ? (
            <div className="space-y-2">
              <div className="aspect-video w-full overflow-hidden rounded bg-black">
                <iframe
                  src={`https://www.youtube.com/embed/${video.videoId}?rel=0`}
                  title={video.title || exercise.name}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#9296A1] px-1">
                <span>{video.channelTitle || video.source}</span>
                <a
                  href={video.searchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[#EDEDEF]"
                >
                  More videos <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          ) : (
            <div className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#EDEDEF]">
                  <Play className="h-3.5 w-3.5 text-[#F59E0B]" />
                  <span>Embedded video unavailable offline</span>
                </div>
                <p className="text-xs text-[#9296A1]">{video.source}</p>
              </div>
              <a
                href={video.searchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md bg-[#F59E0B] text-[#0B0C0E] px-3.5 py-2 text-xs font-semibold shrink-0"
              >
                Search YouTube
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          )}
        </div>

        {/* Form Cues & Common Mistakes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-md bg-[#1C1F26] p-3.5 space-y-2">
            <h4 className="text-xs font-mono uppercase tracking-wider text-[#22C55E] flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Form Cues
            </h4>
            <ul className="space-y-1.5 text-xs text-[#EDEDEF] list-disc list-inside">
              {exercise.formCues.map((cue, idx) => (
                <li key={idx}>{cue}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-md bg-[#1C1F26] p-3.5 space-y-2">
            <h4 className="text-xs font-mono uppercase tracking-wider text-[#F59E0B] flex items-center gap-1.5">
              <AlertCircle className="h-3.5 w-3.5" />
              Common Mistakes
            </h4>
            <ul className="space-y-1.5 text-xs text-[#EDEDEF] list-disc list-inside">
              {exercise.commonMistakes.map((m, idx) => (
                <li key={idx}>{m}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
