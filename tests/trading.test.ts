import assert from "node:assert/strict"
import test from "node:test"
import type { Primitive, PrimitiveContext } from "../src/chart.ts"
import {
  arrowPoints, crisp, createExecutionShape, createOrderLine, createPositionLine, layoutLabel, LABEL_MARGIN, type LineStyle, type PrimitiveHost,
} from "../src/trading.ts"

const measure = (text: string) => text.length * 6

const fakeHost = () => {
  const primitives: Primitive[] = []
  let invalidations = 0
  const host: PrimitiveHost = {
    addPrimitive(primitive) {
      primitives.push(primitive)
      return () => { primitives.splice(primitives.indexOf(primitive), 1) }
    },
    invalidate() { invalidations++ },
  }
  return { host, primitives, invalidations: () => invalidations }
}

// Canvas stand-in: every method a no-op, measureText proportional to length. price = 200 - y, so y = 100 is price 100.
const fakeContext = (): PrimitiveContext => {
  const ctx = new Proxy({ measureText: (text: string) => ({ width: measure(text) }) }, {
    get: (target, key) => key in target ? target[key as keyof typeof target] : () => {},
    set: () => true,
  }) as unknown as CanvasRenderingContext2D
  return {
    ctx, theme: { background: "#000", text: "#fff", grid: "#111", crosshair: "#888", up: "green", down: "red", palette: ["blue"], font: "sans-serif" },
    bars: [], plotWidth: 600, axisWidth: 60, top: 0, height: 200, from: 0, to: 100,
    x: time => time, y: price => 200 - price, time: x => x, price: y => 200 - y, barSpacing: 8,
    axisLabel: () => {}, font: (size = 12, weight = 400) => `${weight} ${size}px sans-serif`,
  }
}

test("layout keeps boxes inside the plot, in order, with cancel right of quantity", () => {
  const boxes = layoutLabel([{ id: "body", text: "Buy Limit" }, { id: "quantity", text: "0.5" }, { id: "cancel", text: "×" }], measure, 600, 100)
  for (const box of boxes) assert.ok(box.x >= 0 && box.x + box.w <= 600 - LABEL_MARGIN + 1)
  const [, quantity, cancel] = boxes
  assert.equal(cancel!.x, quantity!.x + quantity!.w)
  assert.ok(boxes.every(box => box.y <= 100 && box.y + box.h >= 100))
  // A label wider than the plot pins to the left edge rather than going negative.
  assert.equal(layoutLabel([{ id: "body", text: "x".repeat(200) }], measure, 100, 50)[0]!.x, 0)
})

test("layout rejects empty items and bad geometry", () => {
  assert.throws(() => layoutLabel([], measure, 600, 100))
  assert.throws(() => layoutLabel([{ id: "body", text: "a" }], measure, 0, 100))
  assert.throws(() => layoutLabel([{ id: "body", text: "a" }], measure, 600, Number.NaN))
})

test("crisp lines land on half device pixels for odd widths only", () => {
  assert.equal(crisp(10.3, 1, 1), 10.5)
  assert.equal(crisp(10.3, 2, 1), 10)
  assert.equal(crisp(10.3, 1, 2), 10.5)
  assert.equal(crisp(10.3, 1.5, 2), 10.75)
})

test("execution arrows point at the price from below for buys and above for sells", () => {
  assert.ok(arrowPoints(0, 100, "buy").every(point => point.y > 100))
  assert.ok(arrowPoints(0, 100, "sell").every(point => point.y < 100))
})

test("order line guards reject bad input", () => {
  const { host } = fakeHost()
  const base = { price: 100, text: "Buy Limit", quantity: "1" }
  assert.throws(() => createOrderLine(host, { ...base, price: Number.NaN }))
  assert.throws(() => createOrderLine(host, { ...base, price: Infinity }))
  assert.throws(() => createOrderLine(host, { ...base, text: "  " }))
  assert.throws(() => createOrderLine(host, { ...base, quantity: "" }))
  assert.throws(() => createOrderLine(host, { ...base, lineStyle: "wavy" as LineStyle }))
  assert.throws(() => createOrderLine(host, { ...base, lineWidth: 0 }))
  assert.throws(() => createOrderLine(host, { ...base, colour: "red" } as typeof base))
  const line = createOrderLine(host, base)
  assert.throws(() => line.setPrice(Number.NaN))
  assert.throws(() => line.setLineStyle("wavy" as LineStyle))
  assert.throws(() => line.setText(""))
  assert.equal(line.setPrice(105).setText("Sell Limit").setQuantity("2").setLineStyle("dotted").getPrice(), 105)
  line.remove()
  assert.throws(() => line.setPrice(110))
})

test("order line hit-tests its line, quantity and cancel boxes", () => {
  const { host, primitives } = fakeHost()
  let cancelled = 0, modified = 0
  createOrderLine(host, { price: 100, text: "Buy Limit", quantity: "1", editable: true, onCancel: () => cancelled++, onModify: () => modified++ })
  const primitive = primitives[0]!, c = fakeContext()
  const boxes = layoutLabel([{ id: "body", text: "Buy Limit" }, { id: "quantity", text: "1" }, { id: "cancel", text: "×" }], measure, 600, 100)
  const centre = (id: string) => { const box = boxes.find(item => item.id === id)!; return { x: box.x + box.w / 2, y: box.y + box.h / 2 } }
  assert.equal(primitive.hit!({ x: 50, y: 103 }, c), "line")
  assert.equal(primitive.hit!({ x: 50, y: 106 }, c), null)
  assert.equal(primitive.hit!(centre("quantity"), c), "quantity")
  assert.equal(primitive.hit!(centre("cancel"), c), "cancel")
  assert.equal(primitive.cursor!("line"), "ns-resize")
  assert.equal(primitive.cursor!("cancel"), "pointer")
  primitive.click!("cancel", centre("cancel"), c)
  primitive.click!("quantity", centre("quantity"), c)
  assert.deepEqual([cancelled, modified], [1, 1])
  assert.doesNotThrow(() => primitive.draw(c))
})

test("a locked order line lets pans through its line", () => {
  const { host, primitives } = fakeHost()
  createOrderLine(host, { price: 100, text: "Buy Limit", quantity: "1" })
  assert.equal(primitives[0]!.hit!({ x: 50, y: 100 }, fakeContext()), null)
})

test("drag previews and dragEnd fires onMove with the price under the pointer", () => {
  const { host, primitives, invalidations } = fakeHost()
  const moves: number[] = []
  const line = createOrderLine(host, { price: 100, text: "Buy Limit", quantity: "1", editable: true, onMove: price => moves.push(price) })
  const primitive = primitives[0]!, c = fakeContext()
  primitive.drag!("line", { x: 50, y: 90 }, c)
  assert.equal(line.getPrice(), 100)
  assert.equal(primitive.hit!({ x: 50, y: 90 }, c), "line")
  primitive.dragEnd!("line", { x: 50, y: 80 }, c)
  assert.deepEqual(moves, [120])
  assert.equal(line.getPrice(), 120)
  assert.ok(invalidations() >= 2)
  // Dragging off a button is not a move.
  primitive.dragEnd!("cancel", { x: 50, y: 10 }, c)
  assert.deepEqual(moves, [120])
})

test("position line exposes close, reverse and protect, and guards its side", () => {
  const { host, primitives } = fakeHost()
  const calls: string[] = []
  assert.throws(() => createPositionLine(host, { price: 100, text: "+1", quantity: "1", side: "flat" as "long" }))
  const line = createPositionLine(host, {
    price: 100, text: "+0.5 BTC", quantity: "0.5", side: "long",
    onClose: () => calls.push("close"), onReverse: () => calls.push("reverse"), onProtect: () => calls.push("protect"),
  })
  const primitive = primitives[0]!, c = fakeContext()
  const boxes = layoutLabel(["+0.5 BTC", "0.5", "TP/SL", "⇅", "×"].map((text, i) => ({ id: String(i), text })), measure, 600, 100)
  const ids = boxes.map(box => primitive.hit!({ x: box.x + box.w / 2, y: 100 }, c))
  assert.deepEqual(ids, [null, null, "protect", "reverse", "close"])
  for (const id of ["protect", "reverse", "close"]) primitive.click!(id, { x: 0, y: 0 }, c)
  assert.deepEqual(calls, ["protect", "reverse", "close"])
  assert.throws(() => line.setSide("flat" as "long"))
  assert.doesNotThrow(() => { line.setSide("short"); primitive.draw(c) })
})

test("execution shapes validate, draw and are not interactive", () => {
  const { host, primitives } = fakeHost()
  assert.throws(() => createExecutionShape(host, { time: Number.NaN, price: 1, direction: "buy" }))
  assert.throws(() => createExecutionShape(host, { time: 1, price: 1, direction: "hold" as "buy" }))
  const shape = createExecutionShape(host, { time: 10, price: 100, direction: "sell", text: "Sold 1" })
  assert.equal(primitives[0]!.hit, undefined)
  assert.doesNotThrow(() => primitives[0]!.draw(fakeContext()))
  assert.throws(() => shape.setDirection("hold" as "buy"))
  shape.setTime(20).setPrice(90).setDirection("buy").remove()
  assert.equal(primitives.length, 0)
})
