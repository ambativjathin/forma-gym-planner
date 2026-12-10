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
    setLoading(true);
    setError(false);
    fetch(`/api/videos?exercise=${encodeURIComponent(exercise.name)}`)
      .then((res) => res.json())
      .then((data: VideoResponse) => {
        if (active) {
          setVideo(data);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setError(true);
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [exercise.name]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${exercise.name} demo and form cues`}
    >
      <div className="w-full max-w-2xl rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] pb-3">
          <div>
            <span className="text-xs font-mono uppercase tracking-wider text-[var(--terracotta)]">
              {exercise.primaryMuscle} · {exercise.source}
            </span>
            <h3 className="font-display text-xl font-semibold mt-0.5">
              {exercise.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md border border-[var(--border)] p-1.5 hover:bg-[var(--surface-alt)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Video area */}
        <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-4">
          {loading ? (
            <div className="h-44 flex items-center justify-center text-xs text-[var(--muted)]">
              Looking up coaching video via YouTube Data API...
            </div>
          ) : error || !video ? (
            <div className="space-y-2 text-xs text-[var(--muted)]">
              <p>Could not load video metadata.</p>
              <a
                href={`https://www.youtube.com/results?search_query=${encodeURIComponent(
                  `${exercise.name} proper form`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[var(--terracotta)] font-medium underline"
              >
                Search on YouTube
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          ) : video.videoId ? (
            <div className="space-y-2">
              <div className="aspect-video w-full overflow-hidden rounded">
                <iframe
                  src={`https://www.youtube.com/embed/${video.videoId}`}
                  title={video.title || exercise.name}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              </div>
              <div className="flex items-center justify-between text-xs text-[var(--muted)]">
                <span>
                  {video.channelTitle ? `Channel: ${video.channelTitle}` : ""}
                </span>
                <span className="font-mono">{video.source}</span>
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-medium">
                  <Play className="h-3.5 w-3.5 text-[var(--terracotta)]" />
                  <span>No embedded video returned</span>
                </div>
                <p className="text-xs text-[var(--muted)]">{video.source}</p>
              </div>
              <a
                href={video.searchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md bg-[var(--ink)] text-[var(--bg)] px-3.5 py-2 text-xs font-medium hover:opacity-90 shrink-0"
              >
                Search YouTube Form Guide
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          )}
        </div>

        {/* Form Cues & Common Mistakes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-3.5 space-y-2">
            <h4 className="text-xs font-mono uppercase tracking-wider text-[var(--olive)] flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Form Cues
            </h4>
            <ul className="space-y-1.5 text-xs text-[var(--ink)] list-disc list-inside">
              {exercise.formCues.map((cue, idx) => (
                <li key={idx}>{cue}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-3.5 space-y-2">
            <h4 className="text-xs font-mono uppercase tracking-wider text-[var(--terracotta)] flex items-center gap-1.5">
              <AlertCircle className="h-3.5 w-3.5" />
              Common Mistakes
            </h4>
            <ul className="space-y-1.5 text-xs text-[var(--ink)] list-disc list-inside">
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
