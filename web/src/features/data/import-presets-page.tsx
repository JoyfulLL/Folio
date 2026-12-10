import { createClientSessionId } from '@/shared/lib/id';
import { useCallback, useEffect, useState } from 'react';
import { MdiIcon } from '@/app/mdi-icon';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { ConfirmDialog, type ConfirmDialogRequest } from '@/features/data/confirm-dialog';
import { addImportPreset, deleteImportPreset, listImportPresets, modifyImportPreset, type ImportPresetInfoResponse } from '@/api/importPresets';
import '@/styles/legacy/data-pages.scss';
import { mdiClose, mdiDeleteOutline, mdiFileTableBoxOutline, mdiPencilOutline, mdiPlus, mdiRefresh } from '@mdi/js';

const FILE_TYPES = ['CSV', 'XLSX', 'JSON', 'OFX'];
const ENCODINGS = ['UTF-8', 'Shift-JIS', 'GB18030', 'ISO-8859-1'];

const FILE_TYPE_VALUES: Record<string, { type: string; subType: string }> = {
    CSV: { type: 'dsv', subType: 'custom_csv' },
    XLSX: { type: 'excel', subType: 'custom_xlsx' },
    JSON: { type: 'dsv', subType: 'custom_csv' },
    OFX: { type: 'ofx', subType: '' },
};

const ENCODING_VALUES: Record<string, string> = {
    'UTF-8': 'utf-8',
    'Shift-JIS': 'shift_jis',
    GB18030: 'gb18030',
    'ISO-8859-1': 'iso-8859-1',
};

function displayFileType(preset: ImportPresetInfoResponse): string {
    return (preset.fileSubType || preset.fileType || '').toUpperCase();
}

function displayEncoding(preset: ImportPresetInfoResponse): string {
    const encoding = preset.fileEncoding;
    return Object.entries(ENCODING_VALUES).find(([, value]) => value === encoding)?.[0] ?? encoding;
}

interface PresetForm {
    name: string;
    fileType: string;
    encoding: string;
}

interface PresetDialogProps {
    initial: ImportPresetInfoResponse | null;
    onSave: (values: PresetForm) => void;
    onCancel: () => void;
}

function PresetDialog({ initial, onSave, onCancel }: PresetDialogProps) {
    const [form, setForm] = useState<PresetForm>(() =>
        initial
            ? { name: initial.name, fileType: displayFileType(initial).includes('XLSX') ? 'XLSX' : 'CSV', encoding: displayEncoding(initial) }
            : { name: '', fileType: FILE_TYPES[0], encoding: ENCODINGS[0] },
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
                        </div>
                    </div>
                </div>
                <div className="folio-dialog__footer">
                    <button
                        type="button"
                        className="folio-btn folio-btn--primary"
                        disabled={invalid}
                        title={invalid ? 'Please input the preset name' : undefined}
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
    const [presets, setPresets] = useState<ImportPresetInfoResponse[]>([]);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingPreset, setEditingPreset] = useState<ImportPresetInfoResponse | null>(null);
    const [confirmRequest, setConfirmRequest] = useState<ConfirmDialogRequest | null>(null);
    const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

    const loadPresets = useCallback(async () => {
        try {
            setPresets(await listImportPresets());
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Failed to load import presets');
        }
    }, []);

    useEffect(() => {
        void loadPresets();
    }, [loadPresets]);

    function openAddDialog(): void {
        setEditingPreset(null);
        setDialogOpen(true);
    }

    function openEditDialog(preset: ImportPresetInfoResponse): void {
        setEditingPreset(preset);
        setDialogOpen(true);
    }

    async function save(values: PresetForm): Promise<void> {
        const fileType = FILE_TYPE_VALUES[values.fileType];
        const payload = {
            name: values.name,
            fileType: fileType.type,
            fileSubType: fileType.subType,
            fileEncoding: ENCODING_VALUES[values.encoding],
            handlingMethod: 1,
            additionalOptions: {},
            additionalPrompt: editingPreset?.additionalPrompt ?? '',
            dataMapping: editingPreset?.dataMapping ?? '',
            customScript: editingPreset?.customScript ?? '',
            autoExecuteScript: editingPreset?.autoExecuteScript ?? false,
            replaceRules: editingPreset?.replaceRules ?? '',
            clientSessionId: createClientSessionId(),
        };

        try {
            if (editingPreset) {
                await modifyImportPreset({ ...payload, id: editingPreset.id });
                showSnackbarMessage('Import preset has been updated');
            } else {
                await addImportPreset(payload);
                showSnackbarMessage('Import preset has been added');
            }
            await loadPresets();
            setDialogOpen(false);
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Failed to save import preset');
        }
    }

    function askDelete(preset: ImportPresetInfoResponse): void {
        setPendingDeleteId(preset.id);
        setConfirmRequest({
            title: 'Delete Import Preset',
            message: `Are you sure you want to delete the import preset "${preset.name}"?`,
            confirmLabel: 'Delete',
        });
    }

    async function confirmDelete(): Promise<void> {
        if (pendingDeleteId === null) {
            return;
        }
        try {
            await deleteImportPreset({ id: pendingDeleteId });
            showSnackbarMessage('Import preset has been deleted');
            await loadPresets();
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Failed to delete import preset');
        }
        setPendingDeleteId(null);
        setConfirmRequest(null);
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
                        <button type="button" className="folio-btn folio-btn--icon" aria-label="Refresh" onClick={() => void loadPresets()}>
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
                                    <td>{displayFileType(preset)}</td>
                                    <td>{displayEncoding(preset)}</td>
                                    <td className="data-col-actions">
                                        <div className="data-actions">
                                            <button type="button" className="folio-btn folio-btn--icon" aria-label={`Edit ${preset.name}`} onClick={() => openEditDialog(preset)}>
                                                <MdiIcon path={mdiPencilOutline} size={18} />
                                            </button>
                                            <button type="button" className="folio-btn folio-btn--icon" aria-label={`Delete ${preset.name}`} onClick={() => askDelete(preset)}>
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
