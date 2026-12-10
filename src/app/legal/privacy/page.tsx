import Link from "next/link";

export default function PrivacyPolicyPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-6 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
      <header className="border-b border-[var(--border)] pb-4 space-y-1">
        <p className="text-xs font-mono uppercase tracking-widest text-[var(--terracotta)]">
          Legal
        </p>
        <h1 className="font-display text-3xl font-semibold">Privacy Policy</h1>
        <p className="text-xs text-[var(--muted)]">
          Last updated: December 10, 2026
        </p>
      </header>

      <section className="space-y-2 text-sm text-[var(--ink)] leading-relaxed">
        <h2 className="font-display text-lg font-semibold">
          1. Data Storage & Local-First Design
        </h2>
        <p className="text-[var(--muted)]">
          Forma stores your profile, workout sessions, schedules, planner
          entries, body weight logs, lift logs, and meal plans directly in your
          browser. We do not sell, rent, or transmit your personal fitness or
          nutrition logs to third-party data brokers.
        </p>
      </section>

      <section className="space-y-2 text-sm text-[var(--ink)] leading-relaxed">
        <h2 className="font-display text-lg font-semibold">
          2. Google Sign-In (Optional)
        </h2>
        <p className="text-[var(--muted)]">
          If you choose to sign in with Google, Forma uses your session only to
          identify your account and keep your saved plans synced across
          devices. You can also use Guest mode without signing in, and set any
          custom Display Name in your profile.
        </p>
      </section>

      <section className="space-y-2 text-sm text-[var(--ink)] leading-relaxed">
        <h2 className="font-display text-lg font-semibold">
          3. Third-Party API Requests
        </h2>
        <p className="text-[var(--muted)]">
          When you look up exercise videos or food nutrition details, Forma
          queries public nutrition and exercise services using only the
          exercise or food name—never your personal biometrics or account
          details.
        </p>
      </section>

      <section className="space-y-2 text-sm text-[var(--ink)] leading-relaxed">
        <h2 className="font-display text-lg font-semibold">
          4. Your Controls & Data Deletion
        </h2>
        <p className="text-[var(--muted)]">
          You can edit or clear your saved data at any time via your
          browser&apos;s site data settings or by signing out.
        </p>
      </section>

      <div className="pt-4 border-t border-[var(--border)] flex items-center justify-between text-xs">
        <Link href="/legal/terms" className="underline text-[var(--terracotta)]">
          Read Terms of Use & Medical Disclaimer
        </Link>
        <Link href="/" className="underline text-[var(--muted)]">
          Back to Forma
        </Link>
      </div>
    </article>
  );
}
