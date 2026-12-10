import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import { mdiBankOutline, mdiCreditCardOutline, mdiPiggyBankOutline } from '@mdi/js';
import { MdiIcon } from '@/app/mdi-icon';
import { cn } from '@/shared/lib/utils';
import { formatMoney } from '@/shared/lib/money';
import { useAssetSummary } from '../overview-data';
import { WidgetCard } from './widget-card';

const TONE_STYLES: Record<AssetTone, CSSProperties> = {
    neutral: {
        backgroundColor: 'rgba(var(--v-theme-on-surface), 0.06)',
        color: 'rgba(var(--v-theme-on-surface), 0.7)',
    },
    teal: {
        backgroundColor: 'rgba(var(--ebk-amount-color-green), 0.12)',
        color: 'rgb(var(--ebk-amount-color-green))',
    },
    primary: {
        backgroundColor: 'rgba(var(--v-theme-primary), 0.12)',
        color: 'rgb(var(--v-theme-primary))',
    },
};

type AssetTone = 'neutral' | 'teal' | 'primary';

interface AssetSummaryItem {
    title: string;
    value: number;
    icon: string;
    tone: AssetTone;
    to?: string;
}

export function AssetSummaryWidget() {
    const { data, loading, error } = useAssetSummary();

    const items: AssetSummaryItem[] = data
        ? [
              { title: 'Total assets', value: data.totalAssets, icon: mdiBankOutline, tone: 'neutral' },
              { title: 'Total liabilities', value: data.totalLiabilities, icon: mdiCreditCardOutline, tone: 'teal', to: '/account/liabilities' },
              { title: 'Net assets', value: data.netAssets, icon: mdiPiggyBankOutline, tone: 'primary' },
          ]
        : [];

    return (
        <WidgetCard title="Asset Summary" icon={mdiBankOutline} className="asset-summary-widget" bodyClassName="mt-3">
            {!loading && !!error && !data ? (
                <div className="overview-widget__empty">
                    <span>{error}</span>
                </div>
            ) : (
                <>
                    <div className="overview-widget__caption">
                        <span className="text-body-medium">
                            {loading && !data ? 'Loading accounts…' : `You have ${data?.accountCount ?? 0} accounts`}
                        </span>
                    </div>

                    <div className="asset-summary-widget__metrics mt-5">
                        {items.map((item) => {
                            const content = (
                                <>
                                    <span className="metric-avatar" style={TONE_STYLES[item.tone]}>
                                        <MdiIcon path={item.icon} size={24} />
                                    </span>
                                    <div className="flex min-w-0 flex-col gap-1">
                                        <span className="overview-widget__caption text-body-medium">{item.title}</span>
                                        <span
                                            className={cn(
                                                'overview-widget__amount text-title-large text-truncate',
                                                item.tone === 'primary' && 'text-primary',
                                            )}
                                        >
                                            {formatMoney(item.value)}
                                        </span>
                                    </div>
                                </>
                            );
                            const className = cn(
                                'asset-summary-widget__metric',
                                item.tone === 'primary' && 'asset-summary-widget__metric--primary',
                                item.to && 'asset-summary-widget__metric--link',
                            );

                            return item.to ? (
                                <Link key={item.title} to={item.to} className={className}>
                                    {content}
                                </Link>
                            ) : (
                                <div key={item.title} className={className}>
                                    {content}
                                </div>
                            );
                        })}
                    </div>
                </>
            )}
        </WidgetCard>
    );
}
