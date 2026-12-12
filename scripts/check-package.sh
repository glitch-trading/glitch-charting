#!/usr/bin/env bash
set -euo pipefail

archive="$(realpath "${1:?Expected path to the packed Charting tarball}")"
compiler="$PWD/node_modules/.bin/tsc"
consumer="$(mktemp -d)"
trap 'rm -rf "$consumer"' EXIT

node --input-type=module - "$consumer/package.json" <<'JS'
import { readFileSync, writeFileSync } from "node:fs"
const { devDependencies } = JSON.parse(readFileSync("package.json", "utf8"))
writeFileSync(process.argv[2], JSON.stringify({
  private: true,
  type: "module",
  dependencies: {
    "@glitch/charting": "file:./charting.tgz",
    "@types/node": devDependencies["@types/node"],
    "@types/react": devDependencies["@types/react"],
    react: devDependencies.react,
  },
}))
JS

cp "$archive" "$consumer/charting.tgz"
cd "$consumer"
pnpm install --lockfile-only --no-frozen-lockfile --ignore-scripts
pnpm install --frozen-lockfile --ignore-scripts

cat > smoke.mts <<'TS'
import { CandleChart, Chart, LinePlot, createTradingChart, type Candle, type Interval } from "@glitch/charting"
import { Chart as CoreChart } from "@glitch/charting/core"
import { CandleChart as ReactCandleChart, LinePlot as ReactLinePlot, TradingChart, type TradingChartProps } from "@glitch/charting/react"
import { strict as assert } from "node:assert"
import { statSync } from "node:fs"

assert.equal(typeof createTradingChart, "function")
assert.equal(typeof CandleChart, "function")
assert.equal(typeof LinePlot, "function")
assert.equal(typeof TradingChart, "function")
assert.deepEqual([CandleChart, LinePlot, Chart], [ReactCandleChart, ReactLinePlot, CoreChart])
assert.ok(statSync(new URL(import.meta.resolve("@glitch/charting/styles.css"))).size > 0)

export type ChartBars = TradingChartProps["bars"]

const intervals: Interval[] = ["5m", "15m", "1h", "4h"]
export const venueChartProps = (candles: Candle[]) =>
  intervals.map(interval => ({ candles, interval, averages: true } satisfies Parameters<typeof CandleChart>[0]))
TS

node smoke.mts
"$compiler" --ignoreConfig --noEmit --strict --types node --module nodenext --target es2023 smoke.mts
