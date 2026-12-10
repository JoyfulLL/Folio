import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import moment from 'moment';
import { MdiIcon } from '@/app/mdi-icon';
import { Menu } from '@/shared/components/menu';
import { cn } from '@/shared/lib/utils';
import { formatMoney } from '@/shared/lib/money';
import { normalizeCssColor } from '@/components/base/item-icon';
import { StatisticsChart } from '@/features/statistics/statistics-chart';
import {
    ANALYSIS_TYPES,
    DATA_TYPES,
    SORT_OPTIONS,
    useStatisticsData,
    type AnalysisType,
    type ChartDataTypeOption,
    type SeriesPoint,
} from '@/features/statistics/statistics-data';
import { MobileFixedNav, MobileSkeletonChart, MobileSkeletonList } from '@/features/mobile/mobile-ui';
import { MobileNavbarPortal } from '@/features/mobile/mobile-navbar-portal';
import { DateRangeSelectionSheet, MonthRangeSelectionSheet } from '@/features/mobile/sheets';
import { useStatisticsFilterStore } from '@/stores/statistics-filter';
import { DateRange, DateRangeScene, type TextualYearMonth } from '@/core/datetime';
import { FiscalYearStart } from '@/core/fiscalyear';
import {
    AccountBalanceTrendChartType,
    CategoricalChartType,
    ChartDataType,
    ChartDateAggregationType,
    ChartSortingType,
    StatisticsAnalysisType,
    TrendChartType,
} from '@/core/statistics';
import { getApplicationSettings, getLocaleDefaultSettings } from '@/lib/settings';
import {
    getDateRangeByDateType,
    getDateTypeByDateRange,
    getGregorianCalendarYearAndMonthFromUnixTime,
    getShiftedDateRangeAndDateType,
    getYearMonthFirstUnixTime,
    getYearMonthLastUnixTime,
} from '@/lib/datetime';
import {
    mdiArrowLeft,
    mdiArrowRight,
    mdiCheck,
    mdiChevronDown,
    mdiDotsVertical,
} from '@mdi/js';

type SortBy = 'amount' | 'display-order' | 'name';

interface RangeState {
    type: number;
    minTime: number;
    maxTime: number;
}

const FIRST_DAY_OF_WEEK = getLocaleDefaultSettings().firstDayOfWeek;
const FISCAL_YEAR_START = FiscalYearStart.Default.value;

const RANGE_SCENES: Record<AnalysisType, DateRangeScene> = {
    categorical: DateRangeScene.Normal,
    trend: DateRangeScene.TrendAnalysis,
    asset: DateRangeScene.AssetTrends,
};

const DEFAULT_RANGES: Record<AnalysisType, DateRange> = {
    categorical: DateRange.ThisMonth,
    trend: DateRange.ThisYear,
    asset: DateRange.ThisYear,
};

function initRangeState(type: number, scene: DateRangeScene, fallback: DateRange): RangeState {
    let resolvedType = type;

    if (!DateRange.isAvailableForScene(resolvedType, scene) || DateRange.isBillingCycle(resolvedType) || DateRange.isLastReconciledTimeRange(resolvedType)) {
        resolvedType = fallback.type;
    }

    const range = getDateRangeByDateType(resolvedType, FIRST_DAY_OF_WEEK, FISCAL_YEAR_START);

    if (!range) {
        return { type: fallback.type, minTime: 0, maxTime: 0 };
    }

    return { type: range.dateType, minTime: range.minTime, maxTime: range.maxTime };
}

function chartTypeName(analysisType: AnalysisType, type: number): string {
    if (analysisType === 'categorical') {
        return type === CategoricalChartType.Bar.type ? 'bar' : 'pie';
    }

    if (analysisType === 'trend') {
        if (type === TrendChartType.Area.type) {
            return 'area';
        }
        if (type === TrendChartType.Bubble.type) {
            return 'bubble';
        }
        return 'column';
    }

    if (type === AccountBalanceTrendChartType.SmoothArea.type) {
        return 'smooth-area';
    }
    if (type === AccountBalanceTrendChartType.Column.type) {
        return 'column';
    }
    if (type === AccountBalanceTrendChartType.Boxplot.type) {
        return 'boxplot';
    }
    if (type === AccountBalanceTrendChartType.Candlestick.type) {
        return 'candlestick';
    }
    return 'area';
}

function aggregateSeries(series: SeriesPoint[], aggregation: number, mode: 'sum' | 'last'): SeriesPoint[] {
    if (aggregation === ChartDateAggregationType.Month.type
        || aggregation === ChartDateAggregationType.Day.type
        || series.length === 0) {
        return series;
    }

    const buckets = new Map<string, SeriesPoint>();

    for (const point of series) {
        if (!point.key) {
            return series;
        }

        const [yearText, monthText] = point.key.split('-');
        const year = Number(yearText);
        const month = Number(monthText);
        let bucketKey: string;
        let label: string;

        if (aggregation === ChartDateAggregationType.Quarter.type) {
            const quarter = Math.floor((month - 1) / 3) + 1;
            bucketKey = `${year}-Q${quarter}`;
            label = `Q${quarter} ${year}`;
        } else if (aggregation === ChartDateAggregationType.FiscalYear.type) {
            bucketKey = `FY${year}`;
            label = `FY ${year}`;
        } else {
            bucketKey = String(year);
            label = String(year);
        }

        const existing = buckets.get(bucketKey);

        buckets.set(bucketKey, {
            key: bucketKey,
            label,
            value: mode === 'last' ? point.value : (existing?.value ?? 0) + point.value,
        });
    }

    return [...buckets.values()];
}

function totalAmountLabel(option: ChartDataTypeOption): string {
    switch (option.chartDataType) {
        case ChartDataType.InflowsByAccount.type:
            return 'Total Inflows';
        case ChartDataType.OutflowsByAccount.type:
            return 'Total Outflows';
        case ChartDataType.IncomeByAccount.type:
        case ChartDataType.IncomeByPrimaryCategory.type:
        case ChartDataType.IncomeBySecondaryCategory.type:
            return 'Total Income';
        case ChartDataType.ExpenseByAccount.type:
        case ChartDataType.ExpenseByPrimaryCategory.type:
        case ChartDataType.ExpenseBySecondaryCategory.type:
            return 'Total Expense';
        case ChartDataType.AccountTotalAssets.type:
        case ChartDataType.TotalAssetsByCurrency.type:
            return 'Total Assets';
        case ChartDataType.AccountTotalLiabilities.type:
        case ChartDataType.TotalLiabilitiesByCurrency.type:
            return 'Total Liabilities';
        default:
            return 'Total Amount';
    }
}

export function MobileStatisticsPage() {
    const navigate = useNavigate();
    const navigateTo = (to: string) => navigate(to);

    const initStatisticsFilter = useStatisticsFilterStore((state) => state.initFromSettings);
    const filterAccountIds = useStatisticsFilterStore((state) => state.filterAccountIds);
    const filterCategoryIds = useStatisticsFilterStore((state) => state.filterCategoryIds);
    const tagFilter = useStatisticsFilterStore((state) => state.tagFilter);
    const keyword = useStatisticsFilterStore((state) => state.keyword);
    const matchMode = useStatisticsFilterStore((state) => state.matchMode);
    const updateStatisticsFilter = useStatisticsFilterStore((state) => state.update);

    useEffect(() => {
        initStatisticsFilter();
    }, [initStatisticsFilter]);

    const [analysisType, setAnalysisType] = useState<AnalysisType>('categorical');
    const [dataTypeId, setDataTypeId] = useState<string>(() => {
        const statistics = getApplicationSettings().statistics;
        const candidate = ChartDataType.valueOf(statistics.defaultChartDataType);
        const type = candidate && candidate.isAvailableAnalysisType(StatisticsAnalysisType.CategoricalAnalysis)
            ? candidate.type
            : ChartDataType.Default.type;

        return DATA_TYPES.find((option) => option.analysisType === 'categorical' && option.chartDataType === type)?.id
            ?? 'expense-by-primary-category';
    });
    const [chartTypes, setChartTypes] = useState<Record<AnalysisType, number>>(() => {
        const statistics = getApplicationSettings().statistics;
        const categorical = statistics.defaultCategoricalChartType === CategoricalChartType.Bar.type
            ? CategoricalChartType.Bar.type
            : CategoricalChartType.Pie.type;
        const trend = TrendChartType.isValidType(statistics.defaultTrendChartType)
            ? statistics.defaultTrendChartType
            : TrendChartType.Default.type;
        const assetValid = AccountBalanceTrendChartType.values().some((type) => type.type === statistics.defaultAssetTrendsChartType);
        const asset = assetValid ? statistics.defaultAssetTrendsChartType : AccountBalanceTrendChartType.Column.type;

        return { categorical, trend, asset };
    });
    const [ranges, setRanges] = useState<Record<AnalysisType, RangeState>>(() => {
        const statistics = getApplicationSettings().statistics;

        return {
            categorical: initRangeState(statistics.defaultCategoricalChartDataRangeType, DateRangeScene.Normal, DEFAULT_RANGES.categorical),
            trend: initRangeState(statistics.defaultTrendChartDataRangeType, DateRangeScene.TrendAnalysis, DEFAULT_RANGES.trend),
            asset: initRangeState(statistics.defaultAssetTrendsChartDataRangeType, DateRangeScene.AssetTrends, DEFAULT_RANGES.asset),
        };
    });
    const [aggregations, setAggregations] = useState<Record<'trend' | 'asset', number>>({
        trend: ChartDateAggregationType.Month.type,
        asset: ChartDateAggregationType.Month.type,
    });
    const [sortBy, setSortBy] = useState<SortBy>(() => {
        const sortingType = getApplicationSettings().statistics.defaultSortingType;

        if (sortingType === ChartSortingType.DisplayOrder.type) {
            return 'display-order';
        }
        if (sortingType === ChartSortingType.Name.type) {
            return 'name';
        }
        return 'amount';
    });
    const [showDateRangeSheet, setShowDateRangeSheet] = useState(false);    const [showMonthRangeSheet, setShowMonthRangeSheet] = useState(false);

    const dataTypes = useMemo(
        () => DATA_TYPES.filter((type) => type.analysisType === analysisType && type.chartDataType !== ChartDataType.Overview.type),
        [analysisType],
    );
    const dataType = dataTypes.find((type) => type.id === dataTypeId) ?? (dataTypes[0] as ChartDataTypeOption);
    const activeRange = ranges[analysisType];
    const aggregation = analysisType === 'asset' ? aggregations.asset : aggregations.trend;
    const currentChartType = chartTypeName(analysisType, chartTypes[analysisType]);

    const fixedDateRange = analysisType === 'categorical' && (
        dataType.chartDataType === ChartDataType.AccountTotalAssets.type
        || dataType.chartDataType === ChartDataType.AccountTotalLiabilities.type
        || dataType.chartDataType === ChartDataType.TotalAssetsByCurrency.type
        || dataType.chartDataType === ChartDataType.TotalLiabilitiesByCurrency.type
    );
    const canChangeDateRange = !fixedDateRange;
    const canShiftDateRange = canChangeDateRange && activeRange.type !== DateRange.All.type;
    const canUseServerFilter = analysisType !== 'asset' && !fixedDateRange;

    const rangeQuery = useMemo(() => {
        if (fixedDateRange) {
            return { dateRange: DateRange.All.name, customRange: undefined };
        }

        if (activeRange.type === DateRange.Custom.type) {
            return {
                dateRange: 'Custom date range',
                customRange: {
                    start: moment.unix(activeRange.minTime).format('YYYY-MM-DD'),
                    end: moment.unix(activeRange.maxTime).format('YYYY-MM-DD'),
                },
            };
        }

        const range = DateRange.valueOf(activeRange.type);

        if (range) {
            return { dateRange: range.name, customRange: undefined };
        }

        return {
            dateRange: 'Custom date range',
            customRange: {
                start: moment.unix(activeRange.minTime).format('YYYY-MM-DD'),
                end: moment.unix(activeRange.maxTime).format('YYYY-MM-DD'),
            },
        };
    }, [fixedDateRange, activeRange]);

    const { data, loading } = useStatisticsData(
        dataType,
        analysisType,
        rangeQuery.dateRange,
        rangeQuery.customRange,
        {
            excludedAccountIds: filterAccountIds,
            excludedCategoryIds: filterCategoryIds,
            tagFilter,
            keyword,
            matchMode,
        },
        aggregation,
    );

    const items = useMemo(() => {
        let result = [...(data?.items ?? [])];

        if (sortBy === 'amount') {
            result.sort((left, right) => right.value - left.value);
        } else if (sortBy === 'name') {
            result.sort((left, right) => left.name.localeCompare(right.name));
        }

        return result;
    }, [data?.items, sortBy]);

    const chartSeries = useMemo(
        () => analysisType === 'categorical'
            ? (data?.series ?? [])
            : aggregateSeries(data?.series ?? [], aggregation, analysisType === 'asset' ? 'last' : 'sum'),
        [analysisType, aggregation, data?.series],
    );

    const aggregationOptions = useMemo(() => {
        if (analysisType === 'categorical') {
            return [];
        }

        return ChartDateAggregationType.values(analysisType === 'trend' ? StatisticsAnalysisType.TrendAnalysis : StatisticsAnalysisType.AssetTrends)
            .map((type) => ({ type: type.type, label: type.shortName }));
    }, [analysisType]);

    const chartTypeOptions = useMemo(() => {
        if (analysisType === 'categorical') {
            return CategoricalChartType.values(false).map((type) => ({ type: type.type, label: type.name }));
        }
        if (analysisType === 'trend') {
            return TrendChartType.values().map((type) => ({ type: type.type, label: type.name }));
        }
        return AccountBalanceTrendChartType.values().map((type) => ({ type: type.type, label: type.name }));
    }, [analysisType]);

    const dateRangeOptions = useMemo(
        () => DateRange.values()
            .filter((range) => range.isAvailableForScene(RANGE_SCENES[analysisType])
                && !range.isBillingCycle
                && !range.isLastReconciledTimeRange)
            .map((range) => ({ type: range.type, label: range.name, customerRange: range.isUserCustomRange })),
        [analysisType],
    );

    const rangeLabel = useMemo(() => {
        if (fixedDateRange) {
            return DateRange.All.name;
        }
        if (activeRange.type === DateRange.Custom.type) {
            return `${moment.unix(activeRange.minTime).format('ll')} - ${moment.unix(activeRange.maxTime).format('ll')}`;
        }
        return DateRange.valueOf(activeRange.type)?.name ?? DateRange.Custom.name;
    }, [fixedDateRange, activeRange]);

    const showPercent = dataType.chartDataType !== ChartDataType.OutflowsByAccount.type
        && dataType.chartDataType !== ChartDataType.InflowsByAccount.type;

    function selectDataType(nextType: AnalysisType, nextId: string): void {
        setAnalysisType(nextType);
        setDataTypeId(nextId);
    }

    function selectChartType(type: number): void {
        setChartTypes((current) => ({ ...current, [analysisType]: type }));
    }

    function selectAggregation(type: number): void {
        if (analysisType === 'categorical') {
            return;
        }
        setAggregations((current) => ({ ...current, [analysisType]: type }));
    }

    function selectDateRange(type: number): void {
        if (type === DateRange.Custom.type) {
            if (analysisType === 'trend') {
                setShowMonthRangeSheet(true);
            } else {
                setShowDateRangeSheet(true);
            }
            return;
        }

        if (activeRange.type === type) {
            return;
        }

        const range = getDateRangeByDateType(type, FIRST_DAY_OF_WEEK, FISCAL_YEAR_START);

        if (!range) {
            return;
        }

        setRanges((current) => ({
            ...current,
            [analysisType]: { type: range.dateType, minTime: range.minTime, maxTime: range.maxTime },
        }));
    }

    function shiftDateRange(delta: number): void {
        if (!canShiftDateRange) {
            return;
        }

        const shifted = getShiftedDateRangeAndDateType(activeRange.minTime, activeRange.maxTime, delta, FIRST_DAY_OF_WEEK, FISCAL_YEAR_START, RANGE_SCENES[analysisType]);

        setRanges((current) => ({
            ...current,
            [analysisType]: { type: shifted.dateType, minTime: shifted.minTime, maxTime: shifted.maxTime },
        }));
    }

    function confirmCustomDateRange(startTime: number, endTime: number): void {
        const dateType = getDateTypeByDateRange(startTime, endTime, FIRST_DAY_OF_WEEK, FISCAL_YEAR_START, RANGE_SCENES[analysisType]);

        setRanges((current) => ({
            ...current,
            [analysisType]: { type: dateType, minTime: startTime, maxTime: endTime },
        }));
        setShowDateRangeSheet(false);
    }

    function confirmCustomMonthRange(startYearMonth: TextualYearMonth | '', endYearMonth: TextualYearMonth | ''): void {
        if (!startYearMonth || !endYearMonth) {
            return;
        }

        const minTime = getYearMonthFirstUnixTime(startYearMonth);
        const maxTime = getYearMonthLastUnixTime(endYearMonth);
        const dateType = getDateTypeByDateRange(minTime, maxTime, FIRST_DAY_OF_WEEK, FISCAL_YEAR_START, DateRangeScene.TrendAnalysis);

        setRanges((current) => ({
            ...current,
            [analysisType]: { type: dateType, minTime, maxTime },
        }));
        setShowMonthRangeSheet(false);
    }

    function promptKeyword(): void {
        if (analysisType === 'asset') {
            return;
        }

        const value = window.prompt('Filter transaction description', keyword);

        if (value === null || value === keyword) {
            return;
        }

        updateStatisticsFilter({ keyword: value });
    }

    function itemLink(id: string): string {
        const params = new URLSearchParams();
        const hasExcludedAccount = Object.keys(filterAccountIds).some((accountId) => filterAccountIds[accountId]);
        const hasExcludedCategory = Object.keys(filterCategoryIds).some((categoryId) => filterCategoryIds[categoryId]);
        const chartDataType = dataType.chartDataType;

        if (chartDataType === ChartDataType.IncomeByAccount.type
            || chartDataType === ChartDataType.IncomeByPrimaryCategory.type
            || chartDataType === ChartDataType.IncomeBySecondaryCategory.type
            || chartDataType === ChartDataType.TotalIncome.type) {
            params.set('type', 'income');
        } else if (chartDataType === ChartDataType.ExpenseByAccount.type
            || chartDataType === ChartDataType.ExpenseByPrimaryCategory.type
            || chartDataType === ChartDataType.ExpenseBySecondaryCategory.type
            || chartDataType === ChartDataType.TotalExpense.type) {
            params.set('type', 'expense');
        }

        if (chartDataType === ChartDataType.InflowsByAccount.type
            || chartDataType === ChartDataType.IncomeByAccount.type
            || chartDataType === ChartDataType.OutflowsByAccount.type
            || chartDataType === ChartDataType.ExpenseByAccount.type
            || chartDataType === ChartDataType.AccountTotalAssets.type
            || chartDataType === ChartDataType.AccountTotalLiabilities.type) {
            params.set('accountIds', id);

            if (hasExcludedCategory) {
                params.set('categoryIds', (data?.finalCategoryIds ?? []).join(','));
            }
        } else if (chartDataType === ChartDataType.TotalAssetsByCurrency.type
            || chartDataType === ChartDataType.TotalLiabilitiesByCurrency.type) {
            const assetCurrency = chartDataType === ChartDataType.TotalAssetsByCurrency.type;
            const accountIds = (data?.currencyAccounts ?? [])
                .filter((account) => account.currency === id && (assetCurrency ? account.isAsset : account.isLiability))
                .map((account) => account.id);
            params.set('accountIds', accountIds.join(','));
        } else {
            params.set('categoryIds', id);

            if (hasExcludedAccount) {
                params.set('accountIds', (data?.finalAccountIds ?? []).join(','));
            }
        }

        if (tagFilter) {
            params.set('tagFilter', tagFilter);
        }

        if (activeRange.minTime > 0 && activeRange.maxTime > 0) {
            params.set('minTime', String(activeRange.minTime));
            params.set('maxTime', String(activeRange.maxTime));
        }

        return `/transaction/list?${params.toString()}`;
    }

    const showSkeleton = loading && !data;

    return (
        <div className="mobile-statistics">
            <MobileNavbarPortal slot="title">
                <Menu
                    portal
                    panelClassName="mobile-action-panel"
                    trigger={({ toggle }) => (
                        <button type="button" className="mobile-statistics__title" onClick={toggle}>
                            <span>{dataType?.name ?? 'Statistics'}</span>
                            <MdiIcon path={mdiChevronDown} size={18} />
                        </button>
                    )}
                >
                    {(close) => (
                        <>
                            {ANALYSIS_TYPES.map((group) => (
                                <div key={group.value}>
                                    <div className="mobile-menu-heading">{group.label}</div>
                                    {DATA_TYPES
                                        .filter((type) => type.analysisType === group.value && type.chartDataType !== ChartDataType.Overview.type)
                                        .map((type) => (
                                            <button
                                                key={type.id}
                                                type="button"
                                                className={cn('folio-menu__item', dataType?.id === type.id && 'folio-menu__item--active')}
                                                onClick={() => {
                                                    selectDataType(group.value, type.id);
                                                    close();
                                                }}
                                            >
                                                <span className="flex w-5 shrink-0 justify-center">
                                                    {dataType?.id === type.id && <MdiIcon path={mdiCheck} size={16} />}
                                                </span>
                                                {type.name}
                                            </button>
                                        ))}
                                </div>
                            ))}
                        </>
                    )}
                </Menu>
            </MobileNavbarPortal>

            <MobileNavbarPortal>
                <Menu
                    portal
                    align="end"
                    panelClassName="mobile-action-panel"
                    trigger={({ toggle }) => (
                        <button type="button" className="mobile-icon-button" aria-label="More" onClick={toggle}>
                            <MdiIcon path={mdiDotsVertical} size={21} />
                        </button>
                    )}
                >
                    {(close) => (
                        <>
                            <button type="button" className="folio-menu__item" onClick={() => { close(); navigateTo('/settings/filter/account?type=statisticsCurrent'); }}>
                                Filter Accounts
                            </button>
                            {canUseServerFilter && (
                                <button type="button" className="folio-menu__item" onClick={() => { close(); navigateTo('/settings/filter/category?type=statisticsCurrent'); }}>
                                    Filter Transaction Categories
                                </button>
                            )}
                            {canUseServerFilter && (
                                <button type="button" className="folio-menu__item" onClick={() => { close(); navigateTo('/settings/filter/tag?type=statisticsCurrent'); }}>
                                    Filter Transaction Tags
                                </button>
                            )}
                            {canUseServerFilter && (
                                <>
                                    {keyword && <div className="mobile-action-panel__heading">{keyword}</div>}
                                    <button type="button" className="folio-menu__item" onClick={() => { close(); promptKeyword(); }}>
                                        Filter transaction description
                                    </button>
                                </>
                            )}
                            <div className="mobile-action-panel__divider" />
                            <button type="button" className="folio-menu__item" onClick={() => { close(); navigateTo('/statistics/settings'); }}>
                                Settings
                            </button>
                            <div className="mobile-action-panel__divider" />
                            <button type="button" className="folio-menu__item mobile-action-panel__cancel" onClick={close}>
                                Cancel
                            </button>
                        </>
                    )}
                </Menu>
            </MobileNavbarPortal>

            <div className="mobile-page-content">
                {loading && !showSkeleton && <div className="mobile-stat-loading-bar" aria-hidden="true" />}

                <section className="mobile-stat-card">
                    <div className="mobile-stat-card__header">
                        <span>{analysisType === 'categorical' ? totalAmountLabel(dataType) : ''}</span>
                        <Menu
                            portal
                            align="end"
                            panelClassName="mobile-action-panel"
                            trigger={({ toggle }) => (
                                <button type="button" onClick={toggle}>
                                    {SORT_OPTIONS.find((option) => option.value === sortBy)?.label}
                                </button>
                            )}
                        >
                            {(close) => SORT_OPTIONS.map((option) => (
                                <button
                                    key={option.value}
                                    type="button"
                                    className={cn('folio-menu__item', sortBy === option.value && 'folio-menu__item--active')}
                                    onClick={() => {
                                        setSortBy(option.value as SortBy);
                                        close();
                                    }}
                                >
                                    <span className="flex w-5 shrink-0 justify-center">
                                        {sortBy === option.value && <MdiIcon path={mdiCheck} size={16} />}
                                    </span>
                                    {option.label}
                                </button>
                            ))}
                        </Menu>
                    </div>

                    {showSkeleton ? (
                        <MobileSkeletonChart />
                    ) : (
                        <>
                            {analysisType === 'categorical' && (
                                <strong className={cn(
                                    'mobile-stat-card__amount',
                                    dataType?.kind === 'income' && 'text-income',
                                    dataType?.kind === 'expense' && 'text-expense',
                                )}
                                >
                                    {formatMoney(data?.total ?? 0)}
                                </strong>
                            )}
                            {!(analysisType === 'categorical' && currentChartType === 'bar') && (
                                <div className="mobile-stat-card__chart">
                                    <StatisticsChart
                                        analysisType={analysisType}
                                        chartType={currentChartType}
                                        dataType={dataType}
                                        items={items}
                                        series={chartSeries}
                                        accountNames={data?.accountNames}
                                        height={260}
                                        compact
                                    />
                                </div>
                            )}
                        </>
                    )}
                </section>

                {analysisType === 'categorical' && currentChartType === 'bar' && (
                    <section className="mobile-stat-list-card">
                        {showSkeleton ? (
                            <MobileSkeletonList rows={4} compact />
                        ) : items.length === 0 ? (
                            <div className="mobile-empty">No transaction data</div>
                        ) : (
                            items.map((item) => {
                                const color = normalizeCssColor(item.color);
                                return (
                                    <Link key={item.id} className="mobile-stat-row" to={itemLink(item.id)}>
                                        <span className="mobile-icon-badge" style={{ background: `${color}1f`, color }}>
                                            <MdiIcon path={item.icon} size={20} />
                                        </span>
                                        <span className="mobile-stat-row__body">
                                            <span className="mobile-stat-row__title">
                                                <span>{item.name}</span>
                                                <strong>{formatMoney(item.value)}</strong>
                                            </span>
                                            <span className="mobile-stat-row__meta">
                                                {showPercent && item.percent >= 0 ? `${item.percent.toFixed(2)}%` : ''}
                                            </span>
                                            <span className="mobile-progress">
                                                <span style={{ width: `${Math.max(0, item.percent)}%`, background: color }} />
                                            </span>
                                        </span>
                                    </Link>
                                );
                            })
                        )}
                    </section>
                )}
            </div>

            <MobileFixedNav className="mobile-stat-toolbar" ariaLabel="Statistics period">
                <button type="button" aria-label="Previous period" disabled={!canShiftDateRange} onClick={() => shiftDateRange(-1)}>
                    <MdiIcon path={mdiArrowLeft} size={20} />
                </button>
                <Menu
                    portal
                    align="start"
                    className="mobile-stat-toolbar__range"
                    panelClassName="mobile-action-panel"
                    trigger={({ toggle }) => (
                        <button type="button" className="mobile-stat-toolbar__label" disabled={!canChangeDateRange} onClick={toggle}>
                            {rangeLabel}
                        </button>
                    )}
                >
                    {(close) => dateRangeOptions.map((range) => (
                        <button
                            key={range.type}
                            type="button"
                            className={cn('folio-menu__item', activeRange.type === range.type && 'folio-menu__item--active')}
                            onClick={() => {
                                close();
                                selectDateRange(range.type);
                            }}
                        >
                            <span className="flex w-5 shrink-0 justify-center">
                                {activeRange.type === range.type && <MdiIcon path={mdiCheck} size={16} />}
                            </span>
                            {range.label}
                        </button>
                    ))}
                </Menu>
                <button type="button" aria-label="Next period" disabled={!canShiftDateRange} onClick={() => shiftDateRange(1)}>
                    <MdiIcon path={mdiArrowRight} size={20} />
                </button>
                {analysisType !== 'categorical' && (
                    <Menu
                        portal
                        align="end"
                        className="mobile-stat-toolbar__agg"
                        panelClassName="mobile-action-panel"
                        trigger={({ toggle }) => (
                            <button type="button" className={cn('mobile-stat-toolbar__option', aggregation !== ChartDateAggregationType.Default.type && 'mobile-stat-toolbar__option--active')} onClick={toggle}>
                                <span>{aggregationOptions.find((option) => option.type === aggregation)?.label ?? 'Monthly'}</span>
                            </button>
                        )}
                    >
                        {(close) => aggregationOptions.map((option) => (
                            <button
                                key={option.type}
                                type="button"
                                className={cn('folio-menu__item', aggregation === option.type && 'folio-menu__item--active')}
                                onClick={() => {
                                    selectAggregation(option.type);
                                    close();
                                }}
                            >
                                <span className="flex w-5 shrink-0 justify-center">
                                    {aggregation === option.type && <MdiIcon path={mdiCheck} size={16} />}
                                </span>
                                {option.label}
                            </button>
                        ))}
                    </Menu>
                )}
                {chartTypeOptions.map((option) => (
                    <button
                        key={option.type}
                        type="button"
                        className={cn('mobile-stat-toolbar__option', chartTypes[analysisType] === option.type && 'mobile-stat-toolbar__option--active')}
                        onClick={() => selectChartType(option.type)}
                    >
                        <span>{option.label}</span>
                    </button>
                ))}
            </MobileFixedNav>

            <DateRangeSelectionSheet
                show={showDateRangeSheet}
                onClose={() => setShowDateRangeSheet(false)}
                minTime={activeRange.minTime || undefined}
                maxTime={activeRange.maxTime || undefined}
                firstDayOfWeek={FIRST_DAY_OF_WEEK}
                fiscalYearStart={FISCAL_YEAR_START}
                title="Custom Date Range"
                onConfirm={confirmCustomDateRange}
            />

            <MonthRangeSelectionSheet
                show={showMonthRangeSheet}
                onClose={() => setShowMonthRangeSheet(false)}
                minTime={getGregorianCalendarYearAndMonthFromUnixTime(activeRange.minTime) || undefined}
                maxTime={getGregorianCalendarYearAndMonthFromUnixTime(activeRange.maxTime) || undefined}
                title="Custom Date Range"
                onConfirm={confirmCustomMonthRange}
            />
        </div>
    );
}
