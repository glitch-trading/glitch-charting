import assert from "node:assert/strict"
import test from "node:test"
import { CandleChart, Chart, LinePlot } from "@glitch/charting"
import { Chart as CoreChart } from "@glitch/charting/core"
import { CandleChart as ReactCandleChart, LinePlot as ReactLinePlot } from "@glitch/charting/react"

test("the package root retains the chart components and canvas engine", () => {
  assert.deepEqual([CandleChart, LinePlot, Chart], [ReactCandleChart, ReactLinePlot, CoreChart])
})
