import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy — Forma",
  description:
    "How Forma stores data locally, handles optional Google Sign-In cloud sync, third-party APIs, and data deletion.",
  alternates: { canonical: "/legal/privacy" },
  openGraph: {
    title: "Privacy Policy — Forma",
    description:
      "How Forma stores data locally, handles optional Google Sign-In cloud sync, third-party APIs, and data deletion.",
    url: "https://forma-gym-planner.vercel.app/legal/privacy",
  },
};

export default function PrivacyPolicyPage() {
  return (
    <article className="mx-auto max-w-3xl rounded-lg border border-[#252830] bg-[#15171B] space-y-6 p-6 sm:p-8">
      <header className="border-b border-[#252830] pb-4 space-y-1">
        <p className="text-xs font-mono uppercase tracking-widest text-[var(--terracotta)]">
          Legal
        </p>
        <h1 className="font-display text-3xl font-semibold">Privacy Policy</h1>
        <p className="text-xs text-[var(--muted)]">
          Last updated: December 12, 2026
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
          When you look up exercise videos, scan barcodes, browse external
          exercise references, or search food nutrition details, Forma first
          searches the locally cached open-data food index (and caches it in
          your browser for offline use). When querying external services (Open
          Food Facts, USDA FoodData Central, YouTube Data API v3, wger.de),
          Forma sends only the food name, barcode, or exercise query (or no
          personal query at all for wger.de)—never your personal biometrics or
          account details. Custom foods, custom recipes, and any optional
          &ldquo;suggest for the database&rdquo; flags you create remain stored
          in your browser unless you export them.
        </p>
      </section>

      <section className="space-y-2 text-sm text-[var(--ink)] leading-relaxed">
        <h2 className="font-display text-lg font-semibold">
          4. Check-Ins, Progress Photos, Logs &amp; AI Services
        </h2>
        <p className="text-[var(--muted)]">
          Daily readiness check-ins, body measurements, and optional progress
          photos are stored privately on your device by default and can be
          deleted individually at any time. When you scan a meal photo or ask
          Forma Coach a question, only the compressed photo or your chat prompt
          and plan summary are sent to our server-side route for the configured
          AI service; uploaded meal photos are discarded immediately after
          analysis unless you opt in to local retention. Your confirmed meal and
          workout logs are stored in your browser (and synced to your private
          account storage only if you sign in with Google and cloud sync is
          enabled).
        </p>
      </section>

      <section className="space-y-2 text-sm text-[var(--ink)] leading-relaxed">
        <h2 className="font-display text-lg font-semibold">
          5. Your Controls, Export &amp; Data Deletion
        </h2>
        <p className="text-[var(--muted)]">
          You can export all of your saved profile, gym equipment, workout, and food log data
          as JSON or delete all saved data at any time from{" "}
          <strong className="text-[var(--ink)]">Settings → Data Management</strong>{" "}
          (or <strong className="text-[var(--ink)]">Diet → Tracker Settings &amp; Data</strong>).
          When signed in with Google, deleting all data clears both your local
          browser storage and your private cloud sync backup via{" "}
          <code>DELETE /api/sync</code>.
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
