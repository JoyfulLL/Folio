import { useCallback, useEffect, useState } from 'react';
import { MdiIcon } from '@/app/mdi-icon';
import { cn } from '@/shared/lib/utils';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { SettingSwitch } from '@/features/settings/settings-controls';
import { ConfirmDialog, type ConfirmDialogRequest } from '@/features/data/confirm-dialog';
import { addTag, deleteTag, hideTag, listTags, modifyTag } from '@/api/tags';
import type { TransactionTagInfoResponse } from '@/api/types';
import '@/styles/legacy/data-pages.scss';
import { mdiClose, mdiDeleteOutline, mdiPencilOutline, mdiPlus, mdiPound, mdiRefresh } from '@mdi/js';

interface TagForm {
    name: string;
    hidden: boolean;
}

interface TagDialogProps {
    initial: TransactionTagInfoResponse | null;
    onSave: (values: TagForm) => void;
    onCancel: () => void;
}

function TagDialog({ initial, onSave, onCancel }: TagDialogProps) {
    const [name, setName] = useState(initial?.name ?? '');
    const [hidden, setHidden] = useState(initial?.hidden ?? false);

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                onCancel();
            }
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [onCancel]);

    const invalid = !name.trim();

    return (
        <div
            className="folio-dialog-overlay"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                    onCancel();
                }
            }}
        >
            <div className="folio-dialog data-dialog" role="dialog" aria-modal="true" aria-label={initial ? 'Edit Tag' : 'Add Tag'}>
                <div className="folio-dialog__header">
                    <h2 className="folio-dialog__title">{initial ? 'Edit Tag' : 'Add Tag'}</h2>
                    <button type="button" className="icon-btn ms-auto" aria-label="Close" onClick={onCancel}>
                        <MdiIcon path={mdiClose} size={22} />
                    </button>
                </div>

                <div className="folio-dialog__body">
                    <div className="folio-dialog__content">
                        <div className="folio-dialog__fields">
                            <div className="folio-dialog__field folio-dialog__field--full">
                                <span className="folio-dialog__field-label">Tag Title</span>
                                <label className="folio-field">
                                    <MdiIcon path={mdiPound} size={18} className="opacity-60" />
                                    <input
                                        type="text"
                                        placeholder="Tag title"
                                        value={name}
                                        onChange={(event) => setName(event.target.value)}
                                    />
                                </label>
                            </div>

                            <div className="folio-dialog__field folio-dialog__field--full">
                                <span className="folio-dialog__field-label">Status</span>
                                <div className="flex items-center gap-2">
                                    <SettingSwitch checked={!hidden} onChange={(checked) => setHidden(!checked)} />
                                    <span className="text-body-medium">{hidden ? 'Hidden' : 'Visible'}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="folio-dialog__footer">
                    <button
                        type="button"
                        className="folio-btn folio-btn--primary"
                        disabled={invalid}
                        title={invalid ? 'Please input the tag title' : undefined}
                        onClick={() => onSave({ name: name.trim(), hidden })}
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

export function TagListPage() {
    const [tags, setTags] = useState<TransactionTagInfoResponse[]>([]);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingTag, setEditingTag] = useState<TransactionTagInfoResponse | null>(null);
    const [confirmRequest, setConfirmRequest] = useState<ConfirmDialogRequest | null>(null);
    const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

    const loadTags = useCallback(async () => {
        try {
            setTags(await listTags());
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Failed to load tags');
        }
    }, []);

    useEffect(() => {
        void loadTags();
    }, [loadTags]);

    function openAddDialog(): void {
        setEditingTag(null);
        setDialogOpen(true);
    }

    function openEditDialog(tag: TransactionTagInfoResponse): void {
        setEditingTag(tag);
        setDialogOpen(true);
    }

    async function save(values: TagForm): Promise<void> {
        try {
            if (editingTag) {
                await modifyTag({ id: editingTag.id, groupId: editingTag.groupId, name: values.name });
                if (values.hidden !== editingTag.hidden) {
                    await hideTag({ id: editingTag.id, hidden: values.hidden });
                }
                showSnackbarMessage('Tag has been updated');
            } else {
                const created = await addTag({ groupId: '0', name: values.name });
                if (values.hidden) {
                    await hideTag({ id: created.id, hidden: true });
                }
                showSnackbarMessage('Tag has been added');
            }
            await loadTags();
            setDialogOpen(false);
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Failed to save tag');
        }
    }

    function askDelete(tag: TransactionTagInfoResponse): void {
        setPendingDeleteId(tag.id);
        setConfirmRequest({
            title: 'Delete Tag',
            message: `Are you sure you want to delete the tag "${tag.name}"?`,
            confirmLabel: 'Delete',
        });
    }

    async function confirmDelete(): Promise<void> {
        if (pendingDeleteId === null) {
            return;
        }
        try {
            await deleteTag(pendingDeleteId);
            showSnackbarMessage('Tag has been deleted');
            await loadTags();
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Failed to delete tag');
        }
        setPendingDeleteId(null);
        setConfirmRequest(null);
    }

    return (
        <>
            <section className="folio-panel">
                <div className="folio-panel__title">
                    <span>Transaction Tags</span>

                    <div className="ms-auto flex items-center gap-2">
                        <button type="button" className="folio-btn folio-btn--tonal" onClick={openAddDialog}>
                            <MdiIcon path={mdiPlus} size={18} /> Add Tag
                        </button>
                        <button
                            type="button"
                            className="folio-btn folio-btn--icon"
                            aria-label="Refresh"
                            onClick={() => void loadTags()}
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
                                <th>Tag Title</th>
                                <th>Status</th>
                                <th className="data-col-actions">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {tags.map((tag) => (
                                <tr key={tag.id}>
                                    <td>
                                        <div className="data-cell-icon">
                                            <MdiIcon path={mdiPound} size={20} className="opacity-70" />
                                            <span className="data-cell-main">{tag.name}</span>
                                        </div>
                                    </td>
                                    <td>
                                        <span className={cn('folio-chip', tag.hidden && 'data-chip--hidden')}>
                                            {tag.hidden ? 'Hidden' : 'Visible'}
                                        </span>
                                    </td>
                                    <td className="data-col-actions">
                                        <div className="data-actions">
                                            <button
                                                type="button"
                                                className="folio-btn folio-btn--icon"
                                                aria-label={`Edit ${tag.name}`}
                                                onClick={() => openEditDialog(tag)}
                                            >
                                                <MdiIcon path={mdiPencilOutline} size={18} />
                                            </button>
                                            <button
                                                type="button"
                                                className="folio-btn folio-btn--icon"
                                                aria-label={`Delete ${tag.name}`}
                                                onClick={() => askDelete(tag)}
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

            {dialogOpen && <TagDialog initial={editingTag} onSave={save} onCancel={() => setDialogOpen(false)} />}

            <ConfirmDialog request={confirmRequest} onConfirm={confirmDelete} onCancel={() => setConfirmRequest(null)} />
        </>
    );
}
