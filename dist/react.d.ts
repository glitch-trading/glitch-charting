import { type Ref } from "react";
import { type TradingChartHandle, type TradingChartOptions } from "./ui.ts";
export type TradingChartProps = TradingChartOptions & {
    bars: TradingChartOptions["bars"] & {};
    ref?: Ref<TradingChartHandle>;
};
export declare function TradingChart({ ref, bars, compare, title, theme, ...options }: TradingChartProps): import("react").JSX.Element;
export { CandleChart } from "./candle-chart.tsx";
export { LinePlot, type PlotLine, type Point } from "./line-plot.tsx";
