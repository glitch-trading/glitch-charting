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
    // Two-symbol indicators read a second series; a scaled copy of the closes is enough to exercise them.
    const other = definition.needs === "symbol" ? synthetic.map(bar => bar.close * 1.5) : undefined
    const outputs = computeIndicator(definition.id, synthetic, {}, other)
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

test("dema doubles the ema and subtracts its own ema", () => {
  // ema(3) = [-, -, 4, 6, 9]; its ema(3) seeds at index 4 with (4 + 6 + 9) / 3.
  near(output("dema", flat([2, 4, 6, 8, 12]), "dema", { length: 3 }), [null, null, null, null, 2 * 9 - 19 / 3])
})

test("alma weights a gaussian centred at the offset", () => {
  near(output("alma", flat([1, 2, 3]), "alma", { length: 3, offset: 0.5, sigma: 6 }), [null, null, 2])
  // Centre 0.85 * 2 = 1.7, width 3 / 6 = 0.5, so weight i is exp(-(i - 1.7)^2 / 0.5).
  const w = [0, 1, 2].map(i => Math.exp(-((i - 1.7) ** 2) / 0.5))
  near(output("alma", flat([1, 2, 6]), "alma", { length: 3 }), [null, null, (w[0] + 2 * w[1] + 6 * w[2]) / (w[0] + w[1] + w[2])])
})

test("lsma is the regression line's value at the last bar", () => {
  near(output("lsma", flat([1, 2, 3, 4]), "lsma", { length: 3 }), [null, null, 3, 4])
  // Mean 2, slope 0.5 through x = 0..2, evaluated at x = 2.
  near(output("lsma", flat([1, 3, 2]), "lsma", { length: 3 }), [null, null, 2.5])
})

test("ao subtracts the slow midpoint sma from the fast one", () => {
  // Midpoint i: sma(5) = i - 2, sma(34) = i - 16.5.
  const ao = output("ao", flat(Array.from({ length: 40 }, (_, i) => i)), "ao")
  near(ao, ao.map((_, i) => i < 33 ? null : 14.5))
})

test("chop compares summed true range with the window's range on a log scale", () => {
  const bars = [bar(0, 10, 8, 9), bar(hour, 11, 9, 10)]
  near(output("chop", bars, "chop", { length: 2 }), [null, 100 * Math.log10(4 / 3) / Math.log10(2)])
})

test("bop is the body over the range and zero on a flat bar", () => {
  const bars: Bar[] = [{ time: 0, open: 9, high: 10, low: 8, close: 9.5, volume: 1 }, bar(hour, 5, 5, 5)]
  near(output("bop", bars, "bop", { length: 1 }), [0.25, 0])
})

test("adl accumulates close-location volume", () => {
  const bars = [bar(0, 10, 8, 10, 2), bar(hour, 10, 8, 8, 3), bar(2 * hour, 7, 7, 7, 5)]
  near(output("adl", bars, "adl"), [2, -1, -1])
})

test("pivots use the previous UTC day and reset at each day", () => {
  const day = 24 * hour
  const bars = [bar(0, 12, 8, 10), bar(hour, 14, 9, 11), bar(day, 20, 18, 19), bar(day + hour, 21, 17, 18), bar(2 * day, 30, 30, 30)]
  // Day 0: H 14, L 8, C 11, P 11. Day 1: H 21, L 17, C 18, P 56 / 3.
  const p1 = 56 / 3
  near(output("pivots", bars, "p"), [null, null, 11, 11, p1])
  near(output("pivots", bars, "r1"), [null, null, 14, 14, 2 * p1 - 17])
  near(output("pivots", bars, "s1"), [null, null, 8, 8, 2 * p1 - 21])
  near(output("pivots", bars, "r2"), [null, null, 17, 17, p1 + 4])
  near(output("pivots", bars, "s2"), [null, null, 5, 5, p1 - 4])
})

test("zigzag interpolates between confirmed swings and leaves the unconfirmed leg null", () => {
  // Swings at 100 (low), 111 (high), 95 (low); the rise to 120 is not confirmed by a 10% pullback.
  const bars = flat([100, 105, 111, 99, 95, 104, 120, 115])
  near(output("zigzag", bars, "zigzag", { deviation: 10 }), [100, 105.5, 111, 103, 95, null, null, null])
})

test("fractals sit on the fractal bar and need two confirming bars", () => {
  const bars = [1, 2, 5, 2, 1, 3, 4].map((high, i) => bar(i * hour, high, high - 1, high - 0.5))
  near(output("fractals", bars, "up"), [null, null, 5, null, null, null, null])
  near(output("fractals", bars, "down"), [null, null, null, null, 0, null, null])
  const unconfirmed = [1, 2, 5, 2].map((high, i) => bar(i * hour, high, high - 1, high - 0.5))
  near(output("fractals", unconfirmed, "up"), [null, null, null, null])
})

test("registerIndicator adds a custom study and rejects clashes and bad definitions", async () => {
  const { registerIndicator, computeIndicator: compute, indicator: lookup } = await import("../src/indicators.ts")
  const custom = {
    id: "double_close", name: "Double close", pane: "own" as const,
    params: [{ key: "factor", label: "Factor", default: 2, min: 1, max: 10, step: 1 }],
    compute: (bars: { close: number }[], params: Record<string, number>) =>
      [{ key: "value", label: "Value", kind: "line" as const, values: bars.map(bar => bar.close * params.factor!) }],
  }
  registerIndicator(custom)
  assert.equal(lookup("double_close"), custom)
  assert.deepEqual(compute("double_close", [{ time: 0, open: 1, high: 1, low: 1, close: 3, volume: null }])[0]!.values, [6])
  assert.throws(() => registerIndicator(custom))
  assert.throws(() => registerIndicator({ ...custom, id: "Bad Id" }))
  assert.throws(() => registerIndicator({ ...custom, id: "bad_param", params: [{ ...custom.params[0]!, default: 99 }] }))
})

const added = [
  "avgprice", "medprice", "typprice", "macross", "emacross", "maemacross", "madouble", "matriple", "mamultiple", "guppy",
  "hamming", "machannel", "lrslope", "stderr", "stderrbands", "ppo", "relvolatility", "trendstrength", "chaikinvol",
  "chandekroll", "chopzone", "asi", "majority", "volohlc", "volzerotrend", "dmi", "netvolume", "hilo52",
]

test("added indicators return one finite-or-null value per bar and produce values after warm-up", () => {
  for (const id of added) {
    for (const o of computeIndicator(id, synthetic)) {
      assert.equal(o.values.length, synthetic.length, `${id}.${o.key}`)
      assert.ok(o.values.every(v => v === null || Number.isFinite(v)), `${id}.${o.key} finite or null`)
      assert.ok(o.values.some(v => v !== null), `${id}.${o.key} has values`)
    }
  }
})

test("hamming weights the window by a raised cosine", () => {
  // n = 3 gives weights 0.08, 1, 0.08.
  near(output("hamming", flat([1, 2, 6]), "hamming", { length: 3 }), [null, null, (0.08 + 2 + 6 * 0.08) / 1.16])
})

test("regression slope, standard error and trend strength fit a line against bar position", () => {
  const line = flat([1, 2, 3, 4])
  near(output("lrslope", line, "lrslope", { length: 3 }), [null, null, 1, 1])
  near(output("stderr", line, "stderr", { length: 3 }), [null, null, 0, 0])
  near(output("trendstrength", line, "trendstrength", { length: 3 }), [null, null, 1, 1])
  // [1, 3, 2]: slope 0.5, fitted 1.5, 2, 2.5, residuals -0.5, 1, -0.5, so sqrt(1.5 / 1).
  near(output("stderr", flat([1, 3, 2]), "stderr", { length: 3 }), [null, null, Math.sqrt(1.5)])
})

test("ppo is the fast-slow ema gap as a percent of the slow ema", () => {
  const close = synthetic.map(b => b.close)
  const fast = ema(close, 12)
  const slow = ema(close, 26)
  near(output("ppo", synthetic, "ppo"), fast.map((f, i) => f == null || slow[i] == null ? null : 100 * (f - slow[i]!) / slow[i]!))
})

test("garman-klass volatility is zero on a constant series", () => {
  const values = output("volohlc", flat(Array.from({ length: 20 }, () => 50)), "volohlc")
  near(values, values.map((_, i) => i < 9 ? null : 0))
})

test("net volume signs volume by the close against the previous close", () => {
  const bars = [bar(0, 10, 10, 10, 5), bar(hour, 11, 11, 11, 2), bar(2 * hour, 9, 9, 9, 3), bar(3 * hour, 9, 9, 9, 4)]
  near(output("netvolume", bars, "netvolume"), [null, 2, -3, 0])
})

test("accumulative swing index picks the range term from the largest move", () => {
  const bars: Bar[] = [{ time: 0, open: 10, high: 11, low: 9, close: 10, volume: 1 }, { time: hour, open: 11, high: 12.5, low: 10.5, close: 12, volume: 1 }]
  // |H - Cp| = 2.5 is largest, so R = 2.5 - 0.5 * 0.5 + 0 = 2.25; K = 2.5; move = 2 + 0.5 = 2.5.
  near(output("asi", bars, "asi", { limit: 1 }), [null, 50 * 2.5 / 2.25 * 2.5])
})

test("majority rule is the percent of up closes in the window", () => {
  near(output("majority", flat([1, 2, 1, 2, 3]), "majority", { length: 2 }), [null, null, 50, 50, 100])
})

test("two-symbol indicators line up with the second series and refuse to run without it", () => {
  const bars = [1, 2, 3, 4, 5].map((close, i) => ({ time: i, open: close, high: close, low: close, close, volume: null }))
  const twice = bars.map(bar => bar.close * 2)
  assert.deepEqual(computeIndicator("ratio", bars, {}, twice)[0]!.values, [0.5, 0.5, 0.5, 0.5, 0.5])
  assert.deepEqual(computeIndicator("spread", bars, {}, [null, ...twice.slice(1)])[0]!.values[0], null)
  const corr = computeIndicator("correlation", bars, { length: 3 }, twice)[0]!.values
  assert.ok(Math.abs(corr[4]! - 1) < 1e-9)
  assert.throws(() => computeIndicator("ratio", bars), /needs a second symbol/)
  assert.throws(() => computeIndicator("ratio", bars, {}, [1]), /1 values for 5 bars/)
})
