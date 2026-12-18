import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Use & Medical Disclaimer — Forma",
  description:
    "Educational fitness and nutrition disclaimer, safety guidance, allergy notes, and terms of use for Forma.",
  alternates: { canonical: "/legal/terms" },
  openGraph: {
    title: "Terms of Use & Medical Disclaimer — Forma",
    description:
      "Educational fitness and nutrition disclaimer, safety guidance, allergy notes, and terms of use for Forma.",
    url: "https://forma-gym-planner.vercel.app/legal/terms",
  },
};

export default function TermsPage() {
  return (
    <article className="mx-auto max-w-3xl rounded-lg border border-[#252830] bg-[#15171B] space-y-6 p-6 sm:p-8">
      <header className="border-b border-[#252830] pb-4 space-y-1">
        <p className="text-xs font-mono uppercase tracking-widest text-[var(--terracotta)]">
          Legal
        </p>
        <h1 className="font-display text-3xl font-semibold">
          Terms of Use & Medical Disclaimer
        </h1>
        <p className="text-xs text-[var(--muted)]">
          Last updated: December 10, 2026
        </p>
      </header>

      <section className="space-y-2 text-sm text-[var(--ink)] leading-relaxed">
        <h2 className="font-display text-lg font-semibold">
          1. Not Medical Advice
        </h2>
        <p className="text-[var(--muted)]">
          Forma provides educational workout planning, split comparisons, and
          nutrition estimates derived from published guidelines (WHO, ACSM,
          Mifflin-St Jeor, ISSN, IFCT 2017, USDA FoodData Central, and Open Food
          Facts). Nothing on this website constitutes medical, clinical, or
          dietetic advice, diagnosis, or treatment.
        </p>
      </section>

      <section className="space-y-2 text-sm text-[var(--ink)] leading-relaxed">
        <h2 className="font-display text-lg font-semibold">
          2. Safety & Professional Consultation
        </h2>
        <p className="text-[var(--muted)]">
          Always consult a qualified physician, physical therapist, or
          registered dietitian before beginning a new exercise or nutrition
          regimen—especially if you are under 18, pregnant or nursing, have a
          pre-existing injury, or manage a medical condition. Stop any exercise
          immediately if you experience sharp pain, dizziness, or shortness of
          breath.
        </p>
      </section>

      <section className="space-y-2 text-sm text-[var(--ink)] leading-relaxed">
        <h2 className="font-display text-lg font-semibold">
          3. Allergies & Dietary Restrictions
        </h2>
        <p className="text-[var(--muted)]">
          While Forma filters recipes and meal suggestions according to your
          selected diet type and allergies, always verify packaged ingredient
          labels, cross-contamination risks, and preparation methods before
          consuming any food.
        </p>
      </section>

      <section className="space-y-2 text-sm text-[var(--ink)] leading-relaxed">
        <h2 className="font-display text-lg font-semibold">
          4. Limitation of Liability
        </h2>
        <p className="text-[var(--muted)]">
          Forma is provided &ldquo;as is&rdquo; without warranties of any kind.
          By using this application, you assume full responsibility for your
          training, nutrition choices, and physical safety.
        </p>
      </section>

      <div className="pt-4 border-t border-[var(--border)] flex items-center justify-between text-xs">
        <Link
          href="/legal/privacy"
          className="underline text-[var(--terracotta)]"
        >
          Read Privacy Policy
        </Link>
        <Link href="/" className="underline text-[var(--muted)]">
          Back to Forma
        </Link>
      </div>
    </article>
  );
}
