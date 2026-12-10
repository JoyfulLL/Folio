import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { MdiIcon } from '@/app/mdi-icon';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { formatMoney } from '@/shared/lib/money';
import { MobileNavbarPortal } from '@/features/mobile/mobile-navbar-portal';
import { MobileListGroup, MobileRow } from '@/features/mobile/mobile-ui';
import { NumberPadSheet } from '@/features/mobile/sheets';
import { mdiCheck } from '@mdi/js';

interface AmountFilterType {
    type: string;
    label: string;
    params: number;
}

const AMOUNT_FILTER_TYPES: AmountFilterType[] = [
    { type: '', label: 'All', params: 0 },
    { type: 'gt', label: 'Greater than', params: 1 },
    { type: 'lt', label: 'Less than', params: 1 },
    { type: 'eq', label: 'Equal to', params: 1 },
    { type: 'ne', label: 'Not equal to', params: 1 },
    { type: 'bt', label: 'Between', params: 2 },
    { type: 'nb', label: 'Not between', params: 2 },
];

function parseFilter(value: string): { type: string; amount1: number; amount2: number } {
    const parts = value.split(':');
    const type = AMOUNT_FILTER_TYPES.some((item) => item.type === parts[0]) ? parts[0] ?? '' : '';
    const definition = AMOUNT_FILTER_TYPES.find((item) => item.type === type);
    const amount1 = Number(parts[1] ?? 0);
    const amount2 = Number(parts[2] ?? 0);
    return {
        type,
        amount1: Number.isFinite(amount1) ? amount1 : 0,
        amount2: Number.isFinite(amount2) && (definition?.params ?? 0) === 2 ? amount2 : 0,
    };
}

/** Framework7-style full page for selecting a transaction amount filter. */
export function MobileAmountFilterPage() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const initial = parseFilter(searchParams.get('value') ?? '');
    const returnTo = searchParams.get('returnTo') ?? '';

    const [type, setType] = useState(initial.type);
    const [amount1, setAmount1] = useState(initial.amount1);
    const [amount2, setAmount2] = useState(initial.amount2);
    const [editingFirst, setEditingFirst] = useState(false);
    const [editingSecond, setEditingSecond] = useState(false);

    const selected = AMOUNT_FILTER_TYPES.find((item) => item.type === type) ?? AMOUNT_FILTER_TYPES[0]!;
    const amountLabel = (amount: number) => formatMoney(String(Math.round(amount * 100)));

    function confirm(): void {
        let value = type;
        if (selected.params === 1) {
            value += `:${Math.round(amount1)}`;
        } else if (selected.params === 2) {
            if (amount2 < amount1) {
                showSnackbarMessage('Incorrect amount range');
                return;
            }
            value += `:${Math.round(amount1)}:${Math.round(amount2)}`;
        }

        const params = new URLSearchParams(returnTo);
        if (value) {
            params.set('amountFilter', value);
        } else {
            params.delete('amountFilter');
        }
        const suffix = params.toString();
        navigate(`/transaction/list${suffix ? `?${suffix}` : ''}`, { replace: true });
    }

    return (
        <div className="mobile-amount-filter">
            <MobileNavbarPortal>
                <button
                    type="button"
                    className="mobile-icon-button mobile-icon-button--primary"
                    aria-label="Apply amount filter"
                    onClick={confirm}
                >
                    <MdiIcon path={mdiCheck} size={22} />
                </button>
            </MobileNavbarPortal>

            <div className="mobile-page-content">
                {selected.params > 0 && (
                    <MobileListGroup>
                        <button type="button" className="mobile-row" onClick={() => setEditingFirst(true)}>
                            <span className="mobile-row__text">
                                <span className="mobile-row__subtitle">
                                    {selected.type === 'lt' ? 'Maximum Amount' : 'Minimum Amount'}
                                </span>
                                <span className="mobile-row__title">{amountLabel(amount1)}</span>
                            </span>
                        </button>
                        {selected.params === 2 && (
                            <button type="button" className="mobile-row" onClick={() => setEditingSecond(true)}>
                                <span className="mobile-row__text">
                                    <span className="mobile-row__subtitle">Maximum Amount</span>
                                    <span className="mobile-row__title">{amountLabel(amount2)}</span>
                                </span>
                            </button>
                        )}
                    </MobileListGroup>
                )}

                <MobileListGroup title="Filter">
                    {AMOUNT_FILTER_TYPES.map((item) => (
                        <MobileRow
                            key={item.type}
                            title={item.label}
                            chevron={false}
                            onClick={() => setType(item.type)}
                            after={type === item.type ? <MdiIcon path={mdiCheck} size={19} /> : undefined}
                        />
                    ))}
                </MobileListGroup>
            </div>

            <NumberPadSheet
                show={editingFirst}
                onClose={() => setEditingFirst(false)}
                value={amount1}
                minValue={-1_000_000_000}
                maxValue={1_000_000_000}
                onConfirm={(value) => {
                    setAmount1(value);
                    setEditingFirst(false);
                }}
            />
            <NumberPadSheet
                show={editingSecond}
                onClose={() => setEditingSecond(false)}
                value={amount2}
                minValue={-1_000_000_000}
                maxValue={1_000_000_000}
                onConfirm={(value) => {
                    setAmount2(value);
                    setEditingSecond(false);
                }}
            />
        </div>
    );
}
