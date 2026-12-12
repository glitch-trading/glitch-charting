import assert from "node:assert/strict"
import test from "node:test"
import type { Bar } from "../src/model.ts"
import { heikinAshi, kagi, lineBreak, pointAndFigure, rangeBars, renko } from "../src/transforms.ts"

const closes = (...values: number[]): Bar[] =>
  values.map((close, time) => ({ time, open: close, high: close, low: close, close, volume: 1 }))
// [time, open, close, volume] per brick; high/low follow from open/close.
const shape = (bars: Bar[]) => bars.map((b) => {
  assert.equal(b.high, Math.max(b.open, b.close))
  assert.equal(b.low, Math.min(b.open, b.close))
  return [b.time, b.open, b.close, b.volume]
})

test("heikinAshi seeds the first open from the bar and chains the rest", () => {
  const bars: Bar[] = [
    { time: 0, open: 10, high: 14, low: 9, close: 11, volume: 5 },
    { time: 1, open: 11, high: 13, low: 10, close: 12, volume: null },
  ]
  assert.deepEqual(heikinAshi(bars), [
    { time: 0, open: 10.5, high: 14, low: 9, close: 11, volume: 5 },
    { time: 1, open: 10.75, high: 13, low: 10, close: 11.5, volume: null },
  ])
})

test("renko reverses only after two boxes", () => {
  assert.deepEqual(shape(renko(closes(10, 13, 12, 11), { boxSize: 1 })), [
    [1, 10, 11, 2], [1, 11, 12, 0], [1, 12, 13, 0], [3, 12, 11, 2],
  ])
})

test("renko atrLength derives the box from Wilder ATR", () => {
  const bars = closes(10, 13, 12, 11).map((b) => ({ ...b, high: b.close + 1, low: b.close - 1 }))
  // True ranges 2, 4, 2, 2 -> seed (2 + 4) / 2 = 3, then (3 + 2) / 2 = 2.5, then (2.5 + 2) / 2 = 2.25.
  assert.deepEqual(renko(bars, { atrLength: 2 }), renko(bars, { boxSize: 2.25 }))
})

test("lineBreak reverses only past the last three lines, from the last line's open", () => {
  assert.deepEqual(shape(lineBreak(closes(10, 11, 12, 13, 10.5, 9.5))), [
    [1, 10, 11, 2], [2, 11, 12, 1], [3, 12, 13, 1], [5, 12, 9.5, 2],
  ])
})

test("kagi reverses on a fixed amount and keeps the live line", () => {
  assert.deepEqual(shape(kagi(closes(10, 11, 13, 12, 10.5, 12, 13.5), { reversal: 2 })), [
    [2, 10, 13, 4], [4, 13, 10.5, 2], [6, 10.5, 13.5, 1],
  ])
})

test("kagi reversalPct is a percent of the extreme", () => {
  assert.deepEqual(shape(kagi(closes(100, 111, 100, 99), { reversalPct: 10 })), [[1, 100, 111, 3], [3, 111, 99, 1]])
})

test("pointAndFigure builds an X column then an O column on a 3-box reversal", () => {
  assert.deepEqual(shape(pointAndFigure(closes(10, 11, 13, 12, 11, 10, 9), { boxSize: 1 })), [
    [2, 10, 13, 5], [6, 12, 9, 2],
  ])
})

test("rangeBars split a jump into full ranges", () => {
  assert.deepEqual(rangeBars(closes(10, 12.5), 1).map((b) => [b.time, b.open, b.high, b.low, b.close]), [
    [1, 10, 11, 10, 11], [1, 11, 12, 11, 12], [1, 12, 12.5, 12, 12.5],
  ])
})

test("empty input returns []", () => {
  assert.deepEqual(heikinAshi([]), [])
  assert.deepEqual(renko([], { boxSize: 1 }), [])
  assert.deepEqual(renko([], { atrLength: 14 }), [])
  assert.deepEqual(lineBreak([]), [])
  assert.deepEqual(kagi([], { reversal: 1 }), [])
  assert.deepEqual(pointAndFigure([], { boxSize: 1 }), [])
  assert.deepEqual(rangeBars([], 1), [])
})

test("guards reject non-positive, non-finite and fractional counts", () => {
  const bars = closes(1, 2)
  for (const bad of [0, -1, Number.NaN, Infinity]) {
    assert.throws(() => renko(bars, { boxSize: bad }), /boxSize/)
    assert.throws(() => renko(bars, { atrLength: bad }), /atrLength/)
    assert.throws(() => lineBreak(bars, bad), /lines/)
    assert.throws(() => kagi(bars, { reversal: bad }), /reversal/)
    assert.throws(() => kagi(bars, { reversalPct: bad }), /reversalPct/)
    assert.throws(() => pointAndFigure(bars, { boxSize: bad }), /boxSize/)
    assert.throws(() => pointAndFigure(bars, { boxSize: 1, reversal: bad }), /reversal/)
    assert.throws(() => rangeBars(bars, bad), /range/)
  }
  assert.throws(() => lineBreak(bars, 2.5), /integer/)
  assert.throws(() => renko(bars, { atrLength: 1.5 }), /integer/)
  assert.throws(() => pointAndFigure(bars, { boxSize: 1, reversal: 1.5 }), /integer/)
})

test("guards reject unknown option shapes and unusable ATR", () => {
  assert.throws(() => renko(closes(1), {} as { boxSize: number }), /boxSize/)
  assert.throws(() => kagi(closes(1), {} as { reversal: number }), /reversal/)
  assert.throws(() => renko(closes(1, 2), { atrLength: 3 }), /at least 3 bars/)
  assert.throws(() => renko(closes(1, 1), { atrLength: 1 }), /ATR-derived/)
})
