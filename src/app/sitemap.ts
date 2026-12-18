import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://forma-gym-planner.vercel.app";
  const routes = [
    "",
    "/workouts",
    "/planner",
    "/diet",
    "/exercises",
    "/coach",
    "/share?sample=1",
    "/legal/privacy",
    "/legal/terms",
    "/legal/sources",
  ];
  return routes.map((route) => ({
    url: `${base}${route}`,
    lastModified: new Date("2026-12-12"),
    changeFrequency: "weekly",
    priority: route === "" ? 1 : 0.8,
  }));
}
