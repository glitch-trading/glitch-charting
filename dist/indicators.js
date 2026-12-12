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
const hl2 = (bars) => bars.map(bar => (bar.high + bar.low) / 2);
const hlc3 = (bars) => bars.map(bar => (bar.high + bar.low + bar.close) / 3);
// Missing volume counts as no trading in every volume-weighted formula.
const volumes = (bars) => bars.map(bar => bar.volume ?? 0);
const atrOf = (bars, length) => rma(trueRange(highs(bars), lows(bars), closes(bars)), length);
const change = (src, length = 1) => src.map((value, i) => {
    const prev = src[i - length];
    return value == null || prev == null ? null : value - prev;
});
const ratio = (a, b) => b === 0 ? null : a / b;
const rocOf = (src, length) => src.map((value, i) => {
    const prev = src[i - length];
    return value == null || prev == null ? null : ratio(100 * (value - prev), prev);
});
// Running total; a null input yields null and leaves the total unchanged.
function cumulative(src) {
    let total = 0;
    return src.map(value => value == null ? null : (total += value));
}
// Close location times volume; a bar with no range has no close location, so it contributes no money flow.
const moneyFlowVolume = (bars) => {
    const vol = volumes(bars);
    return bars.map((bar, i) => bar.high === bar.low ? 0 : vol[i] * ((bar.close - bar.low) - (bar.high - bar.close)) / (bar.high - bar.low));
};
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
const offset = (value, key, label) => param(key, label, value, 0, 500, 1);
const line = (key, label, values) => ({ key, label, kind: "line", values });
const histogram = (key, label, values) => ({ key, label, kind: "histogram", values });
const dots = (key, label, values) => ({ key, label, kind: "dots", values });
function movingAverage(id, name, fn, value = 20) {
    return { id, name, pane: "price", params: [length(value)], compute: (bars, p) => [line(id, name, fn(closes(bars), get(p, "length")))] };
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
function bollinger(src, n, k) {
    const basis = sma(src, n);
    const dev = map(stdev(src, n), d => d * k);
    return { basis, upper: zip(basis, dev, (b, d) => b + d), lower: zip(basis, dev, (b, d) => b - d) };
}
const dema = (src, n) => {
    const e1 = ema(src, n);
    return zip(e1, ema(e1, n), (a, b) => 2 * a - b);
};
const tema = (src, n) => {
    const e1 = ema(src, n);
    const e2 = ema(e1, n);
    return zip(zip(e1, e2, (a, b) => 3 * (a - b)), ema(e2, n), (d, c) => d + c);
};
// Gaussian weights centred at offset * (n - 1) from the oldest bar, width n / sigma.
function alma(src, n, offset, sigma) {
    assertLength(n);
    const centre = offset * (n - 1);
    const width = n / sigma;
    const weights = Array.from({ length: n }, (_, i) => Math.exp(-((i - centre) ** 2) / (2 * width * width)));
    const total = sum(weights);
    return rolling(src, n, window => window.reduce((acc, value, i) => acc + value * weights[i], 0) / total);
}
// Kaufman: the smoothing constant slides between the fast and slow EMA constants with the efficiency ratio.
// Seeded with the price on the first bar that has a full efficiency window; a null resets the seed.
function kama(src, n, fast, slow) {
    const direction = change(src, n);
    const volatility = rolling(map(change(src), Math.abs), n, sum);
    const fastSc = 2 / (fast + 1);
    const slowSc = 2 / (slow + 1);
    const out = nulls(src.length);
    let prev = null;
    for (let i = 0; i < src.length; i++) {
        const value = src[i];
        const d = direction[i];
        const v = volatility[i];
        if (value == null || d == null || v == null) {
            prev = null;
            continue;
        }
        // A window that never moved has no efficiency, so it gets the slow constant.
        const sc = ((v === 0 ? 0 : Math.abs(d) / v) * (fastSc - slowSc) + slowSc) ** 2;
        prev = prev == null ? value : prev + sc * (value - prev);
        out[i] = prev;
    }
    return out;
}
// Least-squares line through a window against bar position 0..n-1. One bar has no slope, so it fits flat; the
// standard error needs two degrees of freedom and a flat window has no correlation.
function fit(window) {
    const n = window.length;
    const xMean = (n - 1) / 2;
    const yMean = mean(window);
    let sxy = 0;
    let sxx = 0;
    let syy = 0;
    window.forEach((y, x) => { sxy += (x - xMean) * (y - yMean); sxx += (x - xMean) ** 2; syy += (y - yMean) ** 2; });
    const slope = sxx === 0 ? 0 : sxy / sxx;
    // Residuals summed directly rather than as syy - slope * sxy, which cancels to a small nonzero on exact lines.
    const residual = sum(window.map((y, x) => (y - yMean - slope * (x - xMean)) ** 2));
    return {
        slope,
        end: yMean + slope * (n - 1 - xMean),
        error: n > 2 ? Math.sqrt(residual / (n - 2)) : null,
        correlation: sxx === 0 || syy === 0 ? null : sxy / Math.sqrt(sxx * syy),
    };
}
// Least-squares line through the window, evaluated at its last bar. This is also the linear regression curve.
const lsma = (src, n) => rolling(src, n, window => fit(window).end);
// McGinley's original form, without the 0.6 constant some later versions add. Seeded like ema.
function mcginley(src, n) {
    const seed = sma(src, n);
    const out = nulls(src.length);
    let prev = null;
    for (let i = 0; i < src.length; i++) {
        const value = src[i];
        if (value == null) {
            prev = null;
            continue;
        }
        prev = prev == null ? seed[i] : prev + (value - prev) / (n * (value / prev) ** 4);
        out[i] = prev;
    }
    return out;
}
// Bill Williams: a high above the n highs on each side, or a low below the n lows on each side. Placed on the
// fractal bar itself, so the last n bars never carry one.
function fractals(bars, n) {
    const up = nulls(bars.length);
    const down = nulls(bars.length);
    for (let i = n; i < bars.length - n; i++) {
        const others = [...bars.slice(i - n, i), ...bars.slice(i + 1, i + n + 1)];
        if (others.every(other => other.high < bars[i].high))
            up[i] = bars[i].high;
        if (others.every(other => other.low > bars[i].low))
            down[i] = bars[i].low;
    }
    return { up, down };
}
// Classic floor pivots from the previous UTC day that has bars, so weekend gaps use the last trading day.
function pivots(bars) {
    const day = 86_400_000;
    const levels = { p: nulls(bars.length), r1: nulls(bars.length), r2: nulls(bars.length), s1: nulls(bars.length), s2: nulls(bars.length) };
    let current = Number.NaN;
    let session = null;
    let previous = null;
    bars.forEach((bar, i) => {
        const d = Math.floor(bar.time / day);
        if (d !== current || session == null) {
            current = d;
            previous = session;
            session = { high: bar.high, low: bar.low, close: bar.close };
        }
        else
            session = { high: Math.max(session.high, bar.high), low: Math.min(session.low, bar.low), close: bar.close };
        if (previous == null)
            return;
        const { high, low, close } = previous;
        const p = (high + low + close) / 3;
        levels.p[i] = p;
        levels.r1[i] = 2 * p - low;
        levels.s1[i] = 2 * p - high;
        levels.r2[i] = p + (high - low);
        levels.s2[i] = p - (high - low);
    });
    return levels;
}
// Swing points confirmed once price reverses by `deviation` percent from the running extreme. Legs between
// confirmed swings are interpolated because the renderer breaks lines on null; the unconfirmed leg stays null.
function zigzag(bars, deviation) {
    if (bars.length === 0)
        return [];
    const k = deviation / 100;
    const swings = [];
    let direction = 0;
    let high = { index: 0, price: bars[0].high };
    let low = { index: 0, price: bars[0].low };
    for (let i = 1; i < bars.length; i++) {
        const bar = bars[i];
        if (direction === 0) {
            if (bar.high >= low.price * (1 + k)) {
                swings.push(low);
                direction = 1;
                high = { index: i, price: bar.high };
            }
            else if (bar.low <= high.price * (1 - k)) {
                swings.push(high);
                direction = -1;
                low = { index: i, price: bar.low };
            }
            else {
                if (bar.high > high.price)
                    high = { index: i, price: bar.high };
                if (bar.low < low.price)
                    low = { index: i, price: bar.low };
            }
        }
        else if (direction === 1) {
            if (bar.high > high.price)
                high = { index: i, price: bar.high };
            else if (bar.low <= high.price * (1 - k)) {
                swings.push(high);
                direction = -1;
                low = { index: i, price: bar.low };
            }
        }
        else {
            if (bar.low < low.price)
                low = { index: i, price: bar.low };
            else if (bar.high >= low.price * (1 + k)) {
                swings.push(low);
                direction = 1;
                high = { index: i, price: bar.high };
            }
        }
    }
    const out = nulls(bars.length);
    swings.forEach((swing, j) => {
        const next = swings[j + 1];
        out[swing.index] = swing.price;
        if (next)
            for (let i = swing.index + 1; i < next.index; i++) {
                out[i] = swing.price + (next.price - swing.price) * (i - swing.index) / (next.index - swing.index);
            }
    });
    return out;
}
// Blau's double-smoothed momentum over double-smoothed absolute momentum, in percent.
function tsi(src, long, short) {
    const momentum = change(src);
    const smoothed = (values) => ema(ema(values, long), short);
    return zip(smoothed(momentum), smoothed(map(momentum, Math.abs)), (m, a) => ratio(100 * m, a));
}
// Ehlers' symmetric 1-2-2-1 weighting over the last four bars.
const swma = (src) => rolling(src, 4, w => (w[0] + 2 * w[1] + 2 * w[2] + w[3]) / 6);
function fisher(bars, n) {
    const price = hl2(bars);
    const hh = highest(price, n);
    const ll = lowest(price, n);
    const out = nulls(bars.length);
    let value = 0;
    let fish = 0;
    for (let i = 0; i < bars.length; i++) {
        const h = hh[i];
        const l = ll[i];
        if (h == null || l == null)
            continue;
        // A flat window puts price at its midpoint.
        const position = h === l ? 0 : (price[i] - l) / (h - l) - 0.5;
        // Clamped short of +-1, where the transform is infinite.
        value = Math.min(Math.max(0.66 * position + 0.67 * value, -0.999), 0.999);
        fish = 0.5 * Math.log((1 + value) / (1 - value)) + 0.5 * fish;
        out[i] = fish;
    }
    return out;
}
// Klinger's volume force, using |2 * (dm / cm - 1)| as most published versions do: without the absolute value
// the term is never positive and inverts the trend sign.
function klingerForce(bars) {
    const tp = hlc3(bars);
    const vol = volumes(bars);
    const force = nulls(bars.length);
    let trend = 0;
    let cm = 0;
    for (let i = 1; i < bars.length; i++) {
        const next = tp[i] > tp[i - 1] ? 1 : -1;
        const dm = bars[i].high - bars[i].low;
        cm = next === trend ? cm + dm : bars[i - 1].high - bars[i - 1].low + dm;
        trend = next;
        force[i] = vol[i] * trend * 100 * (cm === 0 ? 0 : Math.abs(2 * (dm / cm - 1)));
    }
    return force;
}
// Connors: consecutive up (positive) or down (negative) closes; an unchanged close resets to zero.
function streak(close) {
    const out = nulls(close.length);
    close.forEach((c, i) => {
        const prev = close[i - 1];
        const run = out[i - 1] ?? 0;
        if (c == null)
            return;
        out[i] = prev == null || c === prev ? 0 : c > prev ? Math.max(run, 0) + 1 : Math.min(run, 0) - 1;
    });
    return out;
}
// Percent of the previous n values strictly below the current one.
const percentRank = (src, n) => rolling(src, n + 1, window => 100 * window.slice(0, n).filter(value => value < window[n]).length / n);
// Hamming window weights; symmetric, so it does not matter which end is the oldest bar.
function hammingMa(src, n) {
    assertLength(n);
    const weights = n === 1 ? [1] : Array.from({ length: n }, (_, i) => 0.54 - 0.46 * Math.cos(2 * Math.PI * i / (n - 1)));
    const total = sum(weights);
    return rolling(src, n, window => window.reduce((acc, value, i) => acc + value * weights[i], 0) / total);
}
function maLines(id, name, specs) {
    return {
        id, name, pane: "price", params: specs.map(([key, label, , value]) => length(value, key, `${label} length`)),
        compute: (bars, p) => specs.map(([key, label, fn]) => line(key, label, fn(closes(bars), get(p, key)))),
    };
}
const guppyShort = [3, 5, 8, 10, 12, 15];
const guppyLong = [30, 35, 40, 45, 50, 60];
// A non-positive price has no log return.
const logRatio = (a, b) => a > 0 && b > 0 ? Math.log(a / b) : null;
// Per-bar variance to annualised volatility in percent.
const annualise = (variance, periodsPerYear) => map(variance, v => Math.sqrt(v * periodsPerYear) * 100);
// 252 trading days a year fits daily bars on an exchange that closes at weekends; set it to match the bar interval.
const periodsPerYear = param("periodsPerYear", "Periods per year", 252, 1, 365 * 24 * 60, 1);
// Wilder's swing index, accumulated. `limit` is the largest move allowed in one bar; markets without a limit use a
// large value, which only scales the line.
function asi(bars, limit) {
    return cumulative(bars.map((bar, i) => {
        const prev = bars[i - 1];
        if (!prev)
            return null;
        const hc = Math.abs(bar.high - prev.close);
        const lc = Math.abs(bar.low - prev.close);
        const hl = bar.high - bar.low;
        const body = Math.abs(prev.close - prev.open);
        const r = hc >= lc && hc >= hl ? hc - 0.5 * lc + 0.25 * body : lc >= hl ? lc - 0.5 * hc + 0.25 * body : hl + 0.25 * body;
        // r is zero only when high, low, open and close all equal the previous close, so nothing swung.
        if (r === 0)
            return 0;
        const move = bar.close - prev.close + 0.5 * (bar.close - bar.open) + 0.25 * (prev.close - prev.open);
        return 50 * move / r * Math.max(hc, lc) / limit;
    }));
}
const builtIn = [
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
            const { basis, upper, lower } = bollinger(closes(bars), get(p, "length"), get(p, "mult"));
            return [line("basis", "Basis", basis), line("upper", "Upper", upper), line("lower", "Lower", lower)];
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
        compute: (bars, p) => [line("roc", "ROC", rocOf(closes(bars), get(p, "length")))],
    },
    {
        id: "mom", name: "Momentum", pane: "own", params: [length(10)],
        compute: (bars, p) => [line("mom", "Momentum", change(closes(bars), get(p, "length")))],
    },
    {
        id: "cmf", name: "Chaikin Money Flow", pane: "own", params: [length(20)],
        compute: (bars, p) => {
            const n = get(p, "length");
            return [line("cmf", "CMF", zip(rolling(moneyFlowVolume(bars), n, sum), rolling(volumes(bars), n, sum), ratio))];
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
    movingAverage("dema", "Double exponential moving average", dema),
    movingAverage("tema", "Triple exponential moving average", tema),
    movingAverage("lsma", "Least squares moving average", lsma, 25),
    movingAverage("smma", "Smoothed moving average", rma, 7),
    movingAverage("mcginley", "McGinley Dynamic", mcginley, 14),
    {
        id: "alma", name: "Arnaud Legoux moving average", pane: "price",
        params: [length(9), param("offset", "Offset", 0.85, 0, 1, 0.01), param("sigma", "Sigma", 6, 0.1, 100, 0.1)],
        compute: (bars, p) => [line("alma", "ALMA", alma(closes(bars), get(p, "length"), get(p, "offset"), get(p, "sigma")))],
    },
    {
        id: "kama", name: "Kaufman adaptive moving average", pane: "price",
        params: [length(10), length(2, "fast", "Fast length"), length(30, "slow", "Slow length")],
        compute: (bars, p) => [line("kama", "KAMA", kama(closes(bars), get(p, "length"), get(p, "fast"), get(p, "slow")))],
    },
    {
        id: "alligator", name: "Williams Alligator", pane: "price",
        params: [
            length(13, "jaw", "Jaw length"), offset(8, "jawOffset", "Jaw offset"),
            length(8, "teeth", "Teeth length"), offset(5, "teethOffset", "Teeth offset"),
            length(5, "lips", "Lips length"), offset(3, "lipsOffset", "Lips offset"),
        ],
        compute: (bars, p) => {
            const smoothed = (key) => shift(rma(hl2(bars), get(p, key)), get(p, `${key}Offset`));
            return [line("jaw", "Jaw", smoothed("jaw")), line("teeth", "Teeth", smoothed("teeth")), line("lips", "Lips", smoothed("lips"))];
        },
    },
    {
        id: "fractals", name: "Williams Fractals", pane: "price", params: [length(2, "periods", "Periods")],
        compute: (bars, p) => {
            const { up, down } = fractals(bars, get(p, "periods"));
            return [dots("up", "Up fractal", up), dots("down", "Down fractal", down)];
        },
    },
    {
        id: "pivots", name: "Pivot points", pane: "price", params: [],
        compute: bars => {
            const { p, r1, r2, s1, s2 } = pivots(bars);
            return [line("p", "P", p), line("r1", "R1", r1), line("r2", "R2", r2), line("s1", "S1", s1), line("s2", "S2", s2)];
        },
    },
    {
        id: "zigzag", name: "Zig Zag", pane: "price", params: [param("deviation", "Deviation %", 5, 0.1, 100, 0.1)],
        compute: (bars, p) => [line("zigzag", "Zig Zag", zigzag(bars, get(p, "deviation")))],
    },
    {
        id: "chandelier", name: "Chandelier exit", pane: "price", params: [length(22), mult(3)],
        compute: (bars, p) => {
            const n = get(p, "length");
            const range = map(atrOf(bars, n), a => a * get(p, "mult"));
            return [
                line("long", "Long stop", zip(highest(highs(bars), n), range, (h, r) => h - r)),
                line("short", "Short stop", zip(lowest(lows(bars), n), range, (l, r) => l + r)),
            ];
        },
    },
    {
        id: "pricechannel", name: "Price channel", pane: "price", params: [length(20)],
        compute: (bars, p) => {
            // Prior bars only, so price can break out of the channel.
            const upper = shift(highest(highs(bars), get(p, "length")), 1);
            const lower = shift(lowest(lows(bars), get(p, "length")), 1);
            return [line("upper", "Upper", upper), line("lower", "Lower", lower), line("basis", "Basis", zip(upper, lower, (u, l) => (u + l) / 2))];
        },
    },
    {
        id: "ao", name: "Awesome Oscillator", pane: "own", params: [length(5, "fast", "Fast length"), length(34, "slow", "Slow length")],
        compute: (bars, p) => [histogram("ao", "AO", zip(sma(hl2(bars), get(p, "fast")), sma(hl2(bars), get(p, "slow")), (f, s) => f - s))],
    },
    {
        id: "ac", name: "Accelerator Oscillator", pane: "own",
        params: [length(5, "fast", "Fast length"), length(34, "slow", "Slow length"), length(5, "signal", "Signal length")],
        compute: (bars, p) => {
            const ao = zip(sma(hl2(bars), get(p, "fast")), sma(hl2(bars), get(p, "slow")), (f, s) => f - s);
            return [histogram("ac", "AC", zip(ao, sma(ao, get(p, "signal")), (a, s) => a - s))];
        },
    },
    {
        id: "uo", name: "Ultimate Oscillator", pane: "own", levels: [30, 70], range: [0, 100],
        params: [length(7, "fast", "Fast length"), length(14, "middle", "Middle length"), length(28, "slow", "Slow length")],
        compute: (bars, p) => {
            // Buying pressure against the true low; the first bar has no previous close, matching trueRange.
            const pressure = bars.map((bar, i) => bar.close - Math.min(bar.low, bars[i - 1]?.close ?? bar.low));
            const tr = trueRange(highs(bars), lows(bars), closes(bars));
            const average = (key) => zip(rolling(pressure, get(p, key), sum), rolling(tr, get(p, key), sum), ratio);
            return [line("uo", "UO", zip(zip(average("fast"), average("middle"), (f, m) => 4 * f + 2 * m), average("slow"), (fm, s) => 100 * (fm + s) / 7))];
        },
    },
    {
        id: "tsi", name: "True Strength Index", pane: "own",
        params: [length(25, "long", "Long length"), length(13, "short", "Short length"), length(13, "signal", "Signal length")],
        compute: (bars, p) => {
            const value = tsi(closes(bars), get(p, "long"), get(p, "short"));
            return [line("tsi", "TSI", value), line("signal", "Signal", ema(value, get(p, "signal")))];
        },
    },
    {
        id: "kst", name: "Know Sure Thing", pane: "own",
        params: [
            length(10, "roc1", "ROC 1"), length(15, "roc2", "ROC 2"), length(20, "roc3", "ROC 3"), length(30, "roc4", "ROC 4"),
            length(10, "sma1", "SMA 1"), length(10, "sma2", "SMA 2"), length(10, "sma3", "SMA 3"), length(15, "sma4", "SMA 4"),
            length(9, "signal", "Signal length"),
        ],
        compute: (bars, p) => {
            // Pring's weights: 1, 2, 3, 4 from the shortest to the longest rate of change.
            const part = (j) => map(sma(rocOf(closes(bars), get(p, `roc${j}`)), get(p, `sma${j}`)), v => v * j);
            const kst = [part(2), part(3), part(4)].reduce((total, next) => zip(total, next, (a, b) => a + b), part(1));
            return [line("kst", "KST", kst), line("signal", "Signal", sma(kst, get(p, "signal")))];
        },
    },
    {
        id: "coppock", name: "Coppock curve", pane: "own",
        params: [length(10, "wma", "WMA length"), length(14, "long", "Long ROC length"), length(11, "short", "Short ROC length")],
        compute: (bars, p) => {
            const sumRoc = zip(rocOf(closes(bars), get(p, "long")), rocOf(closes(bars), get(p, "short")), (a, b) => a + b);
            return [line("coppock", "Coppock", wma(sumRoc, get(p, "wma")))];
        },
    },
    {
        id: "fisher", name: "Fisher Transform", pane: "own", params: [length(9)],
        compute: (bars, p) => {
            const value = fisher(bars, get(p, "length"));
            return [line("fisher", "Fisher", value), line("trigger", "Trigger", shift(value, 1))];
        },
    },
    {
        id: "vortex", name: "Vortex Indicator", pane: "own", params: [length(14)],
        compute: (bars, p) => {
            const n = get(p, "length");
            // Vortex movement needs a previous bar, so the first true range is excluded too.
            const movement = (fn) => bars.map((bar, i) => i === 0 ? null : fn(bar, bars[i - 1]));
            const tr = rolling(trueRange(highs(bars), lows(bars), closes(bars)).map((v, i) => i === 0 ? null : v), n, sum);
            const vi = (values) => zip(rolling(values, n, sum), tr, ratio);
            return [
                line("plus", "+VI", vi(movement((bar, prev) => Math.abs(bar.high - prev.low)))),
                line("minus", "-VI", vi(movement((bar, prev) => Math.abs(bar.low - prev.high)))),
            ];
        },
    },
    {
        id: "massindex", name: "Mass Index", pane: "own", levels: [27],
        params: [length(9, "emaLength", "EMA length"), length(25, "sumLength", "Sum length")],
        compute: (bars, p) => {
            const single = ema(bars.map(bar => bar.high - bar.low), get(p, "emaLength"));
            return [line("massindex", "Mass Index", rolling(zip(single, ema(single, get(p, "emaLength")), ratio), get(p, "sumLength"), sum))];
        },
    },
    {
        id: "eom", name: "Ease of movement", pane: "own", params: [length(14), param("divisor", "Volume divisor", 10_000, 1, 1e9, 1)],
        compute: (bars, p) => {
            const distance = change(hl2(bars));
            const vol = volumes(bars);
            // Midpoint move over the box ratio (volume / divisor) / (high - low); no volume leaves it undefined.
            const emv = distance.map((d, i) => d == null ? null : ratio(d * (bars[i].high - bars[i].low) * get(p, "divisor"), vol[i]));
            return [line("eom", "EOM", sma(emv, get(p, "length")))];
        },
    },
    {
        id: "efi", name: "Elder force index", pane: "own", params: [length(13)],
        compute: (bars, p) => [line("efi", "EFI", ema(zip(change(closes(bars)), volumes(bars), (c, v) => c * v), get(p, "length")))],
    },
    {
        id: "cmo", name: "Chande Momentum Oscillator", pane: "own", params: [length(9)], levels: [-50, 50], range: [-100, 100],
        compute: (bars, p) => {
            const delta = change(closes(bars));
            const n = get(p, "length");
            const up = rolling(map(delta, d => Math.max(d, 0)), n, sum);
            const down = rolling(map(delta, d => Math.max(-d, 0)), n, sum);
            // No movement either way is balanced momentum.
            return [line("cmo", "CMO", zip(up, down, (u, d) => u + d === 0 ? 0 : 100 * (u - d) / (u + d)))];
        },
    },
    {
        id: "chop", name: "Choppiness Index", pane: "own", params: [param("length", "Length", 14, 2, 1000, 1)], levels: [38.2, 61.8], range: [0, 100],
        compute: (bars, p) => {
            const n = get(p, "length");
            const range = zip(highest(highs(bars), n), lowest(lows(bars), n), (h, l) => h - l);
            const tr = rolling(trueRange(highs(bars), lows(bars), closes(bars)), n, sum);
            return [line("chop", "CHOP", zip(tr, range, (t, r) => r === 0 ? null : 100 * Math.log10(t / r) / Math.log10(n)))];
        },
    },
    {
        id: "bbpercent", name: "Bollinger Bands %B", pane: "own", params: [length(20), mult(2)], levels: [0, 1],
        compute: (bars, p) => {
            const { upper, lower } = bollinger(closes(bars), get(p, "length"), get(p, "mult"));
            const close = closes(bars);
            // Zero band width leaves position within the bands undefined.
            return [line("bbpercent", "%B", zip(zip(close, lower, (c, l) => c - l), zip(upper, lower, (u, l) => u - l), ratio))];
        },
    },
    {
        id: "bbwidth", name: "Bollinger BandWidth", pane: "own", params: [length(20), mult(2)],
        compute: (bars, p) => {
            const { basis, upper, lower } = bollinger(closes(bars), get(p, "length"), get(p, "mult"));
            return [line("bbwidth", "BBW", zip(zip(upper, lower, (u, l) => u - l), basis, ratio))];
        },
    },
    {
        id: "adl", name: "Accumulation/distribution line", pane: "own", params: [],
        compute: bars => [line("adl", "A/D", cumulative(moneyFlowVolume(bars)))],
    },
    {
        id: "chaikinosc", name: "Chaikin Oscillator", pane: "own", params: [length(3, "fast", "Fast length"), length(10, "slow", "Slow length")],
        compute: (bars, p) => {
            const adl = cumulative(moneyFlowVolume(bars));
            return [line("chaikinosc", "Chaikin Osc", zip(ema(adl, get(p, "fast")), ema(adl, get(p, "slow")), (f, s) => f - s))];
        },
    },
    {
        id: "pvt", name: "Price volume trend", pane: "own", params: [],
        compute: bars => {
            const vol = volumes(bars);
            return [line("pvt", "PVT", cumulative(bars.map((bar, i) => i === 0 ? 0 : ratio((bar.close - bars[i - 1].close) * vol[i], bars[i - 1].close))))];
        },
    },
    {
        id: "klinger", name: "Klinger Oscillator", pane: "own",
        params: [length(34, "fast", "Fast length"), length(55, "slow", "Slow length"), length(13, "signal", "Signal length")],
        compute: (bars, p) => {
            const force = klingerForce(bars);
            const kvo = zip(ema(force, get(p, "fast")), ema(force, get(p, "slow")), (f, s) => f - s);
            return [line("kvo", "KVO", kvo), line("signal", "Signal", ema(kvo, get(p, "signal")))];
        },
    },
    {
        id: "bop", name: "Balance of power", pane: "own", params: [length(14)], range: [-1, 1],
        compute: (bars, p) => {
            // A bar with no range has no balance either way.
            const raw = bars.map(bar => bar.high === bar.low ? 0 : (bar.close - bar.open) / (bar.high - bar.low));
            return [line("bop", "BOP", sma(raw, get(p, "length")))];
        },
    },
    {
        id: "rvi", name: "Relative Vigor Index", pane: "own", params: [length(10)],
        compute: (bars, p) => {
            const n = get(p, "length");
            const numerator = rolling(swma(bars.map(bar => bar.close - bar.open)), n, sum);
            const denominator = rolling(swma(bars.map(bar => bar.high - bar.low)), n, sum);
            const rvi = zip(numerator, denominator, ratio);
            return [line("rvi", "RVI", rvi), line("signal", "Signal", swma(rvi))];
        },
    },
    {
        id: "vo", name: "Volume Oscillator", pane: "own", params: [length(5, "fast", "Fast length"), length(10, "slow", "Slow length")],
        compute: (bars, p) => {
            const vol = volumes(bars);
            return [line("vo", "VO", zip(ema(vol, get(p, "fast")), ema(vol, get(p, "slow")), (f, s) => ratio(100 * (f - s), s)))];
        },
    },
    {
        id: "elderray", name: "Elder-ray index", pane: "own", params: [length(13)],
        compute: (bars, p) => {
            const basis = ema(closes(bars), get(p, "length"));
            return [histogram("bull", "Bull power", zip(highs(bars), basis, (h, b) => h - b)), histogram("bear", "Bear power", zip(lows(bars), basis, (l, b) => l - b))];
        },
    },
    {
        id: "smiergodic", name: "SMI Ergodic", pane: "own",
        params: [length(20, "long", "Long length"), length(5, "short", "Short length"), length(5, "signal", "Signal length")],
        compute: (bars, p) => {
            const value = tsi(closes(bars), get(p, "long"), get(p, "short"));
            return [line("smi", "SMI", value), line("signal", "Signal", ema(value, get(p, "signal")))];
        },
    },
    {
        id: "crsi", name: "Connors RSI", pane: "own", levels: [30, 70], range: [0, 100],
        params: [length(3, "rsiLength", "RSI length"), length(2, "streakLength", "Streak RSI length"), length(100, "rankLength", "Percent rank length")],
        compute: (bars, p) => {
            const close = closes(bars);
            const rsi = rsiOf(close, get(p, "rsiLength"));
            const streakRsi = rsiOf(streak(close), get(p, "streakLength"));
            const rank = percentRank(rocOf(close, 1), get(p, "rankLength"));
            return [line("crsi", "CRSI", zip(zip(rsi, streakRsi, (a, b) => a + b), rank, (ab, r) => (ab + r) / 3))];
        },
    },
    { id: "avgprice", name: "Average price", pane: "price", params: [], compute: bars => [line("avgprice", "OHLC4", bars.map(bar => (bar.open + bar.high + bar.low + bar.close) / 4))] },
    { id: "medprice", name: "Median price", pane: "price", params: [], compute: bars => [line("medprice", "HL2", hl2(bars))] },
    { id: "typprice", name: "Typical price", pane: "price", params: [], compute: bars => [line("typprice", "HLC3", hlc3(bars))] },
    maLines("macross", "MA Cross", [["fast", "Fast SMA", sma, 9], ["slow", "Slow SMA", sma, 21]]),
    maLines("emacross", "EMA Cross", [["fast", "Fast EMA", ema, 9], ["slow", "Slow EMA", ema, 21]]),
    maLines("maemacross", "MA with EMA Cross", [["ma", "SMA", sma, 10], ["ema", "EMA", ema, 10]]),
    maLines("madouble", "Moving average double", [["ma1", "MA 1", sma, 20], ["ma2", "MA 2", sma, 50]]),
    maLines("matriple", "Moving average triple", [["ma1", "MA 1", sma, 10], ["ma2", "MA 2", sma, 20], ["ma3", "MA 3", sma, 50]]),
    maLines("mamultiple", "Moving average multiple", [10, 20, 30, 40, 50, 60].map((n, i) => [`ma${i + 1}`, `MA ${i + 1}`, sma, n])),
    {
        id: "guppy", name: "Guppy multiple moving average", pane: "price", params: [],
        compute: bars => {
            const close = closes(bars);
            return [...guppyShort.map(n => line(`short${n}`, `EMA ${n}`, ema(close, n))), ...guppyLong.map(n => line(`long${n}`, `EMA ${n}`, ema(close, n)))];
        },
    },
    movingAverage("hamming", "Hamming moving average", hammingMa, 10),
    {
        id: "machannel", name: "Moving average channel", pane: "price", params: [length(20)],
        compute: (bars, p) => [line("upper", "Upper", sma(highs(bars), get(p, "length"))), line("lower", "Lower", sma(lows(bars), get(p, "length")))],
    },
    {
        id: "lrslope", name: "Linear regression slope", pane: "own", params: [param("length", "Length", 14, 2, 1000, 1)], levels: [0],
        compute: (bars, p) => [line("lrslope", "Slope", rolling(closes(bars), get(p, "length"), window => fit(window).slope))],
    },
    {
        id: "stderr", name: "Standard error", pane: "own", params: [param("length", "Length", 21, 3, 1000, 1)],
        compute: (bars, p) => [line("stderr", "StdErr", rolling(closes(bars), get(p, "length"), window => fit(window).error))],
    },
    {
        id: "stderrbands", name: "Standard error bands", pane: "price",
        params: [param("length", "Length", 21, 3, 1000, 1), mult(2), length(3, "smoothing", "Smoothing")],
        compute: (bars, p) => {
            const n = get(p, "length");
            const s = get(p, "smoothing");
            // Andersen's bands: regression value and standard error, each smoothed by a short SMA.
            const middle = sma(lsma(closes(bars), n), s);
            const error = map(sma(rolling(closes(bars), n, window => fit(window).error), s), e => e * get(p, "mult"));
            return [line("middle", "Middle", middle), line("upper", "Upper", zip(middle, error, (m, e) => m + e)), line("lower", "Lower", zip(middle, error, (m, e) => m - e))];
        },
    },
    {
        id: "ppo", name: "Price oscillator", pane: "own", levels: [0],
        params: [length(12, "fast", "Fast length"), length(26, "slow", "Slow length"), length(9, "signal", "Signal length")],
        compute: (bars, p) => {
            const ppo = zip(ema(closes(bars), get(p, "fast")), ema(closes(bars), get(p, "slow")), (f, s) => ratio(100 * (f - s), s));
            const signal = ema(ppo, get(p, "signal"));
            return [line("ppo", "PPO", ppo), line("signal", "Signal", signal), histogram("histogram", "Histogram", zip(ppo, signal, (a, b) => a - b))];
        },
    },
    {
        id: "relvolatility", name: "Relative Volatility Index", pane: "own", levels: [50], range: [0, 100],
        params: [length(10, "stdevLength", "StDev length"), length(14)],
        compute: (bars, p) => {
            // Dorsey: RSI's structure with the close's standard deviation in place of the size of the move.
            const deviation = stdev(closes(bars), get(p, "stdevLength"));
            const delta = change(closes(bars));
            const up = ema(zip(delta, deviation, (d, s) => d > 0 ? s : 0), get(p, "length"));
            const down = ema(zip(delta, deviation, (d, s) => d < 0 ? s : 0), get(p, "length"));
            return [line("rvi", "RVI", zip(up, down, (u, d) => u + d === 0 ? 50 : 100 * u / (u + d)))];
        },
    },
    {
        id: "trendstrength", name: "Trend Strength Index", pane: "own", params: [param("length", "Length", 14, 2, 1000, 1)], levels: [0], range: [-1, 1],
        // Correlation of close with time: +1 is a straight rise, -1 a straight fall.
        compute: (bars, p) => [line("trendstrength", "TSI", rolling(closes(bars), get(p, "length"), window => fit(window).correlation))],
    },
    {
        id: "chaikinvol", name: "Chaikin Volatility", pane: "own", levels: [0], params: [length(10), length(10, "rocLength", "ROC length")],
        compute: (bars, p) => [line("chaikinvol", "Chaikin Vol", rocOf(ema(bars.map(bar => bar.high - bar.low), get(p, "length")), get(p, "rocLength")))],
    },
    {
        id: "chandekroll", name: "Chande Kroll Stop", pane: "price", params: [length(10), mult(1), length(9, "stopLength", "Stop length")],
        compute: (bars, p) => {
            const n = get(p, "length");
            const q = get(p, "stopLength");
            const range = map(atrOf(bars, n), a => a * get(p, "mult"));
            const firstHigh = zip(highest(highs(bars), n), range, (h, r) => h - r);
            const firstLow = zip(lowest(lows(bars), n), range, (l, r) => l + r);
            return [line("long", "Stop long", lowest(firstLow, q)), line("short", "Stop short", highest(firstHigh, q))];
        },
    },
    {
        id: "chopzone", name: "Chop Zone", pane: "own", params: [length(30), length(34, "emaLength", "EMA length")],
        compute: (bars, p) => {
            const n = get(p, "length");
            const hh = highest(highs(bars), n);
            const ll = lowest(lows(bars), n);
            const slope = change(ema(closes(bars), get(p, "emaLength")));
            const avg = hlc3(bars);
            // The EMA's one-bar move scaled so the window's range spans 25 units, as an angle in degrees. A flat window
            // has no scale.
            return [histogram("chopzone", "Angle", slope.map((s, i) => {
                    const h = hh[i];
                    const l = ll[i];
                    if (s == null || h == null || l == null || h === l || avg[i] === 0)
                        return null;
                    return Math.atan(s / avg[i] * 25 / (h - l) * l) * 180 / Math.PI;
                }))];
        },
    },
    {
        id: "asi", name: "Accumulative Swing Index", pane: "own", params: [param("limit", "Limit move", 10_000, 0.01, 1e9, 0.01)],
        compute: (bars, p) => [line("asi", "ASI", asi(bars, get(p, "limit")))],
    },
    {
        id: "majority", name: "Majority rule", pane: "own", params: [length(14)], levels: [50], range: [0, 100],
        compute: (bars, p) => [line("majority", "Majority", rolling(map(change(closes(bars)), d => d > 0 ? 1 : 0), get(p, "length"), window => 100 * mean(window)))],
    },
    {
        id: "volohlc", name: "Volatility O-H-L-C", pane: "own", params: [length(10), periodsPerYear],
        compute: (bars, p) => {
            // Garman-Klass per-bar variance; never negative because |ln(C/O)| <= ln(H/L).
            const variance = bars.map(bar => {
                const hl = logRatio(bar.high, bar.low);
                const co = logRatio(bar.close, bar.open);
                return hl == null || co == null ? null : 0.5 * hl ** 2 - (2 * Math.LN2 - 1) * co ** 2;
            });
            return [line("volohlc", "Volatility", annualise(sma(variance, get(p, "length")), get(p, "periodsPerYear")))];
        },
    },
    {
        id: "volzerotrend", name: "Volatility zero trend close-to-close", pane: "own", params: [length(10), periodsPerYear],
        compute: (bars, p) => {
            // Assumes a zero mean return, so the variance is the mean squared log return.
            const squared = bars.map((bar, i) => {
                const r = i === 0 ? null : logRatio(bar.close, bars[i - 1].close);
                return r == null ? null : r * r;
            });
            return [line("volzerotrend", "Volatility", annualise(sma(squared, get(p, "length")), get(p, "periodsPerYear")))];
        },
    },
    {
        id: "dmi", name: "Directional Movement Index", pane: "own", params: [length(14), length(14, "smoothing", "ADX smoothing")],
        compute: (bars, p) => {
            const result = adx(bars, get(p, "length"), get(p, "smoothing"));
            return [line("plusDi", "+DI", result.plus), line("minusDi", "-DI", result.minus), line("adx", "ADX", result.adx)];
        },
    },
    {
        id: "netvolume", name: "Net volume", pane: "own", params: [],
        compute: bars => {
            const vol = volumes(bars);
            return [histogram("netvolume", "Net volume", bars.map((bar, i) => i === 0 ? null : Math.sign(bar.close - bars[i - 1].close) * vol[i]))];
        },
    },
    {
        // A lookback in bars: 252 is 52 weeks only on daily bars from an exchange that closes at weekends.
        id: "hilo52", name: "52 week high/low", pane: "price", params: [length(252)],
        compute: (bars, p) => [line("high", "High", highest(highs(bars), get(p, "length"))), line("low", "Low", lowest(lows(bars), get(p, "length")))],
    },
];
// Live view of every registered indicator, built-in and custom, in registration order.
// Two-symbol indicators. A bar where either side has no close yields a gap, never a guessed value.
const pairs = (bars, other, f) => bars.map((bar, i) => { const b = other?.[i]; return b == null ? null : f(bar.close, b); });
builtIn.push({
    id: "correlation", name: "Correlation Coefficient", pane: "own", needs: "symbol", range: [-1, 1], levels: [0],
    params: [{ key: "length", label: "Length", default: 20, min: 2, max: 500, step: 1 }],
    compute: (bars, p, other) => {
        const n = get(p, "length");
        const out = bars.map(() => null);
        for (let i = n - 1; i < bars.length; i++) {
            let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, ok = true;
            for (let j = i - n + 1; j <= i; j++) {
                const y = other?.[j];
                if (y == null) {
                    ok = false;
                    break;
                }
                const x = bars[j].close;
                sx += x;
                sy += y;
                sxx += x * x;
                syy += y * y;
                sxy += x * y;
            }
            if (!ok)
                continue;
            const vx = sxx - sx * sx / n, vy = syy - sy * sy / n;
            out[i] = vx <= 0 || vy <= 0 ? null : (sxy - sx * sy / n) / Math.sqrt(vx * vy);
        }
        return [line("correlation", "Correlation", out)];
    },
}, { id: "ratio", name: "Ratio", pane: "own", needs: "symbol", params: [], compute: (bars, _p, other) => [line("ratio", "Ratio", pairs(bars, other, (a, b) => b === 0 ? null : a / b))] }, { id: "spread", name: "Spread", pane: "own", needs: "symbol", levels: [0], params: [], compute: (bars, _p, other) => [line("spread", "Spread", pairs(bars, other, (a, b) => a - b))] });
const byId = new Map(builtIn.map(definition => [definition.id, definition]));
export const indicators = builtIn;
// Hosts add their own studies here. Ids are global, so a clash is an error rather than a silent override.
export function registerIndicator(definition) {
    if (!/^[a-z][a-z0-9_]*$/.test(definition.id))
        throw new Error(`indicator id must match /^[a-z][a-z0-9_]*$/, got "${definition.id}"`);
    if (byId.has(definition.id))
        throw new Error(`indicator "${definition.id}" is already registered`);
    if (definition.pane !== "price" && definition.pane !== "own")
        throw new Error(`indicator pane must be "price" or "own", got "${String(definition.pane)}"`);
    for (const p of definition.params) {
        if (!(p.min <= p.default && p.default <= p.max) || !(p.step > 0))
            throw new Error(`${definition.id}.${p.key} needs min <= default <= max and a positive step`);
    }
    builtIn.push(definition);
    byId.set(definition.id, definition);
}
export function indicator(id) {
    const definition = byId.get(id);
    if (!definition)
        throw new Error(`unknown indicator "${id}", expected one of: ${[...byId.keys()].join(", ")}`);
    return definition;
}
export function computeIndicator(id, bars, params = {}, other) {
    const definition = indicator(id);
    if (definition.needs === "symbol" && !other)
        throw new Error(`${id} needs a second symbol's closes`);
    if (other && other.length !== bars.length)
        throw new Error(`${id}: second symbol has ${other.length} values for ${bars.length} bars`);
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
    return definition.compute(bars, resolved, other);
}
