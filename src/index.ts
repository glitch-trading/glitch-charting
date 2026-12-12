// Framework-free entry: no runtime dependencies. React bindings live in "@glitch/charting/react".
export {
  CHART_STYLES, Chart, DEFAULT_STATE, POINTER_MODES, SOURCES, clock, parseState, THEME_DEFAULTS,
  type ChartOptions, type ChartState, type ChartStyle, type ChartTheme, type CompareSeries, type ContextTarget, type Crosshair,
  type IndicatorInstance, type PlotStyle, type PointerMode, type Primitive, type PrimitiveContext, type Source,
} from "./chart.ts"
export { EXTENDABLE, FIB_LEVELS, LEVEL_TOOLS, TEXT_TOOLS, TOOLS, type Anchor, type Drawing, type DrawingType } from "./drawings.ts"
export {
  DEFAULT_RESOLUTIONS, RANGES, mergeBar, normalizeResolution, parseResolution, resample, resolutionLabel, resolutionMs, type RangeId, type Resolution,
} from "./intervals.ts"
export { computeIndicator, indicator, indicators, registerIndicator, type IndicatorDefinition, type Output, type Param } from "./indicators.ts"
export { limitPlot, number, rollingAverage, time, type Bar, type Candle, type Interval, type Values } from "./model.ts"
export { PRICE_MODES, formatPrice, setLocale, type PriceMode } from "./scale.ts"
export {
  FEATURES, checkConfig, createTradingChart, inferResolution, localLayoutStore,
  type Feature, type LayoutStore, type SavedItem, type SymbolResult, type TradingChartHandle, type TradingChartOptions,
} from "./ui.ts"
export {
  LINE_STYLES, createExecutionShape, createOrderLine, createPositionLine,
  type ExecutionDirection, type ExecutionShape, type ExecutionShapeOptions, type LineStyle, type OrderLine, type OrderLineOptions,
  type PositionLine, type PositionLineOptions, type PositionSide, type PrimitiveHost,
} from "./trading.ts"
export {
  addMarks, addPriceLines, addSessionBreaks, addVolumeProfile, addWatermark, averageClose, barInterval, dayBoundaries, MARK_POSITIONS,
  previousDayClose, PROFILE_MODES, rangeHighLow, visibleIndices, volumeProfile,
  type BarMark, type MarkOptions, type OverlayHandle, type OverlayHost, type PriceLineOptions, type ProfileRow,
  type SessionBreakOptions, type TimescaleMark, type VolumeProfile, type VolumeProfileOptions, type WatermarkOptions,
} from "./overlays.ts"
export { COLOR_BLIND, openChartSettings, openDialog, openDrawingSettings, openIndicatorSettings, toHex } from "./dialogs.ts"
export { MULTI_LAYOUTS, SYNC_OPTIONS, checkMultiOptions, createMultiChart, type MultiChartHandle, type MultiChartOptions, type MultiLayout, type SyncOption } from "./multi.ts"
export { setTranslations, t, type Translations } from "./i18n.ts"
export { UI_STRINGS } from "./strings.ts"
