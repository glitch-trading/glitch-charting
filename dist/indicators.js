const isNumber = (value) => value != null;
const nulls = (length) => Array.from({ length }, () => null);
function assertLength(length) {
    if (!Number.isInteger(length) || length < 1)
        throw new Error(`length must be a positive integer, got ${length}`);
}
// Element-wise op; null in any input yields null.
function zip(a, b, fn) {
    if (a.length !== b.length)
        throw new Error(`series lengths differ: ${a.length} vs ${b.length}`);
    return a.map((x, i) => { const y = b[i]; return x == null || y == null ? null : fn(x, y); });
}
const map = (a, fn) => a.map(x => x == null ? null : fn(x));
// Fixed window ending at each index; any null in the window yields null.
function rolling(src, length, fn) {
    assertLength(length);
    return src.map((_, i) => {
        if (i + 1 < length)
            return null;
        const window = src.slice(i + 1 - length, i + 1);
        return window.every(isNumber) ? fn(window) : null;
    });
}
const sum = (values) => values.reduce((total, value) => total + value, 0);
const mean = (values) => sum(values) / values.length;
// Positive `by` moves values forward in time; values pushed past either end are dropped.
function shift(src, by) {
    return src.map((_, i) => src[i - by] ?? null);
}
// Seeded with the SMA of the first full window of consecutive non-null values; a null resets the seed.
function smooth(src, length, alpha) {
    assertLength(length);
    const out = nulls(src.length);
    let prev = null;
    let run = 0;
    let total = 0;
    for (let i = 0; i < src.length; i++) {
        const value = src[i];
        if (value == null) {
            prev = null;
            run = 0;
            total = 0;
            continue;
        }
        if (prev != null)
            prev = alpha * value + (1 - alpha) * prev;
        else {
            run++;
            total += value;
            if (run < length)
                continue;
            prev = total / length;
        }
        out[i] = prev;
    }
    return out;
}
export const sma = (src, length) => rolling(src, length, mean);
export const ema = (src, length) => smooth(src, length, 2 / (length + 1));
// Wilder's smoothing.
export const rma = (src, length) => smooth(src, length, 1 / length);
export const wma = (src, length) => {
    const weight = length * (length + 1) / 2;
    return rolling(src, length, window => window.reduce((total, value, i) => total + value * (i + 1), 0) / weight);
};
// Population standard deviation, as Bollinger defines it.
export const stdev = (src, length) => rolling(src, length, window => {
    const m = mean(window);
    return Math.sqrt(window.reduce((total, value) => total + (value - m) ** 2, 0) / window.length);
});
export const highest = (src, length) => rolling(src, length, window => Math.max(...window));
export const lowest = (src, length) => rolling(src, length, window => Math.min(...window));
// The first bar has no previous close, so its range is high - low.
export function trueRange(high, low, close) {
    if (high.length !== low.length || high.length !== close.length)
        throw new Error("high, low and close lengths differ");
    return high.map((h, i) => {
        const l = low[i];
        if (h == null || l == null)
            return null;
        if (i === 0)
            return h - l;
        const pc = close[i - 1];
        return pc == null ? null : Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc));
    });
}
const closes = (bars) => bars.map(bar => bar.close);
const highs = (bars) => bars.map(bar => bar.high);
const lows = (bars) => bars.map(bar => bar.low);
const hlc3 = (bars) => bars.map(bar => (bar.high + bar.low + bar.close) / 3);
// Missing volume counts as no trading in every volume-weighted formula.
const volumes = (bars) => bars.map(bar => bar.volume ?? 0);
const atrOf = (bars, length) => rma(trueRange(highs(bars), lows(bars), closes(bars)), length);
const change = (src, length = 1) => src.map((value, i) => {
    const prev = src[i - length];
    return value == null || prev == null ? null : value - prev;
});
const ratio = (a, b) => b === 0 ? null : a / b;
function stochastic(close, high, low, length) {
    const hh = highest(high, length);
    const ll = lowest(low, length);
    return close.map((c, i) => {
        const h = hh[i];
        const l = ll[i];
        // A flat window has no position within its range.
        return c == null || h == null || l == null || h === l ? null : 100 * (c - l) / (h - l);
    });
}
function rsiOf(src, length) {
    const delta = change(src);
    const gain = rma(map(delta, d => Math.max(d, 0)), length);
    const loss = rma(map(delta, d => Math.max(-d, 0)), length);
    return zip(gain, loss, (g, l) => l === 0 ? (g === 0 ? 50 : 100) : 100 - 100 / (1 + g / l));
}
const param = (key, label, value, min, max, step) => ({ key, label, default: value, min, max, step });
const length = (value, key = "length", label = "Length") => param(key, label, value, 1, 1000, 1);
const mult = (value, key = "mult", label = "Multiplier") => param(key, label, value, 0.1, 20, 0.1);
function get(params, key) {
    const value = params[key];
    if (value === undefined)
        throw new Error(`missing param "${key}"`);
    return value;
}
const line = (key, label, values) => ({ key, label, kind: "line", values });
function movingAverage(id, name, fn) {
    return { id, name, pane: "price", params: [length(20)], compute: (bars, p) => [line(id, name, fn(closes(bars), get(p, "length")))] };
}
const hma = (src, n) => {
    const half = wma(src, Math.max(1, Math.floor(n / 2)));
    const full = wma(src, n);
    return wma(zip(half, full, (h, f) => 2 * h - f), Math.max(1, Math.floor(Math.sqrt(n))));
};
function vwap(bars) {
    const day = 86_400_000;
    let current = Number.NaN;
    let pv = 0;
    let vol = 0;
    return bars.map(bar => {
        const d = Math.floor(bar.time / day);
        if (d !== current) {
            current = d;
            pv = 0;
            vol = 0;
        }
        const v = bar.volume ?? 0;
        pv += v * (bar.high + bar.low + bar.close) / 3;
        vol += v;
        return vol === 0 ? null : pv / vol;
    });
}
function psar(bars, start, increment, max) {
    const out = nulls(bars.length);
    if (bars.length < 2)
        return out;
    let long = bars[1].close >= bars[0].close;
    let sar = long ? bars[0].low : bars[0].high;
    let ep = long ? bars[0].high : bars[0].low;
    let af = start;
    for (let i = 1; i < bars.length; i++) {
        const bar = bars[i];
        const prev = [bars[i - 1], bars[i - 2]].filter(b => b !== undefined);
        let next = sar + af * (ep - sar);
        if (long) {
            // SAR may never sit inside the prior two bars' range.
            next = Math.min(next, ...prev.map(b => b.low));
            if (bar.low < next) {
                long = false;
                next = ep;
                ep = bar.low;
                af = start;
            }
            else if (bar.high > ep) {
                ep = bar.high;
                af = Math.min(af + increment, max);
            }
        }
        else {
            next = Math.max(next, ...prev.map(b => b.high));
            if (bar.high > next) {
                long = true;
                next = ep;
                ep = bar.high;
                af = start;
            }
            else if (bar.low < ep) {
                ep = bar.low;
                af = Math.min(af + increment, max);
            }
        }
        sar = next;
        out[i] = sar;
    }
    return out;
}
// Two lines, one per direction, each null while the other direction holds; the renderer needs no trend state.
function supertrend(bars, atrLength, factor) {
    const atr = atrOf(bars, atrLength);
    const up = nulls(bars.length);
    const down = nulls(bars.length);
    let upper = null;
    let lower = null;
    let rising = true;
    for (let i = 0; i < bars.length; i++) {
        const a = atr[i];
        const bar = bars[i];
        if (a == null) {
            upper = lower = null;
            continue;
        }
        const mid = (bar.high + bar.low) / 2;
        const basicUpper = mid + factor * a;
        const basicLower = mid - factor * a;
        const pc = bars[i - 1]?.close;
        const nextUpper = upper == null || pc === undefined || basicUpper < upper || pc > upper ? basicUpper : upper;
        const nextLower = lower == null || pc === undefined || basicLower > lower || pc < lower ? basicLower : lower;
        if (upper == null)
            rising = bar.close >= mid;
        else if (rising && bar.close < nextLower)
            rising = false;
        else if (!rising && bar.close > nextUpper)
            rising = true;
        upper = nextUpper;
        lower = nextLower;
        if (rising)
            up[i] = lower;
        else
            down[i] = upper;
    }
    return { up, down };
}
function adx(bars, length, smoothing) {
    const plusDm = bars.map((bar, i) => {
        const prev = bars[i - 1];
        if (!prev)
            return null;
        const up = bar.high - prev.high;
        const down = prev.low - bar.low;
        return up > down && up > 0 ? up : 0;
    });
    const minusDm = bars.map((bar, i) => {
        const prev = bars[i - 1];
        if (!prev)
            return null;
        const up = bar.high - prev.high;
        const down = prev.low - bar.low;
        return down > up && down > 0 ? down : 0;
    });
    // Directional movement needs a previous bar, so the first true range is excluded too.
    const tr = rma(trueRange(highs(bars), lows(bars), closes(bars)).map((v, i) => i === 0 ? null : v), length);
    const plus = zip(rma(plusDm, length), tr, (dm, t) => ratio(100 * dm, t));
    const minus = zip(rma(minusDm, length), tr, (dm, t) => ratio(100 * dm, t));
    // No directional movement either way means no trend strength, not an undefined one.
    const dx = zip(plus, minus, (p, m) => p + m === 0 ? 0 : 100 * Math.abs(p - m) / (p + m));
    return { adx: rma(dx, smoothing), plus, minus };
}
function aroon(bars, n) {
    const window = n + 1;
    const since = (values, pick) => {
        let best = values.length - 1;
        for (let j = values.length - 2; j >= 0; j--)
            if (pick(values[j], values[best]))
                best = j;
        return values.length - 1 - best;
    };
    return {
        up: rolling(highs(bars), window, w => 100 * (n - since(w, (a, b) => a > b)) / n),
        down: rolling(lows(bars), window, w => 100 * (n - since(w, (a, b) => a < b)) / n),
    };
}
export const indicators = [
    movingAverage("sma", "Simple moving average", sma),
    movingAverage("ema", "Exponential moving average", ema),
    movingAverage("wma", "Weighted moving average", wma),
    movingAverage("hma", "Hull moving average", hma),
    {
        id: "vwma", name: "Volume-weighted moving average", pane: "price", params: [length(20)],
        compute: (bars, p) => {
            const n = get(p, "length");
            const vol = volumes(bars);
            const pv = bars.map((bar, i) => bar.close * vol[i]);
            return [line("vwma", "VWMA", zip(rolling(pv, n, sum), rolling(vol, n, sum), ratio))];
        },
    },
    { id: "vwap", name: "VWAP", pane: "price", params: [], compute: bars => [line("vwap", "VWAP", vwap(bars))] },
    {
        id: "bb", name: "Bollinger Bands", pane: "price", params: [length(20), mult(2)],
        compute: (bars, p) => {
            const basis = sma(closes(bars), get(p, "length"));
            const dev = map(stdev(closes(bars), get(p, "length")), d => d * get(p, "mult"));
            return [
                line("basis", "Basis", basis),
                line("upper", "Upper", zip(basis, dev, (b, d) => b + d)),
                line("lower", "Lower", zip(basis, dev, (b, d) => b - d)),
            ];
        },
    },
    {
        id: "keltner", name: "Keltner Channels", pane: "price", params: [length(20), length(10, "atrLength", "ATR length"), mult(2)],
        compute: (bars, p) => {
            const basis = ema(closes(bars), get(p, "length"));
            const range = map(atrOf(bars, get(p, "atrLength")), a => a * get(p, "mult"));
            return [
                line("basis", "Basis", basis),
                line("upper", "Upper", zip(basis, range, (b, r) => b + r)),
                line("lower", "Lower", zip(basis, range, (b, r) => b - r)),
            ];
        },
    },
    {
        id: "donchian", name: "Donchian Channels", pane: "price", params: [length(20)],
        compute: (bars, p) => {
            const upper = highest(highs(bars), get(p, "length"));
            const lower = lowest(lows(bars), get(p, "length"));
            return [line("upper", "Upper", upper), line("lower", "Lower", lower), line("basis", "Basis", zip(upper, lower, (u, l) => (u + l) / 2))];
        },
    },
    {
        id: "ichimoku", name: "Ichimoku Cloud", pane: "price",
        params: [
            length(9, "conversion", "Conversion length"), length(26, "base", "Base length"),
            length(52, "spanB", "Span B length"), length(26, "displacement", "Displacement"),
        ],
        compute: (bars, p) => {
            const mid = (n) => zip(highest(highs(bars), n), lowest(lows(bars), n), (h, l) => (h + l) / 2);
            const conversion = mid(get(p, "conversion"));
            const base = mid(get(p, "base"));
            const d = get(p, "displacement");
            return [
                line("conversion", "Conversion", conversion),
                line("base", "Base", base),
                line("spanA", "Leading span A", shift(zip(conversion, base, (c, b) => (c + b) / 2), d)),
                line("spanB", "Leading span B", shift(mid(get(p, "spanB")), d)),
                line("lagging", "Lagging span", shift(closes(bars), -d)),
            ];
        },
    },
    {
        id: "psar", name: "Parabolic SAR", pane: "price",
        params: [param("start", "Start", 0.02, 0.001, 1, 0.001), param("increment", "Increment", 0.02, 0.001, 1, 0.001), param("max", "Maximum", 0.2, 0.001, 1, 0.001)],
        compute: (bars, p) => [{ key: "psar", label: "SAR", kind: "dots", values: psar(bars, get(p, "start"), get(p, "increment"), get(p, "max")) }],
    },
    {
        id: "supertrend", name: "Supertrend", pane: "price", params: [length(10, "atrLength", "ATR length"), mult(3, "factor", "Factor")],
        compute: (bars, p) => {
            const { up, down } = supertrend(bars, get(p, "atrLength"), get(p, "factor"));
            return [line("up", "Up trend", up), line("down", "Down trend", down)];
        },
    },
    {
        id: "envelope", name: "Moving average envelope", pane: "price", params: [length(20), param("percent", "Percent", 2.5, 0.1, 50, 0.1)],
        compute: (bars, p) => {
            const basis = sma(closes(bars), get(p, "length"));
            const k = get(p, "percent") / 100;
            return [line("basis", "Basis", basis), line("upper", "Upper", map(basis, b => b * (1 + k))), line("lower", "Lower", map(basis, b => b * (1 - k)))];
        },
    },
    {
        id: "volume", name: "Volume", pane: "own", params: [length(20)],
        compute: (bars, p) => {
            const volume = bars.map(bar => bar.volume);
            return [{ key: "volume", label: "Volume", kind: "histogram", values: volume }, line("ma", "Volume MA", sma(volumes(bars), get(p, "length")))];
        },
    },
    {
        id: "rsi", name: "Relative Strength Index", pane: "own", params: [length(14)], levels: [30, 70], range: [0, 100],
        compute: (bars, p) => [line("rsi", "RSI", rsiOf(closes(bars), get(p, "length")))],
    },
    {
        id: "macd", name: "MACD", pane: "own",
        params: [length(12, "fast", "Fast length"), length(26, "slow", "Slow length"), length(9, "signal", "Signal length")],
        compute: (bars, p) => {
            const macd = zip(ema(closes(bars), get(p, "fast")), ema(closes(bars), get(p, "slow")), (f, s) => f - s);
            const signal = ema(macd, get(p, "signal"));
            return [
                line("macd", "MACD", macd),
                line("signal", "Signal", signal),
                { key: "histogram", label: "Histogram", kind: "histogram", values: zip(macd, signal, (m, s) => m - s) },
            ];
        },
    },
    {
        id: "stoch", name: "Stochastic", pane: "own", levels: [20, 80], range: [0, 100],
        params: [length(14, "k", "%K length"), length(1, "smoothK", "%K smoothing"), length(3, "d", "%D length")],
        compute: (bars, p) => {
            const k = sma(stochastic(closes(bars), highs(bars), lows(bars), get(p, "k")), get(p, "smoothK"));
            return [line("k", "%K", k), line("d", "%D", sma(k, get(p, "d")))];
        },
    },
    {
        id: "stochrsi", name: "Stochastic RSI", pane: "own", levels: [20, 80], range: [0, 100],
        params: [length(14, "rsiLength", "RSI length"), length(14, "stochLength", "Stochastic length"), length(3, "k", "%K smoothing"), length(3, "d", "%D length")],
        compute: (bars, p) => {
            const rsi = rsiOf(closes(bars), get(p, "rsiLength"));
            const k = sma(stochastic(rsi, rsi, rsi, get(p, "stochLength")), get(p, "k"));
            return [line("k", "%K", k), line("d", "%D", sma(k, get(p, "d")))];
        },
    },
    {
        id: "cci", name: "Commodity Channel Index", pane: "own", params: [length(20)], levels: [-100, 100],
        compute: (bars, p) => [line("cci", "CCI", rolling(hlc3(bars), get(p, "length"), window => {
                const m = mean(window);
                const deviation = mean(window.map(value => Math.abs(value - m)));
                return ratio(window[window.length - 1] - m, 0.015 * deviation);
            }))],
    },
    {
        id: "willr", name: "Williams %R", pane: "own", params: [length(14)], levels: [-80, -20], range: [-100, 0],
        compute: (bars, p) => [line("willr", "%R", map(stochastic(closes(bars), highs(bars), lows(bars), get(p, "length")), k => k - 100))],
    },
    {
        id: "atr", name: "Average True Range", pane: "own", params: [length(14)],
        compute: (bars, p) => [line("atr", "ATR", atrOf(bars, get(p, "length")))],
    },
    {
        id: "adx", name: "Average Directional Index", pane: "own", params: [length(14), length(14, "smoothing", "ADX smoothing")],
        compute: (bars, p) => {
            const result = adx(bars, get(p, "length"), get(p, "smoothing"));
            return [line("adx", "ADX", result.adx), line("plusDi", "+DI", result.plus), line("minusDi", "-DI", result.minus)];
        },
    },
    {
        id: "obv", name: "On-balance volume", pane: "own", params: [],
        compute: bars => {
            const vol = volumes(bars);
            let total = 0;
            return [line("obv", "OBV", bars.map((bar, i) => {
                    if (i > 0)
                        total += Math.sign(bar.close - bars[i - 1].close) * vol[i];
                    return total;
                }))];
        },
    },
    {
        id: "mfi", name: "Money Flow Index", pane: "own", params: [length(14)], levels: [20, 80], range: [0, 100],
        compute: (bars, p) => {
            const tp = hlc3(bars);
            const vol = volumes(bars);
            const flow = (sign) => tp.map((t, i) => i === 0 ? null : Math.sign(t - tp[i - 1]) === sign ? t * vol[i] : 0);
            const n = get(p, "length");
            return [line("mfi", "MFI", zip(rolling(flow(1), n, sum), rolling(flow(-1), n, sum), (pos, neg) => neg === 0 ? (pos === 0 ? 50 : 100) : 100 - 100 / (1 + pos / neg)))];
        },
    },
    {
        id: "roc", name: "Rate of change", pane: "own", params: [length(9)],
        compute: (bars, p) => {
            const n = get(p, "length");
            const close = closes(bars);
            return [line("roc", "ROC", close.map((c, i) => i < n ? null : ratio(100 * (c - close[i - n]), close[i - n])))];
        },
    },
    {
        id: "mom", name: "Momentum", pane: "own", params: [length(10)],
        compute: (bars, p) => [line("mom", "Momentum", change(closes(bars), get(p, "length")))],
    },
    {
        id: "cmf", name: "Chaikin Money Flow", pane: "own", params: [length(20)],
        compute: (bars, p) => {
            const vol = volumes(bars);
            // A bar with no range has no close location, so it contributes no money flow.
            const mfv = bars.map((bar, i) => bar.high === bar.low ? 0 : vol[i] * ((bar.close - bar.low) - (bar.high - bar.close)) / (bar.high - bar.low));
            const n = get(p, "length");
            return [line("cmf", "CMF", zip(rolling(mfv, n, sum), rolling(vol, n, sum), ratio))];
        },
    },
    {
        id: "aroon", name: "Aroon", pane: "own", params: [length(14)], range: [0, 100],
        compute: (bars, p) => {
            const { up, down } = aroon(bars, get(p, "length"));
            return [line("up", "Aroon up", up), line("down", "Aroon down", down)];
        },
    },
    {
        id: "trix", name: "TRIX", pane: "own", params: [length(15)],
        compute: (bars, p) => {
            const n = get(p, "length");
            const triple = ema(ema(ema(closes(bars), n), n), n);
            return [line("trix", "TRIX", triple.map((v, i) => {
                    const prev = triple[i - 1];
                    return v == null || prev == null ? null : ratio(100 * (v - prev), prev);
                }))];
        },
    },
    {
        id: "dpo", name: "Detrended price oscillator", pane: "own", params: [length(20)],
        compute: (bars, p) => {
            const n = get(p, "length");
            // Price from n/2 + 1 bars ago against the current SMA, so no future data is used.
            return [line("dpo", "DPO", zip(shift(closes(bars), Math.floor(n / 2) + 1), sma(closes(bars), n), (c, m) => c - m))];
        },
    },
    {
        id: "stdev", name: "Standard deviation", pane: "own", params: [length(20)],
        compute: (bars, p) => [line("stdev", "StDev", stdev(closes(bars), get(p, "length")))],
    },
    {
        id: "histvol", name: "Historical volatility", pane: "own",
        // 8760 periods a year fits hourly bars on a market that trades around the clock; set it to match the bar interval.
        params: [param("length", "Length", 20, 2, 1000, 1), param("periodsPerYear", "Periods per year", 365 * 24, 1, 365 * 24 * 60, 1)],
        compute: (bars, p) => {
            const close = closes(bars);
            const returns = close.map((c, i) => i === 0 ? null : Math.log(c / close[i - 1]));
            const n = get(p, "length");
            // Sample deviation (n - 1) of log returns, annualised, in percent.
            const sample = map(stdev(returns, n), s => s * Math.sqrt(n / (n - 1)) * Math.sqrt(get(p, "periodsPerYear")) * 100);
            return [line("histvol", "HV", sample)];
        },
    },
];
const byId = new Map(indicators.map(definition => [definition.id, definition]));
export function indicator(id) {
    const definition = byId.get(id);
    if (!definition)
        throw new Error(`unknown indicator "${id}", expected one of: ${[...byId.keys()].join(", ")}`);
    return definition;
}
export function computeIndicator(id, bars, params = {}) {
    const definition = indicator(id);
    const allowed = definition.params.map(p => p.key);
    for (const key of Object.keys(params)) {
        if (!allowed.includes(key))
            throw new Error(`unknown param "${key}" for ${id}, expected one of: ${allowed.join(", ") || "(none)"}`);
    }
    const resolved = {};
    for (const p of definition.params) {
        const value = params[p.key] ?? p.default;
        if (!Number.isFinite(value) || value < p.min || value > p.max)
            throw new Error(`${id}.${p.key} must be within [${p.min}, ${p.max}], got ${value}`);
        if (Number.isInteger(p.step) && !Number.isInteger(value))
            throw new Error(`${id}.${p.key} must be an integer, got ${value}`);
        resolved[p.key] = value;
    }
    // Rolling windows, VWAP day resets and displacement assume time order. Equal times are allowed: renko and
    // kagi bricks completed by the same source bar share its time.
    for (let i = 1; i < bars.length; i++) {
        if (bars[i].time < bars[i - 1].time)
            throw new Error(`bars must not go back in time, index ${i} does`);
    }
    return definition.compute(bars, resolved);
}
