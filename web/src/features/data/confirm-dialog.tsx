import { MdiIcon } from '@/app/mdi-icon';
import { cn } from '@/shared/lib/utils';
import { mdiClose } from '@mdi/js';
import '@/styles/legacy/data-pages.scss';

export interface ConfirmDialogRequest {
    title: string;
    message: string;
    confirmLabel: string;
}

interface ConfirmDialogProps {
    request: ConfirmDialogRequest | null;
    onConfirm: () => void;
    onCancel: () => void;
}

export function ConfirmDialog({ request, onConfirm, onCancel }: ConfirmDialogProps) {
    if (!request) {
        return null;
    }

    return (
        <div
            className="folio-dialog-overlay"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                    onCancel();
                }
            }}
        >
            <div className="folio-dialog data-dialog" role="dialog" aria-modal="true" aria-label={request.title}>
                <div className="folio-dialog__header">
                    <h2 className="folio-dialog__title">{request.title}</h2>
                    <button type="button" className="icon-btn ms-auto" aria-label="Close" onClick={onCancel}>
                        <MdiIcon path={mdiClose} size={22} />
                    </button>
                </div>

                <div className="folio-dialog__body">
                    <div className="folio-dialog__content">
                        <p className={cn('data-confirm-message')}>{request.message}</p>
                    </div>
                </div>

                <div className="folio-dialog__footer">
                    <button type="button" className="folio-btn folio-btn--primary" onClick={onConfirm}>
                        {request.confirmLabel}
                    </button>
                    <button type="button" className="folio-btn folio-btn--tonal" onClick={onCancel}>
                        Cancel
                    </button>
                </div>
            </div>
        </div>
    );
}
