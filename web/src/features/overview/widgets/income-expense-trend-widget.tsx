import { useMemo } from 'react';
import type { EChartsCoreOption } from 'echarts/core';
import { mdiPoll } from '@mdi/js';
import { EChart } from '@/shared/components/echart';
import { EXPENSE_TREND } from '../demo-data';
import { WidgetCard } from './widget-card';

export function IncomeExpenseTrendWidget() {
    const option = useMemo<EChartsCoreOption>(() => ({
        animation: false,
        grid: { left: 2, right: 2, top: 8, bottom: 2 },
        tooltip: { trigger: 'axis' },
        xAxis: {
            type: 'category',
            boundaryGap: false,
            show: false,
            data: EXPENSE_TREND.map((point) => point.month),
        },
        yAxis: {
            type: 'value',
            show: false,
            max: (value: { max: number }) => Math.round(value.max * 1.15),
        },
        series: [
            {
                type: 'line',
                smooth: true,
                symbol: 'none',
                data: EXPENSE_TREND.map((point) => point.amount),
                lineStyle: { width: 2, color: '#3ba191' },
                areaStyle: {
                    color: {
                        type: 'linear',
                        x: 0,
                        y: 0,
                        x2: 0,
                        y2: 1,
                        colorStops: [
                            { offset: 0, color: 'rgba(59, 161, 145, 0.32)' },
                            { offset: 1, color: 'rgba(59, 161, 145, 0.02)' },
                        ],
                    },
                },
            },
        ],
    }), []);

    return (
        <WidgetCard title="Expense Trends" icon={mdiPoll} className="overview-widget--flush-body">
            <EChart option={option} className="h-full w-full" />
        </WidgetCard>
    );
}
