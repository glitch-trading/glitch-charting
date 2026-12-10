import assert from "node:assert/strict"
import test from "node:test"
import { limitPlot, rollingAverage, type Candle } from "../src/model.ts"

const candle = (open_time_ms: number, close: number): Candle =>
  ({ source_time_ms: open_time_ms, open_time_ms, open: close, high: close, low: close, close, volume: null })

test("rolling average skips windows with a missing interval", () => {
  const candles = [candle(0, 1), candle(300, 2), candle(900, 3), candle(1200, 4)]
  assert.deepEqual(rollingAverage(candles, 2, 300), [null, 1.5, null, 3.5])
})

test("limitPlot keeps extrema and gaps per bucket", () => {
  assert.deepEqual(limitPlot([[0, 1], [1, 9], [2, 3], null, [4, 8], [5, 1]], 2), [[0, 1], [1, 9], null, [4, 8], [5, 1]])
})
