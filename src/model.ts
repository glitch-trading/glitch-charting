export type Interval = "5m" | "15m" | "1h" | "4h"
export type Candle = {
  source_time_ms: number; open_time_ms: number; open: number; high: number; low: number; close: number; volume: number | null
}

const decimal = new Intl.NumberFormat("en-US", { maximumFractionDigits: 10 })
export const number = (value: number | null | undefined) => value == null ? "—" : decimal.format(value)
export const time = (value: number) => new Date(value).toISOString().replace("T", " ").slice(0, 19) + " UTC"

export function rollingAverage(candles: Candle[], period: number, intervalMs: number) {
  return candles.map((candle, index) => {
    if (index + 1 < period) return null
    const window = candles.slice(index + 1 - period, index + 1)
    if (window.some((point, i) => point.open_time_ms !== candle.open_time_ms - (period - 1 - i) * intervalMs)) return null
    return window.reduce((sum, point) => sum + point.close, 0) / period
  })
}

// Limit SVG work per series. Preserve extrema and explicit gaps in each bucket.
export function limitPlot(points: (readonly [number, number] | null)[], buckets = 240) {
  if (points.length <= buckets * 2) return points
  const result: typeof points = []
  const stride = Math.ceil(points.length / buckets)
  for (let start = 0; start < points.length; start += stride) {
    const end = Math.min(points.length, start + stride)
    type Extreme = [index: number, point: NonNullable<typeof points[number]>]
    let min: Extreme | undefined
    let max: Extreme | undefined
    function flush() {
      if (!min || !max) return
      if (min[0] === max[0]) result.push(min[1])
      else if (min[0] < max[0]) result.push(min[1], max[1])
      else result.push(max[1], min[1])
      min = max = undefined
    }
    for (let i = start; i < end; i++) {
      const point = points[i]
      if (!point) {
        flush()
        if (result.at(-1) !== null) result.push(null)
      } else {
        if (!min || point[1] < min[1][1]) min = [i, point]
        if (!max || point[1] > max[1][1]) max = [i, point]
      }
    }
    flush()
  }
  return result
}

// Renderer-neutral bar. `time` is the bar's open time in epoch milliseconds.
export type Bar = { time: number; open: number; high: number; low: number; close: number; volume: number | null }
// One value per input bar, null where the value is undefined (warm-up, gaps).
export type Values = (number | null)[]
