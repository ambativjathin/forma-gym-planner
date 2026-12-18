import type { Metadata } from "next";
import { SettingsWorkspace } from "@/components/SettingsWorkspace";

export const metadata: Metadata = {
  title: "Settings & Data Controls — Forma",
  description:
    "Manage profile preferences, reminder settings, JSON export, and local/cloud data deletion.",
  alternates: { canonical: "/settings" },
  openGraph: {
    title: "Settings & Data Controls — Forma",
    description:
      "Manage profile preferences, reminder settings, JSON export, and local/cloud data deletion.",
    url: "https://forma-gym-planner.vercel.app/settings",
  },
};

export default function SettingsPage() {
  return <SettingsWorkspace />;
}
