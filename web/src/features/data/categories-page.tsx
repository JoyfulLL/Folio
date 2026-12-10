import { createClientSessionId } from '@/shared/lib/id';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { MdiIcon } from '@/app/mdi-icon';
import { cn } from '@/shared/lib/utils';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { ConfirmDialog, type ConfirmDialogRequest } from '@/features/data/confirm-dialog';
import { addCategory, deleteCategory, listCategories, modifyCategory } from '@/api/categories';
import type { TransactionCategoryInfoResponse } from '@/api/types';
import { ALL_CATEGORY_ICONS } from '@/consts/icon';
import { ItemIcon } from '@/components/base/item-icon';
import { IconType } from '@/core/icon';
import '@/styles/legacy/data-pages.scss';
import {
    mdiCartOutline,
    mdiCashMultiple,
    mdiCheck,
    mdiClose,
    mdiDeleteOutline,
    mdiFlashOutline,
    mdiHomeCity,
    mdiMovieOpenOutline,
    mdiPencilOutline,
    mdiPlayCircleOutline,
    mdiPlus,
    mdiRefresh,
    mdiShoppingOutline,
    mdiSilverwareForkKnife,
    mdiTrainCar,
} from '@mdi/js';

type CategoryType = 'income' | 'expense';

interface CategoryRow {
    id: string;
    parentId: string;
    name: string;
    icon: string;
    iconType: number;
    color: string;
    type: CategoryType;
    comment: string;
    hidden: boolean;
}

const CATEGORY_TYPE_IDS: Record<CategoryType, number> = { income: 1, expense: 2 };
const COLOR_PRESETS = ['e07a3f', '4f8fbf', 'd9a036', '7c8bd1', '3ba191', 'c46b8e', 'b3652c', '8a7cc4', '5f9ea0', 'e05c5c'];

const COLOR_CLASSES: Record<string, string> = {
    e07a3f: 'data-color-1',
    '4f8fbf': 'data-color-2',
    d9a036: 'data-color-3',
    '7c8bd1': 'data-color-4',
    '3ba191': 'data-color-5',
    c46b8e: 'data-color-6',
    b3652c: 'data-color-7',
    '8a7cc4': 'data-color-8',
    '5f9ea0': 'data-color-9',
    e05c5c: 'data-color-10',
};

const ICON_PRESETS: Array<{ value: string; label: string; id: string }> = [
    { value: mdiCashMultiple, label: 'Cash', id: '1' },
    { value: mdiHomeCity, label: 'Home', id: '10' },
    { value: mdiCartOutline, label: 'Cart', id: '100' },
    { value: mdiSilverwareForkKnife, label: 'Dining', id: '2' },
    { value: mdiTrainCar, label: 'Transport', id: '130' },
    { value: mdiFlashOutline, label: 'Utilities', id: '160' },
    { value: mdiShoppingOutline, label: 'Shopping', id: '110' },
    { value: mdiMovieOpenOutline, label: 'Entertainment', id: '150' },
    { value: mdiPlayCircleOutline, label: 'Subscription', id: '155' },
];

function toCategoryRow(category: TransactionCategoryInfoResponse, parentId = '0'): CategoryRow {
    return {
        id: category.id,
        parentId,
        name: category.name,
        icon: category.icon,
        iconType: category.iconType,
        color: category.color,
        type: category.type === 1 ? 'income' : 'expense',
        comment: category.comment,
        hidden: category.hidden,
    };
}

function colorClass(color: string): string {
    return COLOR_CLASSES[color.replace('#', '')] ?? 'data-color-10';
}

function IconView({ icon, iconType }: { icon: string; iconType: number }): ReactNode {
    if (iconType === IconType.UserCustom) {
        return <ItemIcon type="category" iconType={iconType} iconId={icon} size={20} />;
    }

    const iconClass = ALL_CATEGORY_ICONS[icon]?.icon;
    if (iconClass) {
        return <i className={iconClass} />;
    }
    return <MdiIcon path={icon || mdiCartOutline} size={18} />;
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

interface CategoryForm {
    name: string;
    type: CategoryType;
    color: string;
    icon: string;
    iconId: string;
    iconType: number;
    comment: string;
}

interface CategoryDialogProps {
    initial: CategoryRow | null;
    onSave: (values: CategoryForm) => void;
    onCancel: () => void;
}

function CategoryDialog({ initial, onSave, onCancel }: CategoryDialogProps) {
    const [form, setForm] = useState<CategoryForm>(() =>
        initial
            ? {
                  name: initial.name,
                  type: initial.type,
                  color: initial.color.replace('#', ''),
                  icon: mdiCartOutline,
                  iconId: initial.icon,
                  // Preserve a user-custom icon assignment when editing, so an
                  // existing custom icon survives a round-trip through this dialog.
                  iconType: initial.iconType,
                  comment: initial.comment,
              }
            : { name: '', type: 'expense', color: COLOR_PRESETS[1], icon: mdiCartOutline, iconId: ICON_PRESETS[2].id, iconType: 0, comment: '' },
    );

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                onCancel();
            }
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [onCancel]);

    const invalid = !form.name.trim();

    return (
        <div
            className="folio-dialog-overlay"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                    onCancel();
                }
            }}
        >
            <div className="folio-dialog data-dialog" role="dialog" aria-modal="true" aria-label={initial ? 'Edit Category' : 'Add Category'}>
                <div className="folio-dialog__header">
                    <h2 className="folio-dialog__title">{initial ? 'Edit Category' : 'Add Category'}</h2>
                    <button type="button" className="icon-btn ms-auto" aria-label="Close" onClick={onCancel}>
                        <MdiIcon path={mdiClose} size={22} />
                    </button>
                </div>

                <div className="folio-dialog__body">
                    <div className="folio-dialog__content">
                        <div className="folio-dialog__fields">
                            <Field label="Category Name" full>
                                <input
                                    type="text"
                                    className="folio-input"
                                    placeholder="Category name"
                                    value={form.name}
                                    onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                                />
                            </Field>

                            <Field label="Category Type">
                                <select
                                    className="folio-select"
                                    value={form.type}
                                    onChange={(event) => setForm((current) => ({ ...current, type: event.target.value as CategoryType }))}
                                >
                                    <option value="expense">Expense</option>
                                    <option value="income">Income</option>
                                </select>
                            </Field>

                            <Field label="Comment">
                                <input
                                    type="text"
                                    className="folio-input"
                                    placeholder="Comment (optional)"
                                    value={form.comment}
                                    onChange={(event) => setForm((current) => ({ ...current, comment: event.target.value }))}
                                />
                            </Field>

                            <Field label="Color" full>
                                <div className="flex flex-wrap gap-2">
                                    {COLOR_PRESETS.map((color) => (
                                        <button
                                            key={color}
                                            type="button"
                                            aria-label={`Color ${color}`}
                                            aria-pressed={form.color === color}
                                            className={cn('data-swatch', colorClass(color), form.color === color && 'data-swatch--active')}
                                            onClick={() => setForm((current) => ({ ...current, color }))}
                                        >
                                            {form.color === color && <MdiIcon path={mdiCheck} size={16} />}
                                        </button>
                                    ))}
                                </div>
                            </Field>

                            <Field label="Icon" full>
                                <div className="flex flex-wrap gap-1.5">
                                    {ICON_PRESETS.map((icon) => (
                                        <button
                                            key={icon.id}
                                            type="button"
                                            title={icon.label}
                                            aria-label={icon.label}
                                            aria-pressed={form.icon === icon.value}
                                            className={cn('data-icon-pick', form.icon === icon.value && 'data-icon-pick--active')}
                                            onClick={() => setForm((current) => ({ ...current, icon: icon.value, iconId: icon.id, iconType: 0 }))}
                                        >
                                            <MdiIcon path={icon.value} size={20} />
                                        </button>
                                    ))}
                                </div>
                            </Field>
                        </div>
                    </div>
                </div>

                <div className="folio-dialog__footer">
                    <button
                        type="button"
                        className="folio-btn folio-btn--primary"
                        disabled={invalid}
                        title={invalid ? 'Please input the category name' : undefined}
                        onClick={() => onSave(form)}
                    >
                        Save
                    </button>
                    <button type="button" className="folio-btn folio-btn--tonal" onClick={onCancel}>
                        Cancel
                    </button>
                </div>
            </div>
        </div>
    );
}

export function CategoryListPage() {
    const [categories, setCategories] = useState<CategoryRow[]>([]);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingCategory, setEditingCategory] = useState<CategoryRow | null>(null);
    const [confirmRequest, setConfirmRequest] = useState<ConfirmDialogRequest | null>(null);
    const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

    const loadCategories = useCallback(async () => {
        try {
            const grouped = await listCategories();
            const rows: CategoryRow[] = [];
            for (const list of Object.values(grouped)) {
                for (const category of list ?? []) {
                    rows.push(toCategoryRow(category));
                    for (const subCategory of category.subCategories ?? []) {
                        rows.push(toCategoryRow(subCategory, category.id));
                    }
                }
            }
            setCategories(rows);
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Failed to load categories');
        }
    }, []);

    useEffect(() => {
        void loadCategories();
    }, [loadCategories]);

    const incomeCategories = categories.filter((category) => category.type === 'income');
    const expenseCategories = categories.filter((category) => category.type === 'expense');

    function openAddDialog(): void {
        setEditingCategory(null);
        setDialogOpen(true);
    }

    function openEditDialog(category: CategoryRow): void {
        setEditingCategory(category);
        setDialogOpen(true);
    }

    async function save(values: CategoryForm): Promise<void> {
        try {
            const type = CATEGORY_TYPE_IDS[values.type];
            if (editingCategory) {
                await modifyCategory({
                    id: editingCategory.id,
                    name: values.name,
                    type,
                    parentId: editingCategory.parentId,
                    icon: values.iconId,
                    iconType: values.iconType,
                    color: values.color,
                    comment: values.comment,
                    hidden: editingCategory.hidden,
                    clientSessionId: createClientSessionId(),
                });
                showSnackbarMessage('Category has been updated');
            } else {
                await addCategory({
                    name: values.name,
                    type,
                    parentId: '0',
                    icon: values.iconId,
                    iconType: values.iconType,
                    color: values.color,
                    comment: values.comment,
                    clientSessionId: createClientSessionId(),
                });
                showSnackbarMessage('Category has been added');
            }
            await loadCategories();
            setDialogOpen(false);
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Failed to save category');
        }
    }

    function askDelete(category: CategoryRow): void {
        setPendingDeleteId(category.id);
        setConfirmRequest({
            title: 'Delete Category',
            message: `Are you sure you want to delete the category "${category.name}"?`,
            confirmLabel: 'Delete',
        });
    }

    async function confirmDelete(): Promise<void> {
        if (pendingDeleteId === null) {
            return;
        }
        try {
            await deleteCategory(pendingDeleteId);
            showSnackbarMessage('Category has been deleted');
            await loadCategories();
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Failed to delete category');
        }
        setPendingDeleteId(null);
        setConfirmRequest(null);
    }

    const renderGroup = (rows: CategoryRow[]) => (
        <div className="folio-table-wrap">
            <table className="folio-table">
                <thead>
                    <tr>
                        <th>Category</th>
                        <th>Type</th>
                        <th className="data-col-actions">Actions</th>
                    </tr>
                </thead>
                <tbody>
                    {rows.map((category) => (
                        <tr key={category.id}>
                            <td>
                                <div className="data-cell-icon">
                                    <span className={cn('folio-item-icon', 'data-color-icon', colorClass(category.color))}>
                                        <IconView icon={category.icon} iconType={category.iconType} />
                                    </span>
                                    <div className="data-cell-main">
                                        <div>{category.name}</div>
                                        {category.comment && <div className="data-cell-sub">{category.comment}</div>}
                                    </div>
                                </div>
                            </td>
                            <td>
                                <span className={cn('folio-chip', category.type === 'income' && 'text-income')}>
                                    {category.type === 'income' ? 'Income' : 'Expense'}
                                </span>
                            </td>
                            <td className="data-col-actions">
                                <div className="data-actions">
                                    <button
                                        type="button"
                                        className="folio-btn folio-btn--icon"
                                        aria-label={`Edit ${category.name}`}
                                        onClick={() => openEditDialog(category)}
                                    >
                                        <MdiIcon path={mdiPencilOutline} size={18} />
                                    </button>
                                    <button
                                        type="button"
                                        className="folio-btn folio-btn--icon"
                                        aria-label={`Delete ${category.name}`}
                                        onClick={() => askDelete(category)}
                                    >
                                        <MdiIcon path={mdiDeleteOutline} size={18} />
                                    </button>
                                </div>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );

    return (
        <>
            <section className="folio-panel">
                <div className="folio-panel__title">
                    <span>Transaction Categories</span>
                    <div className="ms-auto flex items-center gap-2">
                        <button type="button" className="folio-btn folio-btn--tonal" onClick={openAddDialog}>
                            <MdiIcon path={mdiPlus} size={18} /> Add Category
                        </button>
                        <button
                            type="button"
                            className="folio-btn folio-btn--icon"
                            aria-label="Refresh"
                            onClick={() => void loadCategories()}
                        >
                            <MdiIcon path={mdiRefresh} size={22} />
                        </button>
                    </div>
                </div>
                <hr className="folio-divider" />
                <div className="data-group">
                    <div className="data-group__title">Income Categories</div>
                    {renderGroup(incomeCategories)}
                </div>
                <div className="data-group">
                    <div className="data-group__title">Expense Categories</div>
                    {renderGroup(expenseCategories)}
                </div>
            </section>
            {dialogOpen && <CategoryDialog initial={editingCategory} onSave={save} onCancel={() => setDialogOpen(false)} />}
            <ConfirmDialog request={confirmRequest} onConfirm={confirmDelete} onCancel={() => setConfirmRequest(null)} />
        </>
    );
}
