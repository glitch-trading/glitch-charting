import assert from "node:assert/strict"
import test from "node:test"
import { extendSides, fromUtcInput, readNumber, restorePatch, toExtend, toAlpha, toHex, toUtcInput, withAlpha } from "../src/dialogs.ts"

test("toHex accepts #rgb, #rrggbb and both rgb() syntaxes", () => {
  assert.equal(toHex("#0aF"), "#00aaff")
  assert.equal(toHex("#089981"), "#089981")
  assert.equal(toHex("rgb(8, 153, 129)"), "#089981")
  assert.equal(toHex("rgba(8, 153, 129, 0.5)"), "#089981")
  assert.equal(toHex("rgb(8 153 129 / 0.07)"), "#089981")
})

test("toHex rejects formats the colour input cannot take", () => {
  for (const color of ["light-dark(#fff, #000)", "var(--gc-up)", "#12345", "rgb(256, 0, 0)", "rgb(1, 2 3)", "red"]) assert.equal(toHex(color), null, color)
})

test("readNumber flags out-of-range and non-integer input instead of clamping", () => {
  assert.equal(readNumber("14", 1, 1000, true), 14)
  assert.equal(readNumber("0", 1, 1000, true), null)
  assert.equal(readNumber("1001", 1, 1000, true), null)
  assert.equal(readNumber("2.5", 1, 1000, true), null)
  assert.equal(readNumber("", 1, 1000), null)
  assert.equal(readNumber("abc", 1, 1000), null)
})

test("restorePatch clears fields the edit added and keeps fixed keys out", () => {
  const original = { uid: "a", id: "sma", params: { length: 9 }, visible: true }
  const edited = { ...original, params: { length: 20 }, pane: "own" as const }
  const patch = restorePatch<typeof edited, "uid" | "id">(original, edited, ["uid", "id"])
  assert.deepEqual(patch, { params: { length: 9 }, visible: true, pane: undefined })
  assert.ok("pane" in patch)
  assert.deepEqual({ ...edited, ...patch }, { ...original, pane: undefined })
})

test("UTC datetime-local round trip, malformed input rejected", () => {
  const ms = Date.UTC(2026, 11, 12, 9, 30, 15)
  assert.equal(toUtcInput(ms), "2026-12-12T09:30:15")
  assert.equal(fromUtcInput(toUtcInput(ms)), ms)
  assert.equal(fromUtcInput("2026-12-12T09:30"), Date.UTC(2026, 11, 12, 9, 30))
  assert.equal(fromUtcInput("2026-12-12"), null)
  assert.equal(fromUtcInput("2026-13-40T99:00"), null)
})

test("extend sides map both ways", () => {
  for (const extend of [undefined, "left", "right", "both"] as const) assert.equal(toExtend(extendSides(extend)), extend)
})

test("alpha is read from every colour form and written back as #rrggbbaa", () => {
  assert.equal(toAlpha("#ff000080"), 0.5)
  assert.equal(toAlpha("rgb(1 2 3 / 0.25)"), 0.25)
  assert.equal(toAlpha("rgba(1, 2, 3, 40%)"), 0.4)
  assert.equal(toAlpha("#ff0000"), 1)
  assert.equal(toAlpha("rgb(96, 165, 250)"), 1)
  assert.equal(toAlpha("rgb(96 165 250)"), 1)
  assert.throws(() => toAlpha("rgb(1 2 3 / 2)"), /alpha out of range/)
  assert.equal(toHex("#ff000080"), "#ff0000")
  assert.equal(withAlpha("#ff0000", 0.5), "#ff000080")
  assert.equal(withAlpha("#ff0000", 1), "#ff0000")
  assert.throws(() => withAlpha("red", 0.5), /expected #rrggbb/)
  assert.throws(() => withAlpha("#ff0000", 2), /alpha must be 0 to 1/)
})
