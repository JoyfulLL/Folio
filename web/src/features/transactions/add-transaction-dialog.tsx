import { useEffect, useRef, useState, type ReactNode } from 'react';
import { MdiIcon } from '@/app/mdi-icon';
import { Menu } from '@/shared/components/menu';
import { cn } from '@/shared/lib/utils';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { request, uploadRequest } from '@/api/client';
import type {
    AccountInfoResponse,
    TransactionCategoryInfoResponse,
    TransactionTagInfoResponse,
} from '@/api/types';
import { ItemIcon } from '@/components/base/item-icon';
import { ApiError } from '@/api/client';
import { getCurrencySymbol } from '@/shared/lib/money';
import { useTransactionsStore } from '@/stores/transactions';
import { TRANSACTION_TYPE_EXPENSE, TRANSACTION_TYPE_INCOME, TRANSACTION_TYPE_TRANSFER } from '@/features/transactions/transaction-utils';
import {
    mdiChevronDown,
    mdiClose,
    mdiImagePlusOutline,
    mdiMapMarkerOutline,
    mdiTrashCanOutline,
} from '@mdi/js';

type TransactionType = 'expense' | 'income' | 'transfer';
type SaveAction = 'close' | 'addNew' | 'keepCurrent';

const TYPE_IDS: Record<TransactionType, number> = {
    expense: TRANSACTION_TYPE_EXPENSE,
    income: TRANSACTION_TYPE_INCOME,
    transfer: TRANSACTION_TYPE_TRANSFER,
};

interface TimeZoneOption {
    label: string;
    offset: number;
}

const TIMEZONE_OPTIONS: TimeZoneOption[] = [
    { label: 'UTC+09 (Asia/Tokyo)', offset: 540 },
    { label: 'UTC+08 (Asia/Shanghai)', offset: 480 },
    { label: 'UTC+07 (Asia/Bangkok)', offset: 420 },
    { label: 'UTC+00 (UTC)', offset: 0 },
    { label: 'UTC-05 (America/New_York)', offset: -300 },
    { label: 'UTC-08 (America/Los_Angeles)', offset: -480 },
];

function nowDateString(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function nowTimeString(): string {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function getDefaultTimeZoneOption(): TimeZoneOption {
    const offset = -new Date().getTimezoneOffset();
    return TIMEZONE_OPTIONS.find((option) => option.offset === offset) ?? TIMEZONE_OPTIONS[0];
}

function roundAmount(value: string): string {
    const numeric = Number.parseFloat(value);
    if (!Number.isFinite(numeric)) {
        return '';
    }
    return numeric.toFixed(2);
}

interface FieldProps {
    label: string;
    full?: boolean;
    children: ReactNode;
}

function Field({ label, full = false, children }: FieldProps) {
    return (
        <div className={cn('folio-dialog__field', full && 'folio-dialog__field--full')}>
            <span className="folio-dialog__field-label">{label}</span>
            {children}
        </div>
    );
}

interface CategorySelectProps {
    categories: TransactionCategoryInfoResponse[];
    value: string;
    onChange: (id: string) => void;
}

function CategorySelect({ categories, value, onChange }: CategorySelectProps) {
    const selected = categories.find((category) => category.id === value);

    return (
        <Menu
            portal
            className="w-full"
            trigger={({ toggle }) => (
                <button type="button" className="folio-select folio-select--button" onClick={toggle}>
                    {selected ? (
                        <span className="flex min-w-0 items-center gap-2">
                            <ItemIcon type="category" iconType={selected.iconType} iconId={selected.icon} color={selected.color} size={24} />
                            <span className="text-truncate">{selected.name}</span>
                        </span>
                    ) : (
                        <span className="text-medium-emphasis">Category</span>
                    )}
                </button>
            )}
        >
            {(close) => (
                <>
                    {categories.map((category) => (
                        <button
                            key={category.id}
                            type="button"
                            className="folio-menu__item"
                            onClick={() => {
                                onChange(category.id);
                                close();
                            }}
                        >
                            <ItemIcon type="category" iconType={category.iconType} iconId={category.icon} color={category.color} size={24} />
                            {category.name}
                        </button>
                    ))}
                </>
            )}
        </Menu>
    );
}

export function AddTransactionDialog() {
    const show = useTransactionsStore((state) => state.showAddDialog);
    const closeDialog = useTransactionsStore((state) => state.closeAddDialog);
    const requestRefresh = useTransactionsStore((state) => state.requestRefresh);

    const [accounts, setAccounts] = useState<AccountInfoResponse[]>([]);
    const [categoryGroups, setCategoryGroups] = useState<Record<number, TransactionCategoryInfoResponse[]>>({});
    const [tags, setTags] = useState<TransactionTagInfoResponse[]>([]);

    const [type, setType] = useState<TransactionType>('expense');
    const [activeTab, setActiveTab] = useState<'basicInfo' | 'map' | 'pictures'>('basicInfo');
    const [amount, setAmount] = useState('');
    const [transferInAmount, setTransferInAmount] = useState('');
    const [categoryId, setCategoryId] = useState('');
    const [accountId, setAccountId] = useState('');
    const [toAccountId, setToAccountId] = useState('');
    const [date, setDate] = useState(nowDateString);
    const [time, setTime] = useState(nowTimeString);
    const [timeZoneLabel, setTimeZoneLabel] = useState('');
    const [geoLocation, setGeoLocation] = useState('');
    const [tagText, setTagText] = useState('');
    const [description, setDescription] = useState('');
    const [pictures, setPictures] = useState<File[]>([]);
    const [saving, setSaving] = useState(false);

    const amountInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (!show) {
            return;
        }

        document.body.style.overflow = 'hidden';
        amountInputRef.current?.focus();

        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                cancel();
            }
        };
        document.addEventListener('keydown', onKeyDown);

        return () => {
            document.body.style.overflow = '';
            document.removeEventListener('keydown', onKeyDown);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [show]);

    useEffect(() => {
        if (!show) {
            return;
        }

        let cancelled = false;

        async function loadReferences(): Promise<void> {
            try {
                const [accountList, categoryList, tagList] = await Promise.all([
                    request<AccountInfoResponse[]>('get', 'v1/accounts/list.json?visible_only=true'),
                    request<Record<number, TransactionCategoryInfoResponse[]>>('get', 'v1/transaction/categories/list.json'),
                    request<TransactionTagInfoResponse[]>('get', 'v1/transaction/tags/list.json'),
                ]);

                if (cancelled) {
                    return;
                }

                setAccounts(accountList);
                setCategoryGroups(categoryList);
                setTags(tagList);
                setAccountId(accountList[0]?.id ?? '');
                setTimeZoneLabel(getDefaultTimeZoneOption().label);
            } catch (err) {
                if (!cancelled) {
                    showSnackbarMessage(err instanceof ApiError ? err.errorMessage : 'Unable to load accounts and categories');
                }
            }
        }

        void loadReferences();
        return () => {
            cancelled = true;
        };
    }, [show]);

    const timeZoneOption = TIMEZONE_OPTIONS.find((option) => option.label === timeZoneLabel) ?? getDefaultTimeZoneOption();
    const categories = (categoryGroups[TYPE_IDS[type]] ?? []).filter((category) => !category.hidden);

    const inputInvalid =
        !amount.trim() || !Number.isFinite(Number(amount)) || Number(amount) <= 0
        || (type !== 'transfer' && !categoryId)
        || !accountId
        || (type === 'transfer' && (!toAccountId || toAccountId === accountId))
        || !date
        || saving;

    function resetForm(): void {
        setType('expense');
        setActiveTab('basicInfo');
        setAmount('');
        setTransferInAmount('');
        setCategoryId('');
        setToAccountId('');
        setDate(nowDateString());
        setTime(nowTimeString());
        setTimeZoneLabel(getDefaultTimeZoneOption().label);
        setGeoLocation('');
        setTagText('');
        setDescription('');
        setPictures([]);
    }

    function cancel(): void {
        resetForm();
        closeDialog();
    }

    function computeTimeSeconds(): number {
        const localSeconds = Math.floor(Date.parse(`${date}T${time}:00`) / 1000);
        return localSeconds - timeZoneOption.offset * 60;
    }

    function resolveTagIds(): string[] {
        const names = tagText.split(',').map((tag) => tag.trim().toLowerCase()).filter(Boolean);
        if (names.length === 0) {
            return [];
        }
        const ids: string[] = [];
        for (const tag of tags) {
            if (names.includes(tag.name.toLowerCase())) {
                ids.push(tag.id);
            }
        }
        return ids;
    }

    async function uploadPictures(): Promise<string[]> {
        const ids: string[] = [];
        const clientSessionId = crypto.randomUUID();

        for (const picture of pictures) {
            const formData = new FormData();
            formData.append('picture', picture);
            formData.append('clientSessionId', clientSessionId);
            const response = await uploadRequest<{ pictureId: string; originalUrl: string }>('v1/transaction/pictures/upload.json', formData);
            ids.push(response.pictureId);
        }

        return ids;
    }

    function validate(): string | null {
        if (!amount.trim() || !Number.isFinite(Number(amount)) || Number(amount) <= 0) {
            return 'Please input the amount';
        }
        if (type !== 'transfer' && !categoryId) {
            return 'Please select the category';
        }
        if (!accountId) {
            return 'Please select the account';
        }
        if (type === 'transfer') {
            if (!toAccountId) {
                return 'Please select the destination account';
            }
            if (toAccountId === accountId) {
                return 'The destination account must be different from the source account';
            }
        }
        if (!date) {
            return 'Please input the transaction time';
        }
        return null;
    }

    async function save(action: SaveAction): Promise<void> {
        const error = validate();
        if (error) {
            showSnackbarMessage(error);
            return;
        }

        setSaving(true);

        try {
            const sourceAmount = roundAmount(amount);
            const destinationAmount = type === 'transfer' ? roundAmount(transferInAmount || amount) : sourceAmount;

            const pictureIds = pictures.length > 0 ? await uploadPictures() : [];

            await request('post', 'v1/transactions/add.json', {
                type: TYPE_IDS[type],
                categoryId: type === 'transfer' ? '' : categoryId,
                time: computeTimeSeconds(),
                utcOffset: timeZoneOption.offset,
                sourceAccountId: accountId,
                destinationAccountId: type === 'transfer' ? toAccountId : '',
                sourceAmount,
                destinationAmount,
                hideAmount: false,
                tagIds: resolveTagIds(),
                pictureIds,
                comment: description.trim(),
                clientSessionId: crypto.randomUUID(),
            });

            showSnackbarMessage('Transaction has been added');
            requestRefresh();

            if (action === 'close') {
                cancel();
            } else {
                setTime(nowTimeString());

                if (action === 'addNew') {
                    setAmount('');
                    setTransferInAmount('');
                    setCategoryId('');
                    setTagText('');
                    setDescription('');
                    setGeoLocation('');
                    setPictures([]);
                }
            }
        } catch (err) {
            showSnackbarMessage(err instanceof ApiError ? err.errorMessage : 'Unable to add the transaction');
        } finally {
            setSaving(false);
        }
    }

    function addPicture(event: React.ChangeEvent<HTMLInputElement>): void {
        const file = event.target.files?.[0];
        if (file) {
            setPictures((current) => [...current, file]);
        }
        event.target.value = '';
    }

    function removePicture(index: number): void {
        setPictures((current) => current.filter((_, pictureIndex) => pictureIndex !== index));
    }

    if (!show) {
        return null;
    }

    return (
        <div className="folio-dialog-overlay" onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
                cancel();
            }
        }}>
            <div className="folio-dialog" role="dialog" aria-modal="true" aria-label="Add Transaction">
                <div className="folio-dialog__header">
                    <h2 className="folio-dialog__title">Add Transaction</h2>
                    <button type="button" className="icon-btn ms-auto" aria-label="Close" onClick={cancel}>
                        <MdiIcon path={mdiClose} size={22} />
                    </button>
                </div>

                <div className="folio-dialog__body">
                    <div className="folio-dialog__side">
                        <div className="folio-dialog__tabs" role="tablist" aria-label="Transaction type">
                            {([
                                { value: 'expense', label: 'Expense' },
                                { value: 'income', label: 'Income' },
                                { value: 'transfer', label: 'Transfer' },
                            ] as const).map((option) => (
                                <button
                                    key={option.value}
                                    type="button"
                                    role="tab"
                                    aria-selected={type === option.value}
                                    className={cn('folio-dialog__tab', type === option.value && 'folio-dialog__tab--active')}
                                    onClick={() => setType(option.value)}
                                >
                                    {option.label}
                                </button>
                            ))}
                        </div>

                        <hr className="folio-dialog__divider" />

                        <div className="folio-dialog__tabs" role="tablist" aria-label="Page">
                            {([
                                { value: 'basicInfo', label: 'Basic Information', disabled: false },
                                { value: 'map', label: 'Location on Map', disabled: !geoLocation },
                                { value: 'pictures', label: 'Pictures', disabled: false },
                            ] as const).map((option) => (
                                <button
                                    key={option.value}
                                    type="button"
                                    role="tab"
                                    aria-selected={activeTab === option.value}
                                    className={cn('folio-dialog__tab', activeTab === option.value && 'folio-dialog__tab--active')}
                                    disabled={option.disabled}
                                    onClick={() => setActiveTab(option.value)}
                                >
                                    {option.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="folio-dialog__content">
                        {activeTab === 'basicInfo' && (
                            <div className="folio-dialog__fields">
                                <Field label="Amount">
                                    <label
                                        className={cn(
                                            'folio-field folio-amount-input',
                                            type === 'expense' && 'folio-amount-input--expense',
                                            type === 'income' && 'folio-amount-input--income',
                                            type === 'transfer' && 'folio-amount-input--transfer',
                                        )}
                                    >
                                        <span className="folio-amount-input__currency">{getCurrencySymbol()}</span>
                                        <input
                                            ref={amountInputRef}
                                            type="text"
                                            inputMode="decimal"
                                            placeholder="Amount"
                                            value={amount}
                                            onChange={(event) => setAmount(event.target.value.replace(/[^\d.]/g, ''))}
                                        />
                                    </label>
                                </Field>

                                {type === 'transfer' && (
                                    <Field label="Transfer In Amount">
                                        <label className={cn('folio-field folio-amount-input folio-amount-input--transfer')}>
                                            <span className="folio-amount-input__currency">{getCurrencySymbol()}</span>
                                            <input
                                                type="text"
                                                inputMode="decimal"
                                                placeholder="Transfer In Amount"
                                                value={transferInAmount}
                                                onChange={(event) => setTransferInAmount(event.target.value.replace(/[^\d.]/g, ''))}
                                            />
                                        </label>
                                    </Field>
                                )}

                                {type !== 'transfer' && (
                                    <Field label="Category" full>
                                        <CategorySelect categories={categories} value={categoryId} onChange={setCategoryId} />
                                    </Field>
                                )}

                                <Field label={type === 'transfer' ? 'Source Account' : 'Account'}>
                                    <select
                                        className="folio-select"
                                        value={accountId}
                                        onChange={(event) => setAccountId(event.target.value)}
                                    >
                                        <option value="">Account</option>
                                        {accounts.map((account) => (
                                            <option key={account.id} value={account.id}>
                                                {account.name}
                                            </option>
                                        ))}
                                    </select>
                                </Field>

                                {type === 'transfer' && (
                                    <Field label="Destination Account">
                                        <select
                                            className="folio-select"
                                            value={toAccountId}
                                            onChange={(event) => setToAccountId(event.target.value)}
                                        >
                                            <option value="">Destination Account</option>
                                            {accounts.filter((account) => account.id !== accountId).map((account) => (
                                                <option key={account.id} value={account.id}>
                                                    {account.name}
                                                </option>
                                            ))}
                                        </select>
                                    </Field>
                                )}

                                <Field label="Transaction Time">
                                    <div className="flex gap-2">
                                        <input type="date" className="folio-input" value={date} onChange={(event) => setDate(event.target.value)} />
                                        <input type="time" className="folio-input" value={time} onChange={(event) => setTime(event.target.value)} />
                                    </div>
                                </Field>

                                <Field label="Transaction Timezone">
                                    <select
                                        className="folio-select"
                                        value={timeZoneLabel}
                                        onChange={(event) => setTimeZoneLabel(event.target.value)}
                                    >
                                        {TIMEZONE_OPTIONS.map((option) => (
                                            <option key={option.label} value={option.label}>
                                                {option.label}
                                            </option>
                                        ))}
                                    </select>
                                </Field>

                                <Field label="Geographic Location" full>
                                    <input
                                        type="text"
                                        className="folio-input"
                                        placeholder="Geographic Location (optional)"
                                        value={geoLocation}
                                        onChange={(event) => setGeoLocation(event.target.value)}
                                    />
                                </Field>

                                <Field label="Tags" full>
                                    <input
                                        type="text"
                                        className="folio-input"
                                        placeholder="Add tags separated by commas"
                                        value={tagText}
                                        onChange={(event) => setTagText(event.target.value)}
                                    />
                                </Field>

                                <Field label="Description" full>
                                    <textarea
                                        className="folio-textarea"
                                        rows={3}
                                        placeholder="Your transaction description (optional)"
                                        value={description}
                                        onChange={(event) => setDescription(event.target.value)}
                                    />
                                </Field>
                            </div>
                        )}

                        {activeTab === 'map' && (
                            <div className="folio-dialog__map-placeholder">
                                <MdiIcon path={mdiMapMarkerOutline} size={32} />
                                <span className="text-body-medium">{geoLocation ? `(${geoLocation})` : 'No geographic location'}</span>
                                <span className="text-body-small text-medium-emphasis">Map view is not available in this build</span>
                            </div>
                        )}

                        {activeTab === 'pictures' && (
                            <div className="transaction-pictures">
                                {pictures.map((picture, index) => (
                                    <div key={`${picture.name}-${index}`} className="transaction-picture">
                                        <img src={URL.createObjectURL(picture)} alt="" />
                                        <button
                                            type="button"
                                            className="transaction-picture__remove"
                                            aria-label="Remove Picture"
                                            onClick={() => removePicture(index)}
                                        >
                                            <MdiIcon path={mdiTrashCanOutline} size={18} />
                                        </button>
                                    </div>
                                ))}
                                <label className="transaction-picture transaction-picture--add">
                                    <MdiIcon path={mdiImagePlusOutline} size={40} />
                                    <input type="file" accept="image/*" className="hidden" onChange={addPicture} />
                                </label>
                            </div>
                        )}
                    </div>
                </div>

                <div className="folio-dialog__footer">
                    <div className="folio-btn-group">
                        <button
                            type="button"
                            className="folio-btn folio-btn--primary"
                            disabled={inputInvalid}
                            title={inputInvalid ? 'Please fill in the required fields' : undefined}
                            onClick={() => void save('close')}
                        >
                            {saving ? 'Saving…' : 'Save'}
                        </button>
                        <Menu
                            align="end"
                            trigger={({ toggle }) => (
                                <button
                                    type="button"
                                    className="folio-btn folio-btn--primary folio-btn--split"
                                    aria-label="More"
                                    disabled={inputInvalid}
                                    onClick={toggle}
                                >
                                    <MdiIcon path={mdiChevronDown} size={18} />
                                </button>
                            )}
                        >
                            {(close) => (
                                <>
                                    <button type="button" className="folio-menu__item" onClick={() => { close(); void save('addNew'); }}>
                                        Save and Add New
                                    </button>
                                    <button type="button" className="folio-menu__item" onClick={() => { close(); void save('keepCurrent'); }}>
                                        Save and Keep Current Data
                                    </button>
                                </>
                            )}
                        </Menu>
                    </div>
                    <button type="button" className="folio-btn folio-btn--tonal" onClick={cancel}>
                        Cancel
                    </button>
                </div>
            </div>
        </div>
    );
}
