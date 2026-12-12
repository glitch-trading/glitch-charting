import { t } from "./i18n.js";
import { createTradingChart } from "./ui.js";
// Columns × rows for each layout. Names follow the count and direction: "2h" is two side by side.
export const MULTI_LAYOUTS = {
    "1": [1, 1], "2h": [2, 1], "2v": [1, 2], "3h": [3, 1], "3v": [1, 3], "4": [2, 2], "6": [3, 2], "8": [4, 2],
};
export const SYNC_OPTIONS = ["crosshair", "time", "symbol", "interval"];
export function checkMultiOptions(options) {
    if (!(options.layout in MULTI_LAYOUTS))
        throw new Error(`unknown layout ${String(options.layout)}; allowed: ${Object.keys(MULTI_LAYOUTS).join(", ")}`);
    for (const item of options.sync ?? [])
        if (!SYNC_OPTIONS.includes(item))
            throw new Error(`unknown sync option ${String(item)}; allowed: ${SYNC_OPTIONS.join(", ")}`);
}
const cellCount = (layout) => MULTI_LAYOUTS[layout][0] * MULTI_LAYOUTS[layout][1];
export function createMultiChart(container, options) {
    checkMultiOptions(options);
    let layout = options.layout;
    let sync = new Set(options.sync ?? ["crosshair", "time"]);
    const root = document.createElement("div");
    root.className = "gc-multi";
    const grid = document.createElement("div");
    grid.className = "gc-multi-grid";
    container.append(root);
    const charts = [];
    const cells = [];
    // The chart under the pointer leads; the rest follow. Without this, mirrored range changes would echo back.
    let leader = null;
    const followers = (from) => charts.filter((_, i) => i !== from);
    function addChart(index) {
        const cell = document.createElement("div");
        cell.className = "gc-multi-cell";
        cell.addEventListener("pointerenter", () => { leader = index; });
        cell.addEventListener("pointerleave", () => {
            if (leader === index)
                leader = null;
            if (sync.has("crosshair"))
                for (const other of followers(index))
                    other.chart.setCrosshairTime(null);
        });
        grid.append(cell);
        const own = options.chart(index);
        const handle = createTradingChart(cell, {
            ...own,
            onCrosshair(info) {
                own.onCrosshair?.(info);
                if (leader !== index || !sync.has("crosshair"))
                    return;
                for (const other of followers(index))
                    other.chart.setCrosshairTime(info?.hovering ? info.bar.time : null);
            },
            onVisibleRange(range) {
                own.onVisibleRange?.(range);
                if (leader !== index || !sync.has("time"))
                    return;
                const times = handle.chart.visibleTimeRange;
                if (times)
                    for (const other of followers(index))
                        other.chart.setVisibleTimeRange(times.from, times.to);
            },
            onSymbolChange(next) {
                own.onSymbolChange?.(next);
                if (leader !== index || !sync.has("symbol"))
                    return;
                for (const other of followers(index))
                    if (other.symbol !== next)
                        void other.setSymbol(next);
            },
            onResolutionChange(next) {
                own.onResolutionChange?.(next);
                if (leader !== index || !sync.has("interval"))
                    return;
                for (const other of followers(index))
                    if (other.resolution !== next)
                        void other.setResolution(next);
            },
        });
        charts.push(handle);
        cells.push(cell);
    }
    function applyLayout() {
        const [columns, rows] = MULTI_LAYOUTS[layout];
        grid.style.gridTemplateColumns = `repeat(${columns}, minmax(0, 1fr))`;
        grid.style.gridTemplateRows = `repeat(${rows}, minmax(0, 1fr))`;
        const count = cellCount(layout);
        while (charts.length > count) {
            charts.pop().destroy();
            cells.pop().remove();
        }
        while (charts.length < count)
            addChart(charts.length);
        for (const [key, control] of layoutButtons)
            control.setAttribute("aria-pressed", String(key === layout));
    }
    const layoutButtons = new Map();
    const syncBoxes = new Map();
    if (options.toolbar ?? true) {
        const bar = document.createElement("div");
        bar.className = "gc-multi-bar";
        bar.setAttribute("role", "toolbar");
        bar.setAttribute("aria-label", t("Chart layout"));
        for (const key of Object.keys(MULTI_LAYOUTS)) {
            const control = document.createElement("button");
            control.type = "button";
            control.className = "gc-btn";
            control.title = t("Layout {layout}", { layout: key });
            control.setAttribute("aria-label", control.title);
            control.append(layoutGlyph(key));
            control.addEventListener("click", () => handle.setLayout(key));
            layoutButtons.set(key, control);
            bar.append(control);
        }
        const sep = document.createElement("span");
        sep.className = "gc-sep";
        bar.append(sep);
        for (const item of SYNC_OPTIONS) {
            const label = document.createElement("label");
            label.className = "gc-multi-sync";
            const box = document.createElement("input");
            box.type = "checkbox";
            box.checked = sync.has(item);
            box.addEventListener("change", () => handle.setSync(SYNC_OPTIONS.filter(option => option === item ? box.checked : sync.has(option))));
            syncBoxes.set(item, box);
            label.append(box, syncLabel(item));
            bar.append(label);
        }
        root.append(bar);
    }
    root.append(grid);
    const handle = {
        get charts() { return charts; },
        get layout() { return layout; },
        setLayout(next) {
            checkMultiOptions({ layout: next });
            if (next === layout)
                return;
            layout = next;
            applyLayout();
            options.onLayoutChange?.(next);
        },
        setSync(next) {
            checkMultiOptions({ layout, sync: next });
            sync = new Set(next);
            for (const [item, box] of syncBoxes)
                box.checked = sync.has(item);
            if (!sync.has("crosshair"))
                for (const chart of charts)
                    chart.chart.setCrosshairTime(null);
        },
        destroy() {
            for (const chart of charts)
                chart.destroy();
            root.remove();
        },
    };
    applyLayout();
    return handle;
}
function syncLabel(option) {
    switch (option) {
        case "crosshair": return t("Sync crosshair");
        case "time": return t("Sync time");
        case "symbol": return t("Sync symbol");
        case "interval": return t("Sync interval");
        default: {
            const exhaustive = option;
            throw new Error(`unknown sync option ${String(exhaustive)}`);
        }
    }
}
// Small grid icon drawn from the layout's own columns and rows.
function layoutGlyph(layout) {
    const [columns, rows] = MULTI_LAYOUTS[layout];
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("width", "18");
    svg.setAttribute("height", "18");
    svg.setAttribute("viewBox", "0 0 18 18");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.5");
    svg.setAttribute("aria-hidden", "true");
    const w = 14 / columns, h = 14 / rows;
    for (let c = 0; c < columns; c++)
        for (let r = 0; r < rows; r++) {
            const rect = document.createElementNS(ns, "rect");
            rect.setAttribute("x", String(2 + c * w));
            rect.setAttribute("y", String(2 + r * h));
            rect.setAttribute("width", String(w));
            rect.setAttribute("height", String(h));
            rect.setAttribute("rx", "1");
            svg.append(rect);
        }
    return svg;
}
