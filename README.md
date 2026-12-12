# glitch-charting

Chart components for the glitch dashboard and block builder. Everything renders with our own canvas engine: no TradingView code and no third-party chart library.

- `TradingChart` is the full chart. It has 17 chart types: candles, hollow candles, Heikin Ashi, bars, columns, high-low, line, line with markers, step, area, HLC area, baseline, Renko, line break, Kagi, point and figure, and range. It also has 30 indicators (overlays and separate panes), 26 drawing tools, linear/log/percent scales, a magnet, undo/redo, a time zone picker, image export and fullscreen. Layouts save to `localStorage` when you pass `storageKey`.
- `CandleChart` is the original dashboard API (`candles`, `interval`, `averages`), drawn with `TradingChart`.
- `LinePlot` is a small SVG line plot.
- `Chart` is the framework-free engine behind `TradingChart`. Use it through `ref` or on its own.

```tsx
import { CandleChart, LinePlot, TradingChart } from "@glitch/charting"

<TradingChart bars={bars} title="BTC-USD 1h" storageKey="btc-layout" defaultState={{ indicators: [] }} />
<CandleChart candles={candles} interval="1h" averages />
<LinePlot label="Depth" lines={lines} xLabel={String} yLabel={String} />
```

Mouse: drag to pan, wheel to zoom, drag the price axis to scale it (double-click resets), drag the time axis to zoom (double-click fits all). Keyboard, with the chart focused: arrow keys pan and zoom, Delete removes the selected drawing, Escape cancels, and Ctrl/Cmd+Z / Shift+Z undo and redo.

Colors come from the host page's CSS variables (`--primary`, `--destructive`, `--border`, `--card`, `--muted-foreground`, `--chart-1` to `--chart-5`). Class names are Tailwind utilities, so a Tailwind host must scan this package:

```css
@source "../node_modules/@glitch/charting/dist";
```

## Develop

```sh
pnpm install
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

Install from GitHub: `pnpm add github:glitch-trading/glitch-charting#<commit>`. `dist/` is committed so installs need no build scripts. Run `pnpm build` and commit `dist/` with every source change; CI fails when it is stale.
