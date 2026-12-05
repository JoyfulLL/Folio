import type { BigDecimal } from '@/core/numeral.ts';
import type { ColorValue } from '@/core/color.ts';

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
    scale: string[];
    emptyCell: string;
    cellBorder: string;
    axisLabel: string;
    outlier: string;
}

const DARK_HEATMAP_COLORS: HeatmapColors = {
    scale: [ '#2c3a44', '#3f6970', '#5c9a8c', '#8fc7ad' ],
    emptyCell: '#1f242b',
    cellBorder: '#333a45',
    axisLabel: '#98a1af',
    outlier: '#d7a15c'
};

const LIGHT_HEATMAP_COLORS: HeatmapColors = {
    scale: [ '#f3f7f7', '#d9e9e5', '#a8cbc0', '#5f9e8d' ],
    emptyCell: '#ffffff',
    cellBorder: '#dfe5ec',
    axisLabel: '#667085',
    outlier: '#c98645'
};

export function getHeatmapColors(isDarkMode: boolean): HeatmapColors {
    return isDarkMode ? DARK_HEATMAP_COLORS : LIGHT_HEATMAP_COLORS;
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
