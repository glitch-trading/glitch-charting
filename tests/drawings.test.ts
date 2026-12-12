import assert from "node:assert/strict"
import test from "node:test"
import { anchoredVwap, parseStyle, pickStyle, createDrawing, FIB_RADII, FIB_TREND_TIME, GANN_ANGLES, geometry, hitDrawing, movePoint, parseDrawing, regression, TEXT_TOOLS, TOOLS, type Anchor, type Drawing, type Mapper, type Shape } from "../src/drawings.ts"

const mapper: Mapper = {
  x: time => time, y: price => 100 - price, time: x => x, index: time => time,
  width: 500, height: 100, bars: [], price: value => value.toFixed(2), duration: ms => `${ms}ms`, up: "green", down: "red",
}

const coords = (shape: Shape): number[] => {
  switch (shape.kind) {
    case "segment": return [shape.a.x, shape.a.y, shape.b.x, shape.b.y]
    case "polygon": return shape.points.flatMap(point => [point.x, point.y])
    case "ellipse": return [shape.center.x, shape.center.y, shape.rx, shape.ry]
    case "label":
    case "marker": return [shape.at.x, shape.at.y]
  }
}

test("every tool creates a drawing with finite geometry that survives a parse round-trip", () => {
  for (const item of TOOLS) {
    // A zig-zag so pattern tools get alternating swing highs and lows.
    // Free-form tools (points 0) take any count; four exercises them.
    const points = Array.from({ length: item.points || 4 }, (_, i) => ({ time: 10 + i * 25, price: 20 + (i % 2) * 30 + i * 3 }))
    const drawing = createDrawing(item.type, points, "blue", 1)
    const shapes = geometry(drawing, mapper)
    assert.ok(shapes.length > 0, item.type)
    assert.ok(shapes.flatMap(coords).every(Number.isFinite), item.type)
    assert.deepEqual(parseDrawing(JSON.parse(JSON.stringify(drawing))), drawing)
    if (TEXT_TOOLS.has(item.type) && item.type !== "price_label") assert.ok(drawing.text, item.type)
  }
})

test("tool types are unique and every group is contiguous in TOOLS order", () => {
  assert.equal(new Set(TOOLS.map(item => item.type)).size, TOOLS.length)
  const groups = TOOLS.map(item => item.group).filter((group, i, all) => group !== all[i - 1])
  assert.equal(new Set(groups).size, groups.length)
})

const make = (type: Drawing["type"], points: Anchor[]) => createDrawing(type, points, "blue", 1)
const segments = (shapes: Shape[]) => shapes.filter(shape => shape.kind === "segment")
const labels = (shapes: Shape[]) => shapes.filter(shape => shape.kind === "label")

test("gann fan draws one ray per gann angle, with 1x1 through p1", () => {
  const shapes = geometry(make("gann_fan", [{ time: 0, price: 0 }, { time: 40, price: 40 }]), mapper)
  const rays = segments(shapes)
  assert.equal(rays.length, GANN_ANGLES.length)
  const one = rays[GANN_ANGLES.findIndex(([price, time]) => price === 1 && time === 1)]!
  // 1x1 runs from (0, 100) through (40, 60): slope -1 in pixels.
  assert.ok(Math.abs((one.b.y - one.a.y) / (one.b.x - one.a.x) + 1) < 1e-9)
})

test("gann square stays square in pixels whichever side is dragged longer", () => {
  // p0 (0, 100) to p1 (40, 80) in pixels: 40 wide, 20 tall, so the box grows to 40 tall upward.
  const box = geometry(make("gannbox_square", [{ time: 0, price: 0 }, { time: 40, price: 20 }]), mapper)[0]!
  assert.equal(box.kind, "polygon")
  const xs = box.points.map(point => point.x), ys = box.points.map(point => point.y)
  assert.deepEqual([Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)], [40, 40])
  assert.equal(Math.min(...ys), 60)
})

test("trend-based fib time draws a vertical line at each ratio of the p0 to p1 duration from p2", () => {
  const shapes = geometry(make("fib_trend_time", [{ time: 0, price: 0 }, { time: 10, price: 5 }, { time: 50, price: 2 }]), mapper)
  const verticals = segments(shapes).filter(shape => shape.a.x === shape.b.x && shape.a.y < 0)
  assert.deepEqual(verticals.map(shape => shape.a.x), FIB_TREND_TIME.map(level => 50 + 10 * level))
})

test("fib circles draw one circle per ratio of the p0 to p1 distance", () => {
  const shapes = geometry(make("fib_circles", [{ time: 100, price: 50 }, { time: 130, price: 10 }]), mapper)
  // Centre (100, 50), p1 at (130, 90): 50px apart.
  const radii = new Set(segments(shapes).slice(1).map(shape => Math.round(Math.hypot(shape.a.x - 100, shape.a.y - 50) * 1000) / 1000))
  assert.deepEqual([...radii].sort((x, y) => x - y), FIB_RADII.map(level => Math.round(level * 50 * 1000) / 1000))
  assert.equal(labels(shapes).length, FIB_RADII.length)
})

test("xabcd writes each harmonic ratio on the leg it measures", () => {
  // XA up 100, AB retraces 0.618, BC 41.8 of 61.8, CD 58.6 of 41.8, D sits 0.786 of XA below A.
  const prices = [100, 200, 138.2, 180, 121.4]
  const drawing = make("xabcd", prices.map((price, i) => ({ time: i * 10, price })))
  const p = drawing.points.map(point => ({ x: mapper.x(point.time), y: mapper.y(point.price) }))
  const at = (i: number, j: number) => labels(geometry(drawing, mapper)).find(shape => shape.at.x === (p[i]!.x + p[j]!.x) / 2 && shape.at.y === (p[i]!.y + p[j]!.y) / 2)
  const ratio = (i: number, j: number) => Number(at(i, j)?.text)
  assert.ok(Math.abs(ratio(0, 2) - 0.618) < 1e-3)
  assert.ok(Math.abs(ratio(1, 3) - 41.8 / 61.8) < 1e-3)
  assert.ok(Math.abs(ratio(2, 4) - 58.6 / 41.8) < 1e-3)
  assert.ok(Math.abs(ratio(0, 4) - 0.786) < 1e-3)
})

test("anchored vwap weights typical price by volume from the anchor bar and treats missing volume as zero", () => {
  const bars = [
    { time: 0, open: 1, high: 1000, low: 1000, close: 1000, volume: 50 },
    { time: 1, open: 10, high: 12, low: 9, close: 9, volume: 100 },
    { time: 2, open: 20, high: 22, low: 20, close: 21, volume: 300 },
    { time: 3, open: 99, high: 99, low: 99, close: 99, volume: null },
  ]
  // Typical prices from bar 1: 10 and 21. VWAP after bar 2 = (10 * 100 + 21 * 300) / 400.
  const expected = (10 * 100 + 21 * 300) / 400
  assert.deepEqual(anchoredVwap(bars, 1), [10, expected, expected])
  assert.deepEqual(anchoredVwap([{ ...bars[3]! }], 0), [null])
  const shapes = geometry(make("anchored_vwap", [{ time: 1, price: 10 }]), { ...mapper, bars })
  const line = segments(shapes).slice(1)
  assert.equal(line.length, 2)
  assert.equal(line.at(-1)!.b.y, mapper.y(expected))
})

test("cyclic lines repeat every p0 to p1 across the visible width", () => {
  const xs = segments(geometry(make("cyclic_lines", [{ time: 10, price: 0 }, { time: 60, price: 0 }]), mapper)).map(shape => shape.a.x)
  assert.deepEqual(xs, [10, 60, 110, 160, 210, 260, 310, 360, 410, 460])
  // Zero spacing draws the single anchor line instead of looping.
  assert.equal(segments(geometry(make("cyclic_lines", [{ time: 10, price: 0 }, { time: 10, price: 5 }]), mapper)).length, 1)
})

test("labels grab text-bearing drawings only", () => {
  const note = make("note", [{ time: 10, price: 50 }])
  const onLabel = { x: 20, y: 42 }
  assert.ok(hitDrawing(note, geometry(note, mapper), onLabel))
  const fan = make("gann_fan", [{ time: 0, price: 0 }, { time: 40, price: 40 }])
  const label = labels(geometry(fan, mapper))[0]!
  assert.ok(!hitDrawing(fan, labels(geometry(fan, mapper)), { x: label.at.x + 5, y: label.at.y - 6 }))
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

test("free-form tools reject fewer than two points, in code and in saved layouts", () => {
  assert.throws(() => createDrawing("polyline", [{ time: 1, price: 1 }], "blue", 1), /2 to/)
  const one = { ...createDrawing("brush", [{ time: 1, price: 1 }, { time: 2, price: 2 }], "blue", 1), points: [{ time: 1, price: 1 }] }
  assert.throws(() => parseDrawing(one), /2 to/)
})

test("drawing styling extends lines, recolours fills and limits fib levels", () => {
  const base = createDrawing("trend_line", [{ time: 10, price: 10 }, { time: 20, price: 20 }], "blue", 1)
  const right = geometry({ ...base, extend: "right" }, mapper)[0]!
  assert.ok(right.kind === "segment" && right.b.x > 1000 && right.a.x === 10)
  const box = geometry({ ...createDrawing("rectangle", [{ time: 0, price: 0 }, { time: 10, price: 10 }], "blue", 1), fill: "red", fillOpacity: 0.5 }, mapper)[0]!
  assert.ok(box.kind === "polygon" && box.fill === "red" && box.alpha === 0.5)
  const fib = createDrawing("fib_retracement", [{ time: 0, price: 0 }, { time: 10, price: 10 }], "blue", 1)
  const levels = geometry({ ...fib, levels: [0, 0.5, 1] }, mapper).filter(shape => shape.kind === "label")
  assert.equal(levels.length, 3)
  assert.throws(() => parseDrawing({ ...fib, extend: "up" }), /unknown extend/)
  assert.throws(() => parseDrawing({ ...fib, fillOpacity: 2 }), /fillOpacity/)
})

test("drawing groups round-trip and reject an empty id", () => {
  const drawing = { ...createDrawing("trend_line", [{ time: 1, price: 1 }, { time: 2, price: 2 }], "blue", 1), group: "g1" }
  assert.equal(parseDrawing(JSON.parse(JSON.stringify(drawing))).group, "g1")
  assert.throws(() => parseDrawing({ ...drawing, group: "" }), /group/)
})

test("drawing styles pick only style fields and reject unknown or invalid ones", () => {
  const drawing = { ...createDrawing("rectangle", [{ time: 1, price: 1 }, { time: 2, price: 2 }], "red", 2), fill: "blue", text: "keep out" }
  assert.deepEqual(pickStyle(drawing), { color: "red", width: 2, style: drawing.style, fill: "blue" })
  assert.deepEqual(parseStyle({ color: "red", fillOpacity: 0.5 }), { color: "red", fillOpacity: 0.5 })
  assert.throws(() => parseStyle({ points: [] }), /unknown style fields points/)
  assert.throws(() => parseStyle({ fillOpacity: 3 }), /fillOpacity/)
})

test("two-zone tools take their own fill colours and opacity", () => {
  const long = { ...createDrawing("long_position", [{ time: 0, price: 10 }], "blue", 1), fill: "#00ff00", fillDown: "#ff00ff", fillOpacity: 0.5 }
  const zones = geometry(long, mapper).filter(shape => shape.kind === "polygon")
  assert.deepEqual(zones.map(shape => shape.kind === "polygon" && [shape.fill, shape.alpha]), [["#00ff00", 0.5], ["#ff00ff", 0.5]])
  assert.throws(() => parseDrawing({ ...long, fillDown: 3 }), /fillDown/)
})
