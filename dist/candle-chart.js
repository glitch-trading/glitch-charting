import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useRef } from "react";
import { time } from "./model.js";
import { TradingChart } from "./react.js";
const AVERAGES = [10, 30];
// The dashboard's original API, kept so hosts can upgrade without changes. New code can use TradingChart directly.
export function CandleChart({ candles, interval, averages }) {
    const handle = useRef(null);
    const bars = useMemo(() => [...new Map(candles.map(candle => [candle.open_time_ms, candle])).values()]
        .sort((a, b) => a.open_time_ms - b.open_time_ms).slice(-2000)
        .map(({ open_time_ms, open, high, low, close, volume }) => ({ time: open_time_ms, open, high, low, close, volume })), [candles]);
    const source = candles.reduce((latest, candle) => Math.max(latest, candle.source_time_ms), 0);
    useEffect(() => {
        const chart = handle.current?.chart;
        if (!chart)
            return;
        const smas = chart.state.indicators.filter(item => item.id === "sma" && AVERAGES.includes(item.params.length ?? 0));
        if (averages && !smas.length)
            AVERAGES.forEach(length => chart.addIndicator("sma", { length }));
        if (!averages)
            smas.forEach(item => chart.removeIndicator(item.uid));
    }, [averages]);
    return _jsxs(_Fragment, { children: [_jsx(TradingChart, { ref: handle, bars: bars, title: interval, height: "clamp(335px, 60vh, 480px)", storageKey: "glitch-chart-layout" }), source > 0 && _jsxs("p", { className: "gc-note", children: ["Source data as of ", time(source)] })] });
}
