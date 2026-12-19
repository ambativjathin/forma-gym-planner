"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BookOpen,
  CalendarDays,
  Dumbbell,
  LayoutGrid,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  Utensils,
  X,
} from "lucide-react";
import { fitnessRepo } from "@/lib/storage/repository";
import { enqueueOfflineSync, flushOfflineSync } from "@/lib/storage/offlineSync";
import { detectVisitorState, type VisitorState } from "@/lib/visitorState";
import { useAuthScope } from "./AuthProvider";
import { FormaLogo } from "./FormaLogo";

function GoogleLogo({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

const PRIMARY_NAV = [
  { href: "/", label: "Today", icon: CalendarDays },
  { href: "/workouts", label: "Programs", icon: LayoutGrid },
  { href: "/planner", label: "Planner", icon: Activity },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

const MOBILE_NAV = [
  { href: "/", label: "Today", icon: CalendarDays },
  { href: "/workouts", label: "Programs", icon: LayoutGrid },
  { href: "/diet", label: "Diet", icon: Utensils },
  { href: "/planner", label: "Planner", icon: Activity },
] as const;

const SECONDARY_NAV = [
  { href: "/diet", label: "Diet & Intake", icon: Utensils },
  { href: "/exercises", label: "Exercises", icon: BookOpen },
  { href: "/coach", label: "Coach", icon: MessageSquare },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    userScope,
    isGoogleSignedIn,
    cloudSyncStatus,
    user,
    authNotice,
    clearAuthNotice,
    signInWithGoogle,
    signOutUser,
  } = useAuthScope();

  const [customName, setCustomName] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return fitnessRepo.getProfile(userScope)?.name?.trim() || null;
  });
  const [hasLiveSession, setHasLiveSession] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [visitorState, setVisitorState] = useState<VisitorState>("new");

  useEffect(() => {
    const syncNameAndSession = () => {
      const prof = fitnessRepo.getProfile(userScope);
      setCustomName(prof?.name?.trim() || null);
      setHasLiveSession(Boolean(fitnessRepo.getLiveWorkout(userScope)));
      const nextVisitor = detectVisitorState();
      setVisitorState(nextVisitor);
      document.documentElement.dataset.formaVisitor = nextVisitor;
    };
    const timer = setTimeout(syncNameAndSession, 0);
    window.addEventListener("forma-profile-updated", syncNameAndSession);
    window.addEventListener("forma-storage-updated", syncNameAndSession);
    window.addEventListener("forma-cloud-synced", syncNameAndSession);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("forma-profile-updated", syncNameAndSession);
      window.removeEventListener("forma-storage-updated", syncNameAndSession);
      window.removeEventListener("forma-cloud-synced", syncNameAndSession);
    };
  }, [userScope, pathname]);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Ignore registration errors in unsupported/restricted contexts
      });
    }
    const handleStorageUpdate = () => {
      if (!navigator.onLine && isGoogleSignedIn) {
        enqueueOfflineSync(userScope);
      }
    };
    const handleOnline = () => {
      if (isGoogleSignedIn) {
        void flushOfflineSync(userScope, (s) => fitnessRepo.exportBundle(s));
      }
    };
    window.addEventListener("forma-storage-updated", handleStorageUpdate);
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("forma-storage-updated", handleStorageUpdate);
      window.removeEventListener("online", handleOnline);
    };
  }, [isGoogleSignedIn, userScope]);

  const isLiveWorkout = pathname.startsWith("/workouts/live");
  const hasProfile = visitorState === "returning";
  const ctaLabel =
    visitorState === "partial" ? "Continue your plan" : "Build my plan";
  const displayName = customName || user?.name || "Member";

  const isRouteActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href === "/workouts") {
      return pathname.startsWith("/workouts") && !pathname.startsWith("/workouts/live");
    }
    return pathname.startsWith(href);
  };

  if (isLiveWorkout) {
    return (
      <div className="min-h-screen flex flex-col bg-[#0B0C0E] text-[#EDEDEF]">
        <main className="flex-1 w-full">{children}</main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#0B0C0E] text-[#EDEDEF]">
      {/* Desktop Slim Quiet Sidebar (only for returning users with saved profile/data) */}
      {hasProfile && (
      <aside className="no-print hidden md:flex md:w-56 md:flex-col md:fixed md:inset-y-0 md:left-0 bg-[#0B0C0E] border-r border-[#252830] z-30">
        <div className="h-14 px-4 flex items-center gap-2.5 border-b border-[#252830]">
          <FormaLogo className="h-7 w-7 shrink-0" />
          <span className="font-semibold text-base tracking-[-0.02em] text-[#EDEDEF]">
            Forma
          </span>
        </div>

        <nav
          aria-label="Primary navigation"
          className="flex-1 px-3 py-4 space-y-6 overflow-y-auto"
        >
          <div className="space-y-1">
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              const active = isRouteActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    active
                      ? "bg-[#1C1F26] text-[#EDEDEF] border border-[#252830]"
                      : "text-[#9296A1] hover:text-[#EDEDEF] hover:bg-[#15171B]"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? "text-[#F59E0B]" : "text-[#9296A1]"
                    }`}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>

          <div className="pt-4 border-t border-[#252830] space-y-1">
            <p className="px-3 pb-1 text-[11px] font-medium uppercase tracking-wider text-[#8A8E9B]">
              Tools
            </p>
            {SECONDARY_NAV.map((item) => {
              const Icon = item.icon;
              const active = isRouteActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    active
                      ? "bg-[#1C1F26] text-[#EDEDEF] border border-[#252830]"
                      : "text-[#9296A1] hover:text-[#EDEDEF] hover:bg-[#15171B]"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? "text-[#F59E0B]" : "text-[#9296A1]"
                    }`}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>

        <div className="p-3 border-t border-[#252830] space-y-2">
          {hasLiveSession && (
            <Link
              href="/workouts/live"
              className="flex items-center justify-center gap-2 w-full py-2 px-3 rounded-md bg-[#15171B] border border-[#252830] hover:border-[#323640] text-xs font-medium text-[#EDEDEF] transition-colors"
            >
              <Dumbbell className="h-3.5 w-3.5 text-[#F59E0B]" />
              Resume Session
            </Link>
          )}

          {isGoogleSignedIn ? (
            <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-md bg-[#15171B] border border-[#252830]">
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#EDEDEF] truncate">
                  {displayName}
                </p>
                <p className="text-[11px] font-mono text-[#9296A1]">
                  {cloudSyncStatus === "synced"
                    ? "Synced"
                    : cloudSyncStatus === "syncing"
                    ? "Syncing..."
                    : "Local"}
                </p>
              </div>
              <button
                type="button"
                onClick={signOutUser}
                aria-label="Sign out"
                className="p-1.5 rounded text-[#9296A1] hover:text-[#EDEDEF] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <p className="px-2 text-[11px] text-[#8A8E9B]">
              Guest mode · Local storage
            </p>
          )}
        </div>
      </aside>
      )}

      {/* Main Content Column */}
      <div className={`flex-1 flex flex-col min-w-0 ${hasProfile ? "md:pl-56" : ""}`}>
        {/* Single Top Header (slim visitor header for new users, single DOM Sign-in control for all widths) */}
        <header className="no-print sticky top-0 z-30 h-14 px-4 sm:px-6 flex items-center justify-between bg-[#0B0C0E] border-b border-[#252830]">
          <Link
            href="/"
            className={`flex items-center gap-2 text-[#EDEDEF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B] rounded-sm ${
              hasProfile ? "md:hidden" : ""
            }`}
          >
            <FormaLogo className="h-7 w-7 shrink-0" />
            <span className="font-semibold text-base tracking-[-0.02em]">
              Forma
            </span>
          </Link>

          <div className={`flex items-center gap-2 ${hasProfile ? "md:ml-auto" : ""}`}>
            {!hasProfile && pathname !== "/start" && (
              <Link
                href="/start"
                className="inline-flex items-center px-3 py-1.5 rounded-md bg-[#F59E0B] hover:bg-[#D97706] text-xs font-semibold text-[#0B0C0E] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B]"
              >
                {ctaLabel}
              </Link>
            )}
            {isGoogleSignedIn ? (
              <button
                type="button"
                onClick={signOutUser}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#15171B] border border-[#252830] text-xs font-medium text-[#EDEDEF] cursor-pointer"
              >
                <span className="truncate max-w-[120px]">{displayName}</span>
                <LogOut className="h-3 w-3 text-[#9296A1]" />
              </button>
            ) : (
              <button
                type="button"
                onClick={signInWithGoogle}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#15171B] border border-[#252830] hover:border-[#323640] text-xs font-medium text-[#EDEDEF] cursor-pointer"
              >
                <GoogleLogo className="h-3.5 w-3.5 shrink-0" />
                <span>Sign in with Google</span>
              </button>
            )}
          </div>
        </header>

        {authNotice && (
          <div className="no-print border-b border-[#252830] bg-[#15171B] px-4 py-2.5">
            <div className="mx-auto max-w-5xl flex items-center justify-between gap-3 text-xs text-[#EDEDEF]">
              <span>{authNotice}</span>
              <button
                type="button"
                onClick={clearAuthNotice}
                aria-label="Dismiss notice"
                className="text-[#9296A1] hover:text-[#EDEDEF] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 md:pb-10">
          {children}
        </main>

        <footer className="no-print border-t border-[#252830] bg-[#0B0C0E] pb-20 md:pb-6">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[11px] text-[#8A8E9B]">
            <span>
              Educational fitness &amp; nutrition planner — not medical advice.
            </span>
            <div className="flex flex-wrap items-center gap-4">
              <Link href="/legal/privacy" className="hover:text-[#EDEDEF]">
                Privacy
              </Link>
              <Link href="/legal/terms" className="hover:text-[#EDEDEF]">
                Terms
              </Link>
              <Link href="/legal/sources" className="hover:text-[#EDEDEF]">
                Data Sources
              </Link>
            </div>
          </div>
        </footer>
      </div>

      {/* Mobile "More" Drawer (only for returning users) */}
      {hasProfile && mobileMoreOpen && (
        <div
          className="no-print md:hidden fixed inset-0 z-50 bg-black/60 flex items-end"
          role="dialog"
          aria-modal="true"
          aria-label="More navigation links"
          onClick={() => setMobileMoreOpen(false)}
        >
          <div
            className="w-full rounded-t-xl border-t border-[#252830] bg-[#15171B] p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] space-y-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-[#252830]">
              <span className="text-xs font-mono uppercase tracking-wider text-[#9296A1]">
                More Tools
              </span>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                aria-label="Close menu"
                className="p-1 text-[#9296A1] hover:text-[#EDEDEF] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <Link
              href="/exercises"
              onClick={() => setMobileMoreOpen(false)}
              className="flex items-center gap-3 px-3 py-2.5 rounded-md bg-[#1C1F26] text-sm font-medium text-[#EDEDEF]"
            >
              <BookOpen className="h-4 w-4 text-[#F59E0B]" />
              Exercises
            </Link>
            <Link
              href="/coach"
              onClick={() => setMobileMoreOpen(false)}
              className="flex items-center gap-3 px-3 py-2.5 rounded-md bg-[#1C1F26] text-sm font-medium text-[#EDEDEF]"
            >
              <MessageSquare className="h-4 w-4 text-[#F59E0B]" />
              Coach
            </Link>
            <Link
              href="/settings"
              onClick={() => setMobileMoreOpen(false)}
              className="flex items-center gap-3 px-3 py-2.5 rounded-md bg-[#1C1F26] text-sm font-medium text-[#EDEDEF]"
            >
              <Settings className="h-4 w-4 text-[#9296A1]" />
              Settings
            </Link>
            {hasLiveSession && (
              <Link
                href="/workouts/live"
                onClick={() => setMobileMoreOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-md border border-[#F59E0B]/40 bg-[#F59E0B]/10 text-sm font-medium text-[#EDEDEF]"
              >
                <Dumbbell className="h-4 w-4 text-[#F59E0B]" />
                Resume Session
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Mobile 5-Item Bottom Tab Bar (only for returning users) */}
      {hasProfile && (
      <nav
        aria-label="Mobile navigation"
        className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#0B0C0E] border-t border-[#252830] grid grid-cols-5 h-16 pb-[env(safe-area-inset-bottom,0px)]"
      >
        {MOBILE_NAV.map((item) => {
          const Icon = item.icon;
          const active = isRouteActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                active ? "text-[#F59E0B]" : "text-[#9296A1]"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMoreOpen((v) => !v)}
          aria-expanded={mobileMoreOpen}
          aria-label="More tools"
          className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors cursor-pointer ${
            mobileMoreOpen ||
            isRouteActive("/exercises") ||
            isRouteActive("/coach") ||
            isRouteActive("/settings")
              ? "text-[#F59E0B]"
              : "text-[#9296A1]"
          }`}
        >
          <Menu className="h-4 w-4" />
          <span>More</span>
        </button>
      </nav>
      )}
    </div>
  );
}
