import { useEffect, useRef } from 'react';
import * as echarts from 'echarts/core';
import type { EChartsCoreOption } from 'echarts/core';
import { BarChart, HeatmapChart, LineChart, PieChart, RadarChart, SankeyChart } from 'echarts/charts';
import {
    CalendarComponent,
    GridComponent,
    LegendComponent,
    RadarComponent,
    TooltipComponent,
    VisualMapComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';

echarts.use([
    BarChart,
    LineChart,
    PieChart,
    RadarChart,
    HeatmapChart,
    SankeyChart,
    CalendarComponent,
    GridComponent,
    LegendComponent,
    RadarComponent,
    TooltipComponent,
    VisualMapComponent,
    CanvasRenderer,
]);

type ChartInstance = ReturnType<typeof echarts.init>;

interface EChartProps {
    option: EChartsCoreOption;
    className?: string;
}

export function EChart({ option, className }: EChartProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<ChartInstance | null>(null);

    useEffect(() => {
        const container = containerRef.current;

        if (!container) {
            return;
        }

        const instance = echarts.init(container, undefined, { renderer: 'canvas' });
        chartRef.current = instance;

        const observer = new ResizeObserver(() => instance.resize());
        observer.observe(container);

        return () => {
            observer.disconnect();
            instance.dispose();
            chartRef.current = null;
        };
    }, []);

    useEffect(() => {
        chartRef.current?.setOption(option, { notMerge: true });
    }, [option]);

    return <div ref={containerRef} className={className} />;
}
