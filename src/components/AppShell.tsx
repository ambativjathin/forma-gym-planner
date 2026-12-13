"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  CalendarDays,
  Camera,
  Dumbbell,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  ShieldAlert,
  Sun,
  User,
  Utensils,
  X,
} from "lucide-react";
import { fitnessRepo } from "@/lib/storage/repository";
import { enqueueOfflineSync, flushOfflineSync } from "@/lib/storage/offlineSync";
import { useAuthScope } from "./AuthProvider";
import { FormaLogo } from "./FormaLogo";
import { MagnificationDock, type DockItemData } from "./MagnificationDock";
import { useTheme } from "./ThemeProvider";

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

const HEADER_NAV_ITEMS = [
  { href: "/exercises", label: "Exercise Library", icon: BookOpen },
  { href: "/coach", label: "Coach Chat", icon: MessageSquare },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const {
    userScope,
    isGoogleSignedIn,
    googleConfigured,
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

  const displayName = customName || user?.name || "Member";

  const dockItems: DockItemData[] = [
    ...NAV_ITEMS.map((item) => {
      const Icon = item.icon;
      const active =
        item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
      return {
        icon: <Icon className="h-5 w-5" />,
        label: item.label,
        ariaLabel: `Go to ${item.label}`,
        active,
        onClick: () => router.push(item.href),
      };
    }),
    {
      icon: <Camera className="h-5 w-5" />,
      label: "Log Food",
      ariaLabel: "Quick add or scan food",
      active: false,
      onClick: () => {
        if (pathname.startsWith("/diet")) {
          window.dispatchEvent(new CustomEvent("forma-open-food-logger"));
        } else {
          router.push("/diet?log=1#intake-meter");
        }
      },
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--ink)]">
      <header className="no-print sticky top-0 z-40 border-b-[3px] border-[var(--border)] bg-[var(--bg)]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-[var(--ink)] hover:opacity-85 transition-opacity"
          >
            <FormaLogo className="h-9 w-9 shrink-0" />
            <span className="font-display text-xl font-bold tracking-tight">
              Forma
            </span>
          </Link>

          <nav
            aria-label="Main navigation"
            className="hidden md:flex items-center gap-2"
          >
            {HEADER_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`nb-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold ${
                    active
                      ? "bg-[var(--mustard)] text-[#141414]"
                      : "bg-[var(--surface)] text-[var(--ink)]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
              className="nb-btn inline-flex h-9 w-9 items-center justify-center bg-[var(--surface)] text-[var(--ink)] cursor-pointer"
            >
              {theme === "light" ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4" />
              )}
            </button>

            {isGoogleSignedIn ? (
              <div className="nb-btn flex items-center gap-2 bg-[var(--mustard)] text-[#141414] px-2.5 py-1.5">
                <span className="text-xs font-bold truncate max-w-[96px] sm:max-w-[140px]">
                  {displayName}
                </span>
                <button
                  type="button"
                  onClick={signOutUser}
                  aria-label="Sign out"
                  className="hover:opacity-70 transition-opacity cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : googleConfigured ? (
              <button
                type="button"
                onClick={signInWithGoogle}
                className="nb-btn inline-flex items-center gap-1.5 sm:gap-2 whitespace-nowrap bg-[var(--surface)] px-2.5 sm:px-3 py-1.5 text-xs font-bold text-[var(--ink)] cursor-pointer"
              >
                <GoogleLogo className="h-3.5 w-3.5 shrink-0" />
                <span>Sign in with Google</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle menu"
              className="nb-btn md:hidden inline-flex h-9 w-9 items-center justify-center bg-[var(--surface)] text-[var(--ink)] cursor-pointer"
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
              {[...NAV_ITEMS, ...HEADER_NAV_ITEMS].map((item) => {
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

      <footer className="no-print border-t-[3px] border-[var(--border)] bg-[var(--surface)] pb-32">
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
          <div className="flex flex-wrap items-center gap-3 font-mono min-w-0">
            <Link href="/legal/privacy" className="underline hover:text-[var(--ink)]">
              Privacy Policy
            </Link>
            <Link href="/legal/terms" className="underline hover:text-[var(--ink)]">
              Terms & Disclaimer
            </Link>
            <Link href="/legal/sources" className="underline hover:text-[var(--ink)]">
              Data Sources
            </Link>
            <span>
              Exercise metadata &amp; instructions (MIT):{" "}
              <a
                href="https://github.com/hasaneyldrm/exercises-dataset"
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-[var(--ink)]"
              >
                exercises-dataset
              </a>{" "}
              (media excluded)
            </span>
            {isGoogleSignedIn && (
              <span>
                {cloudSyncStatus === "synced"
                  ? "Cloud synced"
                  : cloudSyncStatus === "syncing"
                  ? "Syncing..."
                  : "Signed in: saved on this device"}
              </span>
            )}
          </div>
        </div>
      </footer>

      <div className="no-print forma-dock-wrap fixed left-1/2 -translate-x-1/2 z-40 pointer-events-auto">
        <MagnificationDock
          items={dockItems}
          panelHeight={60}
          baseItemSize={44}
          magnification={62}
          distance={150}
        />
      </div>
    </div>
  );
}
