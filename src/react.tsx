import { useEffect, useImperativeHandle, useLayoutEffect, useRef, type Ref } from "react"
import { createTradingChart, type TradingChartHandle, type TradingChartOptions } from "./ui.ts"

export type TradingChartProps = TradingChartOptions & { bars: TradingChartOptions["bars"] & {}; ref?: Ref<TradingChartHandle> }

// Thin React binding over the framework-free chart. Configuration is read once at mount; data, compare, title and theme stay live.
export function TradingChart({ ref, bars, compare, title, theme, ...options }: TradingChartProps) {
  const container = useRef<HTMLDivElement>(null)
  const handle = useRef<TradingChartHandle | null>(null)
  useLayoutEffect(() => {
    if (!container.current) return
    const chart = createTradingChart(container.current, { ...options, bars, compare, title, theme })
    handle.current = chart
    return () => { handle.current = null; chart.destroy() }
  }, [])
  useImperativeHandle(ref, () => {
    if (!handle.current) throw new Error("chart must exist before its handle is read")
    return handle.current
  }, [])
  useEffect(() => { handle.current?.setBars(bars) }, [bars])
  useEffect(() => { handle.current?.setCompare(compare ?? []) }, [compare])
  useEffect(() => { handle.current?.setTitle(title) }, [title])
  useEffect(() => { if (theme) handle.current?.setTheme(theme) }, [theme])
  return <div ref={container} />
}

export { CandleChart } from "./candle-chart.tsx"
export { LinePlot, type PlotLine, type Point } from "./line-plot.tsx"
