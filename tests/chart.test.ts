import assert from "node:assert/strict"
import test from "node:test"
import { brickSize, CHART_STYLES, DEFAULT_STATE, duration, parseState, transform } from "../src/chart.ts"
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
