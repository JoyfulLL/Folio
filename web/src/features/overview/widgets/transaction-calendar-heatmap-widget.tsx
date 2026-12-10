import { useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router';
import type { EChartsCoreOption } from 'echarts/core';
import { mdiCalendarMonthOutline } from '@mdi/js';
import { useThemeStore } from '@/stores/theme';
import { EChart } from '@/shared/components/echart';
import { getHeatmapColors, getHeatmapLevelThresholds, getHeatmapVisualMapPieces } from '@/core/chart';
import { formatMoney } from '@/shared/lib/money';
import { TODAY, dayTransactionListUrl, formatDay, useHeatmapPoints } from '../overview-data';
import { WidgetCard } from './widget-card';

const DAY_NAMES = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

const longDateFormatter = new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
});

export function TransactionCalendarHeatmapWidget() {
    const navigate = useNavigate();
    const mode = useThemeStore((state) => state.mode);
    const isDark = mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    const { data: heatmapData, loading } = useHeatmapPoints(12);

    const option = useMemo<EChartsCoreOption>(() => {
        const points = heatmapData ?? [];
        const data: [string, number][] = points.map((point) => [point.date, point.value]);
        const thresholds = getHeatmapLevelThresholds(points.map((point) => point.value));
        const colors = getHeatmapColors(isDark);
        const rangeStart = new Date(TODAY.getFullYear(), TODAY.getMonth() - 11, 1);
        const rangeEnd = new Date(TODAY.getFullYear(), TODAY.getMonth() + 1, 0);

        return {
            tooltip: {
                backgroundColor: isDark ? '#333' : '#fff',
                borderColor: isDark ? '#333' : '#fff',
                textStyle: {
                    color: isDark ? '#eee' : '#333',
                },
                formatter: (params: unknown) => {
                    const dataItem = (params as { data?: [string, number]; color?: string }).data;
                    const color = (params as { color?: string }).color ?? colors.levels[3];
                    const dateText = dataItem?.[0] ? longDateFormatter.format(new Date(`${dataItem[0]}T00:00:00`)) : '';
                    const displayValue = dataItem?.[1] != null ? formatMoney(dataItem[1]) : '';

                    return `<div>${dateText}</div><div><span class="chart-pointer" style="background-color: ${color}"></span><span>Expense</span><span style="margin-left: 20px">${displayValue}</span></div>`;
                },
            },
            visualMap: {
                type: 'piecewise',
                show: false,
                min: thresholds.min,
                max: thresholds.max,
                showLabel: false,
                pieces: getHeatmapVisualMapPieces(thresholds, colors),
            },
            calendar: {
                range: [formatDay(rangeStart), formatDay(rangeEnd)],
                orient: 'horizontal',
                left: 40,
                top: 0,
                right: 20,
                bottom: 10,
                cellSize: ['auto', 20],
                itemStyle: {
                    color: colors.emptyCell,
                    borderColor: colors.cellBorder,
                    borderWidth: 2,
                    borderRadius: 2,
                },
                splitLine: {
                    show: false,
                },
                dayLabel: {
                    firstDay: 1,
                    nameMap: DAY_NAMES,
                    color: colors.axisLabel,
                },
                monthLabel: {
                    show: false,
                },
                yearLabel: {
                    show: false,
                },
            },
            series: [
                {
                    type: 'heatmap',
                    coordinateSystem: 'calendar',
                    data,
                    label: {
                        show: false,
                    },
                    emphasis: {
                        itemStyle: {
                            shadowBlur: 6,
                            shadowColor: isDark ? 'rgba(255, 255, 255, 0.5)' : 'rgba(0, 0, 0, 0.5)',
                        },
                    },
                },
            ],
        };
    }, [isDark, heatmapData]);

    const handleClick = useCallback((params: unknown) => {
        const dataItem = (params as { data?: [string, number] }).data;
        if (dataItem?.[0]) {
            navigate(dayTransactionListUrl(dataItem[0]));
        }
    }, [navigate]);

    return (
        <WidgetCard
            title="Transaction Calendar Heatmap"
            icon={mdiCalendarMonthOutline}
            className="overview-widget--flush-body"
            bodyClassName="transaction-calendar-heatmap-body"
        >
            {loading && !heatmapData ? (
                <div className="overview-widget__empty"><span>Loading…</span></div>
            ) : (
                <EChart option={option} className="h-full w-full transaction-calendar-heatmap-chart" onClick={handleClick} />
            )}
        </WidgetCard>
    );
}
