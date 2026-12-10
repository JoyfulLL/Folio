import { useMemo } from 'react';
import { useThemeStore } from '@/stores/theme';
import { EChart } from '@/shared/components/echart';
import { formatMoney } from '@/shared/lib/money';
import type { AnalysisType, ChartDataTypeOption, CategoricalItem, SeriesPoint } from '@/features/statistics/statistics-data';

interface StatisticsChartProps {
    analysisType: AnalysisType;
    chartType: string;
    dataType: ChartDataTypeOption;
    items?: CategoricalItem[];
    series?: SeriesPoint[];
    accountNames?: string[];
    height?: number | string;
    compact?: boolean;
}

function useChartTheme() {
    const mode = useThemeStore((state) => state.mode);
    return useMemo(() => {
        const dark = mode === 'dark' || (mode === 'system' && typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches);
        return {
            text: dark ? '#d8cec5' : '#5c534a',
            muted: dark ? 'rgba(216, 206, 197, 0.65)' : 'rgba(92, 83, 74, 0.6)',
            line: dark ? 'rgba(236, 226, 217, 0.12)' : 'rgba(54, 47, 42, 0.08)',
            tooltipBg: dark ? '#2b2825' : '#ffffff',
            tooltipText: dark ? '#ece2d9' : '#36302a',
        };
    }, [mode]);
}

export function StatisticsChart({ analysisType, chartType, dataType, items: itemsProp, series: seriesProp = [], accountNames = [], height = 560, compact = false }: StatisticsChartProps) {
    const theme = useChartTheme();
    const isDark = theme.text !== '#5c534a';

    const option = useMemo(() => {
        if (analysisType === 'categorical') {
            const items = itemsProp ?? [];

            if (dataType.kind === 'overview') {
                const accounts = accountNames.slice(0, 5).map((name) => ({ name }));
                return {
                    backgroundColor: 'transparent',
                    tooltip: {
                        trigger: 'item',
                        backgroundColor: theme.tooltipBg,
                        borderColor: theme.line,
                        textStyle: { color: theme.tooltipText },
                        valueFormatter: (value: number) => formatMoney(value),
                    },
                    series: [
                        {
                            type: 'sankey',
                            top: 24,
                            bottom: 24,
                            left: 24,
                            right: 120,
                            nodeGap: 14,
                            nodeWidth: 14,
                            emphasis: { focus: 'adjacency' },
                            label: { color: theme.text, fontSize: 12 },
                            lineStyle: { color: 'gradient', opacity: 0.24, curveness: 0.5 },
                            data: [
                                ...items.slice(0, 5).map((item) => ({ name: item.name, itemStyle: { color: item.color } })),
                                ...accounts.map((account) => ({ name: account.name, itemStyle: { color: '#9a8f82' } })),
                            ],
                            links: items.slice(0, 5).flatMap((item, index) =>
                                accounts.map((account, accountIndex) => ({
                                    source: item.name,
                                    target: account.name,
                                    value: Math.round(item.value * (0.6 / Math.max(1, accounts.length) + index * 0.01 + accountIndex * 0.01)),
                                })),
                            ),
                        },
                    ],
                };
            }

            if (chartType === 'radar') {
                return {
                    backgroundColor: 'transparent',
                    tooltip: {
                        trigger: 'item',
                        backgroundColor: theme.tooltipBg,
                        borderColor: theme.line,
                        textStyle: { color: theme.tooltipText },
                    },
                    radar: {
                        center: ['50%', '54%'],
                        radius: '68%',
                        axisName: { color: theme.text, fontSize: 12 },
                        axisLine: { lineStyle: { color: theme.line } },
                        splitLine: { lineStyle: { color: theme.line } },
                        splitArea: { areaStyle: { color: 'transparent' } },
                        indicator: items.slice(0, 6).map((item) => ({ name: item.name, max: Math.max(...items.map((entry) => entry.value)) })),
                    },
                    series: [
                        {
                            type: 'radar',
                            symbolSize: 5,
                            lineStyle: { width: 2 },
                            areaStyle: { opacity: 0.16 },
                            data: [{ value: items.slice(0, 6).map((item) => item.value), itemStyle: { color: '#ef7624' } }],
                        },
                    ],
                };
            }

            return {
                backgroundColor: 'transparent',
                color: items.map((item) => item.color),
                tooltip: {
                    trigger: 'item',
                    backgroundColor: theme.tooltipBg,
                    borderColor: theme.line,
                    textStyle: { color: theme.tooltipText },
                    formatter: (params: { name: string; value: number; percent: number }) =>
                        `${params.name}<br/>${formatMoney(params.value)} (${params.percent.toFixed(2)}%)`,
                },
                legend: compact ? { show: false } : {
                    orient: 'horizontal',
                    bottom: 8,
                    left: 'center',
                    icon: 'circle',
                    itemWidth: 9,
                    itemHeight: 9,
                    textStyle: { color: theme.muted, fontSize: 12 },
                },
                series: [
                    {
                        type: 'pie',
                        radius: compact ? ['42%', '66%'] : ['44%', '68%'],
                        center: ['50%', compact ? '50%' : '46%'],
                        avoidLabelOverlap: true,
                        itemStyle: { borderRadius: 6, borderColor: isDark ? '#26231f' : '#ffffff', borderWidth: 2 },
                        label: compact
                            ? { show: false }
                            : { color: theme.text, fontSize: 12, formatter: '{b}\n{d}%' },
                        labelLine: compact ? { show: false } : { lineStyle: { color: theme.line } },
                        data: items.map((item) => ({ name: item.name, value: item.value })),
                    },
                ],
            };
        }

        const isAsset = analysisType === 'asset';
        const labels = seriesProp.map((point) => point.label);
        const values = seriesProp.map((point) => point.value);
        const color = isAsset ? '#3ba191' : dataType.kind === 'income' ? '#3ba191' : dataType.kind === 'net' ? '#7c8bd1' : '#e07a3f';
        const smooth = chartType === 'area' || chartType === 'smooth-area' || chartType === 'boxplot' || chartType === 'candlestick';

        return {
            backgroundColor: 'transparent',
            grid: { left: 56, right: 24, top: 28, bottom: 40 },
            tooltip: {
                trigger: 'axis',
                backgroundColor: theme.tooltipBg,
                borderColor: theme.line,
                textStyle: { color: theme.tooltipText },
                valueFormatter: (value: number) => formatMoney(value),
            },
            xAxis: {
                type: 'category',
                data: labels,
                axisLine: { lineStyle: { color: theme.line } },
                axisTick: { show: false },
                axisLabel: { color: theme.muted },
            },
            yAxis: {
                type: 'value',
                splitLine: { lineStyle: { color: theme.line } },
                axisLabel: {
                    color: theme.muted,
                    formatter: (value: number) => (value >= 1000000 ? `${(value / 1000000).toFixed(1)}M` : `${Math.round(value / 1000)}k`),
                },
            },
            series: [
                chartType === 'column' || chartType === 'boxplot' || chartType === 'candlestick'
                    ? {
                          type: 'bar',
                          data: values,
                          barMaxWidth: 26,
                          itemStyle: { color, borderRadius: [4, 4, 0, 0] },
                      }
                    : {
                          type: 'line',
                          data: values,
                          smooth,
                          symbol: chartType === 'bubble' ? 'circle' : 'none',
                          symbolSize: chartType === 'bubble' ? 10 : 0,
                          lineStyle: { width: 2.4, color },
                          itemStyle: { color },
                          areaStyle: {
                              color: {
                                  type: 'linear',
                                  x: 0,
                                  y: 0,
                                  x2: 0,
                                  y2: 1,
                                  colorStops: [
                                      { offset: 0, color: `${color}52` },
                                      { offset: 1, color: `${color}05` },
                                  ],
                              },
                          },
                      },
            ],
        };
    }, [analysisType, chartType, dataType, theme, isDark, itemsProp, seriesProp, accountNames, compact]);

    return <EChart option={option} className="w-full" style={{ height }} />;
}
