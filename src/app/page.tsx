import type { Metadata } from "next";
import { LandingPage } from "@/components/LandingPage";
import { HomeClientGate } from "@/components/HomeClientGate";

export const metadata: Metadata = {
  title: "Forma — Gym & Meal Planner for Your Week",
  description:
    "Injury-aware gym plans and weekly diets built around how you eat: veg, non-veg, eggetarian, vegan or Jain meals. No account needed.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "Forma — Gym & Meal Planner for Your Week",
    description:
      "Injury-aware gym plans and weekly diets built around how you eat: veg, non-veg, eggetarian, vegan or Jain meals. No account needed.",
    url: "https://forma-gym-planner.vercel.app/",
    siteName: "Forma",
    type: "website",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Forma Workout and Diet Planner preview",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Forma — Gym & Meal Planner for Your Week",
    description:
      "Injury-aware gym plans and weekly diets built around how you eat: veg, non-veg, eggetarian, vegan or Jain meals. No account needed.",
    images: ["/og-image.png"],
  },
};

const WEB_APP_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Forma",
  url: "https://forma-gym-planner.vercel.app/",
  applicationCategory: "HealthApplication",
  operatingSystem: "Any",
  description:
    "Injury-aware gym workout split and meal planner supporting vegetarian, non-vegetarian, eggetarian, vegan, and Jain diets.",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },
};

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(WEB_APP_JSON_LD) }}
      />
      <LandingPage />
      <HomeClientGate />
    </>
  );
}
