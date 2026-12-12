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
    readonly type: "trend_angle";
    readonly label: "Trend angle";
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
    readonly type: "flat_top_bottom";
    readonly label: "Flat top/bottom";
    readonly group: "Channels";
    readonly points: 3;
}, {
    readonly type: "disjoint_channel";
    readonly label: "Disjoint channel";
    readonly group: "Channels";
    readonly points: 4;
}, {
    readonly type: "pitchfork";
    readonly label: "Pitchfork";
    readonly group: "Pitchforks";
    readonly points: 3;
}, {
    readonly type: "schiff_pitchfork";
    readonly label: "Schiff pitchfork";
    readonly group: "Pitchforks";
    readonly points: 3;
}, {
    readonly type: "modified_schiff";
    readonly label: "Modified Schiff pitchfork";
    readonly group: "Pitchforks";
    readonly points: 3;
}, {
    readonly type: "inside_pitchfork";
    readonly label: "Inside pitchfork";
    readonly group: "Pitchforks";
    readonly points: 3;
}, {
    readonly type: "pitchfan";
    readonly label: "Pitchfan";
    readonly group: "Pitchforks";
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
    readonly type: "fib_channel";
    readonly label: "Fib channel";
    readonly group: "Fibonacci";
    readonly points: 3;
}, {
    readonly type: "fib_timezone";
    readonly label: "Fib time zone";
    readonly group: "Fibonacci";
    readonly points: 2;
}, {
    readonly type: "fib_fan";
    readonly label: "Fib speed resistance fan";
    readonly group: "Fibonacci";
    readonly points: 2;
}, {
    readonly type: "fib_arcs";
    readonly label: "Fib speed resistance arcs";
    readonly group: "Fibonacci";
    readonly points: 2;
}, {
    readonly type: "fib_circles";
    readonly label: "Fib circles";
    readonly group: "Fibonacci";
    readonly points: 2;
}, {
    readonly type: "fib_spiral";
    readonly label: "Fib spiral";
    readonly group: "Fibonacci";
    readonly points: 2;
}, {
    readonly type: "fib_trend_time";
    readonly label: "Trend-based fib time";
    readonly group: "Fibonacci";
    readonly points: 3;
}, {
    readonly type: "fib_wedge";
    readonly label: "Fib wedge";
    readonly group: "Fibonacci";
    readonly points: 3;
}, {
    readonly type: "gann_fan";
    readonly label: "Gann fan";
    readonly group: "Gann";
    readonly points: 2;
}, {
    readonly type: "gann_box";
    readonly label: "Gann box";
    readonly group: "Gann";
    readonly points: 2;
}, {
    readonly type: "gannbox_square";
    readonly label: "Gann square";
    readonly group: "Gann";
    readonly points: 2;
}, {
    readonly type: "gannbox_fixed";
    readonly label: "Gann square fixed";
    readonly group: "Gann";
    readonly points: 2;
}, {
    readonly type: "abcd";
    readonly label: "ABCD pattern";
    readonly group: "Patterns";
    readonly points: 4;
}, {
    readonly type: "xabcd";
    readonly label: "XABCD pattern";
    readonly group: "Patterns";
    readonly points: 5;
}, {
    readonly type: "cypher_pattern";
    readonly label: "Cypher pattern";
    readonly group: "Patterns";
    readonly points: 5;
}, {
    readonly type: "head_shoulders";
    readonly label: "Head and shoulders";
    readonly group: "Patterns";
    readonly points: 7;
}, {
    readonly type: "triangle_pattern";
    readonly label: "Triangle pattern";
    readonly group: "Patterns";
    readonly points: 4;
}, {
    readonly type: "three_drives";
    readonly label: "Three drives";
    readonly group: "Patterns";
    readonly points: 7;
}, {
    readonly type: "elliott_impulse";
    readonly label: "Elliott impulse wave";
    readonly group: "Elliott";
    readonly points: 6;
}, {
    readonly type: "elliott_correction";
    readonly label: "Elliott correction wave";
    readonly group: "Elliott";
    readonly points: 4;
}, {
    readonly type: "elliott_triangle";
    readonly label: "Elliott triangle wave";
    readonly group: "Elliott";
    readonly points: 6;
}, {
    readonly type: "elliott_double_combo";
    readonly label: "Elliott double combo wave";
    readonly group: "Elliott";
    readonly points: 4;
}, {
    readonly type: "elliott_triple_combo";
    readonly label: "Elliott triple combo wave";
    readonly group: "Elliott";
    readonly points: 6;
}, {
    readonly type: "cyclic_lines";
    readonly label: "Cyclic lines";
    readonly group: "Cycles";
    readonly points: 2;
}, {
    readonly type: "time_cycles";
    readonly label: "Time cycles";
    readonly group: "Cycles";
    readonly points: 2;
}, {
    readonly type: "sine_line";
    readonly label: "Sine line";
    readonly group: "Cycles";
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
    readonly type: "circle";
    readonly label: "Circle";
    readonly group: "Shapes";
    readonly points: 2;
}, {
    readonly type: "triangle";
    readonly label: "Triangle";
    readonly group: "Shapes";
    readonly points: 3;
}, {
    readonly type: "arc";
    readonly label: "Arc";
    readonly group: "Shapes";
    readonly points: 3;
}, {
    readonly type: "curve";
    readonly label: "Curve";
    readonly group: "Shapes";
    readonly points: 3;
}, {
    readonly type: "polyline";
    readonly label: "Polyline";
    readonly group: "Shapes";
    readonly points: 0;
}, {
    readonly type: "path";
    readonly label: "Path";
    readonly group: "Shapes";
    readonly points: 0;
}, {
    readonly type: "brush";
    readonly label: "Brush";
    readonly group: "Shapes";
    readonly points: 0;
}, {
    readonly type: "highlighter";
    readonly label: "Highlighter";
    readonly group: "Shapes";
    readonly points: 0;
}, {
    readonly type: "rotated_rectangle";
    readonly label: "Rotated rectangle";
    readonly group: "Shapes";
    readonly points: 3;
}, {
    readonly type: "double_curve";
    readonly label: "Double curve";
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
    readonly type: "projection";
    readonly label: "Projection";
    readonly group: "Projection";
    readonly points: 3;
}, {
    readonly type: "forecast";
    readonly label: "Forecast";
    readonly group: "Projection";
    readonly points: 2;
}, {
    readonly type: "anchored_vwap";
    readonly label: "Anchored VWAP";
    readonly group: "Volume";
    readonly points: 1;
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
    readonly type: "note";
    readonly label: "Note";
    readonly group: "Annotations";
    readonly points: 1;
}, {
    readonly type: "callout";
    readonly label: "Callout";
    readonly group: "Annotations";
    readonly points: 2;
}, {
    readonly type: "price_label";
    readonly label: "Price label";
    readonly group: "Annotations";
    readonly points: 1;
}, {
    readonly type: "price_note";
    readonly label: "Price note";
    readonly group: "Annotations";
    readonly points: 2;
}, {
    readonly type: "anchored_text";
    readonly label: "Anchored text";
    readonly group: "Annotations";
    readonly points: 1;
}, {
    readonly type: "anchored_note";
    readonly label: "Anchored note";
    readonly group: "Annotations";
    readonly points: 1;
}, {
    readonly type: "signpost";
    readonly label: "Signpost";
    readonly group: "Annotations";
    readonly points: 1;
}, {
    readonly type: "balloon";
    readonly label: "Balloon";
    readonly group: "Annotations";
    readonly points: 1;
}, {
    readonly type: "comment";
    readonly label: "Comment";
    readonly group: "Annotations";
    readonly points: 1;
}, {
    readonly type: "flag";
    readonly label: "Flag";
    readonly group: "Annotations";
    readonly points: 1;
}, {
    readonly type: "arrow_up";
    readonly label: "Arrow up";
    readonly group: "Markers";
    readonly points: 1;
}, {
    readonly type: "arrow_down";
    readonly label: "Arrow down";
    readonly group: "Markers";
    readonly points: 1;
}, {
    readonly type: "arrow_left";
    readonly label: "Arrow left";
    readonly group: "Markers";
    readonly points: 1;
}, {
    readonly type: "arrow_right";
    readonly label: "Arrow right";
    readonly group: "Markers";
    readonly points: 1;
}, {
    readonly type: "arrow_marker";
    readonly label: "Arrow marker";
    readonly group: "Markers";
    readonly points: 2;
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
    readonly type: "trend_angle";
    readonly label: "Trend angle";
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
    readonly type: "flat_top_bottom";
    readonly label: "Flat top/bottom";
    readonly group: "Channels";
    readonly points: 3;
} | {
    readonly type: "disjoint_channel";
    readonly label: "Disjoint channel";
    readonly group: "Channels";
    readonly points: 4;
} | {
    readonly type: "pitchfork";
    readonly label: "Pitchfork";
    readonly group: "Pitchforks";
    readonly points: 3;
} | {
    readonly type: "schiff_pitchfork";
    readonly label: "Schiff pitchfork";
    readonly group: "Pitchforks";
    readonly points: 3;
} | {
    readonly type: "modified_schiff";
    readonly label: "Modified Schiff pitchfork";
    readonly group: "Pitchforks";
    readonly points: 3;
} | {
    readonly type: "inside_pitchfork";
    readonly label: "Inside pitchfork";
    readonly group: "Pitchforks";
    readonly points: 3;
} | {
    readonly type: "pitchfan";
    readonly label: "Pitchfan";
    readonly group: "Pitchforks";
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
    readonly type: "fib_channel";
    readonly label: "Fib channel";
    readonly group: "Fibonacci";
    readonly points: 3;
} | {
    readonly type: "fib_timezone";
    readonly label: "Fib time zone";
    readonly group: "Fibonacci";
    readonly points: 2;
} | {
    readonly type: "fib_fan";
    readonly label: "Fib speed resistance fan";
    readonly group: "Fibonacci";
    readonly points: 2;
} | {
    readonly type: "fib_arcs";
    readonly label: "Fib speed resistance arcs";
    readonly group: "Fibonacci";
    readonly points: 2;
} | {
    readonly type: "fib_circles";
    readonly label: "Fib circles";
    readonly group: "Fibonacci";
    readonly points: 2;
} | {
    readonly type: "fib_spiral";
    readonly label: "Fib spiral";
    readonly group: "Fibonacci";
    readonly points: 2;
} | {
    readonly type: "fib_trend_time";
    readonly label: "Trend-based fib time";
    readonly group: "Fibonacci";
    readonly points: 3;
} | {
    readonly type: "fib_wedge";
    readonly label: "Fib wedge";
    readonly group: "Fibonacci";
    readonly points: 3;
} | {
    readonly type: "gann_fan";
    readonly label: "Gann fan";
    readonly group: "Gann";
    readonly points: 2;
} | {
    readonly type: "gann_box";
    readonly label: "Gann box";
    readonly group: "Gann";
    readonly points: 2;
} | {
    readonly type: "gannbox_square";
    readonly label: "Gann square";
    readonly group: "Gann";
    readonly points: 2;
} | {
    readonly type: "gannbox_fixed";
    readonly label: "Gann square fixed";
    readonly group: "Gann";
    readonly points: 2;
} | {
    readonly type: "abcd";
    readonly label: "ABCD pattern";
    readonly group: "Patterns";
    readonly points: 4;
} | {
    readonly type: "xabcd";
    readonly label: "XABCD pattern";
    readonly group: "Patterns";
    readonly points: 5;
} | {
    readonly type: "cypher_pattern";
    readonly label: "Cypher pattern";
    readonly group: "Patterns";
    readonly points: 5;
} | {
    readonly type: "head_shoulders";
    readonly label: "Head and shoulders";
    readonly group: "Patterns";
    readonly points: 7;
} | {
    readonly type: "triangle_pattern";
    readonly label: "Triangle pattern";
    readonly group: "Patterns";
    readonly points: 4;
} | {
    readonly type: "three_drives";
    readonly label: "Three drives";
    readonly group: "Patterns";
    readonly points: 7;
} | {
    readonly type: "elliott_impulse";
    readonly label: "Elliott impulse wave";
    readonly group: "Elliott";
    readonly points: 6;
} | {
    readonly type: "elliott_correction";
    readonly label: "Elliott correction wave";
    readonly group: "Elliott";
    readonly points: 4;
} | {
    readonly type: "elliott_triangle";
    readonly label: "Elliott triangle wave";
    readonly group: "Elliott";
    readonly points: 6;
} | {
    readonly type: "elliott_double_combo";
    readonly label: "Elliott double combo wave";
    readonly group: "Elliott";
    readonly points: 4;
} | {
    readonly type: "elliott_triple_combo";
    readonly label: "Elliott triple combo wave";
    readonly group: "Elliott";
    readonly points: 6;
} | {
    readonly type: "cyclic_lines";
    readonly label: "Cyclic lines";
    readonly group: "Cycles";
    readonly points: 2;
} | {
    readonly type: "time_cycles";
    readonly label: "Time cycles";
    readonly group: "Cycles";
    readonly points: 2;
} | {
    readonly type: "sine_line";
    readonly label: "Sine line";
    readonly group: "Cycles";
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
    readonly type: "circle";
    readonly label: "Circle";
    readonly group: "Shapes";
    readonly points: 2;
} | {
    readonly type: "triangle";
    readonly label: "Triangle";
    readonly group: "Shapes";
    readonly points: 3;
} | {
    readonly type: "arc";
    readonly label: "Arc";
    readonly group: "Shapes";
    readonly points: 3;
} | {
    readonly type: "curve";
    readonly label: "Curve";
    readonly group: "Shapes";
    readonly points: 3;
} | {
    readonly type: "polyline";
    readonly label: "Polyline";
    readonly group: "Shapes";
    readonly points: 0;
} | {
    readonly type: "path";
    readonly label: "Path";
    readonly group: "Shapes";
    readonly points: 0;
} | {
    readonly type: "brush";
    readonly label: "Brush";
    readonly group: "Shapes";
    readonly points: 0;
} | {
    readonly type: "highlighter";
    readonly label: "Highlighter";
    readonly group: "Shapes";
    readonly points: 0;
} | {
    readonly type: "rotated_rectangle";
    readonly label: "Rotated rectangle";
    readonly group: "Shapes";
    readonly points: 3;
} | {
    readonly type: "double_curve";
    readonly label: "Double curve";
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
    readonly type: "projection";
    readonly label: "Projection";
    readonly group: "Projection";
    readonly points: 3;
} | {
    readonly type: "forecast";
    readonly label: "Forecast";
    readonly group: "Projection";
    readonly points: 2;
} | {
    readonly type: "anchored_vwap";
    readonly label: "Anchored VWAP";
    readonly group: "Volume";
    readonly points: 1;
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
    readonly type: "note";
    readonly label: "Note";
    readonly group: "Annotations";
    readonly points: 1;
} | {
    readonly type: "callout";
    readonly label: "Callout";
    readonly group: "Annotations";
    readonly points: 2;
} | {
    readonly type: "price_label";
    readonly label: "Price label";
    readonly group: "Annotations";
    readonly points: 1;
} | {
    readonly type: "price_note";
    readonly label: "Price note";
    readonly group: "Annotations";
    readonly points: 2;
} | {
    readonly type: "anchored_text";
    readonly label: "Anchored text";
    readonly group: "Annotations";
    readonly points: 1;
} | {
    readonly type: "anchored_note";
    readonly label: "Anchored note";
    readonly group: "Annotations";
    readonly points: 1;
} | {
    readonly type: "signpost";
    readonly label: "Signpost";
    readonly group: "Annotations";
    readonly points: 1;
} | {
    readonly type: "balloon";
    readonly label: "Balloon";
    readonly group: "Annotations";
    readonly points: 1;
} | {
    readonly type: "comment";
    readonly label: "Comment";
    readonly group: "Annotations";
    readonly points: 1;
} | {
    readonly type: "flag";
    readonly label: "Flag";
    readonly group: "Annotations";
    readonly points: 1;
} | {
    readonly type: "arrow_up";
    readonly label: "Arrow up";
    readonly group: "Markers";
    readonly points: 1;
} | {
    readonly type: "arrow_down";
    readonly label: "Arrow down";
    readonly group: "Markers";
    readonly points: 1;
} | {
    readonly type: "arrow_left";
    readonly label: "Arrow left";
    readonly group: "Markers";
    readonly points: 1;
} | {
    readonly type: "arrow_right";
    readonly label: "Arrow right";
    readonly group: "Markers";
    readonly points: 1;
} | {
    readonly type: "arrow_marker";
    readonly label: "Arrow marker";
    readonly group: "Markers";
    readonly points: 2;
};
export declare const storedPoints: (type: DrawingType) => number;
export declare const FREEHAND: ReadonlySet<DrawingType>;
export declare const isVariable: (type: DrawingType) => boolean;
export declare const MAX_POINTS = 2000;
export type Drawing = {
    id: string;
    type: DrawingType;
    points: Anchor[];
    color: string;
    width: number;
    style: LineStyle;
    text: string;
    locked: boolean;
    hidden?: boolean;
    fill?: string;
    fillDown?: string;
    fillOpacity?: number;
    extend?: "left" | "right" | "both";
    fontSize?: number;
    bold?: boolean;
    italic?: boolean;
    levels?: number[];
    group?: string;
};
export declare const EXTENDABLE: ReadonlySet<DrawingType>;
export declare const TWO_FILL_TOOLS: ReadonlySet<DrawingType>;
export declare const LEVEL_TOOLS: ReadonlySet<DrawingType>;
export declare const FIB_LEVELS: number[];
export declare const FIB_TIME: number[];
export declare const FIB_FAN: number[];
export declare const FIB_RADII: number[];
export declare const GANN_BOX: number[];
export declare const FIB_TREND_TIME: number[];
export declare const PITCHFAN: number[];
export declare const GANN_ANGLES: readonly [readonly [1, 8], readonly [1, 4], readonly [1, 3], readonly [1, 2], readonly [1, 1], readonly [2, 1], readonly [3, 1], readonly [4, 1], readonly [8, 1]];
export declare const TEXT_TOOLS: ReadonlySet<DrawingType>;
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
    alpha?: number;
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
export declare function anchoredVwap(bars: readonly Bar[], from: number): (number | null)[];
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
export declare const STYLE_KEYS: readonly ["color", "width", "style", "fill", "fillDown", "fillOpacity", "extend", "fontSize", "bold", "italic", "levels"];
export type DrawingStyle = Partial<Pick<Drawing, typeof STYLE_KEYS[number]>>;
export declare function pickStyle(drawing: Drawing): DrawingStyle;
export declare function parseStyle(value: unknown): DrawingStyle;
