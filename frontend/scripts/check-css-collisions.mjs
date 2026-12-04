// Coexistence guard: no Tailwind utility may share a name with a class the
// legacy CSS defines or legacy markup uses, or it would restyle old pages.
// Run after `npm run build`:  node scripts/check-css-collisions.mjs
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const walk = (dir) =>
  readdirSync(new URL(`../${dir}`, import.meta.url), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]
  );

const built = walk("dist/assets").filter((f) => f.endsWith(".css")).map(read).join("");
const utilities = built.slice(built.indexOf("@layer utilities"));
const generated = new Set([...utilities.matchAll(/\.((?:\\.|[\w-])+)/g)].map((m) => m[1].replace(/\\/g, "")));

const legacyCss = read("src/App.css") + read("src/index.css");
const legacyClasses = new Set([...legacyCss.matchAll(/\.([a-zA-Z][\w-]*)/g)].map((m) => m[1]));

// Files Tailwind scans are new-system; every other component/page is legacy markup.
const sources = [...read("src/styles/ui.css").matchAll(/^@source "\.\.\/([^"]+)"/gm)].map((m) => `src/${m[1]}`);
const legacyMarkup = walk("src")
  .filter((f) => f.endsWith(".jsx") && !sources.some((s) => f === s || f.startsWith(`${s}/`)))
  .map(read)
  .join("");
const markupClasses = new Set(
  [...legacyMarkup.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)].flatMap((m) => (m[1] ?? m[2]).split(/\s+/))
);

const clashes = [...generated].filter((c) => legacyClasses.has(c) || markupClasses.has(c)).sort();
if (clashes.length) {
  console.error(`Utilities that collide with legacy classes: ${clashes.join(", ")}`);
  console.error('Block each one in src/styles/ui.css with @source not inline("...").');
  process.exit(1);
}
console.log(`OK: ${generated.size} utility classes, none collide with legacy CSS or markup.`);
