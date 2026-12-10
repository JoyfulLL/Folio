import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { MdiIcon } from '@/app/mdi-icon';
import { listTagGroups, listTags } from '@/api/tags';
import type { TransactionTagInfoResponse } from '@/api/types';
import { Menu } from '@/shared/components/menu';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { cn } from '@/shared/lib/utils';
import { MobileIconBadge, MobileListGroup } from '@/features/mobile/mobile-ui';
import { mdiCheck, mdiChevronRight } from '@mdi/js';

type TagState = 'default' | 'include' | 'exclude';

const INCLUDE_TYPES = [
    { value: '0', label: 'Include Any Selected Tags' },
    { value: '1', label: 'Include All Selected Tags' },
];
const EXCLUDE_TYPES = [
    { value: '2', label: 'Exclude Any Selected Tags' },
    { value: '3', label: 'Exclude All Selected Tags' },
];

const STATE_OPTIONS: Array<{ value: TagState; label: string }> = [
    { value: 'default', label: 'Default' },
    { value: 'include', label: 'Included' },
    { value: 'exclude', label: 'Excluded' },
];

function parseFilter(value: string): { states: Record<string, TagState>; includeType: string; excludeType: string } {
    const states: Record<string, TagState> = {};
    let includeType = '0';
    let excludeType = '2';
    if (!value || value === 'none') { return { states, includeType, excludeType }; }
    for (const part of value.split(';')) {
        const [type, ids] = part.split(':');
        if (!ids) { continue; }
        if (type === '0' || type === '1') { includeType = type; }
        if (type === '2' || type === '3') { excludeType = type; }
        for (const id of ids.split(',')) {
            if (id) { states[id] = type === '2' || type === '3' ? 'exclude' : 'include'; }
        }
    }
    return { states, includeType, excludeType };
}

export function MobileTagFilterPage() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const initial = useMemo(() => parseFilter(searchParams.get('tagFilter') ?? ''), [searchParams]);
    const [states, setStates] = useState<Record<string, TagState>>(initial.states);
    const [includeType, setIncludeType] = useState(initial.includeType);
    const [excludeType, setExcludeType] = useState(initial.excludeType);
    const [groups, setGroups] = useState<Array<{ id: string; name: string; tags: TransactionTagInfoResponse[] }>>([]);
    const [loading, setLoading] = useState(true);
    const returnTo = searchParams.get('returnTo') ?? '';

    useEffect(() => {
        let active = true;
        void Promise.all([listTagGroups(), listTags()]).then(([tagGroups, tags]) => {
            if (!active) { return; }
            const grouped = [
                ...tagGroups.map((group) => ({
                    id: group.id,
                    name: group.name,
                    tags: tags.filter((tag) => tag.groupId === group.id),
                })),
                { id: '0', name: 'Ungrouped', tags: tags.filter((tag) => !tag.groupId || tag.groupId === '0') },
            ].filter((group) => group.tags.length > 0);
            setGroups(grouped);
            setLoading(false);
        }).catch((error: unknown) => {
            if (active) {
                showSnackbarMessage(error instanceof Error ? error.message : 'Failed to load tags');
                setLoading(false);
            }
        });
        return () => { active = false; };
    }, []);

    function setState(id: string, state: TagState): void {
        setStates((current) => ({ ...current, [id]: state }));
    }

    function selectRow(title: string, value: string, options: Array<{ value: string; label: string }>, onChange: (value: string) => void) {
        const label = options.find((option) => option.value === value)?.label ?? options[0]?.label ?? '';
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

    function save(): void {
        const included = Object.entries(states).filter(([, state]) => state === 'include').map(([id]) => id);
        const excluded = Object.entries(states).filter(([, state]) => state === 'exclude').map(([id]) => id);
        const parts: string[] = [];
        if (included.length) { parts.push(`${includeType}:${included.join(',')}`); }
        if (excluded.length) { parts.push(`${excludeType}:${excluded.join(',')}`); }
        const filter = parts.length ? parts.join(';') : 'none';
        const target = new URLSearchParams(returnTo ? returnTo.replace(/^\?/, '') : '');
        if (filter === 'none') { target.delete('tagFilter'); }
        else { target.set('tagFilter', filter); }
        const query = target.toString();
        navigate(`/transaction/list${query ? `?${query}` : ''}`);
    }

    return (
        <div className="mobile-page-content mobile-settings-detail">
            <MobileListGroup title="Filter Mode">
                {selectRow('Include Mode', includeType, INCLUDE_TYPES, setIncludeType)}
                {selectRow('Exclude Mode', excludeType, EXCLUDE_TYPES, setExcludeType)}
            </MobileListGroup>
            {groups.map((group) => (
                <MobileListGroup key={group.id} title={group.name}>
                    {group.tags.filter((tag) => !tag.hidden || states[tag.id]).map((tag) => {
                        const state = states[tag.id] ?? 'default';
                        return (
                            <div key={tag.id} className="mobile-data-row">
                                <button
                                    type="button"
                                    className="mobile-row"
                                    onClick={() => {
                                        const current = STATE_OPTIONS.findIndex((option) => option.value === state);
                                        const next = STATE_OPTIONS[(current + 1) % STATE_OPTIONS.length]!;
                                        setState(tag.id, next.value);
                                    }}
                                >
                                    <MobileIconBadge><MdiIcon path={mdiCheck} size={15} /></MobileIconBadge>
                                    <span className="mobile-row__text"><span className="mobile-row__title">{tag.name}</span></span>
                                    <span className="mobile-row__after">{STATE_OPTIONS.find((option) => option.value === state)?.label}</span>
                                </button>
                            </div>
                        );
                    })}
                </MobileListGroup>
            ))}
            {!loading && groups.length === 0 && <div className="mobile-empty">No available tags.</div>}
            <div className="mobile-detail-actions">
                <button type="button" onClick={save}>
                    <MdiIcon path={mdiCheck} size={22} />
                    <span>Save</span>
                </button>
            </div>
        </div>
    );
}
