import { autoscale, barStep, clampView, decimalsFor, fitView, formatPrice, formatTime, indexToTime, indexToX, niceStep, PRICE_MODES, priceTicks, priceToY, shiftPrice, stretchPrice, timeTicks, timeToIndex, toDisplay, visibleRange, xToIndex, yToPrice, zoomTime, pricePrecision, } from "./scale.js";
import { createDrawing, geometry, hitDrawing, moveDrawing, movePoint, parseDrawing, tool, FREEHAND, MAX_POINTS, isVariable, } from "./drawings.js";
import { computeIndicator, indicator } from "./indicators.js";
import { heikinAshi, kagi, lineBreak, pointAndFigure, rangeBars, renko } from "./transforms.js";
export const CHART_STYLES = [
    { style: "candles", label: "Candles" },
    { style: "hollow_candles", label: "Hollow candles" },
    { style: "heikin_ashi", label: "Heikin Ashi" },
    { style: "bars", label: "Bars" },
    { style: "columns", label: "Columns" },
    { style: "high_low", label: "High-low" },
    { style: "line", label: "Line" },
    { style: "line_markers", label: "Line with markers" },
    { style: "step_line", label: "Step line" },
    { style: "area", label: "Area" },
    { style: "hlc_area", label: "HLC area" },
    { style: "baseline", label: "Baseline" },
    { style: "renko", label: "Renko" },
    { style: "line_break", label: "Line break" },
    { style: "kagi", label: "Kagi" },
    { style: "point_figure", label: "Point & figure" },
    { style: "range", label: "Range" },
];
// Price an indicator reads as its "close". Most indicators are close-based, so this is the TradingView-style source input.
export const SOURCES = ["close", "open", "high", "low", "hl2", "hlc3", "ohlc4"];
const sourceValue = (bar, source) => {
    switch (source) {
        case "close": return bar.close;
        case "open": return bar.open;
        case "high": return bar.high;
        case "low": return bar.low;
        case "hl2": return (bar.high + bar.low) / 2;
        case "hlc3": return (bar.high + bar.low + bar.close) / 3;
        case "ohlc4": return (bar.open + bar.high + bar.low + bar.close) / 4;
        default: {
            const exhaustive = source;
            throw new Error(`unknown source ${String(exhaustive)}`);
        }
    }
};
export const DEFAULT_STATE = { style: "candles", priceMode: "linear", volume: true, magnet: false, invert: false, drawingsHidden: false, magnetMode: "strong", indicators: [], drawings: [] };
// Saved state comes from storage the host or user controls: reject anything unexpected rather than guess.
export function parseState(value) {
    if (typeof value !== "object" || value === null)
        throw new Error("chart state must be an object");
    const allowed = Object.keys(DEFAULT_STATE);
    const extra = Object.keys(value).filter(key => !allowed.includes(key));
    if (extra.length)
        throw new Error(`unknown chart state fields ${extra.join(", ")}; allowed: ${allowed.join(", ")}`);
    const item = { ...DEFAULT_STATE, ...value };
    const style = CHART_STYLES.find(entry => entry.style === item.style)?.style;
    if (!style)
        throw new Error(`unknown chart style ${String(item.style)}; allowed: ${CHART_STYLES.map(entry => entry.style).join(", ")}`);
    const priceMode = PRICE_MODES.find(mode => mode === item.priceMode);
    if (!priceMode)
        throw new Error(`unknown price mode ${String(item.priceMode)}; allowed: ${PRICE_MODES.join(", ")}`);
    for (const key of ["volume", "magnet", "invert", "drawingsHidden"])
        if (typeof item[key] !== "boolean")
            throw new Error(`${key} must be a boolean`);
    if (!Array.isArray(item.indicators) || !Array.isArray(item.drawings))
        throw new Error("indicators and drawings must be arrays");
    const indicators = item.indicators.map((entry) => {
        const instance = entry;
        if (!instance || typeof instance.uid !== "string" || typeof instance.id !== "string" || typeof instance.visible !== "boolean")
            throw new Error("indicator needs uid, id and visible");
        // computeIndicator validates the id and every parameter against the definition.
        const needsSymbol = indicator(instance.id).needs === "symbol";
        if (needsSymbol !== (typeof instance.symbol === "string" && instance.symbol !== ""))
            throw new Error(`${instance.id} ${needsSymbol ? "needs" : "takes no"} symbol`);
        computeIndicator(instance.id, [], instance.params ?? {}, needsSymbol ? [] : undefined);
        const extra = Object.keys(instance).filter(key => !["uid", "id", "params", "visible", "source", "pane", "plots", "symbol"].includes(key));
        if (extra.length)
            throw new Error(`unknown indicator fields ${extra.join(", ")}; allowed: uid, id, params, visible, source, pane, plots, symbol`);
        if (instance.source !== undefined && !SOURCES.includes(instance.source))
            throw new Error(`unknown source ${String(instance.source)}; allowed: ${SOURCES.join(", ")}`);
        if (instance.pane !== undefined && instance.pane !== "price" && instance.pane !== "own")
            throw new Error(`unknown pane ${String(instance.pane)}; allowed: price, own`);
        const plots = {};
        for (const [key, style] of Object.entries(instance.plots ?? {})) {
            const bad = Object.keys(style).filter(field => !["color", "width", "hidden"].includes(field));
            if (bad.length)
                throw new Error(`unknown plot style fields ${bad.join(", ")}; allowed: color, width, hidden`);
            if (style.color !== undefined && typeof style.color !== "string")
                throw new Error("plot color must be a string");
            if (style.width !== undefined && !(Number.isInteger(style.width) && style.width >= 1 && style.width <= 4))
                throw new Error("plot width must be 1 to 4");
            if (style.hidden !== undefined && typeof style.hidden !== "boolean")
                throw new Error("plot hidden must be a boolean");
            plots[key] = { ...style };
        }
        return {
            uid: instance.uid, id: instance.id, params: { ...instance.params }, visible: instance.visible,
            ...instance.source && instance.source !== "close" ? { source: instance.source } : {},
            ...instance.pane ? { pane: instance.pane } : {},
            ...Object.keys(plots).length ? { plots } : {},
            ...instance.symbol ? { symbol: instance.symbol } : {},
        };
    });
    if (item.magnetMode !== "weak" && item.magnetMode !== "strong")
        throw new Error(`unknown magnet mode ${String(item.magnetMode)}; allowed: weak, strong`);
    return {
        magnetMode: item.magnetMode, style, priceMode, volume: item.volume, magnet: item.magnet, invert: item.invert,
        drawingsHidden: item.drawingsHidden, indicators, drawings: item.drawings.map(parseDrawing),
    };
}
// cross/dot/arrow change how the pointer looks; eraser deletes the drawing clicked; measure and zoom are one-shot
// gestures that return to the previous mode when done.
export const POINTER_MODES = ["cross", "dot", "arrow", "eraser", "measure", "zoom"];
// Each colour resolves from a `--gc-*` custom property, then this default. light-dark() follows the host's color-scheme.
export const THEME_DEFAULTS = {
    // Grid is decoration: faint enough that it is not noticed at a glance. Text keeps 4.5:1 on both backgrounds.
    background: "light-dark(#ffffff, #0f1115)", text: "light-dark(#3d4250, #b2b5be)", grid: "light-dark(rgb(42 46 57 / 0.07), rgb(240 243 250 / 0.06))",
    crosshair: "light-dark(#6a6d78, #50535e)",
    up: "light-dark(#089981, #089981)", down: "light-dark(#f23645, #f23645)",
    palette: ["light-dark(#2563eb, #60a5fa)", "light-dark(#d97706, #fbbf24)", "light-dark(#9333ea, #c084fc)", "light-dark(#0891b2, #22d3ee)", "light-dark(#db2777, #f472b6)"],
    font: "ui-sans-serif, system-ui, sans-serif",
};
const COLOR_KEYS = ["background", "text", "grid", "crosshair", "up", "down"];
const COLLAPSED = 24, MIN_AXIS = 56, MAX_AXIS = 140, TIME_HEIGHT = 26, SEPARATOR = 4, HANDLE = 5;
export class Chart {
    #canvas;
    // Crosshair lives on its own layer so a plain mouse move repaints only that, not every candle and indicator.
    #overlay;
    #octx;
    #latestVisible = true;
    #rangeKey = "";
    #tick = 0;
    #dirty = "none";
    #ctx;
    #options;
    #state = DEFAULT_STATE;
    #source = [];
    #bars = [];
    #step = 60_000;
    #precision = 2;
    #outputs = new Map();
    #view = { right: 0, spacing: 8 };
    #manualPrice = null;
    #weights = new Map([[null, 3]]);
    #compare = [];
    #compareLines = [];
    #touches = new Map();
    #pinch = null;
    #panes = [];
    #width = 0;
    #height = 0;
    #pointer = null;
    #drag = null;
    #tool = null;
    #pending = null;
    #selected = null;
    // Drawings selected alongside the primary one (Shift+click, or the rest of its group).
    #extra = new Set();
    #hovered = null;
    // Modifier keys from the latest pointer event: Shift constrains angles, Ctrl/Cmd flips the magnet while editing.
    #mods = { shift: false, ctrl: false };
    #clipboard = null;
    #maximized = undefined;
    #primitives = [];
    #mode = "cross";
    #restMode = "cross";
    #ruler = null;
    #zoomBox = null;
    // Whole-state snapshots: style, scale, indicators and drawings all undo together, newest last.
    #undo = [];
    #redo = [];
    #frame = 0;
    #layoutKey = "";
    #resize;
    #cleanup = [];
    constructor(container, options = {}) {
        this.#options = options;
        this.#canvas = document.createElement("canvas");
        this.#canvas.tabIndex = 0;
        this.#canvas.setAttribute("role", "img");
        this.#canvas.setAttribute("aria-label", "Price chart. Arrow keys pan and zoom, Delete removes the selected drawing, Escape cancels.");
        this.#canvas.className = "gc-canvas";
        this.#canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:none";
        this.#overlay = document.createElement("canvas");
        this.#overlay.setAttribute("aria-hidden", "true");
        this.#overlay.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
        // The overlay is positioned over the canvas, so the container must be a containing block.
        if (getComputedStyle(container).position === "static")
            container.style.position = "relative";
        container.append(this.#canvas, this.#overlay);
        const octx = this.#overlay.getContext("2d");
        if (!octx)
            throw new Error("canvas 2d context unavailable");
        this.#octx = octx;
        const ctx = this.#canvas.getContext("2d");
        if (!ctx)
            throw new Error("canvas 2d context unavailable");
        this.#ctx = ctx;
        this.#resize = new ResizeObserver(() => this.#measure());
        this.#resize.observe(container);
        this.#listen("pointerdown", this.#down);
        this.#listen("pointermove", this.#move);
        this.#listen("pointerup", this.#up);
        this.#listen("pointercancel", this.#up);
        this.#listen("pointerleave", () => {
            this.#pointer = null;
            this.#primitives.forEach(primitive => primitive.leave?.());
            if (this.#hovered) {
                this.#hovered = null;
                this.#invalidate();
            }
            else
                this.#invalidate("overlay");
        });
        this.#listen("dblclick", this.#doubleClick);
        this.#listen("wheel", this.#wheel, { passive: false });
        this.#listen("keydown", this.#key);
        this.#listen("contextmenu", this.#contextMenu);
        this.#measure();
    }
    #listen(type, handler, options) {
        const bound = handler.bind(this);
        this.#canvas.addEventListener(type, bound, options);
        this.#cleanup.push(() => this.#canvas.removeEventListener(type, bound));
    }
    destroy() {
        cancelAnimationFrame(this.#flingFrame);
        cancelAnimationFrame(this.#frame);
        clearTimeout(this.#tick);
        this.#resize.disconnect();
        this.#cleanup.forEach(fn => fn());
        this.#canvas.remove();
        this.#overlay.remove();
    }
    get state() { return this.#state; }
    get selected() { return this.#state.drawings.find(item => item.id === this.#selected) ?? null; }
    get selection() { return this.#selected ? [this.#selected, ...this.#extra] : []; }
    #isSelected(id) { return id === this.#selected || this.#extra.has(id); }
    // Shift+click adds or removes one drawing; plain clicks on a grouped drawing select its whole group.
    selectDrawings(ids) {
        const known = new Set(this.#state.drawings.map(item => item.id));
        const missing = ids.filter(id => !known.has(id));
        if (missing.length)
            throw new Error(`no drawings ${missing.join(", ")}`);
        this.#extra = new Set(ids.slice(1).filter(id => id !== ids[0]));
        this.#selected = null;
        this.#select(ids[0] ?? null, true);
        this.#invalidate();
    }
    groupDrawings(ids = this.selection) {
        if (ids.length < 2)
            throw new Error("grouping needs at least two drawings");
        const group = crypto.randomUUID();
        this.#commit(this.#state.drawings.map(item => ids.includes(item.id) ? { ...item, group } : item));
        return group;
    }
    ungroupDrawings(ids = this.selection) {
        const groups = new Set(this.#state.drawings.filter(item => ids.includes(item.id) && item.group).map(item => item.group));
        if (!groups.size)
            return;
        this.#commit(this.#state.drawings.map(item => item.group && groups.has(item.group) ? (({ group: _group, ...rest }) => rest)(item) : item));
    }
    get tool() { return this.#tool; }
    focus() { this.#canvas.focus(); }
    setBars(bars) {
        const previous = this.#bars;
        const rightTime = previous.length ? indexToTime(previous, this.#view.right, this.#step) : null;
        const following = this.#view.right >= previous.length - 1;
        const offset = this.#view.right - (previous.length - 1);
        this.#source = bars;
        this.#rebuild();
        if (rightTime === null)
            this.showLatest();
        else
            this.#view = { ...this.#view, right: following ? this.#bars.length - 1 + offset : timeToIndex(this.#bars, rightTime, this.#step) };
    }
    // Every change is undoable unless history is false (undo/redo themselves, and the host's initial load).
    setState(patch, { history = true } = {}) {
        const next = parseState({ ...this.#state, ...patch });
        if (history && JSON.stringify(next) !== JSON.stringify(this.#state))
            this.#remember(this.#state);
        const restyle = next.style !== this.#state.style;
        const reindicate = JSON.stringify(next.indicators) !== JSON.stringify(this.#state.indicators);
        if (next.priceMode !== this.#state.priceMode)
            this.#manualPrice = null;
        const redraw = next.drawings !== this.#state.drawings;
        this.#state = next;
        for (const id of this.#extra)
            if (!next.drawings.some(item => item.id === id))
                this.#extra.delete(id);
        if (!next.drawings.some(item => item.id === this.#selected))
            this.#select(null);
        else if (redraw)
            this.#options.onSelect?.(this.selected);
        if (restyle) {
            this.#rebuild();
            this.fit();
        }
        else if (reindicate)
            this.#computeIndicators();
        this.#options.onChange?.(next);
        this.#invalidate();
    }
    #rebuild() {
        this.#bars = transform(this.#source, this.#state.style);
        this.#step = barStep(this.#source);
        this.#precision = pricePrecision(this.#source);
        this.#computeIndicators();
        this.#invalidate();
    }
    #computeIndicators() {
        this.#outputs = new Map(this.#state.indicators.map(item => {
            const source = item.source;
            const bars = source && source !== "close" ? this.#bars.map(bar => ({ ...bar, close: sourceValue(bar, source) })) : this.#bars;
            if (item.symbol === undefined)
                return [item.uid, computeIndicator(item.id, bars, item.params)];
            // The second series may not be loaded yet (or was removed): the indicator draws nothing until it is.
            const series = this.#compare.find(entry => entry.label === item.symbol);
            return [item.uid, series ? computeIndicator(item.id, bars, item.params, bars.map(bar => closeAt(series.bars, bar.time))) : []];
        }));
        for (const uid of this.#weights.keys())
            if (uid !== null && !this.#outputs.has(uid))
                this.#weights.delete(uid);
    }
    addIndicator(id, params = {}, symbol) {
        const needs = indicator(id).needs === "symbol";
        if (needs && !symbol)
            throw new Error(`${id} needs a symbol: pass the label of a compare series`);
        if (!needs && symbol)
            throw new Error(`${id} takes no symbol`);
        const uid = crypto.randomUUID();
        this.setState({ indicators: [...this.#state.indicators, { uid, id, params, visible: true, ...symbol ? { symbol } : {} }] });
        return uid;
    }
    updateIndicator(uid, patch) {
        if (!this.#state.indicators.some(item => item.uid === uid))
            throw new Error(`no indicator ${uid}`);
        this.setState({ indicators: this.#state.indicators.map(item => item.uid === uid ? { ...item, ...patch } : item) });
    }
    removeIndicator(uid) {
        this.setState({ indicators: this.#state.indicators.filter(item => item.uid !== uid) });
    }
    setCompare(series) {
        for (const item of series) {
            if (!item.label)
                throw new Error("compare series needs a label");
            for (let i = 1; i < item.bars.length; i++)
                if (item.bars[i].time < item.bars[i - 1].time)
                    throw new Error(`compare series ${item.label} goes back in time at index ${i}`);
        }
        this.#compare = series;
        if (this.#state.indicators.some(item => item.symbol !== undefined))
            this.#computeIndicators();
        this.#invalidate();
    }
    stayInDrawingMode = false;
    #syncedTime = null;
    // Style applied to each new drawing of a tool, e.g. from a template marked as default.
    drawingDefaults = {};
    #collapsed = new Set();
    #samples = [];
    #flingFrame = 0;
    #axis = 72;
    get pointerMode() { return this.#mode; }
    setPointerMode(mode) {
        if (!POINTER_MODES.includes(mode))
            throw new Error(`unknown pointer mode ${String(mode)}; allowed: ${POINTER_MODES.join(", ")}`);
        if (mode !== "measure" && mode !== "zoom")
            this.#restMode = mode;
        this.#mode = mode;
        this.#ruler = null;
        this.#zoomBox = null;
        if (this.#tool)
            this.setTool(null);
        this.#options.onPointerMode?.(mode);
        this.#invalidate();
    }
    #endGesture() { this.setPointerMode(this.#restMode); }
    setTool(type) {
        if (type)
            tool(type);
        this.#tool = type;
        this.#pending = null;
        if (type)
            this.#select(null);
        this.#options.onTool?.(type);
        this.#invalidate();
    }
    #remember(state) {
        this.#undo.push(state);
        if (this.#undo.length > 100)
            this.#undo.shift();
        this.#redo = [];
    }
    #commit(drawings, before = this.#state.drawings) {
        this.#remember({ ...this.#state, drawings: before });
        this.setState({ drawings }, { history: false });
    }
    get canUndo() { return this.#undo.length > 0; }
    get canRedo() { return this.#redo.length > 0; }
    clearHistory() { this.#undo = []; this.#redo = []; }
    updateDrawing(id, patch) {
        if (!this.#state.drawings.some(item => item.id === id))
            throw new Error(`no drawing ${id}`);
        this.#commit(this.#state.drawings.map(item => item.id === id ? { ...item, ...patch } : item));
        this.#select(id);
    }
    deleteDrawing(id) { this.#commit(this.#state.drawings.filter(item => item.id !== id)); }
    #drawing(id) {
        const drawing = this.#state.drawings.find(item => item.id === id);
        if (!drawing)
            throw new Error(`no drawing ${id}`);
        return drawing;
    }
    setDrawingHidden(id, hidden) {
        const drawing = this.#drawing(id);
        const { hidden: _, ...rest } = drawing;
        this.#commit(this.#state.drawings.map(item => item === drawing ? hidden ? { ...rest, hidden: true } : rest : item));
    }
    // A copy offset by a few bars so it is visibly separate from the original. Returns the new id.
    cloneDrawing(id, offsetBars = 0) {
        const drawing = this.#drawing(id);
        const copy = { ...drawing, id: crypto.randomUUID(), points: drawing.points.map(point => ({ ...point, time: point.time + offsetBars * this.#step })) };
        this.#commit([...this.#state.drawings, copy]);
        this.#select(copy.id);
        return copy.id;
    }
    // Later in the list draws on top.
    reorderDrawing(id, where) {
        const list = [...this.#state.drawings];
        const index = list.indexOf(this.#drawing(id));
        const [drawing] = list.splice(index, 1);
        const target = where === "front" ? list.length : where === "back" ? 0 : where === "forward" ? Math.min(list.length, index + 1) : Math.max(0, index - 1);
        list.splice(target, 0, drawing);
        this.#commit(list);
    }
    lockAllDrawings(locked) { this.#commit(this.#state.drawings.map(item => ({ ...item, locked }))); }
    copyDrawing(id) { this.#clipboard = this.#drawing(id); }
    pasteDrawing() {
        if (!this.#clipboard)
            return null;
        // Each paste lands a few bars right of the last one, so repeated pastes fan out instead of stacking.
        const copy = { ...this.#clipboard, id: crypto.randomUUID(), points: this.#clipboard.points.map(point => ({ ...point, time: point.time + 3 * this.#step })) };
        this.#clipboard = copy;
        this.#commit([...this.#state.drawings, copy]);
        this.#select(copy.id);
        return copy.id;
    }
    // Move a drawing by whole bars and pixels-worth of price; used by the arrow keys.
    nudgeDrawing(id, bars, pixels) {
        const drawing = this.#drawing(id);
        const main = this.#panes[0];
        if (drawing.locked || !main)
            return;
        const y = priceToY(main.view, main.top, main.height, drawing.points[0].price);
        const priceShift = yToPrice(main.view, main.top, main.height, y + pixels) - drawing.points[0].price;
        this.#commit(this.#state.drawings.map(item => item === drawing ? { ...item, points: moveDrawing(item, bars * this.#step, priceShift) } : item));
    }
    // Returns a function that removes it again.
    addPrimitive(primitive) {
        if (typeof primitive.draw !== "function")
            throw new Error("primitive needs a draw(context) function");
        this.#primitives.push(primitive);
        this.#invalidate();
        return () => {
            this.#primitives = this.#primitives.filter(item => item !== primitive);
            this.#invalidate();
        };
    }
    // Primitives call this when their own data changes.
    invalidate() { this.#invalidate(); }
    #primitiveContext(theme) {
        const main = this.#panes[0];
        if (!main)
            return null;
        const { from, to } = visibleRange(this.#view, this.#plotWidth);
        return {
            ctx: this.#ctx, theme, bars: this.#bars, plotWidth: this.#plotWidth, axisWidth: this.#axis, top: main.top, height: main.height, from, to,
            x: time => this.#x(timeToIndex(this.#bars, time, this.#step)), y: price => priceToY(main.view, main.top, main.height, price),
            time: x => indexToTime(this.#bars, xToIndex(this.#view, this.#plotWidth, x), this.#step), price: y => yToPrice(main.view, main.top, main.height, y),
            barSpacing: this.#view.spacing,
            axisLabel: (y, text, fill, ink = "#ffffff") => this.#axisLabel(this.#plotWidth, y, text, fill, ink),
            font: (size = 12, weight = 400) => `${weight} ${size}px ${theme.font}`,
        };
    }
    #drawPrimitives(theme, layer) {
        const context = this.#primitiveContext(theme);
        if (!context)
            return;
        for (const primitive of this.#primitives) {
            if ((primitive.layer ?? "above") !== layer)
                continue;
            this.#ctx.save();
            primitive.draw(context);
            this.#ctx.restore();
        }
    }
    #primitiveHit(p) {
        const context = this.#primitiveContext(this.#theme());
        if (!context)
            return null;
        for (const primitive of [...this.#primitives].reverse()) {
            const part = primitive.hit?.(p, context);
            if (part)
                return { primitive, part, context };
        }
        return null;
    }
    // Give one pane the whole height (double-click), or restore the split. null is the price pane.
    toggleCollapse(uid) {
        if (!this.#state.indicators.some(item => item.uid === uid))
            throw new Error(`no indicator ${uid}`);
        if (!this.#collapsed.delete(uid))
            this.#collapsed.add(uid);
        this.#invalidate();
    }
    isCollapsed(uid) { return this.#collapsed.has(uid); }
    toggleMaximize(uid) {
        this.#maximized = this.#maximized === uid ? undefined : uid;
        this.#invalidate();
    }
    clearDrawings() { if (this.#state.drawings.length)
        this.#commit([]); }
    undo() {
        const previous = this.#undo.pop();
        if (!previous)
            return;
        this.#redo.push(this.#state);
        this.setState(previous, { history: false });
    }
    redo() {
        const next = this.#redo.pop();
        if (!next)
            return;
        this.#undo.push(this.#state);
        this.setState(next, { history: false });
    }
    fit() {
        this.#view = fitView(this.#plotWidth, this.#bars.length);
        this.#manualPrice = null;
        this.#invalidate();
    }
    // Opening view: the most recent bars at a readable width, not the whole history squeezed into the plot.
    showLatest(bars = 150) {
        const spacing = Math.max(4, Math.min(12, this.#plotWidth / bars));
        this.#view = { spacing, right: this.#bars.length - 1 + Math.round(60 / spacing) };
        this.#manualPrice = null;
        this.#invalidate();
    }
    // Back to the opening view: latest bars, automatic price scale, no maximized pane.
    reset() {
        this.#maximized = undefined;
        this.#manualPrice = null;
        this.showLatest();
    }
    // Show the bars between two times (epoch ms), clamped to the data, with a little room on the right.
    // Shows another chart's crosshair time here (null clears it). The local pointer always wins.
    setCrosshairTime(time) {
        if (time !== null && !Number.isFinite(time))
            throw new Error(`crosshair time must be finite, got ${time}`);
        if (time === this.#syncedTime)
            return;
        this.#syncedTime = time;
        this.#invalidate("overlay");
    }
    // Visible span as times, for lining up charts whose bars differ.
    get visibleTimeRange() {
        if (!this.#bars.length)
            return null;
        const { from, to } = visibleRange(this.#view, this.#plotWidth);
        return { from: indexToTime(this.#bars, from, this.#step), to: indexToTime(this.#bars, to, this.#step) };
    }
    // Shows exactly this time span edge to edge, including empty space past the last bar. Used to mirror another
    // chart; setVisibleRange is the one for people, with its margin and clamping to the data.
    setVisibleTimeRange(from, to) {
        if (!(from < to))
            throw new Error(`visible range needs from < to, got ${from} and ${to}`);
        if (!this.#bars.length)
            return;
        const first = timeToIndex(this.#bars, from, this.#step), last = timeToIndex(this.#bars, to, this.#step);
        if (!(last > first))
            return;
        this.#view = clampView({ spacing: this.#plotWidth / (last - first), right: last }, this.#plotWidth, this.#bars.length);
        this.#manualPrice = null;
        this.#invalidate();
    }
    setVisibleRange(from, to) {
        if (!(from < to))
            throw new Error(`visible range needs from < to, got ${from} and ${to}`);
        if (!this.#bars.length)
            return;
        const first = Math.max(0, timeToIndex(this.#bars, from, this.#step));
        const last = Math.min(this.#bars.length - 1, timeToIndex(this.#bars, to, this.#step));
        const count = Math.max(2, last - first + 1);
        const spacing = Math.max(0.5, this.#plotWidth / (count * 1.05));
        this.#view = clampView({ spacing, right: last + count * 0.05 }, this.#plotWidth, this.#bars.length);
        this.#manualPrice = null;
        this.#invalidate();
    }
    scrollToLatest() {
        this.#view = { ...this.#view, right: this.#bars.length - 1 + 5 };
        this.#invalidate();
    }
    zoom(factor) {
        this.#view = clampView(zoomTime(this.#view, this.#plotWidth, factor), this.#plotWidth, this.#bars.length);
        this.#invalidate();
    }
    resetPriceScale() {
        this.#manualPrice = null;
        this.#invalidate();
    }
    screenshot() {
        this.#render();
        return this.#canvas.toDataURL("image/png");
    }
    get #plotWidth() { return Math.max(1, this.#width - this.#axis); }
    #measure() {
        const rect = this.#canvas.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        const firstLayout = this.#width === 0;
        this.#width = rect.width;
        this.#height = rect.height;
        for (const canvas of [this.#canvas, this.#overlay]) {
            canvas.width = Math.round(rect.width * dpr);
            canvas.height = Math.round(rect.height * dpr);
        }
        if (firstLayout && this.#bars.length)
            this.showLatest();
        this.#render();
    }
    #invalidate(scope = "all") {
        if (scope === "all" || this.#dirty === "none")
            this.#dirty = scope;
        if (this.#frame)
            return;
        this.#frame = requestAnimationFrame(() => {
            this.#frame = 0;
            const dirty = this.#dirty;
            this.#dirty = "none";
            if (dirty === "all")
                this.#render();
            else
                this.#renderOverlay();
        });
    }
    #renderOverlay() {
        if (!this.#width || !this.#height || !this.#panes.length)
            return;
        const dpr = window.devicePixelRatio || 1;
        this.#octx.setTransform(dpr, 0, 0, dpr, 0, 0);
        this.#octx.clearRect(0, 0, this.#width, this.#height);
        this.#octx.font = `12px ${this.#theme().font}`;
        this.#octx.textBaseline = "middle";
        this.#renderCrosshair(this.#theme());
        this.#emitCrosshair();
    }
    #select(id, keepExtra = false) {
        if (!keepExtra)
            this.#extra.clear();
        if (id === this.#selected)
            return;
        this.#selected = id;
        this.#options.onSelect?.(this.selected);
    }
    // Hidden probes let the browser resolve var() chains, light-dark() and any colour syntax into something canvas accepts.
    #probes = null;
    // Resolving colours forces style work, so do it once and again only when the page's theme can have changed.
    #themeCache = null;
    #theme() {
        if (this.#themeCache)
            return this.#themeCache;
        if (!this.#probes) {
            const reset = () => { this.#themeCache = null; this.#invalidate(); };
            const scheme = matchMedia("(prefers-color-scheme: dark)");
            scheme.addEventListener("change", reset);
            const observer = new MutationObserver(reset);
            for (const node of [document.documentElement, document.body])
                observer.observe(node, { attributes: true, attributeFilter: ["class", "style", "data-theme"] });
            this.#cleanup.push(() => { scheme.removeEventListener("change", reset); observer.disconnect(); });
            this.#probes = new Map();
            const holder = document.createElement("span");
            holder.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;visibility:hidden";
            holder.setAttribute("aria-hidden", "true");
            const add = (key, css) => {
                const span = document.createElement("span");
                span.style.cssText = css;
                holder.append(span);
                this.#probes.set(key, span);
            };
            for (const key of COLOR_KEYS)
                add(key, `color:var(--gc-${key}, ${THEME_DEFAULTS[key]})`);
            THEME_DEFAULTS.palette.forEach((fallback, i) => add(`palette${i}`, `color:var(--gc-palette-${i + 1}, ${fallback})`));
            add("font", `font-family:var(--gc-font, ${THEME_DEFAULTS.font})`);
            this.#canvas.after(holder);
            this.#cleanup.push(() => holder.remove());
        }
        const read = (key) => getComputedStyle(this.#probes.get(key));
        const fixed = this.#options.theme ?? {};
        return this.#themeCache = {
            background: fixed.background ?? read("background").color, text: fixed.text ?? read("text").color, grid: fixed.grid ?? read("grid").color,
            crosshair: fixed.crosshair ?? read("crosshair").color,
            up: fixed.up ?? read("up").color, down: fixed.down ?? read("down").color,
            palette: fixed.palette?.length ? fixed.palette : THEME_DEFAULTS.palette.map((_, i) => read(`palette${i}`).color),
            font: fixed.font ?? read("font").fontFamily,
        };
    }
    // Call after changing --gc-* variables on an element the observer does not watch.
    refreshTheme() {
        this.#themeCache = null;
        this.#invalidate();
    }
    setTheme(theme) {
        this.#options = { ...this.#options, theme };
        this.#themeCache = null;
        this.#invalidate();
    }
    // Lay out panes top to bottom and autoscale each one over the visible bars.
    #layout(theme) {
        const visible = this.#state.indicators.filter(item => item.visible);
        const paneOf = (item) => item.pane ?? indicator(item.id).pane;
        const own = visible.filter(item => paneOf(item) === "own");
        const weights = [3, ...own.map(item => this.#weights.get(item.uid) ?? 1)];
        weights[0] = this.#weights.get(null) ?? 3;
        if (this.#maximized !== undefined && (this.#maximized === null || own.some(item => item.uid === this.#maximized)))
            [null, ...own.map(item => item.uid)].forEach((uid, i) => { weights[i] = uid === this.#maximized ? 1 : 0; });
        // Collapsed panes keep a strip for their legend; the rest share what is left by weight.
        const collapsed = weights.map((_, i) => i > 0 && this.#maximized === undefined && this.#collapsed.has(own[i - 1].uid));
        const total = weights.reduce((sum, w, i) => sum + (collapsed[i] ? 0 : w), 0) || 1;
        const available = this.#height - TIME_HEIGHT - SEPARATOR * own.length - COLLAPSED * collapsed.filter(Boolean).length;
        const { from, to } = visibleRange(this.#view, this.#plotWidth);
        const start = Math.max(0, Math.floor(from)), end = Math.min(this.#bars.length - 1, Math.ceil(to));
        let colorIndex = 0;
        const colored = (uid) => {
            const plots = this.#state.indicators.find(item => item.uid === uid)?.plots ?? {};
            return (this.#outputs.get(uid) ?? []).flatMap(output => {
                // Colour slots are taken even by hidden plots, so hiding one never recolours its siblings.
                const color = plots[output.key]?.color ?? theme.palette[colorIndex++ % theme.palette.length];
                return plots[output.key]?.hidden ? [] : [{ output, color, width: plots[output.key]?.width ?? 1.5, uid }];
            });
        };
        const overlays = visible.filter(item => paneOf(item) === "price").flatMap(item => colored(item.uid));
        const lineOnly = ["line", "line_markers", "step_line", "area", "baseline", "columns"].includes(this.#state.style);
        let min = Infinity, max = -Infinity;
        for (let i = start; i <= end; i++) {
            const bar = this.#bars[i];
            min = Math.min(min, lineOnly ? bar.close : bar.low);
            max = Math.max(max, lineOnly ? bar.close : bar.high);
        }
        for (const { output } of overlays)
            for (let i = start; i <= end; i++) {
                const value = output.values[i];
                if (value != null) {
                    min = Math.min(min, value);
                    max = Math.max(max, value);
                }
            }
        const base = this.#bars[start]?.close ?? 1;
        this.#compareLines = this.#compare.map((series, i) => {
            const values = this.#bars.map(bar => closeAt(series.bars, bar.time));
            const anchor = values.slice(start, end + 1).find(value => value != null);
            const ratio = anchor ? base / anchor : 1;
            for (let j = start; j <= end; j++) {
                const value = values[j];
                if (value != null) {
                    min = Math.min(min, value * ratio);
                    max = Math.max(max, value * ratio);
                }
            }
            return { label: series.label, color: series.color ?? theme.palette[(theme.palette.length - 1 - i + theme.palette.length) % theme.palette.length], values, ratio };
        });
        // Price never touches the pane edge; with volume on, candles stay clear of the volume band at the bottom.
        const margins = { top: 0.1, bottom: this.#state.volume ? 0.3 : 0.08 };
        const mainView = { ...this.#manualPrice ? { ...this.#manualPrice, base } : autoscale(min, max, this.#state.priceMode, base, margins), invert: this.#state.invert };
        let top = 0;
        const panes = [];
        const mainHeight = available * weights[0] / total;
        panes.push({ uid: null, top, height: mainHeight, view: mainView, outputs: overlays, levels: [] });
        top += mainHeight;
        own.forEach((item, i) => {
            top += SEPARATOR;
            const height = collapsed[i + 1] ? COLLAPSED : available * weights[i + 1] / total;
            const definition = indicator(item.id);
            const outputs = colored(item.uid);
            let lo = Infinity, hi = -Infinity;
            for (const { output } of outputs) {
                if (output.kind === "histogram") {
                    lo = Math.min(lo, 0);
                    hi = Math.max(hi, 0);
                }
                for (let j = start; j <= end; j++) {
                    const value = output.values[j];
                    if (value != null) {
                        lo = Math.min(lo, value);
                        hi = Math.max(hi, value);
                    }
                }
            }
            const view = definition.range ? { min: definition.range[0], max: definition.range[1], mode: "linear", base: 1 }
                : autoscale(lo, hi, "linear", 1, { top: 0.1, bottom: 0.1 });
            // A collapsed pane draws nothing but its legend, so it keeps no plots or levels.
            panes.push({ uid: item.uid, top, height, view, outputs: collapsed[i + 1] ? [] : outputs, levels: collapsed[i + 1] ? [] : definition.levels ?? [] });
            top += height;
        });
        this.#panes = panes;
        // The price axis fits its widest label: the extremes of every pane plus room for the pill padding. Steps of 8px
        // keep it from twitching as prices tick.
        this.#ctx.font = `12px ${theme.font}`;
        let widest = 0;
        for (const pane of panes)
            for (const price of [pane.view.min, pane.view.max]) {
                const text = pane.uid === null ? this.#priceLabel(pane.view, price) : formatPrice(price, Math.abs(price) >= 100 ? 2 : 4);
                widest = Math.max(widest, this.#ctx.measureText(text).width);
            }
        this.#axis = Math.min(MAX_AXIS, Math.max(MIN_AXIS, Math.ceil((widest + 20) / 8) * 8));
        const key = JSON.stringify(panes.map(pane => [pane.uid, Math.round(pane.top), Math.round(pane.height)]));
        if (key !== this.#layoutKey) {
            this.#layoutKey = key;
            this.#options.onLayout?.(panes.map(({ uid, top, height }) => ({ uid, top, height })));
        }
    }
    #mapper(theme) {
        const main = this.#panes[0];
        return {
            x: time => indexToX(this.#view, this.#plotWidth, timeToIndex(this.#bars, time, this.#step)),
            y: price => priceToY(main.view, main.top, main.height, price),
            time: x => indexToTime(this.#bars, xToIndex(this.#view, this.#plotWidth, x), this.#step),
            index: time => timeToIndex(this.#bars, time, this.#step),
            width: this.#plotWidth, height: main.height, bars: this.#bars,
            price: value => formatPrice(value, this.#precision), duration, up: theme.up, down: theme.down,
        };
    }
    #render() {
        const ctx = this.#ctx, dpr = window.devicePixelRatio || 1;
        if (!this.#width || !this.#height)
            return;
        const theme = this.#theme();
        this.#layout(theme);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = theme.background;
        ctx.fillRect(0, 0, this.#width, this.#height);
        ctx.font = `12px ${theme.font}`;
        const width = this.#plotWidth;
        const { from, to } = visibleRange(this.#view, width);
        const start = Math.max(0, Math.floor(from) - 1), end = Math.min(this.#bars.length - 1, Math.ceil(to) + 1);
        const ticks = timeTicks(this.#bars, from, to, this.#view.spacing, this.#timeZone);
        for (const pane of this.#panes) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(0, pane.top, width, pane.height);
            ctx.clip();
            ctx.strokeStyle = theme.grid;
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (const tick of ticks) {
                const x = Math.round(indexToX(this.#view, width, tick.index)) + 0.5;
                ctx.moveTo(x, pane.top);
                ctx.lineTo(x, pane.top + pane.height);
            }
            for (const tick of (pane.height > COLLAPSED ? priceTicks(pane.view, pane.height) : [])) {
                const y = Math.round(priceToY(pane.view, pane.top, pane.height, tick.price)) + 0.5;
                ctx.moveTo(0, y);
                ctx.lineTo(width, y);
            }
            ctx.stroke();
            for (const level of pane.levels)
                this.#hline(priceToY(pane.view, pane.top, pane.height, level), theme.text, [4, 4]);
            if (pane.uid === null) {
                if (this.#state.volume)
                    this.#renderVolume(theme, pane, start, end);
                this.#drawPrimitives(theme, "below");
                this.#renderSeries(theme, pane, start, end);
            }
            if (pane.uid === null)
                for (const line of this.#compareLines) {
                    const output = { key: line.label, label: line.label, kind: "line", values: line.values.map(value => value == null ? null : value * line.ratio) };
                    this.#renderOutput(theme, pane, output, line.color, start, end);
                }
            for (const { output, color, width } of pane.outputs)
                this.#renderOutput(theme, pane, output, color, start, end, width);
            if (pane.uid === null)
                this.#renderDrawings(theme);
            if (pane.uid === null && this.#ruler) {
                const measure = { ...createDrawing("date_price_range", [this.#ruler.a, this.#ruler.b], theme.palette[0], this.#step), id: "measure" };
                const up = this.#ruler.b.price >= this.#ruler.a.price;
                measure.color = up ? theme.up : theme.down;
                this.#paint(theme, measure, this.#shapes(measure, this.#mapper(theme)));
            }
            ctx.restore();
        }
        this.#renderAxes(theme, ticks);
        // "above" primitives may draw over the price axis (order labels), so they run after it, clipped to the price pane.
        const mainPane = this.#panes[0];
        if (mainPane && this.#primitives.length) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(0, mainPane.top, this.#width, mainPane.height);
            ctx.clip();
            this.#drawPrimitives(theme, "above");
            ctx.restore();
        }
        this.#renderOverlay();
        const rangeKey = `${from.toFixed(2)}:${to.toFixed(2)}`;
        if (rangeKey !== this.#rangeKey) {
            this.#rangeKey = rangeKey;
            this.#options.onVisibleRange?.({ from, to });
        }
        const latest = to >= this.#bars.length - 1;
        if (latest !== this.#latestVisible) {
            this.#latestVisible = latest;
            this.#options.onLatestVisible?.(latest);
        }
    }
    get #timeZone() { return this.#options.timeZone ?? "UTC"; }
    setTimeZone(timeZone) {
        // Intl throws a RangeError for an unknown zone; surface it before storing.
        new Intl.DateTimeFormat("en-US", { timeZone });
        this.#options = { ...this.#options, timeZone };
        this.#invalidate();
    }
    #x(index) { return indexToX(this.#view, this.#plotWidth, index); }
    #hline(y, color, dash = [], width = this.#plotWidth) {
        const ctx = this.#ctx;
        ctx.save();
        ctx.strokeStyle = color;
        ctx.setLineDash(dash);
        ctx.globalAlpha = 0.6;
        ctx.beginPath();
        ctx.moveTo(0, Math.round(y) + 0.5);
        ctx.lineTo(width, Math.round(y) + 0.5);
        ctx.stroke();
        ctx.restore();
    }
    // Body width in device pixels: fills the slot when bars are dense, tends to 80% of it as they spread out, and
    // shares the wick's parity so the wick sits exactly in the middle.
    #bodyPx(dpr) {
        const spacing = this.#view.spacing;
        const wick = Math.max(1, Math.floor(dpr));
        if (spacing >= 2.5 && spacing <= 4)
            return Math.floor(3 * dpr);
        const coeff = 1 - 0.2 * Math.atan(Math.max(4, spacing) - 4) / (Math.PI / 2);
        let body = Math.max(Math.floor(dpr), Math.min(Math.floor(spacing * coeff * dpr), Math.floor(spacing * dpr)));
        if (body >= 2 && body % 2 !== wick % 2)
            body--;
        return Math.max(1, body);
    }
    #renderVolume(theme, pane, start, end) {
        const ctx = this.#ctx;
        let max = 0;
        for (let i = start; i <= end; i++)
            max = Math.max(max, this.#bars[i].volume ?? 0);
        if (!max)
            return;
        // Volume is background context: bottom quarter of the pane, low alpha, same body width as the candles.
        const dpr = window.devicePixelRatio || 1;
        const height = pane.height * 0.2, bottom = pane.top + pane.height;
        const bodyPx = this.#bodyPx(dpr);
        ctx.save();
        ctx.globalAlpha = 0.3;
        for (const up of [true, false]) {
            ctx.fillStyle = up ? theme.up : theme.down;
            ctx.beginPath();
            for (let i = start; i <= end; i++) {
                const bar = this.#bars[i];
                if (bar.volume == null || (bar.close >= bar.open) !== up)
                    continue;
                const h = Math.max(1 / dpr, Math.round(bar.volume / max * height * dpr) / dpr);
                const left = Math.round(this.#x(i) * dpr) / dpr - Math.floor(bodyPx / 2) / dpr;
                ctx.rect(left, bottom - h, bodyPx / dpr, h);
            }
            ctx.fill();
        }
        ctx.restore();
    }
    #renderSeries(theme, pane, start, end) {
        const ctx = this.#ctx, bars = this.#bars, style = this.#state.style;
        const y = (price) => priceToY(pane.view, pane.top, pane.height, price);
        const body = Math.max(1, this.#view.spacing * 0.7);
        const colorOf = (bar) => bar.close >= bar.open ? theme.up : theme.down;
        const closeLine = (stepped) => {
            ctx.beginPath();
            for (let i = start; i <= end; i++) {
                const x = this.#x(i), cy = y(bars[i].close);
                if (i === start)
                    ctx.moveTo(x, cy);
                else if (stepped) {
                    ctx.lineTo(x, y(bars[i - 1].close));
                    ctx.lineTo(x, cy);
                }
                else
                    ctx.lineTo(x, cy);
            }
        };
        if (end < start)
            return;
        switch (style) {
            case "candles":
            case "hollow_candles":
            case "heikin_ashi":
            case "renko":
            case "line_break":
            case "range": {
                // Snap to device pixels so bodies and wicks stay crisp at any zoom and devicePixelRatio. The body width is an
                // odd number of device pixels so the wick sits exactly in its middle. Up and down are drawn as one path each.
                const dpr = window.devicePixelRatio || 1;
                const px = (value) => Math.round(value * dpr) / dpr;
                const wick = Math.max(1, Math.floor(dpr)) / dpr;
                const bodyPx = this.#bodyPx(dpr);
                const bodyW = bodyPx / dpr;
                const hasWicks = style !== "renko" && style !== "line_break" && style !== "range";
                for (const up of [true, false]) {
                    const color = up ? theme.up : theme.down;
                    ctx.fillStyle = ctx.strokeStyle = color;
                    ctx.beginPath();
                    const hollow = new Path2D();
                    for (let i = start; i <= end; i++) {
                        const bar = bars[i];
                        if ((bar.close >= bar.open) !== up)
                            continue;
                        const center = px(this.#x(i));
                        const top = px(y(Math.max(bar.open, bar.close))), bottom = px(y(Math.min(bar.open, bar.close)));
                        const left = center - Math.floor(bodyPx / 2) / dpr;
                        const h = Math.max(1 / dpr, bottom - top);
                        if (hasWicks && bodyPx > 1) {
                            ctx.rect(center - wick / 2, px(y(bar.high)), wick, top - px(y(bar.high)));
                            ctx.rect(center - wick / 2, bottom, wick, px(y(bar.low)) - bottom);
                        }
                        else if (hasWicks)
                            ctx.rect(center - wick / 2, px(y(bar.high)), wick, Math.max(1 / dpr, px(y(bar.low)) - px(y(bar.high))));
                        if (style === "hollow_candles" && up && bodyPx > 2)
                            hollow.rect(left + 0.5 / dpr, top + 0.5 / dpr, bodyW - 1 / dpr, h - 1 / dpr);
                        else
                            ctx.rect(left, top, bodyW, h);
                    }
                    ctx.fill();
                    ctx.lineWidth = 1 / dpr;
                    ctx.stroke(hollow);
                    ctx.lineWidth = 1;
                }
                return;
            }
            case "bars":
            case "high_low": {
                ctx.lineWidth = Math.max(1, Math.min(2, this.#view.spacing / 6));
                for (let i = start; i <= end; i++) {
                    const bar = bars[i], x = Math.round(this.#x(i)) + 0.5;
                    ctx.strokeStyle = colorOf(bar);
                    ctx.beginPath();
                    ctx.moveTo(x, y(bar.high));
                    ctx.lineTo(x, y(bar.low));
                    if (style === "bars") {
                        ctx.moveTo(x - body / 2, y(bar.open));
                        ctx.lineTo(x, y(bar.open));
                        ctx.moveTo(x, y(bar.close));
                        ctx.lineTo(x + body / 2, y(bar.close));
                    }
                    ctx.stroke();
                }
                ctx.lineWidth = 1;
                return;
            }
            case "columns": {
                const bottom = pane.top + pane.height;
                for (let i = start; i <= end; i++) {
                    const bar = bars[i], previous = bars[i - 1];
                    ctx.fillStyle = !previous || bar.close >= previous.close ? theme.up : theme.down;
                    ctx.globalAlpha = 0.7;
                    ctx.fillRect(this.#x(i) - body / 2, y(bar.close), body, bottom - y(bar.close));
                }
                ctx.globalAlpha = 1;
                return;
            }
            case "line":
            case "line_markers":
            case "step_line": {
                ctx.strokeStyle = theme.palette[0];
                ctx.lineWidth = 2;
                closeLine(style === "step_line");
                ctx.stroke();
                ctx.lineWidth = 1;
                if (style === "line_markers") {
                    ctx.fillStyle = theme.palette[0];
                    for (let i = start; i <= end; i++) {
                        ctx.beginPath();
                        ctx.arc(this.#x(i), y(bars[i].close), 2.5, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
                return;
            }
            case "area":
            case "baseline": {
                const level = style === "baseline" ? y(pane.view.base) : pane.top + pane.height;
                const fill = (color, clipTop, clipBottom) => {
                    ctx.save();
                    ctx.beginPath();
                    ctx.rect(0, clipTop, this.#plotWidth, clipBottom - clipTop);
                    ctx.clip();
                    closeLine(false);
                    ctx.lineTo(this.#x(end), level);
                    ctx.lineTo(this.#x(start), level);
                    ctx.closePath();
                    ctx.globalAlpha = 0.2;
                    ctx.fillStyle = color;
                    ctx.fill();
                    ctx.globalAlpha = 1;
                    closeLine(false);
                    ctx.strokeStyle = color;
                    ctx.lineWidth = 2;
                    ctx.stroke();
                    ctx.restore();
                };
                if (style === "area")
                    fill(theme.palette[0], pane.top, pane.top + pane.height);
                else {
                    fill(theme.up, pane.top, level);
                    fill(theme.down, level, pane.top + pane.height);
                    this.#hline(level, theme.text, [2, 3]);
                }
                return;
            }
            case "hlc_area": {
                const band = (a, b, color) => {
                    ctx.beginPath();
                    for (let i = start; i <= end; i++)
                        ctx.lineTo(this.#x(i), y(a(bars[i])));
                    for (let i = end; i >= start; i--)
                        ctx.lineTo(this.#x(i), y(b(bars[i])));
                    ctx.globalAlpha = 0.2;
                    ctx.fillStyle = color;
                    ctx.fill();
                    ctx.globalAlpha = 1;
                };
                band(bar => bar.high, bar => bar.close, theme.up);
                band(bar => bar.close, bar => bar.low, theme.down);
                ctx.strokeStyle = theme.palette[0];
                ctx.lineWidth = 2;
                closeLine(false);
                ctx.stroke();
                ctx.lineWidth = 1;
                return;
            }
            case "kagi": {
                // Thick (yang) once a line exceeds the previous peak, thin (yin) once it breaks the previous trough.
                let thick = bars[0] ? bars[0].close >= bars[0].open : true;
                let peak = -Infinity, trough = Infinity;
                for (let i = 0; i <= end; i++) {
                    const bar = bars[i];
                    if (bar.close > bar.open && bar.close > peak && peak !== -Infinity)
                        thick = true;
                    if (bar.close < bar.open && bar.close < trough && trough !== Infinity)
                        thick = false;
                    if (bar.close > bar.open)
                        peak = Math.max(peak, bar.close);
                    else
                        trough = Math.min(trough, bar.close);
                    if (i < start)
                        continue;
                    const x = this.#x(i);
                    ctx.strokeStyle = thick ? theme.up : theme.down;
                    ctx.lineWidth = thick ? 3 : 1.5;
                    ctx.beginPath();
                    ctx.moveTo(i > 0 ? this.#x(i - 1) : x, y(bar.open));
                    ctx.lineTo(x, y(bar.open));
                    ctx.lineTo(x, y(bar.close));
                    ctx.stroke();
                }
                ctx.lineWidth = 1;
                return;
            }
            case "point_figure": {
                const box = brickSize(this.#source);
                const size = Math.max(2, Math.min(body, Math.abs(y(0) - y(box)) * 0.9));
                ctx.lineWidth = 1.5;
                for (let i = start; i <= end; i++) {
                    const bar = bars[i], x = this.#x(i), up = bar.close > bar.open;
                    ctx.strokeStyle = up ? theme.up : theme.down;
                    ctx.beginPath();
                    for (let price = bar.low; price <= bar.high + box / 2; price += box) {
                        const cy = y(price);
                        if (up) {
                            ctx.moveTo(x - size / 2, cy - size / 2);
                            ctx.lineTo(x + size / 2, cy + size / 2);
                            ctx.moveTo(x + size / 2, cy - size / 2);
                            ctx.lineTo(x - size / 2, cy + size / 2);
                        }
                        else {
                            ctx.moveTo(x + size / 2, cy);
                            ctx.arc(x, cy, size / 2, 0, Math.PI * 2);
                        }
                    }
                    ctx.stroke();
                }
                ctx.lineWidth = 1;
                return;
            }
            default: {
                const exhaustive = style;
                throw new Error(`no renderer for chart style ${String(exhaustive)}`);
            }
        }
    }
    #renderOutput(theme, pane, output, color, start, end, width = 1.5) {
        const ctx = this.#ctx, values = output.values;
        const y = (value) => priceToY(pane.view, pane.top, pane.height, value);
        if (output.kind === "histogram") {
            const zero = y(0), w = Math.max(1, this.#view.spacing * 0.6);
            ctx.globalAlpha = 0.6;
            for (let i = start; i <= end; i++) {
                const value = values[i];
                if (value == null)
                    continue;
                ctx.fillStyle = value >= 0 ? theme.up : theme.down;
                ctx.fillRect(this.#x(i) - w / 2, Math.min(zero, y(value)), w, Math.abs(y(value) - zero));
            }
            ctx.globalAlpha = 1;
            return;
        }
        ctx.strokeStyle = ctx.fillStyle = color;
        if (output.kind === "dots") {
            for (let i = start; i <= end; i++) {
                const value = values[i];
                if (value != null) {
                    ctx.beginPath();
                    ctx.arc(this.#x(i), y(value), 1.5, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
            return;
        }
        ctx.lineWidth = width;
        ctx.beginPath();
        let drawing = false;
        for (let i = start; i <= end; i++) {
            const value = values[i];
            if (value == null) {
                drawing = false;
                continue;
            }
            if (drawing)
                ctx.lineTo(this.#x(i), y(value));
            else
                ctx.moveTo(this.#x(i), y(value));
            drawing = true;
        }
        ctx.stroke();
        ctx.lineWidth = 1;
    }
    #shapes(drawing, mapper) { return geometry(drawing, mapper); }
    #renderDrawings(theme) {
        const mapper = this.#mapper(theme);
        const drafts = this.#state.drawingsHidden ? [] : this.#state.drawings.filter(item => !item.hidden);
        const preview = this.#preview();
        if (preview)
            drafts.push(preview);
        for (const drawing of drafts) {
            // Hover thickens the line by a pixel so the user can see what a click would pick.
            const hovered = drawing.id === this.#hovered && !this.#isSelected(drawing.id);
            this.#paint(theme, hovered ? { ...drawing, width: drawing.width + 1 } : drawing, this.#shapes(drawing, mapper));
            if (this.#isSelected(drawing.id) || drawing === preview || hovered) {
                this.#ctx.globalAlpha = hovered ? 0.5 : 1;
                for (const point of drawing.points) {
                    const x = mapper.x(point.time), y = mapper.y(point.price);
                    this.#ctx.fillStyle = theme.background;
                    this.#ctx.strokeStyle = drawing.color;
                    this.#ctx.beginPath();
                    this.#ctx.arc(x, y, HANDLE, 0, Math.PI * 2);
                    this.#ctx.fill();
                    this.#ctx.stroke();
                }
                this.#ctx.globalAlpha = 1;
            }
        }
    }
    #paint(theme, drawing, shapes) {
        const ctx = this.#ctx;
        const dash = drawing.style === "dashed" ? [6, 4] : drawing.style === "dotted" ? [2, 3] : [];
        for (const shape of shapes) {
            ctx.save();
            ctx.strokeStyle = shape.kind === "segment" && shape.color ? shape.color : drawing.color;
            ctx.lineWidth = shape.kind === "segment" && shape.thin ? 1 : drawing.width;
            ctx.setLineDash(shape.kind === "segment" && shape.dash ? [4, 4] : dash);
            if (shape.kind === "segment" && shape.alpha !== undefined)
                ctx.globalAlpha = shape.alpha;
            if (FREEHAND.has(drawing.type))
                ctx.lineCap = ctx.lineJoin = "round";
            switch (shape.kind) {
                case "segment": {
                    ctx.beginPath();
                    ctx.moveTo(shape.a.x, shape.a.y);
                    ctx.lineTo(shape.b.x, shape.b.y);
                    ctx.stroke();
                    if (shape.arrow) {
                        const angle = Math.atan2(shape.b.y - shape.a.y, shape.b.x - shape.a.x);
                        ctx.setLineDash([]);
                        ctx.beginPath();
                        ctx.moveTo(shape.b.x - 10 * Math.cos(angle - 0.4), shape.b.y - 10 * Math.sin(angle - 0.4));
                        ctx.lineTo(shape.b.x, shape.b.y);
                        ctx.lineTo(shape.b.x - 10 * Math.cos(angle + 0.4), shape.b.y - 10 * Math.sin(angle + 0.4));
                        ctx.stroke();
                    }
                    break;
                }
                case "polygon": {
                    ctx.beginPath();
                    shape.points.forEach((point, i) => i ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y));
                    ctx.closePath();
                    ctx.globalAlpha = shape.alpha;
                    ctx.fillStyle = shape.fill;
                    ctx.fill();
                    ctx.globalAlpha = 1;
                    if (shape.stroke)
                        ctx.stroke();
                    break;
                }
                case "ellipse": {
                    ctx.beginPath();
                    ctx.ellipse(shape.center.x, shape.center.y, shape.rx, shape.ry, 0, 0, Math.PI * 2);
                    ctx.globalAlpha = shape.alpha;
                    ctx.fillStyle = shape.fill;
                    ctx.fill();
                    ctx.globalAlpha = 1;
                    ctx.stroke();
                    break;
                }
                case "label": {
                    ctx.font = `${drawing.italic ? "italic " : ""}${drawing.bold ? "700 " : ""}${drawing.fontSize ?? (drawing.type === "text" ? 14 : 11)}px ${theme.font}`;
                    ctx.textAlign = shape.align;
                    ctx.textBaseline = shape.baseline;
                    if (shape.box) {
                        const width = ctx.measureText(shape.text).width + 8;
                        const left = shape.align === "center" ? shape.at.x - width / 2 : shape.align === "right" ? shape.at.x - width : shape.at.x;
                        const top = shape.baseline === "bottom" ? shape.at.y - 18 : shape.baseline === "top" ? shape.at.y + 2 : shape.at.y - 9;
                        ctx.fillStyle = theme.background;
                        ctx.globalAlpha = 0.85;
                        ctx.fillRect(left, top, width, 16);
                        ctx.globalAlpha = 1;
                        ctx.fillStyle = shape.color ?? drawing.color;
                        ctx.fillText(shape.text, shape.align === "center" ? shape.at.x : left + (shape.align === "right" ? width - 4 : 4), top + 8 + (shape.baseline === "bottom" ? 1 : 0));
                        ctx.textBaseline = "middle";
                    }
                    else {
                        ctx.fillStyle = shape.color ?? drawing.color;
                        ctx.fillText(shape.text, shape.at.x, shape.at.y);
                    }
                    break;
                }
                case "marker": {
                    const { x, y } = shape.at, dir = shape.up ? 1 : -1;
                    ctx.fillStyle = shape.up ? theme.up : theme.down;
                    ctx.beginPath();
                    ctx.moveTo(x, y);
                    ctx.lineTo(x - 8, y + dir * 10);
                    ctx.lineTo(x - 3, y + dir * 10);
                    ctx.lineTo(x - 3, y + dir * 18);
                    ctx.lineTo(x + 3, y + dir * 18);
                    ctx.lineTo(x + 3, y + dir * 10);
                    ctx.lineTo(x + 8, y + dir * 10);
                    ctx.closePath();
                    ctx.fill();
                    break;
                }
                default: {
                    const exhaustive = shape;
                    throw new Error(`unknown shape ${JSON.stringify(exhaustive)}`);
                }
            }
            ctx.restore();
        }
    }
    // The drawing being placed, with the pointer standing in for the next anchor.
    #preview() {
        if (!this.#tool || !this.#pending || !this.#pointer)
            return null;
        const needed = tool(this.#tool).points;
        if (needed === 0) {
            const points = FREEHAND.has(this.#tool) ? [...this.#pending] : [...this.#pending, this.#anchor(this.#pointer, this.#pending.at(-1))];
            if (points.length < 2)
                points.push(points[0]);
            return { ...createDrawing(this.#tool, points.slice(0, MAX_POINTS), this.#theme().palette[0], this.#step), id: "preview" };
        }
        const points = [...this.#pending, this.#anchor(this.#pointer, this.#pending.at(-1))].slice(0, needed);
        while (points.length < needed)
            points.push(points.at(-1));
        return { ...createDrawing(this.#tool, points, this.#theme().palette[0], this.#step), id: "preview" };
    }
    #renderAxes(theme, ticks) {
        const ctx = this.#ctx, width = this.#plotWidth;
        ctx.strokeStyle = theme.grid;
        ctx.beginPath();
        ctx.moveTo(width + 0.5, 0);
        ctx.lineTo(width + 0.5, this.#height - TIME_HEIGHT);
        ctx.moveTo(0, this.#height - TIME_HEIGHT + 0.5);
        ctx.lineTo(this.#width, this.#height - TIME_HEIGHT + 0.5);
        for (const pane of this.#panes.slice(1)) {
            ctx.moveTo(0, pane.top - SEPARATOR / 2);
            ctx.lineTo(this.#width, pane.top - SEPARATOR / 2);
        }
        ctx.stroke();
        ctx.fillStyle = theme.text;
        ctx.textBaseline = "middle";
        ctx.textAlign = "left";
        for (const pane of this.#panes) {
            const tickList = (pane.height > COLLAPSED ? priceTicks(pane.view, pane.height) : []);
            const decimals = pane.uid === null && pane.view.mode !== "percent" ? Math.max(decimalsFor(tickList[1] && tickList[0] ? tickList[1].label - tickList[0].label : 1), 0) : 2;
            for (const tick of tickList) {
                const y = priceToY(pane.view, pane.top, pane.height, tick.price);
                if (y < pane.top + 6 || y > pane.top + pane.height - 6)
                    continue;
                ctx.fillText(pane.view.mode === "percent" ? `${formatPrice(tick.label, 2)}%` : formatPrice(tick.label, pane.view.mode === "log" ? Math.max(decimals, 2) : decimals), width + 6, y);
            }
        }
        ctx.textAlign = "center";
        for (const tick of ticks) {
            const x = indexToX(this.#view, width, tick.index);
            if (x < 20 || x > width - 20)
                continue;
            ctx.font = `${tick.major ? "600 " : ""}12px ${theme.font}`;
            ctx.fillText(tick.label, x, this.#height - TIME_HEIGHT / 2);
        }
        ctx.font = `12px ${theme.font}`;
        // Last visible value of every line plot, in its colour on the axis. Labels that would overlap a previous one in
        // the same pane are skipped rather than stacked, so the axis stays readable with many plots.
        const index = Math.min(this.#bars.length - 1, Math.floor(visibleRange(this.#view, width).to));
        for (const pane of this.#panes) {
            const taken = [];
            for (const { output, color } of pane.outputs) {
                const value = output.kind === "line" ? output.values[index] : null;
                if (value == null)
                    continue;
                const y = priceToY(pane.view, pane.top, pane.height, value);
                if (y < pane.top + 8 || y > pane.top + pane.height - 8 || taken.some(other => Math.abs(other - y) < 18))
                    continue;
                taken.push(y);
                this.#axisLabel(width, y, pane.uid === null ? this.#priceLabel(pane.view, value) : formatPrice(value, Math.abs(value) >= 100 ? 2 : 4), color, "#ffffff");
            }
        }
        const last = this.#bars.at(-1);
        const main = this.#panes[0];
        if (last && main) {
            const y = priceToY(main.view, main.top, main.height, last.close);
            const color = last.close >= last.open ? theme.up : theme.down;
            if (y >= main.top && y <= main.top + main.height) {
                this.#hline(y, color, [1, 2]);
                // While the newest bar is still forming, count down to its close under the price.
                const remaining = last.time + this.#step - Date.now();
                const countdown = remaining > 0 && remaining <= this.#step ? clock(remaining) : null;
                this.#axisLabel(width, y, this.#priceLabel(main.view, last.close), color, "#ffffff", undefined, countdown);
                if (countdown && !this.#tick)
                    this.#tick = window.setTimeout(() => { this.#tick = 0; this.#invalidate(); }, 1000 - Date.now() % 1000);
            }
        }
    }
    #priceLabel(view, price) {
        return view.mode === "percent" ? `${formatPrice(toDisplay(view, price), 2)}%` : formatPrice(price, this.#precision);
    }
    // Filled pill on the price axis; an optional second line (the bar-close countdown) hangs below.
    #axisLabel(x, y, text, fill, ink, ctx = this.#ctx, sub = null) {
        const h = sub ? 34 : 20, top = Math.round(y - 10);
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.roundRect(x + 1, top, this.#axis - 2, h, 3);
        ctx.fill();
        ctx.fillStyle = ink;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(text, x + 7, top + 10);
        if (sub)
            ctx.fillText(sub, x + 7, top + 25);
    }
    #paneAt(y) { return this.#panes.findIndex(pane => y >= pane.top && y <= pane.top + pane.height); }
    #crosshairIndex() {
        if (!this.#pointer || !this.#bars.length)
            return null;
        const index = Math.round(xToIndex(this.#view, this.#plotWidth, this.#pointer.x));
        return Math.max(0, Math.min(this.#bars.length - 1, index));
    }
    #renderCrosshair(theme) {
        if (!this.#pointer && this.#syncedTime !== null && this.#bars.length) {
            this.#renderSyncedCrosshair(theme, this.#syncedTime);
            return;
        }
        const pointer = this.#pointer;
        if (!pointer || this.#drag?.kind === "pan" || pointer.x > this.#plotWidth || pointer.y > this.#height - TIME_HEIGHT)
            return;
        const index = Math.round(xToIndex(this.#view, this.#plotWidth, pointer.x));
        const x = this.#x(index);
        const paneIndex = this.#paneAt(pointer.y);
        const snapped = this.#snap(pointer);
        const ctx = this.#octx;
        if (this.#zoomBox) {
            const { a, b } = this.#zoomBox;
            ctx.fillStyle = theme.crosshair;
            ctx.globalAlpha = 0.15;
            ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
            ctx.globalAlpha = 1;
        }
        ctx.save();
        // Arrow mode shows only the axis labels; dot mode marks the point instead of drawing lines.
        if (this.#mode === "arrow" || this.#mode === "dot")
            ctx.globalAlpha = 0;
        if (this.#mode === "dot") {
            ctx.save();
            ctx.globalAlpha = 1;
            ctx.fillStyle = theme.crosshair;
            ctx.beginPath();
            ctx.arc(pointer.x, snapped.y, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
        ctx.strokeStyle = theme.crosshair;
        ctx.lineWidth = Math.max(1, Math.floor(window.devicePixelRatio || 1)) / (window.devicePixelRatio || 1);
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(Math.round(x) + 0.5, 0);
        ctx.lineTo(Math.round(x) + 0.5, this.#height - TIME_HEIGHT);
        if (paneIndex >= 0) {
            ctx.moveTo(0, Math.round(snapped.y) + 0.5);
            ctx.lineTo(this.#plotWidth, Math.round(snapped.y) + 0.5);
        }
        ctx.stroke();
        ctx.restore();
        if (paneIndex >= 0) {
            const pane = this.#panes[paneIndex];
            const price = yToPrice(pane.view, pane.top, pane.height, snapped.y);
            this.#axisLabel(this.#plotWidth, snapped.y, pane.uid === null ? this.#priceLabel(pane.view, price) : formatPrice(price, 2), theme.crosshair, "#ffffff", ctx);
        }
        this.#timePill(theme, x, indexToTime(this.#bars, index, this.#step));
    }
    // Another chart's crosshair, mirrored here: the time line and its pill, no price line since prices differ.
    #renderSyncedCrosshair(theme, time) {
        const index = Math.max(0, Math.min(this.#bars.length - 1, timeToIndex(this.#bars, time, this.#step)));
        const x = this.#x(index);
        if (x < 0 || x > this.#plotWidth)
            return;
        const ctx = this.#octx;
        ctx.save();
        ctx.strokeStyle = theme.crosshair;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(Math.round(x) + 0.5, 0);
        ctx.lineTo(Math.round(x) + 0.5, this.#height - TIME_HEIGHT);
        ctx.stroke();
        ctx.restore();
        this.#timePill(theme, x, indexToTime(this.#bars, index, this.#step));
    }
    #timePill(theme, x, time) {
        const ctx = this.#octx;
        const text = formatTime(time, this.#timeZone, this.#step < 86_400_000);
        ctx.font = `12px ${theme.font}`;
        const w = ctx.measureText(text).width + 16;
        // Mask the time ticks beside the pill so its text never collides with theirs.
        ctx.fillStyle = theme.background;
        ctx.fillRect(x - w / 2 - 40, this.#height - TIME_HEIGHT + 1, w + 80, TIME_HEIGHT - 1);
        ctx.fillStyle = theme.crosshair;
        ctx.beginPath();
        ctx.roundRect(Math.round(x - w / 2), this.#height - TIME_HEIGHT + 3, Math.round(w), TIME_HEIGHT - 6, 3);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.fillText(text, x, this.#height - TIME_HEIGHT / 2);
    }
    #emitCrosshair() {
        if (!this.#options.onCrosshair)
            return;
        const hovered = this.#crosshairIndex();
        // A crosshair mirrored from another chart also drives the legend, as if hovering that bar.
        const synced = hovered === null && this.#syncedTime !== null && this.#bars.length
            ? Math.max(0, Math.min(this.#bars.length - 1, Math.round(timeToIndex(this.#bars, this.#syncedTime, this.#step)))) : null;
        const index = hovered ?? synced ?? this.#bars.length - 1;
        const bar = this.#bars[index];
        if (!bar) {
            this.#options.onCrosshair(null);
            return;
        }
        const colors = new Map(this.#panes.flatMap(pane => pane.outputs.map(item => [item.output, item.color])));
        this.#options.onCrosshair({
            index, bar, previous: this.#bars[index - 1] ?? null, hovering: hovered !== null,
            indicators: this.#state.indicators.map(item => ({
                uid: item.uid,
                values: (this.#outputs.get(item.uid) ?? []).map(output => ({ label: output.label, color: colors.get(output) ?? "", value: output.values[index] ?? null })),
            })),
            compare: this.#compareLines.map(line => {
                const close = line.values[index] ?? null;
                const first = line.values.find(value => value != null);
                return { label: line.label, color: line.color, close, change: close != null && first ? (close / first - 1) * 100 : null };
            }),
        });
    }
    // Magnet snaps the pointer to the nearest OHLC value of the bar under it, in the main pane only.
    #snap(pointer) {
        const main = this.#panes[0];
        // Holding Ctrl/Cmd while drawing or dragging a point flips the magnet for that gesture.
        const editing = !!this.#tool || this.#drag?.kind === "point";
        const magnet = editing && this.#mods.ctrl ? !this.#state.magnet : this.#state.magnet;
        if (!magnet || !main || pointer.y > main.top + main.height)
            return pointer;
        const index = Math.round(xToIndex(this.#view, this.#plotWidth, pointer.x));
        const bar = this.#bars[index];
        if (!bar)
            return pointer;
        const ys = [bar.open, bar.high, bar.low, bar.close].map(price => priceToY(main.view, main.top, main.height, price));
        const y = ys.reduce((best, value) => Math.abs(value - pointer.y) < Math.abs(best - pointer.y) ? value : best);
        if (this.#state.magnetMode === "weak" && Math.abs(y - pointer.y) > 24)
            return pointer;
        return { x: this.#x(index), y };
    }
    // With Shift held, the new point keeps to 0°, 45° or 90° from `from` in screen space.
    #anchor(pointer, from) {
        const main = this.#panes[0];
        let p = this.#snap(pointer);
        if (from && this.#mods.shift) {
            const origin = { x: this.#x(timeToIndex(this.#bars, from.time, this.#step)), y: priceToY(main.view, main.top, main.height, from.price) };
            const dx = p.x - origin.x, dy = p.y - origin.y, length = Math.hypot(dx, dy);
            const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
            const horizontal = Math.abs(Math.sin(angle)) < 1e-9, vertical = Math.abs(Math.cos(angle)) < 1e-9;
            p = horizontal ? { x: p.x, y: origin.y } : vertical ? { x: origin.x, y: p.y } : { x: origin.x + Math.cos(angle) * length, y: origin.y + Math.sin(angle) * length };
        }
        return { time: indexToTime(this.#bars, xToIndex(this.#view, this.#plotWidth, p.x), this.#step), price: yToPrice(main.view, main.top, main.height, p.y) };
    }
    #point(event) {
        const rect = this.#canvas.getBoundingClientRect();
        return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    }
    // Selected drawing's handles win over bodies; later drawings sit on top.
    #hit(p) {
        const main = this.#panes[0];
        if (!main || p.y > main.top + main.height || p.x > this.#plotWidth)
            return null;
        const mapper = this.#mapper(this.#theme());
        const selected = this.selected;
        if (selected) {
            const point = selected.points.findIndex(anchor => Math.hypot(mapper.x(anchor.time) - p.x, mapper.y(anchor.price) - p.y) <= HANDLE + 3);
            if (point >= 0)
                return { id: selected.id, point };
        }
        if (this.#state.drawingsHidden)
            return null;
        for (const drawing of [...this.#state.drawings].reverse())
            if (!drawing.hidden && hitDrawing(drawing, geometry(drawing, mapper), p))
                return { id: drawing.id, point: null };
        return null;
    }
    #separatorAt(y) { return this.#panes.findIndex((pane, i) => i > 0 && Math.abs(y - (pane.top - SEPARATOR / 2)) <= SEPARATOR); }
    #down(event) {
        if (this.#flingFrame) {
            cancelAnimationFrame(this.#flingFrame);
            this.#flingFrame = 0;
        }
        this.#mods = { shift: event.shiftKey, ctrl: event.ctrlKey || event.metaKey };
        if (event.button !== 0)
            return;
        if (event.pointerType === "touch") {
            this.#touches.set(event.pointerId, this.#point(event));
            if (this.#touches.size === 2) {
                const [a, b] = [...this.#touches.values()];
                this.#pinch = { distance: Math.hypot(a.x - b.x, a.y - b.y) || 1, view: this.#view };
                this.#drag = null;
                this.#pending = null;
                return;
            }
        }
        this.#canvas.focus();
        const p = this.#point(event);
        this.#pointer = p;
        this.#canvas.setPointerCapture(event.pointerId);
        const main = this.#panes[0];
        if (!main)
            return;
        if (this.#tool && p.x <= this.#plotWidth && p.y <= main.top + main.height) {
            const anchor = this.#anchor(p, this.#pending?.at(-1));
            // A double-click lands two presses on one spot; the second must not add a duplicate anchor.
            const last = this.#pending?.at(-1);
            if (!(last && isVariable(this.#tool) && this.#downAt && Math.hypot(p.x - this.#downAt.x, p.y - this.#downAt.y) < 3))
                this.#pending = [...this.#pending ?? [], anchor];
            this.#downAt = p;
            if (FREEHAND.has(this.#tool))
                this.#pending = [anchor];
            if (this.#pending.length === tool(this.#tool).points)
                this.#place();
            this.#invalidate();
            return;
        }
        const inPlot = p.x <= this.#plotWidth && p.y <= this.#height - TIME_HEIGHT;
        if (this.#ruler && this.#mode !== "measure")
            this.#ruler = null;
        // Shift+click anywhere starts a quick measurement, as in other terminals.
        if (inPlot && (this.#mode === "measure" || (event.shiftKey && !this.#hit(p)))) {
            if (this.#mode !== "measure") {
                this.#mode = "measure";
                this.#options.onPointerMode?.("measure");
            }
            const anchor = this.#anchor(p);
            this.#ruler = { a: anchor, b: anchor };
            this.#invalidate();
            return;
        }
        if (inPlot && this.#mode === "zoom") {
            this.#zoomBox = { a: p, b: p };
            return;
        }
        if (inPlot && this.#mode === "eraser") {
            const hit = this.#hit(p);
            if (hit)
                this.deleteDrawing(hit.id);
            return;
        }
        const primitiveHit = this.#primitiveHit(p);
        if (primitiveHit) {
            this.#drag = { kind: "primitive", primitive: primitiveHit.primitive, part: primitiveHit.part, moved: false };
            return;
        }
        const separator = this.#separatorAt(p.y);
        if (separator > 0) {
            this.#drag = { kind: "separator", pane: separator, y: p.y, weights: this.#panes.map(pane => this.#weights.get(pane.uid) ?? (pane.uid === null ? 3 : 1)) };
            return;
        }
        if (p.x > this.#plotWidth) {
            const pane = this.#paneAt(p.y);
            if (pane === 0)
                this.#drag = { kind: "price_axis", pane, y: p.y, view: main.view };
            return;
        }
        if (p.y > this.#height - TIME_HEIGHT) {
            this.#drag = { kind: "time_axis", x: p.x, view: this.#view };
            return;
        }
        const hit = this.#hit(p);
        if (hit) {
            // Ctrl/Cmd-dragging a drawing's body drags a fresh copy and leaves the original where it was.
            if (event.shiftKey && hit.point === null) {
                const ids = this.selection;
                this.selectDrawings(ids.includes(hit.id) ? ids.filter(id => id !== hit.id) : [...ids, hit.id]);
                return;
            }
            if (hit.point === null && this.#mods.ctrl)
                hit.id = this.cloneDrawing(hit.id);
            const target = this.#state.drawings.find(item => item.id === hit.id);
            if (!this.#isSelected(hit.id)) {
                const group = target.group ? this.#state.drawings.filter(item => item.group === target.group && item.id !== hit.id).map(item => item.id) : [];
                this.selectDrawings([hit.id, ...group]);
            }
            else if (this.#selected !== hit.id) {
                // Clicking another member of the selection makes it primary without dropping the rest.
                const rest = this.selection.filter(id => id !== hit.id);
                this.selectDrawings([hit.id, ...rest]);
            }
            const drawing = this.selected;
            if (!drawing.locked) {
                const movable = this.#state.drawings.filter(item => this.#isSelected(item.id) && !item.locked);
                this.#drag = hit.point === null
                    ? { kind: "body", id: hit.id, start: this.#anchor(p), originals: new Map(movable.map(item => [item.id, item.points])), before: this.#state.drawings }
                    : { kind: "point", id: hit.id, point: hit.point, before: this.#state.drawings };
            }
            this.#invalidate();
            return;
        }
        this.#select(null);
        this.#drag = { kind: "pan", x: p.x, y: p.y, view: this.#view, price: this.#manualPrice ? main.view : null };
        this.#invalidate();
    }
    #downAt = null;
    #place() {
        if (!this.#tool || !this.#pending)
            return;
        if (isVariable(this.#tool) && this.#pending.length < 2) {
            this.#pending = null;
            return;
        }
        // Long freehand strokes keep every other anchor until they fit the cap.
        while (this.#pending.length > MAX_POINTS)
            this.#pending = this.#pending.filter((_, i) => i % 2 === 0);
        const drawing = { ...createDrawing(this.#tool, this.#pending, this.#theme().palette[0], this.#step), ...this.drawingDefaults[this.#tool] };
        // Drawing while "hide all" is on would add something invisible; showing them again is what the user expects.
        if (this.#state.drawingsHidden)
            this.setState({ drawingsHidden: false }, { history: false });
        this.#pending = null;
        this.#commit([...this.#state.drawings, drawing]);
        this.#select(drawing.id);
        // Stay-in-drawing mode keeps the tool armed for the next one, as when drawing a series of levels.
        if (this.stayInDrawingMode)
            this.#pending = null;
        else
            this.setTool(null);
    }
    #move(event) {
        this.#mods = { shift: event.shiftKey, ctrl: event.ctrlKey || event.metaKey };
        const p = this.#point(event);
        if (this.#touches.has(event.pointerId))
            this.#touches.set(event.pointerId, p);
        if (this.#pinch && this.#touches.size === 2) {
            const [a, b] = [...this.#touches.values()];
            const factor = Math.hypot(a.x - b.x, a.y - b.y) / this.#pinch.distance;
            this.#view = clampView(zoomTime(this.#pinch.view, this.#plotWidth, factor, Math.min((a.x + b.x) / 2, this.#plotWidth)), this.#plotWidth, this.#bars.length);
            this.#invalidate();
            return;
        }
        this.#pointer = p;
        if (this.#mode === "measure" && this.#ruler && event.buttons & 1) {
            this.#ruler.b = this.#anchor(p, this.#ruler.a);
            this.#invalidate();
            return;
        }
        if (this.#zoomBox && event.buttons & 1) {
            this.#zoomBox.b = p;
            this.#invalidate("overlay");
            return;
        }
        if (this.#tool && FREEHAND.has(this.#tool) && this.#pending && event.buttons & 1) {
            const last = this.#downAt;
            if (!last || Math.hypot(p.x - last.x, p.y - last.y) >= 3) {
                this.#pending.push(this.#anchor(p));
                this.#downAt = p;
            }
        }
        const drag = this.#drag;
        const main = this.#panes[0];
        if (drag && main) {
            switch (drag.kind) {
                case "pan": {
                    // Keep ~100ms of samples for the fling velocity on release.
                    const now = performance.now();
                    this.#samples.push({ t: now, x: p.x });
                    while (this.#samples.length > 2 && now - this.#samples[0].t > 100)
                        this.#samples.shift();
                    this.#view = clampView({ ...drag.view, right: drag.view.right - (p.x - drag.x) / drag.view.spacing }, this.#plotWidth, this.#bars.length);
                    if (drag.price)
                        this.#manualPrice = shiftPrice(drag.price, main.height, p.y - drag.y);
                    break;
                }
                case "price_axis":
                    this.#manualPrice = stretchPrice(drag.view, Math.exp((p.y - drag.y) / 200));
                    break;
                case "time_axis":
                    this.#view = clampView(zoomTime(drag.view, this.#plotWidth, Math.exp((p.x - drag.x) / 200)), this.#plotWidth, this.#bars.length);
                    break;
                case "separator": {
                    const above = drag.pane - 1, below = drag.pane;
                    const pairHeight = this.#panes[above].height + this.#panes[below].height;
                    const pairWeight = drag.weights[above] + drag.weights[below];
                    const shift = (p.y - drag.y) / pairHeight * pairWeight;
                    const a = Math.max(pairWeight * 0.1, Math.min(pairWeight * 0.9, drag.weights[above] + shift));
                    this.#weights.set(this.#panes[above].uid, a);
                    this.#weights.set(this.#panes[below].uid, pairWeight - a);
                    break;
                }
                case "primitive": {
                    const context = this.#primitiveContext(this.#theme());
                    drag.moved = true;
                    if (context)
                        drag.primitive.drag?.(drag.part, p, context);
                    break;
                }
                case "point":
                case "body": {
                    const drawing = this.#state.drawings.find(item => item.id === drag.id);
                    if (!drawing)
                        break;
                    const other = drawing.points.length > 1 ? drawing.points[drag.kind === "point" && drag.point === 0 ? 1 : 0] : undefined;
                    const anchor = this.#anchor(p, drag.kind === "point" ? other : undefined);
                    if (drag.kind === "point") {
                        const points = movePoint(drawing, drag.point, anchor);
                        this.#state = { ...this.#state, drawings: this.#state.drawings.map(item => item.id === drag.id ? { ...item, points } : item) };
                    }
                    else {
                        const dt = anchor.time - drag.start.time, dp = anchor.price - drag.start.price;
                        this.#state = { ...this.#state, drawings: this.#state.drawings.map(item => {
                                const original = drag.originals.get(item.id);
                                return original ? { ...item, points: moveDrawing({ ...item, points: original }, dt, dp) } : item;
                            }) };
                    }
                    break;
                }
                default: {
                    const exhaustive = drag;
                    throw new Error(`unknown drag ${JSON.stringify(exhaustive)}`);
                }
            }
        }
        const hit = drag || this.#tool || p.x > this.#plotWidth ? null : this.#hit(p);
        const primitive = drag || this.#tool ? null : this.#primitiveHit(p);
        this.#canvas.style.cursor = primitive ? primitive.primitive.cursor?.(primitive.part) ?? "pointer"
            : drag?.kind === "primitive" ? drag.primitive.cursor?.(drag.part) ?? "grabbing" : this.#cursor(p, hit);
        const hovered = hit?.id ?? null;
        const hoverChanged = hovered !== this.#hovered;
        this.#hovered = hovered;
        // Without a drag, a drawing in progress or a hover change, only the crosshair moved.
        this.#invalidate(drag || this.#pending || hoverChanged ? "all" : "overlay");
    }
    #cursor(p, hit) {
        if (this.#drag?.kind === "pan")
            return "grabbing";
        if (this.#drag?.kind === "point" || this.#drag?.kind === "body")
            return "move";
        if (this.#tool)
            return "crosshair";
        if (this.#separatorAt(p.y) > 0)
            return "row-resize";
        if (p.x > this.#plotWidth)
            return "ns-resize";
        if (p.y > this.#height - TIME_HEIGHT)
            return "ew-resize";
        if (this.#mode === "eraser")
            return hit ? "pointer" : "default";
        if (this.#mode === "arrow")
            return hit ? hit.point === null ? "pointer" : "move" : "default";
        if (this.#mode === "dot")
            return hit ? hit.point === null ? "pointer" : "move" : "none";
        return hit ? hit.point === null ? "pointer" : "move" : "crosshair";
    }
    // Touch pans carry on with decaying speed, the way native scroll views do. Mouse pans stop where they are released.
    #fling() {
        const first = this.#samples[0], last = this.#samples.at(-1);
        if (!first || !last || last.t - first.t < 10 || matchMedia("(prefers-reduced-motion: reduce)").matches)
            return;
        let velocity = (last.x - first.x) / (last.t - first.t);
        if (Math.abs(velocity) < 0.2)
            return;
        let previous = performance.now();
        const step = (now) => {
            const dt = now - previous;
            previous = now;
            this.#view = clampView({ ...this.#view, right: this.#view.right - velocity * dt / this.#view.spacing }, this.#plotWidth, this.#bars.length);
            this.#invalidate();
            velocity *= Math.pow(0.995, dt);
            this.#flingFrame = Math.abs(velocity) > 0.02 ? requestAnimationFrame(step) : 0;
        };
        this.#flingFrame = requestAnimationFrame(step);
    }
    #up(event) {
        const p = this.#point(event);
        this.#touches.delete(event.pointerId);
        if (event.pointerType === "touch" && this.#drag?.kind === "pan" && !this.#pinch)
            this.#fling();
        this.#samples = [];
        if (this.#pinch) {
            if (this.#touches.size < 2)
                this.#pinch = null;
            this.#drag = null;
            return;
        }
        const drag = this.#drag;
        this.#drag = null;
        if (this.#canvas.hasPointerCapture(event.pointerId))
            this.#canvas.releasePointerCapture(event.pointerId);
        // A measurement stays on screen after release and clears on the next press.
        if (this.#mode === "measure" && this.#ruler) {
            const kept = this.#ruler;
            this.#endGesture();
            this.#ruler = kept;
            this.#invalidate();
            return;
        }
        if (this.#zoomBox) {
            const { a, b } = this.#zoomBox;
            this.#zoomBox = null;
            const main = this.#panes[0];
            if (main && Math.abs(b.x - a.x) > 8) {
                const from = xToIndex(this.#view, this.#plotWidth, Math.min(a.x, b.x)), to = xToIndex(this.#view, this.#plotWidth, Math.max(a.x, b.x));
                const spacing = this.#plotWidth / Math.max(1, to - from);
                this.#view = clampView({ spacing, right: to }, this.#plotWidth, this.#bars.length);
                if (Math.abs(b.y - a.y) > 8) {
                    const hi = yToPrice(main.view, main.top, main.height, Math.min(a.y, b.y)), lo = yToPrice(main.view, main.top, main.height, Math.max(a.y, b.y));
                    this.#manualPrice = { ...main.view, min: Math.min(lo, hi), max: Math.max(lo, hi) };
                }
            }
            this.#endGesture();
            return;
        }
        if (drag?.kind === "primitive") {
            const context = this.#primitiveContext(this.#theme());
            if (context) {
                if (drag.moved)
                    drag.primitive.dragEnd?.(drag.part, p, context);
                else
                    drag.primitive.click?.(drag.part, p, context);
            }
            this.#invalidate();
            return;
        }
        if (this.#tool && FREEHAND.has(this.#tool) && this.#pending)
            this.#place();
        // Press, drag, release sets the next point at the release, for every multi-point tool: a three-point channel can
        // start with a drag and finish with a click.
        if (this.#tool && !FREEHAND.has(this.#tool) && this.#pending?.length && this.#downAt && Math.hypot(p.x - this.#downAt.x, p.y - this.#downAt.y) > 5) {
            this.#pending.push(this.#anchor(p, this.#pending.at(-1)));
            this.#downAt = p;
            if (this.#pending.length === tool(this.#tool).points)
                this.#place();
            this.#invalidate();
        }
        if (drag && (drag.kind === "point" || drag.kind === "body") && JSON.stringify(drag.before) !== JSON.stringify(this.#state.drawings)) {
            const after = this.#state.drawings;
            this.#state = { ...this.#state, drawings: drag.before };
            this.#commit(after, drag.before);
        }
        this.#invalidate();
    }
    #doubleClick(event) {
        const p = this.#point(event);
        if (this.#tool && isVariable(this.#tool)) {
            this.#place();
            this.#invalidate();
            return;
        }
        if (p.x > this.#plotWidth)
            this.resetPriceScale();
        else if (p.y > this.#height - TIME_HEIGHT)
            this.fit();
        else if (!this.#hit(p)) {
            const pane = this.#panes[this.#paneAt(p.y)];
            // Ctrl/Cmd+double-click folds an indicator pane to its legend strip; a plain double-click maximises.
            if (pane && pane.uid !== null && (event.ctrlKey || event.metaKey))
                this.toggleCollapse(pane.uid);
            else if (pane)
                this.toggleMaximize(pane.uid);
        }
    }
    #wheel(event) {
        event.preventDefault();
        const p = this.#point(event);
        if (Math.abs(event.deltaX) > Math.abs(event.deltaY) && !event.ctrlKey) {
            this.#view = clampView({ ...this.#view, right: this.#view.right + event.deltaX / this.#view.spacing }, this.#plotWidth, this.#bars.length);
        }
        else {
            this.#view = clampView(zoomTime(this.#view, this.#plotWidth, Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.002)), Math.min(p.x, this.#plotWidth)), this.#plotWidth, this.#bars.length);
        }
        this.#invalidate();
    }
    #contextMenu(event) {
        if (!this.#options.onContextMenu)
            return;
        event.preventDefault();
        const p = this.#point(event), at = { x: event.clientX, y: event.clientY };
        if (p.y > this.#height - TIME_HEIGHT) {
            this.#options.onContextMenu({ ...at, kind: "time_axis" });
            return;
        }
        const pane = this.#panes[this.#paneAt(p.y)];
        if (!pane)
            return;
        if (p.x > this.#plotWidth) {
            this.#options.onContextMenu({ ...at, kind: "price_axis", pane: pane.uid });
            return;
        }
        const hit = this.#hit(p);
        if (hit) {
            // Right-clicking inside a multi-selection keeps it, so the menu can act on all of it.
            if (!this.#isSelected(hit.id))
                this.#select(hit.id);
            this.#invalidate();
            this.#options.onContextMenu({ ...at, kind: "drawing", id: hit.id });
            return;
        }
        const time = indexToTime(this.#bars, xToIndex(this.#view, this.#plotWidth, p.x), this.#step);
        this.#options.onContextMenu({ ...at, kind: "pane", pane: pane.uid, time, price: yToPrice(pane.view, pane.top, pane.height, p.y) });
    }
    // Shortcuts follow the common trading-terminal layout: Ctrl/Cmd+arrows zoom and jump, plain arrows step one bar
    // or nudge the selected drawing, Ctrl+C/V copy and paste it, Alt+I inverts and Alt+R resets the view.
    #key(event) {
        const mod = event.metaKey || event.ctrlKey;
        const key = event.key.toLowerCase();
        if (mod && key === "z") {
            event.preventDefault();
            if (event.shiftKey)
                this.redo();
            else
                this.undo();
            return;
        }
        if (mod && key === "y") {
            event.preventDefault();
            this.redo();
            return;
        }
        if (mod && key === "c" && this.#selected) {
            event.preventDefault();
            this.copyDrawing(this.#selected);
            return;
        }
        if (mod && key === "v") {
            event.preventDefault();
            this.pasteDrawing();
            return;
        }
        if (mod && key === "g" && this.selection.length) {
            event.preventDefault();
            if (event.shiftKey)
                this.ungroupDrawings();
            else if (this.selection.length > 1)
                this.groupDrawings();
            return;
        }
        if (mod && event.altKey && event.code === "KeyH") {
            event.preventDefault();
            this.setState({ drawingsHidden: !this.#state.drawingsHidden });
            return;
        }
        if (event.altKey && !mod && event.code === "KeyI") {
            event.preventDefault();
            this.setState({ invert: !this.#state.invert });
            return;
        }
        if (event.altKey && !mod && event.code === "KeyR" && !event.shiftKey) {
            event.preventDefault();
            this.reset();
            return;
        }
        const pan = (bars) => {
            this.#view = clampView({ ...this.#view, right: this.#view.right + bars }, this.#plotWidth, this.#bars.length);
            this.#invalidate();
        };
        const selected = this.selected;
        const nudge = selected && !selected.locked && !mod;
        switch (event.key) {
            case "ArrowLeft":
                if (nudge)
                    this.nudgeDrawing(selected.id, -1, 0);
                else
                    pan(mod ? -Math.round(this.#plotWidth / this.#view.spacing / 2) : event.shiftKey ? -20 : -1);
                break;
            case "ArrowRight":
                if (nudge)
                    this.nudgeDrawing(selected.id, 1, 0);
                else
                    pan(mod ? Math.round(this.#plotWidth / this.#view.spacing / 2) : event.shiftKey ? 20 : 1);
                break;
            case "ArrowUp":
                if (nudge)
                    this.nudgeDrawing(selected.id, 0, -1);
                else
                    this.zoom(1.2);
                break;
            case "ArrowDown":
                if (nudge)
                    this.nudgeDrawing(selected.id, 0, 1);
                else
                    this.zoom(1 / 1.2);
                break;
            case "+":
            case "=":
                this.zoom(1.2);
                break;
            case "-":
                this.zoom(1 / 1.2);
                break;
            case "Delete":
            case "Backspace": {
                const ids = this.selection;
                if (ids.length)
                    this.#commit(this.#state.drawings.filter(item => !ids.includes(item.id)));
                break;
            }
            case "Enter":
                if (this.#tool && isVariable(this.#tool)) {
                    this.#place();
                    this.#invalidate();
                }
                else
                    return;
                break;
            case "Escape":
                if (this.#ruler || this.#zoomBox)
                    this.#endGesture();
                else if (this.#tool)
                    this.setTool(null);
                else
                    this.#select(null);
                this.#invalidate();
                break;
            default: return;
        }
        event.preventDefault();
    }
}
const MINUTE = 60_000;
// Bar-close countdown: "mm:ss", or "h:mm:ss" past an hour, or "Nd hh:mm" past a day.
export function clock(ms) {
    if (!(ms >= 0))
        throw new Error(`countdown must be a non-negative duration, got ${ms}`);
    const total = Math.floor(ms / 1000), pad = (value) => String(value).padStart(2, "0");
    const days = Math.floor(total / 86400), hours = Math.floor(total % 86400 / 3600), minutes = Math.floor(total % 3600 / 60), seconds = total % 60;
    if (days)
        return `${days}d ${pad(hours)}:${pad(minutes)}`;
    return hours ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}
export function duration(ms) {
    const sign = ms < 0 ? "-" : "";
    let rest = Math.abs(Math.round(ms / MINUTE));
    const days = Math.floor(rest / 1440);
    rest -= days * 1440;
    const hours = Math.floor(rest / 60);
    rest -= hours * 60;
    return sign + ([days && `${days}d`, hours && `${hours}h`, rest && `${rest}m`].filter(Boolean).join(" ") || "0m");
}
// One box for every brick-based style: a round number near twice the typical close-to-close move.
export function brickSize(bars) {
    const moves = [];
    for (let i = Math.max(1, bars.length - 200); i < bars.length; i++)
        moves.push(Math.abs(bars[i].close - bars[i - 1].close));
    const mean = moves.reduce((sum, move) => sum + move, 0) / (moves.length || 1);
    return niceStep(mean * 2 || Math.abs(bars.at(-1)?.close ?? 1) * 0.01 || 1);
}
// ponytail: box sizes are derived from the data; expose them as style settings when users ask to tune them.
export function transform(bars, style) {
    if (bars.length < 2)
        return bars;
    switch (style) {
        case "heikin_ashi": return heikinAshi(bars);
        case "renko": return renko(bars, { boxSize: brickSize(bars) });
        case "line_break": return lineBreak(bars, 3);
        case "kagi": return kagi(bars, { reversal: brickSize(bars) * 2 });
        case "point_figure": return pointAndFigure(bars, { boxSize: brickSize(bars), reversal: 3 });
        case "range": return rangeBars(bars, brickSize(bars) * 2);
        default: return bars;
    }
}
// Latest close at or before `time`, so a symbol with sparser bars still lines up with the main series.
export function closeAt(bars, time) {
    let lo = 0, hi = bars.length - 1, found = -1;
    while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (bars[mid].time <= time) {
            found = mid;
            lo = mid + 1;
        }
        else
            hi = mid - 1;
    }
    return found < 0 ? null : bars[found].close;
}
