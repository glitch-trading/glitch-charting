import assert from "node:assert/strict"
import test from "node:test"
import { bucketStart, normalizeResolution, rangeStart, resample, resolutionLabel, resolutionMs } from "../src/intervals.ts"
import type { Bar } from "../src/model.ts"

test("timeframe shorthand normalises to stable ids", () => {
  assert.equal(normalizeResolution("15"), "15")
  assert.equal(normalizeResolution("4h"), "240")
  assert.equal(normalizeResolution("D"), "1D")
  assert.equal(normalizeResolution("1M"), "1M")
  assert.equal(normalizeResolution("5m"), "5")
  assert.equal(resolutionLabel("240"), "4h")
  assert.equal(resolutionMs("1W"), 604_800_000)
})

test("timeframe shorthand rejects nonsense", () => {
  for (const bad of ["", "0", "abc", "4x", "-5"]) assert.throws(() => normalizeResolution(bad), /invalid timeframe/)
})

test("bucketStart rejects invalid timeframes and accepts the maximum count", () => {
  assert.throws(() => bucketStart(0, "x"), /invalid timeframe/)
  assert.equal(bucketStart(100_000_001, "100000S"), 100_000_000)
  assert.throws(() => bucketStart(0, "100001S"), /invalid timeframe/)
})

test("weeks start on Monday and months on the 1st, in UTC", () => {
  const wednesday = Date.UTC(2026, 11, 9, 15)
  assert.equal(bucketStart(wednesday, "1W"), Date.UTC(2026, 11, 7))
  assert.equal(bucketStart(wednesday, "1M"), Date.UTC(2026, 11, 1))
  assert.equal(bucketStart(wednesday, "3M"), Date.UTC(2026, 9, 1))
})

test("resample folds OHLCV into the coarser bucket", () => {
  const minute = 60_000, start = Date.UTC(2026, 0, 1)
  const bars: Bar[] = [
    { time: start, open: 10, high: 12, low: 9, close: 11, volume: 5 },
    { time: start + minute, open: 11, high: 15, low: 10, close: 14, volume: null },
    { time: start + 5 * minute, open: 14, high: 14, low: 8, close: 9, volume: 2 },
  ]
  assert.deepEqual(resample(bars, "5"), [
    { time: start, open: 10, high: 15, low: 9, close: 14, volume: 5 },
    { time: start + 5 * minute, open: 14, high: 14, low: 8, close: 9, volume: 2 },
  ])
  assert.throws(() => resample([bars[2]!, bars[0]!], "5"), /sorted/)
})

test("resample validates the timeframe only when there are bars", () => {
  const bar: Bar = { time: Date.UTC(2026, 11, 9), open: 10, high: 12, low: 9, close: 11, volume: null }
  const empty: Bar[] = []
  const result = resample(empty, "invalid")
  assert.deepEqual(result, [])
  assert.notEqual(result, empty)
  assert.throws(() => resample([bar], "invalid"), /invalid timeframe/)
  assert.deepEqual(resample([bar], "1W"), [{ ...bar, time: Date.UTC(2026, 11, 7) }])
  assert.deepEqual(resample([bar], "3M"), [{ ...bar, time: Date.UTC(2026, 9, 1) }])
})

test("YTD starts on January 1st and unknown ranges are rejected", () => {
  assert.equal(rangeStart("YTD", Date.UTC(2026, 6, 4)), Date.UTC(2026, 0, 1))
  assert.throws(() => rangeStart("2Q" as never, 0), /unknown range/)
})

test("live updates replace the forming bar, append new ones and drop stale ones", async () => {
  const { mergeBar } = await import("../src/intervals.ts")
  const bar = (time: number, close: number): Bar => ({ time, open: 1, high: 2, low: 0, close, volume: 1 })
  const bars = [bar(0, 1), bar(60, 1)]
  assert.equal(mergeBar(bars, bar(60, 5)), true)
  assert.equal(mergeBar(bars, bar(120, 6)), true)
  assert.equal(mergeBar(bars, bar(0, 9)), false)
  assert.deepEqual(bars.map(item => item.close), [1, 5, 6])
  assert.throws(() => mergeBar(bars, bar(Number.NaN, 1)), /finite/)
})
