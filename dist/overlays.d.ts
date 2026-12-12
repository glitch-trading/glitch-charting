import type { Chart } from "./chart.ts";
import type { Bar } from "./model.ts";
export type OverlayHost = Pick<Chart, "addPrimitive" | "invalidate">;
export type OverlayHandle<O> = {
    update(options: Partial<O>): void;
    remove(): void;
};
export declare const LINE_STYLES: readonly ["solid", "dashed", "dotted"];
export type LineStyle = typeof LINE_STYLES[number];
export declare function visibleIndices(length: number, from: number, to: number): [number, number] | null;
export type WatermarkOptions = {
    text: string;
    subtext?: string;
    color?: string;
    opacity?: number;
};
export declare function addWatermark(chart: OverlayHost, options: WatermarkOptions): OverlayHandle<WatermarkOptions>;
export type SessionBreakOptions = {
    timeZone?: string;
    color?: string;
    style?: LineStyle;
};
export declare function barInterval(bars: readonly Bar[]): number;
export declare function dayBoundaries(bars: readonly Bar[], from: number, to: number, timeZone: string): number[];
export declare function addSessionBreaks(chart: OverlayHost, options?: SessionBreakOptions): OverlayHandle<SessionBreakOptions>;
export type PriceLineOptions = {
    previousClose?: boolean;
    highLow?: boolean;
    average?: boolean;
    timeZone?: string;
};
export declare function previousDayClose(bars: readonly Bar[], timeZone: string): number | null;
export declare function rangeHighLow(bars: readonly Bar[], from: number, to: number): {
    high: number;
    low: number;
} | null;
export declare function averageClose(bars: readonly Bar[], from: number, to: number): number | null;
export declare function addPriceLines(chart: OverlayHost, options: PriceLineOptions): OverlayHandle<PriceLineOptions>;
export declare const MARK_POSITIONS: readonly ["above", "below"];
export type BarMark = {
    time: number;
    label: string;
    color?: string;
    text?: string;
    position?: typeof MARK_POSITIONS[number];
};
export type TimescaleMark = {
    time: number;
    label: string;
    color?: string;
    text?: string;
};
export type MarkOptions = {
    marks: BarMark[];
    timescaleMarks?: TimescaleMark[];
    onClick?(mark: BarMark | TimescaleMark): void;
};
export declare function addMarks(chart: OverlayHost, options: MarkOptions): {
    update(patch: Partial<MarkOptions>): void;
    remove: () => void;
};
export type ProfileRow = {
    low: number;
    high: number;
    up: number;
    down: number;
};
export type VolumeProfile = {
    rows: ProfileRow[];
    poc: number;
    valueLow: number;
    valueHigh: number;
};
export declare function volumeProfile(bars: readonly Bar[], startIndex: number, endIndex: number, rows: number, valueArea: number): VolumeProfile;
export declare const PROFILE_MODES: readonly ["visible", "fixed"];
export type VolumeProfileOptions = {
    mode: typeof PROFILE_MODES[number];
    from?: number;
    to?: number;
    rows?: number;
    widthPercent?: number;
    valueArea?: number;
    upColor?: string;
    downColor?: string;
};
export declare function addVolumeProfile(chart: OverlayHost, options: VolumeProfileOptions): OverlayHandle<VolumeProfileOptions>;
