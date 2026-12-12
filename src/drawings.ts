import type { Bar } from "./model.ts"

export type Anchor = { time: number; price: number }
export type LineStyle = "solid" | "dashed" | "dotted"
export const LINE_STYLES: readonly LineStyle[] = ["solid", "dashed", "dotted"]

export const TOOLS = [
  { type: "trend_line", label: "Trend line", group: "Lines", points: 2 },
  { type: "ray", label: "Ray", group: "Lines", points: 2 },
  { type: "extended_line", label: "Extended line", group: "Lines", points: 2 },
  { type: "info_line", label: "Info line", group: "Lines", points: 2 },
  { type: "arrow", label: "Arrow", group: "Lines", points: 2 },
  { type: "horizontal_line", label: "Horizontal line", group: "Lines", points: 1 },
  { type: "horizontal_ray", label: "Horizontal ray", group: "Lines", points: 1 },
  { type: "vertical_line", label: "Vertical line", group: "Lines", points: 1 },
  { type: "cross_line", label: "Cross line", group: "Lines", points: 1 },
  { type: "parallel_channel", label: "Parallel channel", group: "Channels", points: 3 },
  { type: "regression_trend", label: "Regression trend", group: "Channels", points: 2 },
  { type: "pitchfork", label: "Pitchfork", group: "Channels", points: 3 },
  { type: "fib_retracement", label: "Fib retracement", group: "Fibonacci", points: 2 },
  { type: "fib_extension", label: "Trend-based fib extension", group: "Fibonacci", points: 3 },
  { type: "fib_timezone", label: "Fib time zone", group: "Fibonacci", points: 2 },
  { type: "rectangle", label: "Rectangle", group: "Shapes", points: 2 },
  { type: "ellipse", label: "Ellipse", group: "Shapes", points: 2 },
  { type: "triangle", label: "Triangle", group: "Shapes", points: 3 },
  { type: "price_range", label: "Price range", group: "Measure", points: 2 },
  { type: "date_range", label: "Date range", group: "Measure", points: 2 },
  { type: "date_price_range", label: "Date and price range", group: "Measure", points: 2 },
  { type: "long_position", label: "Long position", group: "Positions", points: 1 },
  { type: "short_position", label: "Short position", group: "Positions", points: 1 },
  { type: "text", label: "Text", group: "Annotations", points: 1 },
  { type: "arrow_up", label: "Arrow up", group: "Annotations", points: 1 },
  { type: "arrow_down", label: "Arrow down", group: "Annotations", points: 1 },
] as const

export type DrawingType = typeof TOOLS[number]["type"]
export const tool = (type: DrawingType) => TOOLS.find(item => item.type === type)!

// Positions are placed with one click but stored as entry, target and stop anchors.
const STORED_POINTS: Partial<Record<DrawingType, number>> = { long_position: 3, short_position: 3 }
export const storedPoints = (type: DrawingType) => STORED_POINTS[type] ?? tool(type).points

export type Drawing = {
  id: string; type: DrawingType; points: Anchor[]
  color: string; width: number; style: LineStyle; text: string; locked: boolean
}

export const FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.618, 2.618]
export const FIB_TIME = [0, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89]

export function createDrawing(type: DrawingType, points: Anchor[], color: string, step: number): Drawing {
  if (points.length !== tool(type).points) throw new Error(`${type} needs ${tool(type).points} points, got ${points.length}`)
  let anchors = points
  if (type === "long_position" || type === "short_position") {
    const [entry] = points as [Anchor]
    const sign = type === "long_position" ? 1 : -1
    const end = entry.time + step * 20
    anchors = [entry, { time: end, price: entry.price * (1 + sign * 0.02) }, { time: end, price: entry.price * (1 - sign * 0.01) }]
  }
  return { id: crypto.randomUUID(), type, points: anchors, color, width: 2, style: "solid", text: type === "text" ? "Text" : "", locked: false }
}

// Saved layouts come from storage the user controls, so validate every field instead of trusting the shape.
export function parseDrawing(value: unknown): Drawing {
  if (typeof value !== "object" || value === null) throw new Error("drawing must be an object")
  const allowed = ["id", "type", "points", "color", "width", "style", "text", "locked"]
  const unknown = Object.keys(value).filter(key => !allowed.includes(key))
  if (unknown.length) throw new Error(`unknown drawing fields ${unknown.join(", ")}; allowed: ${allowed.join(", ")}`)
  const item = value as Record<string, unknown>
  const type = TOOLS.find(entry => entry.type === item.type)?.type
  if (!type) throw new Error(`unknown drawing type ${String(item.type)}; allowed: ${TOOLS.map(entry => entry.type).join(", ")}`)
  if (!Array.isArray(item.points) || item.points.length !== storedPoints(type)) throw new Error(`${type} needs ${storedPoints(type)} points`)
  const points = item.points.map((point: unknown) => {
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
  return { id: item.id, type, points, color: item.color, width: item.width, style, text: item.text, locked: item.locked }
}

export type XY = { x: number; y: number }
export type Shape =
  | { kind: "segment"; a: XY; b: XY; dash?: boolean; color?: string; arrow?: boolean; thin?: boolean }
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

export function geometry(drawing: Drawing, m: Mapper): Shape[] {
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
    case "pitchfork": {
      const mid = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 }
      const dx = mid.x - a.x, dy = mid.y - a.y
      return [{ kind: "segment", a, b: far(a, mid) }, { kind: "segment", a: b, b: c, thin: true },
        { kind: "segment", a: b, b: far(b, { x: b.x + dx, y: b.y + dy }) }, { kind: "segment", a: c, b: far(c, { x: c.x + dx, y: c.y + dy }) }]
    }
    case "fib_retracement":
    case "fib_extension": {
      const [start, end, origin] = drawing.type === "fib_retracement" ? [pa, pb, pb] : [pa, pb, pc]
      const move = end.price - start.price
      const left = Math.min(...p.map(point => point.x)), right = Math.max(...p.map(point => point.x))
      const shapes: Shape[] = [{ kind: "segment", a, b, dash: true, thin: true }]
      for (const level of FIB_LEVELS) {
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
      const fill = pb.price >= pa.price ? m.up : m.down
      return [
        { kind: "polygon", points: [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }], fill, alpha: 0.15, stroke: false },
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
        { kind: "polygon", points: [a, { x: right, y: a.y }, { x: right, y: b.y }, { x: a.x, y: b.y }], fill: m.up, alpha: 0.2, stroke: false },
        { kind: "polygon", points: [a, { x: right, y: a.y }, { x: right, y: c.y }, { x: a.x, y: c.y }], fill: m.down, alpha: 0.2, stroke: false },
        { kind: "segment", a, b: { x: right, y: a.y }, thin: true },
        { kind: "label", at: { x: (a.x + right) / 2, y: b.y }, text: `Target ${m.price(pb.price)} (${percent(pa.price, pb.price)})`, align: "center", baseline: b.y < a.y ? "bottom" : "top", box: true },
        { kind: "label", at: { x: (a.x + right) / 2, y: c.y }, text: `Stop ${m.price(pc.price)} (${percent(pa.price, pc.price)})`, align: "center", baseline: c.y < a.y ? "bottom" : "top", box: true },
        { kind: "label", at: { x: (a.x + right) / 2, y: a.y }, text: `R:R ${risk ? (reward / risk).toFixed(2) : "∞"}`, align: "center", baseline: "middle", box: true },
      ]
    }
    case "text": return [{ kind: "label", at: a, text: drawing.text || " ", align: "left", baseline: "middle", color }]
    case "arrow_up": return [{ kind: "marker", at: a, up: true }]
    case "arrow_down": return [{ kind: "marker", at: a, up: false }]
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

// Labels are informational; only text drawings are grabbed by their label.
export const hitDrawing = (drawing: Drawing, shapes: Shape[], p: XY) =>
  shapes.some(shape => (shape.kind !== "label" || drawing.type === "text") && hitShape(shape, p))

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
