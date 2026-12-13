import Link from "next/link";
import importReport from "@/data/foodImportReport.json";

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

export default function DataSourcesPage() {
  return (
    <article className="nb-card mx-auto max-w-3xl space-y-6 p-6 sm:p-8">
      <header className="border-b-2 border-[var(--border)] pb-4 space-y-1">
        <p className="text-xs font-mono uppercase tracking-widest text-[var(--terracotta)]">
          Credits &amp; Provenance
        </p>
        <h1 className="font-display text-3xl font-semibold">
          Nutrition &amp; Food Data Sources
        </h1>
        <p className="text-xs text-[var(--muted)]">
          Last imported: {importReport.importDate} · {importReport.totalExported}{" "}
          foods indexed
        </p>
      </header>

      <section className="space-y-2 text-sm text-[var(--ink)] leading-relaxed">
        <p className="text-[var(--muted)]">
          Every food entry in Forma carries its named source, source ID, licence,
          import date, and confidence level (<code>measured</code>,{" "}
          <code>computed from recipe</code>, or <code>estimated</code>). Missing
          nutrient values are kept as <code>null</code> and displayed as{" "}
          <strong>not available</strong>—never coerced to 0 and never
          AI-generated.
        </p>
      </section>

      <section className="space-y-3">
        {SOURCES.map((src) => (
          <div
            key={src.name}
            className="border-[2px] border-[var(--border)] bg-[var(--bg)] p-4 space-y-1.5 text-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold">{src.name}</h2>
              <span className="font-mono text-xs bg-[var(--surface)] border border-[var(--border)] px-2 py-0.5">
                {src.count} entries
              </span>
            </div>
            <p className="text-xs font-mono text-[var(--terracotta)]">
              Licence: {src.licence}
            </p>
            <p className="text-xs text-[var(--muted)]">{src.scope}</p>
            <p className="text-xs text-[var(--ink)]">
              <strong>Attribution:</strong> {src.attribution}
            </p>
            <a
              href={src.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block text-xs underline text-[var(--terracotta)]"
            >
              Visit source
            </a>
          </div>
        ))}
      </section>

      <section className="border-[2px] border-[var(--border)] bg-[var(--surface-alt)] p-4 space-y-1.5 text-xs">
        <h2 className="font-display text-sm font-semibold">
          Validation Reference Only: IFCT 2017 (ICMR-NIN)
        </h2>
        <p className="text-[var(--muted)] leading-relaxed">
          The Indian Food Composition Tables 2017 (National Institute of
          Nutrition, ICMR, Hyderabad) restricts electronic storage or
          reproduction for creating a product without prior written permission.
          Forma does <strong>not</strong> bundle or redistribute IFCT 2017 data;
          it is used solely as a non-redistributed validation reference to
          spot-check common Indian food values.
        </p>
      </section>

      <div className="pt-4 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-3 text-xs">
        <Link href="/legal/privacy" className="underline text-[var(--terracotta)]">
          Read Privacy Policy
        </Link>
        <Link href="/legal/terms" className="underline text-[var(--terracotta)]">
          Read Terms of Use
        </Link>
        <Link href="/" className="underline text-[var(--muted)]">
          Back to Forma
        </Link>
      </div>
    </article>
  );
}
