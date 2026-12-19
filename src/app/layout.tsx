import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import { AppShell } from "@/components/AppShell";
import { VISITOR_BOOTSTRAP_SCRIPT } from "@/lib/visitorState";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://forma-gym-planner.vercel.app"),
  title: "Forma — Gym & Nutrition Planner",
  description:
    "Calm, injury-aware workout splits, live session tracking, and personalized nutrition planning.",
  openGraph: {
    title: "Forma — Gym & Nutrition Planner",
    description:
      "Calm, injury-aware workout splits, live session tracking, and personalized nutrition planning.",
    url: "https://forma-gym-planner.vercel.app",
    siteName: "Forma",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Forma Workout and Diet Planner preview",
      },
    ],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Forma — Gym & Nutrition Planner",
    description:
      "Calm, injury-aware workout splits, live session tracking, and personalized nutrition planning.",
    images: ["/og-image.png"],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`dark ${inter.variable} ${jetbrains.variable} h-full antialiased`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{ __html: VISITOR_BOOTSTRAP_SCRIPT }}
        />
      </head>
      <body className="min-h-full flex flex-col bg-[#0B0C0E] text-[#EDEDEF]">
        <AuthProvider>
          <AppShell>{children}</AppShell>
        </AuthProvider>
      </body>
    </html>
  );
}
