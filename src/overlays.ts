import type { Chart, Primitive, PrimitiveContext } from "./chart.ts"
import type { XY } from "./drawings.ts"
import type { Bar } from "./model.ts"
import { formatPrice } from "./scale.ts"

// Only what overlays need from a chart, so tests and other hosts can supply their own.
export type OverlayHost = Pick<Chart, "addPrimitive" | "invalidate">
export type OverlayHandle<O> = { update(options: Partial<O>): void; remove(): void }

const DAY = 86_400_000

// ---------- validation ----------

function strict(name: string, options: object, allowed: readonly string[]) {
  if (!options || typeof options !== "object") throw new Error(`${name} options must be an object`)
  for (const key of Object.keys(options)) if (!allowed.includes(key)) throw new Error(`unknown ${name} option ${key}; allowed: ${allowed.join(", ")}`)
}
function finite(name: string, value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error(`${name} must be a finite number, got ${String(value)}`)
  return value
}
function oneOf<T extends string>(name: string, value: unknown, allowed: readonly T[]): T {
  if (!allowed.includes(value as T)) throw new Error(`unknown ${name} ${String(value)}; allowed: ${allowed.join(", ")}`)
  return value as T
}
function optionalString(name: string, value: unknown) {
  if (value !== undefined && (typeof value !== "string" || !value)) throw new Error(`${name} must be a non-empty string`)
}
function optionalBoolean(name: string, value: unknown) {
  if (value !== undefined && typeof value !== "boolean") throw new Error(`${name} must be a boolean`)
}
function inRange(name: string, value: unknown, low: number, high: number, lowOpen = false) {
  const n = finite(name, value)
  if (lowOpen ? n <= low : n < low) throw new Error(`${name} must be ${lowOpen ? ">" : "≥"} ${low}, got ${n}`)
  if (n > high) throw new Error(`${name} must be ≤ ${high}, got ${n}`)
  return n
}
const formatters = new Map<string, Intl.DateTimeFormat>()
// en-CA formats as YYYY-MM-DD, a cheap per-zone calendar-day key. Throws RangeError on an unknown zone.
function dayFormatter(timeZone: string) {
  let formatter = formatters.get(timeZone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" })
    formatters.set(timeZone, formatter)
  }
  return formatter
}

// Wraps one primitive in the add/update/remove handle every overlay shares.
function overlay<O>(chart: OverlayHost, initial: O, validate: (options: O) => O, build: (get: () => O) => Primitive): OverlayHandle<O> {
  let options = validate(initial)
  let remover: (() => void) | null = chart.addPrimitive(build(() => options))
  return {
    update(patch) {
      if (!remover) throw new Error("overlay was removed")
      options = validate({ ...options, ...patch })
      chart.invalidate()
    },
    remove() {
      remover?.()
      remover = null
    },
  }
}

// ---------- drawing helpers ----------

const ratio = () => globalThis.devicePixelRatio || 1
// A 1 CSS px line lands on whole device pixels: odd device widths need a half-pixel offset to avoid blur.
function crisp(v: number) {
  const dpr = ratio(), w = Math.max(1, Math.round(dpr))
  return (Math.floor(v * dpr) + (w % 2) / 2) / dpr
}
function lineWidth(ctx: CanvasRenderingContext2D) { ctx.lineWidth = Math.max(1, Math.round(ratio())) / ratio() }
function hLine(ctx: CanvasRenderingContext2D, y: number, x0: number, x1: number) {
  const cy = crisp(y)
  ctx.beginPath(); ctx.moveTo(x0, cy); ctx.lineTo(x1, cy); ctx.stroke()
}
function vLine(ctx: CanvasRenderingContext2D, x: number, y0: number, y1: number) {
  const cx = crisp(x)
  ctx.beginPath(); ctx.moveTo(cx, y0); ctx.lineTo(cx, y1); ctx.stroke()
}
export const LINE_STYLES = ["solid", "dashed", "dotted"] as const
export type LineStyle = typeof LINE_STYLES[number]
function dash(ctx: CanvasRenderingContext2D, style: LineStyle) {
  switch (style) {
    case "solid": ctx.setLineDash([]); return
    case "dashed": ctx.setLineDash([5, 4]); return
    case "dotted": ctx.setLineDash([1, 3]); return
    default: {
      const exhaustive: never = style
      throw new Error(`unknown line style ${String(exhaustive)}`)
    }
  }
}
// Whole bars inside the fractional visible range, clamped to the data.
export function visibleIndices(length: number, from: number, to: number): [number, number] | null {
  finite("from", from); finite("to", to)
  const start = Math.max(0, Math.ceil(from)), end = Math.min(length - 1, Math.floor(to))
  return start <= end ? [start, end] : null
}
// Decimals the data is quoted in, so derived levels (an average) print like real prices.
function decimals(bars: readonly Bar[]) {
  let most = 0
  for (const bar of bars.slice(-50)) {
    const text = String(bar.close), dot = text.indexOf(".")
    if (dot >= 0 && !text.includes("e")) most = Math.max(most, text.length - dot - 1)
  }
  return Math.min(most, 8)
}
// Index of the bar containing `time`: the last bar opening at or before it.
function barAt(bars: readonly Bar[], time: number) {
  let lo = 0, hi = bars.length - 1, found = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (bars[mid]!.time <= time) { found = mid; lo = mid + 1 } else hi = mid - 1
  }
  return found
}

// ---------- 1. watermark ----------

export type WatermarkOptions = { text: string; subtext?: string; color?: string; opacity?: number }
const WATERMARK_KEYS = ["text", "subtext", "color", "opacity"] as const

function validateWatermark(o: WatermarkOptions): WatermarkOptions {
  strict("watermark", o, WATERMARK_KEYS)
  if (typeof o.text !== "string" || !o.text) throw new Error("watermark text must be a non-empty string")
  optionalString("watermark subtext", o.subtext)
  optionalString("watermark color", o.color)
  if (o.opacity !== undefined) inRange("watermark opacity", o.opacity, 0, 1)
  return o
}

export function addWatermark(chart: OverlayHost, options: WatermarkOptions) {
  return overlay(chart, options, validateWatermark, get => ({
    layer: "below",
    draw(c) {
      const o = get(), { ctx } = c
      // Measure at a reference size, then scale so the text spans at most 80% of the plot.
      ctx.font = c.font(100, 700)
      const measured = ctx.measureText(o.text).width
      if (!measured) return
      const size = Math.max(8, Math.min(c.height * 0.3, (100 * c.plotWidth * 0.8) / measured))
      const cx = c.plotWidth / 2, cy = c.top + c.height / 2
      ctx.globalAlpha = o.opacity ?? 0.08
      ctx.fillStyle = o.color ?? c.theme.text
      ctx.textAlign = "center"
      ctx.textBaseline = "middle"
      ctx.font = c.font(size, 700)
      ctx.fillText(o.text, cx, o.subtext ? cy - size * 0.2 : cy)
      if (o.subtext) {
        ctx.font = c.font(Math.max(8, size * 0.3), 500)
        ctx.fillText(o.subtext, cx, cy + size * 0.5)
      }
    },
  }))
}

// ---------- 2. session breaks ----------

export type SessionBreakOptions = { timeZone?: string; color?: string; style?: LineStyle }
const SESSION_KEYS = ["timeZone", "color", "style"] as const

// Smallest gap between consecutive bars: the bar interval, ignoring weekend and holiday gaps.
export function barInterval(bars: readonly Bar[]) {
  let step = Infinity
  for (let i = 1; i < Math.min(bars.length, 64); i++) {
    const gap = bars[i]!.time - bars[i - 1]!.time
    if (gap > 0 && gap < step) step = gap
  }
  return step
}

// Indices of visible bars that open a new calendar day in `timeZone`. Empty for daily or longer bars,
// where every bar is its own day and a break line would sit between each pair.
export function dayBoundaries(bars: readonly Bar[], from: number, to: number, timeZone: string): number[] {
  const formatter = dayFormatter(timeZone)
  const range = visibleIndices(bars.length, from, to)
  if (!range || barInterval(bars) >= DAY) return []
  const out: number[] = []
  let previous = range[0] > 0 ? formatter.format(bars[range[0] - 1]!.time) : null
  for (let i = range[0]; i <= range[1]; i++) {
    const key = formatter.format(bars[i]!.time)
    if (previous !== null && key !== previous) out.push(i)
    previous = key
  }
  return out
}

function validateSession(o: SessionBreakOptions): SessionBreakOptions {
  strict("session break", o, SESSION_KEYS)
  if (o.timeZone !== undefined) {
    optionalString("timeZone", o.timeZone)
    dayFormatter(o.timeZone)
  }
  optionalString("session break color", o.color)
  if (o.style !== undefined) oneOf("session break style", o.style, LINE_STYLES)
  return o
}

export function addSessionBreaks(chart: OverlayHost, options: SessionBreakOptions = {}) {
  return overlay(chart, options, validateSession, get => ({
    layer: "below",
    draw(c) {
      const o = get(), { ctx } = c
      const indices = dayBoundaries(c.bars, c.from, c.to, o.timeZone ?? "UTC")
      if (!indices.length) return
      ctx.strokeStyle = o.color ?? c.theme.crosshair
      ctx.globalAlpha = o.color ? 1 : 0.6
      lineWidth(ctx)
      dash(ctx, o.style ?? "dashed")
      // The break sits on the left edge of the day's first bar, between the two sessions.
      for (const i of indices) {
        const x = c.x(c.bars[i]!.time) - c.barSpacing / 2
        if (x >= 0 && x <= c.plotWidth) vLine(ctx, x, c.top, c.top + c.height)
      }
    },
  }))
}

// ---------- 3. price lines ----------

export type PriceLineOptions = { previousClose?: boolean; highLow?: boolean; average?: boolean; timeZone?: string }
const PRICE_LINE_KEYS = ["previousClose", "highLow", "average", "timeZone"] as const

// Close of the last bar on the calendar day before the latest bar's day.
export function previousDayClose(bars: readonly Bar[], timeZone: string): number | null {
  const formatter = dayFormatter(timeZone)
  if (!bars.length) return null
  const today = formatter.format(bars.at(-1)!.time)
  for (let i = bars.length - 2; i >= 0; i--) if (formatter.format(bars[i]!.time) !== today) return bars[i]!.close
  return null
}

export function rangeHighLow(bars: readonly Bar[], from: number, to: number): { high: number; low: number } | null {
  const range = visibleIndices(bars.length, from, to)
  if (!range) return null
  let high = -Infinity, low = Infinity
  for (let i = range[0]; i <= range[1]; i++) {
    high = Math.max(high, bars[i]!.high)
    low = Math.min(low, bars[i]!.low)
  }
  return { high, low }
}

export function averageClose(bars: readonly Bar[], from: number, to: number): number | null {
  const range = visibleIndices(bars.length, from, to)
  if (!range) return null
  let sum = 0
  for (let i = range[0]; i <= range[1]; i++) sum += bars[i]!.close
  return sum / (range[1] - range[0] + 1)
}

function validatePriceLines(o: PriceLineOptions): PriceLineOptions {
  strict("price line", o, PRICE_LINE_KEYS)
  optionalBoolean("previousClose", o.previousClose)
  optionalBoolean("highLow", o.highLow)
  optionalBoolean("average", o.average)
  if (o.timeZone !== undefined) {
    optionalString("timeZone", o.timeZone)
    dayFormatter(o.timeZone)
  }
  return o
}

export function addPriceLines(chart: OverlayHost, options: PriceLineOptions) {
  return overlay(chart, options, validatePriceLines, get => ({
    layer: "above",
    draw(c) {
      const o = get(), { ctx } = c
      if (!c.bars.length) return
      const places = decimals(c.bars)
      const line = (price: number, color: string, style: LineStyle) => {
        const y = c.y(price)
        if (y < c.top || y > c.top + c.height) return
        ctx.strokeStyle = color
        lineWidth(ctx)
        dash(ctx, style)
        hLine(ctx, y, 0, c.plotWidth)
        c.axisLabel(y, formatPrice(price, places), color)
      }
      if (o.previousClose) {
        const close = previousDayClose(c.bars, o.timeZone ?? "UTC")
        if (close !== null) line(close, c.theme.crosshair, "dashed")
      }
      if (o.highLow) {
        const range = rangeHighLow(c.bars, c.from, c.to)
        if (range) { line(range.high, c.theme.up, "dotted"); line(range.low, c.theme.down, "dotted") }
      }
      if (o.average) {
        const average = averageClose(c.bars, c.from, c.to)
        if (average !== null) line(average, c.theme.palette[1] ?? c.theme.text, "dashed")
      }
    },
  }))
}

// ---------- 4. marks ----------

export const MARK_POSITIONS = ["above", "below"] as const
export type BarMark = { time: number; label: string; color?: string; text?: string; position?: typeof MARK_POSITIONS[number] }
export type TimescaleMark = { time: number; label: string; color?: string; text?: string }
export type MarkOptions = { marks: BarMark[]; timescaleMarks?: TimescaleMark[]; onClick?(mark: BarMark | TimescaleMark): void }
const MARKS_KEYS = ["marks", "timescaleMarks", "onClick"] as const
const BAR_MARK_KEYS = ["time", "label", "color", "text", "position"] as const
const TIMESCALE_MARK_KEYS = ["time", "label", "color", "text"] as const

function validateMark(kind: string, mark: BarMark | TimescaleMark, keys: readonly string[]) {
  strict(kind, mark, keys)
  finite(`${kind} time`, mark.time)
  // Bubbles are sized for one or two glyphs; longer text belongs in `text`.
  if (typeof mark.label !== "string" || mark.label.length < 1 || mark.label.length > 2) throw new Error(`${kind} label must be 1–2 characters`)
  optionalString(`${kind} color`, mark.color)
  optionalString(`${kind} text`, mark.text)
}
function validateMarks(o: MarkOptions): MarkOptions {
  strict("marks", o, MARKS_KEYS)
  if (!Array.isArray(o.marks)) throw new Error("marks must be an array")
  for (const mark of o.marks) {
    validateMark("mark", mark, BAR_MARK_KEYS)
    if (mark.position !== undefined) oneOf("mark position", mark.position, MARK_POSITIONS)
  }
  if (o.timescaleMarks !== undefined) {
    if (!Array.isArray(o.timescaleMarks)) throw new Error("timescaleMarks must be an array")
    for (const mark of o.timescaleMarks) validateMark("timescale mark", mark, TIMESCALE_MARK_KEYS)
  }
  if (o.onClick !== undefined && typeof o.onClick !== "function") throw new Error("onClick must be a function")
  return o
}

type Placed = { part: string; mark: BarMark | TimescaleMark; x: number; y: number; r: number; color: string; timescale: boolean }

// One layout feeds draw and hit-testing, so what is clicked is exactly what was drawn.
function placeMarks(o: MarkOptions, c: PrimitiveContext): Placed[] {
  const out: Placed[] = []
  const r = Math.max(7, Math.min(10, c.barSpacing / 2))
  const stacks = new Map<string, number>()
  o.marks.forEach((mark, i) => {
    const index = barAt(c.bars, mark.time)
    if (index < 0) return
    const bar = c.bars[index]!, x = c.x(bar.time)
    if (x < -r || x > c.plotWidth + r) return
    const position = mark.position ?? "above"
    // Several marks on one bar stack outward instead of overlapping.
    const key = `${index}:${position}`, level = stacks.get(key) ?? 0
    stacks.set(key, level + 1)
    const offset = 4 + r + level * (2 * r + 2)
    const y = position === "above" ? c.y(bar.high) - offset : c.y(bar.low) + offset
    out.push({ part: `mark:${i}`, mark, x, y, r, color: mark.color ?? c.theme.palette[0] ?? c.theme.text, timescale: false })
  })
  const bottom = c.top + c.height
  ;(o.timescaleMarks ?? []).forEach((mark, i) => {
    const x = c.x(mark.time)
    if (x < -r || x > c.plotWidth + r) return
    out.push({ part: `timescale:${i}`, mark, x, y: bottom - 9, r: 7, color: mark.color ?? c.theme.crosshair, timescale: true })
  })
  return out
}

export function addMarks(chart: OverlayHost, options: MarkOptions) {
  let hovered: string | null = null
  const setHovered = (part: string | null) => {
    if (part === hovered) return
    hovered = part
    chart.invalidate()
  }
  const find = (o: MarkOptions, c: PrimitiveContext, p: XY) => {
    // Last drawn is on top, so search from the end.
    const placed = placeMarks(o, c)
    for (let i = placed.length - 1; i >= 0; i--) {
      const m = placed[i]!
      if (Math.hypot(p.x - m.x, p.y - m.y) <= m.r + 2) return m
    }
    return null
  }
  const handle = overlay(chart, options, validateMarks, get => ({
    layer: "above",
    draw(c) {
      const { ctx } = c, placed = placeMarks(get(), c)
      ctx.textAlign = "center"
      ctx.textBaseline = "middle"
      for (const m of placed) {
        ctx.fillStyle = m.color
        ctx.beginPath()
        if (m.timescale) {
          // A tag pointing down at the time axis.
          ctx.moveTo(m.x - m.r, m.y - m.r); ctx.lineTo(m.x + m.r, m.y - m.r); ctx.lineTo(m.x + m.r, m.y + m.r * 0.4)
          ctx.lineTo(m.x, m.y + m.r); ctx.lineTo(m.x - m.r, m.y + m.r * 0.4); ctx.closePath()
        } else ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2)
        ctx.fill()
        if (m.part === hovered) {
          ctx.strokeStyle = c.theme.text
          lineWidth(ctx)
          ctx.stroke()
        }
        ctx.fillStyle = "#ffffff"
        ctx.font = c.font(m.mark.label.length > 1 ? 9 : 10, 700)
        ctx.fillText(m.mark.label, m.x, m.timescale ? m.y - 1 : m.y + 0.5)
      }
      const tip = placed.find(m => m.part === hovered)
      if (!tip?.mark.text) return
      ctx.font = c.font(11, 400)
      const pad = 6, w = ctx.measureText(tip.mark.text).width + pad * 2, h = 20
      const x = Math.max(2, Math.min(c.plotWidth - w - 2, tip.x - w / 2))
      const above = tip.y - tip.r - 6 - h >= c.top
      const y = above ? tip.y - tip.r - 6 - h : tip.y + tip.r + 6
      ctx.fillStyle = c.theme.background
      ctx.strokeStyle = c.theme.crosshair
      lineWidth(ctx)
      ctx.beginPath()
      ctx.rect(crisp(x), crisp(y), Math.round(w), h)
      ctx.fill(); ctx.stroke()
      ctx.fillStyle = c.theme.text
      ctx.textAlign = "left"
      ctx.fillText(tip.mark.text, x + pad, y + h / 2)
    },
    // The chart calls hit on every pointer move and leave when the pointer exits, which together track hover.
    hit(p, c) {
      const m = find(get(), c, p)
      setHovered(m?.part ?? null)
      return m?.part ?? null
    },
    leave: () => setHovered(null),
    cursor: () => "pointer",
    click(part) {
      const o = get()
      const [kind, at] = part.split(":")
      const mark = kind === "mark" ? o.marks[Number(at)] : o.timescaleMarks?.[Number(at)]
      if (!mark) throw new Error(`unknown mark part ${part}`)
      o.onClick?.(mark)
    },
  }))
  return {
    update(patch: Partial<MarkOptions>) {
      handle.update(patch)
      // Indices in the part ids refer to the old arrays.
      if (patch.marks || patch.timescaleMarks) hovered = null
    },
    remove: handle.remove,
  }
}

// ---------- 5. volume profile ----------

export type ProfileRow = { low: number; high: number; up: number; down: number }
// valueLow/valueHigh are row indices bounding the value area (inclusive).
export type VolumeProfile = { rows: ProfileRow[]; poc: number; valueLow: number; valueHigh: number }

export function volumeProfile(bars: readonly Bar[], startIndex: number, endIndex: number, rows: number, valueArea: number): VolumeProfile {
  if (!Number.isInteger(rows) || rows < 1) throw new Error(`rows must be an integer ≥ 1, got ${rows}`)
  inRange("valueArea", valueArea, 0, 1, true)
  if (!Number.isInteger(startIndex) || !Number.isInteger(endIndex) || startIndex < 0 || endIndex >= bars.length || startIndex > endIndex)
    throw new Error(`bar range ${startIndex}..${endIndex} is outside 0..${bars.length - 1}`)
  let low = Infinity, high = -Infinity
  for (let i = startIndex; i <= endIndex; i++) { low = Math.min(low, bars[i]!.low); high = Math.max(high, bars[i]!.high) }
  const step = (high - low) / rows
  const out: ProfileRow[] = Array.from({ length: rows }, (_, i) => ({ low: low + i * step, high: i === rows - 1 ? high : low + (i + 1) * step, up: 0, down: 0 }))
  const row = (price: number) => step > 0 ? Math.min(rows - 1, Math.max(0, Math.floor((price - low) / step))) : 0
  for (let i = startIndex; i <= endIndex; i++) {
    const bar = bars[i]!
    if (bar.volume === null) continue
    finite(`volume of bar ${i}`, bar.volume)
    const side = bar.close >= bar.open ? "up" : "down"
    const span = bar.high - bar.low
    // A bar with no range trades at one price: all of it lands in that row.
    if (span <= 0) { out[row(bar.low)]![side] += bar.volume; continue }
    for (let r = row(bar.low); r <= row(bar.high); r++) {
      const overlap = Math.min(bar.high, out[r]!.high) - Math.max(bar.low, out[r]!.low)
      if (overlap > 0) out[r]![side] += bar.volume * overlap / span
    }
  }
  const totals = out.map(r => r.up + r.down)
  const total = totals.reduce((a, b) => a + b, 0)
  let poc = 0
  for (let i = 1; i < rows; i++) if (totals[i]! > totals[poc]!) poc = i
  // Grow from the POC towards whichever neighbour holds more volume until the target share is covered.
  let valueLow = poc, valueHigh = poc, covered = totals[poc]!
  while (covered < total * valueArea && (valueLow > 0 || valueHigh < rows - 1)) {
    const below = valueLow > 0 ? totals[valueLow - 1]! : -1
    const above = valueHigh < rows - 1 ? totals[valueHigh + 1]! : -1
    if (above >= below) covered += totals[++valueHigh]!
    else covered += totals[--valueLow]!
  }
  return { rows: out, poc, valueLow, valueHigh }
}

export const PROFILE_MODES = ["visible", "fixed"] as const
export type VolumeProfileOptions = {
  mode: typeof PROFILE_MODES[number]; from?: number; to?: number; rows?: number; widthPercent?: number; valueArea?: number
  upColor?: string; downColor?: string
}
const PROFILE_KEYS = ["mode", "from", "to", "rows", "widthPercent", "valueArea", "upColor", "downColor"] as const

function validateProfile(o: VolumeProfileOptions): VolumeProfileOptions {
  strict("volume profile", o, PROFILE_KEYS)
  const mode = oneOf("volume profile mode", o.mode, PROFILE_MODES)
  if (mode === "fixed") {
    finite("volume profile from", o.from); finite("volume profile to", o.to)
    if (o.from! >= o.to!) throw new Error("volume profile from must be before to")
  } else if (o.from !== undefined || o.to !== undefined) throw new Error("volume profile from/to only apply to mode fixed")
  if (o.rows !== undefined && (!Number.isInteger(o.rows) || o.rows < 1 || o.rows > 1000)) throw new Error(`rows must be an integer in 1..1000, got ${o.rows}`)
  if (o.widthPercent !== undefined) inRange("widthPercent", o.widthPercent, 0, 100, true)
  if (o.valueArea !== undefined) inRange("valueArea", o.valueArea, 0, 1, true)
  optionalString("upColor", o.upColor)
  optionalString("downColor", o.downColor)
  return o
}

export function addVolumeProfile(chart: OverlayHost, options: VolumeProfileOptions) {
  return overlay(chart, options, validateProfile, get => ({
    layer: "below",
    draw(c) {
      const o = get(), { ctx, bars } = c
      if (!bars.length) return
      let start: number, end: number, left: number, right: number
      if (o.mode === "fixed") {
        start = bars.findIndex(bar => bar.time >= o.from!)
        end = barAt(bars, o.to!)
        left = c.x(o.from!) - c.barSpacing / 2
        right = c.x(o.to!) + c.barSpacing / 2
      } else {
        const range = visibleIndices(bars.length, c.from, c.to)
        if (!range) return
        ;[start, end] = range
        left = 0
        right = c.plotWidth
      }
      if (start < 0 || end < start || right <= 0 || left >= c.plotWidth) return
      const profile = volumeProfile(bars, start, end, o.rows ?? 24, o.valueArea ?? 0.7)
      const max = Math.max(...profile.rows.map(r => r.up + r.down))
      if (!(max > 0)) return
      const width = (right - left) * (o.widthPercent ?? 30) / 100
      const upColor = o.upColor ?? c.theme.up, downColor = o.downColor ?? c.theme.down
      // Value-area band first, faint, so the histogram reads on top of it.
      const vaTop = c.y(profile.rows[profile.valueHigh]!.high), vaBottom = c.y(profile.rows[profile.valueLow]!.low)
      ctx.globalAlpha = 0.04
      ctx.fillStyle = c.theme.palette[0] ?? c.theme.text
      ctx.fillRect(left, vaTop, right - left, vaBottom - vaTop)
      profile.rows.forEach((row, i) => {
        const y0 = c.y(row.high), y1 = c.y(row.low)
        const h = Math.abs(y1 - y0), gap = h > 3 ? 1 : 0
        const top = Math.min(y0, y1) + gap / 2
        // Rows inside the value area are drawn stronger; the rest fade back.
        ctx.globalAlpha = i >= profile.valueLow && i <= profile.valueHigh ? 0.28 : 0.12
        const upWidth = row.up / max * width, downWidth = row.down / max * width
        ctx.fillStyle = upColor
        ctx.fillRect(right - upWidth, top, upWidth, h - gap)
        ctx.fillStyle = downColor
        ctx.fillRect(right - upWidth - downWidth, top, downWidth, h - gap)
      })
      const poc = profile.rows[profile.poc]!
      ctx.globalAlpha = 1
      ctx.strokeStyle = c.theme.palette[1] ?? c.theme.text
      lineWidth(ctx)
      hLine(ctx, c.y((poc.low + poc.high) / 2), left, right)
    },
  }))
}
