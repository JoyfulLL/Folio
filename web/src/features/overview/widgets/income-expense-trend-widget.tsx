import { useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router';
import type { EChartsCoreOption } from 'echarts/core';
import { mdiPoll } from '@mdi/js';
import { EChart } from '@/shared/components/echart';
import { OVERVIEW_TRANSACTION_TYPE, monthlyTransactionListUrl, useExpenseTrend } from '../overview-data';
import { WidgetCard } from './widget-card';

export function IncomeExpenseTrendWidget() {
    const navigate = useNavigate();
    const { data, loading } = useExpenseTrend();
    const points = data ?? [];

    const option = useMemo<EChartsCoreOption>(() => ({
        animation: false,
        grid: { left: 2, right: 2, top: 8, bottom: 2 },
        tooltip: { trigger: 'axis' },
        xAxis: {
            type: 'category',
            boundaryGap: false,
            show: false,
            data: points.map((point) => point.month),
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
                data: points.map((point) => point.amount),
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
    }), [points]);

    const handleClick = useCallback((params: unknown) => {
        const dataIndex = (params as { dataIndex?: number }).dataIndex;
        const key = typeof dataIndex === 'number' ? points[dataIndex]?.key : undefined;
        if (key) {
            navigate(monthlyTransactionListUrl(key, OVERVIEW_TRANSACTION_TYPE.expense));
        }
    }, [navigate, points]);

    return (
        <WidgetCard title="Expense Trends" icon={mdiPoll} className="overview-widget--flush-body">
            {loading && points.length === 0 ? (
                <div className="overview-widget__empty"><span>Loading…</span></div>
            ) : (
                <EChart option={option} className="h-full w-full" onClick={handleClick} />
            )}
        </WidgetCard>
    );
}
