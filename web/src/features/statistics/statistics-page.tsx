import { useMemo, useState } from 'react';
import { MdiIcon } from '@/app/mdi-icon';
import { PageLayout } from '@/components/desktop/page-layout';
import { Menu } from '@/shared/components/menu';
import { cn } from '@/shared/lib/utils';
import {
    mdiCalendarRangeOutline,
    mdiCheck,
    mdiChevronDown,
    mdiChevronLeft,
    mdiChevronRight,
    mdiDotsVertical,
    mdiExport,
    mdiFilterCogOutline,
    mdiFilterOutline,
    mdiMagnify,
    mdiRefresh,
} from '@mdi/js';
import {
    ANALYSIS_TYPES,
    ASSET_CHART_TYPES,
    CATEGORICAL_CHART_TYPES,
    DATA_TYPES,
    DATE_RANGES,
    EXPENSE_TOTAL,
    INCOME_TOTAL,
    SORT_OPTIONS,
    TREND_CHART_TYPES,
    formatMoney,
    getCategoricalItems,
    getTotalFor,
    type AnalysisType,
    type CategoricalItem,
} from '@/features/statistics/demo-data';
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

    const categoricalItems = useMemo<CategoricalItem[]>(() => {
        const items = getCategoricalItems(dataType);
        const needle = keyword.trim().toLowerCase();
        const filtered = needle ? items.filter((item) => item.name.toLowerCase().includes(needle)) : items;
        if (sort === 'name') {
            return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
        }
        return filtered;
    }, [dataType, keyword, sort]);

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
    const total = getTotalFor(dataType);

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

                    <div className="ms-3 inline-flex items-stretch overflow-hidden rounded-[10px] border border-[rgba(var(--ebk-border),0.22)]">
                        <button
                            type="button"
                            className="folio-btn folio-btn--icon rounded-none"
                            aria-label="Previous period"
                            disabled={dateRangeIndex <= 0}
                            onClick={() => setDateRangeIndex((index) => Math.max(0, index - 1))}
                        >
                            <MdiIcon path={mdiChevronLeft} size={20} />
                        </button>
                        <Menu
                            trigger={({ toggle }) => (
                                <button type="button" className="folio-btn rounded-none border-x-0" onClick={toggle}>
                                    {DATE_RANGES[dateRangeIndex]}
                                </button>
                            )}
                        >
                            {(close) =>
                                DATE_RANGES.map((range, index) => (
                                    <button
                                        key={range}
                                        type="button"
                                        role="menuitemradio"
                                        aria-checked={dateRangeIndex === index}
                                        className={cn('folio-menu__item', dateRangeIndex === index && 'folio-menu__item--active')}
                                        onClick={() => {
                                            setDateRangeIndex(index);
                                            close();
                                        }}
                                    >
                                        <span className="w-4">
                                            {dateRangeIndex === index && <MdiIcon path={mdiCheck} size={16} />}
                                        </span>
                                        {range}
                                    </button>
                                ))
                            }
                        </Menu>
                        <button
                            type="button"
                            className="folio-btn folio-btn--icon rounded-none"
                            aria-label="Next period"
                            disabled={dateRangeIndex >= DATE_RANGES.length - 1}
                            onClick={() => setDateRangeIndex((index) => Math.min(DATE_RANGES.length - 1, index + 1))}
                        >
                            <MdiIcon path={mdiChevronRight} size={20} />
                        </button>
                    </div>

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
                                {['Filter Accounts', 'Filter Transaction Categories', 'Filter Transaction Tags'].map((label) => (
                                    <button key={label} type="button" className="folio-menu__item" onClick={close}>
                                        <MdiIcon path={mdiFilterOutline} size={18} />
                                        {label}
                                    </button>
                                ))}
                                {!isOverview && (
                                    <button type="button" className="folio-menu__item" onClick={close}>
                                        <MdiIcon path={mdiExport} size={18} />
                                        Export Results
                                    </button>
                                )}
                                <hr className="folio-divider" />
                                <button type="button" className="folio-menu__item" onClick={close}>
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
                        <span className="folio-stat-amount text-income">{formatMoney(INCOME_TOTAL)}</span>
                        <span className="folio-stat-subtitle ms-3">Total Expense</span>
                        <span className="folio-stat-amount text-expense">{formatMoney(EXPENSE_TOTAL)}</span>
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

                {analysisType === 'categorical' && !isOverview && chartType === 'bar' ? (
                    <CategoricalBarList items={categoricalItems} />
                ) : (
                    <div className={cn('flex-1 px-[18px] pb-4', analysisType === 'categorical' && 'pt-1')}>
                        <StatisticsChart
                            analysisType={analysisType}
                            chartType={chartType}
                            dataType={dataType}
                            items={categoricalItems}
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
            {items.map((item) => (
                <div key={item.id} className="folio-stat-list__item px-0">
                    <span className="folio-item-icon size-[34px]" style={{ background: `${item.color}1f`, color: item.color }}>
                        <MdiIcon path={item.icon} size={22} />
                    </span>
                    <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1">
                            <span className="text-truncate">{item.name}</span>
                            <span className="folio-stat-percent">{((item.value / total) * 100).toFixed(2)}%</span>
                            <span className="folio-stat-amount-right">{formatMoney(item.value)}</span>
                        </div>
                        <div className="folio-progress">
                            <span style={{ width: `${(item.value / total) * 100}%`, background: item.color }} />
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
}
