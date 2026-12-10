import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import {
    mdiCalendarMonthOutline,
    mdiCalendarTodayOutline,
    mdiCalendarWeekOutline,
    mdiCogOutline,
    mdiContentDuplicate,
    mdiDeleteOutline,
    mdiDotsVertical,
    mdiLayersTripleOutline,
    mdiResizeBottomRight,
} from '@mdi/js';
import { MdiIcon } from '@/app/mdi-icon';
import { Menu } from '@/shared/components/menu';
import { DESKTOP_OVERVIEW_LAYOUT_COLUMNS, DESKTOP_OVERVIEW_WIDGET_DEFINITIONS } from '@/consts/overview_layout';
import { OverviewWidgetType, type DesktopOverviewLayout, type DesktopOverviewWidgetLayout } from '@/core/overview_layout';
import {
    compactDesktopOverviewWidgets,
    resolveDesktopOverviewWidgetCollisions,
} from '@/lib/overview_layout';
import { AccountBalanceListWidget } from './widgets/account-balance-list-widget';
import { AccountUnreconciledWidget } from './widgets/account-unreconciled-widget';
import { AssetSummaryWidget } from './widgets/asset-summary-widget';
import { CategoryRankingWidget } from './widgets/category-ranking-widget';
import { IncomeExpenseTrendWidget } from './widgets/income-expense-trend-widget';
import { MonthlyExpenseProgressWidget } from './widgets/monthly-expense-progress-widget';
import { MonthlyExpenseWidget } from './widgets/monthly-expense-widget';
import { NetAssetsTrendWidget } from './widgets/net-assets-trend-widget';
import { PeriodIncomeExpenseWidget } from './widgets/period-income-expense-widget';
import { PeriodSavingsWidget } from './widgets/period-savings-widget';
import { RecentTransactionsWidget } from './widgets/recent-transactions-widget';
import { TransactionCalendarHeatmapWidget } from './widgets/transaction-calendar-heatmap-widget';
import { TransactionCalendarWidget } from './widgets/transaction-calendar-widget';
import {
    DATE_RANGE_TYPE,
    TODAY,
    formatDay,
    getPeriodRange,
    periodTransactionListUrl,
    startOfWeek,
    usePeriodOverview,
    type PeriodKind,
} from './overview-data';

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

const PERIOD_KIND_BY_TYPE: Record<number, PeriodKind> = {
    [DATE_RANGE_TYPE.today]: 'today',
    [DATE_RANGE_TYPE.week]: 'week',
    [DATE_RANGE_TYPE.month]: 'month',
    [DATE_RANGE_TYPE.year]: 'year',
};

const PERIOD_TITLES: Record<PeriodKind, string> = {
    today: 'Today',
    week: 'This Week',
    month: 'This Month',
    year: 'This Year',
};

function periodKindFromWidget(widget: DesktopOverviewWidgetLayout): PeriodKind {
    const configured = Number(widget.settings['dateRange']);
    return PERIOD_KIND_BY_TYPE[configured] ?? 'month';
}

function widgetTitle(widget: DesktopOverviewWidgetLayout, fallback: string): string {
    const title = widget.settings['title'];
    return typeof title === 'string' && title.trim() ? title.trim() : fallback;
}

function periodFooter(kind: PeriodKind): string {
    const { startTime } = getPeriodRange(kind);
    const start = new Date(startTime * 1000);

    if (kind === 'today') {
        return formatDay(TODAY);
    }

    if (kind === 'week') {
        return `${formatDay(startOfWeek(TODAY))} ~ ${formatDay(new Date(startTime * 1000 + 6 * 86400000))}`;
    }

    return kind === 'month' ? formatDay(start) : `${start.getFullYear()}`;
}

function PeriodWidget({ config, editing, title }: { config: PeriodConfig; editing: boolean; title?: string }) {
    const { data } = usePeriodOverview(config.kind);

    return (
        <PeriodIncomeExpenseWidget
            title={title || config.title}
            icon={config.icon}
            income={data?.income ?? 0}
            expense={data?.expense ?? 0}
            footer={periodFooter(config.kind)}
            detailsUrl={periodTransactionListUrl(config.kind)}
            editing={editing}
        />
    );
}

export function renderOverviewWidget(widget: DesktopOverviewWidgetLayout, editing = false) {
    switch (widget.type) {
        case OverviewWidgetType.CurrentMonthOverview:
            return <MonthlyExpenseWidget />;
        case OverviewWidgetType.AssetSummary:
            return <AssetSummaryWidget />;
        case OverviewWidgetType.AccountBalanceList:
            return <AccountBalanceListWidget title={widgetTitle(widget, 'Account Balance List')} settings={widget.settings} />;
        case OverviewWidgetType.AccountUnreconciledTransactions:
            return <AccountUnreconciledWidget title={widgetTitle(widget, 'Account Unreconciled Transactions')} settings={widget.settings} />;
        case OverviewWidgetType.CurrentMonthExpenseProgress:
            return <MonthlyExpenseProgressWidget title={widgetTitle(widget, 'Monthly Expense Progress')} />;
        case OverviewWidgetType.ExpenseCategoryRanking:
            return <CategoryRankingWidget />;
        case OverviewWidgetType.IncomeExpenseTrend:
            return <IncomeExpenseTrendWidget />;
        case OverviewWidgetType.NetAssetsTrend:
            return <NetAssetsTrendWidget title={widgetTitle(widget, 'Net Assets Trends')} settings={widget.settings} />;
        case OverviewWidgetType.RecentTransactions:
            return <RecentTransactionsWidget title={widgetTitle(widget, 'Recent Transactions')} settings={widget.settings} />;
        case OverviewWidgetType.TransactionCalendar:
            return <TransactionCalendarWidget />;
        case OverviewWidgetType.TransactionCalendarHeatmap:
            return <TransactionCalendarHeatmapWidget />;
        case OverviewWidgetType.PeriodIncomeExpense: {
            const kind = periodKindFromWidget(widget);
            const config = PERIOD_CONFIG[widget.id] ?? {
                kind,
                title: PERIOD_TITLES[kind],
                icon: mdiCalendarTodayOutline,
            };

            return <PeriodWidget config={config} editing={editing} title={widgetTitle(widget, config.title)} />;
        }
        case OverviewWidgetType.PeriodNetIncomeAndSavingsRate: {
            const kind = periodKindFromWidget(widget);
            return <PeriodSavingsWidget title={widgetTitle(widget, PERIOD_TITLES[kind])} kind={kind} editing={editing} />;
        }
        default: {
            const name = DESKTOP_OVERVIEW_WIDGET_DEFINITIONS[widget.type]?.name ?? 'Widget';

            return (
                <div className="overview-placeholder-widget">
                    <span>{name}</span>
                    <small>Widget preview is not available in this build</small>
                </div>
            );
        }
    }
}

interface PointerActionState {
    pointerId: number;
    action: 'move' | 'resize';
    widget: DesktopOverviewWidgetLayout;
    startX: number;
    startY: number;
    startRect: {
        left: number;
        top: number;
        width: number;
        height: number;
    };
}

interface DraggingPreview {
    id: string;
    left: number;
    top: number;
    width: number;
    height: number;
}

interface OverviewDashboardProps {
    layout: DesktopOverviewLayout;
    editing?: boolean;
    loading?: boolean;
    onChange?: (layout: DesktopOverviewLayout) => void;
    onAdd?: () => void;
    onConfigure?: (widget: DesktopOverviewWidgetLayout) => void;
    onDuplicate?: (widget: DesktopOverviewWidgetLayout) => void;
    onRemove?: (id: string) => void;
}

export function OverviewDashboard({
    layout,
    editing = false,
    loading = false,
    onChange,
    onAdd,
    onConfigure,
    onDuplicate,
    onRemove,
}: OverviewDashboardProps) {
    const gridRef = useRef<HTMLDivElement>(null);
    const pointerActionRef = useRef<PointerActionState | null>(null);
    const layoutRef = useRef(layout);
    const onChangeRef = useRef(onChange);
    const [draggingPreview, setDraggingPreview] = useState<DraggingPreview | null>(null);

    useEffect(() => {
        layoutRef.current = layout;
    }, [layout]);

    useEffect(() => {
        onChangeRef.current = onChange;
    }, [onChange]);

    const rowCount = Math.max(1, ...layout.widgets.map((widget) => widget.y + widget.h));
    const sortedWidgets = useMemo(
        () => [...layout.widgets].sort((first, second) => first.y - second.y || first.x - second.x || first.id.localeCompare(second.id)),
        [layout.widgets],
    );
    const draggingWidget = draggingPreview
        ? layout.widgets.find((widget) => widget.id === draggingPreview.id) ?? null
        : null;

    const dashboardStyle = {
        '--overview-dashboard-row-height': `${ROW_HEIGHT}px`,
        '--overview-dashboard-gap': `${GAP}px`,
        minHeight: layout.widgets.length
            ? `${rowCount * ROW_HEIGHT + (rowCount - 1) * GAP}px`
            : '360px',
    } as CSSProperties;

    const handlePointerMove = useCallback((event: PointerEvent) => {
        const state = pointerActionRef.current;
        const grid = gridRef.current;

        if (!state || event.pointerId !== state.pointerId || !grid) {
            return;
        }

        const definition = DESKTOP_OVERVIEW_WIDGET_DEFINITIONS[state.widget.type];

        if (!definition) {
            return;
        }

        const columnWidth = (grid.clientWidth - GAP * (DESKTOP_OVERVIEW_LAYOUT_COLUMNS - 1)) / DESKTOP_OVERVIEW_LAYOUT_COLUMNS;
        const deltaColumns = Math.round((event.clientX - state.startX) / (columnWidth + GAP));
        const deltaRows = Math.round((event.clientY - state.startY) / (ROW_HEIGHT + GAP));
        const nextWidget: DesktopOverviewWidgetLayout = { ...state.widget, settings: { ...state.widget.settings } };

        if (state.action === 'move') {
            setDraggingPreview({
                id: state.widget.id,
                left: state.startRect.left + event.clientX - state.startX,
                top: state.startRect.top + event.clientY - state.startY,
                width: state.startRect.width,
                height: state.startRect.height,
            });
            nextWidget.x = Math.min(DESKTOP_OVERVIEW_LAYOUT_COLUMNS - nextWidget.w, Math.max(0, state.widget.x + deltaColumns));
            nextWidget.y = Math.max(0, state.widget.y + deltaRows);
        } else {
            nextWidget.w = Math.min(definition.maxWidth ?? DESKTOP_OVERVIEW_LAYOUT_COLUMNS, Math.max(definition.minWidth, state.widget.w + deltaColumns));
            nextWidget.w = Math.min(nextWidget.w, DESKTOP_OVERVIEW_LAYOUT_COLUMNS - nextWidget.x);
            nextWidget.h = Math.min(definition.maxHeight ?? 1000, Math.max(definition.minHeight, state.widget.h + deltaRows));
        }

        const widgets = layoutRef.current.widgets.map((widget) => widget.id === nextWidget.id ? nextWidget : widget);
        const resolved = resolveDesktopOverviewWidgetCollisions(widgets, nextWidget.id);

        onChangeRef.current?.({
            ...layoutRef.current,
            widgets: compactDesktopOverviewWidgets(resolved, nextWidget.id),
        });
    }, []);

    const finishPointerAction = useCallback((event: PointerEvent) => {
        if (!pointerActionRef.current || event.pointerId !== pointerActionRef.current.pointerId) {
            return;
        }

        pointerActionRef.current = null;
        setDraggingPreview(null);
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerup', finishPointerAction);
        window.removeEventListener('pointercancel', finishPointerAction);
        onChangeRef.current?.({
            ...layoutRef.current,
            widgets: compactDesktopOverviewWidgets(layoutRef.current.widgets),
        });
    }, [handlePointerMove]);

    useEffect(() => () => {
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerup', finishPointerAction);
        window.removeEventListener('pointercancel', finishPointerAction);
    }, [handlePointerMove, finishPointerAction]);

    function startPointerAction(event: ReactPointerEvent<HTMLElement>, widget: DesktopOverviewWidgetLayout, action: 'move' | 'resize'): void {
        if (loading || !editing || !gridRef.current) {
            return;
        }

        event.preventDefault();
        const target = event.currentTarget;
        target.setPointerCapture?.(event.pointerId);
        const itemElement = target.closest('.overview-dashboard-item') as HTMLElement | null;
        const itemRect = itemElement?.getBoundingClientRect();

        if (!itemRect) {
            return;
        }

        pointerActionRef.current = {
            pointerId: event.pointerId,
            action,
            widget: { ...widget, settings: { ...widget.settings } },
            startX: event.clientX,
            startY: event.clientY,
            startRect: {
                left: itemRect.left,
                top: itemRect.top,
                width: itemRect.width,
                height: itemRect.height,
            },
        };

        if (action === 'move') {
            setDraggingPreview({
                id: widget.id,
                left: itemRect.left,
                top: itemRect.top,
                width: itemRect.width,
                height: itemRect.height,
            });
        }

        window.addEventListener('pointermove', handlePointerMove);
        window.addEventListener('pointerup', finishPointerAction);
        window.addEventListener('pointercancel', finishPointerAction);
    }

    function getGridPositionStyle(widget: DesktopOverviewWidgetLayout): CSSProperties {
        return {
            gridColumn: `${widget.x + 1} / span ${widget.w}`,
            gridRow: `${widget.y + 1} / span ${widget.h}`,
        };
    }

    function getWidgetStyle(widget: DesktopOverviewWidgetLayout): CSSProperties {
        const style: CSSProperties = {
            ...getGridPositionStyle(widget),
            height: `${widget.h * ROW_HEIGHT + (widget.h - 1) * GAP}px`,
            '--overview-dashboard-item-height': `${widget.h * ROW_HEIGHT + (widget.h - 1) * GAP}px`,
        } as CSSProperties;

        if (draggingPreview?.id === widget.id) {
            style.position = 'fixed';
            style.left = `${draggingPreview.left}px`;
            style.top = `${draggingPreview.top}px`;
            style.width = `${draggingPreview.width}px`;
            style.height = `${draggingPreview.height}px`;
        }

        if (loading) {
            style.pointerEvents = 'none';
        }

        return style;
    }

    return (
        <div
            ref={gridRef}
            className={`overview-dashboard${editing ? ' overview-dashboard-editing' : ''}`}
            style={dashboardStyle}
        >
            {draggingWidget && (
                <div className="overview-dashboard-drop-placeholder" style={getGridPositionStyle(draggingWidget)} />
            )}

            {sortedWidgets.map((widget) => (
                <div
                    key={widget.id}
                    className={`overview-dashboard-item${editing ? ' overview-dashboard-item-editing' : ''}${draggingPreview?.id === widget.id ? ' overview-dashboard-item-dragging' : ''}`}
                    style={getWidgetStyle(widget)}
                >
                    <div className="overview-dashboard-widget">
                        {renderOverviewWidget(widget, editing)}
                    </div>

                    {editing && (
                        <>
                            <div
                                className="overview-dashboard-title-drag-area"
                                aria-label="Move"
                                title="Move"
                                onPointerDown={(event) => startPointerAction(event, widget, 'move')}
                            />
                            <div className="overview-dashboard-editor-toolbar">
                                <Menu
                                    align="end"
                                    trigger={({ toggle }) => (
                                        <button
                                            type="button"
                                            className="folio-btn folio-btn--icon"
                                            aria-label="More"
                                            disabled={loading}
                                            onClick={toggle}
                                        >
                                            <MdiIcon path={mdiDotsVertical} size={20} />
                                        </button>
                                    )}
                                >
                                    {(close) => (
                                        <>
                                            {onConfigure && DESKTOP_OVERVIEW_WIDGET_DEFINITIONS[widget.type]?.supportsSettings.length ? (
                                                <button
                                                    type="button"
                                                    className="folio-menu__item"
                                                    onClick={() => { close(); onConfigure(widget); }}
                                                >
                                                    <MdiIcon path={mdiCogOutline} size={18} /> Settings
                                                </button>
                                            ) : null}
                                            {onDuplicate && (
                                                <button
                                                    type="button"
                                                    className="folio-menu__item"
                                                    onClick={() => { close(); onDuplicate(widget); }}
                                                >
                                                    <MdiIcon path={mdiContentDuplicate} size={18} /> Duplicate
                                                </button>
                                            )}
                                            {onRemove && (
                                                <button
                                                    type="button"
                                                    className="folio-menu__item"
                                                    onClick={() => { close(); onRemove(widget.id); }}
                                                >
                                                    <MdiIcon path={mdiDeleteOutline} size={18} /> Delete
                                                </button>
                                            )}
                                        </>
                                    )}
                                </Menu>
                            </div>
                            <button
                                type="button"
                                className="overview-dashboard-resize-handle"
                                aria-label="Resize"
                                title="Resize"
                                disabled={loading}
                                onPointerDown={(event) => startPointerAction(event, widget, 'resize')}
                            >
                                <MdiIcon path={mdiResizeBottomRight} size={32} />
                            </button>
                        </>
                    )}
                </div>
            ))}

            {layout.widgets.length === 0 && (
                <div className="overview-dashboard-empty">
                    <span>No widgets</span>
                    {editing && onAdd && (
                        <button type="button" className="folio-btn folio-btn--primary" onClick={onAdd}>
                            Add Widget
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}
