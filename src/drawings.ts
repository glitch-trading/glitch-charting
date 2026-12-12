import type { Bar } from "./model.ts"

export type Anchor = { time: number; price: number }
export type LineStyle = "solid" | "dashed" | "dotted"
export const LINE_STYLES: readonly LineStyle[] = ["solid", "dashed", "dotted"]

export const TOOLS = [
  { type: "trend_line", label: "Trend line", group: "Lines", points: 2 },
  { type: "ray", label: "Ray", group: "Lines", points: 2 },
  { type: "extended_line", label: "Extended line", group: "Lines", points: 2 },
  { type: "info_line", label: "Info line", group: "Lines", points: 2 },
  { type: "trend_angle", label: "Trend angle", group: "Lines", points: 2 },
  { type: "arrow", label: "Arrow", group: "Lines", points: 2 },
  { type: "horizontal_line", label: "Horizontal line", group: "Lines", points: 1 },
  { type: "horizontal_ray", label: "Horizontal ray", group: "Lines", points: 1 },
  { type: "vertical_line", label: "Vertical line", group: "Lines", points: 1 },
  { type: "cross_line", label: "Cross line", group: "Lines", points: 1 },
  { type: "parallel_channel", label: "Parallel channel", group: "Channels", points: 3 },
  { type: "regression_trend", label: "Regression trend", group: "Channels", points: 2 },
  { type: "flat_top_bottom", label: "Flat top/bottom", group: "Channels", points: 3 },
  { type: "disjoint_channel", label: "Disjoint channel", group: "Channels", points: 4 },
  { type: "pitchfork", label: "Pitchfork", group: "Pitchforks", points: 3 },
  { type: "schiff_pitchfork", label: "Schiff pitchfork", group: "Pitchforks", points: 3 },
  { type: "modified_schiff", label: "Modified Schiff pitchfork", group: "Pitchforks", points: 3 },
  { type: "inside_pitchfork", label: "Inside pitchfork", group: "Pitchforks", points: 3 },
  { type: "pitchfan", label: "Pitchfan", group: "Pitchforks", points: 3 },
  { type: "fib_retracement", label: "Fib retracement", group: "Fibonacci", points: 2 },
  { type: "fib_extension", label: "Trend-based fib extension", group: "Fibonacci", points: 3 },
  { type: "fib_channel", label: "Fib channel", group: "Fibonacci", points: 3 },
  { type: "fib_timezone", label: "Fib time zone", group: "Fibonacci", points: 2 },
  { type: "fib_fan", label: "Fib speed resistance fan", group: "Fibonacci", points: 2 },
  { type: "fib_arcs", label: "Fib speed resistance arcs", group: "Fibonacci", points: 2 },
  { type: "fib_circles", label: "Fib circles", group: "Fibonacci", points: 2 },
  { type: "fib_spiral", label: "Fib spiral", group: "Fibonacci", points: 2 },
  { type: "fib_trend_time", label: "Trend-based fib time", group: "Fibonacci", points: 3 },
  { type: "fib_wedge", label: "Fib wedge", group: "Fibonacci", points: 3 },
  { type: "gann_fan", label: "Gann fan", group: "Gann", points: 2 },
  { type: "gann_box", label: "Gann box", group: "Gann", points: 2 },
  { type: "gannbox_square", label: "Gann square", group: "Gann", points: 2 },
  { type: "gannbox_fixed", label: "Gann square fixed", group: "Gann", points: 2 },
  { type: "abcd", label: "ABCD pattern", group: "Patterns", points: 4 },
  { type: "xabcd", label: "XABCD pattern", group: "Patterns", points: 5 },
  { type: "cypher_pattern", label: "Cypher pattern", group: "Patterns", points: 5 },
  { type: "head_shoulders", label: "Head and shoulders", group: "Patterns", points: 7 },
  { type: "triangle_pattern", label: "Triangle pattern", group: "Patterns", points: 4 },
  { type: "three_drives", label: "Three drives", group: "Patterns", points: 7 },
  { type: "elliott_impulse", label: "Elliott impulse wave", group: "Elliott", points: 6 },
  { type: "elliott_correction", label: "Elliott correction wave", group: "Elliott", points: 4 },
  { type: "elliott_triangle", label: "Elliott triangle wave", group: "Elliott", points: 6 },
  { type: "elliott_double_combo", label: "Elliott double combo wave", group: "Elliott", points: 4 },
  { type: "elliott_triple_combo", label: "Elliott triple combo wave", group: "Elliott", points: 6 },
  { type: "cyclic_lines", label: "Cyclic lines", group: "Cycles", points: 2 },
  { type: "time_cycles", label: "Time cycles", group: "Cycles", points: 2 },
  { type: "sine_line", label: "Sine line", group: "Cycles", points: 2 },
  { type: "rectangle", label: "Rectangle", group: "Shapes", points: 2 },
  { type: "ellipse", label: "Ellipse", group: "Shapes", points: 2 },
  { type: "circle", label: "Circle", group: "Shapes", points: 2 },
  { type: "triangle", label: "Triangle", group: "Shapes", points: 3 },
  { type: "arc", label: "Arc", group: "Shapes", points: 3 },
  { type: "curve", label: "Curve", group: "Shapes", points: 3 },
  // points 0: any number of anchors. Click-placed ones finish on double-click or Enter; freehand ones on release.
  { type: "polyline", label: "Polyline", group: "Shapes", points: 0 },
  { type: "path", label: "Path", group: "Shapes", points: 0 },
  { type: "brush", label: "Brush", group: "Shapes", points: 0 },
  { type: "highlighter", label: "Highlighter", group: "Shapes", points: 0 },
  { type: "rotated_rectangle", label: "Rotated rectangle", group: "Shapes", points: 3 },
  { type: "double_curve", label: "Double curve", group: "Shapes", points: 3 },
  { type: "price_range", label: "Price range", group: "Measure", points: 2 },
  { type: "date_range", label: "Date range", group: "Measure", points: 2 },
  { type: "date_price_range", label: "Date and price range", group: "Measure", points: 2 },
  { type: "projection", label: "Projection", group: "Projection", points: 3 },
  { type: "forecast", label: "Forecast", group: "Projection", points: 2 },
  { type: "anchored_vwap", label: "Anchored VWAP", group: "Volume", points: 1 },
  { type: "long_position", label: "Long position", group: "Positions", points: 1 },
  { type: "short_position", label: "Short position", group: "Positions", points: 1 },
  { type: "text", label: "Text", group: "Annotations", points: 1 },
  { type: "note", label: "Note", group: "Annotations", points: 1 },
  { type: "callout", label: "Callout", group: "Annotations", points: 2 },
  { type: "price_label", label: "Price label", group: "Annotations", points: 1 },
  { type: "price_note", label: "Price note", group: "Annotations", points: 2 },
  { type: "anchored_text", label: "Anchored text", group: "Annotations", points: 1 },
  { type: "anchored_note", label: "Anchored note", group: "Annotations", points: 1 },
  { type: "signpost", label: "Signpost", group: "Annotations", points: 1 },
  { type: "balloon", label: "Balloon", group: "Annotations", points: 1 },
  { type: "comment", label: "Comment", group: "Annotations", points: 1 },
  { type: "flag", label: "Flag", group: "Annotations", points: 1 },
  { type: "arrow_up", label: "Arrow up", group: "Markers", points: 1 },
  { type: "arrow_down", label: "Arrow down", group: "Markers", points: 1 },
  { type: "arrow_left", label: "Arrow left", group: "Markers", points: 1 },
  { type: "arrow_right", label: "Arrow right", group: "Markers", points: 1 },
  { type: "arrow_marker", label: "Arrow marker", group: "Markers", points: 2 },
] as const

export type DrawingType = typeof TOOLS[number]["type"]
export const tool = (type: DrawingType) => TOOLS.find(item => item.type === type)!

// Positions are placed with one click but stored as entry, target and stop anchors.
const STORED_POINTS: Partial<Record<DrawingType, number>> = { long_position: 3, short_position: 3 }
export const storedPoints = (type: DrawingType) => STORED_POINTS[type] ?? tool(type).points
export const FREEHAND: ReadonlySet<DrawingType> = new Set(["brush", "highlighter"])
export const isVariable = (type: DrawingType) => tool(type).points === 0
// A freehand stroke past this many anchors is thinned by the caller; the cap keeps saved layouts bounded.
export const MAX_POINTS = 2000

export type Drawing = {
  id: string; type: DrawingType; points: Anchor[]
  color: string; width: number; style: LineStyle; text: string; locked: boolean
  // Hidden drawings keep their place in the list and the layout but are neither drawn nor hit.
  hidden?: boolean
  // Optional styling from the properties dialog. Absent means the tool's default look.
  fill?: string
  // Second fill for two-zone tools: the stop zone of a position, or a price range that falls. See TWO_FILL_TOOLS.
  fillDown?: string
  fillOpacity?: number
  extend?: "left" | "right" | "both"
  fontSize?: number
  bold?: boolean
  italic?: boolean
  // Fibonacci tools: which ratios to draw. Defaults to FIB_LEVELS.
  levels?: number[]
  // Drawings sharing a group id select and move together.
  group?: string
}
// Tools whose two points can be extended past either end.
export const EXTENDABLE: ReadonlySet<DrawingType> = new Set(["trend_line", "arrow", "info_line", "trend_angle", "parallel_channel", "regression_trend"])
// Tools that fill with the up/down colours: fill is the target or rising colour, fillDown the stop or falling one.
export const TWO_FILL_TOOLS: ReadonlySet<DrawingType> = new Set(["long_position", "short_position", "price_range", "date_range", "date_price_range"])
export const LEVEL_TOOLS: ReadonlySet<DrawingType> = new Set(["fib_retracement", "fib_extension", "fib_channel"])

export const FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.618, 2.618]
export const FIB_TIME = [0, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89]
export const FIB_FAN = [0.236, 0.382, 0.5, 0.618, 0.786, 1]
export const FIB_RADII = [0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.618, 2.618]
export const GANN_BOX = [0, 0.25, 0.382, 0.5, 0.618, 0.75, 1]
export const FIB_TREND_TIME = [0, 0.382, 0.5, 0.618, 1, 1.382, 1.618, 2, 2.618, 4.236]
export const PITCHFAN = [0, 0.25, 0.382, 0.5, 0.618, 0.75, 1]
// Gann angles as [price units, time units] per box: 1x1 runs corner to corner, 2x1 rises twice as fast.
export const GANN_ANGLES = [[1, 8], [1, 4], [1, 3], [1, 2], [1, 1], [2, 1], [3, 1], [4, 1], [8, 1]] as const

// Tools whose `text` the user edits. Their labels are the drawing, so they are also hit targets.
export const TEXT_TOOLS: ReadonlySet<DrawingType> = new Set<DrawingType>([
  "text", "note", "callout", "price_label", "anchored_text", "anchored_note", "signpost", "balloon", "comment", "arrow_marker",
])
const DEFAULT_TEXT: Partial<Record<DrawingType, string>> = {
  text: "Text", note: "Note", callout: "Callout", anchored_text: "Text", anchored_note: "Note", signpost: "Signpost", balloon: "Balloon", comment: "Comment", arrow_marker: "Arrow",
}

export function createDrawing(type: DrawingType, points: Anchor[], color: string, step: number): Drawing {
  if (isVariable(type) ? points.length < 2 || points.length > MAX_POINTS : points.length !== tool(type).points)
    throw new Error(`${type} needs ${isVariable(type) ? `2 to ${MAX_POINTS}` : tool(type).points} points, got ${points.length}`)
  let anchors = points
  if (type === "long_position" || type === "short_position") {
    const [entry] = points as [Anchor]
    const sign = type === "long_position" ? 1 : -1
    const end = entry.time + step * 20
    anchors = [entry, { time: end, price: entry.price * (1 + sign * 0.02) }, { time: end, price: entry.price * (1 - sign * 0.01) }]
  }
  return { id: crypto.randomUUID(), type, points: anchors, color, width: type === "highlighter" ? 8 : 2, style: "solid", text: DEFAULT_TEXT[type] ?? "", locked: false }
}

// Saved layouts come from storage the user controls, so validate every field instead of trusting the shape.
export function parseDrawing(value: unknown): Drawing {
  if (typeof value !== "object" || value === null) throw new Error("drawing must be an object")
  const allowed = ["id", "type", "points", "color", "width", "style", "text", "locked", "hidden", "group", "fill", "fillDown", "fillOpacity", "extend", "fontSize", "bold", "italic", "levels"]
  const unknown = Object.keys(value).filter(key => !allowed.includes(key))
  if (unknown.length) throw new Error(`unknown drawing fields ${unknown.join(", ")}; allowed: ${allowed.join(", ")}`)
  const item = value as Record<string, unknown>
  const type = TOOLS.find(entry => entry.type === item.type)?.type
  if (!type) throw new Error(`unknown drawing type ${String(item.type)}; allowed: ${TOOLS.map(entry => entry.type).join(", ")}`)
  const count = Array.isArray(item.points) ? item.points.length : -1
  if (isVariable(type) ? count < 2 || count > MAX_POINTS : count !== storedPoints(type))
    throw new Error(`${type} needs ${isVariable(type) ? `2 to ${MAX_POINTS}` : storedPoints(type)} points`)
  const points = (item.points as unknown[]).map(point => {
    const p = point as Record<string, unknown> | null
    if (!p || !Number.isFinite(p.time) || !Number.isFinite(p.price)) throw new Error("drawing point needs finite time and price")
    return { time: p.time as number, price: p.price as number }
  })
  if (typeof item.id !== "string" || !item.id) throw new Error("drawing id must be a non-empty string")
  if (typeof item.color !== "string") throw new Error("drawing color must be a string")
  if (typeof item.width !== "number" || !(item.width >= 1 && item.width <= 8)) throw new Error("drawing width must be 1 to 8")
  const style = LINE_STYLES.find(entry => entry === item.style)
  if (!style) throw new Error(`unknown line style ${String(item.style)}; allowed: ${LINE_STYLES.join(", ")}`)
  if (typeof item.text !== "string" || typeof item.locked !== "boolean") throw new Error("drawing text must be a string and locked a boolean")
  if (item.hidden !== undefined && typeof item.hidden !== "boolean") throw new Error("drawing hidden must be a boolean")
  if (item.group !== undefined && !(typeof item.group === "string" && item.group)) throw new Error("drawing group must be a non-empty string")
  if (item.fill !== undefined && typeof item.fill !== "string") throw new Error("drawing fill must be a colour string")
  if (item.fillDown !== undefined && typeof item.fillDown !== "string") throw new Error("drawing fillDown must be a colour string")
  if (item.fillOpacity !== undefined && !(typeof item.fillOpacity === "number" && item.fillOpacity >= 0 && item.fillOpacity <= 1)) throw new Error("drawing fillOpacity must be 0 to 1")
  if (item.extend !== undefined && !["left", "right", "both"].includes(item.extend as string)) throw new Error(`unknown extend ${String(item.extend)}; allowed: left, right, both`)
  if (item.fontSize !== undefined && !(Number.isInteger(item.fontSize) && (item.fontSize as number) >= 8 && (item.fontSize as number) <= 48)) throw new Error("drawing fontSize must be 8 to 48")
  for (const key of ["bold", "italic"] as const) if (item[key] !== undefined && typeof item[key] !== "boolean") throw new Error(`drawing ${key} must be a boolean`)
  if (item.levels !== undefined && !(Array.isArray(item.levels) && item.levels.length <= 24 && item.levels.every(Number.isFinite))) throw new Error("drawing levels must be up to 24 finite numbers")
  const styling = Object.fromEntries(["group", "fill", "fillDown", "fillOpacity", "extend", "fontSize", "bold", "italic", "levels"].filter(key => item[key] !== undefined).map(key => [key, item[key]]))
  return { id: item.id, type, points, color: item.color, width: item.width, style, text: item.text, locked: item.locked, ...item.hidden ? { hidden: true } : {}, ...styling }
}

export type XY = { x: number; y: number }
export type Shape =
  | { kind: "segment"; a: XY; b: XY; dash?: boolean; color?: string; arrow?: boolean; thin?: boolean; alpha?: number }
  | { kind: "polygon"; points: XY[]; fill: string; alpha: number; stroke: boolean }
  | { kind: "ellipse"; center: XY; rx: number; ry: number; fill: string; alpha: number }
  | { kind: "label"; at: XY; text: string; align: CanvasTextAlign; baseline: CanvasTextBaseline; color?: string; box?: boolean }
  | { kind: "marker"; at: XY; up: boolean }

// Everything the geometry needs from the chart, in pixels.
export type Mapper = {
  x(time: number): number; y(price: number): number; time(x: number): number
  width: number; height: number; bars: readonly Bar[]
  index(time: number): number; price(value: number): string; duration(ms: number): string
  up: string; down: string
}

const FAR = 1e5
function far(a: XY, b: XY): XY {
  const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy) || 1
  return { x: b.x + dx / length * FAR, y: b.y + dy / length * FAR }
}
const percent = (from: number, to: number) => `${((to / from - 1) * 100).toFixed(2)}%`

function rangeLabel(m: Mapper, a: Anchor, b: Anchor, price: boolean, time: boolean) {
  const lines: string[] = []
  if (price) lines.push(`${m.price(b.price - a.price)} (${percent(a.price, b.price)})`)
  if (time) lines.push(`${Math.round(m.index(b.time) - m.index(a.time))} bars, ${m.duration(b.time - a.time)}`)
  return lines.join("  ·  ")
}

const TAU = Math.PI * 2
const PHI = (1 + Math.sqrt(5)) / 2

// Curves are drawn as chains of short segments so the renderer and hit-testing need no new shape kind.
function polyline(points: XY[], thin = false): Shape[] {
  return points.slice(1).map((b, i) => ({ kind: "segment", a: points[i]!, b, thin }))
}

function arc(center: XY, rx: number, ry: number, from: number, to: number, steps: number): XY[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const angle = from + (to - from) * i / steps
    return { x: center.x + Math.cos(angle) * rx, y: center.y + Math.sin(angle) * ry }
  })
}

// Circular arc from a to b through c; collinear points give the straight segment.
function arcThrough(a: XY, b: XY, c: XY): XY[] {
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y))
  if (Math.abs(d) < 1e-9) return [a, b]
  const sq = (p: XY) => p.x * p.x + p.y * p.y
  const center = {
    x: (sq(a) * (b.y - c.y) + sq(b) * (c.y - a.y) + sq(c) * (a.y - b.y)) / d,
    y: (sq(a) * (c.x - b.x) + sq(b) * (a.x - c.x) + sq(c) * (b.x - a.x)) / d,
  }
  const radius = Math.hypot(a.x - center.x, a.y - center.y)
  const angle = (p: XY) => Math.atan2(p.y - center.y, p.x - center.x)
  const sweep = (from: number, to: number) => ((to - from) % TAU + TAU) % TAU
  const start = angle(a), forward = sweep(start, angle(b))
  // Go whichever way round passes through c.
  const span = sweep(start, angle(c)) <= forward ? forward : forward - TAU
  return arc(center, radius, radius, start, start + span, 48)
}

function pitchfork(handle: XY, origin: XY, b: XY, c: XY): Shape[] {
  const mid = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 }
  const dx = mid.x - origin.x, dy = mid.y - origin.y
  return [
    ...(handle === origin ? [] : [{ kind: "segment", a: handle, b: origin, dash: true, thin: true } satisfies Shape]),
    { kind: "segment", a: origin, b: far(origin, mid) }, { kind: "segment", a: b, b: c, thin: true },
    { kind: "segment", a: b, b: far(b, { x: b.x + dx, y: b.y + dy }) }, { kind: "segment", a: c, b: far(c, { x: c.x + dx, y: c.y + dy }) },
  ]
}

function gannGrid(a: XY, b: XY, color: string): Shape[] {
  const shapes: Shape[] = [{ kind: "polygon", points: [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }], fill: color, alpha: 0.06, stroke: false }]
  const top = Math.min(a.y, b.y), left = Math.min(a.x, b.x)
  for (const level of GANN_BOX) {
    const x = a.x + (b.x - a.x) * level, y = a.y + (b.y - a.y) * level, thin = level !== 0 && level !== 1
    shapes.push({ kind: "segment", a: { x, y: a.y }, b: { x, y: b.y }, thin }, { kind: "segment", a: { x: a.x, y }, b: { x: b.x, y }, thin },
      { kind: "label", at: { x, y: top - 4 }, text: String(level), align: "center", baseline: "bottom" },
      { kind: "label", at: { x: left - 4, y }, text: String(level), align: "right", baseline: "middle" })
  }
  return shapes
}

function quadratic(from: XY, control: XY, to: XY, steps: number): XY[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps, u = 1 - t
    return { x: u * u * from.x + 2 * u * t * control.x + t * t * to.x, y: u * u * from.y + 2 * u * t * control.y + t * t * to.y }
  })
}

// A filled arrow whose tip sits on the anchor; dir 1 points right, -1 left.
function sideArrow(tip: XY, dir: 1 | -1, color: string): Shape {
  const at = (dx: number, dy: number) => ({ x: tip.x - dir * dx, y: tip.y + dy })
  return { kind: "polygon", points: [tip, at(10, -8), at(10, -3), at(22, -3), at(22, 3), at(10, 3), at(10, 8)], fill: color, alpha: 0.9, stroke: true }
}

// Name each vertex above a swing high and below a swing low.
function vertexLabels(points: XY[], names: (string | null)[]): Shape[] {
  return points.flatMap((point, i) => {
    const name = names[i]
    if (!name) return []
    const before = points[i - 1] ?? points[i + 1] ?? point, after = points[i + 1] ?? before
    const high = point.y <= (before.y + after.y) / 2
    return [{ kind: "label", at: { x: point.x, y: point.y + (high ? -6 : 6) }, text: name, align: "center", baseline: high ? "bottom" : "top" } satisfies Shape]
  })
}

const ratioLabel = (from: XY, to: XY, leg: number, base: number): Shape => ({
  kind: "label", at: { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }, text: base ? Math.abs(leg / base).toFixed(3) : "—", align: "center", baseline: "middle", box: true,
})

// ponytail: caps at 500 repeats; a p0→p1 under a pixel apart would otherwise loop for ever across a wide chart.
function cycleXs(start: number, next: number, width: number): number[] {
  const step = next - start
  if (Math.abs(step) < 1) return [start]
  const xs: number[] = []
  for (let x = start; xs.length < 500 && (step > 0 ? x <= width : x >= 0); x += step) xs.push(x)
  return xs.length ? xs : [start]
}

// Cumulative typical price times volume over cumulative volume, from bar `from` to the last bar.
// A missing volume counts as zero; the value stays null until some volume has traded.
export function anchoredVwap(bars: readonly Bar[], from: number): (number | null)[] {
  let weighted = 0, volume = 0
  return bars.slice(from).map(bar => {
    const traded = bar.volume ?? 0
    weighted += (bar.high + bar.low + bar.close) / 3 * traded
    volume += traded
    return volume > 0 ? weighted / volume : null
  })
}

// The tool's shapes, then the drawing's own styling on top: extension, fill colour and opacity.
export function geometry(drawing: Drawing, m: Mapper): Shape[] {
  let shapes = baseGeometry(drawing, m)
  if (drawing.extend && EXTENDABLE.has(drawing.type) && drawing.points.length >= 2) {
    const [a, b] = drawing.points.slice(0, 2).map(point => ({ x: m.x(point.time), y: m.y(point.price) })) as [XY, XY]
    const left = drawing.extend !== "right", right = drawing.extend !== "left"
    // Only the segments that run along the a→b direction get extended (the main line and channel rails).
    shapes = shapes.map(shape => {
      if (shape.kind !== "segment" || shape.thin || shape.dash) return shape
      const along = Math.abs((shape.b.x - shape.a.x) * (b.y - a.y) - (shape.b.y - shape.a.y) * (b.x - a.x)) < 1e-6 * Math.max(1, Math.hypot(b.x - a.x, b.y - a.y) ** 2)
      if (!along) return shape
      return { ...shape, a: left ? far(shape.b, shape.a) : shape.a, b: right ? far(shape.a, shape.b) : shape.b }
    })
  }
  if (drawing.fill !== undefined || drawing.fillOpacity !== undefined) {
    shapes = shapes.map(shape => (shape.kind === "polygon" || shape.kind === "ellipse") && shape.fill === drawing.color
      ? { ...shape, fill: drawing.fill ?? shape.fill, alpha: drawing.fillOpacity ?? shape.alpha } : shape)
  }
  return shapes
}

function baseGeometry(drawing: Drawing, m: Mapper): Shape[] {
  const p = drawing.points.map(point => ({ x: m.x(point.time), y: m.y(point.price) }))
  const [a, b, c] = p as [XY, XY, XY]
  const [pa, pb, pc] = drawing.points as [Anchor, Anchor, Anchor]
  const color = drawing.color
  switch (drawing.type) {
    case "trend_line": return [{ kind: "segment", a, b }]
    case "arrow": return [{ kind: "segment", a, b, arrow: true }]
    case "ray": return [{ kind: "segment", a, b: far(a, b) }]
    case "extended_line": return [{ kind: "segment", a: far(b, a), b: far(a, b) }]
    case "info_line": return [{ kind: "segment", a, b },
      { kind: "label", at: b, text: rangeLabel(m, pa, pb, true, true), align: "left", baseline: "bottom", box: true }]
    case "horizontal_line": return [{ kind: "segment", a: { x: -FAR, y: a.y }, b: { x: FAR, y: a.y } },
      { kind: "label", at: { x: m.width - 4, y: a.y }, text: m.price(pa.price), align: "right", baseline: "bottom" }]
    case "horizontal_ray": return [{ kind: "segment", a, b: { x: FAR, y: a.y } }]
    case "vertical_line": return [{ kind: "segment", a: { x: a.x, y: -FAR }, b: { x: a.x, y: FAR } }]
    case "cross_line": return [{ kind: "segment", a: { x: -FAR, y: a.y }, b: { x: FAR, y: a.y } }, { kind: "segment", a: { x: a.x, y: -FAR }, b: { x: a.x, y: FAR } }]
    case "parallel_channel": {
      const offset = c.y - (a.y + (b.y - a.y) * ((c.x - a.x) / ((b.x - a.x) || 1)))
      const a2 = { x: a.x, y: a.y + offset }, b2 = { x: b.x, y: b.y + offset }
      return [{ kind: "polygon", points: [a, b, b2, a2], fill: color, alpha: 0.1, stroke: false },
        { kind: "segment", a, b }, { kind: "segment", a: a2, b: b2 },
        { kind: "segment", a: { x: a.x, y: (a.y + a2.y) / 2 }, b: { x: b.x, y: (b.y + b2.y) / 2 }, dash: true, thin: true }]
    }
    case "regression_trend": {
      const from = Math.max(0, Math.ceil(Math.min(m.index(pa.time), m.index(pb.time))))
      const to = Math.min(m.bars.length - 1, Math.floor(Math.max(m.index(pa.time), m.index(pb.time))))
      if (to - from < 1) return [{ kind: "segment", a, b, dash: true }]
      const fit = regression(m.bars.slice(from, to + 1).map(bar => bar.close))
      const at = (i: number, offset: number) => ({ x: m.x(m.bars[i]!.time), y: m.y(fit.at(i - from) + offset) })
      return [
        { kind: "polygon", points: [at(from, fit.deviation * 2), at(to, fit.deviation * 2), at(to, -fit.deviation * 2), at(from, -fit.deviation * 2)], fill: color, alpha: 0.08, stroke: false },
        { kind: "segment", a: at(from, 0), b: at(to, 0) },
        { kind: "segment", a: at(from, fit.deviation * 2), b: at(to, fit.deviation * 2), thin: true },
        { kind: "segment", a: at(from, -fit.deviation * 2), b: at(to, -fit.deviation * 2), thin: true },
      ]
    }
    case "fib_retracement":
    case "fib_extension": {
      const [start, end, origin] = drawing.type === "fib_retracement" ? [pa, pb, pb] : [pa, pb, pc]
      const move = end.price - start.price
      const left = Math.min(...p.map(point => point.x)), right = Math.max(...p.map(point => point.x))
      const shapes: Shape[] = [{ kind: "segment", a, b, dash: true, thin: true }]
      for (const level of drawing.levels ?? FIB_LEVELS) {
        const price = drawing.type === "fib_retracement" ? origin.price - move * level : origin.price + move * level
        const y = m.y(price)
        shapes.push({ kind: "segment", a: { x: left, y }, b: { x: right, y }, thin: level !== 0 && level !== 1 },
          { kind: "label", at: { x: left - 4, y }, text: `${level} (${m.price(price)})`, align: "right", baseline: "middle" })
      }
      return shapes
    }
    case "fib_timezone": {
      const unit = pb.time - pa.time
      return FIB_TIME.map(n => {
        const x = m.x(pa.time + unit * n)
        return { kind: "segment", a: { x, y: -FAR }, b: { x, y: FAR }, thin: n > 1 } satisfies Shape
      })
    }
    case "rectangle": return [{ kind: "polygon", points: [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }], fill: color, alpha: 0.15, stroke: true }]
    case "ellipse": return [{ kind: "ellipse", center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, rx: Math.abs(b.x - a.x) / 2, ry: Math.abs(b.y - a.y) / 2, fill: color, alpha: 0.15 }]
    case "triangle": return [{ kind: "polygon", points: [a, b, c], fill: color, alpha: 0.15, stroke: true }]
    case "price_range":
    case "date_range":
    case "date_price_range": {
      const price = drawing.type !== "date_range", time = drawing.type !== "price_range"
      const fill = pb.price >= pa.price ? drawing.fill ?? m.up : drawing.fillDown ?? m.down
      return [
        { kind: "polygon", points: [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }], fill, alpha: drawing.fillOpacity ?? 0.15, stroke: false },
        ...(price ? [{ kind: "segment", a: { x: (a.x + b.x) / 2, y: a.y }, b: { x: (a.x + b.x) / 2, y: b.y }, arrow: true } satisfies Shape] : []),
        ...(time ? [{ kind: "segment", a: { x: a.x, y: (a.y + b.y) / 2 }, b: { x: b.x, y: (a.y + b.y) / 2 }, arrow: true } satisfies Shape] : []),
        { kind: "label", at: { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - 6 }, text: rangeLabel(m, pa, pb, price, time), align: "center", baseline: "bottom", box: true },
      ]
    }
    case "long_position":
    case "short_position": {
      const right = b.x
      const risk = Math.abs(pa.price - pc.price), reward = Math.abs(pb.price - pa.price)
      return [
        { kind: "polygon", points: [a, { x: right, y: a.y }, { x: right, y: b.y }, { x: a.x, y: b.y }], fill: drawing.fill ?? m.up, alpha: drawing.fillOpacity ?? 0.2, stroke: false },
        { kind: "polygon", points: [a, { x: right, y: a.y }, { x: right, y: c.y }, { x: a.x, y: c.y }], fill: drawing.fillDown ?? m.down, alpha: drawing.fillOpacity ?? 0.2, stroke: false },
        { kind: "segment", a, b: { x: right, y: a.y }, thin: true },
        { kind: "label", at: { x: (a.x + right) / 2, y: b.y }, text: `Target ${m.price(pb.price)} (${percent(pa.price, pb.price)})`, align: "center", baseline: b.y < a.y ? "bottom" : "top", box: true },
        { kind: "label", at: { x: (a.x + right) / 2, y: c.y }, text: `Stop ${m.price(pc.price)} (${percent(pa.price, pc.price)})`, align: "center", baseline: c.y < a.y ? "bottom" : "top", box: true },
        { kind: "label", at: { x: (a.x + right) / 2, y: a.y }, text: `R:R ${risk ? (reward / risk).toFixed(2) : "∞"}`, align: "center", baseline: "middle", box: true },
      ]
    }
    case "text": return [{ kind: "label", at: a, text: drawing.text || " ", align: "left", baseline: "middle", color }]
    case "arrow_up": return [{ kind: "marker", at: a, up: true }]
    case "arrow_down": return [{ kind: "marker", at: a, up: false }]
    case "trend_angle": {
      const degrees = Math.atan2(a.y - b.y, b.x - a.x) * 180 / Math.PI
      const reach = Math.max(24, Math.min(60, Math.hypot(b.x - a.x, b.y - a.y) / 2))
      return [{ kind: "segment", a, b },
        { kind: "segment", a, b: { x: a.x + reach, y: a.y }, dash: true, thin: true },
        ...polyline(arc(a, reach * 0.6, reach * 0.6, 0, -degrees * Math.PI / 180, 24), true),
        { kind: "label", at: { x: a.x + reach + 4, y: a.y }, text: `${degrees.toFixed(1)}°`, align: "left", baseline: "middle", box: true }]
    }
    case "flat_top_bottom": {
      const a2 = { x: a.x, y: c.y }, b2 = { x: b.x, y: c.y }
      return [{ kind: "polygon", points: [a, b, b2, a2], fill: color, alpha: 0.1, stroke: false }, { kind: "segment", a, b }, { kind: "segment", a: a2, b: b2 }]
    }
    case "disjoint_channel": {
      const d = p[3]!
      return [{ kind: "polygon", points: [a, b, d, c], fill: color, alpha: 0.1, stroke: false }, { kind: "segment", a, b }, { kind: "segment", a: c, b: d }]
    }
    case "pitchfork": return pitchfork(a, a, b, c)
    // Schiff starts the median halfway to p1 in price only; modified Schiff halfway in time and price.
    case "schiff_pitchfork": return pitchfork(a, { x: a.x, y: (a.y + b.y) / 2 }, b, c)
    case "modified_schiff": return pitchfork(a, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, b, c)
    case "inside_pitchfork": {
      // Andrews median, with tines starting halfway along each handle instead of at p1 and p2.
      const mid = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 }
      const dx = mid.x - a.x, dy = mid.y - a.y
      const upper = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, lower = { x: (a.x + c.x) / 2, y: (a.y + c.y) / 2 }
      return [{ kind: "segment", a, b: far(a, mid) }, { kind: "segment", a: b, b: c, thin: true },
        { kind: "segment", a, b, thin: true, dash: true }, { kind: "segment", a, b: c, thin: true, dash: true },
        { kind: "segment", a: upper, b: far(upper, { x: upper.x + dx, y: upper.y + dy }) },
        { kind: "segment", a: lower, b: far(lower, { x: lower.x + dx, y: lower.y + dy }) }]
    }
    case "gann_fan": {
      const dx = b.x - a.x, dy = b.y - a.y
      return GANN_ANGLES.flatMap(([price, time]) => {
        const end = { x: a.x + dx * time / Math.max(price, time), y: a.y + dy * price / Math.max(price, time) }
        return [{ kind: "segment", a, b: far(a, end), thin: price !== time } satisfies Shape,
          { kind: "label", at: end, text: `${price}x${time}`, align: "left", baseline: "bottom" } satisfies Shape]
      })
    }
    case "gann_box":
    case "gannbox_fixed": return gannGrid(a, b, color)
    case "gannbox_square": {
      // The longer pixel side wins so the box stays square however price and time are scaled.
      const dx = b.x - a.x, dy = b.y - a.y, side = Math.max(Math.abs(dx), Math.abs(dy))
      return gannGrid(a, { x: a.x + (dx < 0 ? -side : side), y: a.y + (dy < 0 ? -side : side) }, color)
    }
    case "fib_fan": {
      // Speed resistance: rays from p0 through fractions of the p0→p1 box, on its price edge and its time edge.
      const shapes: Shape[] = [{ kind: "polygon", points: [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }], fill: color, alpha: 0.04, stroke: false }]
      for (const level of FIB_FAN) {
        const onPrice = { x: b.x, y: a.y + (b.y - a.y) * level }
        shapes.push({ kind: "segment", a, b: far(a, onPrice), thin: level !== 1 },
          { kind: "label", at: { x: b.x + 4, y: onPrice.y }, text: String(level), align: "left", baseline: "middle" })
        if (level === 1) continue
        const onTime = { x: a.x + (b.x - a.x) * level, y: b.y }
        shapes.push({ kind: "segment", a, b: far(a, onTime), thin: true },
          { kind: "label", at: { x: onTime.x, y: b.y + (b.y >= a.y ? 4 : -4) }, text: String(level), align: "center", baseline: b.y >= a.y ? "top" : "bottom" })
      }
      return shapes
    }
    case "fib_circles": {
      const radius = Math.hypot(b.x - a.x, b.y - a.y)
      return [{ kind: "segment", a, b, dash: true, thin: true }, ...FIB_RADII.flatMap(level => [
        ...polyline(arc(a, radius * level, radius * level, 0, TAU, 72), level !== 1),
        { kind: "label", at: { x: a.x, y: a.y - radius * level - 2 }, text: String(level), align: "center", baseline: "bottom" } satisfies Shape,
      ])]
    }
    case "fib_arcs": {
      // Half circles centred on p1, opening back toward p0's side of the move.
      const radius = Math.hypot(b.x - a.x, b.y - a.y)
      const from = a.y > b.y ? 0 : Math.PI
      return [{ kind: "segment", a, b, dash: true, thin: true }, ...FIB_FAN.flatMap(level => [
        ...polyline(arc(b, radius * level, radius * level, from, from + Math.PI, 48), level !== 1),
        { kind: "label", at: { x: b.x + radius * level, y: b.y }, text: String(level), align: "left", baseline: a.y > b.y ? "top" : "bottom" } satisfies Shape,
      ])]
    }
    case "fib_spiral": {
      // Logarithmic spiral centred on p0 through p1, growing by phi every quarter turn.
      const radius = Math.hypot(b.x - a.x, b.y - a.y), start = Math.atan2(b.y - a.y, b.x - a.x)
      const points = Array.from({ length: 321 }, (_, i) => {
        const turn = -6 * Math.PI + i * 8 * Math.PI / 320, r = radius * PHI ** (turn / (Math.PI / 2))
        return { x: a.x + Math.cos(start + turn) * r, y: a.y + Math.sin(start + turn) * r }
      })
      return [{ kind: "segment", a, b, dash: true, thin: true }, ...polyline(points)]
    }
    case "fib_channel": {
      const offset = c.y - (a.y + (b.y - a.y) * ((c.x - a.x) / ((b.x - a.x) || 1)))
      return [{ kind: "polygon", points: [a, b, { x: b.x, y: b.y + offset }, { x: a.x, y: a.y + offset }], fill: color, alpha: 0.06, stroke: false },
        ...(drawing.levels ?? FIB_LEVELS).flatMap(level => [
          { kind: "segment", a: { x: a.x, y: a.y + offset * level }, b: { x: b.x, y: b.y + offset * level }, thin: level !== 0 && level !== 1 } satisfies Shape,
          { kind: "label", at: { x: Math.min(a.x, b.x) - 4, y: (a.x <= b.x ? a.y : b.y) + offset * level }, text: String(level), align: "right", baseline: "middle" } satisfies Shape,
        ])]
    }
    case "abcd": {
      const d = p[3]!, [, , , pd] = drawing.points as [Anchor, Anchor, Anchor, Anchor]
      return [...polyline(p), { kind: "segment", a, b: c, dash: true, thin: true }, { kind: "segment", a: b, b: d, dash: true, thin: true },
        ratioLabel(a, c, pc.price - pb.price, pb.price - pa.price), ratioLabel(b, d, pd.price - pc.price, pc.price - pb.price),
        ...vertexLabels(p, ["A", "B", "C", "D"])]
    }
    case "xabcd": {
      // Harmonic ratios, each written on the dashed leg that spans it: AB/XA on XB, BC/AB on AC, CD/BC on BD, AD/XA on XD.
      const [x, pA, pB, pC, pD] = drawing.points as [Anchor, Anchor, Anchor, Anchor, Anchor]
      const d = p[3]!, e = p[4]!
      return [{ kind: "polygon", points: [a, b, c], fill: color, alpha: 0.1, stroke: false }, { kind: "polygon", points: [c, d, e], fill: color, alpha: 0.1, stroke: false },
        ...polyline(p),
        { kind: "segment", a, b: c, dash: true, thin: true }, { kind: "segment", a: b, b: d, dash: true, thin: true },
        { kind: "segment", a: c, b: e, dash: true, thin: true }, { kind: "segment", a, b: e, dash: true, thin: true },
        ratioLabel(a, c, pB.price - pA.price, pA.price - x.price), ratioLabel(b, d, pC.price - pB.price, pB.price - pA.price),
        ratioLabel(c, e, pD.price - pC.price, pC.price - pB.price), ratioLabel(a, e, pD.price - pA.price, pA.price - x.price),
        ...vertexLabels(p, ["X", "A", "B", "C", "D"])]
    }
    case "cypher_pattern": {
      // Cypher legs: AB of XA, C as an extension of XA past X, D as a retracement of XC.
      const [x, pA, pB, pC, pD] = drawing.points as [Anchor, Anchor, Anchor, Anchor, Anchor]
      const d = p[3]!, e = p[4]!
      return [{ kind: "polygon", points: [a, b, c], fill: color, alpha: 0.1, stroke: false }, { kind: "polygon", points: [a, d, e], fill: color, alpha: 0.1, stroke: false },
        ...polyline(p),
        { kind: "segment", a, b: c, dash: true, thin: true }, { kind: "segment", a: b, b: d, dash: true, thin: true }, { kind: "segment", a, b: e, dash: true, thin: true },
        ratioLabel(a, c, pB.price - pA.price, pA.price - x.price), ratioLabel(b, d, pC.price - x.price, pA.price - x.price),
        ratioLabel(a, e, pC.price - pD.price, pC.price - x.price),
        ...vertexLabels(p, ["X", "A", "B", "C", "D"])]
    }
    case "head_shoulders": {
      const [, , n1, , n2, , end] = p as [XY, XY, XY, XY, XY, XY, XY]
      const slope = (n2.y - n1.y) / ((n2.x - n1.x) || 1), neck = (x: number) => ({ x, y: n1.y + slope * (x - n1.x) })
      return [{ kind: "polygon", points: [a, b, c], fill: color, alpha: 0.1, stroke: false },
        { kind: "polygon", points: [c, p[3]!, p[4]!], fill: color, alpha: 0.1, stroke: false },
        { kind: "polygon", points: [p[4]!, p[5]!, end], fill: color, alpha: 0.1, stroke: false },
        ...polyline(p), { kind: "segment", a: neck(Math.min(a.x, end.x)), b: neck(Math.max(a.x, end.x)), dash: true },
        ...vertexLabels(p, [null, "Left shoulder", null, "Head", null, "Right shoulder", null])]
    }
    case "triangle_pattern": {
      const d = p[3]!
      return [{ kind: "polygon", points: [a, c, d, b], fill: color, alpha: 0.1, stroke: false }, ...polyline(p, true),
        { kind: "segment", a, b: c }, { kind: "segment", a: b, b: d }, ...vertexLabels(p, ["A", "B", "C", "D"])]
    }
    case "three_drives": return [...polyline(p), ...vertexLabels(p, [null, "Drive 1", "A", "Drive 2", "B", "Drive 3", null])]
    case "elliott_impulse": return [...polyline(p), ...vertexLabels(p, [null, "(1)", "(2)", "(3)", "(4)", "(5)"])]
    case "elliott_correction": return [...polyline(p), ...vertexLabels(p, [null, "(A)", "(B)", "(C)"])]
    case "elliott_triangle": return [...polyline(p), ...vertexLabels(p, [null, "(A)", "(B)", "(C)", "(D)", "(E)"])]
    case "elliott_double_combo": return [...polyline(p), ...vertexLabels(p, [null, "(W)", "(X)", "(Y)"])]
    case "elliott_triple_combo": return [...polyline(p), ...vertexLabels(p, [null, "(W)", "(X)", "(Y)", "(X)", "(Z)"])]
    case "projection": {
      // The p0→p1 move repeated from p2, filled as the parallelogram it sweeps.
      const d = { x: c.x + b.x - a.x, y: c.y + b.y - a.y }, target = pc.price + pb.price - pa.price
      return [{ kind: "polygon", points: [a, b, d, c], fill: color, alpha: 0.12, stroke: false },
        { kind: "segment", a, b }, { kind: "segment", a: b, b: c, thin: true }, { kind: "segment", a: c, b: d, dash: true },
        { kind: "label", at: d, text: `${m.price(target)} (${percent(pc.price, target)})`, align: "left", baseline: d.y <= c.y ? "bottom" : "top", box: true }]
    }
    case "forecast": return [{ kind: "segment", a, b, arrow: true, color: pb.price >= pa.price ? m.up : m.down },
      { kind: "label", at: a, text: m.price(pa.price), align: "right", baseline: "middle", box: true },
      { kind: "label", at: b, text: rangeLabel(m, pa, pb, true, true), align: "left", baseline: b.y <= a.y ? "bottom" : "top", box: true }]
    case "cyclic_lines": return cycleXs(a.x, b.x, m.width).map((x, i) => ({ kind: "segment", a: { x, y: -FAR }, b: { x, y: FAR }, thin: i > 0 }) satisfies Shape)
    case "time_cycles": {
      // Half-ellipse per cycle on p0's price, as wide as p0→p1 and bulging toward p1.
      const xs = cycleXs(a.x, b.x, m.width), rx = Math.abs(b.x - a.x) / 2, ry = Math.abs(b.y - a.y) || rx
      const from = b.y <= a.y ? Math.PI : 0
      return [{ kind: "segment", a: { x: Math.min(...xs), y: a.y }, b: { x: Math.max(...xs), y: a.y }, thin: true },
        ...xs.slice(1).flatMap((x, i) => polyline(arc({ x: (x + xs[i]!) / 2, y: a.y }, rx, ry, from, from + Math.PI, 32)))]
    }
    case "sine_line": {
      // p0 is a crest and p1 the next trough, so they fix the half period, amplitude and midline.
      const half = b.x - a.x, middle = (a.y + b.y) / 2, amplitude = (a.y - b.y) / 2
      if (!half) return [{ kind: "segment", a: { x: -FAR, y: middle }, b: { x: FAR, y: middle } }]
      const points = Array.from({ length: Math.ceil(m.width / 4) + 1 }, (_, i) => ({ x: i * 4, y: middle + amplitude * Math.cos(Math.PI * (i * 4 - a.x) / half) }))
      return polyline(points)
    }
    case "circle": return [{ kind: "ellipse", center: a, rx: Math.hypot(b.x - a.x, b.y - a.y), ry: Math.hypot(b.x - a.x, b.y - a.y), fill: color, alpha: 0.15 }]
    case "arc": return polyline(arcThrough(a, b, c))
    // Quadratic Bezier from p0 to p1, pulled toward p2.
    case "curve": return polyline(quadratic(a, c, b, 40))
    case "polyline": case "brush": return polyline(p)
    case "path": return [...polyline(p.slice(0, -1)), { kind: "segment", a: p.at(-2)!, b: p.at(-1)!, arrow: true }]
    // Highlighter is a wide translucent stroke, so overlapping passes stay readable.
    case "highlighter": return polyline(p).map(shape => shape.kind === "segment" ? { ...shape, alpha: 0.35 } : shape)
    case "double_curve": {
      // Two quadratics meeting at the p0→p1 midpoint; the second control mirrors p2 there, so the join is smooth and the curve bends both ways.
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      return polyline([...quadratic(a, c, mid, 24), ...quadratic(mid, { x: 2 * mid.x - c.x, y: 2 * mid.y - c.y }, b, 24).slice(1)])
    }
    case "rotated_rectangle": {
      // p0→p1 is the centreline; p2's perpendicular distance from it is the half width.
      const length = Math.hypot(b.x - a.x, b.y - a.y) || 1
      const nx = -(b.y - a.y) / length, ny = (b.x - a.x) / length, half = (c.x - a.x) * nx + (c.y - a.y) * ny
      const shift = (point: XY, side: number) => ({ x: point.x + nx * half * side, y: point.y + ny * half * side })
      return [{ kind: "polygon", points: [shift(a, 1), shift(b, 1), shift(b, -1), shift(a, -1)], fill: color, alpha: 0.15, stroke: true },
        { kind: "segment", a, b, dash: true, thin: true }]
    }
    case "pitchfan": {
      const shapes: Shape[] = [{ kind: "segment", a: b, b: c, thin: true }]
      for (const level of PITCHFAN) {
        const through = { x: b.x + (c.x - b.x) * level, y: b.y + (c.y - b.y) * level }
        shapes.push({ kind: "segment", a, b: far(a, through), thin: level !== 0.5 },
          { kind: "label", at: through, text: String(level), align: "left", baseline: "bottom" })
      }
      return shapes
    }
    case "fib_trend_time": {
      // The p0→p1 duration, scaled by each ratio, counted forward from p2.
      const unit = pb.time - pa.time
      return [{ kind: "segment", a, b, dash: true, thin: true }, { kind: "segment", a: b, b: c, dash: true, thin: true }, ...FIB_TREND_TIME.flatMap(level => {
        const x = m.x(pc.time + unit * level)
        return [{ kind: "segment", a: { x, y: -FAR }, b: { x, y: FAR }, thin: level !== 0 && level !== 1 } satisfies Shape,
          { kind: "label", at: { x: x + 2, y: 4 }, text: String(level), align: "left", baseline: "top" } satisfies Shape]
      })]
    }
    case "fib_wedge": {
      // Arcs centred on the apex span the narrower angle between the two rays; p1 sets the full radius.
      const radius = Math.hypot(b.x - a.x, b.y - a.y), from = Math.atan2(b.y - a.y, b.x - a.x)
      const span = ((Math.atan2(c.y - a.y, c.x - a.x) - from + 3 * Math.PI) % TAU) - Math.PI
      const edge = { x: a.x + Math.cos(from + span) * radius, y: a.y + Math.sin(from + span) * radius }
      return [{ kind: "segment", a, b }, { kind: "segment", a, b: edge }, ...FIB_FAN.flatMap(level => [
        ...polyline(arc(a, radius * level, radius * level, from, from + span, 32), level !== 1),
        { kind: "label", at: { x: a.x + Math.cos(from) * radius * level, y: a.y + Math.sin(from) * radius * level }, text: String(level), align: "left", baseline: "bottom" } satisfies Shape,
      ])]
    }
    case "anchored_vwap": {
      const shapes: Shape[] = [{ kind: "segment", a: { x: a.x, y: a.y - 6 }, b: { x: a.x, y: a.y + 6 }, thin: true }]
      const from = Math.max(0, Math.round(m.index(pa.time)))
      const values = anchoredVwap(m.bars, from)
      let last: XY | null = null, lastValue: number | null = null
      values.forEach((value, i) => {
        const at = value === null ? null : { x: m.x(m.bars[from + i]!.time), y: m.y(value) }
        if (at && last) shapes.push({ kind: "segment", a: last, b: at })
        last = at
        if (value !== null) lastValue = value
      })
      const end = shapes.at(-1)
      if (lastValue !== null && end?.kind === "segment") shapes.push({ kind: "label", at: end.b, text: `VWAP ${m.price(lastValue)}`, align: "left", baseline: "middle" })
      return shapes
    }
    case "note": return [{ kind: "label", at: a, text: drawing.text || " ", align: "left", baseline: "bottom", color, box: true }]
    case "callout": return [{ kind: "segment", a, b }, { kind: "label", at: b, text: drawing.text || " ", align: "center", baseline: b.y <= a.y ? "bottom" : "top", color, box: true }]
    case "price_label": {
      const corner = { x: a.x + 10, y: a.y - 10 }
      return [{ kind: "segment", a, b: corner, thin: true },
        { kind: "label", at: corner, text: drawing.text ? `${drawing.text} ${m.price(pa.price)}` : m.price(pa.price), align: "left", baseline: "bottom", box: true }]
    }
    case "price_note": return [{ kind: "segment", a, b, thin: true },
      { kind: "label", at: b, text: m.price(pa.price), align: "center", baseline: b.y <= a.y ? "bottom" : "top", box: true }]
    case "anchored_text": return [{ kind: "label", at: a, text: drawing.text || " ", align: "left", baseline: "middle", color, box: true }]
    case "anchored_note": return [{ kind: "segment", a, b: { x: a.x, y: a.y - 8 }, thin: true },
      { kind: "label", at: { x: a.x, y: a.y - 8 }, text: drawing.text || " ", align: "left", baseline: "bottom", color, box: true }]
    case "signpost": {
      const top = { x: a.x, y: a.y - 40 }
      return [{ kind: "segment", a, b: top }, { kind: "label", at: top, text: drawing.text || " ", align: "center", baseline: "bottom", color, box: true }]
    }
    case "balloon": {
      // A tail from the anchor up into the bottom of a centred label.
      const base = a.y - 10
      return [{ kind: "polygon", points: [a, { x: a.x - 5, y: base }, { x: a.x + 5, y: base }], fill: color, alpha: 0.8, stroke: false },
        { kind: "label", at: { x: a.x, y: base }, text: drawing.text || " ", align: "center", baseline: "bottom", color, box: true }]
    }
    case "comment": {
      // Speech bubble: the tail leans right so the bubble sits beside the anchor rather than over it.
      const base = a.y - 12
      return [{ kind: "polygon", points: [a, { x: a.x + 6, y: base }, { x: a.x + 14, y: base }], fill: color, alpha: 0.8, stroke: false },
        { kind: "label", at: { x: a.x + 4, y: base }, text: drawing.text || " ", align: "left", baseline: "bottom", color, box: true }]
    }
    case "arrow_left": return [sideArrow(a, -1, color)]
    case "arrow_right": return [sideArrow(a, 1, color)]
    case "arrow_marker": return [{ kind: "segment", a, b, arrow: true },
      { kind: "label", at: a, text: drawing.text || " ", align: "center", baseline: a.y <= b.y ? "bottom" : "top", color, box: true }]
    case "flag": {
      const top = { x: a.x, y: a.y - 30 }
      return [{ kind: "segment", a, b: top }, { kind: "polygon", points: [top, { x: a.x + 18, y: a.y - 24 }, { x: a.x, y: a.y - 18 }], fill: color, alpha: 0.8, stroke: true }]
    }
    default: {
      const exhaustive: never = drawing.type
      throw new Error(`no geometry for drawing type ${String(exhaustive)}`)
    }
  }
}

// Least squares over evenly spaced samples; deviation is the residual standard deviation.
export function regression(values: number[]) {
  const n = values.length
  if (n < 2) throw new Error("regression needs at least two values")
  let sx = 0, sy = 0, sxy = 0, sxx = 0
  values.forEach((y, x) => { sx += x; sy += y; sxy += x * y; sxx += x * x })
  const slope = (n * sxy - sx * sy) / (n * sxx - sx * sx)
  const intercept = (sy - slope * sx) / n
  const at = (x: number) => intercept + slope * x
  const deviation = Math.sqrt(values.reduce((sum, y, x) => sum + (y - at(x)) ** 2, 0) / n)
  return { slope, intercept, deviation, at }
}

export function segmentDistance(p: XY, a: XY, b: XY) {
  const dx = b.x - a.x, dy = b.y - a.y
  const length = dx * dx + dy * dy
  const t = length ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length)) : 0
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy)
}

function inPolygon(p: XY, points: XY[]) {
  let inside = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i]!, b = points[j]!
    if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}

export function hitShape(shape: Shape, p: XY, tolerance = 6): boolean {
  switch (shape.kind) {
    case "segment": return segmentDistance(p, shape.a, shape.b) <= tolerance
    case "polygon": return inPolygon(p, shape.points) || shape.points.some((a, i) => segmentDistance(p, a, shape.points[(i + 1) % shape.points.length]!) <= tolerance)
    case "ellipse": return shape.rx > 0 && shape.ry > 0 && ((p.x - shape.center.x) / shape.rx) ** 2 + ((p.y - shape.center.y) / shape.ry) ** 2 <= 1
    case "label": {
      // ponytail: estimates text width at 7px per character; measure with the canvas if labels get wide fonts.
      const width = shape.text.length * 7
      const left = shape.align === "right" ? shape.at.x - width : shape.align === "center" ? shape.at.x - width / 2 : shape.at.x
      const top = shape.baseline === "bottom" ? shape.at.y - 16 : shape.baseline === "top" ? shape.at.y : shape.at.y - 8
      return p.x >= left - 4 && p.x <= left + width + 4 && p.y >= top - 2 && p.y <= top + 18
    }
    case "marker": return Math.abs(p.x - shape.at.x) <= 10 && Math.abs(p.y - shape.at.y) <= 14
    default: {
      const exhaustive: never = shape
      throw new Error(`unknown shape ${JSON.stringify(exhaustive)}`)
    }
  }
}

// Labels are informational; only text-bearing drawings are grabbed by their label.
export const hitDrawing = (drawing: Drawing, shapes: Shape[], p: XY) =>
  shapes.some(shape => (shape.kind !== "label" || TEXT_TOOLS.has(drawing.type)) && hitShape(shape, p))

// Positions keep target and stop on the same right edge; horizontal tools ignore time and vertical ones price.
export function movePoint(drawing: Drawing, index: number, to: Anchor): Anchor[] {
  const points = drawing.points.map(point => ({ ...point }))
  points[index] = to
  if ((drawing.type === "long_position" || drawing.type === "short_position") && index > 0) {
    for (const i of [1, 2]) points[i]!.time = to.time
  }
  return points
}

export function moveDrawing(drawing: Drawing, dt: number, dp: number): Anchor[] {
  return drawing.points.map(point => ({ time: point.time + dt, price: point.price + dp }))
}

// The style half of a drawing: what a template saves and applies. Points, text, id and grouping stay with the drawing.
export const STYLE_KEYS = ["color", "width", "style", "fill", "fillDown", "fillOpacity", "extend", "fontSize", "bold", "italic", "levels"] as const
export type DrawingStyle = Partial<Pick<Drawing, typeof STYLE_KEYS[number]>>
export function pickStyle(drawing: Drawing): DrawingStyle {
  return Object.fromEntries(STYLE_KEYS.filter(key => drawing[key] !== undefined).map(key => [key, drawing[key]])) as DrawingStyle
}
// Saved templates are user data, so they go through the same checks as a saved drawing.
export function parseStyle(value: unknown): DrawingStyle {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("drawing style must be an object")
  const extra = Object.keys(value).filter(key => !(STYLE_KEYS as readonly string[]).includes(key))
  if (extra.length) throw new Error(`unknown style fields ${extra.join(", ")}; allowed: ${STYLE_KEYS.join(", ")}`)
  const probe = parseDrawing({ ...createDrawing("trend_line", [{ time: 0, price: 0 }, { time: 1, price: 1 }], "#000000", 1), ...value })
  return pickStyle(Object.fromEntries(Object.keys(value).map(key => [key, probe[key as keyof Drawing]])) as Drawing)
}
