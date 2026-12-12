import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useRef } from "react";
import { candleBars, time } from "./model.js";
import { TradingChart } from "./react.js";
const AVERAGES = [10, 30];
export function CandleChart({ candles, interval, averages }) {
    const handle = useRef(null);
    const bars = useMemo(() => candleBars(candles), [candles]);
    const source = candles.reduce((latest, candle) => Math.max(latest, candle.source_time_ms), 0);
    useEffect(() => {
        const chart = handle.current?.chart;
        if (!chart)
            return;
        const smas = chart.state.indicators.filter(item => item.id === "sma" && AVERAGES.includes(item.params.length ?? 0));
        if (averages) {
            for (const length of AVERAGES) {
                if (!smas.some(item => item.params.length === length))
                    chart.addIndicator("sma", { length });
            }
        }
        if (!averages)
            smas.forEach(item => chart.removeIndicator(item.uid));
    }, [averages, interval]);
    return _jsxs(_Fragment, { children: [_jsx(TradingChart, { ref: handle, bars: bars, title: interval, resolution: interval, fixedResolution: true, height: "clamp(335px, 60vh, 480px)", className: "gc-candle-chart", storageKey: "glitch-chart-layout" }, interval), source > 0 && _jsxs("p", { className: "gc-note", children: ["Source data as of ", time(source)] })] });
}
