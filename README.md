# glitch-charting

Chart components for the glitch dashboard and block builder: a candlestick and volume chart and an SVG line plot.

The candlestick chart currently renders with TradingView Lightweight Charts (Apache-2.0). That renderer will be replaced here; consumers import only this package's API, so the swap does not touch them.

```tsx
import { CandleChart, LinePlot } from "@glitch/charting"

<CandleChart candles={candles} interval="1h" averages />
<LinePlot label="Depth" lines={lines} xLabel={String} yLabel={String} />
```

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
