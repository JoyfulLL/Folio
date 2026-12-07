import { useEffect, useState } from 'react';
import { MdiIcon } from '@/app/mdi-icon';
import { cn } from '@/shared/lib/utils';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { ConfirmDialog, type ConfirmDialogRequest } from '@/features/data/confirm-dialog';
import { formatMoney } from '@/features/transactions/demo-data';
import '@/styles/legacy/data-pages.scss';
import {
    mdiCartOutline,
    mdiCashMultiple,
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
    mdiTextBoxOutline,
    mdiTrainCar,
} from '@mdi/js';

type TemplateType = 'income' | 'expense';

interface DemoTemplate {
    id: number;
    name: string;
    type: TemplateType;
    category: string;
    amount: number;
    description: string;
}

const CATEGORY_META: Record<string, { icon: string; color: string }> = {
    Salary: { icon: mdiCashMultiple, color: '#3ba191' },
    Rent: { icon: mdiHomeCity, color: '#e07a3f' },
    Groceries: { icon: mdiCartOutline, color: '#4f8fbf' },
    Dining: { icon: mdiSilverwareForkKnife, color: '#d9a036' },
    Transport: { icon: mdiTrainCar, color: '#7c8bd1' },
    Utilities: { icon: mdiFlashOutline, color: '#c46b8e' },
    Shopping: { icon: mdiShoppingOutline, color: '#b3652c' },
    Entertainment: { icon: mdiMovieOpenOutline, color: '#8a7cc4' },
    Subscription: { icon: mdiPlayCircleOutline, color: '#5f9ea0' },
};

const CATEGORY_COLOR_CLASSES: Record<string, string> = {
    '#3ba191': 'data-color-5',
    '#e07a3f': 'data-color-1',
    '#4f8fbf': 'data-color-2',
    '#d9a036': 'data-color-3',
    '#7c8bd1': 'data-color-4',
    '#c46b8e': 'data-color-6',
    '#b3652c': 'data-color-7',
    '#8a7cc4': 'data-color-8',
    '#5f9ea0': 'data-color-9',
};

const EXPENSE_NAMES = ['Rent', 'Groceries', 'Dining', 'Transport', 'Utilities', 'Shopping', 'Entertainment', 'Subscription'];
const INCOME_NAMES = ['Salary'];

const INITIAL_TEMPLATES: DemoTemplate[] = [
    { id: 1, name: 'Monthly Rent', type: 'expense', category: 'Rent', amount: 92000, description: 'Apartment rent' },
    { id: 2, name: 'Grocery Run', type: 'expense', category: 'Groceries', amount: 5000, description: 'Weekly groceries' },
    { id: 3, name: 'Netflix Subscription', type: 'expense', category: 'Subscription', amount: 1490, description: 'Monthly streaming' },
    { id: 4, name: 'Monthly Salary', type: 'income', category: 'Salary', amount: 385000, description: 'Monthly salary' },
    { id: 5, name: 'Commute Pass', type: 'expense', category: 'Transport', amount: 10200, description: 'Suica top up' },
    { id: 6, name: 'Utility Payment', type: 'expense', category: 'Utilities', amount: 8000, description: 'Electricity bill' },
];

interface TemplateForm {
    name: string;
    type: TemplateType;
    category: string;
    amount: string;
    description: string;
}

interface TemplateDialogProps {
    initial: DemoTemplate | null;
    onSave: (values: TemplateForm) => void;
    onCancel: () => void;
}

function TemplateDialog({ initial, onSave, onCancel }: TemplateDialogProps) {
    const [form, setForm] = useState<TemplateForm>(() =>
        initial
            ? {
                  name: initial.name,
                  type: initial.type,
                  category: initial.category,
                  amount: String(initial.amount),
                  description: initial.description,
              }
            : { name: '', type: 'expense', category: EXPENSE_NAMES[0] ?? '', amount: '', description: '' },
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

    const parsedAmount = Number(form.amount);
    const invalid = !form.name.trim() || !form.category || !form.amount.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0;
    const categoryNames = form.type === 'income' ? INCOME_NAMES : EXPENSE_NAMES;

    return (
        <div
            className="folio-dialog-overlay"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                    onCancel();
                }
            }}
        >
            <div className="folio-dialog data-dialog" role="dialog" aria-modal="true" aria-label={initial ? 'Edit Template' : 'Add Template'}>
                <div className="folio-dialog__header">
                    <h2 className="folio-dialog__title">{initial ? 'Edit Template' : 'Add Template'}</h2>
                    <button type="button" className="icon-btn ms-auto" aria-label="Close" onClick={onCancel}>
                        <MdiIcon path={mdiClose} size={22} />
                    </button>
                </div>

                <div className="folio-dialog__body">
                    <div className="folio-dialog__content">
                        <div className="folio-dialog__fields">
                            <div className="folio-dialog__field folio-dialog__field--full">
                                <span className="folio-dialog__field-label">Template Name</span>
                                <input
                                    type="text"
                                    className="folio-input"
                                    placeholder="Template name"
                                    value={form.name}
                                    onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                                />
                            </div>

                            <div className="folio-dialog__field">
                                <span className="folio-dialog__field-label">Transaction Type</span>
                                <select
                                    className="folio-select"
                                    value={form.type}
                                    onChange={(event) => {
                                        const type = event.target.value as TemplateType;
                                        setForm((current) => ({
                                            ...current,
                                            type,
                                            category: (type === 'income' ? INCOME_NAMES : EXPENSE_NAMES)[0] ?? '',
                                        }));
                                    }}
                                >
                                    <option value="expense">Expense</option>
                                    <option value="income">Income</option>
                                </select>
                            </div>

                            <div className="folio-dialog__field">
                                <span className="folio-dialog__field-label">Category</span>
                                <select
                                    className="folio-select"
                                    value={form.category}
                                    onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))}
                                >
                                    {categoryNames.map((name) => (
                                        <option key={name} value={name}>
                                            {name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="folio-dialog__field">
                                <span className="folio-dialog__field-label">Amount</span>
                                <input
                                    type="text"
                                    inputMode="decimal"
                                    className="folio-input"
                                    placeholder="Amount"
                                    value={form.amount}
                                    onChange={(event) => setForm((current) => ({ ...current, amount: event.target.value.replace(/[^\d.]/g, '') }))}
                                />
                            </div>

                            <div className="folio-dialog__field folio-dialog__field--full">
                                <span className="folio-dialog__field-label">Description</span>
                                <input
                                    type="text"
                                    className="folio-input"
                                    placeholder="Description (optional)"
                                    value={form.description}
                                    onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                                />
                            </div>
                        </div>
                    </div>
                </div>

                <div className="folio-dialog__footer">
                    <button
                        type="button"
                        className="folio-btn folio-btn--primary"
                        disabled={invalid}
                        title={invalid ? 'Please fill in the required fields' : undefined}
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

export function TemplateListPage() {
    const [templates, setTemplates] = useState<DemoTemplate[]>(INITIAL_TEMPLATES);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingTemplate, setEditingTemplate] = useState<DemoTemplate | null>(null);
    const [confirmRequest, setConfirmRequest] = useState<ConfirmDialogRequest | null>(null);
    const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);

    function openAddDialog(): void {
        setEditingTemplate(null);
        setDialogOpen(true);
    }

    function openEditDialog(template: DemoTemplate): void {
        setEditingTemplate(template);
        setDialogOpen(true);
    }

    function save(values: TemplateForm): void {
        const amount = Number(values.amount);
        if (editingTemplate) {
            setTemplates((current) =>
                current.map((template) => (template.id === editingTemplate.id ? { ...template, ...values, amount } : template)),
            );
            showSnackbarMessage('Template has been updated');
        } else {
            setTemplates((current) => [
                ...current,
                { id: Math.max(0, ...current.map((template) => template.id)) + 1, ...values, amount },
            ]);
            showSnackbarMessage('Template has been added');
        }
        setDialogOpen(false);
    }

    function askDelete(template: DemoTemplate): void {
        setPendingDeleteId(template.id);
        setConfirmRequest({
            title: 'Delete Template',
            message: `Are you sure you want to delete the template "${template.name}"?`,
            confirmLabel: 'Delete',
        });
    }

    function confirmDelete(): void {
        if (pendingDeleteId === null) {
            return;
        }
        setTemplates((current) => current.filter((template) => template.id !== pendingDeleteId));
        setPendingDeleteId(null);
        setConfirmRequest(null);
        showSnackbarMessage('Template has been deleted');
    }

    return (
        <>
            <section className="folio-panel">
                <div className="folio-panel__title">
                    <span>Transaction Templates</span>

                    <div className="ms-auto flex items-center gap-2">
                        <button type="button" className="folio-btn folio-btn--tonal" onClick={openAddDialog}>
                            <MdiIcon path={mdiPlus} size={18} /> Add
                        </button>
                        <button
                            type="button"
                            className="folio-btn folio-btn--icon"
                            aria-label="Refresh"
                            onClick={() => showSnackbarMessage('Template list has been updated')}
                        >
                            <MdiIcon path={mdiRefresh} size={22} />
                        </button>
                    </div>
                </div>

                <hr className="folio-divider" />

                <div className="folio-table-wrap">
                    <table className="folio-table">
                        <thead>
                            <tr>
                                <th>Name</th>
                                <th>Type</th>
                                <th>Category</th>
                                <th className="data-col-num">Amount</th>
                                <th className="data-col-actions">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {templates.map((template) => {
                                const meta = CATEGORY_META[template.category];
                                const colorClass = CATEGORY_COLOR_CLASSES[meta?.color ?? ''] ?? 'data-color-10';
                                return (
                                    <tr key={template.id}>
                                        <td>
                                            <div className="data-cell-icon">
                                                <MdiIcon path={mdiTextBoxOutline} size={20} className="opacity-70" />
                                                <div className="data-cell-main">
                                                    <div>{template.name}</div>
                                                    {template.description && <div className="data-cell-sub">{template.description}</div>}
                                                </div>
                                            </div>
                                        </td>
                                        <td>
                                            <span className={cn('folio-chip', template.type === 'income' && 'text-income')}>
                                                {template.type === 'income' ? 'Income' : 'Expense'}
                                            </span>
                                        </td>
                                        <td>
                                            {meta && (
                                                <span className="data-cell-icon">
                                                    <span className={cn('folio-item-icon', 'data-color-icon', colorClass)}>
                                                        <MdiIcon path={meta.icon} size={18} />
                                                    </span>
                                                    {template.category}
                                                </span>
                                            )}
                                        </td>
                                        <td className={cn('data-col-num', template.type === 'income' && 'text-income')}>
                                            {template.type === 'expense' ? '-' : ''}
                                            {formatMoney(template.amount)}
                                        </td>
                                        <td className="data-col-actions">
                                            <div className="data-actions">
                                                <button
                                                    type="button"
                                                    className="folio-btn folio-btn--icon"
                                                    aria-label={`Edit ${template.name}`}
                                                    onClick={() => openEditDialog(template)}
                                                >
                                                    <MdiIcon path={mdiPencilOutline} size={18} />
                                                </button>
                                                <button
                                                    type="button"
                                                    className="folio-btn folio-btn--icon"
                                                    aria-label={`Delete ${template.name}`}
                                                    onClick={() => askDelete(template)}
                                                >
                                                    <MdiIcon path={mdiDeleteOutline} size={18} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </section>

            {dialogOpen && <TemplateDialog initial={editingTemplate} onSave={save} onCancel={() => setDialogOpen(false)} />}

            <ConfirmDialog request={confirmRequest} onConfirm={confirmDelete} onCancel={() => setConfirmRequest(null)} />
        </>
    );
}
