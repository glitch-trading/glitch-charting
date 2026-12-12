import { autoscale, barStep, clampView, decimalsFor, fitView, formatPrice, formatTime, indexToTime, indexToX, niceStep, PRICE_MODES, priceTicks, priceToY, shiftPrice, stretchPrice, timeTicks, timeToIndex, toDisplay, visibleRange, xToIndex, yToPrice, zoomTime, pricePrecision, } from "./scale.js";
import { createDrawing, geometry, hitDrawing, moveDrawing, movePoint, parseDrawing, tool, } from "./drawings.js";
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
export const DEFAULT_STATE = { style: "candles", priceMode: "linear", volume: true, magnet: false, indicators: [], drawings: [] };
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
    if (typeof item.volume !== "boolean" || typeof item.magnet !== "boolean")
        throw new Error("volume and magnet must be booleans");
    if (!Array.isArray(item.indicators) || !Array.isArray(item.drawings))
        throw new Error("indicators and drawings must be arrays");
    const indicators = item.indicators.map((entry) => {
        const instance = entry;
        if (!instance || typeof instance.uid !== "string" || typeof instance.id !== "string" || typeof instance.visible !== "boolean")
            throw new Error("indicator needs uid, id and visible");
        // computeIndicator validates the id and every parameter against the definition.
        computeIndicator(instance.id, [], instance.params ?? {});
        return { uid: instance.uid, id: instance.id, params: { ...instance.params }, visible: instance.visible };
    });
    return { style, priceMode, volume: item.volume, magnet: item.magnet, indicators, drawings: item.drawings.map(parseDrawing) };
}
const AXIS_WIDTH = 72, TIME_HEIGHT = 26, SEPARATOR = 4, HANDLE = 5;
export class Chart {
    #canvas;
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
    #panes = [];
    #width = 0;
    #height = 0;
    #pointer = null;
    #drag = null;
    #tool = null;
    #pending = null;
    #selected = null;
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
        this.#canvas.style.cssText = "display:block;width:100%;height:100%;outline:none;touch-action:none";
        container.append(this.#canvas);
        const ctx = this.#canvas.getContext("2d");
        if (!ctx)
            throw new Error("canvas 2d context unavailable");
        this.#ctx = ctx;
        this.#resize = new ResizeObserver(() => this.#measure());
        this.#resize.observe(container);
        this.#listen("pointerdown", this.#down);
        this.#listen("pointermove", this.#move);
        this.#listen("pointerup", this.#up);
        this.#listen("pointerleave", () => { this.#pointer = null; this.#invalidate(); });
        this.#listen("dblclick", this.#doubleClick);
        this.#listen("wheel", this.#wheel, { passive: false });
        this.#listen("keydown", this.#key);
        this.#measure();
    }
    #listen(type, handler, options) {
        const bound = handler.bind(this);
        this.#canvas.addEventListener(type, bound, options);
        this.#cleanup.push(() => this.#canvas.removeEventListener(type, bound));
    }
    destroy() {
        cancelAnimationFrame(this.#frame);
        this.#resize.disconnect();
        this.#cleanup.forEach(fn => fn());
        this.#canvas.remove();
    }
    get state() { return this.#state; }
    get selected() { return this.#state.drawings.find(item => item.id === this.#selected) ?? null; }
    get tool() { return this.#tool; }
    setBars(bars) {
        const previous = this.#bars;
        const rightTime = previous.length ? indexToTime(previous, this.#view.right, this.#step) : null;
        const following = this.#view.right >= previous.length - 1;
        const offset = this.#view.right - (previous.length - 1);
        this.#source = bars;
        this.#rebuild();
        if (rightTime === null)
            this.fit();
        else
            this.#view = { ...this.#view, right: following ? this.#bars.length - 1 + offset : timeToIndex(this.#bars, rightTime, this.#step) };
    }
    setState(patch) {
        const next = parseState({ ...this.#state, ...patch });
        const restyle = next.style !== this.#state.style;
        const reindicate = JSON.stringify(next.indicators) !== JSON.stringify(this.#state.indicators);
        if (next.priceMode !== this.#state.priceMode)
            this.#manualPrice = null;
        const redraw = next.drawings !== this.#state.drawings;
        this.#state = next;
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
        this.#outputs = new Map(this.#state.indicators.map(item => [item.uid, computeIndicator(item.id, this.#bars, item.params)]));
        for (const uid of this.#weights.keys())
            if (uid !== null && !this.#outputs.has(uid))
                this.#weights.delete(uid);
    }
    addIndicator(id, params = {}) {
        indicator(id);
        const uid = crypto.randomUUID();
        this.setState({ indicators: [...this.#state.indicators, { uid, id, params, visible: true }] });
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
    #commit(drawings, before = this.#state.drawings) {
        this.#undo.push(before);
        if (this.#undo.length > 100)
            this.#undo.shift();
        this.#redo = [];
        this.setState({ drawings });
    }
    updateDrawing(id, patch) {
        if (!this.#state.drawings.some(item => item.id === id))
            throw new Error(`no drawing ${id}`);
        this.#commit(this.#state.drawings.map(item => item.id === id ? { ...item, ...patch } : item));
        this.#select(id);
    }
    deleteDrawing(id) { this.#commit(this.#state.drawings.filter(item => item.id !== id)); }
    clearDrawings() { if (this.#state.drawings.length)
        this.#commit([]); }
    undo() {
        const previous = this.#undo.pop();
        if (!previous)
            return;
        this.#redo.push(this.#state.drawings);
        this.setState({ drawings: previous });
    }
    redo() {
        const next = this.#redo.pop();
        if (!next)
            return;
        this.#undo.push(this.#state.drawings);
        this.setState({ drawings: next });
    }
    fit() {
        this.#view = fitView(this.#plotWidth, this.#bars.length);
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
    get #plotWidth() { return Math.max(1, this.#width - AXIS_WIDTH); }
    #measure() {
        const rect = this.#canvas.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        const firstLayout = this.#width === 0;
        this.#width = rect.width;
        this.#height = rect.height;
        this.#canvas.width = Math.round(rect.width * dpr);
        this.#canvas.height = Math.round(rect.height * dpr);
        if (firstLayout && this.#bars.length)
            this.fit();
        this.#render();
    }
    #invalidate() {
        if (this.#frame)
            return;
        this.#frame = requestAnimationFrame(() => { this.#frame = 0; this.#render(); });
    }
    #select(id) {
        if (id === this.#selected)
            return;
        this.#selected = id;
        this.#options.onSelect?.(this.selected);
    }
    #theme() {
        const style = getComputedStyle(this.#canvas);
        const token = (name) => style.getPropertyValue(name).trim();
        return {
            background: token("--card"), text: token("--muted-foreground"), grid: token("--border"),
            up: token("--primary"), down: token("--destructive"),
            palette: ["--chart-1", "--chart-2", "--chart-3", "--chart-4", "--chart-5"].map(token), font: style.fontFamily,
        };
    }
    // Lay out panes top to bottom and autoscale each one over the visible bars.
    #layout(theme) {
        const visible = this.#state.indicators.filter(item => item.visible);
        const own = visible.filter(item => indicator(item.id).pane === "own");
        const weights = [3, ...own.map(item => this.#weights.get(item.uid) ?? 1)];
        weights[0] = this.#weights.get(null) ?? 3;
        const total = weights.reduce((sum, w) => sum + w, 0);
        const available = this.#height - TIME_HEIGHT - SEPARATOR * own.length;
        const { from, to } = visibleRange(this.#view, this.#plotWidth);
        const start = Math.max(0, Math.floor(from)), end = Math.min(this.#bars.length - 1, Math.ceil(to));
        let colorIndex = 0;
        const colored = (uid) => (this.#outputs.get(uid) ?? []).map(output => ({ output, color: theme.palette[colorIndex++ % theme.palette.length] }));
        const overlays = visible.filter(item => indicator(item.id).pane === "price").flatMap(item => colored(item.uid));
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
        const margins = { top: 0.1, bottom: this.#state.volume ? 0.25 : 0.1 };
        const mainView = this.#manualPrice ? { ...this.#manualPrice, base } : autoscale(min, max, this.#state.priceMode, base, margins);
        let top = 0;
        const panes = [];
        const mainHeight = available * weights[0] / total;
        panes.push({ uid: null, top, height: mainHeight, view: mainView, outputs: overlays, levels: [] });
        top += mainHeight;
        own.forEach((item, i) => {
            top += SEPARATOR;
            const height = available * weights[i + 1] / total;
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
            panes.push({ uid: item.uid, top, height, view, outputs, levels: definition.levels ?? [] });
            top += height;
        });
        this.#panes = panes;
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
        ctx.font = `11px ${theme.font}`;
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
            for (const tick of priceTicks(pane.view, pane.height)) {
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
                this.#renderSeries(theme, pane, start, end);
            }
            for (const { output, color } of pane.outputs)
                this.#renderOutput(theme, pane, output, color, start, end);
            if (pane.uid === null)
                this.#renderDrawings(theme);
            ctx.restore();
        }
        this.#renderAxes(theme, ticks);
        this.#renderCrosshair(theme);
        this.#emitCrosshair();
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
    #renderVolume(theme, pane, start, end) {
        const ctx = this.#ctx;
        let max = 0;
        for (let i = start; i <= end; i++)
            max = Math.max(max, this.#bars[i].volume ?? 0);
        if (!max)
            return;
        const height = pane.height * 0.2, bottom = pane.top + pane.height;
        const w = Math.max(1, this.#view.spacing * 0.7);
        ctx.save();
        ctx.globalAlpha = 0.35;
        for (let i = start; i <= end; i++) {
            const bar = this.#bars[i];
            if (bar.volume == null)
                continue;
            ctx.fillStyle = bar.close >= bar.open ? theme.up : theme.down;
            const h = bar.volume / max * height;
            ctx.fillRect(this.#x(i) - w / 2, bottom - h, w, h);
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
                for (let i = start; i <= end; i++) {
                    const bar = bars[i], x = this.#x(i), color = colorOf(bar);
                    const top = y(Math.max(bar.open, bar.close)), bottom = y(Math.min(bar.open, bar.close));
                    ctx.strokeStyle = ctx.fillStyle = color;
                    if (style !== "renko" && style !== "line_break" && style !== "range") {
                        ctx.beginPath();
                        ctx.moveTo(Math.round(x) + 0.5, y(bar.high));
                        ctx.lineTo(Math.round(x) + 0.5, top);
                        ctx.moveTo(Math.round(x) + 0.5, bottom);
                        ctx.lineTo(Math.round(x) + 0.5, y(bar.low));
                        ctx.stroke();
                    }
                    const h = Math.max(1, bottom - top);
                    if (style === "hollow_candles" && bar.close >= bar.open)
                        ctx.strokeRect(Math.round(x - body / 2) + 0.5, Math.round(top) + 0.5, Math.round(body) - 1, Math.round(h));
                    else
                        ctx.fillRect(x - body / 2, top, body, h);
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
    #renderOutput(theme, pane, output, color, start, end) {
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
        ctx.lineWidth = 1.5;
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
        const drafts = [...this.#state.drawings];
        const preview = this.#preview();
        if (preview)
            drafts.push(preview);
        for (const drawing of drafts) {
            this.#paint(theme, drawing, this.#shapes(drawing, mapper));
            if (drawing.id === this.#selected || drawing === preview) {
                for (const point of drawing.points) {
                    const x = mapper.x(point.time), y = mapper.y(point.price);
                    this.#ctx.fillStyle = theme.background;
                    this.#ctx.strokeStyle = drawing.color;
                    this.#ctx.beginPath();
                    this.#ctx.arc(x, y, HANDLE, 0, Math.PI * 2);
                    this.#ctx.fill();
                    this.#ctx.stroke();
                }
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
                    ctx.font = `${drawing.type === "text" ? 14 : 11}px ${theme.font}`;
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
        const points = [...this.#pending, this.#anchor(this.#pointer)].slice(0, needed);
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
            const tickList = priceTicks(pane.view, pane.height);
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
            ctx.font = `${tick.major ? "600 " : ""}11px ${theme.font}`;
            ctx.fillText(tick.label, x, this.#height - TIME_HEIGHT / 2);
        }
        ctx.font = `11px ${theme.font}`;
        const last = this.#bars.at(-1);
        const main = this.#panes[0];
        if (last && main) {
            const y = priceToY(main.view, main.top, main.height, last.close);
            const color = last.close >= last.open ? theme.up : theme.down;
            if (y >= main.top && y <= main.top + main.height) {
                this.#hline(y, color, [2, 2]);
                this.#axisLabel(width, y, this.#priceLabel(main.view, last.close), color, theme);
            }
        }
    }
    #priceLabel(view, price) {
        return view.mode === "percent" ? `${formatPrice(toDisplay(view, price), 2)}%` : formatPrice(price, this.#precision);
    }
    #axisLabel(x, y, text, color, theme) {
        const ctx = this.#ctx;
        ctx.fillStyle = color;
        ctx.fillRect(x, y - 9, AXIS_WIDTH, 18);
        ctx.fillStyle = theme.background;
        ctx.textAlign = "left";
        ctx.fillText(text, x + 6, y);
    }
    #paneAt(y) { return this.#panes.findIndex(pane => y >= pane.top && y <= pane.top + pane.height); }
    #crosshairIndex() {
        if (!this.#pointer || !this.#bars.length)
            return null;
        const index = Math.round(xToIndex(this.#view, this.#plotWidth, this.#pointer.x));
        return Math.max(0, Math.min(this.#bars.length - 1, index));
    }
    #renderCrosshair(theme) {
        const pointer = this.#pointer;
        if (!pointer || this.#drag?.kind === "pan" || pointer.x > this.#plotWidth || pointer.y > this.#height - TIME_HEIGHT)
            return;
        const index = Math.round(xToIndex(this.#view, this.#plotWidth, pointer.x));
        const x = this.#x(index);
        const paneIndex = this.#paneAt(pointer.y);
        const snapped = this.#snap(pointer);
        const ctx = this.#ctx;
        ctx.save();
        ctx.strokeStyle = theme.text;
        ctx.setLineDash([4, 4]);
        ctx.globalAlpha = 0.7;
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
            this.#axisLabel(this.#plotWidth, snapped.y, pane.uid === null ? this.#priceLabel(pane.view, price) : formatPrice(price, 2), theme.text, theme);
        }
        const time = indexToTime(this.#bars, index, this.#step);
        const text = formatTime(time, this.#timeZone, this.#step < 86_400_000);
        ctx.font = `11px ${theme.font}`;
        const w = ctx.measureText(text).width + 12;
        ctx.fillStyle = theme.text;
        ctx.fillRect(x - w / 2, this.#height - TIME_HEIGHT, w, TIME_HEIGHT);
        ctx.fillStyle = theme.background;
        ctx.textAlign = "center";
        ctx.fillText(text, x, this.#height - TIME_HEIGHT / 2);
    }
    #emitCrosshair() {
        if (!this.#options.onCrosshair)
            return;
        const hovered = this.#crosshairIndex();
        const index = hovered ?? this.#bars.length - 1;
        const bar = this.#bars[index];
        if (!bar) {
            this.#options.onCrosshair(null);
            return;
        }
        const colors = new Map(this.#panes.flatMap(pane => pane.outputs.map(item => [item.output, item.color])));
        this.#options.onCrosshair({
            index, bar, hovering: hovered !== null,
            indicators: this.#state.indicators.map(item => ({
                uid: item.uid,
                values: (this.#outputs.get(item.uid) ?? []).map(output => ({ label: output.label, color: colors.get(output) ?? "", value: output.values[index] ?? null })),
            })),
        });
    }
    // Magnet snaps the pointer to the nearest OHLC value of the bar under it, in the main pane only.
    #snap(pointer) {
        const main = this.#panes[0];
        if (!this.#state.magnet || !main || pointer.y > main.top + main.height)
            return pointer;
        const index = Math.round(xToIndex(this.#view, this.#plotWidth, pointer.x));
        const bar = this.#bars[index];
        if (!bar)
            return pointer;
        const ys = [bar.open, bar.high, bar.low, bar.close].map(price => priceToY(main.view, main.top, main.height, price));
        const y = ys.reduce((best, value) => Math.abs(value - pointer.y) < Math.abs(best - pointer.y) ? value : best);
        return { x: this.#x(index), y };
    }
    #anchor(pointer) {
        const main = this.#panes[0];
        const p = this.#snap(pointer);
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
        for (const drawing of [...this.#state.drawings].reverse())
            if (hitDrawing(drawing, geometry(drawing, mapper), p))
                return { id: drawing.id, point: null };
        return null;
    }
    #separatorAt(y) { return this.#panes.findIndex((pane, i) => i > 0 && Math.abs(y - (pane.top - SEPARATOR / 2)) <= SEPARATOR); }
    #down(event) {
        if (event.button !== 0)
            return;
        this.#canvas.focus();
        const p = this.#point(event);
        this.#pointer = p;
        this.#canvas.setPointerCapture(event.pointerId);
        const main = this.#panes[0];
        if (!main)
            return;
        if (this.#tool && p.x <= this.#plotWidth && p.y <= main.top + main.height) {
            this.#pending = [...this.#pending ?? [], this.#anchor(p)];
            this.#downAt = p;
            if (this.#pending.length === tool(this.#tool).points)
                this.#place();
            this.#invalidate();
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
            this.#select(hit.id);
            const drawing = this.selected;
            if (!drawing.locked) {
                this.#drag = hit.point === null
                    ? { kind: "body", id: hit.id, start: this.#anchor(p), original: drawing.points, before: this.#state.drawings }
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
        const drawing = createDrawing(this.#tool, this.#pending, this.#theme().palette[0], this.#step);
        this.#pending = null;
        this.#commit([...this.#state.drawings, drawing]);
        this.#select(drawing.id);
        this.setTool(null);
    }
    #move(event) {
        const p = this.#point(event);
        this.#pointer = p;
        const drag = this.#drag;
        const main = this.#panes[0];
        if (drag && main) {
            switch (drag.kind) {
                case "pan": {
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
                case "point":
                case "body": {
                    const drawing = this.#state.drawings.find(item => item.id === drag.id);
                    if (!drawing)
                        break;
                    const anchor = this.#anchor(p);
                    const points = drag.kind === "point" ? movePoint(drawing, drag.point, anchor)
                        : moveDrawing({ ...drawing, points: drag.original }, anchor.time - drag.start.time, anchor.price - drag.start.price);
                    this.#state = { ...this.#state, drawings: this.#state.drawings.map(item => item.id === drag.id ? { ...item, points } : item) };
                    break;
                }
                default: {
                    const exhaustive = drag;
                    throw new Error(`unknown drag ${JSON.stringify(exhaustive)}`);
                }
            }
        }
        this.#canvas.style.cursor = this.#cursor(p);
        this.#invalidate();
    }
    #cursor(p) {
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
        const hit = this.#hit(p);
        return hit ? hit.point === null ? "pointer" : "move" : "crosshair";
    }
    #up(event) {
        const p = this.#point(event);
        const drag = this.#drag;
        this.#drag = null;
        if (this.#canvas.hasPointerCapture(event.pointerId))
            this.#canvas.releasePointerCapture(event.pointerId);
        // Two-point tools also work as press, drag, release.
        if (this.#tool && this.#pending?.length === 1 && tool(this.#tool).points === 2 && this.#downAt && Math.hypot(p.x - this.#downAt.x, p.y - this.#downAt.y) > 5) {
            this.#pending.push(this.#anchor(p));
            this.#place();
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
        if (p.x > this.#plotWidth)
            this.resetPriceScale();
        else if (p.y > this.#height - TIME_HEIGHT)
            this.fit();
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
    #key(event) {
        const mod = event.metaKey || event.ctrlKey;
        if (mod && event.key.toLowerCase() === "z") {
            event.preventDefault();
            if (event.shiftKey)
                this.redo();
            else
                this.undo();
            return;
        }
        if (mod && event.key.toLowerCase() === "y") {
            event.preventDefault();
            this.redo();
            return;
        }
        const pan = (bars) => {
            this.#view = clampView({ ...this.#view, right: this.#view.right + bars }, this.#plotWidth, this.#bars.length);
            this.#invalidate();
        };
        switch (event.key) {
            case "ArrowLeft":
                pan(event.shiftKey ? -20 : -1);
                break;
            case "ArrowRight":
                pan(event.shiftKey ? 20 : 1);
                break;
            case "ArrowUp":
            case "+":
            case "=":
                this.zoom(1.2);
                break;
            case "ArrowDown":
            case "-":
                this.zoom(1 / 1.2);
                break;
            case "Delete":
            case "Backspace":
                if (this.#selected)
                    this.deleteDrawing(this.#selected);
                break;
            case "Escape":
                if (this.#tool)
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
