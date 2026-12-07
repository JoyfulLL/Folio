import { useState } from 'react';
import { MdiIcon } from '@/app/mdi-icon';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { SettingCard } from '@/features/settings/settings-controls';
import { mdiClose, mdiOnepassword } from '@mdi/js';
import '@/styles/legacy/settings-pages.scss';

const DEMO_RECOVERY_CODES = [
    'FOLIO-7K2M-9Q4X-8W1P',
    'FOLIO-3T8R-5L6N-2B9D',
    'FOLIO-1C5V-7H3J-4K8M',
    'FOLIO-9Z2S-6W4Q-1E7U',
    'FOLIO-5A8F-3D6G-7H9J',
    'FOLIO-2N4P-8M1B-5V3C',
    'FOLIO-6X9Z-1Q2W-4E7R',
    'FOLIO-4T6Y-2U8I-9O1P',
    'FOLIO-8G3H-5J7K-1L2M',
    'FOLIO-7B1N-4V6C-9X3Z',
];

export function TwoFactorSettingsPage() {
    const [enabled, setEnabled] = useState(false);
    const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
    const [showCodesDialog, setShowCodesDialog] = useState(false);

    function enable(): void {
        setEnabled(true);
        showSnackbarMessage('Two-factor authentication enabled');
    }

    function disable(): void {
        setEnabled(false);
        setRecoveryCodes([]);
        showSnackbarMessage('Two-factor authentication disabled');
    }

    function generateRecoveryCodes(): void {
        setRecoveryCodes([...DEMO_RECOVERY_CODES]);
        setShowCodesDialog(true);
        showSnackbarMessage('Recovery codes generated');
    }

    return (
        <SettingCard title="Two-Factor Authentication">
            <div className="folio-panel__body flex flex-col gap-4">
                <div className="flex items-center gap-4">
                    <span className="folio-item-icon">
                        <MdiIcon path={mdiOnepassword} size={28} />
                    </span>
                    <div className="flex min-w-0 flex-col gap-1">
                        <span className="text-body-large">
                            {enabled ? 'Two-factor authentication is enabled' : 'Two-factor authentication is disabled'}
                        </span>
                        <span className="text-body-small text-medium-emphasis">
                            Use a two-factor authentication app to add an extra layer of security to your account.
                        </span>
                    </div>
                    {!enabled && (
                        <button type="button" className="folio-btn folio-btn--primary ms-auto" onClick={enable}>
                            Enable
                        </button>
                    )}
                </div>
            </div>

            {enabled && (
                <>
                    <hr className="folio-divider" />

                    <div className="folio-panel__body flex flex-col gap-4">
                        <div className="flex flex-col gap-2">
                            <span className="text-body-large">Recovery Codes</span>
                            {recoveryCodes.length > 0 ? (
                                <div className="grid grid-cols-2 gap-2">
                                    {recoveryCodes.map((code) => (
                                        <span key={code} className="folio-chip font-mono">
                                            {code}
                                        </span>
                                    ))}
                                </div>
                            ) : (
                                <span className="text-body-medium text-medium-emphasis">
                                    No recovery codes generated yet.
                                </span>
                            )}
                        </div>
                        <div className="flex flex-wrap gap-3">
                            <button type="button" className="folio-btn" onClick={generateRecoveryCodes}>
                                Generate Recovery Codes
                            </button>
                            <button type="button" className="folio-btn folio-btn--danger" onClick={disable}>
                                Disable Two-Factor Authentication
                            </button>
                        </div>
                    </div>
                </>
            )}

            {showCodesDialog && (
                <div
                    className="folio-dialog-overlay"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            setShowCodesDialog(false);
                        }
                    }}
                >
                    <div className="folio-dialog folio-dialog--narrow" role="dialog" aria-modal="true" aria-label="Recovery Codes">
                        <div className="folio-dialog__header">
                            <h2 className="folio-dialog__title">Recovery Codes</h2>
                            <button type="button" className="icon-btn ms-auto" aria-label="Close" onClick={() => setShowCodesDialog(false)}>
                                <MdiIcon path={mdiClose} size={22} />
                            </button>
                        </div>
                        <div className="folio-dialog__content flex flex-col gap-3">
                            <span className="text-body-medium text-medium-emphasis">
                                Store these codes in a safe place. Each code can be used once to sign in to your account.
                            </span>
                            <div className="grid grid-cols-2 gap-2">
                                {recoveryCodes.map((code) => (
                                    <span key={code} className="folio-chip font-mono">
                                        {code}
                                    </span>
                                ))}
                            </div>
                        </div>
                        <div className="folio-dialog__footer">
                            <button type="button" className="folio-btn folio-btn--primary" onClick={() => setShowCodesDialog(false)}>
                                Done
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </SettingCard>
    );
}
