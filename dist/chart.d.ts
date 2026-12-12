import type { Bar } from "./model.ts";
import { type PriceMode } from "./scale.ts";
import { type Drawing, type DrawingType } from "./drawings.ts";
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
export type IndicatorInstance = {
    uid: string;
    id: string;
    params: Record<string, number>;
    visible: boolean;
};
export type ChartState = {
    style: ChartStyle;
    priceMode: PriceMode;
    volume: boolean;
    magnet: boolean;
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
    indicators: {
        uid: string;
        values: LegendValue[];
    }[];
    hovering: boolean;
};
export type PaneLayout = {
    uid: string | null;
    top: number;
    height: number;
};
export type ChartOptions = {
    timeZone?: string;
    onChange?(state: ChartState): void;
    onCrosshair?(info: Crosshair | null): void;
    onLayout?(panes: PaneLayout[]): void;
    onSelect?(drawing: Drawing | null): void;
    onTool?(tool: DrawingType | null): void;
};
export declare class Chart {
    #private;
    constructor(container: HTMLElement, options?: ChartOptions);
    destroy(): void;
    get state(): ChartState;
    get selected(): Drawing | null;
    get tool(): "arrow" | "arrow_down" | "arrow_up" | "cross_line" | "date_price_range" | "date_range" | "ellipse" | "extended_line" | "fib_extension" | "fib_retracement" | "fib_timezone" | "horizontal_line" | "horizontal_ray" | "info_line" | "long_position" | "parallel_channel" | "pitchfork" | "price_range" | "ray" | "rectangle" | "regression_trend" | "short_position" | "text" | "trend_line" | "triangle" | "vertical_line" | null;
    setBars(bars: Bar[]): void;
    setState(patch: Partial<ChartState>): void;
    addIndicator(id: string, params?: Record<string, number>): `${string}-${string}-${string}-${string}-${string}`;
    updateIndicator(uid: string, patch: Partial<Pick<IndicatorInstance, "params" | "visible">>): void;
    removeIndicator(uid: string): void;
    setTool(type: DrawingType | null): void;
    updateDrawing(id: string, patch: Partial<Pick<Drawing, "color" | "width" | "style" | "text" | "locked">>): void;
    deleteDrawing(id: string): void;
    clearDrawings(): void;
    undo(): void;
    redo(): void;
    fit(): void;
    scrollToLatest(): void;
    zoom(factor: number): void;
    resetPriceScale(): void;
    screenshot(): string;
    setTimeZone(timeZone: string): void;
}
export declare function duration(ms: number): string;
export declare function brickSize(bars: readonly Bar[]): number;
export declare function transform(bars: Bar[], style: ChartStyle): Bar[];
