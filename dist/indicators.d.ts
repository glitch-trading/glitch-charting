import type { Bar, Values } from "./model.ts";
export type Output = {
    key: string;
    label: string;
    kind: "line" | "histogram" | "dots";
    values: Values;
};
export type Param = {
    key: string;
    label: string;
    default: number;
    min: number;
    max: number;
    step: number;
};
export type IndicatorDefinition = {
    id: string;
    name: string;
    pane: "price" | "own";
    params: Param[];
    levels?: number[];
    range?: [number, number];
    needs?: "symbol";
    compute(bars: Bar[], params: Record<string, number>, other?: Values): Output[];
};
type Series = readonly (number | null)[];
export declare const sma: (src: Series, length: number) => Values;
export declare const ema: (src: Series, length: number) => Values;
export declare const rma: (src: Series, length: number) => Values;
export declare const wma: (src: Series, length: number) => Values;
export declare const stdev: (src: Series, length: number) => Values;
export declare const highest: (src: Series, length: number) => Values;
export declare const lowest: (src: Series, length: number) => Values;
export declare function trueRange(high: Series, low: Series, close: Series): Values;
export declare const indicators: readonly IndicatorDefinition[];
export declare function registerIndicator(definition: IndicatorDefinition): void;
export declare function indicator(id: string): IndicatorDefinition;
export declare function computeIndicator(id: string, bars: Bar[], params?: Partial<Record<string, number>>, other?: Values): Output[];
export {};
