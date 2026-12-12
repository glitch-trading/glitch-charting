import type { Bar } from "./model.ts"

// Horizontal mapping. `right` is the logical bar index at the right edge of the plot, `spacing` is px per bar.
// Logical indexes are fractional so the view can sit between bars and extend past the last one.
export type TimeView = { right: number; spacing: number }
export const MIN_SPACING = 0.5
export const MAX_SPACING = 60

export const indexToX = (view: TimeView, width: number, index: number) => width - (view.right - index) * view.spacing
export const xToIndex = (view: TimeView, width: number, x: number) => view.right - (width - x) / view.spacing
export const visibleRange = (view: TimeView, width: number) => ({ from: view.right - width / view.spacing, to: view.right })

// Zoom around the pixel `anchor` so the bar under the pointer stays put.
export function zoomTime(view: TimeView, width: number, factor: number, anchor = width): TimeView {
  if (!(factor > 0) || !Number.isFinite(factor)) throw new Error(`zoom factor must be a positive finite number, got ${factor}`)
  const spacing = Math.min(MAX_SPACING, Math.max(MIN_SPACING, view.spacing * factor))
  const index = xToIndex(view, width, anchor)
  return { spacing, right: index + (width - anchor) / spacing }
}

// Keep at least a few bars on screen so the user cannot pan the data away entirely.
export function clampView(view: TimeView, width: number, count: number): TimeView {
  if (!count) return view
  const span = width / view.spacing
  return { ...view, right: Math.min(count - 1 + span - 3, Math.max(view.right, 2)) }
}

export function fitView(width: number, count: number, rightOffset = 5): TimeView {
  if (!count) return { right: rightOffset, spacing: 8 }
  const spacing = Math.min(MAX_SPACING, Math.max(MIN_SPACING, width / (count + rightOffset)))
  return { right: count - 1 + rightOffset, spacing }
}

// Map a time to a fractional logical index. Times past the data extrapolate with `step`, the bar interval.
export function timeToIndex(bars: readonly Bar[], time: number, step: number) {
  if (!bars.length) return 0
  const last = bars.length - 1
  if (time >= bars[last]!.time) return last + (time - bars[last]!.time) / step
  if (time <= bars[0]!.time) return (time - bars[0]!.time) / step
  let lo = 0, hi = last
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (bars[mid]!.time <= time) lo = mid
    else hi = mid
  }
  const a = bars[lo]!.time, b = bars[hi]!.time
  return a === b ? lo : lo + (time - a) / (b - a)
}

export function indexToTime(bars: readonly Bar[], index: number, step: number) {
  if (!bars.length) return index * step
  const last = bars.length - 1
  if (index >= last) return bars[last]!.time + (index - last) * step
  if (index <= 0) return bars[0]!.time + index * step
  const lo = Math.floor(index), frac = index - lo
  return bars[lo]!.time + frac * (bars[lo + 1]!.time - bars[lo]!.time)
}

// Median spacing is robust to the odd gap in exchange data.
export function barStep(bars: readonly Bar[]) {
  const diffs: number[] = []
  for (let i = Math.max(1, bars.length - 50); i < bars.length; i++) {
    const d = bars[i]!.time - bars[i - 1]!.time
    if (d > 0) diffs.push(d)
  }
  diffs.sort((a, b) => a - b)
  return diffs[diffs.length >> 1] ?? 60_000
}

export type PriceMode = "linear" | "log" | "percent"
export const PRICE_MODES: readonly PriceMode[] = ["linear", "log", "percent"]

// Vertical mapping over [min, max] in price units; log mode maps through ln.
// invert flips the axis so higher prices sit lower, for reading a pair the other way round.
export type PriceView = { min: number; max: number; mode: PriceMode; base: number; invert?: boolean }

const project = (mode: PriceMode, price: number) => mode === "log" ? Math.log(Math.max(price, 1e-12)) : price
const unproject = (mode: PriceMode, value: number) => mode === "log" ? Math.exp(value) : value

export function priceToY(view: PriceView, top: number, height: number, price: number) {
  const lo = project(view.mode, view.min), hi = project(view.mode, view.max)
  if (hi === lo) return top + height / 2
  const t = (project(view.mode, price) - lo) / (hi - lo)
  return top + (view.invert ? t : 1 - t) * height
}

export function yToPrice(view: PriceView, top: number, height: number, y: number) {
  const lo = project(view.mode, view.min), hi = project(view.mode, view.max)
  const t = (y - top) / height
  return unproject(view.mode, lo + (view.invert ? t : 1 - t) * (hi - lo))
}

// Pad the data range by the margins (fractions of the plot height) and avoid a zero-height scale.
export function autoscale(min: number, max: number, mode: PriceMode, base: number, margins = { top: 0.1, bottom: 0.1 }): PriceView {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return { min: 0, max: 1, mode, base }
  if (min === max) {
    const pad = Math.abs(min) * 0.01 || 1
    min -= pad
    max += pad
  }
  if (mode === "log" && min <= 0) mode = "linear"
  const lo = project(mode, min), hi = project(mode, max), span = hi - lo
  const inner = 1 - margins.top - margins.bottom
  return {
    min: unproject(mode, lo - span * margins.bottom / inner),
    max: unproject(mode, hi + span * margins.top / inner),
    mode, base,
  }
}

// Scale the price range around its centre, as dragging the price axis does.
export function stretchPrice(view: PriceView, factor: number): PriceView {
  const lo = project(view.mode, view.min), hi = project(view.mode, view.max)
  const mid = (lo + hi) / 2, half = (hi - lo) / 2 * factor
  return { ...view, min: unproject(view.mode, mid - half), max: unproject(view.mode, mid + half) }
}

export function shiftPrice(view: PriceView, height: number, dy: number): PriceView {
  const lo = project(view.mode, view.min), hi = project(view.mode, view.max)
  const delta = dy / height * (hi - lo) * (view.invert ? -1 : 1)
  return { ...view, min: unproject(view.mode, lo + delta), max: unproject(view.mode, hi + delta) }
}

export const toDisplay = (view: PriceView, price: number) => view.mode === "percent" ? (price / view.base - 1) * 100 : price
export const fromDisplay = (view: PriceView, value: number) => view.mode === "percent" ? view.base * (1 + value / 100) : value

export function niceStep(raw: number) {
  const power = 10 ** Math.floor(Math.log10(raw))
  const unit = raw / power
  return (unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 2.5 ? 2.5 : unit <= 5 ? 5 : 10) * power
}

// Ticks in display units (price, or percent change), spaced at least `minGap` px apart.
export function priceTicks(view: PriceView, height: number, minGap = 36): { price: number; label: number }[] {
  const count = Math.max(2, Math.floor(height / minGap))
  if (view.mode === "log") {
    const ticks = new Map<number, number>()
    for (let i = 0; i <= count; i++) {
      const price = yToPrice(view, 0, height, i / count * height)
      const rounded = Number(price.toPrecision(2))
      if (rounded > 0) ticks.set(rounded, rounded)
    }
    return [...ticks.values()].map(price => ({ price, label: price }))
  }
  const lo = toDisplay(view, view.min), hi = toDisplay(view, view.max)
  const step = niceStep((hi - lo) / count)
  if (!(step > 0)) return []
  const ticks = []
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) {
    const label = Number(v.toFixed(10))
    ticks.push({ price: fromDisplay(view, label), label })
  }
  return ticks
}

export function decimalsFor(step: number) {
  if (!(step > 0) || !Number.isFinite(step)) return 2
  return Math.min(10, Math.max(0, Math.ceil(-Math.log10(step) - 1e-9)))
}

// Smallest decimal precision that represents every close exactly, capped at 8.
export function pricePrecision(bars: readonly Bar[]) {
  let decimals = 0
  for (let i = Math.max(0, bars.length - 200); i < bars.length; i++) {
    const text = String(bars[i]!.close)
    const dot = text.indexOf(".")
    if (dot >= 0 && !text.includes("e")) decimals = Math.max(decimals, text.length - dot - 1)
  }
  return Math.min(8, decimals)
}

// Display locale for numbers and month names. Date parts are always parsed from en-US output, which is numeric.
let locale = "en-US"
let compact = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 2 })
let MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
export function setLocale(next: string) {
  // getCanonicalLocales throws a RangeError on a malformed tag, which is the rejection we want.
  const [canonical] = Intl.getCanonicalLocales(next)
  if (!canonical) throw new Error(`invalid locale ${next}`)
  locale = canonical
  compact = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 2 })
  const month = new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" })
  MONTHS = Array.from({ length: 12 }, (_, i) => month.format(Date.UTC(2000, i, 1)))
}
export const formatPrice = (value: number, decimals: number) =>
  value.toLocaleString(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })

export const formatVolume = (value: number) => compact.format(value)

type Parts = { year: number; month: number; day: number; hour: number; minute: number }
const formatters = new Map<string, Intl.DateTimeFormat>()
export function dateParts(ms: number, timeZone: string): Parts {
  let format = formatters.get(timeZone)
  if (!format) {
    format = new Intl.DateTimeFormat("en-US", {
      timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric",
    })
    formatters.set(timeZone, format)
  }
  const parts: Record<string, number> = {}
  for (const part of format.formatToParts(ms)) if (part.type !== "literal") parts[part.type] = Number(part.value)
  return { year: parts.year!, month: parts.month!, day: parts.day!, hour: parts.hour!, minute: parts.minute! }
}

const pad = (n: number) => String(n).padStart(2, "0")
const MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR
const STEPS = [MINUTE, 5 * MINUTE, 15 * MINUTE, 30 * MINUTE, HOUR, 2 * HOUR, 4 * HOUR, 6 * HOUR, 12 * HOUR, DAY, 2 * DAY, 7 * DAY, 30 * DAY, 91 * DAY, 365 * DAY]

// Labels go on the first bar of each calendar bucket, so gaps and irregular bars (renko, kagi) still label sensibly.
export function timeTicks(bars: readonly Bar[], from: number, to: number, spacing: number, timeZone: string, minGap = 90) {
  const start = Math.max(0, Math.floor(from)), end = Math.min(bars.length - 1, Math.ceil(to))
  if (end <= start) return []
  const msPerPx = (bars[end]!.time - bars[start]!.time) / Math.max(1, (end - start) * spacing)
  const step = STEPS.find(s => s >= msPerPx * minGap) ?? STEPS.at(-1)!
  const bucket = (p: Parts) => step >= 365 * DAY ? p.year
    : step >= 91 * DAY ? p.year * 4 + Math.floor((p.month - 1) / 3)
    : step >= 30 * DAY ? p.year * 12 + p.month
    : step >= DAY ? Math.floor(Date.UTC(p.year, p.month - 1, p.day) / step)
    : Math.floor((Date.UTC(p.year, p.month - 1, p.day) + p.hour * HOUR + p.minute * MINUTE) / step)
  const ticks: { index: number; label: string; major: boolean }[] = []
  let previous: Parts | undefined
  for (let i = Math.max(0, start - 1); i <= end; i++) {
    const p = dateParts(bars[i]!.time, timeZone)
    if (previous && bucket(p) !== bucket(previous) && i >= start && (i - (ticks.at(-1)?.index ?? -Infinity)) * spacing >= minGap * 0.6) {
      const label = p.year !== previous.year ? String(p.year)
        : p.month !== previous.month && step >= DAY ? MONTHS[p.month - 1]!
        : p.day !== previous.day ? `${p.day} ${MONTHS[p.month - 1]}`
        : `${pad(p.hour)}:${pad(p.minute)}`
      ticks.push({ index: i, label, major: p.day !== previous.day })
    }
    previous = p
  }
  return ticks
}

export function formatTime(ms: number, timeZone: string, withTime = true) {
  const p = dateParts(ms, timeZone)
  const date = `${pad(p.day)} ${MONTHS[p.month - 1]} '${String(p.year).slice(2)}`
  return withTime ? `${date} ${pad(p.hour)}:${pad(p.minute)}` : date
}
