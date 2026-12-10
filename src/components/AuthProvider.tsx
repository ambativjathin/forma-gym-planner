"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { SessionProvider, signIn, signOut, useSession } from "next-auth/react";
import { fitnessRepo, type AccountBundle } from "@/lib/storage/repository";

interface AuthScopeContextValue {
  userScope: string;
  isGoogleSignedIn: boolean;
  isGuest: boolean;
  isLoading: boolean;
  googleConfigured: boolean;
  cloudSyncStatus: "local" | "syncing" | "synced";
  authNotice: string | null;
  clearAuthNotice: () => void;
  user: {
    id?: string;
    name?: string | null;
    email?: string | null;
    image?: string | null;
  } | null;
  signInWithGoogle: () => Promise<void>;
  continueAsGuest: () => void;
  signOutUser: () => Promise<void>;
}

const AuthScopeContext = createContext<AuthScopeContextValue | null>(null);

function AuthScopeInner({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession();
  const [googleConfigured, setGoogleConfigured] = useState(false);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<
    "local" | "syncing" | "synced"
  >("local");
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [guestActive, setGuestActive] = useState(true);

  useEffect(() => {
    let mounted = true;
    fetch("/api/auth/status")
      .then((res) => res.json())
      .then((data: { googleConfigured?: boolean }) => {
        if (mounted) setGoogleConfigured(Boolean(data.googleConfigured));
      })
      .catch(() => {
        if (mounted) setGoogleConfigured(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthNotice(null);
    if (!googleConfigured) {
      setAuthNotice(
        "Google Sign-In is unavailable in this preview. Continue in Guest mode—your data is saved on this device."
      );
      return;
    }
    await signIn("google");
  }, [googleConfigured]);

  const continueAsGuest = useCallback(() => {
    setAuthNotice(null);
    setGuestActive(true);
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthNotice(null);
    if (session?.user) {
      await signOut({ redirect: false });
    }
    setGuestActive(true);
  }, [session]);

  const value = useMemo<AuthScopeContextValue>(() => {
    const sessionUser = session?.user as
      | {
          id?: string;
          name?: string | null;
          email?: string | null;
          image?: string | null;
        }
      | undefined;

    const isGoogleSignedIn = Boolean(sessionUser?.email || sessionUser?.id);
    const scopeKey = isGoogleSignedIn
      ? `google_${(sessionUser?.email || sessionUser?.id || "user").toLowerCase().replace(/[^a-zA-Z0-9_-]/g, "_")}`
      : "guest";

    return {
      userScope: scopeKey,
      isGoogleSignedIn,
      isGuest: !isGoogleSignedIn && guestActive,
      isLoading: status === "loading",
      googleConfigured,
      cloudSyncStatus,
      authNotice,
      clearAuthNotice: () => setAuthNotice(null),
      user: sessionUser ?? null,
      signInWithGoogle,
      continueAsGuest,
      signOutUser,
    };
  }, [
    session,
    status,
    guestActive,
    googleConfigured,
    cloudSyncStatus,
    authNotice,
    signInWithGoogle,
    continueAsGuest,
    signOutUser,
  ]);

  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const syncedScopeRef = useRef<string | null>(null);

  // Pull cloud account data on Google sign-in, and push local changes automatically
  useEffect(() => {
    if (!value.isGoogleSignedIn) {
      syncedScopeRef.current = null;
      setCloudSyncStatus("local");
      return;
    }
    const scope = value.userScope;
    let active = true;

    if (syncedScopeRef.current !== scope) {
      syncedScopeRef.current = scope;
      setCloudSyncStatus("syncing");
      fetch("/api/sync", { cache: "no-store" })
        .then((r) => r.json())
        .then((res: { cloudSyncEnabled?: boolean; data?: Partial<AccountBundle> | null }) => {
          if (!active) return;
          if (!res.cloudSyncEnabled) {
            setCloudSyncStatus("local");
            return;
          }
          const localProfile = fitnessRepo.getProfile(scope);
          const cloudProfile = res.data?.profile;
          const localUpdated = localProfile?.updatedAt
            ? Date.parse(localProfile.updatedAt)
            : 0;
          const cloudUpdated = cloudProfile?.updatedAt
            ? Date.parse(cloudProfile.updatedAt)
            : 0;

          if (res.data && (!localProfile?.onboardingCompleted || cloudUpdated > localUpdated)) {
            fitnessRepo.importBundle(scope, res.data);
            window.dispatchEvent(new Event("forma-profile-updated"));
            window.dispatchEvent(new Event("forma-cloud-synced"));
            setCloudSyncStatus("synced");
          } else if (localProfile?.onboardingCompleted && (!res.data || localUpdated >= cloudUpdated)) {
            fetch("/api/sync", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(fitnessRepo.exportBundle(scope)),
            })
              .then((r) => r.json())
              .then((d: { saved?: boolean }) => {
                if (active) setCloudSyncStatus(d.saved ? "synced" : "local");
              })
              .catch(() => {
                if (active) setCloudSyncStatus("local");
              });
          } else {
            // Neither cloud nor google scope has a profile yet — transfer guest data if present
            const guestProfile = fitnessRepo.getProfile("guest");
            if (guestProfile?.onboardingCompleted) {
              const guestBundle = fitnessRepo.exportBundle("guest");
              fitnessRepo.importBundle(scope, guestBundle);
              window.dispatchEvent(new Event("forma-profile-updated"));
              window.dispatchEvent(new Event("forma-cloud-synced"));
              fetch("/api/sync", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(fitnessRepo.exportBundle(scope)),
              }).catch(() => {});
            }
            setCloudSyncStatus("synced");
          }
        })
        .catch(() => {
          if (active) setCloudSyncStatus("local");
        });
    }

    const handleStorageUpdate = (ev: Event) => {
      const detail = (ev as CustomEvent<{ userScope?: string }>).detail;
      if (detail?.userScope !== scope) return;
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      setCloudSyncStatus("syncing");
      syncTimerRef.current = setTimeout(() => {
        fetch("/api/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(fitnessRepo.exportBundle(scope)),
        })
          .then((r) => r.json())
          .then((d: { saved?: boolean }) => {
            if (active) setCloudSyncStatus(d.saved ? "synced" : "local");
          })
          .catch(() => {
            if (active) setCloudSyncStatus("local");
          });
      }, 150);
    };

    window.addEventListener("forma-storage-updated", handleStorageUpdate);
    return () => {
      active = false;
      window.removeEventListener("forma-storage-updated", handleStorageUpdate);
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    };
  }, [value.isGoogleSignedIn, value.userScope]);

  return (
    <AuthScopeContext.Provider value={value}>
      {children}
    </AuthScopeContext.Provider>
  );
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <AuthScopeInner>{children}</AuthScopeInner>
    </SessionProvider>
  );
}

export function useAuthScope(): AuthScopeContextValue {
  const ctx = useContext(AuthScopeContext);
  if (!ctx) {
    throw new Error("useAuthScope must be used within AuthProvider");
  }
  return ctx;
}
