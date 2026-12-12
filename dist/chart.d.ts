import type { Bar } from "./model.ts";
import { type PriceMode } from "./scale.ts";
import { type Drawing, type DrawingStyle, type DrawingType, type XY } from "./drawings.ts";
export declare const CHART_STYLES: readonly [{
    readonly style: "candles";
    readonly label: "Candles";
}, {
    readonly style: "hollow_candles";
    readonly label: "Hollow candles";
}, {
    readonly style: "heikin_ashi";
    readonly label: "Heikin Ashi";
}, {
    readonly style: "bars";
    readonly label: "Bars";
}, {
    readonly style: "columns";
    readonly label: "Columns";
}, {
    readonly style: "high_low";
    readonly label: "High-low";
}, {
    readonly style: "line";
    readonly label: "Line";
}, {
    readonly style: "line_markers";
    readonly label: "Line with markers";
}, {
    readonly style: "step_line";
    readonly label: "Step line";
}, {
    readonly style: "area";
    readonly label: "Area";
}, {
    readonly style: "hlc_area";
    readonly label: "HLC area";
}, {
    readonly style: "baseline";
    readonly label: "Baseline";
}, {
    readonly style: "renko";
    readonly label: "Renko";
}, {
    readonly style: "line_break";
    readonly label: "Line break";
}, {
    readonly style: "kagi";
    readonly label: "Kagi";
}, {
    readonly style: "point_figure";
    readonly label: "Point & figure";
}, {
    readonly style: "range";
    readonly label: "Range";
}];
export type ChartStyle = typeof CHART_STYLES[number]["style"];
export declare const SOURCES: readonly ["close", "open", "high", "low", "hl2", "hlc3", "ohlc4"];
export type Source = typeof SOURCES[number];
export type PlotStyle = {
    color?: string;
    width?: number;
    hidden?: boolean;
};
export type IndicatorInstance = {
    uid: string;
    id: string;
    params: Record<string, number>;
    visible: boolean;
    source?: Source;
    pane?: "price" | "own";
    plots?: Record<string, PlotStyle>;
    symbol?: string;
};
export type ChartState = {
    style: ChartStyle;
    priceMode: PriceMode;
    volume: boolean;
    magnet: boolean;
    invert: boolean;
    drawingsHidden: boolean;
    magnetMode: "weak" | "strong";
    indicators: IndicatorInstance[];
    drawings: Drawing[];
};
export declare const DEFAULT_STATE: ChartState;
export declare function parseState(value: unknown): ChartState;
export type LegendValue = {
    label: string;
    color: string;
    value: number | null;
};
export type Crosshair = {
    index: number;
    bar: Bar;
    previous: Bar | null;
    hovering: boolean;
    indicators: {
        uid: string;
        values: LegendValue[];
    }[];
    compare: {
        label: string;
        color: string;
        close: number | null;
        change: number | null;
    }[];
};
export type CompareSeries = {
    label: string;
    bars: Bar[];
    color?: string;
};
export type PaneLayout = {
    uid: string | null;
    top: number;
    height: number;
};
export type ChartOptions = {
    timeZone?: string;
    theme?: Partial<ChartTheme>;
    onChange?(state: ChartState): void;
    onCrosshair?(info: Crosshair | null): void;
    onLayout?(panes: PaneLayout[]): void;
    onSelect?(drawing: Drawing | null): void;
    onTool?(tool: DrawingType | null): void;
    onLatestVisible?(visible: boolean): void;
    onContextMenu?(event: ContextTarget): void;
    onPointerMode?(mode: PointerMode): void;
    onVisibleRange?(range: {
        from: number;
        to: number;
    }): void;
};
export declare const POINTER_MODES: readonly ["cross", "dot", "arrow", "eraser", "measure", "zoom"];
export type PointerMode = typeof POINTER_MODES[number];
export type ContextTarget = {
    x: number;
    y: number;
} & ({
    kind: "drawing";
    id: string;
} | {
    kind: "price_axis";
    pane: string | null;
} | {
    kind: "time_axis";
} | {
    kind: "pane";
    pane: string | null;
    time: number;
    price: number;
});
export type PrimitiveContext = {
    ctx: CanvasRenderingContext2D;
    theme: ChartTheme;
    bars: readonly Bar[];
    plotWidth: number;
    axisWidth: number;
    top: number;
    height: number;
    from: number;
    to: number;
    x(time: number): number;
    y(price: number): number;
    time(x: number): number;
    price(y: number): number;
    barSpacing: number;
    axisLabel(y: number, text: string, fill: string, ink?: string): void;
    font(size?: number, weight?: number): string;
};
export type Primitive = {
    layer?: "below" | "above";
    draw(c: PrimitiveContext): void;
    hit?(p: XY, c: PrimitiveContext): string | null;
    cursor?(part: string): string;
    click?(part: string, p: XY, c: PrimitiveContext): void;
    drag?(part: string, p: XY, c: PrimitiveContext): void;
    dragEnd?(part: string, p: XY, c: PrimitiveContext): void;
    leave?(): void;
};
export type ChartTheme = {
    background: string;
    text: string;
    grid: string;
    crosshair: string;
    up: string;
    down: string;
    palette: string[];
    font: string;
};
export declare const THEME_DEFAULTS: Record<Exclude<keyof ChartTheme, "palette" | "font">, string> & {
    palette: string[];
    font: string;
};
export declare class Chart {
    #private;
    constructor(container: HTMLElement, options?: ChartOptions);
    destroy(): void;
    get state(): ChartState;
    get selected(): Drawing | null;
    get selection(): string[];
    selectDrawings(ids: string[]): void;
    groupDrawings(ids?: string[]): `${string}-${string}-${string}-${string}-${string}`;
    ungroupDrawings(ids?: string[]): void;
    get tool(): "abcd" | "anchored_note" | "anchored_text" | "anchored_vwap" | "arc" | "arrow" | "arrow_down" | "arrow_left" | "arrow_marker" | "arrow_right" | "arrow_up" | "balloon" | "brush" | "callout" | "circle" | "comment" | "cross_line" | "curve" | "cyclic_lines" | "cypher_pattern" | "date_price_range" | "date_range" | "disjoint_channel" | "double_curve" | "elliott_correction" | "elliott_double_combo" | "elliott_impulse" | "elliott_triangle" | "elliott_triple_combo" | "ellipse" | "extended_line" | "fib_arcs" | "fib_channel" | "fib_circles" | "fib_extension" | "fib_fan" | "fib_retracement" | "fib_spiral" | "fib_timezone" | "fib_trend_time" | "fib_wedge" | "flag" | "flat_top_bottom" | "forecast" | "gann_box" | "gann_fan" | "gannbox_fixed" | "gannbox_square" | "head_shoulders" | "highlighter" | "horizontal_line" | "horizontal_ray" | "info_line" | "inside_pitchfork" | "long_position" | "modified_schiff" | "note" | "parallel_channel" | "path" | "pitchfan" | "pitchfork" | "polyline" | "price_label" | "price_note" | "price_range" | "projection" | "ray" | "rectangle" | "regression_trend" | "rotated_rectangle" | "schiff_pitchfork" | "short_position" | "signpost" | "sine_line" | "text" | "three_drives" | "time_cycles" | "trend_angle" | "trend_line" | "triangle" | "triangle_pattern" | "vertical_line" | "xabcd" | null;
    focus(): void;
    setBars(bars: Bar[]): void;
    setState(patch: Partial<ChartState>, { history }?: {
        history?: boolean;
    }): void;
    addIndicator(id: string, params?: Record<string, number>, symbol?: string): `${string}-${string}-${string}-${string}-${string}`;
    updateIndicator(uid: string, patch: Partial<Omit<IndicatorInstance, "uid" | "id">>): void;
    removeIndicator(uid: string): void;
    setCompare(series: CompareSeries[]): void;
    stayInDrawingMode: boolean;
    drawingDefaults: Partial<Record<DrawingType, DrawingStyle>>;
    get pointerMode(): "arrow" | "cross" | "dot" | "eraser" | "measure" | "zoom";
    setPointerMode(mode: PointerMode): void;
    setTool(type: DrawingType | null): void;
    get canUndo(): boolean;
    get canRedo(): boolean;
    clearHistory(): void;
    updateDrawing(id: string, patch: Partial<Omit<Drawing, "id" | "type">>): void;
    deleteDrawing(id: string): void;
    setDrawingHidden(id: string, hidden: boolean): void;
    cloneDrawing(id: string, offsetBars?: number): string;
    reorderDrawing(id: string, where: "front" | "back" | "forward" | "backward"): void;
    lockAllDrawings(locked: boolean): void;
    copyDrawing(id: string): void;
    pasteDrawing(): string | null;
    nudgeDrawing(id: string, bars: number, pixels: number): void;
    addPrimitive(primitive: Primitive): () => void;
    invalidate(): void;
    toggleCollapse(uid: string): void;
    isCollapsed(uid: string): boolean;
    toggleMaximize(uid: string | null): void;
    clearDrawings(): void;
    undo(): void;
    redo(): void;
    fit(): void;
    showLatest(bars?: number): void;
    reset(): void;
    setCrosshairTime(time: number | null): void;
    get visibleTimeRange(): {
        from: number;
        to: number;
    } | null;
    setVisibleTimeRange(from: number, to: number): void;
    setVisibleRange(from: number, to: number): void;
    scrollToLatest(): void;
    zoom(factor: number): void;
    resetPriceScale(): void;
    screenshot(): string;
    refreshTheme(): void;
    setTheme(theme: Partial<ChartTheme>): void;
    setTimeZone(timeZone: string): void;
}
export declare function clock(ms: number): string;
export declare function duration(ms: number): string;
export declare function brickSize(bars: readonly Bar[]): number;
export declare function transform(bars: Bar[], style: ChartStyle): Bar[];
export declare function closeAt(bars: readonly Bar[], time: number): number | null;
