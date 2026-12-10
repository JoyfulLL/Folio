import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { MdiIcon } from '@/app/mdi-icon';
import { PageLayout } from '@/components/desktop/page-layout';
import { PeriodSwitcher } from '@/components/desktop/period-switcher';
import { Menu } from '@/shared/components/menu';
import { cn } from '@/shared/lib/utils';
import {
    mdiCalendarRangeOutline,
    mdiCheck,
    mdiChevronDown,
    mdiDotsVertical,
    mdiExport,
    mdiFilterCogOutline,
    mdiFilterOutline,
    mdiMagnify,
    mdiRefresh,
} from '@mdi/js';
import { formatMoney } from '@/shared/lib/money';
import { normalizeCssColor } from '@/components/base/item-icon';
import {
    ANALYSIS_TYPES,
    ASSET_CHART_TYPES,
    CATEGORICAL_CHART_TYPES,
    DATA_TYPES,
    DATE_RANGES,
    SORT_OPTIONS,
    TREND_CHART_TYPES,
    useStatisticsData,
    type AnalysisType,
    type CategoricalItem,
} from '@/features/statistics/statistics-data';
import { StatisticsChart } from '@/features/statistics/statistics-chart';

const DEFAULT_DATA_TYPE: Record<AnalysisType, string> = {
    categorical: 'expense-by-primary-category',
    trend: 'total-expense',
    asset: 'net-worth',
};

const DEFAULT_CHART_TYPE: Record<AnalysisType, string> = {
    categorical: 'pie',
    trend: 'column',
    asset: 'column',
};

const TREND_AGGREGATIONS = ['Month', 'Quarter', 'Year'];
const ASSET_AGGREGATIONS = ['Day', 'Week', 'Month', 'Quarter', 'Year'];

export function StatisticsPage() {
    const navigate = useNavigate();
    const [analysisType, setAnalysisType] = useState<AnalysisType>('categorical');
    const [chartType, setChartType] = useState(DEFAULT_CHART_TYPE.categorical);
    const [dataTypeId, setDataTypeId] = useState(DEFAULT_DATA_TYPE.categorical);
    const [sort, setSort] = useState('amount');
    const [dateRangeIndex, setDateRangeIndex] = useState(0);
    const [aggregation, setAggregation] = useState('Month');
    const [keyword, setKeyword] = useState('');

    const dataTypes = useMemo(() => DATA_TYPES.filter((type) => type.analysisType === analysisType), [analysisType]);
    const dataType = dataTypes.find((type) => type.id === dataTypeId) ?? dataTypes[0];

    const chartTypes = analysisType === 'categorical' ? CATEGORICAL_CHART_TYPES : analysisType === 'trend' ? TREND_CHART_TYPES : ASSET_CHART_TYPES;
    const aggregations = analysisType === 'asset' ? ASSET_AGGREGATIONS : TREND_AGGREGATIONS;

    const { data: statisticsData, loading } = useStatisticsData(dataType, analysisType, dateRangeIndex);

    const categoricalItems = useMemo<CategoricalItem[]>(() => {
        const items = statisticsData?.items ?? [];
        const needle = keyword.trim().toLowerCase();
        const filtered = needle ? items.filter((item) => item.name.toLowerCase().includes(needle)) : items;
        if (sort === 'name') {
            return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
        }
        return filtered;
    }, [statisticsData, keyword, sort]);

    const switchAnalysis = (next: AnalysisType) => {
        if (next === analysisType) {
            return;
        }
        setAnalysisType(next);
        setDataTypeId(DEFAULT_DATA_TYPE[next]);
        setChartType(DEFAULT_CHART_TYPE[next]);
        setAggregation('Month');
        setKeyword('');
        setDateRangeIndex(next === 'categorical' ? 0 : 4);
    };

    const isOverview = dataType?.kind === 'overview';
    const total = statisticsData?.total ?? 0;
    const incomeTotal = statisticsData?.income ?? 0;
    const expenseTotal = statisticsData?.expense ?? 0;

    function exportResults(): void {
        const rows = categoricalItems.length > 0
            ? categoricalItems.map((item) => [item.name, item.value.toFixed(2), item.percent.toFixed(2)])
            : (statisticsData?.series ?? []).map((point) => [point.label, point.value.toFixed(2)]);
        const csv = [['Name', 'Amount', 'Percent'], ...rows]
            .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
            .join('\n');
        const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = `folio-statistics-${dataType?.id ?? 'results'}.csv`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    }

    const navItems = (
        <>
            <div className="mb-2">
                <div className="folio-seg" role="tablist" aria-label="Analysis type">
                    {ANALYSIS_TYPES.map((option) => (
                        <button
                            key={option.value}
                            type="button"
                            role="tab"
                            aria-selected={analysisType === option.value}
                            className={cn('folio-seg__btn', analysisType === option.value && 'folio-seg__btn--active')}
                            onClick={() => switchAnalysis(option.value)}
                        >
                            {option.label}
                        </button>
                    ))}
                </div>
            </div>

            <hr className="folio-divider" />

            <div className="my-2">
                <span className="folio-nav-label mb-1 block text-body-medium">Chart Type</span>
                <select
                    className="folio-select"
                    value={isOverview ? 'sankey' : chartType}
                    disabled={isOverview}
                    onChange={(event) => setChartType(event.target.value)}
                >
                    {isOverview ? (
                        <option value="sankey">Sankey Chart</option>
                    ) : (
                        chartTypes.map((option) => (
                            <option key={option.value} value={option.value}>
                                {option.label}
                            </option>
                        ))
                    )}
                </select>
            </div>

            <div className="my-2">
                <span className="folio-nav-label mb-1 block text-body-medium">Sort Order</span>
                <select className="folio-select" value={sort} onChange={(event) => setSort(event.target.value)}>
                    {SORT_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                            {option.label}
                        </option>
                    ))}
                </select>
            </div>

            {dataTypes.map((type) => (
                <li key={type.id} className="nav-link">
                    <a
                        href="#"
                        className={cn(type.id === dataType.id && 'router-link-exact-active')}
                        aria-current={type.id === dataType.id ? 'page' : undefined}
                        onClick={(event) => {
                            event.preventDefault();
                            setDataTypeId(type.id);
                        }}
                    >
                        <span className="nav-item-title text-truncate">{type.name}</span>
                    </a>
                </li>
            ))}
        </>
    );

    return (
        <PageLayout navItems={navItems}>
            <section className="folio-panel flex min-h-[780px] flex-col">
                <div className="folio-panel__title">
                    <span>Statistics &amp; Analysis</span>

                    <PeriodSwitcher
                        className="ms-3"
                        options={DATE_RANGES}
                        value={DATE_RANGES[dateRangeIndex]}
                        onChange={(range) => setDateRangeIndex(DATE_RANGES.indexOf(range))}
                    />

                    {analysisType !== 'categorical' && (
                        <Menu
                            trigger={({ toggle }) => (
                                <button type="button" className="folio-btn ms-2" onClick={toggle}>
                                    <MdiIcon path={mdiCalendarRangeOutline} size={18} /> {aggregation}
                                    <MdiIcon path={mdiChevronDown} size={16} />
                                </button>
                            )}
                        >
                            {(close) =>
                                aggregations.map((option) => (
                                    <button
                                        key={option}
                                        type="button"
                                        role="menuitemradio"
                                        aria-checked={aggregation === option}
                                        className={cn('folio-menu__item', aggregation === option && 'folio-menu__item--active')}
                                        onClick={() => {
                                            setAggregation(option);
                                            close();
                                        }}
                                    >
                                        <span className="w-4">
                                            {aggregation === option && <MdiIcon path={mdiCheck} size={16} />}
                                        </span>
                                        {option}
                                    </button>
                                ))
                            }
                        </Menu>
                    )}

                    <button type="button" className="folio-btn folio-btn--icon ms-1" aria-label="Refresh">
                        <MdiIcon path={mdiRefresh} size={22} />
                    </button>

                    <div className="ms-auto">
                        <label className="folio-field" style={{ inlineSize: '20rem' }}>
                            <MdiIcon path={mdiMagnify} size={20} className="opacity-60" />
                            <input
                                type="search"
                                placeholder="Filter transaction description"
                                value={keyword}
                                onChange={(event) => setKeyword(event.target.value)}
                            />
                        </label>
                    </div>

                    <Menu
                        trigger={({ toggle }) => (
                            <button type="button" className="folio-btn folio-btn--icon ms-1" aria-label="More" onClick={toggle}>
                                <MdiIcon path={mdiDotsVertical} size={20} />
                            </button>
                        )}
                        align="end"
                    >
                        {(close) => (
                            <>
                                {[
                                    { label: 'Filter Accounts', to: '/settings/preferences' },
                                    { label: 'Filter Transaction Categories', to: '/category/list' },
                                    { label: 'Filter Transaction Tags', to: '/tag/list' },
                                ].map((item) => (
                                    <button
                                        key={item.label}
                                        type="button"
                                        className="folio-menu__item"
                                        onClick={() => {
                                            close();
                                            navigate(item.to);
                                        }}
                                    >
                                        <MdiIcon path={mdiFilterOutline} size={18} />
                                        {item.label}
                                    </button>
                                ))}
                                {!isOverview && (
                                    <button
                                        type="button"
                                        className="folio-menu__item"
                                        onClick={() => {
                                            close();
                                            exportResults();
                                        }}
                                    >
                                        <MdiIcon path={mdiExport} size={18} />
                                        Export Results
                                    </button>
                                )}
                                <hr className="folio-divider" />
                                <button
                                    type="button"
                                    className="folio-menu__item"
                                    onClick={() => {
                                        close();
                                        navigate('/settings/statistics');
                                    }}
                                >
                                    <MdiIcon path={mdiFilterCogOutline} size={18} />
                                    Settings
                                </button>
                            </>
                        )}
                    </Menu>
                </div>

                {isOverview ? (
                    <div className="folio-stat-overview">
                        <span className="folio-stat-subtitle">Total Income</span>
                        <span className="folio-stat-amount text-income">{formatMoney(incomeTotal)}</span>
                        <span className="folio-stat-subtitle ms-3">Total Expense</span>
                        <span className="folio-stat-amount text-expense">{formatMoney(expenseTotal)}</span>
                    </div>
                ) : (
                    <div className="folio-stat-overview">
                        <span className="folio-stat-subtitle">{dataType.name}</span>
                        <span
                            className={cn(
                                'folio-stat-amount',
                                dataType.kind === 'income' && 'text-income',
                                dataType.kind === 'expense' && 'text-expense',
                            )}
                        >
                            {formatMoney(total)}
                        </span>
                    </div>
                )}

                {loading && !statisticsData ? (
                    <div className="overview-widget__empty"><span>Loading…</span></div>
                ) : analysisType === 'categorical' && !isOverview && chartType === 'bar' ? (
                    <CategoricalBarList items={categoricalItems} />
                ) : (
                    <div className={cn('flex-1 px-[18px] pb-4', analysisType === 'categorical' && 'pt-1')}>
                        <StatisticsChart
                            analysisType={analysisType}
                            chartType={chartType}
                            dataType={dataType}
                            items={categoricalItems}
                            series={statisticsData?.series}
                            accountNames={statisticsData?.accountNames}
                        />
                    </div>
                )}
            </section>
        </PageLayout>
    );
}

function CategoricalBarList({ items }: { items: CategoricalItem[] }) {
    if (items.length === 0) {
        return <div className="px-[18px] py-10 text-body-medium text-medium-emphasis">No transaction data</div>;
    }

    const total = items.reduce((sum, item) => sum + item.value, 0) || 1;

    return (
        <div className="folio-stat-list flex-1 px-[18px] pb-4">
            {items.map((item) => {
                const color = normalizeCssColor(item.color);
                return (
                <div key={item.id} className="folio-stat-list__item px-0">
                    <span className="folio-item-icon size-[34px]" style={{ background: `${color}1f`, color }}>
                        <MdiIcon path={item.icon} size={22} />
                    </span>
                    <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1">
                            <span className="text-truncate">{item.name}</span>
                            <span className="folio-stat-percent">{((item.value / total) * 100).toFixed(2)}%</span>
                            <span className="folio-stat-amount-right">{formatMoney(item.value)}</span>
                        </div>
                        <div className="folio-progress">
                            <span style={{ width: `${(item.value / total) * 100}%`, background: color }} />
                        </div>
                    </div>
                </div>
                );
            })}
        </div>
    );
}
