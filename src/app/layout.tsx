import type { Metadata } from "next";
import {
  Archivo_Black,
  JetBrains_Mono,
  Plus_Jakarta_Sans,
  Space_Grotesk,
} from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import { ThemeProvider } from "@/components/ThemeProvider";
import { AppShell } from "@/components/AppShell";

const archivoBlack = Archivo_Black({
  variable: "--font-archivo",
  subsets: ["latin"],
  weight: "400",
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://forma-gym-planner.vercel.app"),
  title: "Forma: Workout & Diet Planner",
  description:
    "Build injury-aware workout splits (skips exercises you flag), weekly schedules, and personalized veg, non-veg, eggetarian, vegan or Jain meal plans.",
  openGraph: {
    title: "Forma: Workout & Diet Planner",
    description:
      "Build injury-aware workout splits (skips exercises you flag), weekly schedules, and personalized veg, non-veg, eggetarian, vegan or Jain meal plans.",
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
    title: "Forma: Workout & Diet Planner",
    description:
      "Build injury-aware workout splits (skips exercises you flag) and personalized veg, non-veg, eggetarian, vegan or Jain meal plans.",
    images: ["/og-image.png"],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${archivoBlack.variable} ${spaceGrotesk.variable} ${jakarta.variable} ${jetbrains.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[var(--bg)] text-[var(--ink)]">
        <ThemeProvider>
          <AuthProvider>
            <AppShell>{children}</AppShell>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
