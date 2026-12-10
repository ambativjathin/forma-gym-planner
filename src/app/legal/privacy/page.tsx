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
          Forma stores your onboarding profile, workout sessions, weekly
          schedules, planner entries, body weight logs, lift logs, and meal
          plans directly in your browser&apos;s <code>localStorage</code>. We do
          not sell, rent, or transmit your personal fitness or nutrition logs to
          third-party data brokers.
        </p>
      </section>

      <section className="space-y-2 text-sm text-[var(--ink)] leading-relaxed">
        <h2 className="font-display text-lg font-semibold">
          2. Google Sign-In (Optional)
        </h2>
        <p className="text-[var(--muted)]">
          If you choose to sign in with Google, Forma uses NextAuth.js OAuth 2.0
          solely to obtain a session identifier (and optional name/email) to
          namespace your local browser storage. You may also use the application
          in Guest mode without signing in, and you can set any custom Display
          Name in your profile.
        </p>
      </section>

      <section className="space-y-2 text-sm text-[var(--ink)] leading-relaxed">
        <h2 className="font-display text-lg font-semibold">
          3. Third-Party API Requests
        </h2>
        <p className="text-[var(--muted)]">
          When you request exercise metadata, demonstration videos, or food
          nutrition cross-references, our server-side API routes query public
          services such as wger.de, YouTube Data API v3, USDA FoodData Central,
          and Open Food Facts using only the exercise or food search query—never
          your personal biometrics or account details.
        </p>
      </section>

      <section className="space-y-2 text-sm text-[var(--ink)] leading-relaxed">
        <h2 className="font-display text-lg font-semibold">
          4. Your Controls & Data Deletion
        </h2>
        <p className="text-[var(--muted)]">
          Because your profile and logs are stored in your browser, you can
          edit or clear them at any time via your browser&apos;s site data
          settings or by signing out.
        </p>
      </section>

      <footer className="pt-4 border-t border-[var(--border)] flex items-center justify-between text-xs">
        <Link href="/legal/terms" className="underline text-[var(--terracotta)]">
          Read Terms of Use & Medical Disclaimer
        </Link>
        <Link href="/" className="underline text-[var(--muted)]">
          Back to Forma
        </Link>
      </footer>
    </article>
  );
}
