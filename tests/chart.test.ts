import assert from "node:assert/strict"
import test from "node:test"
import { brickSize, CHART_STYLES, clock, closeAt, DEFAULT_STATE, duration, parseState, transform } from "../src/chart.ts"
import type { Bar } from "../src/model.ts"

const bars: Bar[] = Array.from({ length: 200 }, (_, i) => {
  const close = 100 + Math.sin(i / 5) * 10 + i * 0.1
  return { time: i * 60_000, open: close - 0.5, high: close + 1, low: close - 1, close, volume: 10 }
})

test("every chart style transforms bars into a time-ordered series", () => {
  for (const { style } of CHART_STYLES) {
    const out = transform(bars, style)
    assert.ok(out.length > 0, style)
    for (let i = 1; i < out.length; i++) assert.ok(out[i]!.time >= out[i - 1]!.time, `${style} goes back in time at ${i}`)
  }
})

test("brick size is a round number near twice the average move", () => {
  const size = brickSize(bars)
  assert.ok(size > 0)
  assert.equal(Number(size.toPrecision(1)), size)
})

test("parseState accepts a saved layout and rejects unknown fields, styles, modes and indicators", () => {
  const saved = { ...DEFAULT_STATE, indicators: [{ uid: "a", id: "rsi", params: { length: 14 }, visible: true }] }
  assert.deepEqual(parseState(JSON.parse(JSON.stringify(saved))), saved)
  assert.throws(() => parseState({ ...DEFAULT_STATE, colour: "red" }))
  assert.throws(() => parseState({ ...DEFAULT_STATE, style: "sparkles" }))
  assert.throws(() => parseState({ ...DEFAULT_STATE, priceMode: "sqrt" }))
  assert.throws(() => parseState({ ...DEFAULT_STATE, indicators: [{ uid: "a", id: "nope", params: {}, visible: true }] }))
  assert.throws(() => parseState({ ...DEFAULT_STATE, indicators: [{ uid: "a", id: "rsi", params: { length: -1 }, visible: true }] }))
  assert.throws(() => parseState("layout"))
})

test("duration formats days, hours and minutes", () => {
  assert.equal(duration(90_000_000 + 5 * 60_000), "1d 1h 5m")
  assert.equal(duration(0), "0m")
})

test("closeAt aligns a sparser compare series to the latest close at or before a time", () => {
  const sparse = [{ time: 10, open: 1, high: 1, low: 1, close: 5, volume: null }, { time: 30, open: 1, high: 1, low: 1, close: 7, volume: null }]
  assert.equal(closeAt(sparse, 5), null)
  assert.equal(closeAt(sparse, 10), 5)
  assert.equal(closeAt(sparse, 29), 5)
  assert.equal(closeAt(sparse, 99), 7)
})

test("clock formats a bar-close countdown and rejects negative input", () => {
  assert.equal(clock(65_000), "01:05")
  assert.equal(clock(3_725_000), "1:02:05")
  assert.equal(clock(90_000_000), "1d 01:00")
  assert.throws(() => clock(-1), /non-negative/)
})

test("indicator instances accept a source, pane and plot styles and reject anything else", () => {
  const base = { uid: "a", id: "sma", params: {}, visible: true }
  const state = parseState({ ...DEFAULT_STATE, indicators: [{ ...base, source: "hl2", pane: "own", plots: { sma: { color: "red", width: 2, hidden: false } } }] })
  assert.equal(state.indicators[0]!.source, "hl2")
  assert.throws(() => parseState({ ...DEFAULT_STATE, indicators: [{ ...base, source: "vwap" }] }), /unknown source/)
  assert.throws(() => parseState({ ...DEFAULT_STATE, indicators: [{ ...base, pane: "left" }] }), /unknown pane/)
  assert.throws(() => parseState({ ...DEFAULT_STATE, indicators: [{ ...base, plots: { sma: { width: 9 } } }] }), /width/)
  assert.throws(() => parseState({ ...DEFAULT_STATE, indicators: [{ ...base, colour: "red" }] }), /unknown indicator fields/)
  assert.throws(() => parseState({ ...DEFAULT_STATE, magnetMode: "medium" }), /magnet mode/)
})

test("saved two-symbol indicators must name their symbol, and others must not", () => {
  const base = { uid: "a", params: {}, visible: true }
  assert.equal(parseState({ ...DEFAULT_STATE, indicators: [{ ...base, id: "ratio", symbol: "ETH" }] }).indicators[0]!.symbol, "ETH")
  assert.throws(() => parseState({ ...DEFAULT_STATE, indicators: [{ ...base, id: "ratio" }] }), /needs symbol/)
  assert.throws(() => parseState({ ...DEFAULT_STATE, indicators: [{ ...base, id: "sma", symbol: "ETH" }] }), /takes no symbol/)
})
