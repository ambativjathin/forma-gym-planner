"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  Dumbbell,
  LogOut,
  Menu,
  ShieldAlert,
  User,
  Utensils,
  X,
} from "lucide-react";
import { fitnessRepo } from "@/lib/storage/repository";
import { useAuthScope } from "./AuthProvider";

function GoogleLogo({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
    >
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

const NAV_ITEMS = [
  { href: "/", label: "Profile", icon: User },
  { href: "/workouts", label: "Workouts", icon: Dumbbell },
  { href: "/planner", label: "Planner", icon: CalendarDays },
  { href: "/diet", label: "Diet", icon: Utensils },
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [customName, setCustomName] = useState<string | null>(null);

  useEffect(() => {
    const syncName = () => {
      const prof = fitnessRepo.getProfile(userScope);
      setCustomName(prof?.name?.trim() || null);
    };
    syncName();
    window.addEventListener("forma-profile-updated", syncName);
    return () => window.removeEventListener("forma-profile-updated", syncName);
  }, [userScope]);

  const displayName = customName || user?.name || "Member";

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--ink)]">
      <header className="no-print sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg)]/95 backdrop-blur-none">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-[var(--ink)] hover:opacity-80 transition-opacity"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--terracotta)]">
              <Dumbbell className="h-4 w-4" />
            </span>
            <span className="font-display text-lg font-semibold tracking-tight">
              Forma
            </span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-1"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-md text-sm font-medium transition-colors ${
                    active
                      ? "bg-[var(--ink)] text-[var(--bg)]"
                      : "text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-alt)]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {isGoogleSignedIn ? (
              <div className="hidden sm:flex items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5">
                <span className="text-xs font-medium truncate max-w-[140px]">
                  {displayName}
                </span>
                <button
                  type="button"
                  onClick={signOutUser}
                  aria-label="Sign out"
                  className="text-[var(--muted)] hover:text-[var(--terracotta)] transition-colors cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={signInWithGoogle}
                className="hidden sm:inline-flex items-center gap-2 whitespace-nowrap rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink)] hover:border-[var(--ink)] transition-colors cursor-pointer"
              >
                <GoogleLogo className="h-3.5 w-3.5" />
                Sign in with Google
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle menu"
              className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-md text-sm font-medium ${
                      active
                        ? "bg-[var(--ink)] text-[var(--bg)]"
                        : "bg-[var(--bg)] text-[var(--ink)] border border-[var(--border)]"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
            <div className="pt-1 border-t border-[var(--border)] flex items-center justify-between">
              {isGoogleSignedIn ? (
                <>
                  <span className="text-xs text-[var(--muted)] truncate">
                    Signed in as {displayName}
                  </span>
                  <button
                    type="button"
                    onClick={signOutUser}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--terracotta)]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign out
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={signInWithGoogle}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs font-medium"
                >
                  <GoogleLogo className="h-3.5 w-3.5" />
                  Sign in with Google
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {authNotice && (
        <div className="no-print border-b border-[var(--border)] bg-[var(--surface-alt)] px-4 py-2.5">
          <div className="mx-auto max-w-6xl flex items-center justify-between gap-3 text-xs text-[var(--ink)]">
            <span>{authNotice}</span>
            <button
              type="button"
              onClick={clearAuthNotice}
              aria-label="Dismiss notice"
              className="text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-8">
        {children}
      </main>

      <footer className="no-print border-t border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[var(--muted)]">
          <div className="flex items-start sm:items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--terracotta)] mt-0.5 sm:mt-0" />
            <span>
              <strong>Not medical advice.</strong> Training and nutrition
              estimates are educational tools based on published guidelines
              (WHO, ACSM, Mifflin-St Jeor). Consult a qualified clinician before
              starting a new program, especially if under 18, pregnant, or
              managing a medical condition.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono shrink-0">
            <Link href="/legal/privacy" className="underline hover:text-[var(--ink)]">
              Privacy Policy
            </Link>
            <Link href="/legal/terms" className="underline hover:text-[var(--ink)]">
              Terms & Disclaimer
            </Link>
            <span>
              {isGoogleSignedIn
                ? cloudSyncStatus === "synced"
                  ? "Cloud Synced"
                  : cloudSyncStatus === "syncing"
                  ? "Syncing..."
                  : "Google Local Scope"
                : "Guest Local Scope"}
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
