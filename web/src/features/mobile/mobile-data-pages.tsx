import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { MdiIcon } from '@/app/mdi-icon';
import {
    addCategory,
    deleteCategory,
    hideCategory,
    listCategories,
    modifyCategory,
} from '@/api/categories';
import {
    addTag,
    deleteTag,
    hideTag,
    listTagGroups,
    listTags,
    modifyTag,
} from '@/api/tags';
import {
    TEMPLATE_TYPE_NORMAL,
    TEMPLATE_TYPE_SCHEDULE,
    deleteTemplate,
    hideTemplate,
    listTemplates,
    moveTemplates,
} from '@/api/templates';
import { listAccounts } from '@/api/accounts';
import type {
    AccountInfoResponse,
    TransactionCategoryInfoResponse,
    TransactionTagInfoResponse,
    TransactionTemplateInfoResponse,
} from '@/api/types';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { Menu } from '@/shared/components/menu';
import { createClientSessionId } from '@/shared/lib/id';
import { cn } from '@/shared/lib/utils';
import { formatMoney } from '@/shared/lib/money';
import { MobileIconBadge, MobileListGroup, MobileSegmented, MobileSkeletonList } from '@/features/mobile/mobile-ui';
import { MobileNavbarPortal } from '@/features/mobile/mobile-navbar-portal';
import { AddTransactionDialog } from '@/features/transactions/add-transaction-dialog';
import {
    mdiCheck,
    mdiClockTimeNineOutline,
    mdiClose,
    mdiDeleteOutline,
    mdiDotsVertical,
    mdiDrag,
    mdiEyeOffOutline,
    mdiEyeOutline,
    mdiFileDocumentOutline,
    mdiPlus,
} from '@mdi/js';

function PageActions({ onSave, saving, showDelete, onDelete }: {
    onSave: () => void;
    saving: boolean;
    showDelete?: boolean;
    onDelete?: () => void;
}) {
    return (
        <div className="mobile-detail-actions">
            {showDelete && (
                <button type="button" className="mobile-detail-actions__danger" onClick={onDelete}>
                    <MdiIcon path={mdiDeleteOutline} size={20} />
                    <span>Delete</span>
                </button>
            )}
            <button type="button" disabled={saving} onClick={onSave}>
                <MdiIcon path={mdiCheck} size={22} />
                <span>{saving ? 'Saving…' : 'Save'}</span>
            </button>
        </div>
    );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
    return (
        <label className="mobile-form-field">
            <span>{label}</span>
            {children}
        </label>
    );
}

function errorText(error: unknown, fallback: string): string {
    return error instanceof Error ? error.message : fallback;
}

type CategoryType = 'income' | 'expense' | 'transfer';
const CATEGORY_TYPE_IDS: Record<CategoryType, number> = { income: 1, expense: 2, transfer: 3 };

export function MobileCategoriesPage() {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [groups, setGroups] = useState<Record<string, TransactionCategoryInfoResponse[]>>({});
    const [showHidden, setShowHidden] = useState(false);

    useEffect(() => {
        let active = true;
        void listCategories().then((result) => {
            if (active) { setGroups(result); setLoading(false); }
        }).catch((error: unknown) => {
            if (active) { showSnackbarMessage(errorText(error, 'Failed to load categories')); setLoading(false); }
        });
        return () => { active = false; };
    }, []);

    async function toggleHidden(category: TransactionCategoryInfoResponse): Promise<void> {
        try {
            await hideCategory({ id: category.id, hidden: !category.hidden });
            setGroups(await listCategories());
        } catch (error) {
            showSnackbarMessage(errorText(error, 'Failed to update category'));
        }
    }

    if (loading) { return <div className="mobile-page-content"><MobileSkeletonList rows={8} /></div>; }

    return (
        <div className="mobile-page-content mobile-settings-detail">
            <div className="mobile-list-actions">
                <button type="button" onClick={() => navigate('/category/add')}>
                    <MdiIcon path={mdiPlus} size={18} /><span>Add Category</span>
                </button>
                <button type="button" onClick={() => setShowHidden((current) => !current)}>
                    {showHidden ? 'Hide Hidden' : 'Show Hidden'}
                </button>
            </div>
            {Object.entries(groups).map(([type, categories]) => (
                <MobileListGroup key={type} title={type === '1' ? 'Income' : 'Expense'}>
                    {categories.map((category) => (
                        <div key={category.id} className="mobile-data-row">
                            <button
                                type="button"
                                className="mobile-row"
                                onClick={() => navigate(`/category/edit?id=${encodeURIComponent(category.id)}&type=${category.type}`)}
                            >
                                <MobileIconBadge color={category.color}><MdiIcon path={mdiCheck} size={16} /></MobileIconBadge>
                                <span className="mobile-row__text">
                                    <span className="mobile-row__title">{category.name}</span>
                                    {category.comment && <span className="mobile-row__subtitle">{category.comment}</span>}
                                </span>
                                {category.hidden && showHidden && <span className="mobile-data-row__badge">Hidden</span>}
                            </button>
                            <button
                                type="button"
                                className="mobile-data-row__action"
                                aria-label={category.hidden ? 'Show category' : 'Hide category'}
                                onClick={() => void toggleHidden(category)}
                            >
                                <MdiIcon path={mdiEyeOffOutline} size={18} />
                            </button>
                        </div>
                    ))}
                </MobileListGroup>
            ))}
        </div>
    );
}

export function MobileCategoryEditPage() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const id = searchParams.get('id');
    const [name, setName] = useState('');
    const [type, setType] = useState<CategoryType>('expense');
    const [color, setColor] = useState('4f8fbf');
    const [comment, setComment] = useState('');
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (!id) { return; }
        let active = true;
        void listCategories().then((result) => {
            if (!active) { return; }
            const found = Object.values(result).flat().find((item) => item.id === id);
            if (found) {
                setName(found.name);
                setType(found.type === 1 ? 'income' : 'expense');
                setColor(found.color);
                setComment(found.comment);
            }
        }).catch(() => undefined);
        return () => { active = false; };
    }, [id]);

    async function save(): Promise<void> {
        if (!name.trim()) { showSnackbarMessage('Please enter a category name'); return; }
        setSaving(true);
        try {
            const payload = {
                name: name.trim(),
                type: CATEGORY_TYPE_IDS[type],
                parentId: '0',
                icon: 'default',
                iconType: 0,
                color: color.replace('#', ''),
                comment,
                clientSessionId: createClientSessionId(),
            };
            if (id) {
                const existing = Object.values(await listCategories()).flat().find((item) => item.id === id);
                await modifyCategory({ ...payload, id, hidden: existing?.hidden ?? false });
            } else {
                await addCategory(payload);
            }
            showSnackbarMessage(id ? 'Category has been updated' : 'Category has been added');
            navigate('/category/list');
        } catch (error) {
            showSnackbarMessage(errorText(error, 'Failed to save category'));
        } finally {
            setSaving(false);
        }
    }

    async function remove(): Promise<void> {
        if (!id) { return; }
        setSaving(true);
        try {
            await deleteCategory(id);
            showSnackbarMessage('Category has been deleted');
            navigate('/category/list');
        } catch (error) {
            showSnackbarMessage(errorText(error, 'Failed to delete category'));
        } finally {
            setSaving(false);
        }
    }

    return (
        <div className="mobile-page-content mobile-settings-detail">
            <MobileListGroup title="Category">
                <Field label="Type">
                    <MobileSegmented
                        options={[{ value: 'expense', label: 'Expense' }, { value: 'income', label: 'Income' }]}
                        value={type}
                        onChange={setType}
                    />
                </Field>
                <Field label="Name"><input value={name} onChange={(event) => setName(event.target.value)} /></Field>
                <Field label="Color"><input type="color" value={`#${color.replace('#', '')}`} onChange={(event) => setColor(event.target.value)} /></Field>
                <Field label="Comment"><input value={comment} onChange={(event) => setComment(event.target.value)} /></Field>
            </MobileListGroup>
            <PageActions onSave={() => void save()} saving={saving} showDelete={!!id} onDelete={() => void remove()} />
        </div>
    );
}

export function MobileTagsPage() {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [groups, setGroups] = useState<Array<{ id: string; name: string; tags: TransactionTagInfoResponse[] }>>([]);

    useEffect(() => {
        let active = true;
        void Promise.all([listTagGroups(), listTags()]).then(([tagGroups, tags]) => {
            if (!active) { return; }
            setGroups([
                ...tagGroups.map((group) => ({
                    id: group.id,
                    name: group.name,
                    tags: tags.filter((tag) => tag.groupId === group.id),
                })),
                { id: '0', name: 'Ungrouped', tags: tags.filter((tag) => !tag.groupId || tag.groupId === '0') },
            ].filter((group) => group.tags.length > 0));
            setLoading(false);
        }).catch(() => { if (active) { setLoading(false); } });
        return () => { active = false; };
    }, []);

    async function toggleHidden(tag: TransactionTagInfoResponse): Promise<void> {
        try {
            await hideTag({ id: tag.id, hidden: !tag.hidden });
            setGroups((current) => current.map((group) => ({
                ...group,
                tags: group.tags.map((item) => item.id === tag.id ? { ...item, hidden: !item.hidden } : item),
            })));
        } catch (error) {
            showSnackbarMessage(errorText(error, 'Failed to update tag'));
        }
    }

    if (loading) { return <div className="mobile-page-content"><MobileSkeletonList rows={6} /></div>; }

    return (
        <div className="mobile-page-content mobile-settings-detail">
            <div className="mobile-list-actions">
                <button type="button" onClick={() => navigate('/tag/add')}>
                    <MdiIcon path={mdiPlus} size={18} /><span>Add Tag</span>
                </button>
            </div>
            {groups.map((group) => (
                <MobileListGroup key={group.id} title={group.name}>
                    {group.tags.map((tag) => (
                        <div key={tag.id} className="mobile-data-row">
                            <button type="button" className="mobile-row" onClick={() => navigate(`/tag/edit?id=${encodeURIComponent(tag.id)}`)}>
                                <MobileIconBadge><MdiIcon path={mdiCheck} size={15} /></MobileIconBadge>
                                <span className="mobile-row__text"><span className="mobile-row__title">{tag.name}</span></span>
                                {tag.hidden && <span className="mobile-data-row__badge">Hidden</span>}
                            </button>
                            <button type="button" className="mobile-data-row__action" aria-label="Toggle visibility" onClick={() => void toggleHidden(tag)}>
                                <MdiIcon path={mdiEyeOffOutline} size={18} />
                            </button>
                        </div>
                    ))}
                </MobileListGroup>
            ))}
        </div>
    );
}

export function MobileTagEditPage() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const id = searchParams.get('id');
    const [name, setName] = useState('');
    const [groupId, setGroupId] = useState('0');
    const [groups, setGroups] = useState<Array<{ id: string; name: string }>>([]);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        let active = true;
        void listTagGroups().then((result) => { if (active) { setGroups(result); } }).catch(() => undefined);
        if (id) {
            void listTags().then((result) => {
                if (active) {
                    const found = result.find((tag) => tag.id === id);
                    if (found) { setName(found.name); setGroupId(found.groupId); }
                }
            }).catch(() => undefined);
        }
        return () => { active = false; };
    }, [id]);

    async function save(): Promise<void> {
        if (!name.trim()) { showSnackbarMessage('Please enter a tag name'); return; }
        setSaving(true);
        try {
            if (id) { await modifyTag({ id, groupId, name: name.trim() }); }
            else { await addTag({ groupId, name: name.trim() }); }
            showSnackbarMessage(id ? 'Tag has been updated' : 'Tag has been added');
            navigate('/tag/list');
        } catch (error) {
            showSnackbarMessage(errorText(error, 'Failed to save tag'));
        } finally {
            setSaving(false);
        }
    }

    async function remove(): Promise<void> {
        if (!id) { return; }
        setSaving(true);
        try {
            await deleteTag(id);
            showSnackbarMessage('Tag has been deleted');
            navigate('/tag/list');
        } catch (error) {
            showSnackbarMessage(errorText(error, 'Failed to delete tag'));
        } finally {
            setSaving(false);
        }
    }

    return (
        <div className="mobile-page-content mobile-settings-detail">
            <MobileListGroup title="Tag">
                <Field label="Name"><input value={name} onChange={(event) => setName(event.target.value)} /></Field>
                <Field label="Group">
                    <select value={groupId} onChange={(event) => setGroupId(event.target.value)}>
                        <option value="0">Ungrouped</option>
                        {groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
                    </select>
                </Field>
            </MobileListGroup>
            <PageActions onSave={() => void save()} saving={saving} showDelete={!!id} onDelete={() => void remove()} />
        </div>
    );
}

const SWIPE_ACTION_WIDTH = 148;

interface TemplateRowProps {
    template: TransactionTemplateInfoResponse;
    icon: string;
    sortable: boolean;
    index: number;
    dragging: boolean;
    onEdit: () => void;
    onDelete: () => void;
    onToggleHidden: () => void;
    onLongPress: () => void;
    onSortPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
}

function TemplateRow({
    template,
    icon,
    sortable,
    index,
    dragging,
    onEdit,
    onDelete,
    onToggleHidden,
    onLongPress,
    onSortPointerDown,
}: TemplateRowProps) {
    const [offset, setOffset] = useState(0);
    const [swiping, setSwiping] = useState(false);
    const gestureRef = useRef<{ startX: number; startY: number; base: number; horizontal: boolean } | null>(null);
    const longPressTimer = useRef<number | null>(null);
    const longPressed = useRef(false);

    useEffect(() => () => {
        if (longPressTimer.current !== null) {
            window.clearTimeout(longPressTimer.current);
        }
    }, []);

    function cancelLongPress(): void {
        if (longPressTimer.current !== null) {
            window.clearTimeout(longPressTimer.current);
            longPressTimer.current = null;
        }
    }

    function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>): void {
        if (event.pointerType === 'mouse' && event.button !== 0) {
            return;
        }
        gestureRef.current = { startX: event.clientX, startY: event.clientY, base: offset, horizontal: false };
        if (sortable) {
            onSortPointerDown(event);
            return;
        }
        longPressed.current = false;
        cancelLongPress();
        longPressTimer.current = window.setTimeout(() => {
            longPressTimer.current = null;
            longPressed.current = true;
            setOffset(0);
            onLongPress();
        }, 550);
    }

    function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>): void {
        const gesture = gestureRef.current;
        if (!gesture || sortable) {
            return;
        }
        const dx = event.clientX - gesture.startX;
        const dy = event.clientY - gesture.startY;
        if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
            cancelLongPress();
        }
        if (!gesture.horizontal && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
            gesture.horizontal = true;
            setSwiping(true);
        }
        if (gesture.horizontal) {
            setOffset(Math.min(0, Math.max(-SWIPE_ACTION_WIDTH, gesture.base + dx)));
        }
    }

    function handlePointerUp(): void {
        cancelLongPress();
        const gesture = gestureRef.current;
        gestureRef.current = null;
        setSwiping(false);
        if (!gesture || sortable || !gesture.horizontal) {
            return;
        }
        setOffset(offset < -SWIPE_ACTION_WIDTH / 2 ? -SWIPE_ACTION_WIDTH : 0);
    }

    function handleTap(): void {
        if (longPressed.current) {
            longPressed.current = false;
            return;
        }
        if (sortable) {
            return;
        }
        if (offset !== 0) {
            setOffset(0);
            return;
        }
        onEdit();
    }

    const closeSwipe = () => setOffset(0);

    return (
        <div
            className={cn(
                'mobile-swipe-row',
                offset !== 0 && 'mobile-swipe-row--open',
                dragging && 'mobile-swipe-row--dragging',
                sortable && 'mobile-swipe-row--sortable',
            )}
            data-template-id={template.id}
            data-template-index={index}
        >
            <div className="mobile-swipe-row__actions" aria-hidden={offset === 0}>
                <button type="button" className="mobile-swipe-action mobile-swipe-action--edit" onClick={() => { closeSwipe(); onEdit(); }}>
                    Edit
                </button>
                <button type="button" className="mobile-swipe-action mobile-swipe-action--delete" aria-label="Delete" onClick={() => { closeSwipe(); onDelete(); }}>
                    <MdiIcon path={mdiDeleteOutline} size={20} />
                </button>
            </div>
            <div
                className="mobile-swipe-row__content"
                role="button"
                tabIndex={0}
                style={{ transform: `translateX(${offset}px)`, transition: swiping ? 'none' : undefined }}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onClick={handleTap}
                onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        onEdit();
                    }
                }}
            >
                <div className="mobile-row">
                    <MobileIconBadge>
                        <MdiIcon path={icon} size={15} />
                    </MobileIconBadge>
                    <span className="mobile-row__text">
                        <span className="mobile-row__title">{template.name}</span>
                        <span className="mobile-row__subtitle">{formatMoney(template.sourceAmount)}</span>
                    </span>
                    {template.hidden && <span className="mobile-data-row__badge">Hidden</span>}
                    {sortable && (
                        <span className="mobile-swipe-row__drag">
                            <MdiIcon path={mdiDrag} size={20} />
                        </span>
                    )}
                    {sortable && (
                        <button
                            type="button"
                            className="mobile-data-row__action"
                            aria-label={template.hidden ? 'Show template' : 'Hide template'}
                            onClick={(event) => { event.stopPropagation(); onToggleHidden(); }}
                        >
                            <MdiIcon path={template.hidden ? mdiEyeOutline : mdiEyeOffOutline} size={18} />
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}

export function MobileTemplatesPage({ schedule = false }: { schedule?: boolean }) {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [templates, setTemplates] = useState<TransactionTemplateInfoResponse[]>([]);
    const [showHidden, setShowHidden] = useState(false);
    const [sortable, setSortable] = useState(false);
    const [savingOrder, setSavingOrder] = useState(false);
    const [draggingId, setDraggingId] = useState<string | null>(null);
    const dragIdRef = useRef<string | null>(null);
    const templateType = schedule ? TEMPLATE_TYPE_SCHEDULE : TEMPLATE_TYPE_NORMAL;
    const basePath = schedule ? '/schedule' : '/template';
    const rowIcon = schedule ? mdiClockTimeNineOutline : mdiFileDocumentOutline;

    useEffect(() => {
        let active = true;
        void listTemplates(templateType).then((result) => {
            if (active) { setTemplates(result); setLoading(false); }
        }).catch(() => { if (active) { setLoading(false); } });
        return () => { active = false; };
    }, [templateType]);

    async function reload(): Promise<void> {
        try {
            setTemplates(await listTemplates(templateType));
        } catch (error) {
            showSnackbarMessage(errorText(error, 'Failed to load templates'));
        }
    }

    async function toggleHidden(template: TransactionTemplateInfoResponse): Promise<void> {
        try {
            await hideTemplate({ id: template.id, hidden: !template.hidden });
            await reload();
        } catch (error) {
            showSnackbarMessage(errorText(error, 'Failed to update template'));
        }
    }

    async function removeTemplate(template: TransactionTemplateInfoResponse): Promise<void> {
        if (!window.confirm('Are you sure you want to delete this template?')) {
            return;
        }
        try {
            await deleteTemplate(template.id);
            showSnackbarMessage(schedule ? 'Scheduled transaction has been deleted' : 'Template has been deleted');
            await reload();
        } catch (error) {
            showSnackbarMessage(errorText(error, 'Failed to delete template'));
        }
    }

    function editTemplate(template: TransactionTemplateInfoResponse): void {
        navigate(`${basePath}/edit?id=${encodeURIComponent(template.id)}&templateType=${template.templateType}`);
    }

    function enterSortMode(): void {
        setSortable(true);
        setShowHidden(true);
    }

    async function exitSortMode(reloadList: boolean): Promise<void> {
        setSortable(false);
        setShowHidden(false);
        if (reloadList) {
            await reload();
        }
    }

    async function saveDisplayOrder(): Promise<void> {
        setSavingOrder(true);
        try {
            await moveTemplates(templates.map((template, index) => ({ id: template.id, displayOrder: index + 1 })));
            await exitSortMode(true);
        } catch (error) {
            showSnackbarMessage(errorText(error, 'Unable to move template'));
        } finally {
            setSavingOrder(false);
        }
    }

    function beginSortDrag(event: ReactPointerEvent<HTMLDivElement>, template: TransactionTemplateInfoResponse): void {
        if (event.pointerType === 'mouse' && event.button !== 0) {
            return;
        }
        event.preventDefault();
        dragIdRef.current = template.id;
        setDraggingId(template.id);

        const onMove = (moveEvent: PointerEvent): void => {
            const fromId = dragIdRef.current;
            if (!fromId) {
                return;
            }
            const rows = Array.from(document.querySelectorAll<HTMLElement>('[data-template-index]'));
            let targetIndex = rows.length - 1;
            for (const row of rows) {
                const rect = row.getBoundingClientRect();
                if (moveEvent.clientY < rect.top + rect.height / 2) {
                    targetIndex = Number(row.dataset.templateIndex);
                    break;
                }
            }
            setTemplates((current) => {
                const from = current.findIndex((item) => item.id === fromId);
                if (from < 0 || targetIndex < 0 || from === targetIndex) {
                    return current;
                }
                const next = [...current];
                const [moved] = next.splice(from, 1);
                next.splice(targetIndex, 0, moved);
                return next;
            });
        };
        const onUp = (): void => {
            dragIdRef.current = null;
            setDraggingId(null);
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            window.removeEventListener('pointercancel', onUp);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
    }

    if (loading) { return <div className="mobile-page-content"><MobileSkeletonList rows={6} /></div>; }

    const visibleTemplates = showHidden ? templates : templates.filter((template) => !template.hidden);
    const emptyText = schedule ? 'No available scheduled transactions' : 'No available template';

    return (
        <div className="mobile-page-content mobile-settings-detail">
            <MobileNavbarPortal>
                {sortable ? (
                    <>
                        <button type="button" className="mobile-icon-button" aria-label="Cancel sorting" disabled={savingOrder} onClick={() => void exitSortMode(true)}>
                            <MdiIcon path={mdiClose} size={21} />
                        </button>
                        <button type="button" className="mobile-icon-button mobile-icon-button--primary" aria-label="Save display order" disabled={savingOrder} onClick={() => void saveDisplayOrder()}>
                            <MdiIcon path={mdiCheck} size={21} />
                        </button>
                    </>
                ) : (
                    <>
                        <Menu
                            portal
                            align="end"
                            panelClassName="mobile-action-panel"
                            trigger={({ toggle }) => (
                                <button type="button" className="mobile-icon-button" aria-label="More" onClick={toggle}>
                                    <MdiIcon path={mdiDotsVertical} size={21} />
                                </button>
                            )}
                        >
                            {(close) => (
                                <>
                                    <button
                                        type="button"
                                        className="folio-menu__item"
                                        disabled={templates.length < 2}
                                        onClick={() => { close(); enterSortMode(); }}
                                    >
                                        <MdiIcon path={mdiDrag} size={18} /> Sort
                                    </button>
                                    <button type="button" className="folio-menu__item" onClick={() => { close(); setShowHidden((value) => !value); }}>
                                        <MdiIcon path={showHidden ? mdiEyeOffOutline : mdiEyeOutline} size={18} />
                                        {showHidden ? 'Hide Hidden Transaction Templates' : 'Show Hidden Transaction Templates'}
                                    </button>
                                </>
                            )}
                        </Menu>
                        <button
                            type="button"
                            className="mobile-icon-button mobile-icon-button--primary"
                            aria-label="Add template"
                            onClick={() => navigate(`/template/add?templateType=${templateType}`)}
                        >
                            <MdiIcon path={mdiPlus} size={21} />
                        </button>
                    </>
                )}
            </MobileNavbarPortal>
            <MobileListGroup>
                {visibleTemplates.length === 0 && <div className="mobile-empty">{emptyText}</div>}
                {visibleTemplates.map((template, index) => (
                    <TemplateRow
                        key={template.id}
                        template={template}
                        icon={rowIcon}
                        sortable={sortable}
                        index={index}
                        dragging={draggingId === template.id}
                        onEdit={() => editTemplate(template)}
                        onDelete={() => void removeTemplate(template)}
                        onToggleHidden={() => void toggleHidden(template)}
                        onLongPress={enterSortMode}
                        onSortPointerDown={(event) => beginSortDrag(event, template)}
                    />
                ))}
            </MobileListGroup>
        </div>
    );
}

export function MobileTemplateEditPage() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const id = searchParams.get('id') ?? undefined;
    const templateType = Number(searchParams.get('templateType') ?? TEMPLATE_TYPE_NORMAL) || TEMPLATE_TYPE_NORMAL;

    return (
        <AddTransactionDialog
            key={id ?? `new-${templateType}`}
            template={{ id, templateType }}
            pageMode
            onClose={() => navigate(templateType === TEMPLATE_TYPE_SCHEDULE ? '/schedule/list' : '/template/list')}
        />
    );
}

export function MobileDataRow({ children, className }: { children: ReactNode; className?: string }) {
    return <div className={cn('mobile-data-row', className)}>{children}</div>;
}

export function MobileAddButton({ label, onClick }: { label: string; onClick: () => void }) {
    return (
        <button type="button" className="mobile-list-actions__button" onClick={onClick}>
            <MdiIcon path={mdiPlus} size={18} /><span>{label}</span>
        </button>
    );
}
