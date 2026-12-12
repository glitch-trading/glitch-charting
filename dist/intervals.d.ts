import type { Bar } from "./model.ts";
export type Resolution = string;
export type ParsedResolution = {
    count: number;
    unit: "S" | "m" | "H" | "D" | "W" | "M";
};
export declare const DEFAULT_RESOLUTIONS: Resolution[];
export declare function parseResolution(input: string): ParsedResolution;
export declare function normalizeResolution(input: string): Resolution;
export declare function resolutionLabel(resolution: Resolution): string;
export declare function resolutionMs(resolution: Resolution): number;
export declare function bucketStart(time: number, resolution: Resolution): number;
export declare function resample(bars: readonly Bar[], resolution: Resolution): Bar[];
export declare const RANGES: readonly [{
    readonly id: "1D";
    readonly label: "1D";
    readonly ms: 86400000;
}, {
    readonly id: "5D";
    readonly label: "5D";
    readonly ms: number;
}, {
    readonly id: "1M";
    readonly label: "1M";
    readonly ms: number;
}, {
    readonly id: "3M";
    readonly label: "3M";
    readonly ms: number;
}, {
    readonly id: "6M";
    readonly label: "6M";
    readonly ms: number;
}, {
    readonly id: "YTD";
    readonly label: "YTD";
    readonly ms: null;
}, {
    readonly id: "1Y";
    readonly label: "1Y";
    readonly ms: number;
}, {
    readonly id: "5Y";
    readonly label: "5Y";
    readonly ms: number;
}, {
    readonly id: "ALL";
    readonly label: "All";
    readonly ms: number;
}];
export type RangeId = typeof RANGES[number]["id"];
export declare function rangeStart(id: RangeId, latest: number): number;
export declare function rangeResolution(id: RangeId): Resolution;
export declare function mergeBar(bars: Bar[], bar: Bar): boolean;
