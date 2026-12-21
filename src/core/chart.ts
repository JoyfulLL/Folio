import type { BigDecimal } from '@/core/numeral.ts';
import type { ColorValue } from '@/core/color.ts';
import type { Coordinate } from '@/core/coordinate.ts';

export enum ChartValueType {
    Amount = 'amount',
    Percent = 'percent',
    Number = 'number'
}

export enum TransactionCalendarHeatmapOutlierColorMode {
    Disabled = 'disabled',
    TopCount = 'topCount',
    AboveAmount = 'aboveAmount'
}

export interface HeatmapColors {
    levels: string[];
    emptyCell: string;
    cellBorder: string;
    axisLabel: string;
    outlier: string;
}

const DARK_HEATMAP_COLORS: HeatmapColors = {
    levels: [ '#79503f', '#a4694c', '#cc9068', '#f0bd99' ],
    emptyCell: '#2a2420',
    cellBorder: '#17130f',
    axisLabel: '#a8998c',
    outlier: '#5bb8c4'
};

const LIGHT_HEATMAP_COLORS: HeatmapColors = {
    levels: [ '#fae9df', '#f5d1b9', '#ecb08a', '#dd9064' ],
    emptyCell: '#f1ece5',
    cellBorder: '#ffffff',
    axisLabel: '#6f6055',
    outlier: '#2f7f8c'
};

export function getHeatmapColors(isDarkMode: boolean): HeatmapColors {
    return isDarkMode ? DARK_HEATMAP_COLORS : LIGHT_HEATMAP_COLORS;
}

export interface HeatmapLevelThresholds {
    min: number;
    q1: number;
    q2: number;
    q3: number;
    max: number;
}

export interface HeatmapVisualMapPiece {
    gte: number;
    lt?: number;
    lte?: number;
    color: string;
}

export function getHeatmapLevelThresholds(values: number[]): HeatmapLevelThresholds {
    if (!values.length) {
        return { min: 0, q1: 0, q2: 0, q3: 0, max: 0 };
    }

    const sortedValues = [...values].sort((a, b) => a - b);

    function valueAtQuantile(quantile: number): number {
        const position: number = (sortedValues.length - 1) * quantile;
        const lowerIndex: number = Math.floor(position);
        const upperIndex: number = Math.ceil(position);
        const lowerValue: number = sortedValues[lowerIndex] ?? 0;
        const upperValue: number = sortedValues[upperIndex] ?? lowerValue;

        return lowerValue + (upperValue - lowerValue) * (position - lowerIndex);
    }

    return {
        min: sortedValues[0] ?? 0,
        q1: valueAtQuantile(0.25),
        q2: valueAtQuantile(0.5),
        q3: valueAtQuantile(0.75),
        max: sortedValues[sortedValues.length - 1] ?? 0
    };
}

export function getHeatmapVisualMapPieces(thresholds: HeatmapLevelThresholds, colors: HeatmapColors): HeatmapVisualMapPiece[] {
    return [
        { gte: thresholds.min, lt: thresholds.q1, color: colors.levels[0] ?? '' },
        { gte: thresholds.q1, lt: thresholds.q2, color: colors.levels[1] ?? '' },
        { gte: thresholds.q2, lt: thresholds.q3, color: colors.levels[2] ?? '' },
        { gte: thresholds.q3, lte: thresholds.max, color: colors.levels[3] ?? '' }
    ];
}

export interface CategoricalChartSourceDataItem {
    id?: string;
    name: string;
    value: BigDecimal;
    percent?: number;
    hidden?: boolean;
    color?: ColorValue;
}

export interface AxisChartSourceDataItem {
    id?: string;
    name: string;
    values: BigDecimal[];
    displayOrders: number[];
    hidden?: boolean;
    color?: ColorValue;
}

export interface TrendsChartSourceDataItem {
    id?: string;
    name: string;
    items: { value: BigDecimal }[];
    displayOrders: number[];
    percent?: number;
    hidden?: boolean;
    color?: ColorValue;
}

export interface CalendarChartSourceDataItem {
    id: string;
    value: BigDecimal;
    hidden?: boolean;
}

export interface MapChartSourceDataItem {
    id: string;
    value: BigDecimal;
    path: Coordinate[];
    center: Coordinate;
}
