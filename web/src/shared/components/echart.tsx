import { useEffect, useRef, type CSSProperties } from 'react';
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
    style?: CSSProperties;
    onClick?: (params: unknown) => void;
}

export function EChart({ option, className, style, onClick }: EChartProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<ChartInstance | null>(null);
    const onClickRef = useRef(onClick);

    useEffect(() => {
        onClickRef.current = onClick;
    }, [onClick]);

    useEffect(() => {
        const container = containerRef.current;

        if (!container) {
            return;
        }

        const instance = echarts.init(container, undefined, { renderer: 'canvas' });
        chartRef.current = instance;

        const handleClick = (params: unknown) => onClickRef.current?.(params);
        instance.on('click', handleClick);

        const observer = new ResizeObserver(() => instance.resize());
        observer.observe(container);

        return () => {
            observer.disconnect();
            instance.off('click', handleClick);
            instance.dispose();
            chartRef.current = null;
        };
    }, []);

    useEffect(() => {
        chartRef.current?.setOption(option, { notMerge: true });
    }, [option]);

    return <div ref={containerRef} className={className} style={style} />;
}
