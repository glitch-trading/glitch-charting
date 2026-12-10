export type Point = readonly [number, number];
export type PlotLine = {
    key: string;
    color: string;
    dashed?: boolean;
    points: (Point | null)[];
};
export declare function LinePlot({ lines, label, xLabel, yLabel, centerX }: {
    lines: PlotLine[];
    label: string;
    xLabel: (value: number) => string;
    yLabel: (value: number) => string;
    centerX?: boolean;
}): import("react").JSX.Element;
