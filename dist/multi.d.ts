import { type TradingChartHandle, type TradingChartOptions } from "./ui.ts";
export declare const MULTI_LAYOUTS: {
    readonly "1": readonly [1, 1];
    readonly "2h": readonly [2, 1];
    readonly "2v": readonly [1, 2];
    readonly "3h": readonly [3, 1];
    readonly "3v": readonly [1, 3];
    readonly "4": readonly [2, 2];
    readonly "6": readonly [3, 2];
    readonly "8": readonly [4, 2];
};
export type MultiLayout = keyof typeof MULTI_LAYOUTS;
export declare const SYNC_OPTIONS: readonly ["crosshair", "time", "symbol", "interval"];
export type SyncOption = typeof SYNC_OPTIONS[number];
export type MultiChartOptions = {
    layout: MultiLayout;
    chart(index: number): TradingChartOptions;
    sync?: SyncOption[];
    toolbar?: boolean;
    onLayoutChange?(layout: MultiLayout): void;
};
export type MultiChartHandle = {
    readonly charts: readonly TradingChartHandle[];
    readonly layout: MultiLayout;
    setLayout(layout: MultiLayout): void;
    setSync(sync: SyncOption[]): void;
    destroy(): void;
};
export declare function checkMultiOptions(options: Pick<MultiChartOptions, "layout" | "sync">): void;
export declare function createMultiChart(container: HTMLElement, options: MultiChartOptions): MultiChartHandle;
