import { CHART_STYLES, Chart, DEFAULT_STATE, THEME_DEFAULTS, parseState, } from "./chart.js";
import { LINE_STYLES, TEXT_TOOLS, TOOLS, parseStyle, pickStyle, tool as toolOf } from "./drawings.js";
import { lineStyleName, openChartSettings, openDialog, openDrawingSettings, openIndicatorSettings } from "./dialogs.js";
import { setTranslations, t } from "./i18n.js";
import { STYLE_ICONS, TOOL_ICONS, UI_ICONS, lineGlyph } from "./icons.js";
import { indicator, indicators as allIndicators } from "./indicators.js";
import { DEFAULT_RESOLUTIONS, RANGES, mergeBar, normalizeResolution, parseResolution, rangeResolution, rangeStart, resample, resolutionLabel, resolutionMs, } from "./intervals.js";
import { barStep, formatPrice, formatTime, formatVolume, pricePrecision, setLocale } from "./scale.js";
export const FEATURES = [
    "intervals", "ranges", "layouts", "panel", "settings", "compare", "styles", "indicators", "scale", "volume", "magnet", "history", "replay", "fit", "screenshot", "fullscreen", "timezone", "drawings", "legend",
];
export function localLayoutStore(key = "gc-layouts") {
    const read = () => {
        const raw = localStorage.getItem(key);
        if (!raw)
            return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed))
            throw new Error(`saved layouts under "${key}" must be an array`);
        return parsed;
    };
    return {
        list: kind => read().filter(item => item.kind === kind).sort((a, b) => b.savedAt - a.savedAt),
        save: item => localStorage.setItem(key, JSON.stringify([...read().filter(entry => entry.id !== item.id), item])),
        remove: id => localStorage.setItem(key, JSON.stringify(read().filter(entry => entry.id !== id))),
    };
}
const SWATCHES = ["--gc-palette-1", "--gc-palette-2", "--gc-palette-3", "--gc-palette-4", "--gc-palette-5", "--gc-up", "--gc-down", "--gc-foreground"];
const SPEEDS = [1, 2, 5, 10];
// Alt+key shortcuts for the common tools, matched on event.code because Alt changes event.key on macOS.
const TOOL_KEYS = {
    trend_line: { code: "KeyT", label: "Alt+T" }, horizontal_line: { code: "KeyH", label: "Alt+H" },
    vertical_line: { code: "KeyV", label: "Alt+V" }, cross_line: { code: "KeyC", label: "Alt+C" },
    fib_retracement: { code: "KeyF", label: "Alt+F" }, rectangle: { code: "KeyR", shift: true, label: "Alt+Shift+R" },
};
const CURSORS = [["cross", UI_ICONS.crosshair], ["dot", UI_ICONS.dot], ["arrow", UI_ICONS.cursor], ["eraser", UI_ICONS.eraser]];
// A function rather than stored labels, so a dictionary set after import still applies.
function cursorLabel(mode) {
    switch (mode) {
        case "cross": return t("Cross");
        case "dot": return t("Dot");
        case "arrow": return t("Arrow");
        case "eraser": return t("Eraser");
        default: {
            const exhaustive = mode;
            throw new Error(`unknown cursor ${String(exhaustive)}`);
        }
    }
}
const BRICKS = ["renko", "line_break", "kagi", "point_figure", "range"];
// Minimal element builder: `on*` keys become listeners, known properties are assigned, everything else is an attribute.
function h(tag, props = {}, ...children) {
    const element = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
        if (value === undefined || value === false)
            continue;
        if (key.startsWith("on") && typeof value === "function")
            element.addEventListener(key.slice(2), value);
        else if (key === "className")
            element.className = String(value);
        else
            element.setAttribute(key, value === true ? "" : String(value));
    }
    element.append(...children.filter((child) => child !== null && child !== undefined && child !== false));
    return element;
}
// Icon markup is our own static SVG, never user input.
function icon(markup) {
    const span = h("span", { className: "gc-icon" });
    span.innerHTML = markup;
    return span;
}
const button = (label, content, onclick, props = {}) => h("button", { type: "button", className: "gc-btn", title: label, "aria-label": label, onclick, ...props }, content);
const pressed = (element, value) => element.setAttribute("aria-pressed", String(value));
// Reject typos in host configuration instead of silently showing everything.
export function checkConfig(options) {
    const unknown = (values, allowed, what) => {
        const bad = values?.filter(value => !allowed.includes(value)) ?? [];
        if (bad.length)
            throw new Error(`unknown ${what} ${bad.join(", ")}; allowed: ${allowed.join(", ")}`);
    };
    unknown(options.styles, CHART_STYLES.map(item => item.style), "chart styles");
    unknown(options.tools, TOOLS.map(item => item.type), "drawing tools");
    unknown(options.indicators, allIndicators.map(item => item.id), "indicators");
    unknown(options.features && Object.keys(options.features), FEATURES, "features");
    // parseResolution throws with the accepted shapes.
    options.resolutions?.forEach(parseResolution);
    if (options.searchSymbols && !options.loadBars)
        throw new Error("searchSymbols needs loadBars to fetch the chosen symbol's bars");
    if (options.resolution)
        parseResolution(options.resolution);
}
// Name the timeframe of host-supplied bars from their typical spacing, e.g. 3_600_000 ms -> "60".
export function inferResolution(bars) {
    if (bars.length < 2)
        return "1D";
    const step = barStep(bars);
    if (step >= 28 * 86_400_000)
        return "1M";
    if (step % 604_800_000 === 0)
        return `${step / 604_800_000}W`;
    if (step % 86_400_000 === 0)
        return `${step / 86_400_000}D`;
    if (step % 60_000 === 0)
        return String(step / 60_000);
    return `${Math.max(1, Math.round(step / 1000))}S`;
}
function loadState(storageKey, fallback) {
    const initial = parseState({ ...DEFAULT_STATE, ...fallback });
    if (!storageKey)
        return initial;
    const saved = localStorage.getItem(storageKey);
    if (!saved)
        return initial;
    try {
        return parseState(JSON.parse(saved));
    }
    catch (error) {
        // A layout saved by an older version must not brick the chart; say so and start clean.
        console.warn(`Ignoring saved chart layout "${storageKey}":`, error);
        return initial;
    }
}
export function createTradingChart(container, options = {}) {
    checkConfig(options);
    // Both are page-wide and must be in place before any control below renders its text.
    if (options.locale)
        setLocale(options.locale);
    if (options.translations)
        setTranslations(options.translations);
    const on = (feature) => options.features?.[feature] !== false;
    const styles = CHART_STYLES.filter(item => !options.styles || options.styles.includes(item.style));
    const tools = TOOLS.filter(item => !options.tools || options.tools.includes(item.type));
    const offered = allIndicators.filter(item => !options.indicators || options.indicators.includes(item.id));
    const drawingsOn = on("drawings") && tools.length > 0;
    // `source` is what the host gave us at `base`; `bars` is what is on screen at `resolution`.
    let source = options.bars ?? [];
    const base = normalizeResolution(options.resolution ?? inferResolution(source));
    const savedResolution = options.storageKey ? localStorage.getItem(`${options.storageKey}:resolution`) : null;
    let resolution = base;
    let bars = source;
    let loadToken = 0;
    const offeredResolutions = (options.resolutions ?? DEFAULT_RESOLUTIONS).map(normalizeResolution);
    const favoritesKey = options.storageKey ? `${options.storageKey}:favorites` : null;
    let favorites = (() => {
        const stored = favoritesKey && localStorage.getItem(favoritesKey);
        try {
            return stored ? JSON.parse(stored).map(normalizeResolution) : ["15", "60", "240", "1D"];
        }
        catch (error) {
            console.warn("Ignoring saved favourite timeframes:", error);
            return ["15", "60", "240", "1D"];
        }
    })();
    // Without a loader only the base timeframe and coarser ones can be produced.
    const available = (r) => !!options.loadBars || resolutionMs(r) >= resolutionMs(base);
    let symbol = options.symbol ?? options.title ?? "";
    let title = options.title ?? options.symbol;
    let timeZone = options.timeZone ?? "UTC";
    let state = loadState(options.storageKey, options.defaultState ?? {});
    let replay = null;
    let replayTimer = 0;
    const cleanup = [];
    const root = h("div", { className: ["gc-root", options.className].filter(Boolean).join(" ") });
    const toolbar = h("div", { className: "gc-toolbar", role: "toolbar", "aria-label": t("Chart settings") });
    const body = h("div", { className: "gc-body" });
    body.style.height = typeof options.height === "number" ? `${options.height}px` : options.height ?? "480px";
    const stage = h("div", { className: "gc-stage" });
    const host = h("div", { className: "gc-canvas-host" });
    const legend = h("div", { className: "gc-legend" });
    const paneLegends = h("div");
    const overlays = h("div");
    stage.append(host, legend, paneLegends, overlays);
    body.append(stage);
    // Right panel: Data Window (values under the crosshair) and Object Tree (drawings and indicators).
    const panel = h("aside", { className: "gc-panel", hidden: true, "aria-label": t("Chart panel") });
    body.append(panel);
    const footer = h("div", { className: "gc-footer", role: "toolbar", "aria-label": t("Date range") });
    root.append(toolbar, body, footer);
    container.append(root);
    // Popovers are native <details>; one document listener closes whichever is open on an outside press or Escape.
    const closeMenus = (except) => root.querySelectorAll("details[open]").forEach(details => { if (!except || !details.contains(except))
        details.removeAttribute("open"); });
    const outside = (event) => closeMenus(event.target);
    const escape = (event) => { if (event.key === "Escape")
        closeMenus(); };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    cleanup.push(() => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); });
    function popover(label, summary, menu) {
        const head = h("summary", { className: "gc-btn", title: label, "aria-label": label }, ...summary);
        const details = h("details", { className: "gc-popover" }, head, menu);
        menu.classList.add("gc-menu");
        details.addEventListener("toggle", () => head.setAttribute("aria-expanded", String(details.open)));
        return { details, head };
    }
    // Timeframes: favourites sit inline, the menu lists everything with a star to pin it.
    const intervalSlot = h("span", { className: "gc-intervals" });
    let intervalMenu = null;
    function buildIntervals() {
        if (!on("intervals"))
            return;
        const list = h("div", { role: "menu", "aria-label": t("Timeframe") });
        const { details } = popover(t("Timeframe (type a number to change)"), [resolutionLabel(resolution)], list);
        intervalMenu = details;
        const groups = [
            [t("Seconds"), u => u === "S"], [t("Minutes"), u => u === "m"], [t("Days and longer"), u => u === "D" || u === "W" || u === "M"],
        ];
        for (const [heading, match] of groups) {
            const members = offeredResolutions.filter(r => match(parseResolution(r).unit));
            if (!members.length)
                continue;
            list.append(h("span", { className: "gc-menu-head" }, heading));
            for (const r of members) {
                const star = h("span", { className: "gc-star", role: "button", title: favorites.includes(r) ? t("Remove from favourites") : t("Add to favourites"), "aria-pressed": String(favorites.includes(r)) }, favorites.includes(r) ? "★" : "☆");
                star.addEventListener("click", event => {
                    event.stopPropagation();
                    favorites = favorites.includes(r) ? favorites.filter(item => item !== r) : [...favorites, r].sort((a, b) => resolutionMs(a) - resolutionMs(b));
                    if (favoritesKey)
                        localStorage.setItem(favoritesKey, JSON.stringify(favorites));
                    buildIntervals();
                    intervalMenu.open = true;
                });
                list.append(h("button", {
                    type: "button", className: "gc-btn", role: "menuitemradio", "aria-checked": String(r === resolution), disabled: !available(r),
                    title: available(r) ? undefined : t("Needs finer data than this chart has"),
                    onclick: () => { details.removeAttribute("open"); void setResolution(r); },
                }, h("span", {}, longLabel(r)), star));
            }
        }
        const quick = favorites.filter(r => available(r)).map(r => {
            const control = button(longLabel(r), resolutionLabel(r), () => void setResolution(r));
            pressed(control, r === resolution);
            return control;
        });
        intervalSlot.replaceChildren(...quick, details);
    }
    const longLabel = (r) => {
        const parsed = parseResolution(r);
        const hours = parsed.unit === "m" && parsed.count % 60 === 0;
        const count = hours ? parsed.count / 60 : parsed.count, unit = hours ? "H" : parsed.unit;
        const one = count === 1;
        switch (unit) {
            case "S": return one ? t("{count} second", { count }) : t("{count} seconds", { count });
            case "m": return one ? t("{count} minute", { count }) : t("{count} minutes", { count });
            case "H": return one ? t("{count} hour", { count }) : t("{count} hours", { count });
            case "D": return one ? t("{count} day", { count }) : t("{count} days", { count });
            case "W": return one ? t("{count} week", { count }) : t("{count} weeks", { count });
            case "M": return one ? t("{count} month", { count }) : t("{count} months", { count });
            default: {
                const exhaustive = unit;
                throw new Error(`unknown resolution unit ${String(exhaustive)}`);
            }
        }
    };
    async function setResolution(next) {
        const target = normalizeResolution(next);
        if (!available(target))
            throw new Error(`timeframe ${target} needs bars finer than the base ${base}; pass loadBars to fetch it`);
        const token = ++loadToken;
        resolution = target;
        buildIntervals();
        const loaded = options.loadBars ? await options.loadBars(target, symbol) : target === base ? source : resample(source, target);
        // A slower earlier request must not overwrite a later choice.
        if (token !== loadToken)
            return;
        bars = loaded;
        exhausted = false;
        resubscribe();
        if (options.storageKey)
            localStorage.setItem(`${options.storageKey}:resolution`, target);
        options.onResolutionChange?.(target);
        if (replay)
            setReplay(null);
        chart.setBars([]);
        chart.setBars(bars);
        void reloadFedCompare();
    }
    // Live data: one subscription for the current symbol and timeframe, replaced whenever either changes.
    let unsubscribe = null;
    function resubscribe() {
        unsubscribe?.();
        unsubscribe = null;
        if (!options.subscribe)
            return;
        const live = { symbol, resolution, token: loadToken };
        unsubscribe = options.subscribe(symbol, resolution, bar => {
            // A tick for a symbol or timeframe we have since left must not land on the new series.
            if (live.token !== loadToken)
                return;
            if (options.loadBars || resolution === base) {
                if (!mergeBar(bars, bar))
                    return;
                if (bars !== source && !options.loadBars)
                    source = bars;
            }
            else {
                // ponytail: resampling the whole base series per tick is O(n); keep a running bucket if ticks get heavy.
                if (!mergeBar(source, bar))
                    return;
                bars = resample(source, resolution);
            }
            if (!replay)
                chart.setBars(bars);
        });
    }
    cleanup.push(() => unsubscribe?.());
    // Older history on demand: when the view reaches the oldest bar, ask once, prepend, and stop when the feed runs dry.
    let exhausted = false;
    let loadingMore = false;
    async function maybeLoadMore(from) {
        if (!options.loadMore || exhausted || loadingMore || from > 5 || !bars.length)
            return;
        loadingMore = true;
        const token = loadToken;
        try {
            const older = await options.loadMore(bars[0].time, resolution, symbol);
            if (token !== loadToken)
                return;
            const fresh = older.filter(bar => bar.time < bars[0].time);
            if (!fresh.length) {
                exhausted = true;
                return;
            }
            bars = [...fresh, ...bars];
            if (!options.loadBars)
                source = bars;
            if (!replay)
                chart.setBars(bars);
        }
        finally {
            loadingMore = false;
        }
    }
    async function setSymbol(next) {
        if (!options.loadBars)
            throw new Error("switching symbols needs loadBars");
        const token = ++loadToken;
        const loaded = await options.loadBars(resolution, next);
        if (token !== loadToken)
            return;
        symbol = next;
        title = next;
        bars = loaded;
        exhausted = false;
        if (symbolButton)
            symbolButton.textContent = next;
        options.onSymbolChange?.(next);
        resubscribe();
        if (replay)
            setReplay(null);
        chart.setBars([]);
        chart.setBars(bars);
        void reloadFedCompare();
    }
    // Compare series fetched through loadBars follow the chart's timeframe; ones passed in as bars stay as given.
    const fedCompare = new Set();
    async function addFedCompare(label) {
        if (!options.loadBars)
            throw new Error("adding a compare symbol needs loadBars");
        if (compare.some(series => series.label === label))
            return;
        const loaded = await options.loadBars(resolution, label);
        fedCompare.add(label);
        setCompareSeries([...compare, { label, bars: loaded }]);
    }
    async function reloadFedCompare() {
        if (!fedCompare.size || !options.loadBars)
            return;
        const token = loadToken, load = options.loadBars;
        const fresh = await Promise.all(compare.map(async (series) => fedCompare.has(series.label) ? { ...series, bars: await load(resolution, series.label) } : series));
        if (token === loadToken)
            setCompareSeries(fresh);
    }
    function setCompareSeries(series) {
        compare = series;
        buildCompareRows();
        chart.setCompare(series);
    }
    // Picks a second symbol: one already on the chart, or (with a datafeed) any symbol the search finds.
    function pickSymbol(heading, onPick) {
        const existing = compare.map(series => series.label);
        const select = h("select", { className: "gc-field", "aria-label": t("Symbol on the chart") }, ...existing.map(label => h("option", { value: label }, label)));
        const query = h("input", { className: "gc-field", placeholder: t("Search symbols"), "aria-label": t("Search symbols") });
        const results = h("div", { className: "gc-results", role: "listbox" });
        let picked = existing[0] ?? null;
        // The dialog refuses Ok while a field is marked invalid, so nothing picked means Ok does nothing.
        if (!picked)
            query.setAttribute("aria-invalid", "true");
        let searchToken = 0;
        query.addEventListener("input", async () => {
            if (!options.searchSymbols)
                return;
            const token = ++searchToken;
            const found = await options.searchSymbols(query.value.trim());
            if (token !== searchToken)
                return;
            results.replaceChildren(...found.slice(0, 20).map(result => h("button", {
                type: "button", className: "gc-btn", role: "option",
                onclick: () => { picked = result.symbol; query.value = result.symbol; query.removeAttribute("aria-invalid"); results.replaceChildren(); },
            }, h("strong", {}, result.symbol), h("span", { className: "gc-meta" }, result.description ?? ""))));
        });
        select.addEventListener("change", () => { picked = select.value; query.value = ""; });
        const body = h("div", {}, existing.length ? h("label", { className: "gc-form-row" }, h("span", {}, t("On the chart")), select) : null, options.searchSymbols && options.loadBars ? h("div", {}, query, results) : null, !existing.length && !options.searchSymbols ? h("p", { className: "gc-meta gc-empty" }, t("Pass compare series or a symbol search to pick a second symbol")) : null);
        openDialog(root, heading, [{ label: t("Symbol"), body }], {
            onOk() {
                if (!picked)
                    throw new Error("pick a symbol first");
                const label = picked;
                const add = existing.includes(label) ? Promise.resolve() : addFedCompare(label);
                add.then(() => onPick(label), error => toast(t("Could not load {symbol}: {error}", { symbol: label, error: error instanceof Error ? error.message : String(error) })));
            },
        });
    }
    // Symbol search: a dialog with live results, arrow keys to move, Enter to pick.
    const search = h("form", { className: "gc-floating gc-search", hidden: true, role: "dialog", "aria-label": t("Symbol search") });
    const searchInput = h("input", { className: "gc-field", placeholder: t("Symbol, e.g. BTCUSD"), "aria-label": t("Search symbols"), autocomplete: "off" });
    const results = h("div", { role: "listbox", className: "gc-results" });
    search.append(searchInput, results);
    let searchToken = 0;
    async function runSearch() {
        if (!options.searchSymbols)
            return;
        const token = ++searchToken;
        const found = await options.searchSymbols(searchInput.value.trim());
        if (token !== searchToken)
            return;
        results.replaceChildren(...found.slice(0, 50).map((item, i) => h("button", {
            type: "button", className: "gc-btn", role: "option", "aria-selected": String(i === 0),
            onclick: () => { search.hidden = true; void setSymbol(item.symbol); },
        }, h("b", {}, item.symbol), h("span", {}, item.description ?? ""), h("span", { className: "gc-meta" }, [item.exchange, item.type].filter(Boolean).join(" · ")))));
        if (!found.length)
            results.append(h("span", { className: "gc-meta gc-empty" }, t("No symbols match")));
    }
    searchInput.addEventListener("input", () => void runSearch());
    searchInput.addEventListener("keydown", event => {
        const options_ = [...results.querySelectorAll("[role=option]")];
        const index = options_.findIndex(item => item.getAttribute("aria-selected") === "true");
        if (event.key === "Escape") {
            search.hidden = true;
            chart.focus();
            return;
        }
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp")
            return;
        event.preventDefault();
        const next = (index + (event.key === "ArrowDown" ? 1 : -1) + options_.length) % options_.length;
        options_.forEach((item, i) => item.setAttribute("aria-selected", String(i === next)));
        options_[next]?.scrollIntoView({ block: "nearest" });
    });
    search.addEventListener("submit", event => {
        event.preventDefault();
        (results.querySelector("[aria-selected=true]") ?? results.querySelector("[role=option]"))?.click();
    });
    searchInput.addEventListener("blur", () => setTimeout(() => { if (!search.contains(document.activeElement))
        search.hidden = true; }, 150));
    function openSearch(initial = "") {
        if (!options.searchSymbols)
            return false;
        search.hidden = false;
        searchInput.value = initial;
        searchInput.focus();
        void runSearch();
        return true;
    }
    const symbolButton = options.searchSymbols ? button(t("Symbol search (Ctrl+K)"), symbol || t("Symbol"), () => openSearch(), { className: "gc-btn gc-symbol" }) : null;
    // Typing a number (or a comma) anywhere in the chart opens a timeframe box, as in other trading terminals.
    const quickBox = h("form", { className: "gc-floating gc-quick", hidden: true });
    const quickInput = h("input", { className: "gc-field", "aria-label": t("Timeframe"), placeholder: "15, 4h, 1D, 1W", autocomplete: "off" });
    const quickHint = h("span", { className: "gc-meta" }, t("Enter to apply"));
    quickBox.append(quickInput, quickHint);
    quickBox.addEventListener("submit", event => {
        event.preventDefault();
        try {
            const target = normalizeResolution(quickInput.value);
            if (!available(target))
                throw new Error("needs finer data");
            quickBox.hidden = true;
            void setResolution(target);
        }
        catch {
            // Invalid input stays in the box, marked, so the user can correct it.
            quickInput.setAttribute("aria-invalid", "true");
            quickHint.textContent = t("Try 15, 4h, 1D, 1W or 1M");
        }
    });
    quickInput.addEventListener("keydown", event => { if (event.key === "Escape") {
        quickBox.hidden = true;
        chart.focus();
    } });
    quickInput.addEventListener("blur", () => { quickBox.hidden = true; });
    function openQuick(initial) {
        quickInput.value = initial;
        quickInput.removeAttribute("aria-invalid");
        quickHint.textContent = t("Enter to apply");
        quickBox.hidden = false;
        quickInput.focus();
    }
    // Toolbar.
    if (symbolButton)
        toolbar.append(symbolButton, h("span", { className: "gc-sep" }));
    toolbar.append(intervalSlot);
    if (on("intervals"))
        toolbar.append(h("span", { className: "gc-sep" }));
    let styleSummary = null;
    if (on("styles") && styles.length > 1) {
        const grid = h("div", { className: "gc-grid", role: "menu", "aria-label": t("Chart type") });
        const { details, head } = popover(t("Chart type"), [], grid);
        styleSummary = head;
        for (const item of styles)
            grid.append(h("button", {
                type: "button", className: "gc-btn", role: "menuitemradio", "data-style": item.style,
                onclick: () => { chart.setState({ style: item.style }); details.removeAttribute("open"); },
            }, icon(STYLE_ICONS[item.style]), t(item.label)));
        toolbar.append(details);
    }
    let indicatorsMenu = null;
    if (on("indicators") && offered.length) {
        const list = h("div");
        const search = h("input", { className: "gc-field", placeholder: t("Search indicators"), "aria-label": t("Search indicators") });
        const { details } = popover(t("Indicators"), [icon(UI_ICONS.indicators), h("span", { className: "gc-label" }, t("Indicators"))], h("div", {}, search, list));
        indicatorsMenu = details;
        const sections = [["price", t("On the price chart"), UI_ICONS.overlay], ["own", t("In their own pane"), UI_ICONS.pane]].map(([pane, heading, glyph]) => {
            const head = h("span", { className: "gc-menu-head" }, heading);
            const items = offered.filter(item => item.pane === pane).map(item => {
                const row = h("button", { type: "button", className: "gc-btn", onclick: () => {
                        details.removeAttribute("open");
                        if (item.needs === "symbol")
                            pickSymbol(t("{indicator}: second symbol", { indicator: t(item.name) }), label => chart.addIndicator(item.id, {}, label));
                        else
                            chart.addIndicator(item.id);
                    } }, icon(glyph), h("span", {}, t(item.name)), h("span", { className: "gc-meta" }, item.id));
                // English name stays searchable next to the translated one, so either finds it.
                return { row, text: `${item.id} ${item.name} ${t(item.name)}`.toLowerCase() };
            });
            list.append(head, ...items.map(item => item.row));
            return { head, items };
        });
        const empty = h("span", { className: "gc-menu-head", hidden: true }, t("No indicator matches"));
        list.append(empty);
        search.addEventListener("input", () => {
            const query = search.value.toLowerCase();
            let any = false;
            for (const section of sections) {
                let shown = 0;
                for (const item of section.items) {
                    item.row.hidden = !item.text.includes(query);
                    if (!item.row.hidden)
                        shown++;
                }
                section.head.hidden = !shown;
                any ||= shown > 0;
            }
            empty.hidden = any;
        });
        details.addEventListener("toggle", () => { if (details.open)
            search.focus(); });
        toolbar.append(details);
    }
    const modeButtons = new Map();
    if (on("scale")) {
        const group = h("span", { className: "gc-segmented", role: "group", "aria-label": t("Price scale") });
        for (const [mode, label, content] of [["linear", t("Linear scale"), t("Lin")], ["log", t("Logarithmic scale (Alt+L)"), t("Log")], ["percent", t("Percent scale (Alt+P)"), icon(UI_ICONS.percent)]]) {
            const control = button(label, content, () => chart.setState({ priceMode: mode }));
            modeButtons.set(mode, control);
            group.append(control);
        }
        toolbar.append(h("span", { className: "gc-sep" }), group);
    }
    const volumeButton = on("volume") ? button(t("Volume"), icon(UI_ICONS.volume), () => chart.setState({ volume: !state.volume })) : null;
    if (volumeButton)
        toolbar.append(volumeButton);
    let undoButton = null, redoButton = null;
    if (on("history") && drawingsOn) {
        undoButton = button(t("Undo (Ctrl+Z)"), icon(UI_ICONS.undo), () => chart.undo());
        redoButton = button(t("Redo (Ctrl+Y)"), icon(UI_ICONS.redo), () => chart.redo());
        toolbar.append(h("span", { className: "gc-sep" }), undoButton, redoButton);
    }
    for (const extra of options.toolbarButtons ?? []) {
        if (!extra.label || typeof extra.onClick !== "function")
            throw new Error("toolbar buttons need a label and an onClick function");
        toolbar.append(button(extra.label, extra.icon ? icon(extra.icon) : extra.text ?? extra.label, () => extra.onClick()));
    }
    const end = h("span", { className: "gc-toolbar-end" });
    toolbar.append(end);
    // Layouts: save the whole chart under a name (Ctrl+S), reopen one (.), and keep indicator sets as templates.
    const store = options.layoutStore ?? localLayoutStore(options.storageKey ? `${options.storageKey}:saved` : undefined);
    let layoutMenu = null;
    let layoutList = null;
    let layoutName = null;
    if (on("layouts")) {
        layoutList = h("div");
        layoutName = h("input", { className: "gc-field", placeholder: t("Layout name"), "aria-label": t("Layout name") });
        const saveRow = h("form", { className: "gc-form-row" }, layoutName, h("button", { type: "submit", className: "gc-btn" }, t("Save")));
        saveRow.addEventListener("submit", event => { event.preventDefault(); void saveItem("layout", layoutName.value); });
        const templateName = h("input", { className: "gc-field", placeholder: t("Template name"), "aria-label": t("Indicator template name") });
        const templateRow = h("form", { className: "gc-form-row" }, templateName, h("button", { type: "submit", className: "gc-btn" }, t("Save")));
        templateRow.addEventListener("submit", event => { event.preventDefault(); void saveItem("template", templateName.value).then(() => { templateName.value = ""; }); });
        const pop = popover(t("Layouts (Ctrl+S save, . open)"), [icon(UI_ICONS.layout), h("span", { className: "gc-label" }, t("Layouts"))], h("div", { className: "gc-layouts" }, h("span", { className: "gc-menu-head" }, t("Save layout")), saveRow, h("span", { className: "gc-menu-head" }, t("Save indicators as template")), templateRow, layoutList));
        layoutMenu = pop.details;
        pop.details.addEventListener("toggle", () => { if (pop.details.open)
            void renderSaved(); });
        toolbar.insertBefore(pop.details, end);
    }
    async function saveItem(kind, rawName) {
        const name = rawName.trim();
        if (!name) {
            (kind === "layout" ? layoutName : null)?.setAttribute("aria-invalid", "true");
            return;
        }
        const existing = (await store.list(kind)).find(item => item.name === name);
        const content = kind === "layout" ? JSON.stringify({ state, resolution }) : JSON.stringify(state.indicators.map(({ id, params, visible }) => ({ id, params, visible })));
        await store.save({ id: existing?.id ?? crypto.randomUUID(), name, kind, savedAt: Date.now(), content });
        toast(kind === "layout" ? t("Layout \"{name}\" saved", { name }) : t("Template \"{name}\" saved", { name }));
        await renderSaved();
    }
    async function applyItem(item) {
        if (item.kind === "layout") {
            const saved = JSON.parse(item.content);
            const next = parseState(saved.state);
            chart.setState(next);
            if (saved.resolution && available(normalizeResolution(saved.resolution)))
                await setResolution(saved.resolution);
        }
        else {
            const saved = JSON.parse(item.content);
            // Templates replace the current indicators; parseState validates every id and parameter.
            chart.setState(parseState({ ...state, indicators: saved.map(entry => ({ ...entry, uid: crypto.randomUUID() })) }));
        }
        toast(t("Loaded \"{name}\"", { name: item.name }));
    }
    async function renderSaved() {
        if (!layoutList)
            return;
        const sections = [];
        for (const [kind, heading] of [["layout", t("Layouts")], ["template", t("Indicator templates")]]) {
            const items = await store.list(kind);
            sections.push(h("span", { className: "gc-menu-head" }, heading));
            if (!items.length)
                sections.push(h("span", { className: "gc-meta gc-empty" }, kind === "layout" ? t("No saved layouts yet") : t("No templates yet")));
            for (const item of items)
                sections.push(h("div", { className: "gc-saved" }, h("button", { type: "button", className: "gc-btn", onclick: () => { layoutMenu?.removeAttribute("open"); void applyItem(item); } }, h("span", {}, item.name), h("span", { className: "gc-meta" }, new Date(item.savedAt).toLocaleDateString())), button(t("Delete {name}", { name: item.name }), icon(UI_ICONS.trash), () => void Promise.resolve(store.remove(item.id)).then(renderSaved), { className: "gc-btn gc-btn-small" })));
        }
        layoutList.replaceChildren(...sections);
    }
    let replayButton = null;
    if (on("replay")) {
        replayButton = button(t("Bar replay"), icon(UI_ICONS.replay), () => {
            setReplay(replay ? null : { index: Math.floor(bars.length * 0.7), playing: false, speed: 2 });
            chart.fit();
        });
        end.append(replayButton);
    }
    if (on("fit"))
        end.append(button(t("Fit all data (Alt+R)"), icon(UI_ICONS.fit), () => chart.fit()));
    if (on("screenshot"))
        end.append(button(t("Save image (Alt+S copies it)"), icon(UI_ICONS.camera), saveImage));
    let panelTab = "data";
    const panelButton = on("panel") ? button(t("Data Window and Object Tree"), icon(UI_ICONS.pane), () => {
        panel.hidden = !panel.hidden;
        pressed(panelButton, !panel.hidden);
        renderPanel();
    }) : null;
    if (panelButton)
        end.append(panelButton);
    if (on("compare") && options.searchSymbols && options.loadBars)
        toolbar.insertBefore(button(t("Compare or add symbol"), icon(UI_ICONS.compare), () => pickSymbol(t("Compare symbol"), () => undefined)), end);
    if (on("settings"))
        end.append(button(t("Chart settings"), icon(UI_ICONS.gear), () => openChartSettings(root, chart, { theme }, next => {
            theme = next;
            if (themeKey)
                localStorage.setItem(themeKey, JSON.stringify(next));
        })));
    if (on("fullscreen"))
        end.append(button(t("Fullscreen"), icon(UI_ICONS.fullscreen), () => {
            if (document.fullscreenElement)
                void document.exitFullscreen();
            else
                void root.requestFullscreen();
        }));
    const zones = [...new Set([...(options.timeZones ?? ["UTC", Intl.DateTimeFormat().resolvedOptions().timeZone]), timeZone])];
    if (on("timezone") && zones.length > 1) {
        const select = h("select", { className: "gc-field", "aria-label": t("Time zone") }, ...zones.map(zone => h("option", { value: zone }, zone)));
        select.value = timeZone;
        select.addEventListener("change", () => { timeZone = select.value; chart.setTimeZone(timeZone); });
        end.append(h("label", { className: "gc-toolbar-end", title: t("Time zone") }, icon(UI_ICONS.globe), select));
    }
    // Drawing tools: each group button shows the tool last picked from it, so a repeat is one click.
    const toolButtons = new Map();
    let cursorButton = null;
    let measureButton = null;
    let stayButton = null;
    // Favourite tools sit on a small floating bar over the chart, one click each.
    const favKey = options.storageKey ? `${options.storageKey}:favorite-tools` : null;
    let favoriteTools = (() => {
        const raw = favKey && localStorage.getItem(favKey);
        try {
            return raw ? JSON.parse(raw).filter((type) => tools.some(item => item.type === type)) : [];
        }
        catch (error) {
            console.warn("Ignoring saved favourite tools:", error);
            return [];
        }
    })();
    const favoritesBar = h("div", { className: "gc-floating gc-favorites", role: "toolbar", "aria-label": t("Favourite drawing tools") });
    function renderFavorites() {
        favoritesBar.hidden = !favoriteTools.length;
        favoritesBar.replaceChildren(...favoriteTools.map(type => button(t(toolOf(type).label), icon(TOOL_ICONS[type]), () => chart.setTool(type))));
        root.querySelectorAll("[data-fav]").forEach(star => {
            const on = favoriteTools.includes(star.dataset.fav);
            star.textContent = on ? "★" : "☆";
            star.setAttribute("aria-pressed", String(on));
            star.title = on ? t("Remove from favourites") : t("Add to favourites");
        });
    }
    function toggleFavoriteTool(type) {
        favoriteTools = favoriteTools.includes(type) ? favoriteTools.filter(item => item !== type) : [...favoriteTools, type];
        if (favKey)
            localStorage.setItem(favKey, JSON.stringify(favoriteTools));
        renderFavorites();
    }
    let zoomButton = null;
    function syncPointer(mode) {
        if (!cursorButton)
            return;
        const current = CURSORS.find(([item]) => item === mode);
        if (current)
            cursorButton.replaceChildren(icon(current[1]));
        pressed(cursorButton, !chart.tool && !!current);
        cursorButton.parentElement.querySelectorAll("[data-mode]").forEach(item => item.setAttribute("aria-checked", String(item.dataset.mode === mode)));
        if (measureButton)
            pressed(measureButton, mode === "measure");
        if (zoomButton)
            pressed(zoomButton, mode === "zoom");
    }
    let magnetButton = null;
    let lockAllButton = null;
    let hideAllButton = null;
    let clearButton = null;
    if (drawingsOn) {
        const side = h("div", { className: "gc-side", role: "toolbar", "aria-label": t("Drawing tools"), "aria-orientation": "vertical" });
        // The rail scrolls when it is taller than the chart, and a scroller clips anything positioned inside it. Its menus
        // therefore anchor to the chart root (CSS) and are placed beside their button here when opened.
        side.addEventListener("toggle", event => {
            const details = event.target;
            if (!(details instanceof HTMLDetailsElement) || !details.open)
                return;
            const menu = details.querySelector(".gc-menu");
            if (!menu)
                return;
            const box = root.getBoundingClientRect(), button = details.firstElementChild.getBoundingClientRect();
            menu.style.left = `${button.right - box.left + 4}px`;
            menu.style.top = `${Math.max(0, Math.min(button.top - box.top, box.height - menu.offsetHeight - 4))}px`;
        }, true);
        // Cursor modes share one button that shows the current one, like the tool groups below it.
        const cursorMenu = h("div", { role: "menu", "aria-label": t("Cursors") }, h("span", { className: "gc-menu-head" }, t("Cursors")));
        const cursorPop = popover(t("Cursor (Esc)"), [icon(UI_ICONS.crosshair)], cursorMenu);
        cursorButton = cursorPop.head;
        for (const [mode, glyph] of CURSORS)
            cursorMenu.append(h("button", {
                type: "button", className: "gc-btn", role: "menuitemradio", "data-mode": mode,
                onclick: () => { chart.setPointerMode(mode); cursorPop.details.removeAttribute("open"); },
            }, icon(glyph), h("span", {}, cursorLabel(mode))));
        measureButton = button(t("Measure (Shift+click)"), icon(UI_ICONS.ruler), () => chart.setPointerMode(chart.pointerMode === "measure" ? "cross" : "measure"));
        zoomButton = button(t("Zoom in: drag a box"), icon(UI_ICONS.zoomIn), () => chart.setPointerMode(chart.pointerMode === "zoom" ? "cross" : "zoom"));
        side.append(cursorPop.details);
        for (const group of new Set(tools.map(item => item.group))) {
            const members = tools.filter(item => item.group === group);
            // `group` stays English: it keys toolButtons and matches TOOLS. Only what renders is translated.
            const menu = h("div", { role: "menu", "aria-label": t(group) }, h("span", { className: "gc-menu-head" }, t(group)));
            const { details, head } = popover(t("{group}: {tool}", { group: t(group), tool: t(members[0].label) }), [icon(TOOL_ICONS[members[0].type])], menu);
            for (const item of members) {
                const star = h("span", { className: "gc-star", role: "button", title: t("Add to favourites"), "data-fav": item.type }, "☆");
                star.addEventListener("click", event => { event.stopPropagation(); toggleFavoriteTool(item.type); });
                menu.append(h("button", {
                    type: "button", className: "gc-btn", role: "menuitem",
                    onclick: () => {
                        chart.setTool(item.type);
                        details.removeAttribute("open");
                    },
                }, icon(TOOL_ICONS[item.type]), h("span", {}, t(item.label)), TOOL_KEYS[item.type] && h("kbd", {}, TOOL_KEYS[item.type].label), star));
            }
            toolButtons.set(group, head);
            side.append(details);
        }
        // Utilities at the foot of the rail, as in other terminals: measure, zoom, magnet, lock all, hide all, remove all.
        stayButton = button(t("Stay in drawing mode"), icon(UI_ICONS.pin), () => {
            chart.stayInDrawingMode = !chart.stayInDrawingMode;
            pressed(stayButton, chart.stayInDrawingMode);
        });
        pressed(stayButton, false);
        const foot = h("div", { className: "gc-side-foot" }, measureButton, zoomButton, stayButton);
        if (on("magnet")) {
            const menu = h("div", { role: "menu", "aria-label": t("Magnet") }, h("span", { className: "gc-menu-head" }, t("Magnet")));
            const pop = popover(t("Magnet: snap to OHLC (hold Ctrl to flip while drawing)"), [icon(UI_ICONS.magnet)], menu);
            magnetButton = pop.head;
            for (const [label, magnet, magnetMode] of [[t("Off"), false, state.magnetMode], [t("Weak: snap when close"), true, "weak"], [t("Strong: always snap"), true, "strong"]]) {
                menu.append(h("button", {
                    type: "button", className: "gc-btn", role: "menuitemradio", "data-magnet": magnet ? magnetMode : "off",
                    onclick: () => { chart.setState(magnet ? { magnet, magnetMode } : { magnet }); pop.details.removeAttribute("open"); },
                }, label));
            }
            foot.append(pop.details);
        }
        lockAllButton = button(t("Lock all drawings"), icon(UI_ICONS.lock), () => chart.lockAllDrawings(!state.drawings.every(item => item.locked)));
        hideAllButton = button(t("Hide all drawings (Ctrl+Alt+H)"), icon(UI_ICONS.eyeOff), () => chart.setState({ drawingsHidden: !state.drawingsHidden }));
        if (on("history"))
            clearButton = button(t("Remove all drawings"), icon(UI_ICONS.trash), () => chart.clearDrawings());
        foot.append(lockAllButton, hideAllButton, ...clearButton ? [clearButton] : []);
        side.append(foot);
        body.prepend(side);
    }
    // Legend: built once, then only text nodes change as the crosshair moves.
    const text = () => h("b");
    const fields = { title: h("span", { className: "gc-legend-title" }), time: h("span"), open: text(), high: text(), low: text(), close: text(), change: h("span"), volume: text() };
    const volumeLabel = h("span", {}, `${t("Vol")} `, fields.volume);
    const mainRow = h("div", { className: "gc-legend-row" }, fields.title, fields.time, h("span", {}, `${t("O")} `, fields.open), h("span", {}, `${t("H")} `, fields.high), h("span", {}, `${t("L")} `, fields.low), h("span", {}, `${t("C")} `, fields.close), fields.change, volumeLabel);
    const compareRows = h("div");
    const overlayLegends = h("div");
    if (on("legend"))
        legend.append(mainRow, compareRows, overlayLegends);
    const indicatorRows = new Map();
    let compareFields = [];
    let compare = options.compare ?? [];
    function buildCompareRows() {
        compareRows.replaceChildren();
        compareFields = compare.map(series => {
            const dot = h("span", { className: "gc-dot" }), close = text(), change = h("span");
            compareRows.append(h("div", { className: "gc-legend-row" }, dot, h("span", { className: "gc-legend-title" }, series.label), close, change));
            return { dot, close, change };
        });
    }
    function buildIndicatorLegends() {
        if (!on("legend"))
            return;
        indicatorRows.clear();
        overlayLegends.replaceChildren();
        paneLegends.replaceChildren();
        for (const item of state.indicators) {
            const definition = indicator(item.id);
            const params = definition.params.map(param => item.params[param.key] ?? param.default);
            const values = h("span", { className: "gc-legend-values" });
            // Inputs, plot styling and pane placement live in one dialog, as the properties dialog does elsewhere.
            const settings = button(t("Settings"), icon(UI_ICONS.gear), () => openIndicatorSettings(root, chart, item.uid), { className: "gc-btn gc-btn-small" });
            const row = h("div", { className: "gc-legend-item" }, h("div", { className: "gc-legend-row" }, h("span", { className: item.visible ? "gc-legend-title" : "gc-hidden" }, `${t(definition.name)}${params.length ? ` ${params.join(" ")}` : ""}${item.symbol ? ` ${item.symbol}` : ""}`), item.visible && values, h("span", { className: "gc-actions" }, button(item.visible ? t("Hide") : t("Show"), icon(item.visible ? UI_ICONS.eye : UI_ICONS.eyeOff), () => chart.updateIndicator(item.uid, { visible: !item.visible }), { className: "gc-btn gc-btn-small" }), settings, button(t("Remove"), icon(UI_ICONS.close), () => chart.removeIndicator(item.uid), { className: "gc-btn gc-btn-small" }))));
            indicatorRows.set(item.uid, { row, values });
            if ((item.pane ?? definition.pane) === "price")
                overlayLegends.append(row);
            else
                paneLegends.append(h("div", { className: "gc-legend", "data-uid": item.uid }, row));
        }
        placePaneLegends(lastPanes);
    }
    // Rebuilt legends need positions too, and the layout callback only fires when panes move.
    let lastPanes = [];
    function placePaneLegends(panes) {
        lastPanes = panes;
        // A pane squeezed to nothing (another one is maximised) hides its legend instead of stacking it on a neighbour's.
        for (const pane of panes) {
            const box = pane.uid ? paneLegends.querySelector(`[data-uid="${CSS.escape(pane.uid)}"]`) : legend;
            if (!box)
                continue;
            box.style.visibility = pane.height < 16 ? "hidden" : "";
            if (pane.uid)
                box.style.top = `${pane.top + 2}px`;
        }
    }
    function updateLegend(info) {
        if (!on("legend"))
            return;
        mainRow.hidden = !info;
        if (!info)
            return;
        const precision = pricePrecision(bars);
        const { bar } = info;
        fields.title.textContent = title ?? "";
        fields.time.textContent = formatTime(bar.time, timeZone);
        fields.open.textContent = formatPrice(bar.open, precision);
        fields.high.textContent = formatPrice(bar.high, precision);
        fields.low.textContent = formatPrice(bar.low, precision);
        fields.close.textContent = formatPrice(bar.close, precision);
        const direction = bar.close >= bar.open ? "gc-up" : "gc-down";
        fields.open.className = fields.high.className = fields.low.className = fields.close.className = direction;
        // Brick styles have no fixed time step, so a bar-to-bar change means nothing there.
        const previous = info.index > 0 && !BRICKS.includes(state.style) ? info.previous : null;
        if (previous) {
            const change = bar.close - previous.close;
            fields.change.textContent = `${change >= 0 ? "+" : ""}${formatPrice(change, precision)} (${(change / previous.close * 100).toFixed(2)}%)`;
            fields.change.className = change >= 0 ? "gc-up" : "gc-down";
        }
        else
            fields.change.textContent = "";
        volumeLabel.hidden = bar.volume == null;
        if (bar.volume != null)
            fields.volume.textContent = formatVolume(bar.volume);
        info.compare.forEach((item, i) => {
            const target = compareFields[i];
            if (!target)
                return;
            target.dot.style.background = item.color;
            target.close.textContent = item.close == null ? "—" : formatPrice(item.close, precision);
            target.change.textContent = item.change == null ? "" : `${item.change >= 0 ? "+" : ""}${item.change.toFixed(2)}%`;
            target.change.className = (item.change ?? 0) >= 0 ? "gc-up" : "gc-down";
        });
        for (const entry of info.indicators) {
            const row = indicatorRows.get(entry.uid);
            if (!row)
                continue;
            // Value spans are reused; the count only changes when the indicator is rebuilt.
            while (row.values.childElementCount < entry.values.length)
                row.values.append(h("span"));
            entry.values.forEach((value, i) => {
                const span = row.values.children[i];
                span.style.color = value.color;
                span.textContent = value.value == null ? "—" : formatPrice(value.value, Math.abs(value.value) >= 100 ? 2 : 4);
            });
        }
    }
    const panelTabs = h("div", { className: "gc-panel-tabs", role: "tablist" });
    const panelBody = h("div", { className: "gc-panel-body" });
    panel.append(panelTabs, panelBody);
    let lastInfo = null;
    function renderPanel() {
        if (panel.hidden)
            return;
        panelTabs.replaceChildren(...[["data", t("Data Window")], ["objects", t("Object Tree")]].map(([id, label]) => h("button", {
            type: "button", className: "gc-btn", role: "tab", "aria-selected": String(panelTab === id),
            onclick: () => { panelTab = id; renderPanel(); },
        }, label)));
        if (panelTab === "data")
            renderData(lastInfo);
        else
            renderObjects();
    }
    // Rebuilt per crosshair move: a few dozen rows, cheap next to the canvas frame it rides along with.
    function renderData(info) {
        lastInfo = info;
        if (!info) {
            panelBody.replaceChildren(h("p", { className: "gc-meta gc-empty" }, t("Move over the chart to read values")));
            return;
        }
        const precision = pricePrecision(bars);
        const row = (label, value, color) => {
            const cell = h("span", {}, value);
            if (color)
                cell.style.color = color;
            return h("div", { className: "gc-data-row" }, h("span", { className: "gc-meta" }, label), cell);
        };
        const { bar } = info;
        const rows = [h("span", { className: "gc-menu-head" }, title ?? symbol ?? t("Series")),
            row(t("Date"), formatTime(bar.time, timeZone, true)), row(t("Open"), formatPrice(bar.open, precision)), row(t("High"), formatPrice(bar.high, precision)),
            row(t("Low"), formatPrice(bar.low, precision)), row(t("Close"), formatPrice(bar.close, precision))];
        if (info.previous) {
            const change = bar.close - info.previous.close;
            rows.push(row(t("Change"), `${change >= 0 ? "+" : ""}${formatPrice(change, precision)} (${(change / info.previous.close * 100).toFixed(2)}%)`, change >= 0 ? "var(--gc-up)" : "var(--gc-down)"));
        }
        if (bar.volume != null)
            rows.push(row(t("Volume"), formatVolume(bar.volume)));
        for (const entry of info.indicators) {
            const instance = state.indicators.find(item => item.uid === entry.uid);
            if (!instance)
                continue;
            rows.push(h("span", { className: "gc-menu-head" }, t(indicator(instance.id).name)));
            for (const value of entry.values)
                rows.push(row(t(value.label), value.value == null ? "—" : formatPrice(value.value, Math.abs(value.value) >= 100 ? 2 : 4), value.color || undefined));
        }
        panelBody.replaceChildren(...rows);
    }
    function renderObjects() {
        const rows = [];
        const small = { className: "gc-btn gc-btn-small" };
        rows.push(h("span", { className: "gc-menu-head" }, t("Indicators ({count})", { count: state.indicators.length })));
        for (const item of state.indicators)
            rows.push(h("div", { className: "gc-object" }, h("span", {}, t(indicator(item.id).name)), button(item.visible ? t("Hide") : t("Show"), icon(item.visible ? UI_ICONS.eye : UI_ICONS.eyeOff), () => chart.updateIndicator(item.uid, { visible: !item.visible }), small), button(t("Remove"), icon(UI_ICONS.close), () => chart.removeIndicator(item.uid), small)));
        rows.push(h("span", { className: "gc-menu-head" }, t("Drawings ({count})", { count: state.drawings.length })));
        // Newest on top, as it draws on top.
        for (const drawing of [...state.drawings].reverse())
            rows.push(h("div", { className: "gc-object" }, icon(TOOL_ICONS[drawing.type]), h("span", {}, t(toolOf(drawing.type).label)), button(drawing.hidden ? t("Show") : t("Hide"), icon(drawing.hidden ? UI_ICONS.eyeOff : UI_ICONS.eye), () => chart.setDrawingHidden(drawing.id, !drawing.hidden), small), button(drawing.locked ? t("Unlock") : t("Lock"), icon(drawing.locked ? UI_ICONS.lock : UI_ICONS.unlock), () => chart.updateDrawing(drawing.id, { locked: !drawing.locked }), small), button(t("Remove"), icon(UI_ICONS.close), () => chart.deleteDrawing(drawing.id), small)));
        if (!state.drawings.length)
            rows.push(h("p", { className: "gc-meta gc-empty" }, t("No drawings yet")));
        panelBody.replaceChildren(...rows);
    }
    // Drawing templates: named styles per tool, one optionally the default for new drawings of that tool.
    const templatesKey = options.storageKey ? `${options.storageKey}:drawing-templates` : null;
    let templates = loadTemplates(templatesKey);
    const applyDefaults = () => {
        chart.drawingDefaults = Object.fromEntries(Object.entries(templates).flatMap(([type, entry]) => entry.default && entry.styles[entry.default] ? [[type, entry.styles[entry.default]]] : []));
    };
    const saveTemplates = () => { if (templatesKey)
        localStorage.setItem(templatesKey, JSON.stringify(templates)); applyDefaults(); };
    function openTemplates(drawing) {
        const type = drawing.type;
        const list = h("div", { className: "gc-saved" });
        const render = () => {
            const entry = templates[type] ?? { styles: {} };
            const names = Object.keys(entry.styles);
            list.replaceChildren(...names.length ? names.map(name => h("div", { className: "gc-object" }, h("span", {}, name === entry.default ? t("{name} (default)", { name }) : name), h("button", { type: "button", className: "gc-btn gc-btn-small", onclick: () => chart.updateDrawing(drawing.id, entry.styles[name]) }, t("Apply")), h("button", { type: "button", className: "gc-btn gc-btn-small", onclick: () => {
                    templates = { ...templates, [type]: { ...entry, default: entry.default === name ? undefined : name } };
                    saveTemplates();
                    render();
                } }, entry.default === name ? t("Unset default") : t("Set default")), h("button", { type: "button", className: "gc-btn gc-btn-small", onclick: () => {
                    const { [name]: _gone, ...styles } = entry.styles;
                    templates = { ...templates, [type]: { styles, default: entry.default === name ? undefined : entry.default } };
                    saveTemplates();
                    render();
                } }, t("Delete")))) : [h("p", { className: "gc-meta gc-empty" }, t("No templates for this tool yet"))]);
        };
        const name = h("input", { className: "gc-field", placeholder: t("Template name"), "aria-label": t("Template name"), maxlength: 60 });
        const save = h("button", { type: "button", className: "gc-btn", onclick: () => {
                const label = name.value.trim();
                if (!label) {
                    name.setAttribute("aria-invalid", "true");
                    name.focus();
                    return;
                }
                name.removeAttribute("aria-invalid");
                const entry = templates[type] ?? { styles: {} };
                templates = { ...templates, [type]: { ...entry, styles: { ...entry.styles, [label]: pickStyle(drawing) } } };
                name.value = "";
                saveTemplates();
                render();
            } }, t("Save current style"));
        render();
        openDialog(root, t("{tool} templates", { tool: t(toolOf(type).label) }), [{ label: t("Templates"), body: h("div", {}, list, h("div", { className: "gc-form-row" }, name, save)) }], { onOk() { } });
    }
    // Floating bar for the selected drawing.
    const drawBar = h("div", { className: "gc-floating gc-drawbar", role: "toolbar", "aria-label": t("Drawing settings"), hidden: true });
    overlays.append(drawBar);
    function showDrawingBar(drawing) {
        drawBar.hidden = !drawing;
        if (!drawing)
            return;
        const update = (patch) => chart.updateDrawing(drawing.id, patch);
        // Canvas cannot read var(); resolve the swatch's token to a concrete colour where it renders.
        const resolve = (token, element) => {
            const probe = h("span");
            probe.style.color = `var(${token})`;
            element.append(probe);
            const color = getComputedStyle(probe).color;
            probe.remove();
            return color;
        };
        const swatches = SWATCHES.map(token => {
            const swatch = h("button", { type: "button", className: "gc-swatch", title: token.slice(5), "aria-label": t("Colour {name}", { name: token.slice(5) }) });
            swatch.style.background = `var(${token})`;
            swatch.addEventListener("click", () => update({ color: resolve(token, swatch) }));
            return swatch;
        });
        const widths = [1, 2, 3, 4].map(width => {
            const control = button(t("Line width {width}px", { width }), icon(lineGlyph(width, "solid")), () => update({ width }));
            pressed(control, drawing.width === width);
            return control;
        });
        const lineStyles = LINE_STYLES.map(style => {
            const control = button(t("{style} line", { style: lineStyleName(style) }), icon(lineGlyph(2, style)), () => update({ style }));
            pressed(control, drawing.style === style);
            return control;
        });
        let input = null;
        if (TEXT_TOOLS.has(drawing.type)) {
            input = h("input", { className: "gc-field", "aria-label": t("Text"), value: drawing.text });
            input.addEventListener("change", () => update({ text: input.value }));
        }
        const lock = button(drawing.locked ? t("Unlock") : t("Lock"), icon(drawing.locked ? UI_ICONS.lock : UI_ICONS.unlock), () => update({ locked: !drawing.locked }));
        pressed(lock, drawing.locked);
        const focused = document.activeElement === drawBar.querySelector("input");
        drawBar.replaceChildren(h("span", { className: "gc-btn", title: t(toolOf(drawing.type).label) }, icon(TOOL_ICONS[drawing.type])), h("span", { className: "gc-sep" }), ...swatches, h("span", { className: "gc-sep" }), ...widths, h("span", { className: "gc-sep" }), ...lineStyles, ...(input ? [input] : []), h("span", { className: "gc-sep" }), lock, button(t("Delete (Del)"), icon(UI_ICONS.trash), () => chart.deleteDrawing(drawing.id)));
        if (focused)
            input?.focus();
    }
    // Bar replay: the chart only ever sees bars up to the replay cursor.
    // Shown only once the newest bar has scrolled off the right edge.
    const latestButton = button(t("Scroll to latest bar"), icon(UI_ICONS.next), () => chart.scrollToLatest(), { className: "gc-btn gc-latest", hidden: true });
    overlays.append(latestButton);
    overlays.append(quickBox, search, favoritesBar);
    // Footer: date-range presets pick a sensible timeframe and frame that span; the clock shows the chart's time zone.
    if (on("ranges")) {
        for (const range of RANGES)
            footer.append(button(range.id === "ALL" ? t("All data") : t("Last {range}", { range: range.label }), range.id === "ALL" ? t("All") : range.label, () => void showRange(range.id), { className: "gc-btn gc-btn-small" }));
    }
    const clockText = h("span", { className: "gc-meta gc-clock" });
    footer.append(clockText);
    const tickClock = () => { clockText.textContent = `${formatTime(Date.now(), timeZone, true)} (${timeZone})`; };
    tickClock();
    const clockTimer = window.setInterval(tickClock, 1000);
    cleanup.push(() => clearInterval(clockTimer));
    async function showRange(id) {
        if (id === "ALL") {
            chart.fit();
            return;
        }
        const wanted = rangeResolution(id);
        // Use the suggested timeframe when it can be produced, otherwise the finest one available.
        const target = available(wanted) ? wanted : base;
        if (target !== resolution)
            await setResolution(target);
        const latest = bars.at(-1)?.time;
        if (latest === undefined)
            return;
        chart.setVisibleRange(rangeStart(id, latest), latest);
    }
    const replayBar = h("div", { className: "gc-floating gc-replay", role: "toolbar", "aria-label": t("Bar replay"), hidden: true });
    const playButton = button(t("Play"), icon(UI_ICONS.play), () => replay && setReplay({ ...replay, playing: !replay.playing }));
    const nextButton = button(t("Next bar"), icon(UI_ICONS.next), () => replay && setReplay({ ...replay, playing: false, index: Math.min(bars.length - 1, replay.index + 1) }));
    const slider = h("input", { type: "range", min: 1, "aria-label": t("Replay position") });
    slider.addEventListener("input", () => replay && setReplay({ ...replay, playing: false, index: slider.valueAsNumber }));
    const speed = h("select", { className: "gc-field", "aria-label": t("Replay speed") }, ...SPEEDS.map(value => h("option", { value }, `${value}×`)));
    speed.addEventListener("change", () => replay && setReplay({ ...replay, speed: Number(speed.value) }));
    const replayTime = h("span", { className: "gc-meta" });
    replayBar.append(playButton, nextButton, slider, speed, replayTime, button(t("Exit replay"), icon(UI_ICONS.close), () => setReplay(null)));
    overlays.append(replayBar);
    function setReplay(next) {
        const restart = next?.playing !== replay?.playing || next?.speed !== replay?.speed;
        replay = next ? { ...next, index: Math.max(1, Math.min(bars.length - 1, next.index)) } : null;
        if (replay && replay.index >= bars.length - 1)
            replay.playing = false;
        if (restart || !replay?.playing) {
            clearInterval(replayTimer);
            replayTimer = 0;
            if (replay?.playing)
                replayTimer = window.setInterval(() => replay && setReplay({ ...replay, index: replay.index + 1 }), 1000 / replay.speed);
        }
        replayBar.hidden = !replay;
        if (replayButton)
            pressed(replayButton, !!replay);
        if (replay) {
            playButton.replaceChildren(icon(replay.playing ? UI_ICONS.pause : UI_ICONS.play));
            playButton.title = replay.playing ? t("Pause") : t("Play");
            playButton.setAttribute("aria-label", playButton.title);
            playButton.disabled = nextButton.disabled = replay.index >= bars.length - 1;
            slider.max = String(bars.length - 1);
            slider.value = String(replay.index);
            speed.value = String(replay.speed);
            replayTime.textContent = formatTime(bars[replay.index].time, timeZone);
        }
        chart.setBars(replay ? bars.slice(0, replay.index + 1) : bars);
    }
    function sync() {
        if (styleSummary) {
            const current = CHART_STYLES.find(item => item.style === state.style);
            styleSummary.replaceChildren(icon(STYLE_ICONS[state.style]), h("span", { className: "gc-label" }, t(current.label)));
            styleSummary.parentElement.querySelectorAll("[data-style]").forEach(item => item.setAttribute("aria-checked", String(item.dataset.style === state.style)));
        }
        modeButtons.forEach((control, mode) => pressed(control, state.priceMode === mode));
        if (volumeButton)
            pressed(volumeButton, state.volume);
        if (magnetButton) {
            pressed(magnetButton, state.magnet);
            magnetButton.parentElement.querySelectorAll("[data-magnet]").forEach(item => item.setAttribute("aria-checked", String(item.dataset.magnet === (state.magnet ? state.magnetMode : "off"))));
        }
        if (clearButton)
            clearButton.disabled = !state.drawings.length;
        if (undoButton)
            undoButton.disabled = !chart.canUndo;
        if (redoButton)
            redoButton.disabled = !chart.canRedo;
        if (lockAllButton) {
            const all = state.drawings.length > 0 && state.drawings.every(item => item.locked);
            pressed(lockAllButton, all);
            lockAllButton.disabled = !state.drawings.length;
            lockAllButton.replaceChildren(icon(all ? UI_ICONS.lock : UI_ICONS.unlock));
        }
        if (hideAllButton) {
            pressed(hideAllButton, state.drawingsHidden);
            hideAllButton.replaceChildren(icon(state.drawingsHidden ? UI_ICONS.eyeOff : UI_ICONS.eye));
        }
    }
    // Chart-wide shortcuts while focus is anywhere inside the chart. Typing in a field never triggers them.
    root.addEventListener("keydown", event => {
        // The canvas handles its own keys first; anything it consumed stops here.
        if (event.defaultPrevented || event.target.closest("input, select, textarea"))
            return;
        const mod = event.ctrlKey || event.metaKey;
        if (mod && !event.altKey && event.code === "KeyK" && openSearch()) {
            event.preventDefault();
            return;
        }
        // Typing a letter starts a symbol search pre-filled with it.
        if (!mod && !event.altKey && /^[a-zA-Z]$/.test(event.key) && openSearch(event.key.toUpperCase())) {
            event.preventDefault();
            return;
        }
        if (layoutMenu && mod && !event.altKey && event.code === "KeyS") {
            event.preventDefault();
            layoutMenu.open = true;
            layoutName?.focus();
            return;
        }
        if (layoutMenu && event.key === "." && !mod && !event.altKey) {
            event.preventDefault();
            layoutMenu.open = true;
            return;
        }
        if (mod && event.altKey && event.code === "KeyH") {
            event.preventDefault();
            chart.setState({ drawingsHidden: !state.drawingsHidden });
            return;
        }
        if (on("intervals") && !event.altKey && !event.ctrlKey && !event.metaKey && (/^[0-9]$/.test(event.key) || event.key === ",")) {
            event.preventDefault();
            openQuick(event.key === "," ? "" : event.key);
            return;
        }
        if (event.key === "/" && !event.altKey && !event.ctrlKey && !event.metaKey) {
            if (!indicatorsMenu)
                return;
            event.preventDefault();
            indicatorsMenu.open = true;
            return;
        }
        if (!event.altKey || event.ctrlKey || event.metaKey)
            return;
        const entry = Object.entries(TOOL_KEYS).find(([type, key]) => key.code === event.code && !!key.shift === event.shiftKey && tools.some(item => item.type === type));
        if (entry && drawingsOn) {
            event.preventDefault();
            chart.setTool(entry[0]);
            return;
        }
        if (event.shiftKey)
            return;
        const mode = event.code === "KeyL" ? "log" : event.code === "KeyP" ? "percent" : null;
        if (mode && on("scale")) {
            event.preventDefault();
            chart.setState({ priceMode: state.priceMode === mode ? "linear" : mode });
            return;
        }
        if (event.code === "KeyR") {
            event.preventDefault();
            chart.reset();
        }
        else if (event.code === "KeyI") {
            event.preventDefault();
            chart.setState({ invert: !state.invert });
        }
        else if (event.code === "KeyG") {
            event.preventDefault();
            openGoTo();
        }
        else if (event.code === "KeyS" && on("screenshot")) {
            event.preventDefault();
            void copyImage();
        }
    });
    function saveImage() {
        h("a", { href: chart.screenshot(), download: `${title ?? "chart"}.png` }).click();
    }
    // Alt+S puts the image on the clipboard; browsers without clipboard images fall back to a download.
    async function copyImage() {
        try {
            const blob = await (await fetch(chart.screenshot())).blob();
            await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
            toast(t("Chart image copied"));
        }
        catch (error) {
            console.warn("Clipboard image copy failed, downloading instead:", error);
            saveImage();
        }
    }
    const toastBox = h("div", { className: "gc-toast", role: "status", hidden: true });
    let toastTimer = 0;
    function toast(message) {
        toastBox.textContent = message;
        toastBox.hidden = false;
        clearTimeout(toastTimer);
        toastTimer = window.setTimeout(() => { toastBox.hidden = true; }, 1800);
    }
    cleanup.push(() => clearTimeout(toastTimer));
    // Alt+G: jump to a date. The input reads and writes in the chart's time zone's UTC offset-free local form.
    const goTo = h("form", { className: "gc-floating gc-quick", hidden: true, "aria-label": t("Go to date") });
    const goInput = h("input", { className: "gc-field", type: "datetime-local", "aria-label": t("Date and time") });
    goTo.append(h("span", { className: "gc-menu-head" }, t("Go to")), goInput, h("span", { className: "gc-actions" }, h("button", { type: "submit", className: "gc-btn" }, t("Go")), button(t("Cancel"), t("Cancel"), () => { goTo.hidden = true; })));
    goTo.addEventListener("submit", event => {
        event.preventDefault();
        // datetime-local has no zone; treat it as UTC so the jump matches the axis when the chart shows UTC.
        const time = Date.parse(`${goInput.value}Z`);
        if (!Number.isFinite(time)) {
            goInput.setAttribute("aria-invalid", "true");
            return;
        }
        goTo.hidden = true;
        const span = Math.max(20, Math.round((host.clientWidth || 800) / 8)) * (bars.length > 1 ? (bars.at(-1).time - bars[0].time) / (bars.length - 1) : 60_000);
        chart.setVisibleRange(time - span / 2, time + span / 2);
    });
    goInput.addEventListener("keydown", event => { if (event.key === "Escape")
        goTo.hidden = true; });
    function openGoTo() {
        const latest = bars.at(-1)?.time ?? Date.now();
        goInput.value = new Date(latest).toISOString().slice(0, 16);
        goInput.removeAttribute("aria-invalid");
        goTo.hidden = false;
        goInput.focus();
    }
    // Context menus: what is under the pointer decides the entries.
    const contextMenu = h("div", { className: "gc-menu gc-context", role: "menu", hidden: true });
    const closeContext = () => { contextMenu.hidden = true; };
    const item = (label, action, hint, disabled = false) => h("button", { type: "button", className: "gc-btn", role: "menuitem", disabled, onclick: () => { closeContext(); action(); } }, h("span", {}, label), hint && h("kbd", {}, hint));
    const divider = () => h("span", { className: "gc-menu-sep", role: "separator" });
    function showContext(target) {
        const entries = [];
        switch (target.kind) {
            case "drawing": {
                const drawing = state.drawings.find(entry => entry.id === target.id);
                if (!drawing)
                    return;
                entries.push(item(t("Settings…"), () => openDrawingSettings(root, chart, drawing.id)), item(t("Templates…"), () => openTemplates(drawing)), ...chart.selection.length > 1 ? [item(t("Group {count} drawings", { count: chart.selection.length }), () => chart.groupDrawings(), "Ctrl+G")] : [], ...drawing.group ? [item(t("Ungroup"), () => chart.ungroupDrawings([drawing.id]), "Ctrl+Shift+G")] : [], item(t("Clone"), () => chart.cloneDrawing(drawing.id, 3), t("Ctrl+drag")), item(t("Copy"), () => chart.copyDrawing(drawing.id), "Ctrl+C"), divider(), item(t("Bring to front"), () => chart.reorderDrawing(drawing.id, "front")), item(t("Bring forward"), () => chart.reorderDrawing(drawing.id, "forward")), item(t("Send backward"), () => chart.reorderDrawing(drawing.id, "backward")), item(t("Send to back"), () => chart.reorderDrawing(drawing.id, "back")), divider(), item(drawing.locked ? t("Unlock") : t("Lock"), () => chart.updateDrawing(drawing.id, { locked: !drawing.locked })), item(t("Hide"), () => chart.setDrawingHidden(drawing.id, true)), item(t("Remove"), () => chart.deleteDrawing(drawing.id), "Del"));
                break;
            }
            case "price_axis":
                entries.push(item(t("Auto scale"), () => chart.resetPriceScale(), t("Double-click")), item(state.invert ? t("Uninvert scale") : t("Invert scale"), () => chart.setState({ invert: !state.invert }), "Alt+I"), divider(), item(`${state.priceMode === "linear" ? "✓ " : ""}${t("Regular")}`, () => chart.setState({ priceMode: "linear" })), item(`${state.priceMode === "log" ? "✓ " : ""}${t("Logarithmic")}`, () => chart.setState({ priceMode: "log" }), "Alt+L"), item(`${state.priceMode === "percent" ? "✓ " : ""}${t("Percent")}`, () => chart.setState({ priceMode: "percent" }), "Alt+P"));
                break;
            case "time_axis":
                entries.push(item(t("Reset time scale"), () => chart.fit(), t("Double-click")), item(t("Go to date…"), openGoTo, "Alt+G"));
                break;
            case "pane":
                if (target.pane !== null) {
                    const uid = target.pane;
                    const instance = state.indicators.find(item => item.uid === uid);
                    // Own panes stack in indicator order, so moving a pane is reordering the list.
                    const move = (by) => {
                        const list = [...state.indicators], index = list.findIndex(item => item.uid === uid);
                        const [entry] = list.splice(index, 1);
                        list.splice(Math.max(0, Math.min(list.length, index + by)), 0, entry);
                        chart.setState({ indicators: list });
                    };
                    if (instance)
                        entries.push(h("span", { className: "gc-menu-head" }, t(indicator(instance.id).name)), item(t("Settings…"), () => openIndicatorSettings(root, chart, uid)), item(chart.isCollapsed(uid) ? t("Expand pane") : t("Collapse pane"), () => chart.toggleCollapse(uid), t("Ctrl+double-click")), item(t("Move pane up"), () => move(-1)), item(t("Move pane down"), () => move(1)), item(t("Move to price chart"), () => chart.updateIndicator(uid, { pane: "price" })), item(t("Remove indicator"), () => chart.removeIndicator(uid)), divider());
                }
                entries.push(item(t("Reset chart view"), () => chart.reset(), "Alt+R"), item(t("Maximize pane"), () => chart.toggleMaximize(target.pane), t("Double-click")), item(t("Paste"), () => chart.pasteDrawing(), "Ctrl+V"), divider(), item(t("Go to date…"), openGoTo, "Alt+G"), item(state.drawingsHidden ? t("Show drawings") : t("Hide drawings"), () => chart.setState({ drawingsHidden: !state.drawingsHidden }), "Ctrl+Alt+H"), item(t("Remove all drawings"), () => chart.clearDrawings(), undefined, !state.drawings.length), ...on("screenshot") ? [divider(), item(t("Copy chart image"), () => void copyImage(), "Alt+S"), item(t("Save chart image"), saveImage)] : []);
                break;
            default: {
                const exhaustive = target;
                throw new Error(`unknown context target ${JSON.stringify(exhaustive)}`);
            }
        }
        contextMenu.replaceChildren(...entries);
        contextMenu.hidden = false;
        // Keep the menu inside the chart: flip left or up when it would overflow.
        const box = root.getBoundingClientRect(), menu = contextMenu.getBoundingClientRect();
        contextMenu.style.left = `${Math.min(target.x - box.left, box.width - menu.width - 4)}px`;
        contextMenu.style.top = `${Math.min(target.y - box.top, box.height - menu.height - 4)}px`;
        contextMenu.querySelector("button:not([disabled])")?.focus();
    }
    contextMenu.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closeContext();
            chart.focus();
        }
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp")
            return;
        event.preventDefault();
        const buttons = [...contextMenu.querySelectorAll("button:not([disabled])")];
        const index = buttons.indexOf(document.activeElement);
        buttons[(index + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length]?.focus();
    });
    const closeOnOutside = (event) => { if (!contextMenu.contains(event.target))
        closeContext(); };
    document.addEventListener("pointerdown", closeOnOutside);
    cleanup.push(() => document.removeEventListener("pointerdown", closeOnOutside));
    root.append(contextMenu, toastBox);
    overlays.append(goTo);
    // Chart engine, created last because it renders and reports the crosshair synchronously. It owns state; every
    // change comes back through onChange and re-syncs the controls. Handlers above only reach it on user events.
    // The theme the user picked in Chart settings overrides the host's, per storageKey.
    const themeKey = options.storageKey ? `${options.storageKey}:theme` : null;
    let theme = { ...options.theme, ...loadTheme(themeKey) };
    const chart = new Chart(host, {
        timeZone, theme,
        onChange: next => {
            const indicatorsChanged = next.indicators !== state.indicators;
            state = next;
            if (options.storageKey)
                localStorage.setItem(options.storageKey, JSON.stringify(next));
            options.onStateChange?.(next);
            sync();
            if (indicatorsChanged)
                buildIndicatorLegends();
            if (!panel.hidden && panelTab === "objects")
                renderObjects();
        },
        onCrosshair: info => { options.onCrosshair?.(info); updateLegend(info); if (!panel.hidden && panelTab === "data")
            renderData(info); },
        onLayout: placePaneLegends,
        onSelect: showDrawingBar,
        onLatestVisible: visible => { latestButton.hidden = visible; },
        onContextMenu: showContext,
        onPointerMode: syncPointer,
        onVisibleRange: range => { void maybeLoadMore(range.from); options.onVisibleRange?.(range); },
        onTool: active => {
            toolButtons.forEach((summary, group) => {
                const picked = tools.find(item => item.group === group && item.type === active);
                pressed(summary, !!picked);
                // A shortcut can pick a tool without opening its group, so the group button follows here too.
                if (picked) {
                    summary.replaceChildren(icon(TOOL_ICONS[picked.type]));
                    const label = t("{group}: {tool}", { group: t(group), tool: t(picked.label) });
                    summary.title = TOOL_KEYS[picked.type] ? `${label} (${TOOL_KEYS[picked.type].label})` : label;
                    summary.setAttribute("aria-label", summary.title);
                }
            });
            if (cursorButton)
                pressed(cursorButton, !active);
            if (active)
                syncPointer(chart.pointerMode);
        },
    });
    chart.setState(state, { history: false });
    buildIntervals();
    syncPointer(chart.pointerMode);
    renderFavorites();
    applyDefaults();
    // Restore the last timeframe only when it can still be produced; otherwise the base one stands. A host that only
    // gives a loader (no initial bars) gets its first load here too.
    let restored = false;
    if (savedResolution) {
        try {
            if (available(normalizeResolution(savedResolution))) {
                void setResolution(savedResolution);
                restored = true;
            }
        }
        catch (error) {
            console.warn("Ignoring saved timeframe:", error);
        }
    }
    if (!restored && options.loadBars && !options.bars)
        void setResolution(base);
    else if (!restored)
        resubscribe();
    sync();
    buildIndicatorLegends();
    buildCompareRows();
    chart.setCompare(compare);
    chart.setBars(bars);
    return {
        chart, root,
        get resolution() { return resolution; },
        get symbol() { return symbol; },
        setResolution,
        setSymbol,
        setBars(next) {
            // Host bars are always at the base timeframe; with a loader they are the current timeframe instead.
            source = next;
            bars = options.loadBars || resolution === base ? next : resample(next, resolution);
            if (replay)
                setReplay(replay);
            else
                chart.setBars(bars);
        },
        setCompare(series) {
            fedCompare.clear();
            setCompareSeries(series);
        },
        setTitle(next) { title = next; },
        setTheme(next) { theme = next; chart.setTheme(next); },
        destroy() {
            clearInterval(replayTimer);
            cleanup.forEach(fn => fn());
            chart.destroy();
            root.remove();
        },
    };
}
// A saved theme is user data: only known keys with string values (and a string array palette) get through.
export function loadTheme(key) {
    const raw = key && localStorage.getItem(key);
    if (!raw)
        return {};
    try {
        return parseTheme(JSON.parse(raw));
    }
    catch (error) {
        console.warn("Ignoring saved theme:", error);
        return {};
    }
}
export function parseTheme(value) {
    if (!value || typeof value !== "object" || Array.isArray(value))
        throw new Error("theme must be an object");
    const allowed = Object.keys(THEME_DEFAULTS);
    const result = {};
    for (const [key, entry] of Object.entries(value)) {
        if (!allowed.includes(key))
            throw new Error(`unknown theme key ${key}; allowed: ${allowed.join(", ")}`);
        const ok = key === "palette" ? Array.isArray(entry) && entry.length > 0 && entry.every(color => typeof color === "string") : typeof entry === "string";
        if (!ok)
            throw new Error(`theme ${key} has the wrong type`);
        result[key] = entry;
    }
    return result;
}
// Saved templates are user data: one bad entry rejects the file (loadTemplates warns and starts empty) rather than half-applying it.
export function parseTemplates(value) {
    if (!value || typeof value !== "object" || Array.isArray(value))
        throw new Error("templates must be an object");
    const result = {};
    for (const [type, entry] of Object.entries(value)) {
        if (!TOOLS.some(item => item.type === type))
            throw new Error(`unknown tool ${type}`);
        const { styles, default: chosen, ...extra } = entry;
        if (Object.keys(extra).length)
            throw new Error(`unknown template fields ${Object.keys(extra).join(", ")}; allowed: styles, default`);
        if (!styles || typeof styles !== "object")
            throw new Error(`templates for ${type} need styles`);
        const parsed = Object.fromEntries(Object.entries(styles).map(([name, style]) => [name, parseStyle(style)]));
        if (chosen !== undefined && !(typeof chosen === "string" && chosen in parsed))
            throw new Error(`default template for ${type} does not exist`);
        result[type] = { styles: parsed, ...chosen ? { default: chosen } : {} };
    }
    return result;
}
function loadTemplates(key) {
    const raw = key && localStorage.getItem(key);
    if (!raw)
        return {};
    try {
        return parseTemplates(JSON.parse(raw));
    }
    catch (error) {
        console.warn("Ignoring saved drawing templates:", error);
        return {};
    }
}
