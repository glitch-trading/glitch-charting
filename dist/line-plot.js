import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useId, useMemo } from "react";
import { limitPlot } from "./model.js";
function domains(lines, centerX) {
    let xMin = centerX ? 0 : Infinity, xMax = centerX ? 0 : -Infinity;
    let yMin = Infinity, yMax = -Infinity;
    for (const line of lines)
        for (const point of line.points) {
            if (!point)
                continue;
            xMin = Math.min(xMin, point[0]);
            xMax = Math.max(xMax, point[0]);
            yMin = Math.min(yMin, point[1]);
            yMax = Math.max(yMax, point[1]);
        }
    if (!Number.isFinite(yMin))
        return null;
    return { xMin, xMax, yMin, yMax };
}
export function LinePlot({ lines, label, xLabel, yLabel, centerX = false }) {
    const title = useId();
    const plot = useMemo(() => {
        const domain = domains(lines, centerX);
        if (!domain)
            return null;
        const { xMin, xMax, yMin, yMax } = domain;
        const x = (n) => xMax === xMin ? 50 : (n - xMin) / (xMax - xMin) * 100;
        const y = (n) => yMax === yMin ? 50 : (1 - (n - yMin) / (yMax - yMin)) * 100;
        return {
            domain, x, paths: lines.map(line => {
                let start = true;
                const parts = [];
                const dots = [];
                for (const point of limitPlot(line.points)) {
                    if (!point) {
                        start = true;
                        continue;
                    }
                    const left = x(point[0]), top = y(point[1]);
                    const pointValue = `${left.toFixed(3)},${top.toFixed(3)}`;
                    if (start)
                        dots.push(`M${pointValue}l0.001,0`);
                    parts.push(`${start ? "M" : "L"}${pointValue}`);
                    start = false;
                }
                return { ...line, path: parts.join(""), dots: dots.join("") };
            }),
        };
    }, [lines, centerX]);
    if (!plot)
        return _jsx("p", { className: "text-sm text-muted-foreground", children: "No available points for the selected venues." });
    const { xMin, xMax, yMin, yMax } = plot.domain;
    const ticks = [0, 0.25, 0.5, 0.75, 1];
    return _jsxs("figure", { "aria-labelledby": title, className: "min-w-0", children: [_jsx("figcaption", { id: title, className: "sr-only", children: label }), _jsxs("div", { className: "grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-1 px-1 text-[10px] tabular-nums text-muted-foreground sm:text-xs", children: [_jsx("div", { className: "relative my-2 w-14 whitespace-nowrap text-right", children: (yMin === yMax ? [0.5] : ticks).map(t => _jsx("span", { className: "absolute right-0 -translate-y-1/2", style: { top: `${t * 100}%` }, children: yLabel(yMax - t * (yMax - yMin)) }, t)) }), _jsxs("svg", { viewBox: "0 0 100 100", preserveAspectRatio: "none", className: "my-2 h-48 w-full overflow-visible sm:h-64", "aria-hidden": "true", children: [ticks.map(t => _jsx("path", { d: `M0,${t * 100}H100 M${t * 100},0V100`, stroke: "var(--border)", vectorEffect: "non-scaling-stroke" }, t)), centerX && _jsx("path", { d: `M${plot.x(0)},0V100`, stroke: "var(--muted-foreground)", vectorEffect: "non-scaling-stroke" }), plot.paths.map(line => _jsxs("g", { fill: "none", stroke: line.color, children: [_jsx("path", { d: line.path, strokeWidth: "1.5", strokeDasharray: line.dashed ? "4 3" : undefined, vectorEffect: "non-scaling-stroke" }), _jsx("path", { d: line.dots, strokeWidth: "2", strokeLinecap: "round", vectorEffect: "non-scaling-stroke" })] }, line.key))] }), _jsx("div", { className: "col-start-2 relative h-5", children: (xMin === xMax ? [0.5] : ticks).map(t => _jsx("span", { className: "absolute whitespace-nowrap", style: { left: `${t * 100}%`, transform: `translateX(-${t * 100}%)` }, children: xLabel(xMin + t * (xMax - xMin)) }, t)) })] })] });
}
