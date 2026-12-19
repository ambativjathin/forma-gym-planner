import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Timer,
  Utensils,
} from "lucide-react";
import { getDatasetCounts } from "@/lib/dataCounts";
import { LandingAnimations } from "./LandingAnimations";

export function LandingPage() {
  const { foodsLabel, exercisesLabel } = getDatasetCounts();

  const features = [
    {
      icon: CalendarDays,
      title: "Smart splits",
      description:
        "Tells you whether full body, upper/lower or push/pull/legs suits the days you can train.",
    },
    {
      icon: Timer,
      title: "Live workout mode",
      description:
        "Log sets, weights and rest timers during your session.",
    },
    {
      icon: Utensils,
      title: "Food and Indian dishes",
      description: `Search ${foodsLabel} foods, scan a barcode or meal photo, and track calories, macros and micronutrients.`,
    },
    {
      icon: BookOpen,
      title: "Exercise library",
      description: `${exercisesLabel} exercises with form steps and demo videos.`,
    },
  ];

  const steps = [
    {
      number: "01",
      title: "Tell us your goal, days and diet",
    },
    {
      number: "02",
      title: "Get your weekly plan",
    },
    {
      number: "03",
      title: "Train, log and adjust",
    },
  ];

  return (
    <div className="forma-landing-shell space-y-16 sm:space-y-24 py-4 sm:py-8">
      <LandingAnimations />

      <noscript>
        <div className="rounded-md border border-[#252830] bg-[#15171B] px-4 py-3 text-sm text-[#EDEDEF]">
          You can read everything here and view the{" "}
          <Link href="/share?sample=1" className="underline text-[#F59E0B]">
            sample weekly plan
          </Link>{" "}
          without JavaScript. Enable JavaScript to build your plan, log workouts,
          and save progress on this device.
        </div>
      </noscript>

      {/* Section 1: Hero (always visible before JS runs) */}
      <section className="space-y-10">
        <div className="max-w-2xl space-y-5">
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-[-0.025em] leading-[1.1] text-[#EDEDEF]">
            Training and meals that fit your week.
          </h1>
          <p className="text-base sm:text-lg text-[#9296A1] leading-relaxed">
            Forma builds your gym plan around your days, equipment and goals, and
            a diet around how you eat: veg, non-veg, eggetarian, vegan or Jain.
          </p>
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
            <Link
              href="/start"
              className="inline-flex items-center justify-center gap-2 rounded-md bg-[#F59E0B] hover:bg-[#D97706] px-5 py-3 text-sm font-semibold text-[#0B0C0E] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B]"
            >
              <span className="forma-cta-new">Build my plan</span>
              <span className="forma-cta-partial">Continue your plan</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/share?sample=1"
              className="inline-flex items-center justify-center rounded-md border border-[#252830] bg-[#15171B] hover:border-[#323640] px-5 py-3 text-sm font-medium text-[#EDEDEF] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B]"
            >
              View a sample plan
            </Link>
          </div>
          <p className="text-xs text-[#9296A1]">
            No account needed. Your data stays on this device unless you sign in
            to sync.
          </p>
        </div>

        <figure className="space-y-2.5">
          <div className="overflow-hidden rounded-lg border border-[#252830] bg-[#15171B]">
            <Image
              src="/sample-plan-preview.webp"
              alt="Sample 4-day Upper/Lower weekly workout schedule paired with an illustrative vegetarian meal day"
              width={960}
              height={560}
              priority
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 90vw, 960px"
              className="w-full h-auto block"
            />
          </div>
          <figcaption className="text-xs text-[#8A8E9B]">
            Illustrative sample week showing injury-aware training blocks and a
            vegetarian meal template.
          </figcaption>
        </figure>
      </section>

      {/* Section 2: What Forma does */}
      <section className="landing-reveal space-y-6" aria-labelledby="what-forma-does">
        <h2
          id="what-forma-does"
          className="text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-[#EDEDEF]"
        >
          What Forma does
        </h2>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-8">
          {features.map((item) => {
            const Icon = item.icon;
            return (
              <li
                key={item.title}
                className="flex items-start gap-3.5 border-t border-[#252830] pt-4"
              >
                <Icon
                  className="h-5 w-5 shrink-0 text-[#F59E0B] mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-[#EDEDEF]">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#9296A1] leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Section 3: How it works */}
      <section className="landing-reveal space-y-6" aria-labelledby="how-it-works">
        <h2
          id="how-it-works"
          className="text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-[#EDEDEF]"
        >
          How it works
        </h2>
        <ol className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {steps.map((step) => (
            <li
              key={step.number}
              className="border-t border-[#252830] pt-4 space-y-2"
            >
              <span className="block font-mono text-xs text-[#F59E0B]">
                {step.number}
              </span>
              <p className="text-sm font-medium text-[#EDEDEF]">{step.title}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Section 4: Honest note */}
      <section
        className="landing-reveal border-t border-[#252830] pt-8 space-y-3 max-w-2xl"
        aria-labelledby="honest-note"
      >
        <h2
          id="honest-note"
          className="text-xs font-mono uppercase tracking-wider text-[#F59E0B]"
        >
          Honest note
        </h2>
        <p className="text-sm text-[#9296A1] leading-relaxed">
          Educational fitness and nutrition planner, not medical advice. Check
          with a doctor before starting a new programme, especially if
          you&apos;re under 18, pregnant or managing a health condition.
        </p>
        <div className="flex flex-wrap items-center gap-5 text-xs">
          <Link
            href="/legal/sources"
            className="underline text-[#EDEDEF] hover:text-[#F59E0B] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B] rounded-sm"
          >
            Data Sources &amp; Licences
          </Link>
          <Link
            href="/legal/privacy"
            className="underline text-[#EDEDEF] hover:text-[#F59E0B] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B] rounded-sm"
          >
            Privacy Policy
          </Link>
        </div>
      </section>

      {/* Section 5: Final CTA */}
      <section
        className="landing-reveal rounded-lg border border-[#252830] bg-[#15171B] px-6 py-8 sm:px-8 sm:py-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5"
        aria-labelledby="final-cta-heading"
      >
        <div className="space-y-1">
          <h2
            id="final-cta-heading"
            className="text-lg sm:text-xl font-semibold tracking-[-0.02em] text-[#EDEDEF]"
          >
            Ready to map out your week?
          </h2>
          <p className="text-sm text-[#9296A1]">
            Takes a couple of minutes. No sign-in required.
          </p>
        </div>
        <Link
          href="/start"
          className="inline-flex items-center justify-center gap-2 shrink-0 rounded-md bg-[#F59E0B] hover:bg-[#D97706] px-5 py-3 text-sm font-semibold text-[#0B0C0E] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B]"
        >
          <span className="forma-cta-new">Build my plan</span>
          <span className="forma-cta-partial">Continue your plan</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}
