import { useEffect, useState } from 'react';
import { MdiIcon } from '@/app/mdi-icon';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { ConfirmDialog, type ConfirmDialogRequest } from '@/features/data/confirm-dialog';
import { ACCOUNT_NAMES } from '@/features/transactions/demo-data';
import '@/styles/legacy/data-pages.scss';
import {
    mdiClose,
    mdiDeleteOutline,
    mdiFileTableBoxOutline,
    mdiPencilOutline,
    mdiPlus,
    mdiRefresh,
} from '@mdi/js';

interface DemoImportPreset {
    id: number;
    name: string;
    fileType: string;
    encoding: string;
    account: string;
}

const FILE_TYPES = ['CSV', 'XLSX', 'JSON', 'OFX'];
const ENCODINGS = ['UTF-8', 'Shift-JIS', 'GB18030', 'ISO-8859-1'];

const INITIAL_PRESETS: DemoImportPreset[] = [
    { id: 1, name: 'Bank CSV Statement', fileType: 'CSV', encoding: 'UTF-8', account: 'Bank of Tokyo' },
    { id: 2, name: 'Credit Card Transactions', fileType: 'XLSX', encoding: 'UTF-8', account: 'SMBC Card' },
    { id: 3, name: 'PayPay History', fileType: 'CSV', encoding: 'Shift-JIS', account: 'PayPay' },
    { id: 4, name: 'Cash Wallet Ledger', fileType: 'JSON', encoding: 'UTF-8', account: 'Cash Wallet' },
];

interface PresetForm {
    name: string;
    fileType: string;
    encoding: string;
    account: string;
}

interface PresetDialogProps {
    initial: DemoImportPreset | null;
    onSave: (values: PresetForm) => void;
    onCancel: () => void;
}

function PresetDialog({ initial, onSave, onCancel }: PresetDialogProps) {
    const [form, setForm] = useState<PresetForm>(() =>
        initial
            ? { name: initial.name, fileType: initial.fileType, encoding: initial.encoding, account: initial.account }
            : { name: '', fileType: FILE_TYPES[0] ?? '', encoding: ENCODINGS[0] ?? '', account: ACCOUNT_NAMES[0] ?? '' },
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

    const invalid = !form.name.trim() || !form.account;

    return (
        <div
            className="folio-dialog-overlay"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                    onCancel();
                }
            }}
        >
            <div className="folio-dialog data-dialog" role="dialog" aria-modal="true" aria-label={initial ? 'Edit Import Preset' : 'Add Import Preset'}>
                <div className="folio-dialog__header">
                    <h2 className="folio-dialog__title">{initial ? 'Edit Import Preset' : 'Add Import Preset'}</h2>
                    <button type="button" className="icon-btn ms-auto" aria-label="Close" onClick={onCancel}>
                        <MdiIcon path={mdiClose} size={22} />
                    </button>
                </div>

                <div className="folio-dialog__body">
                    <div className="folio-dialog__content">
                        <div className="folio-dialog__fields">
                            <div className="folio-dialog__field folio-dialog__field--full">
                                <span className="folio-dialog__field-label">Preset Name</span>
                                <input
                                    type="text"
                                    className="folio-input"
                                    placeholder="Preset name"
                                    value={form.name}
                                    onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                                />
                            </div>

                            <div className="folio-dialog__field">
                                <span className="folio-dialog__field-label">File Type</span>
                                <select
                                    className="folio-select"
                                    value={form.fileType}
                                    onChange={(event) => setForm((current) => ({ ...current, fileType: event.target.value }))}
                                >
                                    {FILE_TYPES.map((fileType) => (
                                        <option key={fileType} value={fileType}>
                                            {fileType}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="folio-dialog__field">
                                <span className="folio-dialog__field-label">Encoding</span>
                                <select
                                    className="folio-select"
                                    value={form.encoding}
                                    onChange={(event) => setForm((current) => ({ ...current, encoding: event.target.value }))}
                                >
                                    {ENCODINGS.map((encoding) => (
                                        <option key={encoding} value={encoding}>
                                            {encoding}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="folio-dialog__field folio-dialog__field--full">
                                <span className="folio-dialog__field-label">Default Account</span>
                                <select
                                    className="folio-select"
                                    value={form.account}
                                    onChange={(event) => setForm((current) => ({ ...current, account: event.target.value }))}
                                >
                                    {ACCOUNT_NAMES.map((name) => (
                                        <option key={name} value={name}>
                                            {name}
                                        </option>
                                    ))}
                                </select>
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

export function ImportPresetListPage() {
    const [presets, setPresets] = useState<DemoImportPreset[]>(INITIAL_PRESETS);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingPreset, setEditingPreset] = useState<DemoImportPreset | null>(null);
    const [confirmRequest, setConfirmRequest] = useState<ConfirmDialogRequest | null>(null);
    const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);

    function openAddDialog(): void {
        setEditingPreset(null);
        setDialogOpen(true);
    }

    function openEditDialog(preset: DemoImportPreset): void {
        setEditingPreset(preset);
        setDialogOpen(true);
    }

    function save(values: PresetForm): void {
        if (editingPreset) {
            setPresets((current) => current.map((preset) => (preset.id === editingPreset.id ? { ...preset, ...values } : preset)));
            showSnackbarMessage('Import preset has been updated');
        } else {
            setPresets((current) => [
                ...current,
                { id: Math.max(0, ...current.map((preset) => preset.id)) + 1, ...values },
            ]);
            showSnackbarMessage('Import preset has been added');
        }
        setDialogOpen(false);
    }

    function askDelete(preset: DemoImportPreset): void {
        setPendingDeleteId(preset.id);
        setConfirmRequest({
            title: 'Delete Import Preset',
            message: `Are you sure you want to delete the import preset "${preset.name}"?`,
            confirmLabel: 'Delete',
        });
    }

    function confirmDelete(): void {
        if (pendingDeleteId === null) {
            return;
        }
        setPresets((current) => current.filter((preset) => preset.id !== pendingDeleteId));
        setPendingDeleteId(null);
        setConfirmRequest(null);
        showSnackbarMessage('Import preset has been deleted');
    }

    return (
        <>
            <section className="folio-panel">
                <div className="folio-panel__title">
                    <span>Import Presets</span>

                    <div className="ms-auto flex items-center gap-2">
                        <button type="button" className="folio-btn folio-btn--tonal" onClick={openAddDialog}>
                            <MdiIcon path={mdiPlus} size={18} /> Add
                        </button>
                        <button
                            type="button"
                            className="folio-btn folio-btn--icon"
                            aria-label="Refresh"
                            onClick={() => showSnackbarMessage('Import preset list has been updated')}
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
                                <th>File Type</th>
                                <th>Encoding</th>
                                <th>Account</th>
                                <th className="data-col-actions">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {presets.map((preset) => (
                                <tr key={preset.id}>
                                    <td>
                                        <div className="data-cell-icon">
                                            <MdiIcon path={mdiFileTableBoxOutline} size={20} className="opacity-70" />
                                            <span className="data-cell-main">{preset.name}</span>
                                        </div>
                                    </td>
                                    <td>
                                        <span className="folio-chip">{preset.fileType}</span>
                                    </td>
                                    <td>{preset.encoding}</td>
                                    <td>{preset.account}</td>
                                    <td className="data-col-actions">
                                        <div className="data-actions">
                                            <button
                                                type="button"
                                                className="folio-btn folio-btn--icon"
                                                aria-label={`Edit ${preset.name}`}
                                                onClick={() => openEditDialog(preset)}
                                            >
                                                <MdiIcon path={mdiPencilOutline} size={18} />
                                            </button>
                                            <button
                                                type="button"
                                                className="folio-btn folio-btn--icon"
                                                aria-label={`Delete ${preset.name}`}
                                                onClick={() => askDelete(preset)}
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

            {dialogOpen && <PresetDialog initial={editingPreset} onSave={save} onCancel={() => setDialogOpen(false)} />}

            <ConfirmDialog request={confirmRequest} onConfirm={confirmDelete} onCancel={() => setConfirmRequest(null)} />
        </>
    );
}
