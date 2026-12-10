import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { MdiIcon } from '@/app/mdi-icon';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { createClientSessionId } from '@/shared/lib/id';
import {
    deleteUserCustomExchangeRate,
    getLatestExchangeRates,
    updateUserCustomExchangeRate,
    type LatestExchangeRateResponse,
} from '@/api/exchangeRates';
import { addCategory } from '@/api/categories';
import { listTagGroups } from '@/api/tags';
import type { TagGroupInfoResponse } from '@/api/tags';
import { MobileListGroup, MobileRow } from '@/features/mobile/mobile-ui';
import { ActionBar, SelectRow } from '@/features/mobile/mobile-settings-detail-pages';
import { mdiChevronRight, mdiDeleteOutline, mdiPlus } from '@mdi/js';

export function MobileExchangeRatesPage() {
    const navigate = useNavigate();
    const [data, setData] = useState<LatestExchangeRateResponse | null>(null);

    useEffect(() => {
        void getLatestExchangeRates()
            .then(setData)
            .catch((error: unknown) => showSnackbarMessage(error instanceof Error ? error.message : 'Unable to load exchange rates'));
    }, []);

    return (
        <div className="mobile-page-content mobile-settings-detail">
            <MobileListGroup title="Exchange Rates Data">
                <MobileRow title="Data Source" after={data?.dataSource ?? '-'} chevron={false} />
                <MobileRow title="Base Currency" after={data?.baseCurrency ?? '-'} chevron={false} />
                <MobileRow
                    title="Last Update"
                    after={data ? new Date(data.updateTime * 1000).toLocaleString() : '-'}
                    chevron={false}
                />
            </MobileListGroup>
            <MobileListGroup title="Rates">
                {(data?.exchangeRates ?? []).map((rate) => (
                    <MobileRow
                        key={rate.currency}
                        title={rate.currency}
                        after={rate.rate}
                        to={`/exchange_rates/update?currency=${encodeURIComponent(rate.currency)}&rate=${encodeURIComponent(rate.rate)}`}
                    />
                ))}
            </MobileListGroup>
            <button type="button" className="mobile-row" onClick={() => navigate('/exchange_rates/update')}>
                <span className="mobile-row__icon"><MdiIcon path={mdiPlus} size={22} /></span>
                <span className="mobile-row__text"><span className="mobile-row__title">Add Custom Exchange Rate</span></span>
            </button>
        </div>
    );
}

export function MobileExchangeRateUpdatePage() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const [currency, setCurrency] = useState(searchParams.get('currency') ?? '');
    const [rate, setRate] = useState(searchParams.get('rate') ?? '');

    async function save(): Promise<void> {
        if (!currency.trim() || !rate.trim() || !Number.isFinite(Number(rate))) {
            showSnackbarMessage('Enter a valid currency and rate');
            return;
        }
        try {
            await updateUserCustomExchangeRate({ currency: currency.trim().toUpperCase(), rate: rate.trim() });
            showSnackbarMessage('Custom exchange rate saved');
            navigate(-1);
        } catch (error: unknown) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Unable to save exchange rate');
        }
    }

    return (
        <div className="mobile-page-content mobile-settings-detail">
            <MobileListGroup title="Custom Exchange Rate">
                <label className="mobile-row mobile-row--input">
                    <span className="mobile-row__text"><span className="mobile-row__title">Currency</span></span>
                    <input value={currency} onChange={(event) => setCurrency(event.target.value.toUpperCase())} placeholder="CNY" />
                </label>
                <label className="mobile-row mobile-row--input">
                    <span className="mobile-row__text"><span className="mobile-row__title">Rate</span></span>
                    <input inputMode="decimal" value={rate} onChange={(event) => setRate(event.target.value)} placeholder="1.0000" />
                </label>
            </MobileListGroup>
            {searchParams.get('currency') && (
                <button
                    type="button"
                    className="mobile-row mobile-row--danger"
                    onClick={() => {
                        const value = searchParams.get('currency') ?? '';
                        void deleteUserCustomExchangeRate({ currency: value }).then(() => {
                            showSnackbarMessage('Custom exchange rate removed');
                            navigate(-1);
                        });
                    }}
                >
                    <span className="mobile-row__icon"><MdiIcon path={mdiDeleteOutline} size={22} /></span>
                    <span className="mobile-row__text"><span className="mobile-row__title">Remove Custom Rate</span></span>
                </button>
            )}
            <ActionBar onSave={() => void save()} />
        </div>
    );
}

interface LayoutWidget {
    id: string;
    type: string;
}

const WIDGET_TYPES = [
    { value: 'assetSummary', label: 'Asset Summary' },
    { value: 'monthlyExpense', label: 'Monthly Expense' },
    { value: 'recentTransactions', label: 'Recent Transactions' },
    { value: 'calendar', label: 'Transaction Calendar' },
    { value: 'categoryRanking', label: 'Category Ranking' },
    { value: 'accountBalance', label: 'Account Balance' },
];

const LAYOUT_KEY = 'folio-mobile-layout';

function readLayout(): LayoutWidget[] {
    try {
        const raw = localStorage.getItem(LAYOUT_KEY);
        if (raw) {
            const parsed = JSON.parse(raw) as LayoutWidget[];
            if (Array.isArray(parsed)) return parsed;
        }
    } catch {
        // Ignore malformed layout.
    }
    return [
        { id: 'default-asset', type: 'assetSummary' },
        { id: 'default-calendar', type: 'calendar' },
        { id: 'default-recent', type: 'recentTransactions' },
    ];
}

export function MobileOverviewLayoutEditorPage() {
    const navigate = useNavigate();
    const [widgets, setWidgets] = useState<LayoutWidget[]>(readLayout);
    const [selected, setSelected] = useState<number | null>(null);
    const [importText, setImportText] = useState('');
    const [showImport, setShowImport] = useState(false);

    function addWidget(type: string): void {
        setWidgets((current) => [...current, { id: createClientSessionId(), type }]);
    }

    function move(index: number, delta: number): void {
        const target = index + delta;
        if (target < 0 || target >= widgets.length) return;
        const next = [...widgets];
        [next[index], next[target]] = [next[target], next[index]];
        setWidgets(next);
    }

    function removeWidget(): void {
        if (selected === null) return;
        setWidgets((current) => current.filter((_, index) => index !== selected));
        setSelected(null);
    }

    return (
        <div className="mobile-page-content mobile-settings-detail">
            <MobileListGroup title="Widgets">
                {widgets.length === 0 && <MobileRow title="No widgets" chevron={false} />}
                {widgets.map((widget, index) => (
                    <div key={widget.id} className="mobile-row mobile-row--reorder">
                        <button type="button" className="mobile-widget-select" onClick={() => setSelected(index)}>
                            <span className="mobile-row__text">
                                <span className="mobile-row__title">{WIDGET_TYPES.find((item) => item.value === widget.type)?.label ?? widget.type}</span>
                                <span className="mobile-row__subtitle">{selected === index ? 'Selected' : 'Tap to select'}</span>
                            </span>
                        </button>
                        <button type="button" disabled={index === 0} onClick={() => move(index, -1)} aria-label="Move up">↑</button>
                        <button type="button" disabled={index === widgets.length - 1} onClick={() => move(index, 1)} aria-label="Move down">↓</button>
                    </div>
                ))}
            </MobileListGroup>
            <MobileListGroup title="Add Widget">
                {WIDGET_TYPES.map((item) => (
                    <button key={item.value} type="button" className="mobile-row" onClick={() => addWidget(item.value)}>
                        <span className="mobile-row__text"><span className="mobile-row__title">{item.label}</span></span>
                        <MdiIcon path={mdiPlus} size={20} className="mobile-row__chevron" />
                    </button>
                ))}
            </MobileListGroup>
            <MobileListGroup title="Layout Actions">
                <button type="button" className="mobile-row" onClick={removeWidget} disabled={selected === null}>
                    <span className="mobile-row__icon"><MdiIcon path={mdiDeleteOutline} size={22} /></span>
                    <span className="mobile-row__text"><span className="mobile-row__title">Delete Selected Widget</span></span>
                </button>
                <button type="button" className="mobile-row" onClick={() => setWidgets(readLayout())}>
                    <span className="mobile-row__text"><span className="mobile-row__title">Reset to Default</span></span>
                </button>
                <button type="button" className="mobile-row" onClick={() => setWidgets([])}>
                    <span className="mobile-row__text"><span className="mobile-row__title">Clear Layout</span></span>
                </button>
                <button type="button" className="mobile-row" onClick={() => setShowImport((current) => !current)}>
                    <span className="mobile-row__text"><span className="mobile-row__title">Import Layout</span></span>
                    <MdiIcon path={mdiChevronRight} size={18} className="mobile-row__chevron" />
                </button>
                {showImport && (
                    <div className="mobile-code-editor">
                        <textarea value={importText} onChange={(event) => setImportText(event.target.value)} placeholder="Paste layout JSON" />
                        <button
                            type="button"
                            onClick={() => {
                                try {
                                    const parsed = JSON.parse(importText) as LayoutWidget[];
                                    if (!Array.isArray(parsed)) throw new Error('Invalid layout');
                                    setWidgets(parsed);
                                    setShowImport(false);
                                    showSnackbarMessage('Layout imported');
                                } catch {
                                    showSnackbarMessage('Invalid layout JSON');
                                }
                            }}
                        >
                            Import
                        </button>
                    </div>
                )}
                <div className="mobile-code-block">{JSON.stringify(widgets, null, 2)}</div>
            </MobileListGroup>
            <ActionBar onSave={() => {
                localStorage.setItem(LAYOUT_KEY, JSON.stringify(widgets));
                navigate(-1);
                showSnackbarMessage('Home page layout saved');
            }} />
        </div>
    );
}

const PRESET_CATEGORIES: Record<string, Array<{ name: string; subCategories?: string[] }>> = {
    Expense: [
        { name: 'Food & Drink', subCategories: ['Restaurant', 'Groceries', 'Snacks'] },
        { name: 'Housing', subCategories: ['Rent', 'Utilities', 'Maintenance'] },
        { name: 'Transportation', subCategories: ['Public Transit', 'Fuel', 'Taxi'] },
        { name: 'Shopping', subCategories: ['Clothes', 'Electronics', 'Daily Necessities'] },
        { name: 'Entertainment', subCategories: ['Movies', 'Games', 'Travel'] },
    ],
    Income: [
        { name: 'Salary', subCategories: ['Regular Salary', 'Bonus'] },
        { name: 'Investment', subCategories: ['Dividend', 'Interest'] },
        { name: 'Other Income' },
    ],
    Transfer: [
        { name: 'Transfer Out' },
        { name: 'Transfer In' },
    ],
};

export function MobileCategoryPresetPage() {
    const navigate = useNavigate();
    const [locale, setLocale] = useState('en');
    const [saving, setSaving] = useState(false);

    const groups = useMemo(() => PRESET_CATEGORIES, [locale]);

    async function save(): Promise<void> {
        setSaving(true);
        try {
            for (const [typeName, categories] of Object.entries(groups)) {
                const type = typeName === 'Income' ? 1 : typeName === 'Expense' ? 2 : 3;
                for (const category of categories) {
                    const created = await addCategory({
                        name: category.name,
                        type,
                        parentId: '0',
                        icon: '',
                        iconType: 0,
                        color: '',
                        comment: '',
                        clientSessionId: createClientSessionId(),
                    });
                    for (const child of category.subCategories ?? []) {
                        await addCategory({
                            name: child,
                            type,
                            parentId: created.id,
                            icon: '',
                            iconType: 0,
                            color: '',
                            comment: '',
                            clientSessionId: createClientSessionId(),
                        });
                    }
                }
            }
            showSnackbarMessage('Default categories saved');
            navigate(-1);
        } catch (error: unknown) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Unable to save default categories');
        } finally {
            setSaving(false);
        }
    }

    return (
        <div className="mobile-page-content mobile-settings-detail">
            <MobileListGroup title="Preset Language">
                <SelectRow
                    title="Language"
                    value={locale}
                    options={[
                        { value: 'en', label: 'English' },
                        { value: 'zh_CN', label: '简体中文' },
                        { value: 'ja_JP', label: '日本語' },
                    ]}
                    onChange={setLocale}
                />
            </MobileListGroup>
            {Object.entries(groups).map(([typeName, categories]) => (
                <MobileListGroup key={typeName} title={typeName}>
                    {categories.map((category) => (
                        <MobileRow
                            key={category.name}
                            title={category.name}
                            subtitle={category.subCategories?.join(', ')}
                            chevron={false}
                        />
                    ))}
                </MobileListGroup>
            ))}
            <ActionBar onSave={() => void save()} />
            {saving && <div className="mobile-inline-loading">Saving…</div>}
        </div>
    );
}

export function MobileTagGroupListPage() {
    const navigate = useNavigate();
    const [groups, setGroups] = useState<TagGroupInfoResponse[]>([]);

    useEffect(() => {
        void listTagGroups()
            .then(setGroups)
            .catch((error: unknown) => showSnackbarMessage(error instanceof Error ? error.message : 'Unable to load tag groups'));
    }, []);

    return (
        <div className="mobile-page-content mobile-settings-detail">
            <MobileListGroup title="Tag Groups">
                {groups.length === 0 && <MobileRow title="No tag groups" chevron={false} />}
                {groups.map((group) => (
                    <MobileRow key={group.id} title={group.name} after={String(group.displayOrder)} chevron={false} />
                ))}
            </MobileListGroup>
            <ActionBar onSave={() => navigate(-1)} />
        </div>
    );
}
