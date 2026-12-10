import { Link } from 'react-router';
import { mdiDotsVertical, mdiListBoxOutline, mdiPiggyBankOutline } from '@mdi/js';
import { MdiIcon } from '@/app/mdi-icon';
import { Menu } from '@/shared/components/menu';
import { formatMoney } from '@/shared/lib/money';
import { periodTransactionListUrl, usePeriodOverview, type PeriodKind } from '../overview-data';
import { WidgetCard } from './widget-card';

interface PeriodSavingsWidgetProps {
    title: string;
    kind: PeriodKind;
    editing?: boolean;
}

export function PeriodSavingsWidget({ title, kind, editing }: PeriodSavingsWidgetProps) {
    const { data, loading } = usePeriodOverview(kind);
    const income = data?.income ?? 0;
    const expense = data?.expense ?? 0;
    const net = income - expense;
    const rate = income > 0 ? (net / income) * 100 : expense > 0 ? Number.NEGATIVE_INFINITY : 0;
    const rateText = rate === Number.NEGATIVE_INFINITY ? '-' : `${rate.toFixed(2)}%`;
    const detailsUrl = periodTransactionListUrl(kind);

    const action = editing ? undefined : (
        <Menu
            align="end"
            trigger={({ toggle }) => (
                <button type="button" className="folio-nav-btn" aria-label="More" title="More" onClick={toggle}>
                    <MdiIcon path={mdiDotsVertical} size={18} />
                </button>
            )}
        >
            {(close) => (
                <Link to={detailsUrl} className="folio-menu__item" onClick={close}>
                    <MdiIcon path={mdiListBoxOutline} size={18} /> View Details
                </Link>
            )}
        </Menu>
    );

    return (
        <WidgetCard title={title} icon={mdiPiggyBankOutline} action={action}>
            {loading && !data ? (
                <div className="overview-widget__empty"><span>Loading…</span></div>
            ) : (
                <>
                    <div className="overview-widget__caption">Net Income</div>
                    <div className={`overview-widget__amount text-headline-small font-weight-medium text-truncate ${net > 0 ? 'text-income' : ''}`}>
                        {formatMoney(net)}
                    </div>
                    <div className="my-3 flex items-center justify-between">
                        <span className="text-body-medium">Savings Rate</span>
                        <span className="text-title-medium text-primary">{rateText}</span>
                    </div>
                    <div className="savings-rate-widget__breakdown">
                        <div>
                            <span className="overview-widget__caption">Income</span>
                            <span className="overview-widget__amount text-income">{formatMoney(income)}</span>
                        </div>
                        <div>
                            <span className="overview-widget__caption">Expense</span>
                            <span className="overview-widget__amount text-expense">{formatMoney(expense)}</span>
                        </div>
                    </div>
                </>
            )}
        </WidgetCard>
    );
}
