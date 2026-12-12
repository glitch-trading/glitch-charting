import { type Chart, type ChartTheme } from "./chart.ts";
import { type Drawing, type DrawingType, type LineStyle } from "./drawings.ts";
export declare function toHex(color: string): string | null;
export declare function toAlpha(color: string): number;
export declare function withAlpha(hex: string, alpha: number): string;
export declare function readNumber(raw: string, min: number, max: number, integer?: boolean): number | null;
export declare function restorePatch<T extends object, K extends keyof T>(target: T, current: T, fixed: readonly K[]): Partial<Omit<T, K>>;
export declare const toUtcInput: (ms: number) => string;
export declare function fromUtcInput(value: string): number | null;
export type ExtendSides = {
    left: boolean;
    right: boolean;
};
export declare function extendSides(extend: Drawing["extend"]): ExtendSides;
export declare const toExtend: ({ left, right }: ExtendSides) => Drawing["extend"];
export declare function lineStyleName(style: LineStyle): string;
export declare const FILL_TOOLS: ReadonlySet<DrawingType>;
export type DialogTab = {
    label: string;
    body: HTMLElement;
};
export type DialogActions = {
    onOk(): void;
    onCancel?(): void;
};
export declare function openDialog(host: HTMLElement, title: string, tabs: DialogTab[], actions: DialogActions): {
    close(): void;
};
export declare function openIndicatorSettings(host: HTMLElement, chart: Chart, uid: string): {
    close(): void;
};
export declare function openDrawingSettings(host: HTMLElement, chart: Chart, id: string): {
    close(): void;
};
export declare const COLOR_BLIND: {
    readonly up: "#2962ff";
    readonly down: "#ff6d00";
};
export declare function openChartSettings(host: HTMLElement, chart: Chart, current: {
    theme: Partial<ChartTheme>;
}, onSave: (theme: Partial<ChartTheme>) => void): {
    close(): void;
};
