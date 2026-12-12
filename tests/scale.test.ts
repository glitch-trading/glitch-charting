import assert from "node:assert/strict"
import test from "node:test"
import type { Bar } from "../src/model.ts"
import {
  autoscale, barStep, clampView, indexToTime, indexToX, priceTicks, priceToY, timeTicks, timeToIndex, xToIndex, yToPrice, zoomTime,
  formatPrice, formatTime, setLocale,
} from "../src/scale.ts"

const bar = (time: number, close = 100): Bar => ({ time, open: close, high: close, low: close, close, volume: null })
const HOUR = 3_600_000
const hourly = Array.from({ length: 48 }, (_, i) => bar(Date.UTC(2026, 0, 1) + i * HOUR, 100 + i))

test("index and pixel mapping round-trip, and zoom keeps the anchored bar under the pointer", () => {
  const view = { right: 100, spacing: 10 }
  assert.equal(indexToX(view, 500, 100), 500)
  assert.equal(xToIndex(view, 500, indexToX(view, 500, 73.5)), 73.5)
  const zoomed = zoomTime(view, 500, 2, 250)
  assert.equal(zoomed.spacing, 20)
  assert.equal(xToIndex(zoomed, 500, 250), xToIndex(view, 500, 250))
  assert.throws(() => zoomTime(view, 500, 0))
  assert.throws(() => zoomTime(view, 500, Number.NaN))
})

test("clampView keeps some data on screen when panned far away", () => {
  assert.equal(clampView({ right: -500, spacing: 10 }, 500, 100).right, 2)
  assert.equal(clampView({ right: 5000, spacing: 10 }, 500, 100).right, 99 + 50 - 3)
})

test("time and index convert both ways, extrapolating past the data with the bar step", () => {
  const step = barStep(hourly)
  assert.equal(step, HOUR)
  assert.equal(timeToIndex(hourly, hourly[10]!.time + HOUR / 2, step), 10.5)
  assert.equal(timeToIndex(hourly, hourly[47]!.time + 3 * HOUR, step), 50)
  assert.equal(indexToTime(hourly, 50, step), hourly[47]!.time + 3 * HOUR)
  assert.equal(indexToTime(hourly, 10.5, step), hourly[10]!.time + HOUR / 2)
})

test("log scale maps prices proportionally and round-trips", () => {
  const view = { min: 10, max: 1000, mode: "log" as const, base: 10 }
  assert.ok(Math.abs(priceToY(view, 0, 200, 100) - 100) < 1e-9)
  assert.ok(Math.abs(yToPrice(view, 0, 200, 100) - 100) < 1e-9)
})

test("autoscale pads by margins, widens flat ranges, and falls back to linear for non-positive log ranges", () => {
  const view = autoscale(100, 200, "linear", 100, { top: 0.1, bottom: 0.1 })
  assert.ok(Math.abs(view.min - 87.5) < 1e-9 && Math.abs(view.max - 212.5) < 1e-9)
  const flat = autoscale(5, 5, "linear", 5)
  assert.ok(flat.min < 5 && flat.max > 5)
  assert.equal(autoscale(-1, 10, "log", 1).mode, "linear")
})

test("percent mode ticks are round percentages of the base price", () => {
  const ticks = priceTicks({ min: 90, max: 110, mode: "percent", base: 100 }, 200)
  assert.ok(ticks.length >= 3)
  for (const tick of ticks) assert.ok(Math.abs(tick.price - 100 * (1 + tick.label / 100)) < 1e-9)
  assert.ok(ticks.some(tick => tick.label === 0))
})

test("time ticks mark day changes on hourly bars", () => {
  const ticks = timeTicks(hourly, 0, 47, 10, "UTC")
  const midnight = ticks.find(tick => tick.index === 24)
  assert.ok(midnight, "expected a tick at the day boundary")
  assert.equal(midnight.major, true)
})

test("the UTC axis matches the equivalent named time zone across a year boundary", () => {
  const candles = Array.from({ length: 2_000 }, (_, i) => bar(Date.UTC(2025, 11, 28, 19, 30) + i * HOUR))
  const ticks = timeTicks(candles, 0, 1_999, 0.25, "UTC")
  assert.ok(ticks.some(tick => tick.major))
  assert.deepEqual(ticks, timeTicks(candles, 0, 1_999, 0.25, "Etc/UTC"))
})

test("setLocale switches number and month formatting and rejects malformed tags", () => {
  try {
    setLocale("de-DE")
    assert.equal(formatPrice(1234.5, 2), "1.234,50")
    assert.match(formatTime(Date.UTC(2026, 2, 5), "UTC", false), /Mär/)
    assert.throws(() => setLocale("not a locale!"), RangeError)
  } finally { setLocale("en-US") }
})
