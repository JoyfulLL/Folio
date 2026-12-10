import { Link } from 'react-router';
import { mdiSortVariant } from '@mdi/js';
import { MdiIcon } from '@/app/mdi-icon';
import { formatMoney } from '@/shared/lib/money';
import { normalizeCssColor } from '@/components/base/item-icon';
import { categoryTransactionListUrl, useExpenseCategoryRanking } from '../overview-data';
import { WidgetCard } from './widget-card';

export function CategoryRankingWidget() {
    const { data, loading, error } = useExpenseCategoryRanking();
    const items = data ?? [];

    return (
        <WidgetCard title="Expense Category Ranking" icon={mdiSortVariant} className="expense-ranking-widget" bodyClassName="pt-1">
            {!loading && !!error && items.length === 0 ? (
                <div className="overview-widget__empty">
                    <span>{error}</span>
                </div>
            ) : !loading && items.length === 0 ? (
                <div className="overview-widget__empty">
                    <span>No data</span>
                </div>
            ) : (
                <div className="flex flex-col">
                    {loading && items.length === 0
                        ? <div className="overview-widget__empty"><span>Loading…</span></div>
                        : items.map((item) => {
                            const color = normalizeCssColor(item.color);
                            return (
                            <Link
                                key={item.name}
                                to={categoryTransactionListUrl(item.id)}
                                className="mb-1 flex min-w-0 items-center gap-2.5 py-1"
                            >
                                <span
                                    className="overview-widget__item-icon"
                                    style={{ backgroundColor: `${color}1f`, color }}
                                >
                                    <MdiIcon path={item.icon} size={18} />
                                </span>
                                <span className="ranking-list-item min-w-0 flex-1">
                                    <div className="flex min-w-0 flex-col">
                                        <div className="expense-ranking-widget__label-row">
                                            <span className="text-truncate" title={item.name}>{item.name}</span>
                                            <span className="overview-widget__amount ranking-amount">
                                                {formatMoney(item.amount)}
                                            </span>
                                        </div>
                                        <div className="expense-ranking-widget__progress">
                                            <span className="folio-ranking-progress">
                                                <span
                                                    style={{ width: `${item.percent}%`, backgroundColor: color }}
                                                />
                                            </span>
                                            <small className="ranking-percent">{item.percent.toFixed(2)}%</small>
                                        </div>
                                    </div>
                                </span>
                            </Link>
                            );
                        })}
                </div>
            )}
        </WidgetCard>
    );
}
