import type { Bar } from "./model.ts";
export declare function heikinAshi(bars: Bar[]): Bar[];
export declare function renko(bars: Bar[], opts: {
    boxSize: number;
} | {
    atrLength: number;
}): Bar[];
export declare function lineBreak(bars: Bar[], lines?: number): Bar[];
export declare function kagi(bars: Bar[], opts: {
    reversal: number;
} | {
    reversalPct: number;
}): Bar[];
export declare function pointAndFigure(bars: Bar[], opts: {
    boxSize: number;
    reversal?: number;
}): Bar[];
export declare function rangeBars(bars: Bar[], range: number): Bar[];
