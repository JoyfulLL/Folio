import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import { MdiIcon } from '@/app/mdi-icon';
import { Menu } from '@/shared/components/menu';
import { cn } from '@/shared/lib/utils';
import {
    mdiArrowRight,
    mdiBankTransfer,
    mdiBorderNoneVariant,
    mdiCheck,
    mdiChevronDown,
    mdiChevronRight,
    mdiImageOutline,
    mdiPound,
    mdiScaleBalance,
    mdiVectorArrangeBelow,
    mdiViewGridOutline,
} from '@mdi/js';
import type {
    AccountInfoResponse,
    TransactionCategoryInfoResponse,
    TransactionInfoResponse,
    TransactionTagInfoResponse,
} from '@/api/types';
import { listAccounts } from '@/api/accounts';
import { listCategories } from '@/api/categories';
import { listTagGroups, listTags, type TagGroupInfoResponse } from '@/api/tags';
import { ItemIcon, normalizeCssColor } from '@/components/base/item-icon';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { useAppPreferences } from '@/lib/app-preferences';
import { centsToNumber } from '@/shared/lib/money';
import {
    formatDayLabel,
    formatTransactionDate,
    formatTransactionTime,
    formatTransactionZone,
    formatWeekday,
    getTransactionDisplayAmount,
    getTransactionViewType,
    groupTransactionsByDay,
    TRANSACTION_TYPE_EXPENSE,
    TRANSACTION_TYPE_INCOME,
    TRANSACTION_TYPE_TRANSFER,
} from '@/features/transactions/transaction-utils';

type TimeFilter = 'all' | 'this-month' | 'this-week' | 'today';
type AmountFilterType = '' | 'gt' | 'lt' | 'eq' | 'ne' | 'bt' | 'nb';

interface AppliedAmountFilter {
    type: Exclude<AmountFilterType, ''>;
    params: number[];
}

const AMOUNT_FILTER_TYPES: Array<{ value: Exclude<AmountFilterType, ''>; label: string; paramCount: 1 | 2 }> = [
    { value: 'gt', label: 'Greater than', paramCount: 1 },
    { value: 'lt', label: 'Less than', paramCount: 1 },
    { value: 'eq', label: 'Equal to', paramCount: 1 },
    { value: 'ne', label: 'Not equal to', paramCount: 1 },
    { value: 'bt', label: 'Between', paramCount: 2 },
    { value: 'nb', label: 'Not between', paramCount: 2 },
];

function matchesAmountFilter(amount: number, filter: AppliedAmountFilter): boolean {
    const [first, second] = filter.params;

    switch (filter.type) {
        case 'gt':
            return amount > first;
        case 'lt':
            return amount < first;
        case 'eq':
            return amount === first;
        case 'ne':
            return amount !== first;
        case 'bt':
            return amount >= first && amount <= second;
        case 'nb':
            return amount < first || amount > second;
        default:
            return true;
    }
}

const TIME_FILTERS: Array<{ value: TimeFilter; label: string }> = [
    { value: 'all', label: 'All dates' },
    { value: 'this-month', label: 'This month' },
    { value: 'this-week', label: 'This week' },
    { value: 'today', label: 'Today' },
];

function inTimeFilter(date: string, filter: TimeFilter): boolean {
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    if (filter === 'all') {
        return true;
    }
    if (filter === 'this-month') {
        return date.startsWith(today.slice(0, 7));
    }
    if (filter === 'this-week') {
        const start = new Date(now);
        start.setDate(now.getDate() - ((now.getDay() + 6) % 7));
        const weekStart = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
        return date >= weekStart;
    }
    return date === today;
}

function TransactionCategoryIcon({ transaction }: { transaction: TransactionInfoResponse }) {
    if (transaction.type === TRANSACTION_TYPE_TRANSFER) {
        return (
            <span className="folio-item-icon" style={{ background: 'rgba(239, 118, 36, 0.12)', color: '#ef7624' }}>
                <MdiIcon path={mdiBankTransfer} size={20} />
            </span>
        );
    }
    if (transaction.type !== TRANSACTION_TYPE_INCOME && transaction.type !== TRANSACTION_TYPE_EXPENSE) {
        return (
            <span className="folio-item-icon" style={{ background: 'rgba(120, 120, 120, 0.12)', color: '#8a8178' }}>
                <MdiIcon path={mdiScaleBalance} size={20} />
            </span>
        );
    }
    if (!transaction.category) {
        return (
            <span className="folio-item-icon" style={{ background: 'rgba(120, 120, 120, 0.12)', color: '#8a8178' }}>
                <MdiIcon path={mdiScaleBalance} size={20} />
            </span>
        );
    }
    return (
        <ItemIcon
            type="category"
            iconType={transaction.category.iconType}
            iconId={transaction.category.icon}
            color={transaction.category.color}
            size={32}
        />
    );
}

function TransactionAmount({ transaction }: { transaction: TransactionInfoResponse }) {
    if (transaction.type === TRANSACTION_TYPE_INCOME) {
        return <span className="text-income">+{getTransactionDisplayAmount(transaction)}</span>;
    }
    if (transaction.type === TRANSACTION_TYPE_EXPENSE) {
        return <span className="text-expense">-{getTransactionDisplayAmount(transaction)}</span>;
    }
    return <span>{getTransactionDisplayAmount(transaction)}</span>;
}

const CATEGORY_TYPE_GROUPS: Array<{ type: number; label: string }> = [
    { type: 1, label: 'Income' },
    { type: 2, label: 'Expense' },
    { type: 3, label: 'Transfer' },
];

function flattenCategories(categories: TransactionCategoryInfoResponse[]): TransactionCategoryInfoResponse[] {
    return categories.flatMap((category) => [category, ...flattenCategories(category.subCategories ?? [])]);
}

function flattenAccounts(accounts: AccountInfoResponse[]): AccountInfoResponse[] {
    return accounts.flatMap((account) => [account, ...flattenAccounts(account.subAccounts ?? [])]);
}

interface FilterItemProps {
    icon?: ReactNode;
    label: string;
    selected?: boolean;
    indented?: boolean;
    trailing?: ReactNode;
    onClick?: () => void;
}

function FilterItem({ icon, label, selected, indented, trailing, onClick }: FilterItemProps) {
    return (
        <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={selected}
            className={cn(
                'folio-menu__item',
                selected && 'folio-menu__item--active',
                indented && 'folio-menu__item--indented',
            )}
            onClick={onClick}
        >
            <span className="flex w-5 shrink-0 items-center justify-center">
                {selected && <MdiIcon path={mdiCheck} size={16} />}
            </span>
            {icon && <span className="flex shrink-0 items-center">{icon}</span>}
            <span className="min-w-0 flex-1 truncate text-start">{label}</span>
            {trailing}
        </button>
    );
}

function MenuDivider() {
    return <hr className="folio-divider my-1" />;
}

interface TransactionsTableProps {
    transactions: TransactionInfoResponse[];
    displayTransactions?: TransactionInfoResponse[];
    loading?: boolean;
    categoryFilterDisabled?: boolean;
    onFilteredChange?: (transactions: TransactionInfoResponse[]) => void;
    onSelect?: (transaction: TransactionInfoResponse) => void;
}

export function TransactionsTable({
    transactions,
    displayTransactions,
    loading,
    categoryFilterDisabled,
    onFilteredChange,
    onSelect,
}: TransactionsTableProps) {
    const [preferences] = useAppPreferences();
    const showTags = preferences.showTagsInList;
    const showPictureIndicator = preferences.showPictureIndicator;
    const [timeFilter, setTimeFilter] = useState<TimeFilter>('all');
    const [appliedAmount, setAppliedAmount] = useState<AppliedAmountFilter | null>(null);
    const [amountFilterType, setAmountFilterType] = useState<AmountFilterType>('');
    const [amountValue1, setAmountValue1] = useState('');
    const [amountValue2, setAmountValue2] = useState('');
    const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
    const [selectedAccounts, setSelectedAccounts] = useState<string[]>([]);
    const [selectedTags, setSelectedTags] = useState<string[]>([]);
    const [withoutTags, setWithoutTags] = useState(false);
    const [expandedCategories, setExpandedCategories] = useState<string[]>([]);
    const [categoryOptions, setCategoryOptions] = useState<TransactionCategoryInfoResponse[]>([]);
    const [accountOptions, setAccountOptions] = useState<AccountInfoResponse[]>([]);
    const [tagOptions, setTagOptions] = useState<TransactionTagInfoResponse[]>([]);
    const [tagGroupOptions, setTagGroupOptions] = useState<TagGroupInfoResponse[]>([]);

    useEffect(() => {
        let cancelled = false;
        void Promise.all([
            listCategories(),
            listAccounts({ visibleOnly: true }),
            listTagGroups(),
            listTags(),
        ]).then(([categoryResult, accountList, tagGroups, tagList]) => {
            if (cancelled) {
                return;
            }
            setCategoryOptions(Object.values(categoryResult).flatMap((items) => flattenCategories(items ?? [])));
            setAccountOptions(flattenAccounts(accountList));
            setTagGroupOptions(tagGroups);
            setTagOptions(tagList);
        }).catch((error: unknown) => {
            if (!cancelled) {
                showSnackbarMessage(error instanceof Error ? error.message : 'Unable to load filter options');
            }
        });
        return () => {
            cancelled = true;
        };
    }, []);

    const categoryById = useMemo(
        () => new Map(categoryOptions.map((category) => [category.id, category])),
        [categoryOptions],
    );
    const accountById = useMemo(
        () => new Map(accountOptions.map((account) => [account.id, account])),
        [accountOptions],
    );

    const primaryCategories = useMemo(() => {
        const result: Array<{ type: number; label: string; categories: TransactionCategoryInfoResponse[] }> = [];
        CATEGORY_TYPE_GROUPS.forEach((group) => {
            const grouped = Object.values(
                categoryOptions
                    .filter((category) => category.type === group.type && (!category.parentId || category.parentId === '0'))
                    .reduce<Record<string, TransactionCategoryInfoResponse>>((map, category) => {
                        map[category.id] = category;
                        return map;
                    }, {}),
            );
            if (grouped.length > 0) {
                result.push({ ...group, categories: grouped });
            }
        });
        return result;
    }, [categoryOptions]);

    const visibleAccounts = useMemo(
        () => accountOptions.filter((account) => !account.hidden && !accountById.get(account.parentId)?.hidden),
        [accountOptions, accountById],
    );

    const tagGroupsWithTags = useMemo(() => {
        const knownGroupIds = new Set(tagGroupOptions.map((group) => group.id));
        const entries = tagGroupOptions
            .map((group) => ({
                group,
                tags: tagOptions.filter((tag) => tag.groupId === group.id && (!tag.hidden || selectedTags.includes(tag.id))),
            }))
            .filter((entry) => entry.tags.length > 0);
        const ungroupedTags = tagOptions.filter(
            (tag) => !knownGroupIds.has(tag.groupId) && (!tag.hidden || selectedTags.includes(tag.id)),
        );

        if (ungroupedTags.length > 0) {
            entries.unshift({
                group: { id: '0', name: 'Default', displayOrder: 0 },
                tags: ungroupedTags,
            });
        }

        return entries;
    }, [tagGroupOptions, tagOptions, selectedTags]);

    const filtered = useMemo(() => {
        return transactions.filter((transaction) => {
            if (!inTimeFilter(formatTransactionDate(transaction), timeFilter)) {
                return false;
            }
            if (appliedAmount) {
                const amount = Math.abs(centsToNumber(transaction.sourceAmount));
                if (!matchesAmountFilter(amount, appliedAmount)) {
                    return false;
                }
            }
            if (selectedCategories.length > 0) {
                const categoryIds = [transaction.categoryId, transaction.category?.parentId]
                    .filter((id): id is string => !!id);
                if (!categoryIds.some((id) => selectedCategories.includes(id))) {
                    return false;
                }
            }
            const accountIds = [transaction.sourceAccountId, transaction.destinationAccountId].filter(Boolean);
            if (selectedAccounts.length > 0 && !accountIds.some((id) => selectedAccounts.includes(id))) {
                return false;
            }
            if (withoutTags && (transaction.tagIds ?? []).length > 0) {
                return false;
            }
            if (selectedTags.length > 0 && !(transaction.tagIds ?? []).some((id) => selectedTags.includes(id))) {
                return false;
            }
            return true;
        });
    }, [transactions, timeFilter, appliedAmount, selectedCategories, selectedAccounts, selectedTags, withoutTags]);

    useEffect(() => {
        onFilteredChange?.(filtered);
    }, [filtered, onFilteredChange]);

    const groups = useMemo(() => groupTransactionsByDay(displayTransactions ?? filtered), [displayTransactions, filtered]);

    const categoryFilterLabel = selectedCategories.length === 1
        ? categoryById.get(selectedCategories[0])?.name ?? 'Category'
        : selectedCategories.length > 1
            ? `Multiple (${selectedCategories.length})`
            : 'Category';
    const accountFilterLabel = selectedAccounts.length === 1
        ? accountById.get(selectedAccounts[0])?.name ?? 'Account'
        : selectedAccounts.length > 1
            ? `Multiple (${selectedAccounts.length})`
            : 'Account';
    const amountFilterLabel = appliedAmount
        ? AMOUNT_FILTER_TYPES.find((option) => option.value === appliedAmount.type)?.label ?? 'Amount'
        : 'Amount';
    const tagFilterLabel = withoutTags
        ? 'Without Tags'
        : selectedTags.length === 1
            ? tagOptions.find((tag) => tag.id === selectedTags[0])?.name ?? 'Tags'
            : selectedTags.length > 1
                ? `Multiple (${selectedTags.length})`
                : 'Tags';

    const toggleCategory = (id: string) => {
        setSelectedCategories((current) =>
            current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
        );
    };

    const toggleAccount = (id: string) => {
        setSelectedAccounts((current) =>
            current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
        );
    };

    const toggleTag = (id: string) => {
        setWithoutTags(false);
        setSelectedTags((current) =>
            current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
        );
    };

    const toggleCategoryGroup = (id: string) => {
        setExpandedCategories((current) =>
            current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
        );
    };

    function applyAmountFilter(type: Exclude<AmountFilterType, ''>): void {
        const definition = AMOUNT_FILTER_TYPES.find((option) => option.value === type);
        const first = Number.parseFloat(amountValue1);
        const second = Number.parseFloat(amountValue2);

        if (!definition || !Number.isFinite(first) || (definition.paramCount === 2 && !Number.isFinite(second))) {
            showSnackbarMessage('Enter a valid amount');
            return;
        }

        setAppliedAmount({
            type,
            params: definition.paramCount === 2 ? [first, second] : [first],
        });
        setAmountFilterType('');
        setAmountValue1('');
        setAmountValue2('');
    }

    function categoryIcon(category: TransactionCategoryInfoResponse, size = 22) {
        return (
            <ItemIcon
                type="category"
                iconType={category.iconType}
                iconId={category.icon ?? '1'}
                color={normalizeCssColor(category.color)}
                size={size}
            />
        );
    }

    function accountIcon(account: AccountInfoResponse, size = 22) {
        return (
            <ItemIcon
                type="account"
                iconType={account.iconType}
                iconId={account.icon ?? '1'}
                color={normalizeCssColor(account.color)}
                size={size}
            />
        );
    }

    return (
        <div
            className="folio-table-wrap"
            aria-busy={loading || undefined}
            style={loading ? { opacity: 0.6, pointerEvents: 'none' } : undefined}
        >
            <table className="folio-table">
                <thead>
                    <tr>
                        <th style={{ width: '1%' }}>
                            <Menu
                                portal
                                trigger={({ toggle }) => (
                                    <button type="button" className="folio-th-btn" onClick={toggle}>
                                        Time <MdiIcon path={mdiChevronDown} size={16} />
                                    </button>
                                )}
                            >
                                {(close) =>
                                    TIME_FILTERS.map((option) => (
                                        <button
                                            key={option.value}
                                            type="button"
                                            role="menuitemradio"
                                            aria-checked={timeFilter === option.value}
                                            className={cn('folio-menu__item', timeFilter === option.value && 'folio-menu__item--active')}
                                            onClick={() => {
                                                setTimeFilter(option.value);
                                                close();
                                            }}
                                        >
                                            <span className="w-4">
                                                {timeFilter === option.value && <MdiIcon path={mdiCheck} size={16} />}
                                            </span>
                                            {option.label}
                                        </button>
                                    ))
                                }
                            </Menu>
                        </th>
                        <th style={{ width: '1%' }}>
                            {categoryFilterDisabled ? (
                                <span className="folio-th-btn opacity-60">Category</span>
                            ) : (
                                <Menu
                                    portal
                                    panelClassName="folio-filter-menu"
                                    trigger={({ toggle }) => (
                                        <button
                                            type="button"
                                            className={cn('folio-th-btn', selectedCategories.length > 0 && 'text-primary')}
                                            onClick={toggle}
                                        >
                                            {categoryFilterLabel} <MdiIcon path={mdiChevronDown} size={16} />
                                        </button>
                                    )}
                                >
                                    {(close) => (
                                        <>
                                            <FilterItem
                                                icon={<MdiIcon path={mdiViewGridOutline} size={22} />}
                                                label="All"
                                                selected={selectedCategories.length === 0}
                                                onClick={() => {
                                                    setSelectedCategories([]);
                                                    close();
                                                }}
                                            />
                                            <FilterItem
                                                icon={<MdiIcon path={mdiVectorArrangeBelow} size={22} />}
                                                label="Multiple Categories"
                                                selected={selectedCategories.length > 1}
                                                onClick={() => undefined}
                                            />
                                            {primaryCategories.map((group) => (
                                                <Fragment key={group.type}>
                                                    <MenuDivider />
                                                    <div className="px-2.5 py-1 text-body-small text-medium-emphasis">{group.label}</div>
                                                    {group.categories.map((category, categoryIndex) => {
                                                        const expanded = expandedCategories.includes(category.id);
                                                        const children = (category.subCategories ?? []).filter((child) => !child.hidden);
                                                        return (
                                                            <Fragment key={category.id}>
                                                                {categoryIndex > 0 && <MenuDivider />}
                                                                <button
                                                                    type="button"
                                                                    className="folio-menu__item"
                                                                    onClick={() => toggleCategoryGroup(category.id)}
                                                                >
                                                                    <span className="flex w-5 shrink-0 items-center justify-center" />
                                                                    {categoryIcon(category)}
                                                                    <span className="min-w-0 flex-1 truncate text-start">{category.name}</span>
                                                                    <MdiIcon
                                                                        path={expanded ? mdiChevronDown : mdiChevronRight}
                                                                        size={18}
                                                                        className="shrink-0"
                                                                    />
                                                                </button>
                                                                {expanded && (
                                                                    <>
                                                                        <MenuDivider />
                                                                        <FilterItem
                                                                            indented
                                                                            icon={<MdiIcon path={mdiViewGridOutline} size={22} />}
                                                                            label="All"
                                                                            selected={selectedCategories.includes(category.id)}
                                                                            onClick={() => toggleCategory(category.id)}
                                                                        />
                                                                        {children.map((child) => (
                                                                            <Fragment key={child.id}>
                                                                                <MenuDivider />
                                                                                <FilterItem
                                                                                    indented
                                                                                    icon={categoryIcon(child)}
                                                                                    label={child.name}
                                                                                    selected={selectedCategories.includes(child.id)}
                                                                                    onClick={() => toggleCategory(child.id)}
                                                                                />
                                                                            </Fragment>
                                                                        ))}
                                                                    </>
                                                                )}
                                                            </Fragment>
                                                        );
                                                    })}
                                                </Fragment>
                                            ))}
                                        </>
                                    )}
                                </Menu>
                            )}
                        </th>
                        <th style={{ width: '1%', textAlign: 'end' }}>
                            <Menu
                                portal
                                align="end"
                                panelClassName="folio-filter-menu"
                                trigger={({ toggle }) => (
                                    <button
                                        type="button"
                                        className={cn('folio-th-btn', appliedAmount && 'text-primary')}
                                        onClick={toggle}
                                    >
                                        {amountFilterLabel} <MdiIcon path={mdiChevronDown} size={16} />
                                    </button>
                                )}
                            >
                                {(close) => (
                                    <>
                                        <button
                                            type="button"
                                            role="menuitemradio"
                                            aria-checked={!appliedAmount}
                                            className={cn('folio-menu__item', !appliedAmount && 'folio-menu__item--active')}
                                            onClick={() => {
                                                setAppliedAmount(null);
                                                setAmountFilterType('');
                                                close();
                                            }}
                                        >
                                            <span className="w-4">{!appliedAmount && <MdiIcon path={mdiCheck} size={16} />}</span>
                                            All
                                        </button>
                                        {AMOUNT_FILTER_TYPES.map((option) => (
                                            <Fragment key={option.value}>
                                                <button
                                                    type="button"
                                                    role="menuitemradio"
                                                    aria-checked={appliedAmount?.type === option.value}
                                                    className={cn(
                                                        'folio-menu__item',
                                                        appliedAmount?.type === option.value && 'folio-menu__item--active',
                                                    )}
                                                    onClick={() => setAmountFilterType(option.value)}
                                                >
                                                    <span className="w-4">
                                                        {appliedAmount?.type === option.value && <MdiIcon path={mdiCheck} size={16} />}
                                                    </span>
                                                    {option.label}
                                                </button>
                                                {amountFilterType === option.value && (
                                                    <div className="flex items-center gap-1 px-2.5 pb-2">
                                                        <input
                                                            type="text"
                                                            inputMode="decimal"
                                                            className="folio-select"
                                                            style={{ inlineSize: '5.5rem' }}
                                                            placeholder="Amount"
                                                            value={amountValue1}
                                                            onChange={(event) => setAmountValue1(event.target.value)}
                                                        />
                                                        {option.paramCount === 2 && (
                                                            <>
                                                                <span className="text-medium-emphasis">–</span>
                                                                <input
                                                                    type="text"
                                                                    inputMode="decimal"
                                                                    className="folio-select"
                                                                    style={{ inlineSize: '5.5rem' }}
                                                                    placeholder="Amount"
                                                                    value={amountValue2}
                                                                    onChange={(event) => setAmountValue2(event.target.value)}
                                                                />
                                                            </>
                                                        )}
                                                        <button
                                                            type="button"
                                                            className="folio-btn folio-btn--tonal"
                                                            onClick={() => {
                                                                applyAmountFilter(option.value);
                                                                close();
                                                            }}
                                                        >
                                                            Apply
                                                        </button>
                                                    </div>
                                                )}
                                            </Fragment>
                                        ))}
                                    </>
                                )}
                            </Menu>
                        </th>
                        <th style={{ width: '1%' }}>
                            <Menu
                                portal
                                panelClassName="folio-filter-menu"
                                trigger={({ toggle }) => (
                                    <button type="button" className="folio-th-btn" onClick={toggle}>
                                        {accountFilterLabel} <MdiIcon path={mdiChevronDown} size={16} />
                                    </button>
                                )}
                            >
                                {(close) => (
                                    <>
                                        <FilterItem
                                            icon={<MdiIcon path={mdiViewGridOutline} size={22} />}
                                            label="All"
                                            selected={selectedAccounts.length === 0}
                                            onClick={() => {
                                                setSelectedAccounts([]);
                                                close();
                                            }}
                                        />
                                        <FilterItem
                                            icon={<MdiIcon path={mdiVectorArrangeBelow} size={22} />}
                                            label="Multiple Accounts"
                                            selected={selectedAccounts.length > 1}
                                            onClick={() => undefined}
                                        />
                                        <MenuDivider />
                                        {visibleAccounts.map((account, accountIndex) => (
                                            <Fragment key={account.id}>
                                                {accountIndex > 0 && <MenuDivider />}
                                                <FilterItem
                                                    indented={!!account.parentId && account.parentId !== '0'}
                                                    icon={accountIcon(account)}
                                                    label={account.name}
                                                    selected={selectedAccounts.includes(account.id)}
                                                    onClick={() => toggleAccount(account.id)}
                                                />
                                            </Fragment>
                                        ))}
                                    </>
                                )}
                            </Menu>
                        </th>
                        {showTags && (
                            <th style={{ width: '1%' }}>
                                <Menu
                                    portal
                                    panelClassName="folio-filter-menu"
                                    trigger={({ toggle }) => (
                                        <button
                                            type="button"
                                            className={cn(
                                                'folio-th-btn',
                                                (selectedTags.length > 0 || withoutTags) && 'text-primary',
                                            )}
                                            onClick={toggle}
                                        >
                                            {tagFilterLabel} <MdiIcon path={mdiChevronDown} size={16} />
                                        </button>
                                    )}
                                >
                                    {(close) => (
                                        <>
                                            <FilterItem
                                                icon={<MdiIcon path={mdiViewGridOutline} size={22} />}
                                                label="All"
                                                selected={selectedTags.length === 0 && !withoutTags}
                                                onClick={() => {
                                                    setSelectedTags([]);
                                                    setWithoutTags(false);
                                                    close();
                                                }}
                                            />
                                            <FilterItem
                                                icon={<MdiIcon path={mdiBorderNoneVariant} size={22} />}
                                                label="Without Tags"
                                                selected={withoutTags}
                                                onClick={() => {
                                                    setSelectedTags([]);
                                                    setWithoutTags(true);
                                                    close();
                                                }}
                                            />
                                            <FilterItem
                                                icon={<MdiIcon path={mdiVectorArrangeBelow} size={22} />}
                                                label="Multiple Tags"
                                                selected={selectedTags.length > 1}
                                                onClick={() => undefined}
                                            />
                                            {tagGroupsWithTags.map(({ group, tags }) => (
                                                <Fragment key={group.id}>
                                                    <MenuDivider />
                                                    <div className="px-2.5 py-1 text-body-small text-medium-emphasis">{group.name}</div>
                                                    {tags.map((tag, tagIndex) => (
                                                        <Fragment key={tag.id}>
                                                            {tagIndex > 0 && <MenuDivider />}
                                                            <FilterItem
                                                                icon={<MdiIcon path={mdiPound} size={20} />}
                                                                label={tag.name}
                                                                selected={selectedTags.includes(tag.id)}
                                                                onClick={() => toggleTag(tag.id)}
                                                            />
                                                        </Fragment>
                                                    ))}
                                                </Fragment>
                                            ))}
                                        </>
                                    )}
                                </Menu>
                            </th>
                        )}
                        <th>Description</th>
                    </tr>
                </thead>
                <tbody>
                    {groups.length === 0 && (
                        <tr>
                            <td colSpan={showTags ? 6 : 5} className="text-center text-medium-emphasis" style={{ padding: '40px 16px' }}>
                                No transaction data
                            </td>
                        </tr>
                    )}
                    {groups.map((group) => (
                        <DayRows
                            key={group.date}
                            date={group.date}
                            items={group.items}
                            showTags={showTags}
                            showPictureIndicator={showPictureIndicator}
                            onSelect={onSelect}
                        />
                    ))}
                </tbody>
            </table>
        </div>
    );
}

function DayRows({
    date,
    items,
    showTags,
    showPictureIndicator,
    onSelect,
}: {
    date: string;
    items: TransactionInfoResponse[];
    showTags: boolean;
    showPictureIndicator: boolean;
    onSelect?: (transaction: TransactionInfoResponse) => void;
}) {
    return (
        <>
            <tr className="folio-table__day">
                <td colSpan={showTags ? 6 : 5}>
                    <span className="me-2">{formatDayLabel(date)}</span>
                    <span className="folio-date-chip">{formatWeekday(date)}</span>
                </td>
            </tr>
            {items.map((transaction) => {
                const viewType = getTransactionViewType(transaction);
                const hasPicture = !!transaction.pictures && transaction.pictures.length > 0;

                return (
                    <tr
                        key={transaction.id}
                        className={cn('folio-table__row', onSelect && 'folio-table__row--clickable')}
                        onClick={() => onSelect?.(transaction)}
                    >
                        <td className="folio-time-cell">
                            {formatTransactionTime(transaction)}
                            <span className="folio-time-cell__zone">{formatTransactionZone(transaction)}</span>
                        </td>
                        <td className="folio-category-cell">
                            <div className="flex min-w-0 items-center gap-2.5">
                                <TransactionCategoryIcon transaction={transaction} />
                                <span className="text-truncate">
                                    {viewType === 'transfer'
                                        ? 'Transfer'
                                        : viewType === 'modify-balance'
                                          ? 'Modify Balance'
                                          : transaction.category?.name}
                                </span>
                            </div>
                        </td>
                        <td className="folio-amount-cell">
                            <TransactionAmount transaction={transaction} />
                        </td>
                        <td className="whitespace-nowrap">
                            {viewType === 'transfer' ? (
                                <span className="inline-flex items-center gap-1">
                                    <span className="text-truncate">{transaction.sourceAccount?.name}</span>
                                    <MdiIcon path={mdiArrowRight} size={14} />
                                    <span className="text-truncate">{transaction.destinationAccount?.name}</span>
                                </span>
                            ) : (
                                <span className="text-truncate">{transaction.sourceAccount?.name}</span>
                            )}
                        </td>
                        {showTags && (
                            <td>
                                <div className="flex flex-wrap gap-1">
                                    {(transaction.tags ?? []).map((tag) => (
                                        <span key={tag.id} className="folio-chip">
                                            <span>{tag.name}</span>
                                        </span>
                                    ))}
                                </div>
                            </td>
                        )}
                        <td>
                            <div className="flex items-center gap-1.5">
                                <span className="text-truncate">{transaction.comment}</span>
                                {showPictureIndicator && hasPicture && (
                                    <MdiIcon path={mdiImageOutline} size={16} className="opacity-60" />
                                )}
                            </div>
                        </td>
                    </tr>
                );
            })}
        </>
    );
}
