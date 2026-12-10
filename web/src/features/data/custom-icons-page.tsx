import { createClientSessionId } from '@/shared/lib/id';
import { useCallback, useEffect, useRef, useState } from 'react';
import { MdiIcon } from '@/app/mdi-icon';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { ConfirmDialog, type ConfirmDialogRequest } from '@/features/data/confirm-dialog';
import { useCustomIconsStore } from '@/stores/customIcons';
import type { UserCustomIconInfoResponse } from '@/models/user_custom_icon.ts';
import { prepareCustomIconFile } from '@/lib/image';
import { resolveBackendAssetUrl } from '@/lib/web';
import '@/styles/legacy/data-pages.scss';
import { mdiDeleteOutline, mdiRefresh, mdiUploadOutline } from '@mdi/js';

export function CustomIconListPage() {
    const allCustomIcons = useCustomIconsStore((state) => state.allCustomIcons);
    const loadAllCustomIcons = useCustomIconsStore((state) => state.loadAllCustomIcons);
    const uploadIconToStore = useCustomIconsStore((state) => state.uploadCustomIcon);
    const deleteIconFromStore = useCustomIconsStore((state) => state.deleteCustomIcon);
    const [confirmRequest, setConfirmRequest] = useState<ConfirmDialogRequest | null>(null);
    const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
    const [uploading, setUploading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const loadIcons = useCallback((force: boolean) => {
        loadAllCustomIcons({ force }).catch((error: unknown) => {
            if (error instanceof Error && 'isUpToDate' in error) {
                return;
            }
            showSnackbarMessage(error instanceof Error ? error.message : 'Failed to load custom icons');
        });
    }, [loadAllCustomIcons]);

    useEffect(() => {
        loadIcons(false);
    }, [loadIcons]);

    async function upload(event: React.ChangeEvent<HTMLInputElement>): Promise<void> {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file || uploading) {
            return;
        }

        setUploading(true);
        try {
            // The backend only accepts PNG files of at most 256x256 pixels;
            // normalize any selected image the same way the Vue cropper does.
            const iconFile = await prepareCustomIconFile(file);
            await uploadIconToStore(iconFile, createClientSessionId());
            showSnackbarMessage('Custom icon has been uploaded');
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Failed to upload custom icon');
        } finally {
            setUploading(false);
        }
    }

    function askDelete(icon: UserCustomIconInfoResponse): void {
        setPendingDeleteId(icon.id);
        setConfirmRequest({
            title: 'Delete Custom Icon',
            message: `Are you sure you want to delete this custom icon?`,
            confirmLabel: 'Delete',
        });
    }

    async function confirmDelete(): Promise<void> {
        if (pendingDeleteId === null) {
            return;
        }
        const icon = allCustomIcons.find((candidate) => candidate.id === pendingDeleteId);
        if (!icon) {
            setPendingDeleteId(null);
            setConfirmRequest(null);
            return;
        }
        try {
            await deleteIconFromStore(icon);
            showSnackbarMessage('Custom icon has been deleted');
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Failed to delete custom icon');
        }
        setPendingDeleteId(null);
        setConfirmRequest(null);
    }

    return (
        <>
            <section className="folio-panel">
                <div className="folio-panel__title">
                    <span>Custom Icons</span>
                    <div className="ms-auto flex items-center gap-2">
                        <button
                            type="button"
                            className="folio-btn folio-btn--tonal"
                            disabled={uploading}
                            onClick={() => fileInputRef.current?.click()}
                        >
                            <MdiIcon path={mdiUploadOutline} size={18} /> Upload
                        </button>
                        <button
                            type="button"
                            className="folio-btn folio-btn--icon"
                            aria-label="Refresh"
                            onClick={() => loadIcons(true)}
                        >
                            <MdiIcon path={mdiRefresh} size={22} />
                        </button>
                    </div>
                </div>

                <hr className="folio-divider" />

                {allCustomIcons.length > 0 ? (
                    <div className="data-icon-grid">
                        {allCustomIcons.map((icon) => (
                            <div key={icon.id} className="data-icon-tile">
                                <button
                                    type="button"
                                    className="data-icon-tile__delete"
                                    aria-label="Delete custom icon"
                                    onClick={() => askDelete(icon)}
                                >
                                    <MdiIcon path={mdiDeleteOutline} size={16} />
                                </button>
                                <span className="data-icon-tile__preview">
                                    {icon.originalUrl && <img src={resolveBackendAssetUrl(icon.originalUrl)} alt="Custom icon" />}
                                </span>
                                <span className="data-icon-tile__name" title={icon.id}>
                                    {icon.id.slice(-8)}
                                </span>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="folio-panel__body">
                        <span className="text-body-medium">No available custom icons</span>
                    </div>
                )}

                <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={(event) => void upload(event)} />
            </section>

            <ConfirmDialog request={confirmRequest} onConfirm={confirmDelete} onCancel={() => setConfirmRequest(null)} />
        </>
    );
}
