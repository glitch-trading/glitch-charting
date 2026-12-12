import { useEffect, useMemo, useRef } from "react"
import { candleBars, time, type Candle, type Interval } from "./model.ts"
import { TradingChart } from "./react.tsx"
import type { TradingChartHandle } from "./ui.ts"

const AVERAGES = [10, 30]

export function CandleChart({ candles, interval, averages }: { candles: Candle[]; interval: Interval; averages: boolean }) {
  const handle = useRef<TradingChartHandle>(null)
  const bars = useMemo(() => candleBars(candles), [candles])
  const source = candles.reduce((latest, candle) => Math.max(latest, candle.source_time_ms), 0)

  useEffect(() => {
    const chart = handle.current?.chart
    if (!chart) return
    const smas = chart.state.indicators.filter(item => item.id === "sma" && AVERAGES.includes(item.params.length ?? 0))
    if (averages) {
      for (const length of AVERAGES) {
        if (!smas.some(item => item.params.length === length)) chart.addIndicator("sma", { length })
      }
    }
    if (!averages) smas.forEach(item => chart.removeIndicator(item.uid))
  }, [averages, interval])

  return <>
    <TradingChart key={interval} ref={handle} bars={bars} title={interval} resolution={interval} fixedResolution
      height="clamp(335px, 60vh, 480px)" className="gc-candle-chart" storageKey="glitch-chart-layout" />
    {source > 0 && <p className="gc-note">Source data as of {time(source)}</p>}
  </>
}
