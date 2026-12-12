// UI text is keyed by its English wording, so a string missing from the dictionary shows in English.
export type Translations = Record<string, string>

let active: Translations = {}

// Replaces the dictionary for every chart on the page, like setLocale.
export function setTranslations(dict: Translations) {
  if (!dict || typeof dict !== "object" || Array.isArray(dict)) throw new Error("translations must be an object of English text to translated text")
  for (const [key, value] of Object.entries(dict)) {
    if (typeof value !== "string" || !value.trim()) throw new Error(`translation for "${key}" must be a non-empty string`)
  }
  active = { ...dict }
}

export function t(text: string, vars?: Record<string, string | number>) {
  const template = Object.hasOwn(active, text) ? active[text]! : text
  // A placeholder left in the output would show "{count}" to the user; fail loudly instead.
  return template.replace(/\{(\w+)\}/g, (_, name: string) => {
    if (!vars || !Object.hasOwn(vars, name)) throw new Error(`missing value for {${name}} in "${text}"`)
    return String(vars[name])
  })
}
