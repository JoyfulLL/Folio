import { useCallback, useEffect, useState } from 'react';
import { MdiIcon } from '@/app/mdi-icon';
import { cn } from '@/shared/lib/utils';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { SettingSwitch } from '@/features/settings/settings-controls';
import { getLatestExchangeRates, type LatestExchangeRateResponse } from '@/api/exchangeRates';
import '@/styles/legacy/data-pages.scss';
import { mdiRefresh } from '@mdi/js';

const rateFormatter = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
const inverseFormatter = new Intl.NumberFormat('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 6 });
const currencyNames = new Intl.DisplayNames(['en'], { type: 'currency' });

function formatUpdateTime(unixTime: number): string {
    if (!unixTime) {
        return '—';
    }
    return new Date(unixTime * 1000).toLocaleString('en-US', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
    });
}

export function ExchangeRatePage() {
    const [updating, setUpdating] = useState(false);
    const [autoUpdate, setAutoUpdate] = useState(false);
    const [data, setData] = useState<LatestExchangeRateResponse | null>(null);

    const loadRates = useCallback(async () => {
        setUpdating(true);
        try {
            setData(await getLatestExchangeRates());
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Failed to load exchange rates');
        } finally {
            setUpdating(false);
        }
    }, []);

    useEffect(() => {
        void loadRates();
    }, [loadRates]);

    function toggleAutoUpdate(checked: boolean): void {
        setAutoUpdate(checked);
        showSnackbarMessage(`Auto update has been ${checked ? 'enabled' : 'disabled'}`);
    }

    const rates = [...(data?.exchangeRates ?? [])].sort((left, right) => left.currency.localeCompare(right.currency));

    return (
        <section className="folio-panel">
            <div className="folio-panel__title">
                <span>Exchange Rates Data</span>
                <div className="ms-auto flex items-center gap-2">
                    <button
                        type="button"
                        className="folio-btn folio-btn--tonal"
                        disabled={updating}
                        onClick={() => void loadRates()}
                    >
                        <MdiIcon path={mdiRefresh} size={18} className={cn(updating && 'animate-spin')} />
                        {updating ? 'Updating...' : 'Update from Server'}
                    </button>
                </div>
            </div>

            <div className="data-rate-meta">
                <span className="data-rate-caption">Data source: {data?.dataSource || '—'}</span>
                <span className="data-rate-caption">Last updated: {formatUpdateTime(data?.updateTime ?? 0)}</span>
                <span className="data-rate-caption">Base currency: {data?.baseCurrency || '—'}</span>
                <span className="ms-auto flex items-center gap-2">
                    <SettingSwitch checked={autoUpdate} onChange={toggleAutoUpdate} />
                    <span className="text-body-medium">Enable Auto Update</span>
                </span>
            </div>

            <hr className="folio-divider" />

            <div className="folio-table-wrap">
                <table className="folio-table">
                    <thead>
                        <tr>
                            <th>Currency</th>
                            <th>Name</th>
                            <th className="data-col-num">Rate (1 unit in {data?.baseCurrency || 'base'})</th>
                            <th className="data-col-num">Inverse (1 {data?.baseCurrency || 'base'})</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rates.map((exchangeRate) => {
                            const rate = Number(exchangeRate.rate);
                            return (
                                <tr key={exchangeRate.currency}>
                                    <td>
                                        <span className="folio-chip">{exchangeRate.currency}</span>
                                    </td>
                                    <td>{currencyNames.of(exchangeRate.currency) ?? exchangeRate.currency}</td>
                                    <td className="data-col-num">{Number.isFinite(rate) ? rateFormatter.format(rate) : '—'}</td>
                                    <td className="data-col-num">{Number.isFinite(rate) && rate !== 0 ? inverseFormatter.format(1 / rate) : '—'}</td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </section>
    );
}
