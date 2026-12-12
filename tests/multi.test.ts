import assert from "node:assert/strict"
import test from "node:test"
import { checkMultiOptions } from "../src/multi.ts"

test("multi-chart options reject unknown layouts and sync options", () => {
  checkMultiOptions({ layout: "4", sync: ["crosshair", "time"] })
  assert.throws(() => checkMultiOptions({ layout: "5" as "4" }), /unknown layout 5/)
  assert.throws(() => checkMultiOptions({ layout: "1", sync: ["scroll" as "time"] }), /unknown sync option scroll/)
})
