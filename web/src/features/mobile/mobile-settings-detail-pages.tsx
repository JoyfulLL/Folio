import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { MdiIcon } from '@/app/mdi-icon';
import { listTokens, revokeAllTokens, revokeToken } from '@/api/tokens';
import { listAccounts } from '@/api/accounts';
import { listCategories } from '@/api/categories';
import { listTagGroups, listTags } from '@/api/tags';
import type { AccountInfoResponse, TransactionCategoryInfoResponse, TransactionTagInfoResponse } from '@/api/types';
import { AccountCategory } from '@/core/account';
import { CategoryType } from '@/core/category';
import { DateRange, DateRangeScene } from '@/core/datetime';
import { ChartDataType, ChartSortingType, CategoricalChartType, StatisticsAnalysisType } from '@/core/statistics';
import { KeywordMatchMode } from '@/core/text';
import { TimezoneTypeForStatistics } from '@/core/timezone';
import { TransactionTagFilterType } from '@/core/transaction';
import { DEFAULT_TAG_GROUP_ID } from '@/consts/tag';
import { getApplicationSettings, updateApplicationSettingsSubValue } from '@/lib/settings';
import { TransactionTagFilter } from '@/models/transaction';
import { useStatisticsFilterStore } from '@/stores/statistics-filter';
import { Menu } from '@/shared/components/menu';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { cn } from '@/shared/lib/utils';
import { parseSessionInfo } from '@/lib/session';
import { SessionDeviceType, type SessionInfo } from '@/models/token';
import { MobileIconBadge, MobileListGroup, MobileRow, MobileSkeletonList } from '@/features/mobile/mobile-ui';
import { MobileNavbarPortal, useMobileNavbarTitle } from '@/features/mobile/mobile-navbar-portal';
import {
    mdiCellphone,
    mdiCheck,
    mdiChevronRight,
    mdiConsole,
    mdiInformationOutline,
    mdiLaptop,
    mdiMinus,
    mdiMonitor,
    mdiTablet,
} from '@mdi/js';

import { useAppPreferences, type AppPreferences } from '@/lib/app-preferences';

export type MobileSettingsValues = AppPreferences;

export function useMobileSettings(): [MobileSettingsValues, (patch: Partial<MobileSettingsValues>) => void] {
    return useAppPreferences();
}

export interface SelectOption {
    value: string;
    label: string;
}

export interface SelectRowProps {
    title: string;
    value: string;
    options: SelectOption[];
    onChange: (value: string) => void;
    /** Framework7 list-item-with-header-and-title layout: label above value. */
    stacked?: boolean;
}

export function SelectRow({ title, value, options, onChange, stacked = false }: SelectRowProps) {
    const label = options.find((option) => option.value === value)?.label ?? options[0]?.label ?? '';
    return (
        <Menu
            portal
            className="w-full"
            align="end"
            panelClassName="mobile-action-panel"
            trigger={({ toggle }) => (
                <button type="button" className={cn('mobile-row', stacked && 'mobile-row--stacked')} onClick={toggle}>
                    <span className="mobile-row__text">
                        <span className={stacked ? 'mobile-row__header' : 'mobile-row__title'}>{title}</span>
                        {stacked && <span className="mobile-row__value">{label}</span>}
                    </span>
                    {!stacked && <span className="mobile-row__after">{label}</span>}
                    <MdiIcon path={mdiChevronRight} size={18} className="mobile-row__chevron" />
                </button>
            )}
        >
            {(close) => options.map((option) => (
                <button
                    key={option.value}
                    type="button"
                    className={cn('folio-menu__item', option.value === value && 'folio-menu__item--active')}
                    onClick={() => { onChange(option.value); close(); }}
                >
                    <span className="flex w-5 shrink-0 justify-center">
                        {option.value === value && <MdiIcon path={mdiCheck} size={16} />}
                    </span>
                    {option.label}
                </button>
            ))}
        </Menu>
    );
}

export function ToggleRow({ title, checked, onChange }: { title: string; checked: boolean; onChange: (value: boolean) => void }) {
    return (
        <label className="mobile-row mobile-row--toggle">
            <span className="mobile-row__text"><span className="mobile-row__title">{title}</span></span>
            <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
        </label>
    );
}

export function ActionBar({ onSave, label = 'Save' }: { onSave: () => void; label?: string }) {
    return (
        <div className="mobile-detail-actions">
            <button type="button" onClick={onSave}>
                <MdiIcon path={mdiCheck} size={22} />
                <span>{label}</span>
            </button>
        </div>
    );
}

export function MobileTextSizeSettingsPage() {
    const [values, update] = useMobileSettings();
    const labels = ['Very Small', 'Small', 'Normal', 'Large', 'Very Large'];
    return (
        <div className="mobile-page-content mobile-settings-detail">
            <MobileListGroup title="Preview">
                <div className="mobile-text-preview">
                    <strong>Transaction Category</strong>
                    <span>+123.45</span>
                    <small>Description · Account Name</small>
                </div>
            </MobileListGroup>
            <MobileListGroup title="Text Size">
                <div className="mobile-range-row">
                    <span className="mobile-range-row__small">A</span>
                    <input
                        type="range"
                        min={0}
                        max={4}
                        step={1}
                        value={values.fontSize}
                        aria-label="Text size"
                        onChange={(event) => update({ fontSize: Number(event.target.value) })}
                    />
                    <span className="mobile-range-row__large">A</span>
                </div>
                <div className="mobile-range-row__label">{labels[values.fontSize] ?? 'Normal'}</div>
            </MobileListGroup>
            <ActionBar onSave={() => showSnackbarMessage('Text size saved')} />
        </div>
    );
}

const COLOR_SCHEMES: SelectOption[] = [
    { value: 'default', label: 'Default' },
    { value: 'colorful', label: 'Colorful' },
    { value: 'monochrome', label: 'Monochrome' },
];

function dateRangeOptions(scene: DateRangeScene): SelectOption[] {
    return DateRange.values()
        .filter((range) => range.isAvailableForScene(scene)
            && !range.isBillingCycle
            && !range.isLastReconciledTimeRange
            && range.type !== DateRange.Custom.type)
        .map((range) => ({ value: String(range.type), label: range.name }));
}

function filterDisplayContent(exclude: Record<string, boolean>, allIds: string[] | null): string {
    if (!allIds) {
        return '…';
    }
    const excludedCount = allIds.filter((id) => exclude[id]).length;
    if (excludedCount === 0) {
        return 'All';
    }
    return excludedCount === allIds.length ? 'None' : 'Partial';
}

export function MobileStatisticsSettingsPage() {
    const [statistics, setStatistics] = useState(() => getApplicationSettings().statistics);
    const [accountIds, setAccountIds] = useState<string[] | null>(null);
    const [categoryIds, setCategoryIds] = useState<string[] | null>(null);

    useEffect(() => {
        let active = true;
        void listAccounts({ visibleOnly: false })
            .then((result) => { if (active) { setAccountIds(result.map((item) => item.id)); } })
            .catch(() => undefined);
        void listCategories()
            .then((result) => {
                if (active) {
                    setCategoryIds(Object.values(result).flatMap((items) => items.flatMap((item) => [item.id, ...(item.subCategories ?? []).map((sub) => sub.id)])));
                }
            })
            .catch(() => undefined);
        return () => { active = false; };
    }, []);

    function updateStat<K extends keyof typeof statistics>(key: K, value: (typeof statistics)[K]): void {
        setStatistics((current) => ({ ...current, [key]: value }));
        updateApplicationSettingsSubValue('statistics', key, value);
    }

    return (
        <div className="mobile-page-content mobile-settings-detail">
            <MobileListGroup title="Common Settings">
                <SelectRow
                    title="Default Chart Data Type"
                    value={String(statistics.defaultChartDataType)}
                    options={ChartDataType.values(StatisticsAnalysisType.CategoricalAnalysis).map((type) => ({ value: String(type.type), label: type.name }))}
                    onChange={(value) => updateStat('defaultChartDataType', Number(value))}
                />
                <SelectRow
                    title="Timezone Used for Date Range"
                    value={String(statistics.defaultTimezoneType)}
                    options={[TimezoneTypeForStatistics.ApplicationTimezone, TimezoneTypeForStatistics.TransactionTimezone].map((type) => ({ value: String(type.type), label: type.name }))}
                    onChange={(value) => updateStat('defaultTimezoneType', Number(value))}
                />
                <SelectRow
                    title="Default Keyword Search Matching Mode"
                    value={String(statistics.defaultKeywordMatchMode)}
                    options={KeywordMatchMode.values().map((mode) => ({ value: String(mode.type), label: mode.name }))}
                    onChange={(value) => updateStat('defaultKeywordMatchMode', Number(value))}
                />
                <MobileRow
                    title="Default Account Filter"
                    to="/settings/filter/account?type=statisticsDefault"
                    after={filterDisplayContent(statistics.defaultAccountFilter, accountIds)}
                />
                <MobileRow
                    title="Default Transaction Category Filter"
                    to="/settings/filter/category?type=statisticsDefault"
                    after={filterDisplayContent(statistics.defaultTransactionCategoryFilter, categoryIds)}
                />
                <SelectRow
                    title="Default Sort Order"
                    value={String(statistics.defaultSortingType)}
                    options={ChartSortingType.values().map((type) => ({ value: String(type.type), label: type.name }))}
                    onChange={(value) => updateStat('defaultSortingType', Number(value))}
                />
            </MobileListGroup>
            <MobileListGroup title="Categorical Analysis Settings">
                <SelectRow
                    title="Default Chart Type"
                    value={String(statistics.defaultCategoricalChartType)}
                    options={CategoricalChartType.values(false).map((type) => ({ value: String(type.type), label: type.name }))}
                    onChange={(value) => updateStat('defaultCategoricalChartType', Number(value))}
                />
                <SelectRow
                    title="Default Date Range"
                    value={String(statistics.defaultCategoricalChartDataRangeType)}
                    options={dateRangeOptions(DateRangeScene.Normal)}
                    onChange={(value) => updateStat('defaultCategoricalChartDataRangeType', Number(value))}
                />
            </MobileListGroup>
            <MobileListGroup title="Trend Analysis Settings">
                <SelectRow
                    title="Default Date Range"
                    value={String(statistics.defaultTrendChartDataRangeType)}
                    options={dateRangeOptions(DateRangeScene.TrendAnalysis)}
                    onChange={(value) => updateStat('defaultTrendChartDataRangeType', Number(value))}
                />
            </MobileListGroup>
            <MobileListGroup title="Asset Trends Settings">
                <SelectRow
                    title="Default Date Range"
                    value={String(statistics.defaultAssetTrendsChartDataRangeType)}
                    options={dateRangeOptions(DateRangeScene.AssetTrends)}
                    onChange={(value) => updateStat('defaultAssetTrendsChartDataRangeType', Number(value))}
                />
            </MobileListGroup>
        </div>
    );
}

export function MobileChartColorSettingsPage() {
    const [values, update] = useMobileSettings();
    return (
        <div className="mobile-page-content mobile-settings-detail">
            <MobileListGroup title="Chart Color Scheme">
                <SelectRow title="Color Scheme" value={values.colorScheme} options={COLOR_SCHEMES} onChange={(colorScheme) => update({ colorScheme })} />
            </MobileListGroup>
            <ActionBar onSave={() => showSnackbarMessage('Chart color scheme saved')} />
        </div>
    );
}

interface FilterItem {
    id: string;
    name: string;
    color?: string;
}

function FilterSelectionGroup({
    title,
    items,
    selectedIds,
    onToggle,
}: {
    title: string;
    items: FilterItem[];
    selectedIds: string[];
    onToggle: (id: string) => void;
}) {
    const [expanded, setExpanded] = useState(true);
    return (
        <MobileListGroup title={title}>
            <button type="button" className="mobile-row" onClick={() => setExpanded((current) => !current)}>
                <span className="mobile-row__text">
                    <span className="mobile-row__title">All / Multiple</span>
                    <span className="mobile-row__subtitle">{selectedIds.length ? `${selectedIds.length} selected` : 'Default'}</span>
                </span>
                <MdiIcon path={mdiChevronRight} size={18} className={cn('mobile-row__chevron', expanded && 'mobile-row__chevron--down')} />
            </button>
            {expanded && items.map((item) => (
                <button
                    key={item.id}
                    type="button"
                    className="mobile-row"
                    onClick={() => onToggle(item.id)}
                >
                    {item.color && <MobileIconBadge color={item.color}><MdiIcon path={mdiCheck} size={14} /></MobileIconBadge>}
                    <span className="mobile-row__text"><span className="mobile-row__title">{item.name}</span></span>
                    {selectedIds.includes(item.id) && <MdiIcon path={mdiCheck} size={18} className="mobile-row__check" />}
                </button>
            ))}
        </MobileListGroup>
    );
}

const CATEGORY_TYPE_NAMES: Record<number, string> = {
    [CategoryType.Income]: 'Income',
    [CategoryType.Expense]: 'Expense',
    [CategoryType.Transfer]: 'Transfer',
};

const TAG_FILTER_STATE_DEFAULT = 0;
const TAG_FILTER_STATE_INCLUDE = 1;
const TAG_FILTER_STATE_EXCLUDE = 2;

interface TagGroupFilterTypes {
    includeType: number;
    excludeType: number;
}

function FilterCheckRow({ title, checked, indeterminate = false, onToggle }: {
    title: string;
    checked: boolean;
    indeterminate?: boolean;
    onToggle: () => void;
}) {
    return (
        <button type="button" className="mobile-row" onClick={onToggle}>
            <span className="mobile-row__text"><span className="mobile-row__title">{title}</span></span>
            {indeterminate
                ? <MdiIcon path={mdiMinus} size={18} className="mobile-row__check" />
                : checked ? <MdiIcon path={mdiCheck} size={18} className="mobile-row__check" /> : null}
        </button>
    );
}

function TagFilterStateRow({ title, state, onChange }: {
    title: string;
    state: number;
    onChange: (state: number) => void;
}) {
    const label = state === TAG_FILTER_STATE_INCLUDE ? 'Included' : state === TAG_FILTER_STATE_EXCLUDE ? 'Excluded' : 'Default';
    const options = [
        { state: TAG_FILTER_STATE_INCLUDE, label: 'Included' },
        { state: TAG_FILTER_STATE_DEFAULT, label: 'Default' },
        { state: TAG_FILTER_STATE_EXCLUDE, label: 'Excluded' },
    ];

    return (
        <Menu
            portal
            align="end"
            panelClassName="mobile-action-panel"
            trigger={({ toggle }) => (
                <button type="button" className="mobile-row" onClick={toggle}>
                    <span className="mobile-row__text"><span className="mobile-row__title">{title}</span></span>
                    <span className="mobile-row__after">{label}</span>
                    <MdiIcon path={mdiChevronRight} size={18} className="mobile-row__chevron" />
                </button>
            )}
        >
            {(close) => options.map((option) => (
                <button
                    key={option.state}
                    type="button"
                    className={cn('folio-menu__item', state === option.state && 'folio-menu__item--active')}
                    onClick={() => { onChange(option.state); close(); }}
                >
                    <span className="flex w-5 shrink-0 justify-center">
                        {state === option.state && <MdiIcon path={mdiCheck} size={16} />}
                    </span>
                    {option.label}
                </button>
            ))}
        </Menu>
    );
}

export function MobileFilterSettingsPage() {
    const location = useLocation();
    const navigate = useNavigate();
    const kind = location.pathname.split('/').filter(Boolean).pop() ?? 'account';
    const filterType = new URLSearchParams(location.search).get('type') ?? '';
    const isStatisticsDefault = filterType === 'statisticsDefault';
    const isStatisticsCurrent = filterType === 'statisticsCurrent';
    const isStatisticsFilter = isStatisticsDefault || isStatisticsCurrent;
    const isAccountKind = kind.includes('account');
    const isCategoryKind = kind.includes('category');

    const [values, update] = useMobileSettings();
    const updateStatisticsFilter = useStatisticsFilterStore((state) => state.update);

    const [loading, setLoading] = useState(true);
    const [accounts, setAccounts] = useState<AccountInfoResponse[]>([]);
    const [categories, setCategories] = useState<TransactionCategoryInfoResponse[]>([]);
    const [tags, setTags] = useState<TransactionTagInfoResponse[]>([]);
    const [tagGroupNames, setTagGroupNames] = useState<Record<string, string>>({});
    const [excludedAccountIds, setExcludedAccountIds] = useState<Record<string, boolean>>(() => {
        if (isStatisticsDefault) {
            return { ...getApplicationSettings().statistics.defaultAccountFilter };
        }
        if (isStatisticsCurrent) {
            return { ...useStatisticsFilterStore.getState().filterAccountIds };
        }
        return {};
    });
    const [excludedCategoryIds, setExcludedCategoryIds] = useState<Record<string, boolean>>(() => {
        if (isStatisticsDefault) {
            return { ...getApplicationSettings().statistics.defaultTransactionCategoryFilter };
        }
        if (isStatisticsCurrent) {
            return { ...useStatisticsFilterStore.getState().filterCategoryIds };
        }
        return {};
    });
    const [tagStates, setTagStates] = useState<Record<string, number>>(() => {
        const ret: Record<string, number> = {};
        if (isStatisticsCurrent) {
            for (const filter of TransactionTagFilter.parse(useStatisticsFilterStore.getState().tagFilter)) {
                const state = filter.type === TransactionTagFilterType.HasAny || filter.type === TransactionTagFilterType.HasAll
                    ? TAG_FILTER_STATE_INCLUDE
                    : TAG_FILTER_STATE_EXCLUDE;
                for (const tagId of filter.tagIds) {
                    ret[tagId] = state;
                }
            }
        }
        return ret;
    });
    const [tagGroupTypes, setTagGroupTypes] = useState<Record<string, TagGroupFilterTypes>>({});

    useEffect(() => {
        let active = true;
        setLoading(true);

        const load = isAccountKind
            ? listAccounts({ visibleOnly: true }).then((result) => { if (active) { setAccounts(result); } })
            : isCategoryKind
                ? listCategories().then((result) => {
                    if (active) {
                        setCategories(Object.values(result).flatMap((items) => items.flatMap((item) => [item, ...(item.subCategories ?? [])])));
                    }
                })
                : Promise.all([listTags(), listTagGroups()]).then(([result, groups]) => {
                    if (active) {
                        setTags(result);
                        const names: Record<string, string> = {};
                        for (const group of groups) {
                            names[group.id] = group.name;
                        }
                        setTagGroupNames(names);
                    }
                });

        void load.catch(() => undefined).finally(() => { if (active) { setLoading(false); } });
        return () => { active = false; };
    }, [kind, isAccountKind, isCategoryKind]);

    useEffect(() => {
        if (!isStatisticsCurrent || kind.includes('account') || kind.includes('category') || tags.length === 0) {
            return;
        }

        const tagGroupByTagId = new Map(tags.map((tag) => [tag.id, tag.groupId]));
        const types: Record<string, TagGroupFilterTypes> = {};

        for (const filter of TransactionTagFilter.parse(useStatisticsFilterStore.getState().tagFilter)) {
            const isInclude = filter.type === TransactionTagFilterType.HasAny || filter.type === TransactionTagFilterType.HasAll;
            for (const tagId of filter.tagIds) {
                const groupId = tagGroupByTagId.get(tagId);
                if (groupId === undefined) {
                    continue;
                }
                const groupTypes = types[groupId] ?? {
                    includeType: TransactionTagFilterType.HasAny.type,
                    excludeType: TransactionTagFilterType.NotHasAny.type,
                };
                if (isInclude) {
                    groupTypes.includeType = filter.type.type;
                } else {
                    groupTypes.excludeType = filter.type.type;
                }
                types[groupId] = groupTypes;
            }
        }

        setTagGroupTypes(types);
    }, [kind, isStatisticsCurrent, tags]);

    const field = useMemo(() => {
        if (kind.includes('account')) { return 'defaultAccountIds' as const; }
        if (kind.includes('category')) { return 'defaultCategoryIds' as const; }
        return 'defaultTagIds' as const;
    }, [kind]);

    const legacyItems: FilterItem[] = field === 'defaultAccountIds'
        ? accounts
        : field === 'defaultCategoryIds'
            ? categories
            : tags;

    function toggleLegacy(id: string): void {
        const current = values[field];
        update({ [field]: current.includes(id) ? current.filter((item) => item !== id) : [...current, id] });
    }

    function toggleAccount(account: AccountInfoResponse): void {
        const subAccountIds = (account.subAccounts ?? []).map((sub) => sub.id);
        const ids = [account.id, ...subAccountIds];
        const allIncluded = ids.every((id) => !excludedAccountIds[id]);
        setExcludedAccountIds((current) => {
            const next = { ...current };
            for (const id of ids) {
                next[id] = allIncluded;
            }
            return next;
        });
    }

    function toggleSubAccount(accountId: string, checked: boolean): void {
        setExcludedAccountIds((current) => ({ ...current, [accountId]: !checked }));
    }

    function toggleCategory(category: TransactionCategoryInfoResponse): void {
        const subCategoryIds = (category.subCategories ?? []).map((sub) => sub.id);
        const ids = [category.id, ...subCategoryIds];
        const allIncluded = ids.every((id) => !excludedCategoryIds[id]);
        setExcludedCategoryIds((current) => {
            const next = { ...current };
            for (const id of ids) {
                next[id] = allIncluded;
            }
            return next;
        });
    }

    function toggleSubCategory(categoryId: string, checked: boolean): void {
        setExcludedCategoryIds((current) => ({ ...current, [categoryId]: !checked }));
    }

    function buildTagFilter(): string {
        const filters: TransactionTagFilter[] = [];
        const includeIdsByGroup = new Map<string, string[]>();
        const excludeIdsByGroup = new Map<string, string[]>();

        for (const tag of tags) {
            const state = tagStates[tag.id] ?? TAG_FILTER_STATE_DEFAULT;
            if (state === TAG_FILTER_STATE_DEFAULT) {
                continue;
            }
            const target = state === TAG_FILTER_STATE_INCLUDE ? includeIdsByGroup : excludeIdsByGroup;
            const ids = target.get(tag.groupId) ?? [];
            ids.push(tag.id);
            target.set(tag.groupId, ids);
        }

        for (const [groupId, tagIds] of includeIdsByGroup) {
            const type = TransactionTagFilterType.parse(tagGroupTypes[groupId]?.includeType ?? TransactionTagFilterType.HasAny.type) ?? TransactionTagFilterType.HasAny;
            filters.push(TransactionTagFilter.create(tagIds, type));
        }

        for (const [groupId, tagIds] of excludeIdsByGroup) {
            const type = TransactionTagFilterType.parse(tagGroupTypes[groupId]?.excludeType ?? TransactionTagFilterType.NotHasAny.type) ?? TransactionTagFilterType.NotHasAny;
            filters.push(TransactionTagFilter.create(tagIds, type));
        }

        return TransactionTagFilter.toTextualTagFilters(filters);
    }

    function save(): void {
        if (!isStatisticsFilter) {
            showSnackbarMessage('Filter settings saved');
            navigate(-1);
            return;
        }

        if (isAccountKind) {
            const loadedIds = accounts.flatMap((account) => [account.id, ...(account.subAccounts ?? []).map((sub) => sub.id)]);
            const excluded: Record<string, boolean> = {};
            for (const id of loadedIds) {
                if (excludedAccountIds[id]) {
                    excluded[id] = true;
                }
            }
            if (isStatisticsDefault) {
                updateApplicationSettingsSubValue('statistics', 'defaultAccountFilter', excluded);
            } else {
                updateStatisticsFilter({ filterAccountIds: excluded });
            }
        } else if (isCategoryKind) {
            const loadedIds = categories.map((category) => category.id);
            const excluded: Record<string, boolean> = {};
            for (const id of loadedIds) {
                if (excludedCategoryIds[id]) {
                    excluded[id] = true;
                }
            }
            if (isStatisticsDefault) {
                updateApplicationSettingsSubValue('statistics', 'defaultTransactionCategoryFilter', excluded);
            } else {
                updateStatisticsFilter({ filterCategoryIds: excluded });
            }
        } else if (isStatisticsCurrent) {
            updateStatisticsFilter({ tagFilter: buildTagFilter() });
        }

        navigate(-1);
    }

    const title = isAccountKind
        ? (isStatisticsDefault ? 'Default Account Filter' : 'Filter Accounts')
        : isCategoryKind
            ? (isStatisticsDefault ? 'Default Transaction Category Filter' : 'Filter Transaction Categories')
            : 'Filter Transaction Tags';
    useMobileNavbarTitle(title);

    const accountSections = useMemo(() => {
        const sections = new Map<number, { key: string; title: string; rows: ReactNode[] }>();

        for (const account of accounts) {
            const categoryInfo = AccountCategory.valueOf(account.category);
            const key = account.category;
            if (!sections.has(key)) {
                sections.set(key, { key: String(key), title: categoryInfo?.name ?? 'Account', rows: [] });
            }
            const section = sections.get(key);
            if (!section) {
                continue;
            }

            const subAccounts = account.subAccounts ?? [];
            const groupChecked = !excludedAccountIds[account.id]
                && (subAccounts.length === 0 || subAccounts.every((sub) => !excludedAccountIds[sub.id]));
            const groupPartiallyChecked = !groupChecked && (!excludedAccountIds[account.id]
                || subAccounts.some((sub) => !excludedAccountIds[sub.id]));

            section.rows.push(
                <FilterCheckRow
                    key={account.id}
                    title={account.name}
                    checked={groupChecked}
                    indeterminate={groupPartiallyChecked}
                    onToggle={() => toggleAccount(account)}
                />,
            );

            for (const sub of subAccounts) {
                section.rows.push(
                    <FilterCheckRow
                        key={sub.id}
                        title={sub.name}
                        checked={!excludedAccountIds[sub.id]}
                        onToggle={() => toggleSubAccount(sub.id, !excludedAccountIds[sub.id])}
                    />,
                );
            }
        }

        return [...sections.values()];
    }, [accounts, excludedAccountIds]);

    const categorySections = useMemo(() => {
        const sections = new Map<number, { key: string; title: string; rows: ReactNode[] }>();

        for (const category of categories) {
            if (category.parentId !== '0') {
                continue;
            }
            const key = category.type;
            if (!sections.has(key)) {
                sections.set(key, { key: String(key), title: CATEGORY_TYPE_NAMES[key] ?? 'Category', rows: [] });
            }
            const section = sections.get(key);
            if (!section) {
                continue;
            }

            const subCategories = category.subCategories ?? [];
            const groupChecked = !excludedCategoryIds[category.id]
                && (subCategories.length === 0 || subCategories.every((sub) => !excludedCategoryIds[sub.id]));
            const groupPartiallyChecked = !groupChecked && (!excludedCategoryIds[category.id]
                || subCategories.some((sub) => !excludedCategoryIds[sub.id]));

            section.rows.push(
                <FilterCheckRow
                    key={category.id}
                    title={category.name}
                    checked={groupChecked}
                    indeterminate={groupPartiallyChecked}
                    onToggle={() => toggleCategory(category)}
                />,
            );

            for (const sub of subCategories) {
                section.rows.push(
                    <FilterCheckRow
                        key={sub.id}
                        title={sub.name}
                        checked={!excludedCategoryIds[sub.id]}
                        onToggle={() => toggleSubCategory(sub.id, !excludedCategoryIds[sub.id])}
                    />,
                );
            }
        }

        return [...sections.values()];
    }, [categories, excludedCategoryIds]);

    const tagSections = useMemo(() => {
        const sections = new Map<string, { key: string; title: string; rows: ReactNode[] }>();

        for (const tag of tags) {
            if (tag.hidden) {
                continue;
            }
            const groupId = tag.groupId;
            if (!sections.has(groupId)) {
                sections.set(groupId, {
                    key: groupId,
                    title: tagGroupNames[groupId] ?? (groupId === DEFAULT_TAG_GROUP_ID ? 'Default Group' : 'Tags'),
                    rows: [],
                });
            }
            const section = sections.get(groupId);
            if (!section) {
                continue;
            }

            section.rows.push(
                <TagFilterStateRow
                    key={tag.id}
                    title={tag.name}
                    state={tagStates[tag.id] ?? TAG_FILTER_STATE_DEFAULT}
                    onChange={(state) => setTagStates((current) => ({ ...current, [tag.id]: state }))}
                />,
            );
        }

        const ret: Array<{ key: string; title: string; rows: ReactNode[] }> = [];

        for (const section of sections.values()) {
            const groupTags = tags.filter((tag) => !tag.hidden && tag.groupId === section.key);
            const includedCount = groupTags.filter((tag) => tagStates[tag.id] === TAG_FILTER_STATE_INCLUDE).length;
            const excludedCount = groupTags.filter((tag) => tagStates[tag.id] === TAG_FILTER_STATE_EXCLUDE).length;
            const types = tagGroupTypes[section.key] ?? {
                includeType: TransactionTagFilterType.HasAny.type,
                excludeType: TransactionTagFilterType.NotHasAny.type,
            };
            const rows: ReactNode[] = [];

            if (includedCount > 1) {
                rows.push(
                    <SelectRow
                        key={`${section.key}-include-type`}
                        title="Include Type"
                        value={String(types.includeType)}
                        options={[TransactionTagFilterType.HasAny, TransactionTagFilterType.HasAll].map((type) => ({ value: String(type.type), label: type.name }))}
                        onChange={(value) => setTagGroupTypes((current) => ({
                            ...current,
                            [section.key]: { ...types, includeType: Number(value) },
                        }))}
                    />,
                );
            }

            if (excludedCount > 1) {
                rows.push(
                    <SelectRow
                        key={`${section.key}-exclude-type`}
                        title="Exclude Type"
                        value={String(types.excludeType)}
                        options={[TransactionTagFilterType.NotHasAny, TransactionTagFilterType.NotHasAll].map((type) => ({ value: String(type.type), label: type.name }))}
                        onChange={(value) => setTagGroupTypes((current) => ({
                            ...current,
                            [section.key]: { ...types, excludeType: Number(value) },
                        }))}
                    />
                );
            }

            ret.push({ key: section.key, title: section.title, rows: [...rows, ...section.rows] });
        }

        return ret;
    }, [tags, tagGroupNames, tagStates, tagGroupTypes]);

    const applyText = isStatisticsDefault ? 'Save' : 'Apply';

    return (
        <div className="mobile-page-content mobile-settings-detail">
            {loading && <MobileSkeletonList rows={6} compact />}

            {!loading && isStatisticsFilter && isAccountKind && accountSections.length === 0 && (
                <div className="mobile-card-note">No available account</div>
            )}
            {!loading && isStatisticsFilter && isAccountKind && accountSections.map((section) => (
                <MobileListGroup key={section.key} title={section.title}>{section.rows}</MobileListGroup>
            ))}

            {!loading && isStatisticsFilter && isCategoryKind && categorySections.length === 0 && (
                <div className="mobile-card-note">No available transaction category</div>
            )}
            {!loading && isStatisticsFilter && isCategoryKind && categorySections.map((section) => (
                <MobileListGroup key={section.key} title={section.title}>{section.rows}</MobileListGroup>
            ))}

            {!loading && isStatisticsFilter && !isAccountKind && !isCategoryKind && tagSections.length === 0 && (
                <div className="mobile-card-note">No available tag</div>
            )}
            {!loading && isStatisticsFilter && !isAccountKind && !isCategoryKind && tagSections.map((section) => (
                <MobileListGroup key={section.key} title={section.title}>{section.rows}</MobileListGroup>
            ))}

            {!loading && !isStatisticsFilter && (
                <FilterSelectionGroup title={title} items={legacyItems} selectedIds={values[field]} onToggle={toggleLegacy} />
            )}

            {!loading && <ActionBar label={applyText} onSave={save} />}
        </div>
    );
}

export function MobileAboutPage() {
    return (
        <div className="mobile-page-content mobile-settings-detail">
            <MobileListGroup title="Folio">
                <div className="mobile-about">
                    <MdiIcon path={mdiInformationOutline} size={40} />
                    <strong>Folio</strong>
                    <span>Personal finance, in your hands.</span>
                </div>
            </MobileListGroup>
            <MobileListGroup>
                <MobileRow title="Sessions" to="/user/sessions" />
                <MobileRow title="Data Management" to="/user/data/management" />
                <MobileRow title="Two-Factor Authentication" to="/user/2fa" />
            </MobileListGroup>
        </div>
    );
}

function sessionIconPath(session: SessionInfo): string {
    switch (session.deviceType) {
        case SessionDeviceType.Phone:
        case SessionDeviceType.Wearable:
            return mdiCellphone;
        case SessionDeviceType.Tablet:
            return mdiTablet;
        case SessionDeviceType.TV:
            return mdiMonitor;
        case SessionDeviceType.Api:
        case SessionDeviceType.MCP:
            return mdiConsole;
        default:
            return mdiLaptop;
    }
}

function formatLastSeen(lastSeen: number): string {
    if (!lastSeen) {
        return '-';
    }

    return new Date(lastSeen * 1000).toLocaleString();
}

type SessionConfirm = { kind: 'one'; session: SessionInfo } | { kind: 'all' };

export function MobileSessionsPage() {
    const [sessions, setSessions] = useState<SessionInfo[]>([]);
    const [loading, setLoading] = useState(true);
    const [confirm, setConfirm] = useState<SessionConfirm | null>(null);

    async function load(): Promise<void> {
        setLoading(true);
        try {
            const tokens = await listTokens();
            setSessions(tokens.map(parseSessionInfo));
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        void load();
    }, []);

    async function confirmRevoke(): Promise<void> {
        if (!confirm) {
            return;
        }

        try {
            if (confirm.kind === 'one') {
                await revokeToken(confirm.session.tokenId);
                setSessions((current) => current.filter((item) => item.tokenId !== confirm.session.tokenId));
                showSnackbarMessage('Session logged out');
            } else {
                await revokeAllTokens();
                setSessions((current) => current.filter((item) => item.isCurrent));
                showSnackbarMessage('All other sessions logged out');
            }
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Failed to log out session');
        } finally {
            setConfirm(null);
        }
    }

    return (
        <div className="mobile-page-content mobile-settings-detail">
            <MobileNavbarPortal>
                <button
                    type="button"
                    className="mobile-nav-text-button"
                    disabled={loading || sessions.length < 2}
                    onClick={() => setConfirm({ kind: 'all' })}
                >
                    Logout All
                </button>
            </MobileNavbarPortal>

            {loading && <div className="mobile-card-note">Loading sessions…</div>}

            <MobileListGroup title="Device & Sessions">
                {sessions.map((session) => (
                    <div key={session.tokenId}>
                        <MobileRow
                            icon={<MdiIcon path={sessionIconPath(session)} size={22} />}
                            title={session.deviceName}
                            subtitle={session.deviceInfo}
                            after={formatLastSeen(session.lastSeen)}
                            chevron={false}
                        />
                        {!session.isCurrent && (
                            <button
                                type="button"
                                className="mobile-row mobile-row--danger"
                                onClick={() => setConfirm({ kind: 'one', session })}
                            >
                                <span className="mobile-row__text"><span className="mobile-row__title">Log Out</span></span>
                            </button>
                        )}
                    </div>
                ))}
                {!loading && sessions.length === 0 && <div className="mobile-card-note">No sessions found.</div>}
            </MobileListGroup>

            {confirm && (
                <div className="mobile-confirm" role="dialog" aria-modal="true">
                    <div className="mobile-confirm__box">
                        <strong>{confirm.kind === 'all' ? 'Logout All Other Sessions?' : 'Log Out This Session?'}</strong>
                        <p>
                            {confirm.kind === 'all'
                                ? 'Are you sure you want to logout all other sessions?'
                                : 'Are you sure you want to logout from this session?'}
                        </p>
                        <div className="mobile-confirm__actions">
                            <button type="button" onClick={() => setConfirm(null)}>Cancel</button>
                            <button type="button" className="mobile-confirm__danger" onClick={() => void confirmRevoke()}>
                                Log Out
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export function MobileSettingsDetailPage({ children }: { children?: ReactNode }) {
    return <div className="mobile-page-content mobile-settings-detail">{children}</div>;
}
