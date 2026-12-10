import { useState } from 'react';
import { Link } from 'react-router';
import { mdiEyeOffOutline, mdiEyeOutline, mdiRefresh } from '@mdi/js';
import { GlassCard } from '@/components/liquid-glass';
import { MdiIcon } from '@/app/mdi-icon';
import { formatMoney } from '@/shared/lib/money';
import { OVERVIEW_TRANSACTION_TYPE, TODAY, monthlyTransactionListUrl, useMonthOverview } from '../overview-data';

export function MonthlyExpenseWidget() {
    const [visible, setVisible] = useState(true);
    const { data, loading, error, reload } = useMonthOverview();

    const monthLabel = data?.monthLabel ?? new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long' }).format(TODAY);
    const expense = data?.expense ?? 0;
    const income = data?.income ?? 0;
    const failed = !loading && !!error && !data;
    const monthKey = `${TODAY.getFullYear()}-${String(TODAY.getMonth() + 1).padStart(2, '0')}`;
    const detailsUrl = monthlyTransactionListUrl(monthKey, OVERVIEW_TRANSACTION_TYPE.expense);

    return (
        <GlassCard className="overview-widget monthly-expense-widget relative h-full rounded-[12px]">
            <div className="flex shrink-0 items-end px-4 pt-4">
                <div className="flex items-baseline">
                    <span className="text-headline-small font-weight-bold">{monthLabel}</span>
                    <span className="mx-1 text-title-large text-medium-emphasis">·</span>
                    <span className="text-medium-emphasis font-weight-bold text-title-small">Expense</span>
                </div>
                <button type="button" className="icon-btn ms-2" aria-label="Refresh" onClick={reload}>
                    <MdiIcon path={mdiRefresh} size={24} />
                </button>
            </div>

            <div className="overview-widget__body" style={{ paddingTop: 8 }}>
                {failed ? (
                    <div className="overview-widget__empty">
                        <span>{error}</span>
                    </div>
                ) : (
                    <div className="monthly-expense-widget__content">
                        <div className="mt-2 flex items-end">
                            <span className="text-headline-small font-weight-medium text-primary text-no-wrap">
                                {visible ? (loading ? 'Loading…' : formatMoney(expense)) : '••••••'}
                            </span>
                            <button
                                type="button"
                                className="icon-btn ms-1 text-primary"
                                aria-label={visible ? 'Hide amount' : 'Show amount'}
                                onClick={() => setVisible((current) => !current)}
                            >
                                <MdiIcon path={visible ? mdiEyeOffOutline : mdiEyeOutline} size={20} />
                            </button>
                        </div>

                        <div className="monthly-expense-widget__income mt-2">
                            <span className="monthly-expense-widget__income-dot" />
                            <span className="text-medium-emphasis text-truncate">Monthly income</span>
                            <span className="font-weight-bold text-body-medium text-truncate">
                                {visible ? (loading ? 'Loading…' : formatMoney(income)) : '••••••'}
                            </span>
                        </div>

                        <Link to={detailsUrl} className="monthly-details-btn mt-4">View Details</Link>
                    </div>
                )}

                <div className="monthly-expense-widget__illustration" aria-hidden="true">
                    <svg viewBox="0 0 168 132" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <circle className="monthly-expense-widget__illustration-halo" cx="112" cy="73" r="52" />
                        <circle className="monthly-expense-widget__illustration-dot" cx="151" cy="25" r="4" />
                        <circle className="monthly-expense-widget__illustration-dot monthly-expense-widget__illustration-dot--muted" cx="18" cy="108" r="3" />

                        <g className="monthly-expense-widget__illustration-paper">
                            <rect x="28" y="16" width="78" height="101" rx="12" />
                            <path d="M85 16H94C100.627 16 106 21.3726 106 28V38L85 16Z" />
                            <rect className="monthly-expense-widget__illustration-line" x="43" y="39" width="34" height="6" rx="3" />
                            <rect className="monthly-expense-widget__illustration-line monthly-expense-widget__illustration-line--short" x="43" y="53" width="49" height="4" rx="2" />
                            <rect className="monthly-expense-widget__illustration-line monthly-expense-widget__illustration-line--short" x="43" y="64" width="39" height="4" rx="2" />
                            <rect className="monthly-expense-widget__illustration-total" x="42" y="84" width="49" height="18" rx="6" />
                            <path className="monthly-expense-widget__illustration-total-line" d="M50 93H68" />
                        </g>

                        <g className="monthly-expense-widget__illustration-chart">
                            <circle cx="117" cy="82" r="29" />
                            <circle className="monthly-expense-widget__illustration-chart-track" cx="117" cy="82" r="18" />
                            <circle className="monthly-expense-widget__illustration-chart-value" cx="117" cy="82" r="18" pathLength="100" />
                            <circle className="monthly-expense-widget__illustration-chart-center" cx="117" cy="82" r="8" />
                        </g>

                        <g className="monthly-expense-widget__illustration-coins">
                            <ellipse cx="139" cy="111" rx="15" ry="5" />
                            <path d="M124 104V111C124 113.761 130.716 116 139 116C147.284 116 154 113.761 154 111V104" />
                            <ellipse cx="139" cy="104" rx="15" ry="5" />
                        </g>
                    </svg>
                </div>
            </div>
        </GlassCard>
    );
}
