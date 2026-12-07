import { useMemo, useState } from 'react';
import { MdiIcon } from '@/app/mdi-icon';
import { GlassCard } from '@/components/liquid-glass';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { SettingSwitch } from '@/features/settings/settings-controls';
import { cn } from '@/shared/lib/utils';
import { DEFAULT_DESKTOP_OVERVIEW_LAYOUT, DESKTOP_OVERVIEW_WIDGET_DEFINITIONS } from '@/consts/overview_layout';
import { OverviewWidgetType, type DesktopOverviewWidgetLayout } from '@/core/overview_layout';
import {
    mdiAlertCircleOutline,
    mdiBankOutline,
    mdiCalendarMonth,
    mdiCalendarMonthOutline,
    mdiCalendarTodayOutline,
    mdiChartDonut,
    mdiChartLine,
    mdiChevronDown,
    mdiChevronUp,
    mdiContentSaveOutline,
    mdiEyeOffOutline,
    mdiEyeOutline,
    mdiGrid,
    mdiHistory,
    mdiPlusCircleOutline,
    mdiPodium,
    mdiProgressClock,
    mdiTrendingUp,
    mdiWalletOutline,
} from '@mdi/js';

const WIDGET_ICONS: Record<OverviewWidgetType, string> = {
    [OverviewWidgetType.AssetSummary]: mdiBankOutline,
    [OverviewWidgetType.AccountBalanceList]: mdiWalletOutline,
    [OverviewWidgetType.AccountUnreconciledTransactions]: mdiAlertCircleOutline,
    [OverviewWidgetType.CurrentMonthOverview]: mdiCalendarMonthOutline,
    [OverviewWidgetType.CurrentMonthExpenseProgress]: mdiProgressClock,
    [OverviewWidgetType.PeriodIncomeExpense]: mdiCalendarTodayOutline,
    [OverviewWidgetType.PeriodNetIncomeAndSavingsRate]: mdiChartDonut,
    [OverviewWidgetType.IncomeExpenseTrend]: mdiChartLine,
    [OverviewWidgetType.NetAssetsTrend]: mdiTrendingUp,
    [OverviewWidgetType.ExpenseCategoryRanking]: mdiPodium,
    [OverviewWidgetType.RecentTransactions]: mdiHistory,
    [OverviewWidgetType.TransactionCalendar]: mdiCalendarMonth,
    [OverviewWidgetType.TransactionCalendarHeatmap]: mdiGrid,
    [OverviewWidgetType.AddTransactionButton]: mdiPlusCircleOutline,
};

const PERIOD_RANGE_NAMES: Record<number, string> = {
    1: 'Today',
    5: 'This Week',
    7: 'This Month',
    9: 'This Year',
};

interface EditorWidget {
    id: string;
    type: OverviewWidgetType;
    name: string;
    width: number;
    height: number;
    visible: boolean;
    caption: string | null;
}

function getPeriodCaption(widget: DesktopOverviewWidgetLayout): string | null {
    if (widget.type !== OverviewWidgetType.PeriodIncomeExpense) {
        return null;
    }
    const dateRange = widget.settings['dateRange'];
    return typeof dateRange === 'number' ? (PERIOD_RANGE_NAMES[dateRange] ?? null) : null;
}

function buildEditorWidgets(): EditorWidget[] {
    return DEFAULT_DESKTOP_OVERVIEW_LAYOUT.widgets.map((widget) => ({
        id: widget.id,
        type: widget.type,
        name: DESKTOP_OVERVIEW_WIDGET_DEFINITIONS[widget.type]?.name ?? widget.type,
        width: widget.w,
        height: widget.h,
        visible: true,
        caption: getPeriodCaption(widget),
    }));
}

export function OverviewEditPage() {
    const [widgets, setWidgets] = useState<EditorWidget[]>(buildEditorWidgets);
    const [showPreview, setShowPreview] = useState(false);

    const visibleWidgets = useMemo(() => widgets.filter((widget) => widget.visible), [widgets]);

    function toggleVisible(id: string): void {
        setWidgets((current) =>
            current.map((widget) => (widget.id === id ? { ...widget, visible: !widget.visible } : widget)),
        );
    }

    function moveWidget(id: string, delta: -1 | 1): void {
        setWidgets((current) => {
            const index = current.findIndex((widget) => widget.id === id);
            const target = index + delta;

            if (index < 0 || target < 0 || target >= current.length) {
                return current;
            }

            const next = [...current];
            const item = next[index];

            if (!item) {
                return current;
            }

            next.splice(index, 1);
            next.splice(target, 0, item);
            return next;
        });
    }

    function save(): void {
        showSnackbarMessage('Overview layout saved');
    }

    return (
        <div className="flex flex-col gap-4 p-4">
            <section className="folio-panel">
                <div className="folio-panel__title">
                    <span>Edit Overview</span>
                    <div className="ms-auto">
                        <button
                            type="button"
                            className={cn('folio-btn folio-btn--tonal', showPreview && 'folio-btn--primary')}
                            aria-pressed={showPreview}
                            onClick={() => setShowPreview((value) => !value)}
                        >
                            <MdiIcon path={showPreview ? mdiEyeOffOutline : mdiEyeOutline} size={18} />
                            Preview
                        </button>
                        <button type="button" className="folio-btn folio-btn--primary ms-2" onClick={save}>
                            <MdiIcon path={mdiContentSaveOutline} size={18} />
                            Save
                        </button>
                    </div>
                </div>

                <hr className="folio-divider" />

                <div className="setting-item-group">
                    {widgets.map((widget, index) => (
                        <div key={widget.id} className="setting-item">
                            <div className="folio-item-icon bg-primary/10 text-primary">
                                <MdiIcon path={WIDGET_ICONS[widget.type] ?? mdiChartLine} size={18} />
                            </div>

                            <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-body-medium text-truncate">{widget.name}</span>
                                    <span className="folio-chip">
                                        {widget.width}×{widget.height}
                                    </span>
                                    {widget.caption && (
                                        <span className="text-body-small text-medium-emphasis">{widget.caption}</span>
                                    )}
                                </div>
                            </div>

                            <SettingSwitch checked={widget.visible} onChange={() => toggleVisible(widget.id)} />

                            <div className="flex gap-1">
                                <button
                                    type="button"
                                    className="folio-btn folio-btn--icon"
                                    aria-label={`Move ${widget.name} up`}
                                    disabled={index === 0}
                                    onClick={() => moveWidget(widget.id, -1)}
                                >
                                    <MdiIcon path={mdiChevronUp} size={20} />
                                </button>
                                <button
                                    type="button"
                                    className="folio-btn folio-btn--icon"
                                    aria-label={`Move ${widget.name} down`}
                                    disabled={index === widgets.length - 1}
                                    onClick={() => moveWidget(widget.id, 1)}
                                >
                                    <MdiIcon path={mdiChevronDown} size={20} />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>

                {showPreview && (
                    <>
                        <hr className="folio-divider" />
                        <div className="p-4">
                            {visibleWidgets.length > 0 ? (
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                    {visibleWidgets.map((widget) => (
                                        <GlassCard key={widget.id} className="rounded-[12px]">
                                            <div className="flex flex-col gap-3 p-4">
                                                <div className="flex items-center gap-2.5">
                                                    <MdiIcon
                                                        path={WIDGET_ICONS[widget.type] ?? mdiChartLine}
                                                        size={20}
                                                        className="text-primary"
                                                    />
                                                    <span className="text-title-small text-truncate">{widget.name}</span>
                                                </div>
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="folio-chip">
                                                        {widget.width}×{widget.height}
                                                    </span>
                                                    {widget.caption && (
                                                        <span className="text-body-small text-medium-emphasis">
                                                            {widget.caption}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </GlassCard>
                                    ))}
                                </div>
                            ) : (
                                <div className="py-8 text-center text-body-medium text-medium-emphasis">
                                    No visible widgets
                                </div>
                            )}
                        </div>
                    </>
                )}
            </section>
        </div>
    );
}
