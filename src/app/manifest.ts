import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Forma: Workout & Diet Planner",
    short_name: "Forma",
    description:
      "Build injury-aware workout splits (skips exercises you flag), weekly schedules, and personalized veg, non-veg, eggetarian, vegan or Jain meal plans.",
    start_url: "/",
    display: "standalone",
    background_color: "#171715",
    theme_color: "#171715",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
