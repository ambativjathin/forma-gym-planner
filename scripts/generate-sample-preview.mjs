import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

function escapeXml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Built directly from the same fixed example plan as src/lib/samplePlan.ts
const days = [
  { day: "MON", kind: "workout", focus: "Upper A", title: "Bench Press, Row, OHP, Curls" },
  { day: "TUE", kind: "workout", focus: "Lower A", title: "Squat, RDL, Split Squat, Calves" },
  { day: "WED", kind: "rest", focus: "Recovery", title: "Rest &amp; Mobility, 15 min light" },
  { day: "THU", kind: "workout", focus: "Upper B", title: "Incline DB Press, Pulldown, Lat Raise" },
  { day: "FRI", kind: "workout", focus: "Lower B", title: "Leg Press, Hamstring Curl, Glute Bridge" },
  { day: "SAT", kind: "meal", focus: "Prep", title: "Batch-Cook Prep, Easy Walk" },
  { day: "SUN", kind: "rest", focus: "Recovery", title: "Rest Day" },
];

const W = 960;
const H = 560;

const rows = days
  .map((d, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = 36 + col * 224;
    const y = 160 + row * 138;
    const badgeBg =
      d.kind === "workout" ? "#261E10" : d.kind === "meal" ? "#102218" : "#1C1F26";
    const badgeText =
      d.kind === "workout" ? "#F59E0B" : d.kind === "meal" ? "#22C55E" : "#9296A1";
    const border = d.kind === "workout" ? "#323640" : "#252830";
    const titleWords = d.title.split(", ");
    const line1 = titleWords.slice(0, 2).join(", ");
    const line2 = titleWords.slice(2).join(", ");

    return `
      <g>
        <rect x="${x}" y="${y}" width="212" height="122" rx="8" fill="#15171B" stroke="${border}" stroke-width="1"/>
        <text x="${x + 16}" y="${y + 28}" fill="#9296A1" font-family="Inter, Arial, sans-serif" font-size="11" font-weight="600" letter-spacing="0.08em">${d.day}</text>
        <rect x="${x + 128}" y="${y + 13}" width="68" height="22" rx="4" fill="${badgeBg}"/>
        <text x="${x + 162}" y="${y + 28}" text-anchor="middle" fill="${badgeText}" font-family="Inter, Arial, sans-serif" font-size="10" font-weight="600">${escapeXml(d.focus)}</text>
        <text x="${x + 16}" y="${y + 62}" fill="#EDEDEF" font-family="Inter, Arial, sans-serif" font-size="13" font-weight="600">${line1}</text>
        ${line2 ? `<text x="${x + 16}" y="${y + 82}" fill="#9296A1" font-family="Inter, Arial, sans-serif" font-size="12">${line2}</text>` : ""}
        <text x="${x + 16}" y="${y + 106}" fill="#8A8E9B" font-family="monospace" font-size="10">${d.kind === "workout" ? "45–55 min" : d.kind === "meal" ? "Veg · Meal prep" : "Optional walk"}</text>
      </g>`;
  })
  .join("\n");

const svg = `
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <rect x="0" y="0" width="${W}" height="${H}" rx="12" fill="#0B0C0E"/>
  <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="11" fill="#0B0C0E" stroke="#252830" stroke-width="2"/>

  <!-- Header bar -->
  <rect x="1" y="1" width="${W - 2}" height="56" rx="11" fill="#15171B"/>
  <rect x="1" y="45" width="${W - 2}" height="12" fill="#15171B"/>
  <line x1="1" y1="57" x2="${W - 1}" y2="57" stroke="#252830" stroke-width="1"/>
  <circle cx="32" cy="29" r="5" fill="#F59E0B"/>
  <text x="48" y="34" fill="#EDEDEF" font-family="Inter, Arial, sans-serif" font-size="14" font-weight="600">Weekly Plan Preview</text>
  <rect x="794" y="16" width="130" height="26" rx="13" fill="#1C1F26" stroke="#252830" stroke-width="1"/>
  <text x="859" y="33" text-anchor="middle" fill="#F59E0B" font-family="monospace" font-size="11" font-weight="600">SAMPLE PLAN</text>

  <!-- Summary title -->
  <text x="36" y="102" fill="#EDEDEF" font-family="Inter, Arial, sans-serif" font-size="24" font-weight="600">4-Day Upper / Lower Split</text>
  <text x="36" y="128" fill="#9296A1" font-family="Inter, Arial, sans-serif" font-size="13">Example week (Mon–Sun) · Vegetarian meal template · Injury-aware substitutions</text>

  <!-- Day cards -->
  ${rows}

  <!-- Bottom Nutrition Strip -->
  <rect x="36" y="454" width="888" height="72" rx="8" fill="#15171B" stroke="#252830" stroke-width="1"/>
  <text x="58" y="483" fill="#8A8E9B" font-family="monospace" font-size="11" letter-spacing="0.06em">SAMPLE DAILY MEALS · VEGETARIAN</text>
  <text x="58" y="508" fill="#EDEDEF" font-family="Inter, Arial, sans-serif" font-size="14" font-weight="500">Moong dal chilla · Dal tadka &amp; roti · Paneer bhurji · Curd &amp; fruit</text>
  <text x="902" y="497" text-anchor="end" fill="#F59E0B" font-family="monospace" font-size="13" font-weight="600">ILLUSTRATIVE</text>
</svg>
`;

const outPath = path.join(process.cwd(), "public", "sample-plan-preview.webp");
await sharp(Buffer.from(svg))
  .webp({ quality: 82 })
  .toFile(outPath);

const size = fs.statSync(outPath).size;
console.log(`Generated ${outPath} (${size} bytes, ${(size / 1024).toFixed(1)} KB)`);
