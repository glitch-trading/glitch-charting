import type { Bar } from "./model.ts";
export type TimeView = {
    right: number;
    spacing: number;
};
export declare const MIN_SPACING = 0.5;
export declare const MAX_SPACING = 60;
export declare const indexToX: (view: TimeView, width: number, index: number) => number;
export declare const xToIndex: (view: TimeView, width: number, x: number) => number;
export declare const visibleRange: (view: TimeView, width: number) => {
    from: number;
    to: number;
};
export declare function zoomTime(view: TimeView, width: number, factor: number, anchor?: number): TimeView;
export declare function clampView(view: TimeView, width: number, count: number): TimeView;
export declare function fitView(width: number, count: number, rightOffset?: number): TimeView;
export declare function timeToIndex(bars: readonly Bar[], time: number, step: number): number;
export declare function indexToTime(bars: readonly Bar[], index: number, step: number): number;
export declare function barStep(bars: readonly Bar[]): number;
export type PriceMode = "linear" | "log" | "percent";
export declare const PRICE_MODES: readonly PriceMode[];
export type PriceView = {
    min: number;
    max: number;
    mode: PriceMode;
    base: number;
    invert?: boolean;
};
export declare function priceToY(view: PriceView, top: number, height: number, price: number): number;
export declare function yToPrice(view: PriceView, top: number, height: number, y: number): number;
export declare function autoscale(min: number, max: number, mode: PriceMode, base: number, margins?: {
    top: number;
    bottom: number;
}): PriceView;
export declare function stretchPrice(view: PriceView, factor: number): PriceView;
export declare function shiftPrice(view: PriceView, height: number, dy: number): PriceView;
export declare const toDisplay: (view: PriceView, price: number) => number;
export declare const fromDisplay: (view: PriceView, value: number) => number;
export declare function niceStep(raw: number): number;
export declare function priceTicks(view: PriceView, height: number, minGap?: number): {
    price: number;
    label: number;
}[];
export declare function decimalsFor(step: number): number;
export declare function pricePrecision(bars: readonly Bar[]): number;
export declare function setLocale(next: string): void;
export declare const formatPrice: (value: number, decimals: number) => string;
export declare const formatVolume: (value: number) => string;
type Parts = {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
};
export declare function dateParts(ms: number, timeZone: string): Parts;
export declare function timeTicks(bars: readonly Bar[], from: number, to: number, spacing: number, timeZone: string, minGap?: number): {
    index: number;
    label: string;
    major: boolean;
}[];
export declare function formatTime(ms: number, timeZone: string, withTime?: boolean): string;
export {};
