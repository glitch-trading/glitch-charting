import assert from "node:assert/strict"
import test from "node:test"
import { createDrawing, geometry, hitDrawing, movePoint, parseDrawing, regression, TOOLS, type Mapper } from "../src/drawings.ts"

const mapper: Mapper = {
  x: time => time, y: price => 100 - price, time: x => x, index: time => time,
  width: 500, height: 100, bars: [], price: value => value.toFixed(2), duration: ms => `${ms}ms`, up: "green", down: "red",
}

test("every tool creates a drawing with geometry that survives a parse round-trip", () => {
  for (const item of TOOLS) {
    const points = [{ time: 10, price: 20 }, { time: 60, price: 50 }, { time: 90, price: 30 }].slice(0, item.points)
    const drawing = createDrawing(item.type, points, "blue", 1)
    assert.ok(geometry(drawing, mapper).length > 0, item.type)
    assert.deepEqual(parseDrawing(JSON.parse(JSON.stringify(drawing))), drawing)
  }
})

test("createDrawing rejects the wrong number of points", () => {
  assert.throws(() => createDrawing("trend_line", [{ time: 0, price: 0 }], "blue", 1))
})

test("parseDrawing rejects unknown types, fields, styles and bad points", () => {
  const good = createDrawing("trend_line", [{ time: 0, price: 0 }, { time: 10, price: 10 }], "blue", 1)
  assert.throws(() => parseDrawing({ ...good, type: "laser" }))
  assert.throws(() => parseDrawing({ ...good, extra: 1 }))
  assert.throws(() => parseDrawing({ ...good, style: "wavy" }))
  assert.throws(() => parseDrawing({ ...good, points: [{ time: 0, price: 0 }] }))
  assert.throws(() => parseDrawing({ ...good, points: [{ time: 0, price: Number.NaN }, { time: 1, price: 1 }] }))
  assert.throws(() => parseDrawing({ ...good, width: 99 }))
  assert.throws(() => parseDrawing(null))
})

test("trend line hits near the segment and misses away from it", () => {
  const drawing = createDrawing("trend_line", [{ time: 0, price: 0 }, { time: 100, price: 100 }], "blue", 1)
  const shapes = geometry(drawing, mapper)
  assert.ok(hitDrawing(drawing, shapes, { x: 50, y: 52 }))
  assert.ok(!hitDrawing(drawing, shapes, { x: 50, y: 80 }))
})

test("a position stores entry, target and stop, and dragging the target keeps one right edge", () => {
  const long = createDrawing("long_position", [{ time: 0, price: 100 }], "blue", 10)
  assert.equal(long.points.length, 3)
  assert.ok(long.points[1]!.price > 100 && long.points[2]!.price < 100)
  const moved = movePoint(long, 1, { time: 500, price: 110 })
  assert.equal(moved[1]!.time, 500)
  assert.equal(moved[2]!.time, 500)
  assert.equal(moved[2]!.price, long.points[2]!.price)
})

test("regression fits a straight line exactly and needs two values", () => {
  const fit = regression([1, 3, 5, 7])
  assert.equal(fit.slope, 2)
  assert.equal(fit.intercept, 1)
  assert.equal(fit.deviation, 0)
  assert.throws(() => regression([1]))
})
