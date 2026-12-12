import assert from "node:assert/strict"
import test from "node:test"
import { parseTemplates, parseTheme } from "../src/ui.ts"

test("saved themes keep known string keys and reject anything else", () => {
  assert.deepEqual(parseTheme({ up: "#00ff00", palette: ["red"] }), { up: "#00ff00", palette: ["red"] })
  assert.throws(() => parseTheme({ upp: "#00ff00" }), /unknown theme key upp/)
  assert.throws(() => parseTheme({ up: 1 }), /wrong type/)
  assert.throws(() => parseTheme({ palette: [] }), /wrong type/)
  assert.throws(() => parseTheme([]), /object/)
})

test("saved drawing templates are checked per tool, style and default", () => {
  const ok = parseTemplates({ rectangle: { styles: { red: { color: "red" } }, default: "red" } })
  assert.deepEqual(ok.rectangle, { styles: { red: { color: "red" } }, default: "red" })
  assert.throws(() => parseTemplates({ spaceship: { styles: {} } }), /unknown tool/)
  assert.throws(() => parseTemplates({ rectangle: { styles: {}, default: "gone" } }), /does not exist/)
  assert.throws(() => parseTemplates({ rectangle: { styles: { a: { points: [] } } } }), /unknown style fields/)
  assert.throws(() => parseTemplates({ rectangle: { styles: {}, colour: "x" } }), /unknown template fields/)
})
