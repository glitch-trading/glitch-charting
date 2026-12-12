import { type Ref } from "react";
import { Chart, type ChartState } from "./chart.ts";
import type { Bar } from "./model.ts";
export declare function TradingChart({ bars, title, defaultState, storageKey, timeZone: initialZone, className, onStateChange, ref }: {
    bars: Bar[];
    title?: string;
    defaultState?: Partial<ChartState>;
    storageKey?: string;
    timeZone?: string;
    className?: string;
    onStateChange?(state: ChartState): void;
    ref?: Ref<Chart>;
}): import("react").JSX.Element;
