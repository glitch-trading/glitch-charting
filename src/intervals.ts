import type { Bar } from "./model.ts"

export type Resolution = string
export type ParsedResolution = { count: number; unit: "S" | "m" | "H" | "D" | "W" | "M" }

const UNITS = { S: 1_000, m: 60_000, H: 3_600_000, D: 86_400_000, W: 604_800_000 } as const

export const DEFAULT_RESOLUTIONS: Resolution[] = ["1", "3", "5", "15", "30", "45", "60", "120", "180", "240", "1D", "1W", "1M"]

export function parseResolution(input: string): ParsedResolution {
  const match = /^\s*(\d*)\s*([smhdwSMHDW]?)\s*$/.exec(input)
  const count = match ? (match[1] ? Number(match[1]) : 1) : NaN
  if (!match || !Number.isInteger(count) || count < 1 || count > 100_000 || (!match[1] && !match[2]))
    throw new Error(`invalid timeframe "${input}"; use minutes (15), or a number with S, m, H, D, W or M (4H, 1D, 1W, 1M)`)
  const raw = match[2]!
  const unit = raw === "" || raw === "m" ? "m" : raw === "M" ? "M" : raw === "s" || raw === "S" ? "S" : raw.toUpperCase() as "H" | "D" | "W"
  return { count, unit }
}

export function normalizeResolution(input: string): Resolution {
  const { count, unit } = parseResolution(input)
  if (unit === "m") return String(count)
  if (unit === "H") return String(count * 60)
  return `${count}${unit}`
}

export function resolutionLabel(resolution: Resolution) {
  const { count, unit } = parseResolution(resolution)
  if (unit === "m") return count % 60 === 0 ? `${count / 60}h` : `${count}m`
  return `${count}${{ S: "s", H: "h", D: "D", W: "W", M: "M" }[unit]}`
}

export function resolutionMs(resolution: Resolution) {
  const { count, unit } = parseResolution(resolution)
  return count * (unit === "M" ? 30 * UNITS.D : UNITS[unit])
}

export function bucketStart(time: number, resolution: Resolution) {
  return parsedBucketStart(time, parseResolution(resolution))
}

function parsedBucketStart(time: number, { count, unit }: ParsedResolution) {
  if (unit === "M") {
    const date = new Date(time)
    const months = date.getUTCFullYear() * 12 + date.getUTCMonth()
    const start = months - months % count
    return Date.UTC(Math.floor(start / 12), start % 12, 1)
  }
  if (unit === "W") {
    const monday = Date.UTC(1970, 0, 5)
    const size = count * UNITS.W
    return monday + Math.floor((time - monday) / size) * size
  }
  const size = count * UNITS[unit]
  return Math.floor(time / size) * size
}

export function resample(bars: readonly Bar[], resolution: Resolution): Bar[] {
  if (bars.length === 0) return []
  const parsed = parseResolution(resolution)
  const out: Bar[] = []
  for (const bar of bars) {
    const time = parsedBucketStart(bar.time, parsed)
    const last = out.at(-1)
    if (last && time < last.time) throw new Error("bars must be sorted by time to resample")
    if (last && last.time === time) {
      last.high = Math.max(last.high, bar.high)
      last.low = Math.min(last.low, bar.low)
      last.close = bar.close
      last.volume = last.volume == null && bar.volume == null ? null : (last.volume ?? 0) + (bar.volume ?? 0)
    } else out.push({ time, open: bar.open, high: bar.high, low: bar.low, close: bar.close, volume: bar.volume })
  }
  return out
}

export const RANGES = [
  { id: "1D", label: "1D", ms: UNITS.D }, { id: "5D", label: "5D", ms: 5 * UNITS.D },
  { id: "1M", label: "1M", ms: 30 * UNITS.D }, { id: "3M", label: "3M", ms: 91 * UNITS.D },
  { id: "6M", label: "6M", ms: 182 * UNITS.D }, { id: "YTD", label: "YTD", ms: null },
  { id: "1Y", label: "1Y", ms: 365 * UNITS.D }, { id: "5Y", label: "5Y", ms: 5 * 365 * UNITS.D },
  { id: "ALL", label: "All", ms: Infinity },
] as const
export type RangeId = typeof RANGES[number]["id"]

export function rangeStart(id: RangeId, latest: number) {
  const range = RANGES.find(item => item.id === id)
  if (!range) throw new Error(`unknown range ${id}; allowed: ${RANGES.map(item => item.id).join(", ")}`)
  if (range.ms === null) return Date.UTC(new Date(latest).getUTCFullYear(), 0, 1)
  return latest - range.ms
}

export function rangeResolution(id: RangeId): Resolution {
  const map: Record<RangeId, Resolution> = { "1D": "1", "5D": "5", "1M": "30", "3M": "60", "6M": "120", YTD: "1D", "1Y": "1D", "5Y": "1W", ALL: "1M" }
  return map[id]
}

export function mergeBar(bars: Bar[], bar: Bar): boolean {
  if (!Number.isFinite(bar.time) || ![bar.open, bar.high, bar.low, bar.close].every(Number.isFinite)) throw new Error("live bar needs finite time and OHLC")
  const last = bars.at(-1)
  if (last && bar.time < last.time) return false
  if (last && bar.time === last.time) bars[bars.length - 1] = bar
  else bars.push(bar)
  return true
}
