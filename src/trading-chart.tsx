import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from "react"
import {
  ArrowClockwiseIcon, ArrowCounterClockwiseIcon, ArrowsOutLineHorizontalIcon, CameraIcon, CornersOutIcon, CursorIcon, EyeIcon, EyeSlashIcon, GearSixIcon, LineSegmentIcon, LockIcon,
  LockOpenIcon, MagnetIcon, ParallelogramIcon, RectangleIcon, RulerIcon, SpiralIcon, TextTIcon, TrashIcon, TrendUpIcon, XIcon, FunctionIcon, type Icon,
} from "@phosphor-icons/react"
import { CHART_STYLES, Chart, DEFAULT_STATE, parseState, type ChartState, type ChartStyle, type Crosshair, type PaneLayout } from "./chart.ts"
import { LINE_STYLES, TOOLS, type Drawing, type DrawingType, type LineStyle } from "./drawings.ts"
import { indicator, indicators } from "./indicators.ts"
import type { Bar } from "./model.ts"
import { formatPrice, formatTime, formatVolume, pricePrecision, type PriceMode } from "./scale.ts"

const GROUP_ICONS: Record<typeof TOOLS[number]["group"], Icon> = {
  Lines: LineSegmentIcon, Channels: ParallelogramIcon, Fibonacci: SpiralIcon, Shapes: RectangleIcon, Measure: RulerIcon, Positions: TrendUpIcon, Annotations: TextTIcon,
}
const GROUPS = [...new Set(TOOLS.map(item => item.group))]
const SWATCHES = ["--chart-1", "--chart-2", "--chart-3", "--chart-4", "--chart-5", "--primary", "--destructive", "--foreground"]
const button = "inline-flex h-7 min-w-7 items-center justify-center gap-1 rounded-md px-1.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground aria-pressed:bg-muted aria-pressed:text-foreground disabled:opacity-40"
const field = "h-7 rounded-md border bg-card px-1.5 text-xs text-foreground"

function loadState(storageKey: string | undefined, fallback: Partial<ChartState>): ChartState {
  const initial = parseState({ ...DEFAULT_STATE, ...fallback })
  if (!storageKey) return initial
  const saved = localStorage.getItem(storageKey)
  if (!saved) return initial
  try {
    return parseState(JSON.parse(saved))
  } catch (error) {
    // A layout saved by an older version must not brick the chart; say so and start clean.
    console.warn(`Ignoring saved chart layout "${storageKey}":`, error)
    return initial
  }
}

export function TradingChart({ bars, title, defaultState = {}, storageKey, timeZone: initialZone = "UTC", className = "h-[480px]", onStateChange, ref }: {
  bars: Bar[]; title?: string; defaultState?: Partial<ChartState>; storageKey?: string; timeZone?: string; className?: string
  onStateChange?(state: ChartState): void; ref?: Ref<Chart>
}) {
  const host = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const chartRef = useRef<Chart | null>(null)
  const [state, setState] = useState(() => loadState(storageKey, defaultState))
  const [crosshair, setCrosshair] = useState<Crosshair | null>(null)
  const [panes, setPanes] = useState<PaneLayout[]>([])
  const [selected, setSelected] = useState<Drawing | null>(null)
  const [activeTool, setActiveTool] = useState<DrawingType | null>(null)
  const [timeZone, setTimeZone] = useState(initialZone)
  const latest = useRef({ storageKey, onStateChange })
  latest.current = { storageKey, onStateChange }
  useLayoutEffect(() => {
    if (!host.current) return
    const chart = new Chart(host.current, {
      timeZone,
      onChange: next => {
        setState(next)
        if (latest.current.storageKey) localStorage.setItem(latest.current.storageKey, JSON.stringify(next))
        latest.current.onStateChange?.(next)
      },
      onCrosshair: setCrosshair, onLayout: setPanes, onSelect: setSelected, onTool: setActiveTool,
    })
    chart.setState(state)
    chartRef.current = chart
    return () => { chartRef.current = null; chart.destroy() }
    // The engine owns state and time zone after mount; later changes go through its methods.
  }, [])

  // Declared after the layout effect that creates the chart, so the handle sees the instance.
  useImperativeHandle(ref, () => {
    if (!chartRef.current) throw new Error("chart must exist before its handle is read")
    return chartRef.current
  }, [])
  useEffect(() => { chartRef.current?.setBars(bars) }, [bars])
  useEffect(() => { chartRef.current?.setTimeZone(timeZone) }, [timeZone])

  const chart = () => {
    if (!chartRef.current) throw new Error("chart is not mounted")
    return chartRef.current
  }
  const precision = pricePrecision(bars)
  const bar = crosshair?.bar
  const previous = crosshair && crosshair.index > 0 ? bars[crosshair.index - 1] : undefined
  // Brick styles have no fixed time step, so a bar-to-bar change means nothing there.
  const timeBased = !["renko", "line_break", "kagi", "point_figure", "range"].includes(state.style)
  const change = bar && previous && timeBased ? bar.close - previous.close : null
  const zones = [...new Set(["UTC", Intl.DateTimeFormat().resolvedOptions().timeZone, timeZone])]

  const download = () => {
    const link = document.createElement("a")
    link.href = chart().screenshot()
    link.download = `${title ?? "chart"}.png`
    link.click()
  }

  return <div ref={frame} className="flex min-w-0 flex-col gap-1 bg-card">
    <div className="flex flex-wrap items-center gap-1" role="toolbar" aria-label="Chart settings">
      <select aria-label="Chart type" className={field} value={state.style} onChange={event => chart().setState({ style: event.target.value as ChartStyle })}>
        {CHART_STYLES.map(item => <option key={item.style} value={item.style}>{item.label}</option>)}
      </select>
      <IndicatorPicker onPick={id => chart().addIndicator(id)} />
      <span className="mx-1 h-4 w-px bg-border" />
      {(["linear", "log", "percent"] as PriceMode[]).map(mode => <button key={mode} type="button" className={button} aria-pressed={state.priceMode === mode}
        onClick={() => chart().setState({ priceMode: mode })}>{mode === "linear" ? "Lin" : mode === "log" ? "Log" : "%"}</button>)}
      <button type="button" className={button} aria-pressed={state.volume} onClick={() => chart().setState({ volume: !state.volume })}>Vol</button>
      <button type="button" className={button} aria-pressed={state.magnet} title="Magnet: snap to OHLC" aria-label="Magnet"
        onClick={() => chart().setState({ magnet: !state.magnet })}><MagnetIcon size={16} /></button>
      <span className="mx-1 h-4 w-px bg-border" />
      <button type="button" className={button} title="Undo (Ctrl+Z)" aria-label="Undo" onClick={() => chart().undo()}><ArrowCounterClockwiseIcon size={16} /></button>
      <button type="button" className={button} title="Redo (Ctrl+Shift+Z)" aria-label="Redo" onClick={() => chart().redo()}><ArrowClockwiseIcon size={16} /></button>
      <button type="button" className={button} title="Remove all drawings" aria-label="Remove all drawings" disabled={!state.drawings.length}
        onClick={() => chart().clearDrawings()}><TrashIcon size={16} /></button>
      <span className="mx-1 h-4 w-px bg-border" />
      <button type="button" className={button} title="Fit all data" aria-label="Fit all data" onClick={() => chart().fit()}><ArrowsOutLineHorizontalIcon size={16} /></button>
      <button type="button" className={button} title="Save image" aria-label="Save image" onClick={download}><CameraIcon size={16} /></button>
      <button type="button" className={button} title="Fullscreen" aria-label="Fullscreen"
        onClick={() => document.fullscreenElement ? document.exitFullscreen() : frame.current?.requestFullscreen()}><CornersOutIcon size={16} /></button>
      <select aria-label="Time zone" className={`${field} ml-auto`} value={timeZone} onChange={event => setTimeZone(event.target.value)}>
        {zones.map(zone => <option key={zone} value={zone}>{zone}</option>)}
      </select>
    </div>
    <div className={`relative flex min-h-0 gap-1 ${className}`}>
      <div className="flex flex-col gap-0.5" role="toolbar" aria-label="Drawing tools" aria-orientation="vertical">
        <button type="button" className={button} title="Cursor" aria-label="Cursor" aria-pressed={!activeTool} onClick={() => chart().setTool(null)}><CursorIcon size={16} /></button>
        {GROUPS.map(group => <ToolGroup key={group} group={group} active={activeTool} onPick={type => chart().setTool(type)} />)}
      </div>
      <div className="relative min-w-0 flex-1">
        <div ref={host} className="absolute inset-0" />
        <div className="pointer-events-none absolute left-2 top-1 flex max-w-[calc(100%-90px)] flex-col gap-0.5 text-xs tabular-nums">
          {bar && <div className="flex flex-wrap gap-x-2 text-muted-foreground">
            {title && <span className="font-medium text-foreground">{title}</span>}
            <span>{formatTime(bar.time, timeZone)}</span>
            <span>O <b className="font-normal text-foreground">{formatPrice(bar.open, precision)}</b></span>
            <span>H <b className="font-normal text-foreground">{formatPrice(bar.high, precision)}</b></span>
            <span>L <b className="font-normal text-foreground">{formatPrice(bar.low, precision)}</b></span>
            <span>C <b className="font-normal text-foreground">{formatPrice(bar.close, precision)}</b></span>
            {change !== null && previous && <span className={change >= 0 ? "text-primary" : "text-destructive"}>
              {change >= 0 ? "+" : ""}{formatPrice(change, precision)} ({(change / previous.close * 100).toFixed(2)}%)
            </span>}
            {bar.volume != null && <span>Vol <b className="font-normal text-foreground">{formatVolume(bar.volume)}</b></span>}
          </div>}
          {state.indicators.filter(item => indicator(item.id).pane === "price").map(item =>
            <IndicatorLegend key={item.uid} chart={chart} uid={item.uid} state={state} crosshair={crosshair} />)}
        </div>
        {panes.slice(1).map(pane => pane.uid && <div key={pane.uid} className="pointer-events-none absolute left-2 text-xs tabular-nums" style={{ top: pane.top + 2 }}>
          <IndicatorLegend chart={chart} uid={pane.uid} state={state} crosshair={crosshair} />
        </div>)}
        {selected && <DrawingBar drawing={selected} chart={chart} />}
      </div>
    </div>
  </div>
}

function Popover({ label, icon, pressed, children }: { label: string; icon: ReactNode; pressed?: boolean; children(close: () => void): ReactNode }) {
  const details = useRef<HTMLDetailsElement>(null)
  const close = () => details.current?.removeAttribute("open")
  useEffect(() => {
    const outside = (event: PointerEvent) => { if (!details.current?.contains(event.target as Node)) close() }
    document.addEventListener("pointerdown", outside)
    return () => document.removeEventListener("pointerdown", outside)
  }, [])
  return <details ref={details} className="relative">
    <summary className={`${button} list-none [&::-webkit-details-marker]:hidden`} title={label} aria-label={label} aria-pressed={pressed}>{icon}</summary>
    <div className="absolute left-0 top-full z-20 mt-1 max-h-80 min-w-52 overflow-auto rounded-md border bg-card p-1 shadow-md">{children(close)}</div>
  </details>
}

function ToolGroup({ group, active, onPick }: { group: typeof GROUPS[number]; active: DrawingType | null; onPick(type: DrawingType): void }) {
  const GroupIcon = GROUP_ICONS[group]
  const tools = TOOLS.filter(item => item.group === group)
  return <Popover label={group} icon={<GroupIcon size={16} />} pressed={tools.some(item => item.type === active)}>
    {close => <div className="flex flex-col" role="menu" aria-label={group}>
      <span className="px-2 py-1 text-[11px] font-medium text-muted-foreground">{group}</span>
      {tools.map(item => <button key={item.type} type="button" role="menuitem" className={`${button} justify-start`} aria-pressed={item.type === active}
        onClick={() => { onPick(item.type); close() }}>{item.label}</button>)}
    </div>}
  </Popover>
}

function IndicatorPicker({ onPick }: { onPick(id: string): void }) {
  const [query, setQuery] = useState("")
  const matches = indicators.filter(item => `${item.id} ${item.name}`.toLowerCase().includes(query.toLowerCase()))
  return <Popover label="Indicators" icon={<><FunctionIcon size={16} /><span>Indicators</span></>}>
    {close => <div className="flex flex-col gap-1">
      <input autoFocus className={field} placeholder="Search" aria-label="Search indicators" value={query} onChange={event => setQuery(event.target.value)} />
      {matches.map(item => <button key={item.id} type="button" className={`${button} justify-between`} onClick={() => { onPick(item.id); close() }}>
        <span className="text-foreground">{item.name}</span><span>{item.pane === "price" ? "overlay" : "pane"}</span>
      </button>)}
      {!matches.length && <span className="px-2 py-1 text-xs text-muted-foreground">No indicator matches "{query}".</span>}
    </div>}
  </Popover>
}

function IndicatorLegend({ chart, uid, state, crosshair }: { chart(): Chart; uid: string; state: ChartState; crosshair: Crosshair | null }) {
  const [editing, setEditing] = useState(false)
  const item = state.indicators.find(entry => entry.uid === uid)
  if (!item) return null
  const definition = indicator(item.id)
  const params = definition.params.map(param => item.params[param.key] ?? param.default)
  const values = crosshair?.indicators.find(entry => entry.uid === uid)?.values ?? []
  return <div className="pointer-events-auto flex flex-col gap-1">
    <div className="group flex flex-wrap items-center gap-x-2">
      <span className={item.visible ? "text-foreground" : "text-muted-foreground line-through"}>{definition.name}{params.length ? ` ${params.join(" ")}` : ""}</span>
      {item.visible && values.map(value => <span key={value.label} style={{ color: value.color || undefined }}>
        {value.value == null ? "—" : formatPrice(value.value, Math.abs(value.value) >= 100 ? 2 : 4)}
      </span>)}
      <span className="flex opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
        <button type="button" className={button} aria-label={item.visible ? "Hide" : "Show"} onClick={() => chart().updateIndicator(uid, { visible: !item.visible })}>
          {item.visible ? <EyeIcon size={14} /> : <EyeSlashIcon size={14} />}
        </button>
        {definition.params.length > 0 && <button type="button" className={button} aria-label="Settings" aria-pressed={editing} onClick={() => setEditing(!editing)}><GearSixIcon size={14} /></button>}
        <button type="button" className={button} aria-label="Remove" onClick={() => chart().removeIndicator(uid)}><XIcon size={14} /></button>
      </span>
    </div>
    {editing && <form className="flex flex-wrap gap-2 rounded-md border bg-card p-2" onSubmit={event => event.preventDefault()}>
      {definition.params.map(param => <label key={param.key} className="flex items-center gap-1 text-muted-foreground">
        {param.label}
        <input type="number" className={`${field} w-20`} min={param.min} max={param.max} step={param.step} defaultValue={item.params[param.key] ?? param.default}
          onChange={event => {
            const value = event.target.valueAsNumber
            // Out-of-range or half-typed values wait until they are valid; the input shows the browser's own validity state.
            if (!event.target.checkValidity() || !Number.isFinite(value)) return
            chart().updateIndicator(uid, { params: { ...item.params, [param.key]: value } })
          }} />
      </label>)}
    </form>}
  </div>
}

function DrawingBar({ drawing, chart }: { drawing: Drawing; chart(): Chart }) {
  const update = (patch: Parameters<Chart["updateDrawing"]>[1]) => chart().updateDrawing(drawing.id, patch)
  const resolve = (token: string, element: Element) => getComputedStyle(element).getPropertyValue(token).trim()
  return <div className="absolute left-1/2 top-2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-md border bg-card p-1 shadow-md" role="toolbar" aria-label="Drawing settings">
    {SWATCHES.map(token => <button key={token} type="button" aria-label={`Color ${token.slice(2)}`} className="size-5 rounded-full border"
      style={{ background: `var(${token})` }} onClick={event => update({ color: resolve(token, event.currentTarget) })} />)}
    <select aria-label="Line width" className={field} value={drawing.width} onChange={event => update({ width: Number(event.target.value) })}>
      {[1, 2, 3, 4].map(width => <option key={width} value={width}>{width}px</option>)}
    </select>
    <select aria-label="Line style" className={field} value={drawing.style} onChange={event => update({ style: event.target.value as LineStyle })}>
      {LINE_STYLES.map(style => <option key={style} value={style}>{style}</option>)}
    </select>
    {drawing.type === "text" && <input aria-label="Text" className={`${field} w-36`} defaultValue={drawing.text} key={drawing.id}
      onBlur={event => update({ text: event.target.value })} onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur() }} />}
    <button type="button" className={button} aria-label={drawing.locked ? "Unlock" : "Lock"} aria-pressed={drawing.locked} onClick={() => update({ locked: !drawing.locked })}>
      {drawing.locked ? <LockIcon size={16} /> : <LockOpenIcon size={16} />}
    </button>
    <button type="button" className={button} aria-label="Delete drawing" onClick={() => chart().deleteDrawing(drawing.id)}><TrashIcon size={16} /></button>
  </div>
}
