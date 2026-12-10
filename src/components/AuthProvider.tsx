"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { SessionProvider, signIn, signOut, useSession } from "next-auth/react";

interface AuthScopeContextValue {
  userScope: string;
  isGoogleSignedIn: boolean;
  isGuest: boolean;
  isLoading: boolean;
  googleConfigured: boolean;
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
        "Google OAuth is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to .env.local and restart the server, or continue as Guest."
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
      ? `google_${(sessionUser?.id || sessionUser?.email || "user").replace(/[^a-zA-Z0-9_-]/g, "_")}`
      : "guest";

    return {
      userScope: scopeKey,
      isGoogleSignedIn,
      isGuest: !isGoogleSignedIn && guestActive,
      isLoading: status === "loading",
      googleConfigured,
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
    authNotice,
    signInWithGoogle,
    continueAsGuest,
    signOutUser,
  ]);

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
