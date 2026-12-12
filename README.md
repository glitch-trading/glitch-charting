# glitch-charting

A charting library for trading UIs, written from scratch, with no runtime dependencies. It draws on a single canvas, builds its controls from plain DOM, and ships its own SVG icons and one stylesheet.

- **17 chart types:** candles, hollow candles, Heikin Ashi, bars, columns, high-low, line, line with markers, step, area, HLC area, baseline, Renko, line break, Kagi, point and figure, range.
- **101 indicators**, drawn on the price chart or in their own resizable panes. Each has editable parameters, a source input (close, open, high, low, hl2, hlc3, ohlc4), per-plot colour and width, and can move between the price chart and its own pane. Correlation, Ratio and Spread compare the chart with a second symbol. Panes can be resized, maximised (double-click) and collapsed (Ctrl+double-click). Add your own with `registerIndicator`.
- **83 drawing tools:** lines, channels, pitchforks, Fibonacci, Gann, harmonic patterns, Elliott waves, cycles, projections, shapes, brush and highlighter, polylines, measuring tools, long/short positions, anchored VWAP, notes, callouts and markers. Drawings can be selected together (Shift+click), grouped (Ctrl+G), saved as per-tool style templates, moved, cloned (Ctrl+drag), copied and pasted, reordered, locked, hidden, extended, refilled and restyled. Every change can be undone.
- **Timeframes:** seconds to months, with favourites and a type-to-switch box (type `4h`, Enter). Bars you don't serve are resampled from the base data. Date-range buttons (1D to All) pick a timeframe to match.
- **Controls:** linear, log and percent scales; a magnet that snaps to OHLC; bar replay; compare symbols; time zones; PNG export; fullscreen; keyboard control; pinch-zoom on touch screens.
- **Layouts:** style, indicators and drawings save to `localStorage` when you pass `storageKey`. Named layouts and indicator templates go through `layoutStore`, which defaults to `localStorage` and can point at your server. Saved layouts are checked strictly when they load.
- **Multi-chart layouts:** `createMultiChart(element, { layout: "4", chart: i => options, sync: ["crosshair", "time", "symbol", "interval"] })` shows 1 to 8 charts with a layout picker. The chart under the pointer leads and the rest follow.
- **Panels:** a Data Window with the values under the crosshair, and an Object Tree to show, lock or remove every drawing and indicator.
- **Trading:** order lines you can drag and cancel, position lines, and execution arrows (`createOrderLine`, `createPositionLine`, `createExecutionShape`).
- **Overlays:** watermark, session breaks, previous close and day high/low lines, bar and timescale marks with tooltips, and a visible-range or fixed-range volume profile.

```ts
import { createTradingChart } from "@glitch/charting"
import "@glitch/charting/styles.css"

const chart = createTradingChart(document.getElementById("chart")!, {
  bars,                                  // { time (epoch ms), open, high, low, close, volume | null }[]
  title: "BTC-USD 1h",
  storageKey: "btc-layout",
  compare: [{ label: "ETH-USD", bars: ethBars }],
})
chart.setBars(nextBars)                  // live updates keep the view anchored to the latest bar
chart.chart.addIndicator("rsi", { length: 21 })
```

With a datafeed instead of a fixed array:

```ts
createTradingChart(element, {
  symbol: "BTCUSD",
  resolution: "5",                                        // minutes as a number, or "1S", "1D", "1W", "1M"
  loadBars: (resolution, symbol) => fetchBars(symbol, resolution),
  loadMore: (before, resolution, symbol) => fetchBars(symbol, resolution, { before }),   // called when the user scrolls to the start
  subscribe: (symbol, resolution, onBar) => socket.watch(symbol, resolution, onBar),    // return an unsubscribe function
  searchSymbols: query => api.search(query),               // { symbol, description?, exchange?, type? }[]
  locale: "de-DE",                                         // numbers and month names
  translations: myGerman,                                   // UI text is English; map any of UI_STRINGS to your language
})
```

React, as an optional peer dependency:

```tsx
import { TradingChart } from "@glitch/charting/react"
<TradingChart bars={bars} title="BTC-USD 1h" height={480} />
```

## Customise

- **Theme with CSS.** Set any `--gc-*` variable on `.gc-root` or an ancestor: `--gc-background`, `--gc-foreground`, `--gc-text`, `--gc-grid`, `--gc-border`, `--gc-hover`, `--gc-up`, `--gc-down`, `--gc-accent`, `--gc-palette-1` to `--gc-palette-5`, `--gc-font`, `--gc-radius`. Unset variables fall back to shadcn tokens (`--card`, `--primary`, `--chart-1`...) when the host defines them, then to light/dark defaults that follow `color-scheme`.
- **Theme with JavaScript.** Pass `theme: { up, down, background, text, grid, palette, font }`, or call `setTheme` later. Users can change colours (with opacity) in Chart settings, including a blue/orange preset for red-green colour blindness (`COLOR_BLIND`); their choice is saved per `storageKey`.
- **Trim the UI.** `styles`, `tools` and `indicators` take allowlists. `features` turns off any of `intervals`, `ranges`, `layouts`, `panel`, `styles`, `indicators`, `scale`, `volume`, `magnet`, `history`, `replay`, `fit`, `screenshot`, `fullscreen`, `timezone`, `drawings`, `legend`. An unknown name throws and lists the valid ones.
- **Use the engine directly.** `new Chart(element, options)` is the canvas without any controls. Build your own UI on its methods and callbacks: `setState`, `addIndicator`, `setTool`, `onCrosshair`, `onLayout`, `onSelect`.
- **Draw your own.** `chart.addPrimitive({ layer, draw(ctx), hit?, cursor?, click?, drag?, dragEnd?, leave? })` paints on the price pane with the chart's coordinate helpers (`x(time)`, `y(price)`, `price(y)`, `time(x)`). The trading lines and overlays are built this way.
- **Translate the UI.** The library ships English only. Pass `translations: { "Indicators": "Indikatoren", ... }`, keyed by the English text; `UI_STRINGS` lists every key, and strings with `{placeholders}` keep them. Anything you leave out stays English.
- **Host buttons.** `toolbarButtons: [{ label, icon?, onClick }]` adds your own buttons to the top bar.
- **Custom indicators.** `registerIndicator({ id, name, pane: "price" | "own", params, levels?, range?, compute(bars, params) })`.

Mouse: drag to pan, wheel to zoom, drag the price axis to scale it (double-click resets), drag the time axis to zoom (double-click fits all), double-click an empty pane to maximise it, Shift+click to measure, right-click for context menus.

## Keyboard

The shortcuts follow the ones traders already know. Ctrl means Cmd on macOS.

| Keys | Action |
| --- | --- |
| Alt+T / H / V / C / F, Alt+Shift+R | Trend line, horizontal, vertical, cross line, Fibonacci, rectangle |
| Shift while drawing | Snap to 0°, 45° or 90° |
| Ctrl while drawing | Flip the magnet |
| Enter / double-click | Finish a polyline or path |
| Arrows (drawing selected) | Nudge it |
| ← → / Shift / Ctrl | Scroll one bar / 20 bars / half a screen |
| ↑ ↓, + − | Zoom |
| Ctrl+Z, Ctrl+Y / Ctrl+Shift+Z | Undo, redo |
| Ctrl+C, Ctrl+V | Copy, paste the selected drawing |
| Shift+click a drawing | Add it to or remove it from the selection |
| Ctrl+G, Ctrl+Shift+G | Group, ungroup the selected drawings |
| Ctrl+double-click a pane | Collapse or expand it |
| Delete, Escape | Remove the selection, cancel or deselect |
| Ctrl+Alt+H | Hide all drawings |
| Alt+I, Alt+R, Alt+L | Invert scale, reset view, log scale |
| Alt+G | Go to date |
| Alt+S | Copy chart image |
| Ctrl+S, . | Save layout, open layouts |
| Ctrl+K or a letter | Symbol search |
| A digit or comma | Type a timeframe |
| / | Indicators |

`LinePlot` and `CandleChart` in `@glitch/charting/react` are small components kept for the glitch dashboard.

## Develop

```sh
pnpm install
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

Install from GitHub: `pnpm add github:glitch-trading/glitch-charting#<commit>`. `dist/` is committed so installs need no build scripts. Run `pnpm build` and commit `dist/` with every source change; CI fails when it is stale.
