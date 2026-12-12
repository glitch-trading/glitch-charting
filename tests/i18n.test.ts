import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { CHART_STYLES } from "../src/chart.ts"
import { TOOLS } from "../src/drawings.ts"
import { setTranslations, t, type Translations } from "../src/i18n.ts"
import { computeIndicator, indicators } from "../src/indicators.ts"
import { UI_STRINGS } from "../src/strings.ts"

function withTranslations(dict: Translations, run: () => void) {
  setTranslations(dict)
  try { run() } finally { setTranslations({}) }
}

test("t falls back to English, uses the dictionary and fills placeholders", () => {
  assert.equal(t("Save"), "Save")
  withTranslations({ "Save": "Speichern", "Group {count} drawings": "{count} Zeichnungen gruppieren" }, () => {
    assert.equal(t("Save"), "Speichern")
    assert.equal(t("Group {count} drawings", { count: 3 }), "3 Zeichnungen gruppieren")
    assert.equal(t("Cancel"), "Cancel")
  })
})

test("t throws when a placeholder has no value", () => {
  assert.throws(() => t("Group {count} drawings"), /missing value for \{count\}/)
  assert.throws(() => t("{tool} templates", { count: 1 }), /missing value for \{tool\}/)
})

test("setTranslations rejects anything but non-empty strings", () => {
  assert.throws(() => setTranslations({ Save: 1 } as unknown as Translations), /"Save"/)
  assert.throws(() => setTranslations({ Save: " " }), /"Save"/)
  assert.throws(() => setTranslations([] as unknown as Translations), /object/)
})

// Every literal passed to t() in the UI sources, plus the data whose labels render through t(item.label).
function usedKeys() {
  const keys = new Set<string>()
  for (const file of ["ui", "dialogs", "multi"]) {
    const source = readFileSync(new URL(`../src/${file}.ts`, import.meta.url), "utf8")
    for (const match of source.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g)) keys.add(JSON.parse(`"${match[1]}"`) as string)
  }
  for (const label of [
    ...TOOLS.map(item => item.label), ...TOOLS.map(item => item.group),
    ...indicators.map(item => item.name), ...indicators.flatMap(item => item.params.map(param => param.label)),
    ...indicators.flatMap(item => computeIndicator(item.id, [], {}, item.needs === "symbol" ? [] : undefined).map(output => output.label)),
    ...CHART_STYLES.map(item => item.label),
  ]) keys.add(label)
  return keys
}

test("UI_STRINGS lists exactly the keys the UI passes to t()", () => {
  const used = usedKeys()
  const listed = new Set(UI_STRINGS)
  assert.deepEqual([...used].filter(key => !listed.has(key)), [], "missing from UI_STRINGS")
  assert.deepEqual(UI_STRINGS.filter(key => !used.has(key)), [], "stale in UI_STRINGS")
  assert.deepEqual([...UI_STRINGS], [...listed].sort(), "UI_STRINGS must be sorted and unique")
})

test("placeholders in UI_STRINGS are well-formed", () => {
  // Any brace left after removing {name} placeholders is a typo a translator would copy.
  const broken = UI_STRINGS.filter(key => /[{}]/.test(key.replace(/\{\w+\}/g, "")))
  assert.deepEqual(broken, [])
})
