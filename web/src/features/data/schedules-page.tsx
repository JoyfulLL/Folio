import { useEffect, useState } from 'react';
import { MdiIcon } from '@/app/mdi-icon';
import { cn } from '@/shared/lib/utils';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { SettingSwitch } from '@/features/settings/settings-controls';
import { ConfirmDialog, type ConfirmDialogRequest } from '@/features/data/confirm-dialog';
import { formatMoney } from '@/features/transactions/demo-data';
import '@/styles/legacy/data-pages.scss';
import {
    mdiClockTimeNineOutline,
    mdiClose,
    mdiDeleteOutline,
    mdiPencilOutline,
    mdiPlus,
    mdiRefresh,
} from '@mdi/js';

type ScheduleType = 'income' | 'expense';
type ScheduleFrequency = 'Daily' | 'Weekly' | 'Monthly' | 'Yearly';

interface DemoSchedule {
    id: number;
    name: string;
    type: ScheduleType;
    amount: number;
    frequency: ScheduleFrequency;
    firstDate: string;
    nextTime: string;
    active: boolean;
}

const FREQUENCIES: ScheduleFrequency[] = ['Daily', 'Weekly', 'Monthly', 'Yearly'];

const INITIAL_SCHEDULES: DemoSchedule[] = [
    { id: 1, name: 'Monthly Rent', type: 'expense', amount: 92000, frequency: 'Monthly', firstDate: '2026-12-01', nextTime: '2027-01-01 09:00', active: true },
    { id: 2, name: 'Netflix Subscription', type: 'expense', amount: 1490, frequency: 'Monthly', firstDate: '2026-12-20', nextTime: '2026-12-20 10:00', active: true },
    { id: 3, name: 'Monthly Salary', type: 'income', amount: 385000, frequency: 'Monthly', firstDate: '2026-12-25', nextTime: '2026-12-25 08:00', active: true },
    { id: 4, name: 'Suica Top Up', type: 'expense', amount: 10000, frequency: 'Weekly', firstDate: '2026-12-14', nextTime: '2026-12-14 08:30', active: false },
    { id: 5, name: 'Gym Membership', type: 'expense', amount: 8500, frequency: 'Monthly', firstDate: '2026-12-15', nextTime: '2026-12-15 18:00', active: true },
    { id: 6, name: 'Electricity Bill', type: 'expense', amount: 7000, frequency: 'Monthly', firstDate: '2026-12-18', nextTime: '2026-12-18 00:00', active: true },
];

interface ScheduleForm {
    name: string;
    type: ScheduleType;
    amount: string;
    frequency: ScheduleFrequency;
    firstDate: string;
}

interface ScheduleDialogProps {
    initial: DemoSchedule | null;
    onSave: (values: ScheduleForm) => void;
    onCancel: () => void;
}

function ScheduleDialog({ initial, onSave, onCancel }: ScheduleDialogProps) {
    const [form, setForm] = useState<ScheduleForm>(() =>
        initial
            ? {
                  name: initial.name,
                  type: initial.type,
                  amount: String(initial.amount),
                  frequency: initial.frequency,
                  firstDate: initial.firstDate,
              }
            : { name: '', type: 'expense', amount: '', frequency: 'Monthly', firstDate: '' },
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
    const invalid = !form.name.trim() || !form.amount.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0 || !form.firstDate;

    return (
        <div
            className="folio-dialog-overlay"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                    onCancel();
                }
            }}
        >
            <div className="folio-dialog data-dialog" role="dialog" aria-modal="true" aria-label={initial ? 'Edit Scheduled Transaction' : 'Add Scheduled Transaction'}>
                <div className="folio-dialog__header">
                    <h2 className="folio-dialog__title">{initial ? 'Edit Scheduled Transaction' : 'Add Scheduled Transaction'}</h2>
                    <button type="button" className="icon-btn ms-auto" aria-label="Close" onClick={onCancel}>
                        <MdiIcon path={mdiClose} size={22} />
                    </button>
                </div>

                <div className="folio-dialog__body">
                    <div className="folio-dialog__content">
                        <div className="folio-dialog__fields">
                            <div className="folio-dialog__field folio-dialog__field--full">
                                <span className="folio-dialog__field-label">Schedule Name</span>
                                <input
                                    type="text"
                                    className="folio-input"
                                    placeholder="Schedule name"
                                    value={form.name}
                                    onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                                />
                            </div>

                            <div className="folio-dialog__field">
                                <span className="folio-dialog__field-label">Transaction Type</span>
                                <select
                                    className="folio-select"
                                    value={form.type}
                                    onChange={(event) => setForm((current) => ({ ...current, type: event.target.value as ScheduleType }))}
                                >
                                    <option value="expense">Expense</option>
                                    <option value="income">Income</option>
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

                            <div className="folio-dialog__field">
                                <span className="folio-dialog__field-label">Frequency</span>
                                <select
                                    className="folio-select"
                                    value={form.frequency}
                                    onChange={(event) => setForm((current) => ({ ...current, frequency: event.target.value as ScheduleFrequency }))}
                                >
                                    {FREQUENCIES.map((frequency) => (
                                        <option key={frequency} value={frequency}>
                                            {frequency}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="folio-dialog__field">
                                <span className="folio-dialog__field-label">First Date</span>
                                <input
                                    type="date"
                                    className="folio-input"
                                    value={form.firstDate}
                                    onChange={(event) => setForm((current) => ({ ...current, firstDate: event.target.value }))}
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

export function ScheduleListPage() {
    const [schedules, setSchedules] = useState<DemoSchedule[]>(INITIAL_SCHEDULES);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingSchedule, setEditingSchedule] = useState<DemoSchedule | null>(null);
    const [confirmRequest, setConfirmRequest] = useState<ConfirmDialogRequest | null>(null);
    const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);

    function openAddDialog(): void {
        setEditingSchedule(null);
        setDialogOpen(true);
    }

    function openEditDialog(schedule: DemoSchedule): void {
        setEditingSchedule(schedule);
        setDialogOpen(true);
    }

    function save(values: ScheduleForm): void {
        const amount = Number(values.amount);
        if (editingSchedule) {
            setSchedules((current) =>
                current.map((schedule) => (schedule.id === editingSchedule.id ? { ...schedule, ...values, amount } : schedule)),
            );
            showSnackbarMessage('Scheduled transaction has been updated');
        } else {
            setSchedules((current) => [
                ...current,
                {
                    id: Math.max(0, ...current.map((schedule) => schedule.id)) + 1,
                    ...values,
                    amount,
                    nextTime: `${values.firstDate} 09:00`,
                    active: true,
                },
            ]);
            showSnackbarMessage('Scheduled transaction has been added');
        }
        setDialogOpen(false);
    }

    function toggleActive(schedule: DemoSchedule, active: boolean): void {
        setSchedules((current) => current.map((item) => (item.id === schedule.id ? { ...item, active } : item)));
        showSnackbarMessage(`Scheduled transaction "${schedule.name}" has been ${active ? 'enabled' : 'disabled'}`);
    }

    function askDelete(schedule: DemoSchedule): void {
        setPendingDeleteId(schedule.id);
        setConfirmRequest({
            title: 'Delete Scheduled Transaction',
            message: `Are you sure you want to delete the scheduled transaction "${schedule.name}"?`,
            confirmLabel: 'Delete',
        });
    }

    function confirmDelete(): void {
        if (pendingDeleteId === null) {
            return;
        }
        setSchedules((current) => current.filter((schedule) => schedule.id !== pendingDeleteId));
        setPendingDeleteId(null);
        setConfirmRequest(null);
        showSnackbarMessage('Scheduled transaction has been deleted');
    }

    return (
        <>
            <section className="folio-panel">
                <div className="folio-panel__title">
                    <span>Scheduled Transactions</span>

                    <div className="ms-auto flex items-center gap-2">
                        <button type="button" className="folio-btn folio-btn--tonal" onClick={openAddDialog}>
                            <MdiIcon path={mdiPlus} size={18} /> Add
                        </button>
                        <button
                            type="button"
                            className="folio-btn folio-btn--icon"
                            aria-label="Refresh"
                            onClick={() => showSnackbarMessage('Scheduled transaction list has been updated')}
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
                                <th>Frequency</th>
                                <th className="data-col-num">Amount</th>
                                <th>Next Time</th>
                                <th>Active</th>
                                <th className="data-col-actions">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {schedules.map((schedule) => (
                                <tr key={schedule.id}>
                                    <td>
                                        <div className="data-cell-icon">
                                            <MdiIcon path={mdiClockTimeNineOutline} size={20} className="opacity-70" />
                                            <span className="data-cell-main">{schedule.name}</span>
                                        </div>
                                    </td>
                                    <td>
                                        <span className={cn('folio-chip', schedule.type === 'income' && 'text-income')}>
                                            {schedule.type === 'income' ? 'Income' : 'Expense'}
                                        </span>
                                    </td>
                                    <td>
                                        <span className="folio-chip">{schedule.frequency}</span>
                                    </td>
                                    <td className={cn('data-col-num', schedule.type === 'income' && 'text-income')}>
                                        {schedule.type === 'expense' ? '-' : ''}
                                        {formatMoney(schedule.amount)}
                                    </td>
                                    <td className="folio-time-cell">{schedule.nextTime}</td>
                                    <td>
                                        <SettingSwitch checked={schedule.active} onChange={(checked) => toggleActive(schedule, checked)} />
                                    </td>
                                    <td className="data-col-actions">
                                        <div className="data-actions">
                                            <button
                                                type="button"
                                                className="folio-btn folio-btn--icon"
                                                aria-label={`Edit ${schedule.name}`}
                                                onClick={() => openEditDialog(schedule)}
                                            >
                                                <MdiIcon path={mdiPencilOutline} size={18} />
                                            </button>
                                            <button
                                                type="button"
                                                className="folio-btn folio-btn--icon"
                                                aria-label={`Delete ${schedule.name}`}
                                                onClick={() => askDelete(schedule)}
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
            </section>

            {dialogOpen && <ScheduleDialog initial={editingSchedule} onSave={save} onCancel={() => setDialogOpen(false)} />}

            <ConfirmDialog request={confirmRequest} onConfirm={confirmDelete} onCancel={() => setConfirmRequest(null)} />
        </>
    );
}
