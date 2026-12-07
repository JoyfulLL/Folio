import type { CSSProperties } from 'react';
import {
    mdiCalendarMonthOutline,
    mdiCalendarTodayOutline,
    mdiCalendarWeekOutline,
    mdiLayersTripleOutline,
} from '@mdi/js';
import { DEFAULT_DESKTOP_OVERVIEW_LAYOUT } from '@/consts/overview_layout';
import { OverviewWidgetType, type DesktopOverviewWidgetLayout } from '@/core/overview_layout';
import { MonthlyExpenseWidget } from './widgets/monthly-expense-widget';
import { AssetSummaryWidget } from './widgets/asset-summary-widget';
import { CategoryRankingWidget } from './widgets/category-ranking-widget';
import { PeriodIncomeExpenseWidget } from './widgets/period-income-expense-widget';
import { IncomeExpenseTrendWidget } from './widgets/income-expense-trend-widget';
import { TransactionCalendarWidget } from './widgets/transaction-calendar-widget';
import { TransactionCalendarHeatmapWidget } from './widgets/transaction-calendar-heatmap-widget';
import { PERIOD_SUMMARIES, getPeriodFooter, type PeriodKind } from './demo-data';

const ROW_HEIGHT = 60;
const GAP = 16;

interface PeriodConfig {
    kind: PeriodKind;
    title: string;
    icon: string;
}

const PERIOD_CONFIG: Record<string, PeriodConfig> = {
    'default-today-income-expense': { kind: 'today', title: 'Today', icon: mdiCalendarTodayOutline },
    'default-week-income-expense': { kind: 'week', title: 'This Week', icon: mdiCalendarWeekOutline },
    'default-month-income-expense': { kind: 'month', title: 'This Month', icon: mdiCalendarMonthOutline },
    'default-year-income-expense': { kind: 'year', title: 'This Year', icon: mdiLayersTripleOutline },
};

const widgets = DEFAULT_DESKTOP_OVERVIEW_LAYOUT.widgets;

function renderWidget(widget: DesktopOverviewWidgetLayout) {
    switch (widget.type) {
        case OverviewWidgetType.CurrentMonthOverview:
            return <MonthlyExpenseWidget />;
        case OverviewWidgetType.AssetSummary:
            return <AssetSummaryWidget />;
        case OverviewWidgetType.ExpenseCategoryRanking:
            return <CategoryRankingWidget />;
        case OverviewWidgetType.IncomeExpenseTrend:
            return <IncomeExpenseTrendWidget />;
        case OverviewWidgetType.TransactionCalendar:
            return <TransactionCalendarWidget />;
        case OverviewWidgetType.TransactionCalendarHeatmap:
            return <TransactionCalendarHeatmapWidget />;
        case OverviewWidgetType.PeriodIncomeExpense: {
            const config = PERIOD_CONFIG[widget.id];

            if (!config) {
                return null;
            }

            const summary = PERIOD_SUMMARIES[config.kind];

            return (
                <PeriodIncomeExpenseWidget
                    title={config.title}
                    icon={config.icon}
                    income={summary.income}
                    expense={summary.expense}
                    footer={getPeriodFooter(config.kind)}
                />
            );
        }
        default:
            return null;
    }
}

const rowCount = Math.max(1, ...widgets.map((widget) => widget.y + widget.h));

const dashboardStyle = {
    '--overview-dashboard-row-height': `${ROW_HEIGHT}px`,
    '--overview-dashboard-gap': `${GAP}px`,
    minHeight: `${rowCount * ROW_HEIGHT + (rowCount - 1) * GAP}px`,
} as CSSProperties;

export function OverviewPage() {
    return (
        <div className="overview-dashboard" style={dashboardStyle}>
            {widgets.map((widget) => (
                <div
                    key={widget.id}
                    className="overview-dashboard-item"
                    style={{
                        gridColumn: `${widget.x + 1} / span ${widget.w}`,
                        gridRow: `${widget.y + 1} / span ${widget.h}`,
                        height: `${widget.h * ROW_HEIGHT + (widget.h - 1) * GAP}px`,
                        '--overview-dashboard-item-height': `${widget.h * ROW_HEIGHT + (widget.h - 1) * GAP}px`,
                    } as CSSProperties}
                >
                    <div className="overview-dashboard-widget">
                        {renderWidget(widget)}
                    </div>
                </div>
            ))}
        </div>
    );
}
