import { readFileSync, writeFileSync } from "node:fs"
import { CHART_STYLES } from "../src/chart.ts"
import { TOOLS } from "../src/drawings.ts"
import { computeIndicator, indicators } from "../src/indicators.ts"
const root = new URL("../src/", import.meta.url).pathname
const keys = new Set<string>()
for (const f of ["ui", "dialogs", "multi"]) for (const m of readFileSync(`${root}${f}.ts`, "utf8").matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g)) keys.add(JSON.parse(`"${m[1]}"`))
for (const x of [...TOOLS.map(i => i.label), ...TOOLS.map(i => i.group), ...indicators.map(i => i.name), ...indicators.flatMap(i => i.params.map(p => p.label)),
  ...CHART_STYLES.map(i => i.label), ...indicators.flatMap(i => computeIndicator(i.id, [], {}, i.needs === "symbol" ? [] : undefined).map(o => o.label))]) keys.add(x)
const sorted = [...keys].sort()
writeFileSync(`${root}strings.ts`, `// Every English text the UI passes to t(), sorted: the complete key list for a translations dictionary.
// tests/i18n.test.ts rebuilds it from the sources and fails when this list drifts; "pnpm strings" regenerates it.
export const UI_STRINGS: readonly string[] = [
${sorted.map(s => `  ${JSON.stringify(s)},`).join("\n")}
]
`)
console.log(sorted.length)
