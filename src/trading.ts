import type { ChartTheme, Primitive, PrimitiveContext } from "./chart.ts"
import type { XY } from "./drawings.ts"
import { formatPrice } from "./scale.ts"

// Chart-side trading primitives: order lines, position lines and execution arrows, all built on Chart.addPrimitive.
export type LineStyle = "solid" | "dashed" | "dotted"
export const LINE_STYLES: readonly LineStyle[] = ["solid", "dashed", "dotted"]
export type PositionSide = "long" | "short"
export type ExecutionDirection = "buy" | "sell"

// The slice of Chart these primitives use, so tests and hosts can pass anything that implements it.
export type PrimitiveHost = { addPrimitive(primitive: Primitive): () => void; invalidate(): void }

export type Box = { id: string; text: string; x: number; y: number; w: number; h: number }
export type Measure = (text: string) => number

export const LABEL_HEIGHT = 18
export const LABEL_PADDING = 6
export const LABEL_MARGIN = 8
export const LINE_HIT = 4

// Boxes sit edge to edge, in item order, ending LABEL_MARGIN left of the plot's right edge, centred on y.
export function layoutLabel(items: readonly { id: string; text: string }[], measure: Measure, plotWidth: number, y: number): Box[] {
  if (!items.length) throw new Error("layoutLabel needs at least one item")
  if (!(plotWidth > 0)) throw new Error(`plotWidth must be a positive number, got ${plotWidth}`)
  if (!Number.isFinite(y)) throw new Error(`y must be finite, got ${y}`)
  const widths = items.map(item => Math.ceil(measure(item.text)) + LABEL_PADDING * 2)
  const total = widths.reduce((sum, w) => sum + w, 0)
  let x = Math.round(Math.max(0, plotWidth - LABEL_MARGIN - total))
  const top = Math.round(y - LABEL_HEIGHT / 2)
  return items.map((item, i) => {
    const box = { id: item.id, text: item.text, x, y: top, w: widths[i]!, h: LABEL_HEIGHT }
    x += widths[i]!
    return box
  })
}

export function boxAt(boxes: readonly Box[], p: XY): Box | null {
  return boxes.find(box => p.x >= box.x && p.x <= box.x + box.w && p.y >= box.y && p.y <= box.y + box.h) ?? null
}

export function onLine(p: XY, y: number, plotWidth: number) {
  return p.x >= 0 && p.x <= plotWidth && Math.abs(p.y - y) <= LINE_HIT
}

// Odd device-pixel widths need a half-pixel offset, or the stroke straddles two rows and blurs.
export function crisp(y: number, lineWidth = 1, dpr = globalThis.devicePixelRatio || 1) {
  const snapped = Math.round(y * dpr) / dpr
  return Math.round(lineWidth * dpr) % 2 ? snapped + 0.5 / dpr : snapped
}

export function dash(style: LineStyle, lineWidth: number): number[] {
  switch (style) {
    case "solid": return []
    case "dashed": return [6 * lineWidth, 4 * lineWidth]
    case "dotted": return [lineWidth, 2 * lineWidth + 1]
    default: return unknownStyle(style)
  }
}

// Triangle tip touches the price, body points away from it: buy sits below the price, sell above.
export function arrowPoints(x: number, y: number, direction: ExecutionDirection, size = 8): XY[] {
  const sign = direction === "buy" ? 1 : direction === "sell" ? -1 : unknownDirection(direction)
  const tip = y + sign * 2, base = tip + sign * size
  return [{ x, y: tip }, { x: x + size / 2, y: base }, { x: x - size / 2, y: base }]
}

function unknownStyle(style: never): never { throw new Error(`lineStyle must be one of ${LINE_STYLES.join(", ")}, got ${String(style)}`) }
function unknownDirection(direction: never): never { throw new Error(`direction must be "buy" or "sell", got ${String(direction)}`) }

function checkPrice(price: unknown, name = "price") {
  if (typeof price !== "number" || !Number.isFinite(price)) throw new Error(`${name} must be a finite number, got ${String(price)}`)
  return price
}
function checkText(name: string, value: unknown, required: boolean) {
  if (typeof value !== "string") throw new Error(`${name} must be a string, got ${typeof value}`)
  if (required && !value.trim()) throw new Error(`${name} must not be empty`)
  return value
}
function checkStyle(style: unknown): LineStyle {
  if (!LINE_STYLES.includes(style as LineStyle)) throw new Error(`lineStyle must be one of ${LINE_STYLES.join(", ")}, got ${String(style)}`)
  return style as LineStyle
}
function checkWidth(width: unknown) {
  if (typeof width !== "number" || !Number.isInteger(width) || width < 1 || width > 8) throw new Error(`lineWidth must be an integer from 1 to 8, got ${String(width)}`)
  return width
}
function checkColor(color: unknown) { return checkText("color", color, true) }
function checkFn(name: string, fn: unknown) {
  if (fn !== undefined && typeof fn !== "function") throw new Error(`${name} must be a function`)
}
// Plain-JS callers get no type checking, so a misspelt option would silently do nothing.
function checkKeys(options: object, allowed: readonly string[]) {
  for (const key of Object.keys(options)) if (!allowed.includes(key)) throw new Error(`unknown option "${key}", allowed: ${allowed.join(", ")}`)
}

// Same grouping and locale as the axis; sub-unit prices keep three significant digits.
function priceText(price: number) {
  const magnitude = Math.abs(price)
  return formatPrice(price, magnitude >= 1 || magnitude === 0 ? 2 : Math.min(8, 1 - Math.floor(Math.log10(magnitude)) + 2))
}

type LineItem = { id: string; text: string; filled?: boolean; action?: () => void }
type LineState = {
  price: number; color: string | undefined; lineStyle: LineStyle; lineWidth: number; editable: boolean
  format: (price: number) => string; onMove: ((price: number) => void) | undefined
}

// Shared engine for order and position lines. items() is read on every draw and hit so setters only touch state.
function mountLine(chart: PrimitiveHost, state: LineState, items: () => LineItem[], fallback: (theme: ChartTheme) => string) {
  let preview: number | null = null
  const shown = () => preview ?? state.price
  const font = (c: PrimitiveContext) => c.font(11, 600)
  const boxes = (c: PrimitiveContext, y: number) => {
    c.ctx.font = font(c)
    return layoutLabel(items(), text => c.ctx.measureText(text).width, c.plotWidth, y)
  }
  const visible = (c: PrimitiveContext, y: number) => Number.isFinite(y) && y >= c.top && y <= c.top + c.height
  const draggable = (part: string) => state.editable && (part === "line" || part === "body")

  const primitive: Primitive = {
    layer: "above",
    draw(c) {
      const y = c.y(shown())
      if (!Number.isFinite(y)) return
      const { ctx, theme } = c
      const color = state.color ?? fallback(theme)
      const lineY = crisp(y, state.lineWidth)
      ctx.strokeStyle = color
      ctx.lineWidth = state.lineWidth
      ctx.setLineDash(dash(state.lineStyle, state.lineWidth))
      ctx.beginPath()
      ctx.moveTo(0, lineY)
      ctx.lineTo(c.plotWidth, lineY)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.lineWidth = 1
      ctx.textAlign = "center"
      ctx.textBaseline = "middle"
      const filled = new Set(items().filter(item => item.filled).map(item => item.id))
      for (const box of boxes(c, y)) {
        const fill = filled.has(box.id)
        ctx.fillStyle = fill ? color : theme.background
        ctx.fillRect(box.x, box.y, box.w, box.h)
        ctx.strokeStyle = color
        ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1)
        ctx.fillStyle = fill ? "#ffffff" : color
        ctx.fillText(box.text, box.x + box.w / 2, box.y + box.h / 2 + 0.5)
      }
      c.axisLabel(y, state.format(shown()), color)
    },
    hit(p, c) {
      const y = c.y(shown())
      if (!visible(c, y)) return null
      const box = boxAt(boxes(c, y), p)
      if (box) {
        if (items().find(item => item.id === box.id)?.action) return box.id
        return state.editable ? "body" : null
      }
      return state.editable && onLine(p, y, c.plotWidth) ? "line" : null
    },
    cursor: part => part === "line" || part === "body" ? "ns-resize" : "pointer",
    click(part) { items().find(item => item.id === part)?.action?.() },
    drag(part, p, c) {
      if (!draggable(part)) return
      const price = c.price(p.y)
      if (!Number.isFinite(price)) return
      preview = price
      chart.invalidate()
    },
    dragEnd(part, p, c) {
      if (!draggable(part)) return
      const price = c.price(p.y)
      preview = null
      if (Number.isFinite(price)) state.price = price
      chart.invalidate()
      if (Number.isFinite(price)) state.onMove?.(price)
    },
  }
  const remover = chart.addPrimitive(primitive)
  let removed = false
  return {
    primitive,
    alive() { if (removed) throw new Error("this line was removed from the chart") },
    remove() {
      if (removed) return
      removed = true
      remover()
    },
  }
}

type LineOptions = {
  price: number; text: string; quantity: string
  color?: string; lineStyle?: LineStyle; lineWidth?: number; editable?: boolean
  format?: (price: number) => string; onMove?: (price: number) => void
}
const LINE_KEYS = ["price", "text", "quantity", "color", "lineStyle", "lineWidth", "editable", "format", "onMove"] as const

function lineState(options: LineOptions): LineState {
  checkFn("onMove", options.onMove)
  checkFn("format", options.format)
  return {
    price: checkPrice(options.price), color: options.color === undefined ? undefined : checkColor(options.color),
    lineStyle: checkStyle(options.lineStyle ?? "solid"), lineWidth: checkWidth(options.lineWidth ?? 1), editable: options.editable ?? false,
    format: options.format ?? priceText, onMove: options.onMove,
  }
}

type LineHandle<H> = {
  getPrice(): number; setPrice(price: number): H; setText(text: string): H; setQuantity(quantity: string): H
  setColor(color: string): H; setLineStyle(style: LineStyle): H; setEditable(editable: boolean): H; remove(): void
}

export type OrderLineOptions = LineOptions & { cancellable?: boolean; onModify?: () => void; onCancel?: () => void }
export interface OrderLine extends LineHandle<OrderLine> {}

export function createOrderLine(chart: PrimitiveHost, options: OrderLineOptions): OrderLine {
  checkKeys(options, [...LINE_KEYS, "cancellable", "onModify", "onCancel"])
  checkFn("onModify", options.onModify)
  checkFn("onCancel", options.onCancel)
  const state = lineState(options)
  let text = checkText("text", options.text, true), quantity = checkText("quantity", options.quantity, true)
  const cancellable = options.cancellable ?? true
  const items = (): LineItem[] => [
    { id: "body", text },
    { id: "quantity", text: quantity, filled: true, action: options.onModify },
    ...cancellable ? [{ id: "cancel", text: "×", action: options.onCancel ?? noop }] : [],
  ]
  const line = mountLine(chart, state, items, theme => theme.palette[0] ?? theme.crosshair)
  return lineHandle<OrderLine>(chart, state, line, {
    text: value => { text = checkText("text", value, true) },
    quantity: value => { quantity = checkText("quantity", value, true) },
  })
}

export type PositionLineOptions = LineOptions & {
  side: PositionSide; onClose?: () => void; onReverse?: () => void; onProtect?: () => void
}
export interface PositionLine extends LineHandle<PositionLine> { setSide(side: PositionSide): PositionLine }

export function createPositionLine(chart: PrimitiveHost, options: PositionLineOptions): PositionLine {
  checkKeys(options, [...LINE_KEYS, "side", "onClose", "onReverse", "onProtect"])
  for (const name of ["onClose", "onReverse", "onProtect"] as const) checkFn(name, options[name])
  const state = lineState(options)
  let side = checkSide(options.side)
  let text = checkText("text", options.text, true), quantity = checkText("quantity", options.quantity, true)
  const items = (): LineItem[] => [
    { id: "body", text },
    { id: "quantity", text: quantity, filled: true },
    { id: "protect", text: "TP/SL", action: options.onProtect ?? noop },
    { id: "reverse", text: "⇅", action: options.onReverse ?? noop },
    { id: "close", text: "×", action: options.onClose ?? noop },
  ]
  const line = mountLine(chart, state, items, theme => side === "long" ? theme.up : theme.down)
  const handle = lineHandle<PositionLine>(chart, state, line, {
    text: value => { text = checkText("text", value, true) },
    quantity: value => { quantity = checkText("quantity", value, true) },
  }) as PositionLine
  handle.setSide = (value: PositionSide) => {
    line.alive()
    side = checkSide(value)
    chart.invalidate()
    return handle
  }
  return handle
}

function checkSide(side: unknown): PositionSide {
  if (side !== "long" && side !== "short") throw new Error(`side must be "long" or "short", got ${String(side)}`)
  return side
}
function checkDirection(direction: unknown): ExecutionDirection {
  if (direction !== "buy" && direction !== "sell") throw new Error(`direction must be "buy" or "sell", got ${String(direction)}`)
  return direction
}
const noop = () => {}

function lineHandle<H extends LineHandle<H>>(
  chart: PrimitiveHost, state: LineState, line: ReturnType<typeof mountLine>,
  set: { text(value: string): void; quantity(value: string): void },
): H {
  const handle = {} as H
  const update = (apply: () => void) => {
    line.alive()
    apply()
    chart.invalidate()
    return handle
  }
  Object.assign(handle, {
    getPrice: () => state.price,
    setPrice: (price: number) => update(() => { state.price = checkPrice(price) }),
    setText: (text: string) => update(() => set.text(text)),
    setQuantity: (quantity: string) => update(() => set.quantity(quantity)),
    setColor: (color: string) => update(() => { state.color = checkColor(color) }),
    setLineStyle: (style: LineStyle) => update(() => { state.lineStyle = checkStyle(style) }),
    setEditable: (editable: boolean) => update(() => {
      if (typeof editable !== "boolean") throw new Error(`editable must be a boolean, got ${typeof editable}`)
      state.editable = editable
    }),
    remove: () => line.remove(),
  } satisfies LineHandle<H>)
  return handle
}

export type ExecutionShapeOptions = { time: number; price: number; direction: ExecutionDirection; text?: string; color?: string }
export type ExecutionShape = {
  setTime(time: number): ExecutionShape; setPrice(price: number): ExecutionShape; setText(text: string): ExecutionShape
  setDirection(direction: ExecutionDirection): ExecutionShape; remove(): void
}

export function createExecutionShape(chart: PrimitiveHost, options: ExecutionShapeOptions): ExecutionShape {
  checkKeys(options, ["time", "price", "direction", "text", "color"])
  const state = {
    time: checkPrice(options.time, "time"), price: checkPrice(options.price), direction: checkDirection(options.direction),
    text: options.text === undefined ? "" : checkText("text", options.text, false),
    color: options.color === undefined ? undefined : checkColor(options.color),
  }
  // No hit(): executions are markers only and must never swallow pans over the bars they annotate.
  const primitive: Primitive = {
    layer: "above",
    draw(c) {
      const x = c.x(state.time), y = c.y(state.price)
      if (!Number.isFinite(x) || !Number.isFinite(y)) return
      const { ctx, theme } = c
      const color = state.color ?? (state.direction === "buy" ? theme.up : theme.down)
      const points = arrowPoints(Math.round(x), y, state.direction)
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.moveTo(points[0]!.x, points[0]!.y)
      for (const point of points.slice(1)) ctx.lineTo(point.x, point.y)
      ctx.closePath()
      ctx.fill()
      if (!state.text) return
      ctx.font = c.font(11, 500)
      ctx.textAlign = "left"
      ctx.textBaseline = "middle"
      ctx.fillText(state.text, Math.round(x) + 7, (points[0]!.y + points[1]!.y) / 2)
    },
  }
  const remover = chart.addPrimitive(primitive)
  let removed = false
  const handle: ExecutionShape = {} as ExecutionShape
  const update = (apply: () => void) => {
    if (removed) throw new Error("this execution shape was removed from the chart")
    apply()
    chart.invalidate()
    return handle
  }
  Object.assign(handle, {
    setTime: (time: number) => update(() => { state.time = checkPrice(time, "time") }),
    setPrice: (price: number) => update(() => { state.price = checkPrice(price) }),
    setText: (text: string) => update(() => { state.text = checkText("text", text, false) }),
    setDirection: (direction: ExecutionDirection) => update(() => { state.direction = checkDirection(direction) }),
    remove: () => {
      if (removed) return
      removed = true
      remover()
    },
  } satisfies ExecutionShape)
  return handle
}
