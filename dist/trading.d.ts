import type { Primitive } from "./chart.ts";
import type { XY } from "./drawings.ts";
export type LineStyle = "solid" | "dashed" | "dotted";
export declare const LINE_STYLES: readonly LineStyle[];
export type PositionSide = "long" | "short";
export type ExecutionDirection = "buy" | "sell";
export type PrimitiveHost = {
    addPrimitive(primitive: Primitive): () => void;
    invalidate(): void;
};
export type Box = {
    id: string;
    text: string;
    x: number;
    y: number;
    w: number;
    h: number;
};
export type Measure = (text: string) => number;
export declare const LABEL_HEIGHT = 18;
export declare const LABEL_PADDING = 6;
export declare const LABEL_MARGIN = 8;
export declare const LINE_HIT = 4;
export declare function layoutLabel(items: readonly {
    id: string;
    text: string;
}[], measure: Measure, plotWidth: number, y: number): Box[];
export declare function boxAt(boxes: readonly Box[], p: XY): Box | null;
export declare function onLine(p: XY, y: number, plotWidth: number): boolean;
export declare function crisp(y: number, lineWidth?: number, dpr?: number): number;
export declare function dash(style: LineStyle, lineWidth: number): number[];
export declare function arrowPoints(x: number, y: number, direction: ExecutionDirection, size?: number): XY[];
type LineOptions = {
    price: number;
    text: string;
    quantity: string;
    color?: string;
    lineStyle?: LineStyle;
    lineWidth?: number;
    editable?: boolean;
    format?: (price: number) => string;
    onMove?: (price: number) => void;
};
type LineHandle<H> = {
    getPrice(): number;
    setPrice(price: number): H;
    setText(text: string): H;
    setQuantity(quantity: string): H;
    setColor(color: string): H;
    setLineStyle(style: LineStyle): H;
    setEditable(editable: boolean): H;
    remove(): void;
};
export type OrderLineOptions = LineOptions & {
    cancellable?: boolean;
    onModify?: () => void;
    onCancel?: () => void;
};
export interface OrderLine extends LineHandle<OrderLine> {
}
export declare function createOrderLine(chart: PrimitiveHost, options: OrderLineOptions): OrderLine;
export type PositionLineOptions = LineOptions & {
    side: PositionSide;
    onClose?: () => void;
    onReverse?: () => void;
    onProtect?: () => void;
};
export interface PositionLine extends LineHandle<PositionLine> {
    setSide(side: PositionSide): PositionLine;
}
export declare function createPositionLine(chart: PrimitiveHost, options: PositionLineOptions): PositionLine;
export type ExecutionShapeOptions = {
    time: number;
    price: number;
    direction: ExecutionDirection;
    text?: string;
    color?: string;
};
export type ExecutionShape = {
    setTime(time: number): ExecutionShape;
    setPrice(price: number): ExecutionShape;
    setText(text: string): ExecutionShape;
    setDirection(direction: ExecutionDirection): ExecutionShape;
    remove(): void;
};
export declare function createExecutionShape(chart: PrimitiveHost, options: ExecutionShapeOptions): ExecutionShape;
export {};
