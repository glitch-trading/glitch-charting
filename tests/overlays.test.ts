import assert from "node:assert/strict"
import test from "node:test"
import type { Primitive, PrimitiveContext } from "../src/chart.ts"
import type { Bar } from "../src/model.ts"
import {
  addMarks, addPriceLines, addSessionBreaks, addVolumeProfile, addWatermark, averageClose, dayBoundaries, previousDayClose, rangeHighLow,
  volumeProfile, type OverlayHost,
} from "../src/overlays.ts"

const HOUR = 3_600_000
// Hourly bars from 2026-01-05 00:00 UTC for three days.
const T0 = Date.UTC(2026, 0, 5)
const hourly: Bar[] = Array.from({ length: 72 }, (_, i) => {
  const close = 100 + Math.sin(i / 4) * 5
  return { time: T0 + i * HOUR, open: close - (i % 2 ? 1 : -1), high: close + 2, low: close - 2, close, volume: 10 + (i % 5) }
})

function fakeChart() {
  const primitives: Primitive[] = []
  let invalidations = 0
  const chart: OverlayHost & { primitives: Primitive[]; invalidations(): number } = {
    primitives,
    invalidations: () => invalidations,
    addPrimitive(p: Primitive) {
      primitives.push(p)
      return () => { primitives.splice(primitives.indexOf(p), 1) }
    },
    invalidate() { invalidations++ },
  }
  return chart
}

function fakeContext(bars: readonly Bar[] = hourly): PrimitiveContext {
  const ctx = new Proxy({}, {
    get: (_, key) => key === "measureText" ? (text: string) => ({ width: text.length * 6 }) : () => {},
    set: () => true,
  }) as CanvasRenderingContext2D
  const first = bars[0]?.time ?? 0
  return {
    ctx, bars, plotWidth: 800, axisWidth: 72, top: 0, height: 400, from: 0, to: bars.length - 1, barSpacing: 10,
    theme: { background: "#000", text: "#fff", grid: "#111", crosshair: "#888", up: "#0f0", down: "#f00", palette: ["#00f", "#ff0"], font: "sans-serif" },
    x: time => (time - first) / HOUR * 10, y: price => 400 - (price - 90) * 20,
    time: x => first + x / 10 * HOUR, price: y => 90 + (400 - y) / 20,
    axisLabel: () => {}, font: (size = 12, weight = 400) => `${weight} ${size}px sans-serif`,
  }
}

test("dayBoundaries finds each new UTC day among visible bars", () => {
  assert.deepEqual(dayBoundaries(hourly, 0, 71, "UTC"), [24, 48])
  assert.deepEqual(dayBoundaries(hourly, 30, 71, "UTC"), [48])
})

test("dayBoundaries follows the time zone", () => {
  // New York is UTC-5 in January, so its midnights fall at 05:00 UTC.
  assert.deepEqual(dayBoundaries(hourly, 0, 71, "America/New_York"), [5, 29, 53])
})

test("dayBoundaries is empty for daily bars and rejects unknown zones", () => {
  const daily = hourly.map((bar, i) => ({ ...bar, time: T0 + i * 24 * HOUR }))
  assert.deepEqual(dayBoundaries(daily, 0, 71, "UTC"), [])
  assert.throws(() => dayBoundaries(hourly, 0, 71, "Mars/Olympus"), RangeError)
})

test("price level helpers", () => {
  // Last bar is on day 3; the last bar of day 2 is index 47.
  assert.equal(previousDayClose(hourly, "UTC"), hourly[47]!.close)
  assert.equal(previousDayClose(hourly.slice(0, 10), "UTC"), null)
  const slice = hourly.slice(10, 21)
  assert.deepEqual(rangeHighLow(hourly, 10, 20), { high: Math.max(...slice.map(b => b.high)), low: Math.min(...slice.map(b => b.low)) })
  assert.equal(averageClose(hourly, 10, 20), slice.reduce((a, b) => a + b.close, 0) / slice.length)
  assert.equal(rangeHighLow(hourly, 100, 120), null)
  assert.equal(averageClose([], 0, 5), null)
  assert.throws(() => rangeHighLow(hourly, Number.NaN, 5))
})

test("volumeProfile conserves volume, picks the heaviest row and covers the value area", () => {
  const profile = volumeProfile(hourly, 0, 71, 24, 0.7)
  const totals = profile.rows.map(r => r.up + r.down)
  const total = totals.reduce((a, b) => a + b, 0)
  const expected = hourly.reduce((a, b) => a + b.volume!, 0)
  assert.ok(Math.abs(total - expected) < 1e-9)
  assert.equal(profile.rows.length, 24)
  assert.equal(totals[profile.poc], Math.max(...totals))
  assert.ok(profile.valueLow <= profile.poc && profile.poc <= profile.valueHigh)
  const covered = totals.slice(profile.valueLow, profile.valueHigh + 1).reduce((a, b) => a + b, 0)
  assert.ok(covered >= total * 0.7 - 1e-9)
  // Rows tile the full range with no gaps.
  for (let i = 1; i < 24; i++) assert.equal(profile.rows[i]!.low, profile.rows[i - 1]!.high)
})

test("volumeProfile splits up and down volume by bar direction", () => {
  const bars: Bar[] = [
    { time: 0, open: 1, high: 2, low: 0, close: 2, volume: 100 },
    { time: 1, open: 2, high: 2, low: 0, close: 1, volume: 40 },
  ]
  const profile = volumeProfile(bars, 0, 1, 2, 1)
  assert.deepEqual(profile.rows.map(r => [r.up, r.down]), [[50, 20], [50, 20]])
  assert.equal(profile.valueLow, 0)
  assert.equal(profile.valueHigh, 1)
})

test("volumeProfile handles flat bars, null volume and a value area of 1", () => {
  const bars: Bar[] = [
    { time: 0, open: 5, high: 5, low: 5, close: 5, volume: 7 },
    { time: 1, open: 5, high: 6, low: 4, close: 6, volume: null },
  ]
  const profile = volumeProfile(bars, 0, 1, 4, 1)
  assert.equal(profile.rows.reduce((a, r) => a + r.up + r.down, 0), 7)
  const flat = volumeProfile(bars, 0, 0, 3, 0.5)
  assert.equal(flat.rows.reduce((a, r) => a + r.up, 0), 7)
})

test("volumeProfile rejects bad rows, value areas and ranges", () => {
  assert.throws(() => volumeProfile(hourly, 0, 10, 0, 0.7))
  assert.throws(() => volumeProfile(hourly, 0, 10, 2.5, 0.7))
  assert.throws(() => volumeProfile(hourly, 0, 10, 10, 0))
  assert.throws(() => volumeProfile(hourly, 0, 10, 10, 1.01))
  assert.throws(() => volumeProfile(hourly, 0, 10, 10, Number.NaN))
  assert.throws(() => volumeProfile(hourly, 5, 4, 10, 0.7))
  assert.throws(() => volumeProfile(hourly, 0, 72, 10, 0.7))
})

test("each overlay registers a primitive that draws, updates and removes", () => {
  const cases = [
    () => addWatermark(chart, { text: "BTCUSD", subtext: "1h" }),
    () => addSessionBreaks(chart, { timeZone: "America/New_York", style: "dotted" }),
    () => addPriceLines(chart, { previousClose: true, highLow: true, average: true }),
    () => addMarks(chart, { marks: [{ time: T0 + 5 * HOUR, label: "E", text: "Earnings" }], timescaleMarks: [{ time: T0 + 30 * HOUR, label: "D" }] }),
    () => addVolumeProfile(chart, { mode: "visible" }),
    () => addVolumeProfile(chart, { mode: "fixed", from: T0 + 10 * HOUR, to: T0 + 40 * HOUR }),
  ]
  const chart = fakeChart()
  for (const make of cases) {
    const handle = make()
    assert.equal(chart.primitives.length, 1)
    chart.primitives[0]!.draw(fakeContext())
    chart.primitives[0]!.draw(fakeContext([]))
    handle.remove()
    assert.equal(chart.primitives.length, 0)
    assert.throws(() => handle.update({}))
  }
})

test("marks hit-test, hover and click", () => {
  const chart = fakeChart()
  const clicked: string[] = []
  const mark = { time: T0 + 5 * HOUR + 1000, label: "E", text: "Earnings" }
  addMarks(chart, { marks: [mark], onClick: m => clicked.push(m.label) })
  const p = chart.primitives[0]!, c = fakeContext()
  const bar = hourly[5]!
  // Bubble sits above the containing bar's high: radius 7 (spacing 10 clamps up), offset 4 + r.
  const at = { x: c.x(bar.time), y: c.y(bar.high) - 11 }
  const part = p.hit!(at, c)
  assert.equal(part, "mark:0")
  assert.equal(chart.invalidations(), 1)
  p.draw(c)
  p.click!(part!, at, c)
  assert.deepEqual(clicked, ["E"])
  assert.equal(p.hit!({ x: 790, y: 390 }, c), null)
  assert.equal(chart.invalidations(), 2)
})

test("update re-validates and invalidates", () => {
  const chart = fakeChart()
  const handle = addWatermark(chart, { text: "A" })
  handle.update({ opacity: 0.2 })
  assert.equal(chart.invalidations(), 1)
  assert.throws(() => handle.update({ opacity: 2 }))
})

test("guards reject unknown options, enums and non-finite numbers", () => {
  const chart = fakeChart()
  const bad: (() => unknown)[] = [
    () => addWatermark(chart, { text: "" }),
    () => addWatermark(chart, { text: "A", opacity: Number.NaN }),
    () => addWatermark(chart, { text: "A", colour: "red" } as never),
    () => addSessionBreaks(chart, { style: "wavy" } as never),
    () => addSessionBreaks(chart, { timeZone: "Nowhere/Land" }),
    () => addPriceLines(chart, { highLow: "yes" } as never),
    () => addMarks(chart, { marks: [{ time: 0, label: "ABC" }] }),
    () => addMarks(chart, { marks: [{ time: 0, label: "" }] }),
    () => addMarks(chart, { marks: [{ time: Number.POSITIVE_INFINITY, label: "A" }] }),
    () => addMarks(chart, { marks: [{ time: 0, label: "A", position: "left" } as never] }),
    () => addMarks(chart, { marks: [], timescaleMarks: [{ time: 0, label: "A", size: 3 } as never] }),
    () => addVolumeProfile(chart, { mode: "session" } as never),
    () => addVolumeProfile(chart, { mode: "fixed" }),
    () => addVolumeProfile(chart, { mode: "fixed", from: 10, to: 5 }),
    () => addVolumeProfile(chart, { mode: "visible", from: 1 }),
    () => addVolumeProfile(chart, { mode: "visible", rows: 0 }),
    () => addVolumeProfile(chart, { mode: "visible", widthPercent: 0 }),
    () => addVolumeProfile(chart, { mode: "visible", valueArea: 1.5 }),
  ]
  for (const [i, make] of bad.entries()) assert.throws(make, undefined, `case ${i}`)
  assert.equal(chart.primitives.length, 0)
})
