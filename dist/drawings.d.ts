import type { Bar } from "./model.ts";
export type Anchor = {
    time: number;
    price: number;
};
export type LineStyle = "solid" | "dashed" | "dotted";
export declare const LINE_STYLES: readonly LineStyle[];
export declare const TOOLS: readonly [{
    readonly type: "trend_line";
    readonly label: "Trend line";
    readonly group: "Lines";
    readonly points: 2;
}, {
    readonly type: "ray";
    readonly label: "Ray";
    readonly group: "Lines";
    readonly points: 2;
}, {
    readonly type: "extended_line";
    readonly label: "Extended line";
    readonly group: "Lines";
    readonly points: 2;
}, {
    readonly type: "info_line";
    readonly label: "Info line";
    readonly group: "Lines";
    readonly points: 2;
}, {
    readonly type: "arrow";
    readonly label: "Arrow";
    readonly group: "Lines";
    readonly points: 2;
}, {
    readonly type: "horizontal_line";
    readonly label: "Horizontal line";
    readonly group: "Lines";
    readonly points: 1;
}, {
    readonly type: "horizontal_ray";
    readonly label: "Horizontal ray";
    readonly group: "Lines";
    readonly points: 1;
}, {
    readonly type: "vertical_line";
    readonly label: "Vertical line";
    readonly group: "Lines";
    readonly points: 1;
}, {
    readonly type: "cross_line";
    readonly label: "Cross line";
    readonly group: "Lines";
    readonly points: 1;
}, {
    readonly type: "parallel_channel";
    readonly label: "Parallel channel";
    readonly group: "Channels";
    readonly points: 3;
}, {
    readonly type: "regression_trend";
    readonly label: "Regression trend";
    readonly group: "Channels";
    readonly points: 2;
}, {
    readonly type: "pitchfork";
    readonly label: "Pitchfork";
    readonly group: "Channels";
    readonly points: 3;
}, {
    readonly type: "fib_retracement";
    readonly label: "Fib retracement";
    readonly group: "Fibonacci";
    readonly points: 2;
}, {
    readonly type: "fib_extension";
    readonly label: "Trend-based fib extension";
    readonly group: "Fibonacci";
    readonly points: 3;
}, {
    readonly type: "fib_timezone";
    readonly label: "Fib time zone";
    readonly group: "Fibonacci";
    readonly points: 2;
}, {
    readonly type: "rectangle";
    readonly label: "Rectangle";
    readonly group: "Shapes";
    readonly points: 2;
}, {
    readonly type: "ellipse";
    readonly label: "Ellipse";
    readonly group: "Shapes";
    readonly points: 2;
}, {
    readonly type: "triangle";
    readonly label: "Triangle";
    readonly group: "Shapes";
    readonly points: 3;
}, {
    readonly type: "price_range";
    readonly label: "Price range";
    readonly group: "Measure";
    readonly points: 2;
}, {
    readonly type: "date_range";
    readonly label: "Date range";
    readonly group: "Measure";
    readonly points: 2;
}, {
    readonly type: "date_price_range";
    readonly label: "Date and price range";
    readonly group: "Measure";
    readonly points: 2;
}, {
    readonly type: "long_position";
    readonly label: "Long position";
    readonly group: "Positions";
    readonly points: 1;
}, {
    readonly type: "short_position";
    readonly label: "Short position";
    readonly group: "Positions";
    readonly points: 1;
}, {
    readonly type: "text";
    readonly label: "Text";
    readonly group: "Annotations";
    readonly points: 1;
}, {
    readonly type: "arrow_up";
    readonly label: "Arrow up";
    readonly group: "Annotations";
    readonly points: 1;
}, {
    readonly type: "arrow_down";
    readonly label: "Arrow down";
    readonly group: "Annotations";
    readonly points: 1;
}];
export type DrawingType = typeof TOOLS[number]["type"];
export declare const tool: (type: DrawingType) => {
    readonly type: "trend_line";
    readonly label: "Trend line";
    readonly group: "Lines";
    readonly points: 2;
} | {
    readonly type: "ray";
    readonly label: "Ray";
    readonly group: "Lines";
    readonly points: 2;
} | {
    readonly type: "extended_line";
    readonly label: "Extended line";
    readonly group: "Lines";
    readonly points: 2;
} | {
    readonly type: "info_line";
    readonly label: "Info line";
    readonly group: "Lines";
    readonly points: 2;
} | {
    readonly type: "arrow";
    readonly label: "Arrow";
    readonly group: "Lines";
    readonly points: 2;
} | {
    readonly type: "horizontal_line";
    readonly label: "Horizontal line";
    readonly group: "Lines";
    readonly points: 1;
} | {
    readonly type: "horizontal_ray";
    readonly label: "Horizontal ray";
    readonly group: "Lines";
    readonly points: 1;
} | {
    readonly type: "vertical_line";
    readonly label: "Vertical line";
    readonly group: "Lines";
    readonly points: 1;
} | {
    readonly type: "cross_line";
    readonly label: "Cross line";
    readonly group: "Lines";
    readonly points: 1;
} | {
    readonly type: "parallel_channel";
    readonly label: "Parallel channel";
    readonly group: "Channels";
    readonly points: 3;
} | {
    readonly type: "regression_trend";
    readonly label: "Regression trend";
    readonly group: "Channels";
    readonly points: 2;
} | {
    readonly type: "pitchfork";
    readonly label: "Pitchfork";
    readonly group: "Channels";
    readonly points: 3;
} | {
    readonly type: "fib_retracement";
    readonly label: "Fib retracement";
    readonly group: "Fibonacci";
    readonly points: 2;
} | {
    readonly type: "fib_extension";
    readonly label: "Trend-based fib extension";
    readonly group: "Fibonacci";
    readonly points: 3;
} | {
    readonly type: "fib_timezone";
    readonly label: "Fib time zone";
    readonly group: "Fibonacci";
    readonly points: 2;
} | {
    readonly type: "rectangle";
    readonly label: "Rectangle";
    readonly group: "Shapes";
    readonly points: 2;
} | {
    readonly type: "ellipse";
    readonly label: "Ellipse";
    readonly group: "Shapes";
    readonly points: 2;
} | {
    readonly type: "triangle";
    readonly label: "Triangle";
    readonly group: "Shapes";
    readonly points: 3;
} | {
    readonly type: "price_range";
    readonly label: "Price range";
    readonly group: "Measure";
    readonly points: 2;
} | {
    readonly type: "date_range";
    readonly label: "Date range";
    readonly group: "Measure";
    readonly points: 2;
} | {
    readonly type: "date_price_range";
    readonly label: "Date and price range";
    readonly group: "Measure";
    readonly points: 2;
} | {
    readonly type: "long_position";
    readonly label: "Long position";
    readonly group: "Positions";
    readonly points: 1;
} | {
    readonly type: "short_position";
    readonly label: "Short position";
    readonly group: "Positions";
    readonly points: 1;
} | {
    readonly type: "text";
    readonly label: "Text";
    readonly group: "Annotations";
    readonly points: 1;
} | {
    readonly type: "arrow_up";
    readonly label: "Arrow up";
    readonly group: "Annotations";
    readonly points: 1;
} | {
    readonly type: "arrow_down";
    readonly label: "Arrow down";
    readonly group: "Annotations";
    readonly points: 1;
};
export declare const storedPoints: (type: DrawingType) => number;
export type Drawing = {
    id: string;
    type: DrawingType;
    points: Anchor[];
    color: string;
    width: number;
    style: LineStyle;
    text: string;
    locked: boolean;
};
export declare const FIB_LEVELS: number[];
export declare const FIB_TIME: number[];
export declare function createDrawing(type: DrawingType, points: Anchor[], color: string, step: number): Drawing;
export declare function parseDrawing(value: unknown): Drawing;
export type XY = {
    x: number;
    y: number;
};
export type Shape = {
    kind: "segment";
    a: XY;
    b: XY;
    dash?: boolean;
    color?: string;
    arrow?: boolean;
    thin?: boolean;
} | {
    kind: "polygon";
    points: XY[];
    fill: string;
    alpha: number;
    stroke: boolean;
} | {
    kind: "ellipse";
    center: XY;
    rx: number;
    ry: number;
    fill: string;
    alpha: number;
} | {
    kind: "label";
    at: XY;
    text: string;
    align: CanvasTextAlign;
    baseline: CanvasTextBaseline;
    color?: string;
    box?: boolean;
} | {
    kind: "marker";
    at: XY;
    up: boolean;
};
export type Mapper = {
    x(time: number): number;
    y(price: number): number;
    time(x: number): number;
    width: number;
    height: number;
    bars: readonly Bar[];
    index(time: number): number;
    price(value: number): string;
    duration(ms: number): string;
    up: string;
    down: string;
};
export declare function geometry(drawing: Drawing, m: Mapper): Shape[];
export declare function regression(values: number[]): {
    slope: number;
    intercept: number;
    deviation: number;
    at: (x: number) => number;
};
export declare function segmentDistance(p: XY, a: XY, b: XY): number;
export declare function hitShape(shape: Shape, p: XY, tolerance?: number): boolean;
export declare const hitDrawing: (drawing: Drawing, shapes: Shape[], p: XY) => boolean;
export declare function movePoint(drawing: Drawing, index: number, to: Anchor): Anchor[];
export declare function moveDrawing(drawing: Drawing, dt: number, dp: number): Anchor[];
