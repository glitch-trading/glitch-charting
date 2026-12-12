import assert from "node:assert/strict"
import test from "node:test"
import { candleBars, limitPlot, rollingAverage, type Candle } from "../src/model.ts"

const candle = (open_time_ms: number, close: number): Candle =>
  ({ source_time_ms: open_time_ms, open_time_ms, open: close, high: close, low: close, close, volume: null })

test("rolling average skips windows with a missing interval", () => {
  const candles = [candle(0, 1), candle(300, 2), candle(900, 3), candle(1200, 4)]
  assert.deepEqual(rollingAverage(candles, 2, 300), [null, 1.5, null, 3.5])
})

test("limitPlot keeps extrema and gaps per bucket", () => {
  assert.deepEqual(limitPlot([[0, 1], [1, 9], [2, 3], null, [4, 8], [5, 1]], 2), [[0, 1], [1, 9], null, [4, 8], [5, 1]])
})

test("candleBars rejects descending open times", () => {
  assert.throws(() => candleBars([candle(2, 1), candle(1, 1)]), RangeError)
})

test("candleBars rejects duplicate open times", () => {
  assert.throws(() => candleBars([candle(1, 1), candle(1, 2)]), RangeError)
})

test("candleBars rejects non-finite prices", () => {
  assert.throws(() => candleBars([{ ...candle(1, 1), high: Infinity }]), RangeError)
})

test("candleBars rejects negative volume", () => {
  assert.throws(() => candleBars([{ ...candle(1, 1), volume: -1 }]), RangeError)
})

test("candleBars rejects invalid candles outside the retained range", () => {
  const candles = Array.from({ length: 2001 }, (_, index) => candle(index, 1))
  candles[0] = { ...candle(0, 1), volume: -1 }
  assert.throws(() => candleBars(candles), RangeError)
})

test("candleBars rejects a non-finite open time", () => {
  assert.throws(() => candleBars([candle(NaN, 1)]), RangeError)
})

test("candleBars rejects infinite volume", () => {
  assert.throws(() => candleBars([{ ...candle(1, 1), volume: Infinity }]), RangeError)
})

test("candleBars retains the latest 2,000 candles with optional volume", () => {
  const candles = Array.from({ length: 2001 }, (_, index) => candle(index, 1))
  candles[2000] = { ...candle(2000, 2), volume: 0 }
  assert.deepEqual(candleBars(candles), candles.slice(1).map(({ open_time_ms, open, high, low, close, volume }) => ({
    time: open_time_ms, open, high, low, close, volume,
  })))
})
