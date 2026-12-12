let active = {};
// Replaces the dictionary for every chart on the page, like setLocale.
export function setTranslations(dict) {
    if (!dict || typeof dict !== "object" || Array.isArray(dict))
        throw new Error("translations must be an object of English text to translated text");
    for (const [key, value] of Object.entries(dict)) {
        if (typeof value !== "string" || !value.trim())
            throw new Error(`translation for "${key}" must be a non-empty string`);
    }
    active = { ...dict };
}
export function t(text, vars) {
    const template = Object.hasOwn(active, text) ? active[text] : text;
    // A placeholder left in the output would show "{count}" to the user; fail loudly instead.
    return template.replace(/\{(\w+)\}/g, (_, name) => {
        if (!vars || !Object.hasOwn(vars, name))
            throw new Error(`missing value for {${name}} in "${text}"`);
        return String(vars[name]);
    });
}
