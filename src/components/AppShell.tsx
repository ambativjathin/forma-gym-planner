"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  Dumbbell,
  LogIn,
  LogOut,
  Menu,
  Moon,
  ShieldAlert,
  Sun,
  User,
  Utensils,
  X,
} from "lucide-react";
import { fitnessRepo } from "@/lib/storage/repository";
import { useAuthScope } from "./AuthProvider";
import { useTheme } from "./ThemeProvider";

const NAV_ITEMS = [
  { href: "/", label: "Profile", icon: User },
  { href: "/workouts", label: "Workouts", icon: Dumbbell },
  { href: "/planner", label: "Planner", icon: CalendarDays },
  { href: "/diet", label: "Diet", icon: Utensils },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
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
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-alt)] transition-colors cursor-pointer"
            >
              {theme === "light" ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4" />
              )}
            </button>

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
                <LogIn className="h-3.5 w-3.5 text-[var(--terracotta)]" />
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
                  <LogIn className="h-3.5 w-3.5 text-[var(--terracotta)]" />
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
