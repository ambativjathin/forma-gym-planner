import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { OnboardingWizard } from "@/components/OnboardingWizard";

export const metadata: Metadata = {
  title: "Build Your Plan — Forma",
  description:
    "Set up your training days, equipment, goals and diet preferences to build a weekly gym and meal plan. No sign-in required.",
  alternates: { canonical: "/start" },
  robots: { index: false, follow: true },
};

export default function StartPage() {
  return (
    <div className="space-y-4">
      <div className="flex items-center">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9296A1] hover:text-[#EDEDEF] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B] rounded-sm"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Forma
        </Link>
      </div>
      <OnboardingWizard />
    </div>
  );
}
