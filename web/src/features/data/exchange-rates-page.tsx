import { useState } from 'react';
import { MdiIcon } from '@/app/mdi-icon';
import { cn } from '@/shared/lib/utils';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { SettingSwitch } from '@/features/settings/settings-controls';
import '@/styles/legacy/data-pages.scss';
import { mdiRefresh } from '@mdi/js';

interface DemoExchangeRate {
    code: string;
    name: string;
    rate: number;
}

const BASE_CURRENCY = 'JPY';

const INITIAL_RATES: DemoExchangeRate[] = [
    { code: 'USD', name: 'US Dollar', rate: 148.52 },
    { code: 'EUR', name: 'Euro', rate: 158.31 },
    { code: 'GBP', name: 'British Pound', rate: 186.74 },
    { code: 'CNY', name: 'Chinese Yuan', rate: 20.58 },
    { code: 'KRW', name: 'South Korean Won', rate: 0.1069 },
    { code: 'AUD', name: 'Australian Dollar', rate: 97.82 },
    { code: 'CAD', name: 'Canadian Dollar', rate: 108.4 },
    { code: 'CHF', name: 'Swiss Franc', rate: 168.92 },
    { code: 'HKD', name: 'Hong Kong Dollar', rate: 19.02 },
    { code: 'SGD', name: 'Singapore Dollar', rate: 110.35 },
    { code: 'THB', name: 'Thai Baht', rate: 4.32 },
    { code: 'TWD', name: 'New Taiwan Dollar', rate: 4.71 },
];

const rateFormatter = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
const inverseFormatter = new Intl.NumberFormat('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 6 });

function nowStamp(): string {
    const now = new Date();
    const pad = (value: number) => String(value).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

export function ExchangeRatePage() {
    const [updating, setUpdating] = useState(false);
    const [autoUpdate, setAutoUpdate] = useState(false);
    const [lastUpdated, setLastUpdated] = useState('2026-12-08 09:30');

    function updateFromServer(): void {
        setUpdating(true);
        window.setTimeout(() => {
            setUpdating(false);
            setLastUpdated(nowStamp());
            showSnackbarMessage('Exchange rates updated');
        }, 1000);
    }

    function toggleAutoUpdate(checked: boolean): void {
        setAutoUpdate(checked);
        showSnackbarMessage(`Auto update has been ${checked ? 'enabled' : 'disabled'}`);
    }

    return (
        <section className="folio-panel">
            <div className="folio-panel__title">
                <span>Exchange Rates Data</span>

                <div className="ms-auto flex items-center gap-2">
                    <button
                        type="button"
                        className="folio-btn folio-btn--tonal"
                        disabled={updating}
                        onClick={updateFromServer}
                    >
                        <MdiIcon path={mdiRefresh} size={18} className={cn(updating && 'animate-spin')} />
                        {updating ? 'Updating...' : 'Update from Server'}
                    </button>
                </div>
            </div>

            <div className="data-rate-meta">
                <span className="data-rate-caption">Data source: European Central Bank</span>
                <span className="data-rate-caption">Last updated: {lastUpdated}</span>
                <span className="data-rate-caption">Base currency: {BASE_CURRENCY}</span>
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
                            <th className="data-col-num">Rate (1 unit in {BASE_CURRENCY})</th>
                            <th className="data-col-num">Inverse (1 {BASE_CURRENCY})</th>
                        </tr>
                    </thead>
                    <tbody>
                        {INITIAL_RATES.map((exchangeRate) => (
                            <tr key={exchangeRate.code}>
                                <td>
                                    <span className="folio-chip">{exchangeRate.code}</span>
                                </td>
                                <td>{exchangeRate.name}</td>
                                <td className="data-col-num">{rateFormatter.format(exchangeRate.rate)}</td>
                                <td className="data-col-num">{inverseFormatter.format(1 / exchangeRate.rate)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </section>
    );
}
