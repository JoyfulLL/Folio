import { useRef, useState } from 'react';
import { MdiIcon } from '@/app/mdi-icon';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { ConfirmDialog, type ConfirmDialogRequest } from '@/features/data/confirm-dialog';
import '@/styles/legacy/data-pages.scss';
import {
    mdiAirplane,
    mdiBike,
    mdiCoffeeOutline,
    mdiDeleteOutline,
    mdiDogSide,
    mdiDumbbell,
    mdiGamepadVariantOutline,
    mdiGiftOutline,
    mdiMusicNoteOutline,
    mdiPawOutline,
    mdiPizza,
    mdiRefresh,
    mdiUploadOutline,
} from '@mdi/js';

interface DemoCustomIcon {
    id: number;
    name: string;
    path: string | null;
    imageUrl: string | null;
}

const INITIAL_CUSTOM_ICONS: DemoCustomIcon[] = [
    { id: 1, name: 'Coffee', path: mdiCoffeeOutline, imageUrl: null },
    { id: 2, name: 'Travel', path: mdiAirplane, imageUrl: null },
    { id: 3, name: 'Gaming', path: mdiGamepadVariantOutline, imageUrl: null },
    { id: 4, name: 'Pets', path: mdiDogSide, imageUrl: null },
    { id: 5, name: 'Fitness', path: mdiDumbbell, imageUrl: null },
    { id: 6, name: 'Gifts', path: mdiGiftOutline, imageUrl: null },
    { id: 7, name: 'Music', path: mdiMusicNoteOutline, imageUrl: null },
    { id: 8, name: 'Dining Out', path: mdiPizza, imageUrl: null },
    { id: 9, name: 'Cycling', path: mdiBike, imageUrl: null },
    { id: 10, name: 'Pet Care', path: mdiPawOutline, imageUrl: null },
];

export function CustomIconListPage() {
    const [icons, setIcons] = useState<DemoCustomIcon[]>(INITIAL_CUSTOM_ICONS);
    const [confirmRequest, setConfirmRequest] = useState<ConfirmDialogRequest | null>(null);
    const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    function upload(event: React.ChangeEvent<HTMLInputElement>): void {
        const file = event.target.files?.[0];
        if (file) {
            setIcons((current) => [
                ...current,
                {
                    id: Math.max(0, ...current.map((icon) => icon.id)) + 1,
                    name: file.name.replace(/\.[^.]+$/, ''),
                    path: null,
                    imageUrl: URL.createObjectURL(file),
                },
            ]);
            showSnackbarMessage('Custom icon has been uploaded');
        }
        event.target.value = '';
    }

    function askDelete(icon: DemoCustomIcon): void {
        setPendingDeleteId(icon.id);
        setConfirmRequest({
            title: 'Delete Custom Icon',
            message: `Are you sure you want to delete the custom icon "${icon.name}"?`,
            confirmLabel: 'Delete',
        });
    }

    function confirmDelete(): void {
        if (pendingDeleteId === null) {
            return;
        }
        setIcons((current) => current.filter((icon) => icon.id !== pendingDeleteId));
        setPendingDeleteId(null);
        setConfirmRequest(null);
        showSnackbarMessage('Custom icon has been deleted');
    }

    return (
        <>
            <section className="folio-panel">
                <div className="folio-panel__title">
                    <span>Custom Icons</span>

                    <div className="ms-auto flex items-center gap-2">
                        <button type="button" className="folio-btn folio-btn--tonal" onClick={() => fileInputRef.current?.click()}>
                            <MdiIcon path={mdiUploadOutline} size={18} /> Upload
                        </button>
                        <button
                            type="button"
                            className="folio-btn folio-btn--icon"
                            aria-label="Refresh"
                            onClick={() => showSnackbarMessage('Custom icon list has been updated')}
                        >
                            <MdiIcon path={mdiRefresh} size={22} />
                        </button>
                    </div>
                </div>

                <hr className="folio-divider" />

                {icons.length > 0 ? (
                    <div className="data-icon-grid">
                        {icons.map((icon) => (
                            <div key={icon.id} className="data-icon-tile">
                                <button
                                    type="button"
                                    className="data-icon-tile__delete"
                                    aria-label={`Delete ${icon.name}`}
                                    onClick={() => askDelete(icon)}
                                >
                                    <MdiIcon path={mdiDeleteOutline} size={16} />
                                </button>
                                <span className="data-icon-tile__preview">
                                    {icon.imageUrl ? <img src={icon.imageUrl} alt={icon.name} /> : icon.path && <MdiIcon path={icon.path} size={28} />}
                                </span>
                                <span className="data-icon-tile__name" title={icon.name}>
                                    {icon.name}
                                </span>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="folio-panel__body">
                        <span className="text-body-medium">No available custom icons</span>
                    </div>
                )}

                <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={upload} />
            </section>

            <ConfirmDialog request={confirmRequest} onConfirm={confirmDelete} onCancel={() => setConfirmRequest(null)} />
        </>
    );
}
