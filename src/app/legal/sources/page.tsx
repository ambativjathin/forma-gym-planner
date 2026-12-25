import type { Metadata } from "next";
import Link from "next/link";
import importReport from "@/data/foodImportReport.json";
import { getDatasetCounts } from "@/lib/dataCounts";

const SOURCES_TITLE = "Data Sources & Licences — Forma";
const SOURCES_DESC =
  "Attribution and licence provenance for Anuvaad INDB, USDA FoodData Central, Open Food Facts (ODbL extract), Exercise Dataset, and YouTube Data API.";

export const metadata: Metadata = {
  title: SOURCES_TITLE,
  description: SOURCES_DESC,
  alternates: { canonical: "/legal/sources" },
  openGraph: {
    title: SOURCES_TITLE,
    description: SOURCES_DESC,
    url: "https://forma-gym-planner.vercel.app/legal/sources",
  },
  twitter: {
    card: "summary_large_image",
    title: SOURCES_TITLE,
    description: SOURCES_DESC,
  },
};

const SOURCES = [
  {
    name: "Anuvaad Indian Nutrient Databank (INDB)",
    licence: "Creative Commons Attribution 4.0 International (CC BY 4.0)",
    url: "https://github.com/lindsayjaacks/Indian-Nutrient-Databank-INDB-",
    attribution:
      "Anuvaad Solutions & Lindsay Jaacks et al. Indian Nutrient Databank (INDB), licensed under CC BY 4.0.",
    count: importReport.countsBySource["Anuvaad INDB"] ?? 0,
    scope:
      "Cooked Indian dishes and composite recipes per 100g/100ml with ingredient lists and retention factors.",
  },
  {
    name: "USDA FoodData Central",
    licence: "CC0 1.0 Universal (Public Domain)",
    url: "https://fdc.nal.usda.gov/",
    attribution:
      "U.S. Department of Agriculture, Agricultural Research Service. FoodData Central (Public Domain / CC0 1.0).",
    count: importReport.countsBySource["USDA FoodData Central"] ?? 0,
    scope:
      "Base raw ingredients, grains, lentils, dairy, meats, fruits, vegetables, and reference baselines for computed recipes.",
  },
  {
    name: "Open Food Facts (India)",
    licence: "Open Database License (ODbL 1.0) & DbCL 1.0 (images CC-BY-SA)",
    url: "https://in.openfoodfacts.org/",
    attribution:
      "Contains data from Open Food Facts, available under the Open Database License (ODbL).",
    count: importReport.countsBySource["Open Food Facts"] ?? 0,
    scope:
      "Packaged Indian food products and live barcode lookup. Adapted OFF data remains under ODbL.",
  },
  {
    name: "Forma Standard Recipes",
    licence: "Computed from USDA CC0 / Anuvaad INDB CC BY 4.0 ingredients",
    url: "https://github.com/ambativjathin/forma-gym-planner",
    attribution:
      "Mathematically computed from sourced USDA/INDB ingredient values with documented yield, oil absorption, and moisture notes.",
    count: importReport.countsBySource["Forma Standard Recipe"] ?? 0,
    scope:
      "Everyday Indian street foods, regional staples, and drinks missing from measured tables.",
  },
];

const OTHER_SOURCES = [
  {
    name: "hasaneyldrm/exercises-dataset (Text & Metadata Only)",
    licence: "MIT License (text/metadata); Media NOT licensed or bundled",
    url: "https://github.com/hasaneyldrm/exercises-dataset",
    attribution:
      "Exercise names, target muscles, equipment, and text metadata adapted under the MIT License. Proprietary exercise GIFs and images (© Gym visual) are NOT bundled, redistributed, or displayed in Forma.",
    scope:
      "1,316 deduplicated exercises used in the Exercise Library with normalized equipment/muscle filters and estimated difficulty rules.",
  },
  {
    name: "YouTube Data API v3",
    licence: "YouTube API Services Terms of Service",
    url: "https://developers.google.com/youtube/terms/api-services-terms-of-service",
    attribution:
      "Form demo embeds and metadata are retrieved via the official YouTube Data API v3 and rendered with unmodified YouTube embedded players. When unavailable or below the title-match threshold, Forma links directly to YouTube search without scraping.",
    scope: "Optional form demonstration videos in the Exercise Library and workout modal.",
  },
  {
    name: "wger.de REST API v2",
    licence: "AGPL-3.0 (API) / CC BY-SA (community content)",
    url: "https://wger.de/",
    attribution: "Optional supplemental exercise samples retrieved from wger.de REST API v2.",
    scope: "Optional supplemental sample listing in GET /api/exercises.",
  },
];

export default function DataSourcesPage() {
  const { exercisesRaw, equipmentRaw } = getDatasetCounts();
  const dynamicOtherSources = OTHER_SOURCES.map((src) =>
    src.name.startsWith("hasaneyldrm/exercises-dataset")
      ? {
          ...src,
          scope: `${exercisesRaw.toLocaleString("en-US")} deduplicated exercises used in the Exercise Library with normalized equipment/muscle filters and estimated difficulty rules.`,
        }
      : src
  );

  return (
    <article className="mx-auto max-w-3xl rounded-lg border border-[#252830] bg-[#15171B] space-y-6 p-6 sm:p-8">
      <header className="border-b border-[#252830] pb-4 space-y-1">
        <p className="text-xs font-mono uppercase tracking-widest text-[#F59E0B]">
          Credits &amp; Provenance
        </p>
        <h1 className="font-display text-3xl font-semibold text-[#EDEDEF]">
          Data Sources &amp; Licences
        </h1>
        <p className="text-xs text-[#9296A1]">
          Last imported: {importReport.importDate} · {importReport.totalExported}{" "}
          foods indexed
        </p>
      </header>

      <section className="space-y-2 text-sm text-[#EDEDEF] leading-relaxed">
        <p className="text-[#9296A1]">
          Every food entry in Forma carries its named source, source ID, licence,
          import date, and confidence level (<code>measured</code>,{" "}
          <code>computed from recipe</code>, or <code>estimated</code>). Missing
          nutrient values are kept as <code>null</code> and displayed as{" "}
          <strong>not available</strong>—never coerced to 0 and never
          AI-generated.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-[#EDEDEF]">
          Nutrition &amp; Food Sources
        </h2>
        {SOURCES.map((src) => (
          <div
            key={src.name}
            className="rounded-md border border-[#252830] bg-[#0B0C0E] p-4 space-y-1.5 text-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-semibold text-[#EDEDEF]">
                {src.name}
              </h3>
              <span className="font-mono text-xs bg-[#1C1F26] border border-[#252830] text-[#EDEDEF] rounded px-2 py-0.5">
                {src.count} entries
              </span>
            </div>
            <p className="text-xs font-mono text-[#F59E0B]">
              Licence: {src.licence}
            </p>
            <p className="text-xs text-[#9296A1]">{src.scope}</p>
            <p className="text-xs text-[#EDEDEF]">
              <strong>Attribution:</strong> {src.attribution}
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <a
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block text-xs underline text-[#F59E0B]"
              >
                Visit source
              </a>
              {src.name.startsWith("Open Food Facts") && (
                <a
                  href="/data/open-food-facts-adapted.json"
                  download
                  className="inline-block text-xs underline text-[#F59E0B]"
                >
                  Download adapted ODbL extract (JSON)
                </a>
              )}
            </div>
          </div>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-[#EDEDEF]">
          Equipment Catalogue Sources
        </h2>
        <div className="rounded-md border border-[#252830] bg-[#0B0C0E] p-4 space-y-1.5 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-semibold text-[#EDEDEF]">
              Forma Equipment Catalogue
            </h3>
            <span className="font-mono text-xs bg-[#1C1F26] border border-[#252830] text-[#EDEDEF] rounded px-2 py-0.5">
              {equipmentRaw.toLocaleString("en-US")} items
            </span>
          </div>
          <p className="text-xs font-mono text-[#F59E0B]">
            Licences: MIT (metadata mapping) · The Unlicense (JSON labels) · Original Forma curation
          </p>
          <p className="text-xs text-[#9296A1]">
            Facts-only equipment names, common &amp; Indian gym aliases, movement tags, main muscles, and dataset mappings across 10 categories. Built via{" "}
            <code>scripts/build-equipment-catalogue.mjs</code> with per-item source and licence provenance; no descriptions or images copied.
          </p>
          <p className="text-xs text-[#EDEDEF]">
            <strong>Sources:</strong> hasaneyldrm/exercises-dataset (MIT), yuhonas/free-exercise-db (The Unlicense, JSON labels only), and Original Forma curation. wger.de is not bundled into <code>equipment.json</code>.
          </p>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-[#EDEDEF]">
          Exercise &amp; Video Sources
        </h2>
        {dynamicOtherSources.map((src) => (
          <div
            key={src.name}
            className="rounded-md border border-[#252830] bg-[#0B0C0E] p-4 space-y-1.5 text-sm"
          >
            <h3 className="font-display text-base font-semibold text-[#EDEDEF]">
              {src.name}
            </h3>
            <p className="text-xs font-mono text-[#F59E0B]">
              Licence: {src.licence}
            </p>
            <p className="text-xs text-[#9296A1]">{src.scope}</p>
            <p className="text-xs text-[#EDEDEF]">
              <strong>Attribution:</strong> {src.attribution}
            </p>
            <a
              href={src.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block text-xs underline text-[#F59E0B]"
            >
              View terms / repository
            </a>
          </div>
        ))}
      </section>

      <section className="rounded-md border border-[#252830] bg-[#1C1F26] p-4 space-y-1.5 text-xs">
        <h2 className="font-display text-sm font-semibold text-[#EDEDEF]">
          Validation Reference Only: IFCT 2017 (ICMR-NIN)
        </h2>
        <p className="text-[#9296A1] leading-relaxed">
          The Indian Food Composition Tables 2017 (National Institute of
          Nutrition, ICMR, Hyderabad) restricts electronic storage or
          reproduction for creating a product without prior written permission.
          Forma does <strong>not</strong> bundle or redistribute IFCT 2017 data;
          it is used solely as a non-redistributed validation reference to
          spot-check common Indian food values.
        </p>
      </section>

      <div className="pt-4 border-t border-[#252830] flex flex-wrap items-center justify-between gap-3 text-xs">
        <Link href="/legal/privacy" className="underline text-[#F59E0B]">
          Read Privacy Policy
        </Link>
        <Link href="/legal/terms" className="underline text-[#F59E0B]">
          Read Terms of Use
        </Link>
        <Link href="/" className="underline text-[#9296A1]">
          Back to Forma
        </Link>
      </div>
    </article>
  );
}
