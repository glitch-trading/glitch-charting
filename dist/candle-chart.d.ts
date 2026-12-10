import { type Candle, type Interval } from "./model.ts";
export declare function CandleChart({ candles, interval, averages }: {
    candles: Candle[];
    interval: Interval;
    averages: boolean;
}): import("react").JSX.Element;
