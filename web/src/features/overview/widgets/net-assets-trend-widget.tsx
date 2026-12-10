import { useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router';
import type { EChartsCoreOption } from 'echarts/core';
import { mdiChartTimelineVariant } from '@mdi/js';
import { EChart } from '@/shared/components/echart';
import { formatMoney } from '@/shared/lib/money';
import { monthlyTransactionListUrl, useAssetTrend } from '../overview-data';
import { WidgetCard } from './widget-card';

interface NetAssetsTrendWidgetProps {
    title?: string;
    settings: Record<string, unknown>;
}

export function NetAssetsTrendWidget({ title, settings }: NetAssetsTrendWidgetProps) {
    const navigate = useNavigate();
    const months = typeof settings['months'] === 'number' ? settings['months'] : 12;
    const smoothCurve = settings['smoothCurve'] !== false;
    const showXAxisLabels = settings['showXAxisLabels'] !== false;
    const showLegend = settings['showLegend'] !== false;
    const { data, loading, error } = useAssetTrend(months);
    const points = data ?? [];

    const option = useMemo<EChartsCoreOption>(() => ({
        animation: false,
        grid: { left: 8, right: 8, top: showLegend ? 28 : 8, bottom: showXAxisLabels ? 24 : 4 },
        tooltip: { trigger: 'axis' },
        legend: { show: showLegend, bottom: 0, data: ['Net assets'] },
        xAxis: {
            type: 'category',
            boundaryGap: false,
            data: points.map((point) => point.key),
            axisLabel: { show: showXAxisLabels },
        },
        yAxis: {
            type: 'value',
            axisLabel: { formatter: (value: number) => formatMoney(value) },
        },
        series: [
            {
                name: 'Net assets',
                type: 'line',
                smooth: smoothCurve,
                symbol: 'none',
                areaStyle: { opacity: 0.14 },
                data: points.map((point) => point.value),
            },
        ],
    }), [points, showLegend, showXAxisLabels, smoothCurve]);

    const handleClick = useCallback((params: unknown) => {
        const dataIndex = (params as { dataIndex?: number }).dataIndex;
        const key = typeof dataIndex === 'number' ? points[dataIndex]?.key : undefined;
        if (key) {
            navigate(monthlyTransactionListUrl(key));
        }
    }, [navigate, points]);

    return (
        <WidgetCard title={title || 'Net Assets Trends'} icon={mdiChartTimelineVariant} className="overview-widget--flush-body">
            {loading && !points.length ? (
                <div className="overview-widget__empty"><span>{error ?? 'Loading…'}</span></div>
            ) : (
                <EChart option={option} className="h-full w-full" onClick={handleClick} />
            )}
        </WidgetCard>
    );
}
