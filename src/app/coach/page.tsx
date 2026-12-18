import type { Metadata } from "next";
import { CoachChatWorkspace } from "@/components/CoachChatWorkspace";

export const metadata: Metadata = {
  title: "Coach Chat — Forma",
  description:
    "Educational fitness and nutrition planning assistant with safety guardrails and confirmation before plan changes.",
  alternates: { canonical: "/coach" },
  openGraph: {
    title: "Coach Chat — Forma",
    description:
      "Educational fitness and nutrition planning assistant with safety guardrails and confirmation before plan changes.",
    url: "https://forma-gym-planner.vercel.app/coach",
  },
};

export default function CoachPage() {
  return <CoachChatWorkspace />;
}
