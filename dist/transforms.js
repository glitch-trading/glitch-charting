// Brick/column outputs: one Bar per brick, line or column. `time` is the source bar at which it reached its
// final extent. Box-based types (renko, point and figure) build on a grid anchored at the first close.
// Absorbs float error so 0.3 / 0.1 counts as 3 boxes, not 2.
const EPS = 1e-9;
function positive(name, value, integer = false) {
    if (!Number.isFinite(value) || value <= 0)
        throw new Error(`${name} must be a positive finite number, got ${value}`);
    if (integer && !Number.isInteger(value))
        throw new Error(`${name} must be an integer, got ${value}`);
    return value;
}
// Sums source volume until a brick takes it. Stays null while every source volume is null.
function volumes() {
    let pending = null;
    return {
        add(v) { if (v !== null)
            pending = (pending ?? 0) + v; },
        take() { const v = pending; pending = v === null ? null : 0; return v; },
    };
}
const brick = (time, open, close, volume) => ({ time, open, high: Math.max(open, close), low: Math.min(open, close), close, volume });
export function heikinAshi(bars) {
    const out = [];
    for (const [i, b] of bars.entries()) {
        const close = (b.open + b.high + b.low + b.close) / 4;
        const prev = out[i - 1];
        const open = prev ? (prev.open + prev.close) / 2 : (b.open + b.close) / 2;
        out.push({ time: b.time, open, high: Math.max(b.high, open, close), low: Math.min(b.low, open, close), close, volume: b.volume });
    }
    return out;
}
// Wilder ATR: seeded with the mean of the first `length` true ranges, then smoothed to the last bar.
function atr(bars, length) {
    if (bars.length < length)
        throw new Error(`atrLength ${length} needs at least ${length} bars, got ${bars.length}`);
    const tr = bars.map((b, i) => i === 0 ? b.high - b.low
        : Math.max(b.high - b.low, Math.abs(b.high - bars[i - 1].close), Math.abs(b.low - bars[i - 1].close)));
    let value = tr.slice(0, length).reduce((sum, v) => sum + v, 0) / length;
    for (let i = length; i < tr.length; i++)
        value = (value * (length - 1) + tr[i]) / length;
    return value;
}
// Traditional close-based renko: continuing needs one box beyond the last brick, reversing needs two
// (one past the last brick's open). Only completed bricks are emitted.
export function renko(bars, opts) {
    if ("boxSize" in opts)
        positive("boxSize", opts.boxSize);
    else if ("atrLength" in opts)
        positive("atrLength", opts.atrLength, true);
    else
        throw new Error("renko expects { boxSize } or { atrLength }");
    if (bars.length === 0)
        return [];
    const box = "boxSize" in opts ? opts.boxSize : atr(bars, opts.atrLength);
    if (!(box > 0))
        throw new Error(`ATR-derived boxSize must be positive, got ${box}`);
    const anchor = bars[0].close;
    const level = (k) => anchor + k * box;
    const vol = volumes();
    const out = [];
    let last = 0;
    let dir = 0;
    for (const b of bars) {
        vol.add(b.volume);
        const x = (b.close - anchor) / box;
        const up = Math.floor(x + EPS);
        const down = Math.ceil(x - EPS);
        const upFrom = dir === -1 ? last + 1 : last;
        const downFrom = dir === 1 ? last - 1 : last;
        if (up > upFrom) {
            for (let k = upFrom; k < up; k++)
                out.push(brick(b.time, level(k), level(k + 1), vol.take()));
            last = up;
            dir = 1;
        }
        else if (down < downFrom) {
            for (let k = downFrom; k > down; k--)
                out.push(brick(b.time, level(k), level(k - 1), vol.take()));
            last = down;
            dir = -1;
        }
    }
    return out;
}
// Close-based. A reversal must break the extreme of the last `lines` lines (all of them while fewer exist)
// and is drawn from the last line's open.
export function lineBreak(bars, lines = 3) {
    positive("lines", lines, true);
    if (bars.length === 0)
        return [];
    const vol = volumes();
    const out = [];
    const first = bars[0].close;
    for (const b of bars) {
        vol.add(b.volume);
        const c = b.close;
        const prev = out.at(-1);
        if (!prev) {
            if (c !== first)
                out.push(brick(b.time, first, c, vol.take()));
            continue;
        }
        const recent = out.slice(-lines);
        const up = prev.close > prev.open;
        if (up ? c > prev.close : c < prev.close)
            out.push(brick(b.time, prev.close, c, vol.take()));
        else if (up ? c < Math.min(...recent.map((l) => l.low)) : c > Math.max(...recent.map((l) => l.high)))
            out.push(brick(b.time, prev.open, c, vol.take()));
    }
    return out;
}
// Close-based. `reversalPct` is in percent (4 = 4%) of the current line's extreme. The first line starts once
// price moves a full reversal from the first close, so every line spans at least one reversal. The last line
// is emitted while still in progress. Yang/yin thickness is not represented: a renderer can derive it by
// comparing each line's close with the extremes of the lines before it.
export function kagi(bars, opts) {
    if ("reversal" in opts)
        positive("reversal", opts.reversal);
    else if ("reversalPct" in opts)
        positive("reversalPct", opts.reversalPct);
    else
        throw new Error("kagi expects { reversal } or { reversalPct }");
    if (bars.length === 0)
        return [];
    const rev = (price) => "reversal" in opts ? opts.reversal : Math.abs(price) * opts.reversalPct / 100;
    const vol = volumes();
    const out = [];
    let open = bars[0].close;
    let extreme = open;
    let dir = 0;
    let time = bars[0].time;
    for (const b of bars) {
        const c = b.close;
        if (dir === 0) {
            if (Math.abs(c - open) >= rev(open))
                [dir, extreme, time] = [Math.sign(c - open), c, b.time];
        }
        else if (dir * (c - extreme) > 0)
            [extreme, time] = [c, b.time];
        else if (dir * (extreme - c) >= rev(extreme)) {
            out.push(brick(time, open, extreme, vol.take()));
            [dir, open, extreme, time] = [-dir, extreme, c, b.time];
        }
        vol.add(b.volume);
    }
    if (dir !== 0)
        out.push(brick(time, open, extreme, vol.take()));
    return out;
}
// Close-based (not high/low). A column of Xs (up) or Os (down) is open = first box, close = last box, so an
// X column has open = bottom and an O column open = top. The first column starts one box from the first close;
// a reversal needs `reversal` boxes and starts one box off the prior column's extreme. The last column is
// emitted while still in progress.
export function pointAndFigure(bars, opts) {
    const box = positive("boxSize", opts.boxSize);
    const reversal = positive("reversal", opts.reversal ?? 3, true);
    if (bars.length === 0)
        return [];
    const anchor = bars[0].close;
    const level = (k) => anchor + k * box;
    const vol = volumes();
    const out = [];
    let dir = 0;
    let lo = 0;
    let hi = 0;
    let time = bars[0].time;
    const push = () => out.push(dir === 1 ? brick(time, level(lo), level(hi), vol.take()) : brick(time, level(hi), level(lo), vol.take()));
    for (const b of bars) {
        const x = (b.close - anchor) / box;
        const up = Math.floor(x + EPS);
        const down = Math.ceil(x - EPS);
        if (dir === 0) {
            if (up >= 1)
                [dir, hi, time] = [1, up, b.time];
            else if (down <= -1)
                [dir, lo, time] = [-1, down, b.time];
        }
        else if (dir === 1) {
            if (up > hi)
                [hi, time] = [up, b.time];
            else if (down <= hi - reversal) {
                push();
                [dir, hi, lo, time] = [-1, hi - 1, down, b.time];
            }
        }
        else if (down < lo)
            [lo, time] = [down, b.time];
        else if (up >= lo + reversal) {
            push();
            [dir, lo, hi, time] = [1, lo + 1, up, b.time];
        }
        vol.add(b.volume);
    }
    if (dir !== 0)
        push();
    return out;
}
// Close-based: each bar spans exactly `range` from low to high, except the last, which is still forming.
// A close that jumps several ranges emits one bar per range, all at that source bar's time.
export function rangeBars(bars, range) {
    positive("range", range);
    if (bars.length === 0)
        return [];
    const vol = volumes();
    const out = [];
    const first = bars[0].close;
    let cur = { time: bars[0].time, open: first, high: first, low: first, close: first, volume: null };
    for (const b of bars) {
        vol.add(b.volume);
        const c = b.close;
        while (c - cur.low >= range - EPS || cur.high - c >= range - EPS) {
            const edge = c > cur.low ? cur.low + range : cur.high - range;
            out.push({ ...cur, time: b.time, high: Math.max(cur.high, edge), low: Math.min(cur.low, edge), close: edge, volume: vol.take() });
            cur = { time: b.time, open: edge, high: edge, low: edge, close: edge, volume: null };
            if (c === edge)
                break;
        }
        cur = { ...cur, time: b.time, high: Math.max(cur.high, c), low: Math.min(cur.low, c), close: c };
    }
    out.push({ ...cur, volume: vol.take() });
    return out;
}
