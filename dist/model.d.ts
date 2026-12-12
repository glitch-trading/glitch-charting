export type Interval = "5m" | "15m" | "1h" | "4h";
export type Candle = {
    source_time_ms: number;
    open_time_ms: number;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number | null;
};
export declare const number: (value: number | null | undefined) => string;
export declare const time: (value: number) => string;
export declare function rollingAverage(candles: Candle[], period: number, intervalMs: number): (number | null)[];
export declare function limitPlot(points: (readonly [number, number] | null)[], buckets?: number): (readonly [number, number] | null)[];
export type Bar = {
    time: number;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number | null;
};
export type Values = (number | null)[];
export declare function candleBars(candles: Candle[]): Bar[];
