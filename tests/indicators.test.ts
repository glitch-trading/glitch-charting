import assert from "node:assert/strict"
import test from "node:test"
import { computeIndicator, ema, indicator, indicators, sma } from "../src/indicators.ts"
import type { Bar, Values } from "../src/model.ts"

const hour = 3_600_000
const bar = (time: number, high: number, low: number, close: number, volume: number | null = 1): Bar =>
  ({ time, open: close, high, low, close, volume })
const flat = (closes: number[]) => closes.map((close, i) => bar(i * hour, close, close, close))
const synthetic: Bar[] = Array.from({ length: 300 }, (_, i) => {
  const close = 100 + 10 * Math.sin(i / 9) + i * 0.1
  return bar(i * hour, close + 1 + (i % 3), close - 1 - (i % 2), close, i % 17 === 0 ? null : 50 + (i % 11))
})
const near = (actual: Values, expected: Values) => {
  assert.equal(actual.length, expected.length)
  actual.forEach((value, i) => {
    const want = expected[i]
    if (want == null || value == null) assert.equal(value, want, `index ${i}`)
    else assert.ok(Math.abs(value - want) < 1e-9, `index ${i}: ${value} != ${want}`)
  })
}
const output = (id: string, bars: Bar[], key: string, params?: Record<string, number>) => {
  const found = computeIndicator(id, bars, params).find(o => o.key === key)
  assert.ok(found, `${id} has no output ${key}`)
  return found.values
}

test("sma averages full windows and nulls windows containing null", () => {
  near(sma([1, 2, 3, 4, 5], 3), [null, null, 2, 3, 4])
  near(sma([1, null, 3, 4, 5], 2), [null, null, null, 3.5, 4.5])
})

test("ema seeds with the first window's sma and reseeds after a null", () => {
  near(ema([2, 4, 6, 8, 12], 3), [null, null, 4, 6, 9])
  near(ema([1, 2, null, 4, 6, 8], 2), [null, 1.5, null, null, 5, 7])
})

test("rsi uses Wilder smoothing", () => {
  near(output("rsi", flat([1, 2, 1, 2, 3]), "rsi", { length: 2 }), [null, null, 50, 75, 87.5])
})

test("macd signal starts one signal window after the macd line", () => {
  const outputs = computeIndicator("macd", synthetic.slice(0, 60))
  const [macd, signal, histogram] = ["macd", "signal", "histogram"].map(key => outputs.find(o => o.key === key)!.values)
  assert.equal(macd.findIndex(v => v != null), 25)
  assert.equal(signal.findIndex(v => v != null), 33)
  histogram.forEach((h, i) => assert.equal(h, macd[i] == null || signal[i] == null ? null : macd[i]! - signal[i]!))
})

test("bollinger bands use population deviation", () => {
  const sd = Math.sqrt(2 / 3)
  const bars = flat([1, 2, 3, 4])
  near(output("bb", bars, "basis", { length: 3, mult: 2 }), [null, null, 2, 3])
  near(output("bb", bars, "upper", { length: 3, mult: 2 }), [null, null, 2 + 2 * sd, 3 + 2 * sd])
  near(output("bb", bars, "lower", { length: 3, mult: 2 }), [null, null, 2 - 2 * sd, 3 - 2 * sd])
})

test("atr smooths true range including gaps from the previous close", () => {
  const bars = [bar(0, 10, 8, 9), bar(hour, 11, 9, 10), bar(2 * hour, 15, 12, 14)]
  near(output("atr", bars, "atr", { length: 2 }), [null, 2, 3.5])
})

test("vwap resets at each UTC day and is null without volume", () => {
  const day = 24 * hour
  const bars = [bar(0, 10, 10, 10, 1), bar(hour, 20, 20, 20, 3), bar(day, 30, 30, 30, 2), bar(2 * day, 40, 40, 40, null)]
  near(output("vwap", bars, "vwap"), [10, 17.5, 30, null])
})

test("psar trails below a rising market and flips above after a collapse", () => {
  const rising = [10, 11, 12, 13, 14, 15].map((c, i) => bar(i * hour, c + 0.5, c - 0.5, c))
  const bars = [...rising, bar(6 * hour, 9, 5, 6), bar(7 * hour, 7, 4, 5)]
  const sar = output("psar", bars, "psar")
  assert.equal(sar[0], null)
  for (let i = 1; i < 6; i++) assert.ok(sar[i]! < bars[i].low, `index ${i} below low`)
  for (let i = 6; i < 8; i++) assert.ok(sar[i]! > bars[i].high, `index ${i} above high`)
})

test("ichimoku displaces spans forward and the lagging span back within the same length", () => {
  const d = 26
  const outputs = computeIndicator("ichimoku", synthetic)
  const values = (key: string) => outputs.find(o => o.key === key)!.values
  const [conversion, base, spanA, lagging] = ["conversion", "base", "spanA", "lagging"].map(values)
  for (const o of outputs) assert.equal(o.values.length, synthetic.length)
  assert.ok(lagging.slice(-d).every(v => v === null))
  assert.equal(lagging[0], synthetic[d].close)
  assert.ok(spanA.slice(0, d).every(v => v === null))
  for (let i = 60; i < synthetic.length - d; i++) assert.equal(spanA[i + d], (conversion[i]! + base[i]!) / 2)
})

test("every indicator returns one value per bar for each output", () => {
  for (const definition of indicators) {
    const outputs = computeIndicator(definition.id, synthetic)
    assert.ok(outputs.length > 0, definition.id)
    for (const o of outputs) assert.equal(o.values.length, synthetic.length, `${definition.id}.${o.key}`)
  }
})

test("rejects unknown ids, unknown params and invalid param values", () => {
  assert.throws(() => indicator("nope"), Error)
  assert.throws(() => computeIndicator("nope", synthetic), Error)
  assert.throws(() => computeIndicator("sma", synthetic, { lenght: 5 }), Error)
  assert.throws(() => computeIndicator("sma", synthetic, { length: 0 }), Error)
  assert.throws(() => computeIndicator("sma", synthetic, { length: Number.NaN }), Error)
  assert.throws(() => computeIndicator("sma", synthetic, { length: 1.5 }), Error)
})

test("rejects bars out of time order and non-positive building-block lengths", () => {
  assert.throws(() => computeIndicator("sma", [synthetic[1], synthetic[0]]), Error)
  assert.throws(() => sma([1, 2, 3], 0), Error)
})
