"use client";

import { useEffect, useState } from "react";
import { detectVisitorState } from "@/lib/visitorState";
import { TodayDashboard } from "./TodayDashboard";

/**
 * Renders TodayDashboard ONLY for returning users with a completed profile or saved data.
 * Hidden before first paint via CSS (html:not([data-forma-visitor="returning"]) .forma-dashboard-shell)
 * so new visitors never see a dashboard flash or redirect.
 */
export function HomeClientGate() {
  const [isReturning, setIsReturning] = useState(false);

  useEffect(() => {
    const sync = () => {
      const state = detectVisitorState();
      document.documentElement.dataset.formaVisitor = state;
      setIsReturning(state === "returning");
    };
    const timer = setTimeout(sync, 0);
    window.addEventListener("forma-profile-updated", sync);
    window.addEventListener("forma-storage-updated", sync);
    window.addEventListener("forma-cloud-synced", sync);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("forma-profile-updated", sync);
      window.removeEventListener("forma-storage-updated", sync);
      window.removeEventListener("forma-cloud-synced", sync);
    };
  }, []);

  return (
    <div className="forma-dashboard-shell">
      {isReturning ? <TodayDashboard /> : null}
    </div>
  );
}
