import { SOURCES, THEME_DEFAULTS, type Chart, type ChartState, type ChartTheme, type IndicatorInstance, type PlotStyle } from "./chart.ts"
import { EXTENDABLE, FIB_LEVELS, LEVEL_TOOLS, LINE_STYLES, TEXT_TOOLS, TWO_FILL_TOOLS, isVariable, tool, type Drawing, type DrawingType, type LineStyle } from "./drawings.ts"
import { t } from "./i18n.ts"
import { computeIndicator, indicator } from "./indicators.ts"
import { PRICE_MODES, type PriceMode } from "./scale.ts"

type Child = Node | string | null | undefined | false
type Props = Record<string, string | number | boolean | EventListener | undefined>

function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag)
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === false) continue
    if (key.startsWith("on") && typeof value === "function") element.addEventListener(key.slice(2), value)
    else if (key === "className") element.className = String(value)
    else element.setAttribute(key, value === true ? "" : String(value))
  }
  element.append(...children.filter((child): child is Node | string => child !== null && child !== undefined && child !== false))
  return element
}

// ---- pure helpers ----

const CHANNEL = String.raw`(\d{1,3}(?:\.\d+)?)`
const RGB_COMMA = new RegExp(String.raw`^rgba?\(\s*${CHANNEL}\s*,\s*${CHANNEL}\s*,\s*${CHANNEL}\s*(?:,\s*[\d.]+%?\s*)?\)$`)
const RGB_SPACE = new RegExp(String.raw`^rgba?\(\s*${CHANNEL}\s+${CHANNEL}\s+${CHANNEL}\s*(?:/\s*[\d.]+%?\s*)?\)$`)

// <input type=color> only accepts #rrggbb. Alpha is dropped: the picker cannot show it.
export function toHex(color: string): string | null {
  const value = color.trim().toLowerCase()
  if (/^#[0-9a-f]{6}([0-9a-f]{2})?$/.test(value)) return value.slice(0, 7)
  if (/^#[0-9a-f]{3}$/.test(value)) return `#${value.slice(1).split("").map(c => c + c).join("")}`
  const match = RGB_COMMA.exec(value) ?? RGB_SPACE.exec(value)
  if (!match) return null
  const channels = match.slice(1, 4).map(Number)
  if (channels.some(c => c > 255)) return null
  return `#${channels.map(c => Math.round(c).toString(16).padStart(2, "0")).join("")}`
}

// Alpha of a colour in 0..1: #rrggbbaa, rgb(... / a) and rgba(..., a), with percentages. Opaque when absent.
export function toAlpha(color: string): number {
  const value = color.trim().toLowerCase()
  if (/^#[0-9a-f]{8}$/.test(value)) return Math.round(parseInt(value.slice(7), 16) / 255 * 100) / 100
  const inner = /^rgba?\((.*)\)$/.exec(value)?.[1]
  if (!inner) return 1
  // Alpha is the part after "/" (space syntax) or a fourth comma-separated value; three channels alone are opaque.
  const parts = inner.includes("/") ? inner.split("/") : inner.split(",")
  const raw = inner.includes("/") ? parts[1] : parts.length === 4 ? parts[3] : undefined
  if (raw === undefined) return 1
  const text = raw.trim()
  const alpha = text.endsWith("%") ? Number(text.slice(0, -1)) / 100 : Number(text)
  if (!(alpha >= 0 && alpha <= 1)) throw new Error(`alpha out of range in ${color}`)
  return alpha
}
// #rrggbb plus alpha as #rrggbbaa, which canvas and CSS both read. Opaque colours stay six digits.
export function withAlpha(hex: string, alpha: number): string {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error(`expected #rrggbb, got ${hex}`)
  if (!(alpha >= 0 && alpha <= 1)) throw new Error(`alpha must be 0 to 1, got ${alpha}`)
  return alpha >= 1 ? hex : `${hex}${Math.round(alpha * 255).toString(16).padStart(2, "0")}`
}

// Invalid input returns null so the caller can flag it; clamping would apply a value the user never typed.
export function readNumber(raw: string, min: number, max: number, integer = false): number | null {
  if (raw.trim() === "") return null
  const value = Number(raw)
  if (!Number.isFinite(value) || value < min || value > max) return null
  if (integer && !Number.isInteger(value)) return null
  return value
}

// Chart.update* spread the patch over the stored object, so a field `current` has and `target` lacks
// must be sent as an explicit undefined, or it survives the "restore".
export function restorePatch<T extends object, K extends keyof T>(target: T, current: T, fixed: readonly K[]): Partial<Omit<T, K>> {
  const skip: readonly PropertyKey[] = fixed
  const source = target as Record<string, unknown>
  const patch: Record<string, unknown> = {}
  for (const key of new Set([...Object.keys(target), ...Object.keys(current)])) if (!skip.includes(key)) patch[key] = source[key]
  return patch as Partial<Omit<T, K>>
}

// datetime-local has no zone; the dialog edits UTC so a saved layout reads the same everywhere.
export const toUtcInput = (ms: number) => new Date(ms).toISOString().slice(0, 19)
export function fromUtcInput(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?$/.test(value)) return null
  const ms = Date.parse(`${value}Z`)
  return Number.isFinite(ms) ? ms : null
}

export type ExtendSides = { left: boolean; right: boolean }
export function extendSides(extend: Drawing["extend"]): ExtendSides {
  switch (extend) {
    case undefined: return { left: false, right: false }
    case "left": return { left: true, right: false }
    case "right": return { left: false, right: true }
    case "both": return { left: true, right: true }
    default: { const exhaustive: never = extend; throw new Error(`unknown extend ${String(exhaustive)}`) }
  }
}
export const toExtend = ({ left, right }: ExtendSides): Drawing["extend"] => left && right ? "both" : left ? "left" : right ? "right" : undefined

function priceModeLabel(mode: PriceMode) {
  switch (mode) {
    case "linear": return t("Linear")
    case "log": return t("Logarithmic")
    case "percent": return t("Percent")
    default: { const exhaustive: never = mode; throw new Error(`unknown price mode ${String(exhaustive)}`) }
  }
}

export function lineStyleName(style: LineStyle) {
  switch (style) {
    case "solid": return t("Solid")
    case "dashed": return t("Dashed")
    case "dotted": return t("Dotted")
    default: { const exhaustive: never = style; throw new Error(`unknown line style ${String(exhaustive)}`) }
  }
}

// Tools whose geometry fills a shape in the drawing colour; drawings.geometry() only recolours those shapes.
// price_range, date_price_range and the positions fill with up/down colours, so a fill setting would do nothing there.
const POSITIONS: ReadonlySet<DrawingType> = new Set<DrawingType>(["long_position", "short_position"])
export const FILL_TOOLS: ReadonlySet<DrawingType> = new Set<DrawingType>([
  "rectangle", "ellipse", "circle", "triangle", "rotated_rectangle", "parallel_channel", "regression_trend", "flat_top_bottom", "disjoint_channel",
  "fib_channel", "fib_fan", "gann_box", "gannbox_square", "gannbox_fixed", "xabcd", "cypher_pattern", "head_shoulders", "triangle_pattern", "projection",
])

// ---- dialog shell ----

export type DialogTab = { label: string; body: HTMLElement }
export type DialogActions = { onOk(): void; onCancel?(): void }

let dialogCount = 0
const FIELDS = "input, select, textarea"

export function openDialog(host: HTMLElement, title: string, tabs: DialogTab[], actions: DialogActions): { close(): void } {
  if (!tabs.length) throw new Error("dialog needs at least one tab")
  const id = `gc-dialog-${++dialogCount}`
  let done = false
  const tabButtons = tabs.map((tab, i) => h("button", {
    type: "button", role: "tab", className: "gc-dialog-tab", id: `${id}-tab-${i}`, "aria-controls": `${id}-panel-${i}`, onclick: () => select(i),
  }, tab.label))
  const panels = tabs.map((tab, i) => h("div", { role: "tabpanel", className: "gc-dialog-panel", id: `${id}-panel-${i}`, "aria-labelledby": `${id}-tab-${i}` }, tab.body))
  const select = (index: number, focus = false) => {
    tabButtons.forEach((button, i) => {
      button.setAttribute("aria-selected", String(i === index))
      button.tabIndex = i === index ? 0 : -1
    })
    panels.forEach((panel, i) => { panel.hidden = i !== index })
    if (focus) tabButtons[index]!.focus()
  }
  const strip = h("div", { role: "tablist", className: "gc-dialog-tabs", "aria-label": title }, ...tabButtons)
  strip.addEventListener("keydown", event => {
    const current = tabButtons.findIndex(button => button.getAttribute("aria-selected") === "true")
    const last = tabButtons.length - 1
    const next = event.key === "ArrowRight" ? (current + 1) % tabs.length : event.key === "ArrowLeft" ? (current - 1 + tabs.length) % tabs.length
      : event.key === "Home" ? 0 : event.key === "End" ? last : null
    if (next === null) return
    event.preventDefault()
    select(next, true)
  })

  const dialog = h("dialog", { className: "gc-dialog", "aria-labelledby": `${id}-title` },
    h("header", { className: "gc-dialog-head" },
      h("h2", { id: `${id}-title` }, title),
      h("button", { type: "button", className: "gc-btn gc-dialog-x", "aria-label": t("Close dialog"), onclick: () => cancel() }, "×")),
    tabs.length > 1 ? strip : null,
    h("div", { className: "gc-dialog-body" }, ...panels),
    h("footer", { className: "gc-dialog-foot" },
      h("button", { type: "button", className: "gc-btn gc-dialog-cancel", onclick: () => cancel() }, t("Cancel")),
      h("button", { type: "button", className: "gc-btn gc-dialog-ok", onclick: () => ok() }, t("Ok"))))

  const finish = () => { if (dialog.open) dialog.close(); dialog.remove() }
  const cancel = () => {
    if (done) return
    done = true
    actions.onCancel?.()
    finish()
  }
  const ok = () => {
    if (done) return
    // Invalid fields were never applied; closing now would silently keep the last valid value.
    const invalid = panels.findIndex(panel => panel.querySelector('[aria-invalid="true"]'))
    if (invalid >= 0) {
      select(invalid)
      panels[invalid]!.querySelector<HTMLElement>('[aria-invalid="true"]')!.focus()
      return
    }
    actions.onOk()
    done = true
    finish()
  }
  // Escape fires "cancel" then "close"; the browser may skip a prevented cancel, so "close" is the one place it is handled.
  dialog.addEventListener("close", () => cancel())

  select(0)
  host.append(dialog)
  dialog.showModal()
  ;(panels[0]!.querySelector<HTMLElement>(FIELDS) ?? dialog.querySelector<HTMLElement>(".gc-dialog-ok")!).focus()
  return { close() { done = true; finish() } }
}

// ---- form controls ----

const NEUTRAL = "#808080"

function row(label: string, ...controls: Node[]) {
  if (controls.length === 1) return h("label", { className: "gc-dialog-row" }, h("span", {}, label), controls[0]!)
  return h("div", { className: "gc-dialog-row", role: "group", "aria-label": label }, h("span", {}, label), h("div", { className: "gc-dialog-controls" }, ...controls))
}

function numberField(value: number, min: number, max: number, step: number | "any", onValid: (value: number) => void, label?: string) {
  const input = h("input", { type: "number", className: "gc-field", value, min, max, step, "aria-label": label })
  const integer = typeof step === "number" && Number.isInteger(step)
  input.addEventListener("input", () => {
    const parsed = readNumber(input.value, min, max, integer)
    input.setAttribute("aria-invalid", String(parsed === null))
    if (parsed !== null) onValid(parsed)
  })
  return input
}

function choice<T extends string>(options: readonly (readonly [T, string])[], value: T, onPick: (value: T) => void, label?: string) {
  const element = h("select", { className: "gc-field", "aria-label": label }, ...options.map(([key, text]) => h("option", { value: key }, text)))
  element.value = value
  element.addEventListener("change", () => {
    const picked = options.find(([key]) => key === element.value)
    if (!picked) throw new Error(`unknown option ${element.value}; allowed: ${options.map(([key]) => key).join(", ")}`)
    onPick(picked[0])
  })
  return element
}

// An integer select with a leading "Default" entry, which clears the field instead of guessing the engine's default.
function sizeChoice(sizes: readonly number[], value: number | undefined, onPick: (value: number | undefined) => void, label?: string) {
  const all = value === undefined || sizes.includes(value) ? sizes : [...sizes, value].sort((a, b) => a - b)
  const options: (readonly [string, string])[] = [["", t("Default")], ...all.map(size => [String(size), String(size)] as const)]
  return choice(options, value === undefined ? "" : String(value), picked => onPick(picked === "" ? undefined : Number(picked)), label)
}

function checkbox(checked: boolean, onToggle: (checked: boolean) => void, label?: string) {
  const input = h("input", { type: "checkbox", "aria-label": label })
  input.checked = checked
  input.addEventListener("change", () => onToggle(input.checked))
  return input
}

// A native colour input has no alpha, so an opacity slider rides along. Fill rows pass alpha: false (they have their own).
function colorField(initial: Picked, onPick: (color: string) => void, label?: string, alpha = true) {
  const input = h("input", { type: "color", className: "gc-dialog-color", "aria-label": label })
  input.value = initial.hex
  if (!alpha) {
    input.addEventListener("input", () => onPick(input.value))
    return input
  }
  const range = h("input", { type: "range", min: 0, max: 100, step: 1, className: "gc-dialog-alpha", "aria-label": t("{label} opacity", { label: label ?? t("Colour") }) })
  range.value = String(Math.round(initial.alpha * 100))
  const emit = () => onPick(withAlpha(input.value, Number(range.value) / 100))
  input.addEventListener("input", emit)
  range.addEventListener("input", emit)
  return h("span", { className: "gc-dialog-colorpair" }, input, range)
}

// Resolves var(), light-dark() and named colours the way the chart sees them, so the picker opens on the real colour.
type Picked = { hex: string; alpha: number }
function resolveColor(host: HTMLElement, css: string): Picked {
  const probe = h("span", { hidden: true })
  probe.style.color = css
  host.append(probe)
  const color = getComputedStyle(probe).color
  probe.remove()
  const hex = toHex(color)
  return hex ? { hex, alpha: toAlpha(color) } : { hex: NEUTRAL, alpha: 1 }
}

const pickerValue = (host: HTMLElement, color: string | undefined, fallback: string): Picked => {
  if (color === undefined) return resolveColor(host, fallback)
  const hex = toHex(color)
  return hex ? { hex, alpha: toAlpha(color) } : resolveColor(host, color)
}

const panel = (...children: Child[]) => h("div", { className: "gc-dialog-form" }, ...children)

// ---- indicator settings ----

export function openIndicatorSettings(host: HTMLElement, chart: Chart, uid: string) {
  const snapshot = chart.state.indicators
  const original = snapshot.find(item => item.uid === uid)
  if (!original) throw new Error(`no indicator ${uid}`)
  const definition = indicator(original.id)
  let edited: IndicatorInstance = structuredClone(original)
  // Previews skip undo history; Ok records the whole edit as one step.
  const update = (patch: Partial<IndicatorInstance>) => {
    edited = { ...edited, ...patch }
    chart.setState({ indicators: snapshot.map(item => item.uid === uid ? edited : item) }, { history: false })
  }
  const setPlot = (key: string, patch: PlotStyle) => {
    const merged: PlotStyle = { ...edited.plots?.[key], ...patch }
    const style: PlotStyle = {
      ...merged.color !== undefined ? { color: merged.color } : {}, ...merged.width !== undefined ? { width: merged.width } : {}, ...merged.hidden ? { hidden: true } : {},
    }
    const plots = { ...edited.plots }
    if (Object.keys(style).length) plots[key] = style
    else delete plots[key]
    update({ plots: Object.keys(plots).length ? plots : undefined })
  }

  const inputs = panel(
    ...definition.params.map(param => row(t(param.label), numberField(edited.params[param.key] ?? param.default, param.min, param.max, param.step,
      value => update({ params: { ...edited.params, [param.key]: value } })))),
    row(t("Source"), choice(SOURCES.map(source => [source, source] as const), edited.source ?? "close", source => update({ source: source === "close" ? undefined : source }))),
  )

  // Outputs are fixed by the definition, so an empty series lists their keys without real bars.
  const outputs = computeIndicator(original.id, [], original.params, original.symbol === undefined ? undefined : [])
  const palette = THEME_DEFAULTS.palette
  const style = panel(...outputs.map((output, i) => {
    const plot = edited.plots?.[output.key]
    // Approximation: the chart hands out palette slots across every plot in a pane, so this is the likely colour, not a guaranteed one.
    const slot = i % palette.length
    const label = t(output.label)
    return row(label,
      checkbox(!plot?.hidden, visible => setPlot(output.key, { hidden: !visible }), t("{label} visible", { label })),
      colorField(pickerValue(host, plot?.color, `var(--gc-palette-${slot + 1}, ${palette[slot]})`), color => setPlot(output.key, { color }), t("{label} colour", { label })),
      sizeChoice([1, 2, 3, 4], plot?.width, width => setPlot(output.key, { width }), t("{label} width", { label })))
  }))

  const panes = [["price", t("Price chart")], ["own", t("Own pane")]] as const
  const visibility = panel(row(t("Pane"), choice(panes, edited.pane ?? definition.pane, pane => update({ pane: pane === definition.pane ? undefined : pane }))))

  return openDialog(host, t(definition.name), [{ label: t("Inputs"), body: inputs }, { label: t("Style"), body: style }, { label: t("Visibility"), body: visibility }], {
    onOk() {
      chart.setState({ indicators: snapshot }, { history: false })
      chart.updateIndicator(uid, restorePatch(edited, original, ["uid", "id"]))
    },
    onCancel() { chart.setState({ indicators: snapshot }, { history: false }) },
  })
}

// ---- drawing settings ----

const FONT_SIZES = [10, 11, 12, 13, 14, 16, 18, 20, 24, 28, 32]
const MAX_LEVELS = 24
const LEVEL_MIN = -10, LEVEL_MAX = 10
// Prices only need to be finite; the bound keeps the input's min/max meaningful.
const PRICE_LIMIT = 1e15

export function openDrawingSettings(host: HTMLElement, chart: Chart, id: string) {
  const snapshot = chart.state.drawings
  const original = snapshot.find(item => item.id === id)
  if (!original) throw new Error(`no drawing ${id}`)
  const type = original.type
  let edited: Drawing = structuredClone(original)
  const update = (patch: Partial<Drawing>) => {
    edited = { ...edited, ...patch }
    chart.setState({ drawings: snapshot.map(item => item.id === id ? edited : item) }, { history: false })
  }

  const widths = Number.isInteger(edited.width) ? [1, 2, 3, 4, 5, 6, 7, 8] : [1, 2, 3, 4, 5, 6, 7, 8, edited.width].sort((a, b) => a - b)
  const sides = extendSides(edited.extend)
  const opacity = h("input", { type: "range", min: 0, max: 1, step: 0.05, "aria-label": t("Fill opacity") })
  opacity.value = String(edited.fillOpacity ?? 0.15)
  const opacityText = h("output", { className: "gc-meta" }, `${Math.round(Number(opacity.value) * 100)}%`)
  opacity.addEventListener("input", () => {
    opacityText.textContent = `${Math.round(Number(opacity.value) * 100)}%`
    update({ fillOpacity: Number(opacity.value) })
  })
  const style = panel(
    row(t("Colour"), colorField(pickerValue(host, edited.color, NEUTRAL), color => update({ color }))),
    row(t("Width"), choice(widths.map(width => [String(width), String(width)] as const), String(edited.width), width => update({ width: Number(width) }))),
    row(t("Line style"), choice(LINE_STYLES.map(line => [line, lineStyleName(line)] as const), edited.style, line => update({ style: line }))),
    FILL_TOOLS.has(type) && row(t("Fill"), colorField(pickerValue(host, edited.fill ?? edited.color, NEUTRAL), fill => update({ fill }), t("Fill colour"), false), opacity, opacityText),
    TWO_FILL_TOOLS.has(type) && row(POSITIONS.has(type) ? t("Target fill") : t("Rising fill"),
      colorField(pickerValue(host, edited.fill, "var(--gc-up)"), fill => update({ fill }), POSITIONS.has(type) ? t("Target fill colour") : t("Rising fill colour"), false), opacity, opacityText),
    TWO_FILL_TOOLS.has(type) && row(POSITIONS.has(type) ? t("Stop fill") : t("Falling fill"),
      colorField(pickerValue(host, edited.fillDown, "var(--gc-down)"), fillDown => update({ fillDown }), POSITIONS.has(type) ? t("Stop fill colour") : t("Falling fill colour"), false)),
    EXTENDABLE.has(type) && row(t("Extend"),
      h("label", { className: "gc-dialog-check" }, checkbox(sides.left, left => { sides.left = left; update({ extend: toExtend(sides) }) }), t("Left")),
      h("label", { className: "gc-dialog-check" }, checkbox(sides.right, right => { sides.right = right; update({ extend: toExtend(sides) }) }), t("Right"))),
  )
  const tabs: DialogTab[] = [{ label: t("Style"), body: style }]

  if (TEXT_TOOLS.has(type)) {
    const text = h("textarea", { className: "gc-field gc-dialog-text", rows: 3 })
    text.value = edited.text
    text.addEventListener("input", () => update({ text: text.value }))
    tabs.push({ label: t("Text"), body: panel(
      row(t("Text"), text),
      row(t("Font size"), sizeChoice(FONT_SIZES, edited.fontSize, fontSize => update({ fontSize }))),
      row(t("Bold"), checkbox(edited.bold ?? false, bold => update({ bold: bold || undefined }))),
      row(t("Italic"), checkbox(edited.italic ?? false, italic => update({ italic: italic || undefined }))),
    ) })
  }

  if (LEVEL_TOOLS.has(type)) {
    const list = h("div", { className: "gc-dialog-levels" })
    const add = h("button", { type: "button", className: "gc-btn" }, t("Add level"))
    const render = () => {
      const levels = edited.levels ?? FIB_LEVELS
      list.replaceChildren(...levels.map((level, i) => h("div", { className: "gc-dialog-level" },
        numberField(level, LEVEL_MIN, LEVEL_MAX, "any", value => update({ levels: (edited.levels ?? FIB_LEVELS).map((old, j) => j === i ? value : old) }), t("Level {n}", { n: i + 1 })),
        h("button", { type: "button", className: "gc-btn", "aria-label": t("Remove level {n}", { n: i + 1 }), onclick: () => {
          update({ levels: (edited.levels ?? FIB_LEVELS).filter((_, j) => j !== i) })
          render()
        } }, "−"))))
      add.disabled = levels.length >= MAX_LEVELS
    }
    add.addEventListener("click", () => {
      const levels = edited.levels ?? FIB_LEVELS
      if (levels.length >= MAX_LEVELS) return
      update({ levels: [...levels, Math.min(LEVEL_MAX, (levels.at(-1) ?? 0) + 0.5)] })
      render()
    })
    const reset = h("button", { type: "button", className: "gc-btn", onclick: () => { update({ levels: undefined }); render() } }, t("Reset"))
    render()
    tabs.push({ label: t("Levels"), body: panel(list, h("div", { className: "gc-dialog-controls" }, add, reset)) })
  }

  // Freehand and polyline tools carry up to MAX_POINTS anchors: a field per point is not an editor anyone wants.
  if (!isVariable(type)) {
    const setPoint = (i: number, patch: { time?: number; price?: number }) => update({ points: edited.points.map((point, j) => j === i ? { ...point, ...patch } : point) })
    tabs.push({ label: t("Coordinates"), body: panel(...original.points.map((point, i) => {
      const time = h("input", { type: "datetime-local", className: "gc-field", step: 1, "aria-label": t("Point {n} time (UTC)", { n: i + 1 }) })
      time.value = toUtcInput(point.time)
      time.addEventListener("input", () => {
        const ms = fromUtcInput(time.value)
        time.setAttribute("aria-invalid", String(ms === null))
        if (ms !== null) setPoint(i, { time: ms })
      })
      return row(t("Point {n}", { n: i + 1 }), time, numberField(point.price, -PRICE_LIMIT, PRICE_LIMIT, "any", price => setPoint(i, { price }), t("Point {n} price", { n: i + 1 })))
    })) })
  }

  return openDialog(host, t(tool(type).label), tabs, {
    onOk() {
      chart.setState({ drawings: snapshot }, { history: false })
      // updateDrawing always records an undo step, so skip it when nothing changed.
      if (JSON.stringify(edited) !== JSON.stringify(original)) chart.updateDrawing(id, restorePatch(edited, original, ["id", "type"]))
    },
    onCancel() { chart.setState({ drawings: snapshot }, { history: false }) },
  })
}

// ---- chart settings ----

type ThemeColor = Exclude<keyof ChartTheme, "palette" | "font">
type ScaleState = Pick<ChartState, "invert" | "priceMode" | "volume">

export const COLOR_BLIND = { up: "#2962ff", down: "#ff6d00" } as const
export function openChartSettings(host: HTMLElement, chart: Chart, current: { theme: Partial<ChartTheme> }, onSave: (theme: Partial<ChartTheme>) => void) {
  const original = { ...current.theme }
  let theme: Partial<ChartTheme> = { ...original }
  const scales: ScaleState = { invert: chart.state.invert, priceMode: chart.state.priceMode, volume: chart.state.volume }
  let edited: ScaleState = { ...scales }
  const setScale = (patch: Partial<ScaleState>) => {
    edited = { ...edited, ...patch }
    chart.setState(edited, { history: false })
  }
  const color = (key: ThemeColor, label: string) =>
    row(label, colorField(pickerValue(host, theme[key], `var(--gc-${key}, ${THEME_DEFAULTS[key]})`), hex => {
      theme = { ...theme, [key]: hex }
      chart.setTheme(theme)
    }, label))

  const symbol = panel(color("up", t("Up colour")), color("down", t("Down colour")))
  // Blue/orange reads apart under the common red-green deficiencies, where the default green/red does not.
  const presets = [["default", t("Green / red")], ["colorblind", t("Blue / orange")]] as const
  symbol.prepend(row(t("Preset"), choice(presets, theme.up === COLOR_BLIND.up && theme.down === COLOR_BLIND.down ? "colorblind" : "default", preset => {
    const { up: _up, down: _down, ...rest } = theme
    theme = preset === "colorblind" ? { ...rest, ...COLOR_BLIND } : rest
    chart.setTheme(theme)
    const colors = symbol.querySelectorAll<HTMLInputElement>("input[type=color]")
    const alphas = symbol.querySelectorAll<HTMLInputElement>("input[type=range]")
    ;(["up", "down"] as const).forEach((key, i) => {
      const picked = pickerValue(host, theme[key], `var(--gc-${key}, ${THEME_DEFAULTS[key]})`)
      colors[i]!.value = picked.hex
      alphas[i]!.value = String(Math.round(picked.alpha * 100))
    })
  })))
  const canvas = panel(color("background", t("Background")), color("grid", t("Grid")), color("crosshair", t("Crosshair")), color("text", t("Text")))
  const scaleTab = panel(
    row(t("Invert scale"), checkbox(edited.invert, invert => setScale({ invert }))),
    row(t("Price scale"), choice(PRICE_MODES.map(mode => [mode, priceModeLabel(mode)] as const), edited.priceMode, priceMode => setScale({ priceMode }))),
    row(t("Volume"), checkbox(edited.volume, volume => setScale({ volume }))),
  )

  return openDialog(host, t("Chart settings"), [{ label: t("Symbol"), body: symbol }, { label: t("Canvas"), body: canvas }, { label: t("Scales"), body: scaleTab }], {
    onOk() {
      chart.setState(scales, { history: false })
      chart.setState(edited)
      onSave(theme)
    },
    onCancel() {
      chart.setState(scales, { history: false })
      chart.setTheme(original)
    },
  })
}
