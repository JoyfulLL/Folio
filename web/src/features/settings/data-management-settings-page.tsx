import { useRef, useState } from 'react';
import { MdiIcon } from '@/app/mdi-icon';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { SettingCard } from '@/features/settings/settings-controls';
import { mdiAlertOutline, mdiClose } from '@mdi/js';
import '@/styles/legacy/settings-pages.scss';

export function DataManagementSettingsPage() {
    const importInputRef = useRef<HTMLInputElement>(null);
    const [showClearDialog, setShowClearDialog] = useState(false);

    function handleImportFile(event: React.ChangeEvent<HTMLInputElement>): void {
        const file = event.target.files?.[0];

        if (file) {
            showSnackbarMessage(`Data imported from ${file.name}`);
        }

        event.target.value = '';
    }

    function confirmClearAllData(): void {
        setShowClearDialog(false);
        showSnackbarMessage('All data cleared');
    }

    return (
        <div className="flex flex-col gap-4">
            <SettingCard title="Data Export">
                <div className="folio-panel__body flex flex-col gap-4">
                    <span className="text-body-large text-medium-emphasis">
                        Export all transaction data to a file.
                    </span>
                    <div className="flex flex-wrap gap-3">
                        <button
                            type="button"
                            className="folio-btn folio-btn--primary"
                            onClick={() => showSnackbarMessage('Data exported')}
                        >
                            Export All Data
                        </button>
                    </div>
                </div>
            </SettingCard>

            <SettingCard title="Data Import">
                <div className="folio-panel__body flex flex-col gap-4">
                    <span className="text-body-large text-medium-emphasis">
                        Import transaction data from a CSV or TSV file.
                    </span>
                    <div className="flex flex-wrap gap-3">
                        <button type="button" className="folio-btn" onClick={() => importInputRef.current?.click()}>
                            Import Data
                        </button>
                    </div>
                    <input
                        ref={importInputRef}
                        type="file"
                        accept=".csv,.tsv,text/csv,text/tab-separated-values"
                        className="hidden"
                        onChange={handleImportFile}
                    />
                </div>
            </SettingCard>

            <SettingCard title="Danger Zone">
                <div className="folio-panel__body flex flex-col gap-4">
                    <span className="text-body-large text-medium-emphasis">
                        You CANNOT undo this action. "Clear All Data" will clear your accounts, transaction categories, tags and transactions data.
                    </span>
                    <div className="flex flex-wrap gap-3">
                        <button type="button" className="folio-btn folio-btn--danger" onClick={() => setShowClearDialog(true)}>
                            Clear All Data
                        </button>
                    </div>
                </div>

                {showClearDialog && (
                    <div
                        className="folio-dialog-overlay"
                        onMouseDown={(event) => {
                            if (event.target === event.currentTarget) {
                                setShowClearDialog(false);
                            }
                        }}
                    >
                        <div className="folio-dialog folio-dialog--narrow" role="dialog" aria-modal="true" aria-label="Clear All Data">
                            <div className="folio-dialog__header">
                                <h2 className="folio-dialog__title">Clear All Data</h2>
                                <button type="button" className="icon-btn ms-auto" aria-label="Close" onClick={() => setShowClearDialog(false)}>
                                    <MdiIcon path={mdiClose} size={22} />
                                </button>
                            </div>
                            <div className="folio-dialog__content flex flex-col gap-3">
                                <div className="flex items-center gap-2">
                                    <MdiIcon path={mdiAlertOutline} size={22} className="text-red-600" />
                                    <span className="text-body-large">
                                        Are you sure you want to clear all data?
                                    </span>
                                </div>
                                <span className="text-body-medium text-medium-emphasis">
                                    All accounts, transaction categories, tags and transactions will be permanently deleted. You CANNOT undo this action.
                                </span>
                            </div>
                            <div className="folio-dialog__footer">
                                <button type="button" className="folio-btn folio-btn--danger" onClick={confirmClearAllData}>
                                    Clear All Data
                                </button>
                                <button type="button" className="folio-btn folio-btn--tonal" onClick={() => setShowClearDialog(false)}>
                                    Cancel
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </SettingCard>
        </div>
    );
}
