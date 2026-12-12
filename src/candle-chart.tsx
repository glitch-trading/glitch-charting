import { useEffect, useMemo, useRef } from "react"
import type { Chart } from "./chart.ts"
import { time, type Bar, type Candle, type Interval } from "./model.ts"
import { TradingChart } from "./trading-chart.tsx"

const AVERAGES = [10, 30]

// The dashboard's original API, kept so hosts can upgrade without changes. New code can use TradingChart directly.
export function CandleChart({ candles, interval, averages }: { candles: Candle[]; interval: Interval; averages: boolean }) {
  const chart = useRef<Chart>(null)
  const bars = useMemo<Bar[]>(() => [...new Map(candles.map(candle => [candle.open_time_ms, candle])).values()]
    .sort((a, b) => a.open_time_ms - b.open_time_ms).slice(-2000)
    .map(({ open_time_ms, open, high, low, close, volume }) => ({ time: open_time_ms, open, high, low, close, volume })), [candles])
  const source = candles.reduce((latest, candle) => Math.max(latest, candle.source_time_ms), 0)

  useEffect(() => {
    const current = chart.current
    if (!current) return
    const smas = current.state.indicators.filter(item => item.id === "sma" && AVERAGES.includes(item.params.length ?? 0))
    if (averages && !smas.length) AVERAGES.forEach(length => current.addIndicator("sma", { length }))
    if (!averages) smas.forEach(item => current.removeIndicator(item.uid))
  }, [averages])

  return <>
    <TradingChart ref={chart} bars={bars} title={interval} className="h-[335px] sm:h-[480px]" storageKey="glitch-chart-layout" />
    {source > 0 && <p className="text-xs text-muted-foreground">Source data as of {time(source)}</p>}
  </>
}
