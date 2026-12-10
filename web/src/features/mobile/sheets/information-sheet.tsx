import { cn } from '@/shared/lib/utils';
import { t } from '@/locales/t';
import { mdiContentCopy } from '@mdi/js';
import { MobileSheet, SheetLink, SheetPageContent } from './mobile-sheet';

export interface InformationSheetProps {
    show: boolean;
    onClose: () => void;
    title?: string;
    hint?: string;
    information: string;
    rowCount: number;
    enableCopy?: boolean;
    onCopied?: () => void;
}

export function InformationSheet({
    show,
    onClose,
    title,
    hint,
    information,
    rowCount,
    enableCopy,
    onCopied,
}: InformationSheetProps) {
    function copy(): void {
        void navigator.clipboard?.writeText(information);
        onCopied?.();
    }

    return (
        <MobileSheet show={show} onClose={onClose} className="code-information-sheet">
            <SheetPageContent className="margin-top no-padding-top">
                <div className="display-flex padding justify-content-space-between align-items-center">
                    {title && (
                        <div className="ebk-sheet-title">
                            <b>{title}</b>
                            {!hint && enableCopy && (
                                <SheetLink icon={mdiContentCopy} ariaLabel={t('Copy')} onClick={copy} />
                            )}
                        </div>
                    )}
                </div>
                <div className="padding-horizontal padding-bottom">
                    {hint && (
                        <p className="sheet-hint">
                            <span>{hint}</span>
                            {enableCopy && <SheetLink icon={mdiContentCopy} ariaLabel={t('Copy')} onClick={copy} />}
                        </p>
                    )}
                    <textarea
                        className={cn('information-content', 'always-ltr')}
                        readOnly
                        rows={rowCount}
                        value={information}
                    />
                    <div className="sheet-cancel-row">
                        <SheetLink text={t('Close')} onClick={onClose} />
                    </div>
                </div>
            </SheetPageContent>
        </MobileSheet>
    );
}
