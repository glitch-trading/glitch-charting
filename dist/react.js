import { jsx as _jsx } from "react/jsx-runtime";
import { useEffect, useImperativeHandle, useLayoutEffect, useRef } from "react";
import { createTradingChart } from "./ui.js";
// Thin React binding over the framework-free chart. Configuration is read once at mount; data, compare, title and theme stay live.
export function TradingChart({ ref, bars, compare, title, theme, ...options }) {
    const container = useRef(null);
    const handle = useRef(null);
    useLayoutEffect(() => {
        if (!container.current)
            return;
        const chart = createTradingChart(container.current, { ...options, bars, compare, title, theme });
        handle.current = chart;
        return () => { handle.current = null; chart.destroy(); };
    }, []);
    useImperativeHandle(ref, () => {
        if (!handle.current)
            throw new Error("chart must exist before its handle is read");
        return handle.current;
    }, []);
    useEffect(() => { handle.current?.setBars(bars); }, [bars]);
    useEffect(() => { handle.current?.setCompare(compare ?? []); }, [compare]);
    useEffect(() => { handle.current?.setTitle(title); }, [title]);
    useEffect(() => { if (theme)
        handle.current?.setTheme(theme); }, [theme]);
    return _jsx("div", { ref: container });
}
export { CandleChart } from "./candle-chart.js";
export { LinePlot } from "./line-plot.js";
