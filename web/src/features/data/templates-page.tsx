import { useCallback, useEffect, useRef, useState } from 'react';
import { MdiIcon } from '@/app/mdi-icon';
import { cn } from '@/shared/lib/utils';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { Menu } from '@/shared/components/menu';
import { ConfirmDialog, type ConfirmDialogRequest } from '@/features/data/confirm-dialog';
import { AddTransactionDialog, type TransactionTemplateEditTarget } from '@/features/transactions/add-transaction-dialog';
import {
    deleteTemplate,
    hideTemplate,
    listTemplates,
    moveTemplates,
    TEMPLATE_TYPE_NORMAL,
    TEMPLATE_TYPE_SCHEDULE,
} from '@/api/templates';
import type { TransactionTemplateInfoResponse } from '@/api/types';
import '@/styles/legacy/data-pages.scss';
import {
    mdiClockTimeNineOutline,
    mdiDeleteOutline,
    mdiDotsVertical,
    mdiDrag,
    mdiEyeOffOutline,
    mdiEyeOutline,
    mdiPencilOutline,
    mdiPlus,
    mdiRefresh,
    mdiTextBoxOutline,
} from '@mdi/js';

function errorText(error: unknown, fallback: string): string {
    return error instanceof Error ? error.message : fallback;
}

function TemplateList({ schedule }: { schedule: boolean }) {
    const templateType = schedule ? TEMPLATE_TYPE_SCHEDULE : TEMPLATE_TYPE_NORMAL;
    const [templates, setTemplates] = useState<TransactionTemplateInfoResponse[]>([]);
    const [loading, setLoading] = useState(true);
    const [showHidden, setShowHidden] = useState(false);
    const [dialogTarget, setDialogTarget] = useState<TransactionTemplateEditTarget | null>(null);
    const [confirmRequest, setConfirmRequest] = useState<ConfirmDialogRequest | null>(null);
    const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
    const [orderModified, setOrderModified] = useState(false);
    const [saving, setSaving] = useState(false);
    const dragIndexRef = useRef<number | null>(null);

    const loadTemplates = useCallback(async (force = false): Promise<void> => {
        if (force) {
            setLoading(true);
        }
        try {
            const rows = await listTemplates(templateType);
            setTemplates(rows);
            setOrderModified(false);
            if (force) {
                showSnackbarMessage('Template list has been updated');
            }
        } catch (error) {
            showSnackbarMessage(errorText(error, 'Failed to load templates'));
        } finally {
            setLoading(false);
        }
    }, [templateType]);

    useEffect(() => {
        void loadTemplates();
    }, [loadTemplates]);

    const visibleTemplates = showHidden ? templates : templates.filter((template) => !template.hidden);

    function openAddDialog(): void {
        setDialogTarget({ templateType });
    }

    function openEditDialog(template: TransactionTemplateInfoResponse): void {
        setDialogTarget({ id: template.id, templateType: template.templateType });
    }

    async function toggleHidden(template: TransactionTemplateInfoResponse): Promise<void> {
        try {
            await hideTemplate({ id: template.id, hidden: !template.hidden });
            await loadTemplates();
        } catch (error) {
            showSnackbarMessage(errorText(error, 'Failed to update template'));
        }
    }

    function askDelete(template: TransactionTemplateInfoResponse): void {
        setPendingDeleteId(template.id);
        setConfirmRequest({
            title: schedule ? 'Delete Scheduled Transaction' : 'Delete Template',
            message: schedule
                ? `Are you sure you want to delete the scheduled transaction "${template.name}"?`
                : 'Are you sure you want to delete this template?',
            confirmLabel: 'Delete',
        });
    }

    async function confirmDelete(): Promise<void> {
        if (pendingDeleteId === null) {
            return;
        }
        try {
            await deleteTemplate(pendingDeleteId);
            showSnackbarMessage(schedule ? 'Scheduled transaction has been deleted' : 'Template has been deleted');
            await loadTemplates();
        } catch (error) {
            showSnackbarMessage(errorText(error, 'Failed to delete template'));
        }
        setPendingDeleteId(null);
        setConfirmRequest(null);
    }

    function handleDrop(targetTemplate: TransactionTemplateInfoResponse): void {
        const from = dragIndexRef.current;
        dragIndexRef.current = null;
        const to = templates.findIndex((template) => template.id === targetTemplate.id);
        if (from === null || to < 0 || from === to) {
            return;
        }

        setTemplates((current) => {
            const next = [...current];
            const [moved] = next.splice(from, 1);
            next.splice(to, 0, moved);
            return next;
        });
        setOrderModified(true);
    }

    async function saveDisplayOrder(): Promise<void> {
        if (!orderModified) {
            return;
        }
        setSaving(true);
        try {
            await moveTemplates(templates.map((template, index) => ({ id: template.id, displayOrder: index + 1 })));
            await loadTemplates();
        } catch (error) {
            showSnackbarMessage(errorText(error, 'Unable to move template'));
        } finally {
            setSaving(false);
        }
    }

    const closeDialog = (): void => {
        setDialogTarget(null);
        void loadTemplates();
    };

    return (
        <>
            <section className="folio-panel">
                <div className="folio-panel__title">
                    <span>{schedule ? 'Scheduled Transactions' : 'Transaction Templates'}</span>
                    <button type="button" className="folio-btn folio-btn--tonal ms-3" disabled={loading || saving} onClick={openAddDialog}>
                        <MdiIcon path={mdiPlus} size={18} /> Add
                    </button>
                    {orderModified && (
                        <button type="button" className="folio-btn folio-btn--primary ms-3" disabled={loading || saving} onClick={() => void saveDisplayOrder()}>
                            Save Display Order
                        </button>
                    )}
                    <button
                        type="button"
                        className="folio-btn folio-btn--icon ms-2"
                        aria-label="Refresh"
                        disabled={loading || saving}
                        onClick={() => void loadTemplates(true)}
                    >
                        <MdiIcon path={mdiRefresh} size={22} />
                    </button>
                    <Menu
                        className="ms-auto"
                        align="end"
                        trigger={({ toggle }) => (
                            <button type="button" className="folio-btn folio-btn--icon" aria-label="More" disabled={loading || saving} onClick={toggle}>
                                <MdiIcon path={mdiDotsVertical} size={22} />
                            </button>
                        )}
                    >
                        {(close) => (
                            <>
                                {!showHidden ? (
                                    <button type="button" className="folio-menu__item" onClick={() => { close(); setShowHidden(true); }}>
                                        Show Hidden Transaction Templates
                                    </button>
                                ) : (
                                    <button type="button" className="folio-menu__item" onClick={() => { close(); setShowHidden(false); }}>
                                        Hide Hidden Transaction Templates
                                    </button>
                                )}
                            </>
                        )}
                    </Menu>
                </div>
                <hr className="folio-divider" />
                <div className="folio-table-wrap">
                    <table className="folio-table template-table">
                        <thead>
                            <tr>
                                <th>
                                    <div className="flex items-center">
                                        <span>Template Name</span>
                                        <span className="ms-auto">Operation</span>
                                    </div>
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading && templates.length === 0 && (
                                <tr>
                                    <td className="data-empty-cell">Loading…</td>
                                </tr>
                            )}
                            {!loading && visibleTemplates.length === 0 && (
                                <tr>
                                    <td className="data-empty-cell">
                                        {schedule
                                            ? 'No available scheduled transactions'
                                            : 'No available template. Once you add templates, you can quickly add a new transaction using the dropdown menu of the Add button on the transaction list page'}
                                    </td>
                                </tr>
                            )}
                            {visibleTemplates.map((template) => {
                                const index = templates.findIndex((item) => item.id === template.id);
                                return (
                                    <tr
                                        key={template.id}
                                        className="template-table-row"
                                        draggable={!loading && !saving && visibleTemplates.length > 1}
                                        onDragStart={(event) => {
                                            dragIndexRef.current = index;
                                            event.dataTransfer.effectAllowed = 'move';
                                        }}
                                        onDragOver={(event) => event.preventDefault()}
                                        onDrop={() => handleDrop(template)}
                                    >
                                        <td>
                                            <div className="flex items-center">
                                                <span className={cn('template-row-icon', template.hidden && 'template-row-icon--hidden')}>
                                                    <MdiIcon path={schedule ? mdiClockTimeNineOutline : mdiTextBoxOutline} size={20} />
                                                    {template.hidden && (
                                                        <span className="template-row-hidden-badge" title="Hidden">
                                                            <MdiIcon path={mdiEyeOffOutline} size={12} />
                                                        </span>
                                                    )}
                                                </span>
                                                <span className="template-row-name">{template.name}</span>
                                                <span className="ms-auto template-row-actions">
                                                    <button type="button" className="folio-btn folio-btn--text" disabled={loading || saving} onClick={() => void toggleHidden(template)}>
                                                        <MdiIcon path={template.hidden ? mdiEyeOutline : mdiEyeOffOutline} size={18} />
                                                        {template.hidden ? 'Show' : 'Hide'}
                                                    </button>
                                                    <button type="button" className="folio-btn folio-btn--text" disabled={loading || saving} onClick={() => openEditDialog(template)}>
                                                        <MdiIcon path={mdiPencilOutline} size={18} />
                                                        Edit
                                                    </button>
                                                    <button type="button" className="folio-btn folio-btn--text" disabled={loading || saving} onClick={() => askDelete(template)}>
                                                        <MdiIcon path={mdiDeleteOutline} size={18} />
                                                        Delete
                                                    </button>
                                                </span>
                                                <span className="ms-2 template-row-drag">
                                                    <MdiIcon path={mdiDrag} size={20} />
                                                </span>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </section>
            {dialogTarget && (
                <AddTransactionDialog template={dialogTarget} onClose={closeDialog} />
            )}
            <ConfirmDialog request={confirmRequest} onConfirm={confirmDelete} onCancel={() => setConfirmRequest(null)} />
        </>
    );
}

export function TemplateListPage() {
    return <TemplateList schedule={false} />;
}

export function ScheduleListPage() {
    return <TemplateList schedule />;
}
