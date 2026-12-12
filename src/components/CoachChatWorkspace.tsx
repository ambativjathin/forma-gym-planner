"use client";

import React, { useEffect, useState } from "react";
import { Check, Loader2, MessageSquare, Send, ShieldAlert, X } from "lucide-react";
import { fitnessRepo } from "@/lib/storage/repository";
import { aggregateDailyIntake } from "@/lib/nutrition/intakeTracker";
import { getTodayLocalIso } from "./DailyIntakeMeter";
import { useAuthScope } from "./AuthProvider";

interface ProposedAction {
  type: "lighten_next_session" | "update_training_days";
  summary: string;
  payload: { trainingDaysPerWeek?: number; deloadPercent?: number };
}

interface ChatMessage {
  id: string;
  role: "user" | "coach";
  text: string;
  proposedAction?: ProposedAction | null;
  actionApplied?: boolean;
}

const QUICK_PROMPTS = [
  "Review my current split and weekly training days.",
  "How should I adjust today's workout based on my readiness?",
  "Am I getting enough protein from today's logged meals?",
  "I feel sharp knee pain when squatting — what should I do?",
];

export function CoachChatWorkspace() {
  const { userScope } = useAuthScope();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "coach",
      text: "Hi, I'm Forma Coach. I can see your active plan, recent lifts, readiness check-in, and today's food logs. Any plan changes require your confirmation before saving.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [contextSummary, setContextSummary] = useState<Record<string, unknown>>({});

  useEffect(() => {
    const profile = fitnessRepo.getProfile(userScope);
    const sessions = fitnessRepo.getSessions(userScope);
    const lifts = fitnessRepo.getLiftLogs(userScope).slice(-5);
    const checkIns = fitnessRepo.getCheckIns(userScope);
    const todayIso = getTodayLocalIso();
    const todayCheckIn = checkIns.find((c) => c.date === todayIso);
    const intake = aggregateDailyIntake(
      fitnessRepo.getFoodLogs(userScope),
      todayIso
    );

    setContextSummary({
      goal: profile?.goal ?? "general_fitness",
      age: profile?.age ?? null,
      dietType: profile?.dietType ?? null,
      trainingDaysPerWeek: profile?.trainingDaysPerWeek ?? null,
      sessionsCount: sessions.length,
      recentLifts: lifts.map((l) => `${l.exerciseName}: ${l.weightKg}kg x ${l.reps}`),
      readiness: todayCheckIn?.readinessScore ?? null,
      todayCalories: intake.totals.calories,
      todayProteinG: intake.totals.proteinG,
    });
  }, [userScope]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;
    setError(null);
    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: "user",
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed, context: contextSummary }),
      });
      const json = (await res.json()) as {
        reply?: string;
        error?: string;
        proposedAction?: ProposedAction | null;
      };
      if (!res.ok || json.error) {
        setError(json.error || "Could not reach Coach right now.");
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `c_${Date.now()}`,
            role: "coach",
            text: json.reply || "How else can I help with your plan?",
            proposedAction: json.proposedAction ?? null,
          },
        ]);
      }
    } catch {
      setError("Network error contacting Coach.");
    } finally {
      setLoading(false);
    }
  };

  const confirmAction = (msgId: string, action: ProposedAction) => {
    if (action.type === "lighten_next_session") {
      const sessions = fitnessRepo.getSessions(userScope);
      if (sessions.length > 0) {
        const pct = (action.payload.deloadPercent ?? 15) / 100;
        const first = sessions[0];
        const lightened = {
          ...first,
          exercises: first.exercises.map((ex) => ({
            ...ex,
            weightKg: ex.weightKg
              ? Math.max(2.5, Math.round((ex.weightKg * (1 - pct)) / 2.5) * 2.5)
              : ex.weightKg,
            sets: Math.max(2, ex.sets - 1),
          })),
          updatedAt: new Date().toISOString(),
        };
        fitnessRepo.saveSessions(userScope, [lightened, ...sessions.slice(1)]);
      }
    } else if (
      action.type === "update_training_days" &&
      action.payload.trainingDaysPerWeek
    ) {
      const prof = fitnessRepo.getProfile(userScope);
      if (prof) {
        fitnessRepo.saveProfile(userScope, {
          ...prof,
          trainingDaysPerWeek: Math.max(
            1,
            Math.min(6, Math.round(action.payload.trainingDaysPerWeek))
          ),
        });
      }
    }

    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId ? { ...m, actionApplied: true } : m
      )
    );
  };

  const dismissAction = (msgId: string) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId ? { ...m, proposedAction: null } : m
      )
    );
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <section className="border-b-[3px] border-[var(--border)] pb-4 space-y-1.5">
        <span className="inline-block px-2 py-0.5 text-[11px] font-mono font-bold uppercase tracking-wider bg-[var(--dusty-blue)] text-[#141414] rounded-[2px]">
          Server-Side AI Assistant
        </span>
        <h1 className="font-display text-3xl font-bold">Forma Coach Chat</h1>
        <p className="text-xs text-[var(--muted)] flex items-center gap-1.5">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
          Educational planning assistant only — does not diagnose or treat injuries or medical conditions.
        </p>
      </section>

      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => sendMessage(q)}
            className="nb-btn bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-left"
          >
            {q}
          </button>
        ))}
      </div>

      <section className="nb-card bg-[var(--surface)] p-4 sm:p-5 space-y-4">
        <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`border-[2px] border-[var(--border)] p-3 text-sm space-y-2 ${
                m.role === "user"
                  ? "bg-[var(--mustard)]/25 ml-6"
                  : "bg-[var(--bg)] mr-6"
              }`}
            >
              <p className="text-[10px] font-mono font-bold uppercase text-[var(--muted)] flex items-center gap-1">
                <MessageSquare className="h-3 w-3" />
                {m.role === "user" ? "You" : "Forma Coach"}
              </p>
              <p className="leading-relaxed whitespace-pre-wrap">{m.text}</p>

              {m.proposedAction && !m.actionApplied && (
                <div className="border-t border-[var(--border)] pt-2 space-y-2 text-xs">
                  <p className="font-bold">
                    Proposed Plan Change: {m.proposedAction.summary}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => confirmAction(m.id, m.proposedAction!)}
                      className="nb-btn inline-flex items-center gap-1 bg-[var(--olive)] text-[#141414] px-3 py-1 font-bold"
                    >
                      <Check className="h-3.5 w-3.5" /> Confirm &amp; Apply Change
                    </button>
                    <button
                      type="button"
                      onClick={() => dismissAction(m.id)}
                      className="nb-btn inline-flex items-center gap-1 bg-[var(--surface)] px-3 py-1 font-bold"
                    >
                      <X className="h-3.5 w-3.5" /> Dismiss
                    </button>
                  </div>
                </div>
              )}

              {m.actionApplied && (
                <p className="text-xs font-mono font-bold text-[var(--olive)]">
                  Confirmed and saved to your plan.
                </p>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
              <Loader2 className="h-4 w-4 animate-spin" /> Thinking...
            </div>
          )}
        </div>

        {error && (
          <p className="text-xs font-medium text-[var(--terracotta)]">{error}</p>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="flex gap-2 border-t-[2px] border-[var(--border)] pt-3"
        >
          <input
            type="text"
            maxLength={600}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about your split, progression, readiness, or diet..."
            aria-label="Message Forma Coach"
            className="nb-input flex-1 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="nb-btn bg-[var(--terracotta)] text-[#141414] px-4 py-2 text-sm font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            Send
          </button>
        </form>
      </section>
    </div>
  );
}
