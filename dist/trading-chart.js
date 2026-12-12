import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { ArrowClockwiseIcon, ArrowCounterClockwiseIcon, ArrowsOutLineHorizontalIcon, CameraIcon, CornersOutIcon, CursorIcon, EyeIcon, EyeSlashIcon, GearSixIcon, LineSegmentIcon, LockIcon, LockOpenIcon, MagnetIcon, ParallelogramIcon, RectangleIcon, RulerIcon, SpiralIcon, TextTIcon, TrashIcon, TrendUpIcon, XIcon, FunctionIcon, } from "@phosphor-icons/react";
import { CHART_STYLES, Chart, DEFAULT_STATE, parseState } from "./chart.js";
import { LINE_STYLES, TOOLS } from "./drawings.js";
import { indicator, indicators } from "./indicators.js";
import { formatPrice, formatTime, formatVolume, pricePrecision } from "./scale.js";
const GROUP_ICONS = {
    Lines: LineSegmentIcon, Channels: ParallelogramIcon, Fibonacci: SpiralIcon, Shapes: RectangleIcon, Measure: RulerIcon, Positions: TrendUpIcon, Annotations: TextTIcon,
};
const GROUPS = [...new Set(TOOLS.map(item => item.group))];
const SWATCHES = ["--chart-1", "--chart-2", "--chart-3", "--chart-4", "--chart-5", "--primary", "--destructive", "--foreground"];
const button = "inline-flex h-7 min-w-7 items-center justify-center gap-1 rounded-md px-1.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground aria-pressed:bg-muted aria-pressed:text-foreground disabled:opacity-40";
const field = "h-7 rounded-md border bg-card px-1.5 text-xs text-foreground";
function loadState(storageKey, fallback) {
    const initial = parseState({ ...DEFAULT_STATE, ...fallback });
    if (!storageKey)
        return initial;
    const saved = localStorage.getItem(storageKey);
    if (!saved)
        return initial;
    try {
        return parseState(JSON.parse(saved));
    }
    catch (error) {
        // A layout saved by an older version must not brick the chart; say so and start clean.
        console.warn(`Ignoring saved chart layout "${storageKey}":`, error);
        return initial;
    }
}
export function TradingChart({ bars, title, defaultState = {}, storageKey, timeZone: initialZone = "UTC", className = "h-[480px]", onStateChange, ref }) {
    const host = useRef(null);
    const frame = useRef(null);
    const chartRef = useRef(null);
    const [state, setState] = useState(() => loadState(storageKey, defaultState));
    const [crosshair, setCrosshair] = useState(null);
    const [panes, setPanes] = useState([]);
    const [selected, setSelected] = useState(null);
    const [activeTool, setActiveTool] = useState(null);
    const [timeZone, setTimeZone] = useState(initialZone);
    const latest = useRef({ storageKey, onStateChange });
    latest.current = { storageKey, onStateChange };
    useLayoutEffect(() => {
        if (!host.current)
            return;
        const chart = new Chart(host.current, {
            timeZone,
            onChange: next => {
                setState(next);
                if (latest.current.storageKey)
                    localStorage.setItem(latest.current.storageKey, JSON.stringify(next));
                latest.current.onStateChange?.(next);
            },
            onCrosshair: setCrosshair, onLayout: setPanes, onSelect: setSelected, onTool: setActiveTool,
        });
        chart.setState(state);
        chartRef.current = chart;
        return () => { chartRef.current = null; chart.destroy(); };
        // The engine owns state and time zone after mount; later changes go through its methods.
    }, []);
    // Declared after the layout effect that creates the chart, so the handle sees the instance.
    useImperativeHandle(ref, () => {
        if (!chartRef.current)
            throw new Error("chart must exist before its handle is read");
        return chartRef.current;
    }, []);
    useEffect(() => { chartRef.current?.setBars(bars); }, [bars]);
    useEffect(() => { chartRef.current?.setTimeZone(timeZone); }, [timeZone]);
    const chart = () => {
        if (!chartRef.current)
            throw new Error("chart is not mounted");
        return chartRef.current;
    };
    const precision = pricePrecision(bars);
    const bar = crosshair?.bar;
    const previous = crosshair && crosshair.index > 0 ? bars[crosshair.index - 1] : undefined;
    // Brick styles have no fixed time step, so a bar-to-bar change means nothing there.
    const timeBased = !["renko", "line_break", "kagi", "point_figure", "range"].includes(state.style);
    const change = bar && previous && timeBased ? bar.close - previous.close : null;
    const zones = [...new Set(["UTC", Intl.DateTimeFormat().resolvedOptions().timeZone, timeZone])];
    const download = () => {
        const link = document.createElement("a");
        link.href = chart().screenshot();
        link.download = `${title ?? "chart"}.png`;
        link.click();
    };
    return _jsxs("div", { ref: frame, className: "flex min-w-0 flex-col gap-1 bg-card", children: [_jsxs("div", { className: "flex flex-wrap items-center gap-1", role: "toolbar", "aria-label": "Chart settings", children: [_jsx("select", { "aria-label": "Chart type", className: field, value: state.style, onChange: event => chart().setState({ style: event.target.value }), children: CHART_STYLES.map(item => _jsx("option", { value: item.style, children: item.label }, item.style)) }), _jsx(IndicatorPicker, { onPick: id => chart().addIndicator(id) }), _jsx("span", { className: "mx-1 h-4 w-px bg-border" }), ["linear", "log", "percent"].map(mode => _jsx("button", { type: "button", className: button, "aria-pressed": state.priceMode === mode, onClick: () => chart().setState({ priceMode: mode }), children: mode === "linear" ? "Lin" : mode === "log" ? "Log" : "%" }, mode)), _jsx("button", { type: "button", className: button, "aria-pressed": state.volume, onClick: () => chart().setState({ volume: !state.volume }), children: "Vol" }), _jsx("button", { type: "button", className: button, "aria-pressed": state.magnet, title: "Magnet: snap to OHLC", "aria-label": "Magnet", onClick: () => chart().setState({ magnet: !state.magnet }), children: _jsx(MagnetIcon, { size: 16 }) }), _jsx("span", { className: "mx-1 h-4 w-px bg-border" }), _jsx("button", { type: "button", className: button, title: "Undo (Ctrl+Z)", "aria-label": "Undo", onClick: () => chart().undo(), children: _jsx(ArrowCounterClockwiseIcon, { size: 16 }) }), _jsx("button", { type: "button", className: button, title: "Redo (Ctrl+Shift+Z)", "aria-label": "Redo", onClick: () => chart().redo(), children: _jsx(ArrowClockwiseIcon, { size: 16 }) }), _jsx("button", { type: "button", className: button, title: "Remove all drawings", "aria-label": "Remove all drawings", disabled: !state.drawings.length, onClick: () => chart().clearDrawings(), children: _jsx(TrashIcon, { size: 16 }) }), _jsx("span", { className: "mx-1 h-4 w-px bg-border" }), _jsx("button", { type: "button", className: button, title: "Fit all data", "aria-label": "Fit all data", onClick: () => chart().fit(), children: _jsx(ArrowsOutLineHorizontalIcon, { size: 16 }) }), _jsx("button", { type: "button", className: button, title: "Save image", "aria-label": "Save image", onClick: download, children: _jsx(CameraIcon, { size: 16 }) }), _jsx("button", { type: "button", className: button, title: "Fullscreen", "aria-label": "Fullscreen", onClick: () => document.fullscreenElement ? document.exitFullscreen() : frame.current?.requestFullscreen(), children: _jsx(CornersOutIcon, { size: 16 }) }), _jsx("select", { "aria-label": "Time zone", className: `${field} ml-auto`, value: timeZone, onChange: event => setTimeZone(event.target.value), children: zones.map(zone => _jsx("option", { value: zone, children: zone }, zone)) })] }), _jsxs("div", { className: `relative flex min-h-0 gap-1 ${className}`, children: [_jsxs("div", { className: "flex flex-col gap-0.5", role: "toolbar", "aria-label": "Drawing tools", "aria-orientation": "vertical", children: [_jsx("button", { type: "button", className: button, title: "Cursor", "aria-label": "Cursor", "aria-pressed": !activeTool, onClick: () => chart().setTool(null), children: _jsx(CursorIcon, { size: 16 }) }), GROUPS.map(group => _jsx(ToolGroup, { group: group, active: activeTool, onPick: type => chart().setTool(type) }, group))] }), _jsxs("div", { className: "relative min-w-0 flex-1", children: [_jsx("div", { ref: host, className: "absolute inset-0" }), _jsxs("div", { className: "pointer-events-none absolute left-2 top-1 flex max-w-[calc(100%-90px)] flex-col gap-0.5 text-xs tabular-nums", children: [bar && _jsxs("div", { className: "flex flex-wrap gap-x-2 text-muted-foreground", children: [title && _jsx("span", { className: "font-medium text-foreground", children: title }), _jsx("span", { children: formatTime(bar.time, timeZone) }), _jsxs("span", { children: ["O ", _jsx("b", { className: "font-normal text-foreground", children: formatPrice(bar.open, precision) })] }), _jsxs("span", { children: ["H ", _jsx("b", { className: "font-normal text-foreground", children: formatPrice(bar.high, precision) })] }), _jsxs("span", { children: ["L ", _jsx("b", { className: "font-normal text-foreground", children: formatPrice(bar.low, precision) })] }), _jsxs("span", { children: ["C ", _jsx("b", { className: "font-normal text-foreground", children: formatPrice(bar.close, precision) })] }), change !== null && previous && _jsxs("span", { className: change >= 0 ? "text-primary" : "text-destructive", children: [change >= 0 ? "+" : "", formatPrice(change, precision), " (", (change / previous.close * 100).toFixed(2), "%)"] }), bar.volume != null && _jsxs("span", { children: ["Vol ", _jsx("b", { className: "font-normal text-foreground", children: formatVolume(bar.volume) })] })] }), state.indicators.filter(item => indicator(item.id).pane === "price").map(item => _jsx(IndicatorLegend, { chart: chart, uid: item.uid, state: state, crosshair: crosshair }, item.uid))] }), panes.slice(1).map(pane => pane.uid && _jsx("div", { className: "pointer-events-none absolute left-2 text-xs tabular-nums", style: { top: pane.top + 2 }, children: _jsx(IndicatorLegend, { chart: chart, uid: pane.uid, state: state, crosshair: crosshair }) }, pane.uid)), selected && _jsx(DrawingBar, { drawing: selected, chart: chart })] })] })] });
}
function Popover({ label, icon, pressed, children }) {
    const details = useRef(null);
    const close = () => details.current?.removeAttribute("open");
    useEffect(() => {
        const outside = (event) => { if (!details.current?.contains(event.target))
            close(); };
        document.addEventListener("pointerdown", outside);
        return () => document.removeEventListener("pointerdown", outside);
    }, []);
    return _jsxs("details", { ref: details, className: "relative", children: [_jsx("summary", { className: `${button} list-none [&::-webkit-details-marker]:hidden`, title: label, "aria-label": label, "aria-pressed": pressed, children: icon }), _jsx("div", { className: "absolute left-0 top-full z-20 mt-1 max-h-80 min-w-52 overflow-auto rounded-md border bg-card p-1 shadow-md", children: children(close) })] });
}
function ToolGroup({ group, active, onPick }) {
    const GroupIcon = GROUP_ICONS[group];
    const tools = TOOLS.filter(item => item.group === group);
    return _jsx(Popover, { label: group, icon: _jsx(GroupIcon, { size: 16 }), pressed: tools.some(item => item.type === active), children: close => _jsxs("div", { className: "flex flex-col", role: "menu", "aria-label": group, children: [_jsx("span", { className: "px-2 py-1 text-[11px] font-medium text-muted-foreground", children: group }), tools.map(item => _jsx("button", { type: "button", role: "menuitem", className: `${button} justify-start`, "aria-pressed": item.type === active, onClick: () => { onPick(item.type); close(); }, children: item.label }, item.type))] }) });
}
function IndicatorPicker({ onPick }) {
    const [query, setQuery] = useState("");
    const matches = indicators.filter(item => `${item.id} ${item.name}`.toLowerCase().includes(query.toLowerCase()));
    return _jsx(Popover, { label: "Indicators", icon: _jsxs(_Fragment, { children: [_jsx(FunctionIcon, { size: 16 }), _jsx("span", { children: "Indicators" })] }), children: close => _jsxs("div", { className: "flex flex-col gap-1", children: [_jsx("input", { autoFocus: true, className: field, placeholder: "Search", "aria-label": "Search indicators", value: query, onChange: event => setQuery(event.target.value) }), matches.map(item => _jsxs("button", { type: "button", className: `${button} justify-between`, onClick: () => { onPick(item.id); close(); }, children: [_jsx("span", { className: "text-foreground", children: item.name }), _jsx("span", { children: item.pane === "price" ? "overlay" : "pane" })] }, item.id)), !matches.length && _jsxs("span", { className: "px-2 py-1 text-xs text-muted-foreground", children: ["No indicator matches \"", query, "\"."] })] }) });
}
function IndicatorLegend({ chart, uid, state, crosshair }) {
    const [editing, setEditing] = useState(false);
    const item = state.indicators.find(entry => entry.uid === uid);
    if (!item)
        return null;
    const definition = indicator(item.id);
    const params = definition.params.map(param => item.params[param.key] ?? param.default);
    const values = crosshair?.indicators.find(entry => entry.uid === uid)?.values ?? [];
    return _jsxs("div", { className: "pointer-events-auto flex flex-col gap-1", children: [_jsxs("div", { className: "group flex flex-wrap items-center gap-x-2", children: [_jsxs("span", { className: item.visible ? "text-foreground" : "text-muted-foreground line-through", children: [definition.name, params.length ? ` ${params.join(" ")}` : ""] }), item.visible && values.map(value => _jsx("span", { style: { color: value.color || undefined }, children: value.value == null ? "—" : formatPrice(value.value, Math.abs(value.value) >= 100 ? 2 : 4) }, value.label)), _jsxs("span", { className: "flex opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100", children: [_jsx("button", { type: "button", className: button, "aria-label": item.visible ? "Hide" : "Show", onClick: () => chart().updateIndicator(uid, { visible: !item.visible }), children: item.visible ? _jsx(EyeIcon, { size: 14 }) : _jsx(EyeSlashIcon, { size: 14 }) }), definition.params.length > 0 && _jsx("button", { type: "button", className: button, "aria-label": "Settings", "aria-pressed": editing, onClick: () => setEditing(!editing), children: _jsx(GearSixIcon, { size: 14 }) }), _jsx("button", { type: "button", className: button, "aria-label": "Remove", onClick: () => chart().removeIndicator(uid), children: _jsx(XIcon, { size: 14 }) })] })] }), editing && _jsx("form", { className: "flex flex-wrap gap-2 rounded-md border bg-card p-2", onSubmit: event => event.preventDefault(), children: definition.params.map(param => _jsxs("label", { className: "flex items-center gap-1 text-muted-foreground", children: [param.label, _jsx("input", { type: "number", className: `${field} w-20`, min: param.min, max: param.max, step: param.step, defaultValue: item.params[param.key] ?? param.default, onChange: event => {
                                const value = event.target.valueAsNumber;
                                // Out-of-range or half-typed values wait until they are valid; the input shows the browser's own validity state.
                                if (!event.target.checkValidity() || !Number.isFinite(value))
                                    return;
                                chart().updateIndicator(uid, { params: { ...item.params, [param.key]: value } });
                            } })] }, param.key)) })] });
}
function DrawingBar({ drawing, chart }) {
    const update = (patch) => chart().updateDrawing(drawing.id, patch);
    const resolve = (token, element) => getComputedStyle(element).getPropertyValue(token).trim();
    return _jsxs("div", { className: "absolute left-1/2 top-2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-md border bg-card p-1 shadow-md", role: "toolbar", "aria-label": "Drawing settings", children: [SWATCHES.map(token => _jsx("button", { type: "button", "aria-label": `Color ${token.slice(2)}`, className: "size-5 rounded-full border", style: { background: `var(${token})` }, onClick: event => update({ color: resolve(token, event.currentTarget) }) }, token)), _jsx("select", { "aria-label": "Line width", className: field, value: drawing.width, onChange: event => update({ width: Number(event.target.value) }), children: [1, 2, 3, 4].map(width => _jsxs("option", { value: width, children: [width, "px"] }, width)) }), _jsx("select", { "aria-label": "Line style", className: field, value: drawing.style, onChange: event => update({ style: event.target.value }), children: LINE_STYLES.map(style => _jsx("option", { value: style, children: style }, style)) }), drawing.type === "text" && _jsx("input", { "aria-label": "Text", className: `${field} w-36`, defaultValue: drawing.text, onBlur: event => update({ text: event.target.value }), onKeyDown: event => { if (event.key === "Enter")
                    event.currentTarget.blur(); } }, drawing.id), _jsx("button", { type: "button", className: button, "aria-label": drawing.locked ? "Unlock" : "Lock", "aria-pressed": drawing.locked, onClick: () => update({ locked: !drawing.locked }), children: drawing.locked ? _jsx(LockIcon, { size: 16 }) : _jsx(LockOpenIcon, { size: 16 }) }), _jsx("button", { type: "button", className: button, "aria-label": "Delete drawing", onClick: () => chart().deleteDrawing(drawing.id), children: _jsx(TrashIcon, { size: 16 }) })] });
}
