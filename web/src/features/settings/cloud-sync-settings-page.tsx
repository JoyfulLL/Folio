import { useState } from 'react';
import { MdiIcon } from '@/app/mdi-icon';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { SettingCard, SettingRow, SettingSwitch } from '@/features/settings/settings-controls';
import { mdiCloudOutline } from '@mdi/js';

export function CloudSyncSettingsPage() {
    const [connected, setConnected] = useState(false);
    const [autoSync, setAutoSync] = useState(false);
    const [lastSync, setLastSync] = useState<string | null>(null);

    function connect(): void {
        setConnected(true);
        showSnackbarMessage('Cloud sync account connected');
    }

    function disconnect(): void {
        setConnected(false);
        setLastSync(null);
        showSnackbarMessage('Cloud sync disconnected');
    }

    function syncNow(): void {
        const syncTime = new Date().toLocaleString();
        setLastSync(syncTime);
        showSnackbarMessage('Sync completed');
    }

    return (
        <div className="flex flex-col gap-4">
            <SettingCard title="Sync Account">
                <div className="folio-panel__body flex flex-col gap-4">
                    {connected ? (
                        <div className="flex flex-wrap items-center gap-3">
                            <span className="folio-item-icon">
                                <MdiIcon path={mdiCloudOutline} size={24} />
                            </span>
                            <span className="folio-chip">demo@folio.app</span>
                            <span className="text-body-small text-medium-emphasis">Synced via Folio Cloud</span>
                            <button type="button" className="folio-btn ms-auto" onClick={disconnect}>
                                Disconnect
                            </button>
                        </div>
                    ) : (
                        <div className="flex flex-wrap items-center gap-4">
                            <span className="folio-item-icon">
                                <MdiIcon path={mdiCloudOutline} size={24} />
                            </span>
                            <div className="flex min-w-0 flex-col gap-1">
                                <span className="text-body-large">Cloud sync is not connected</span>
                                <span className="text-body-small text-medium-emphasis">
                                    Connect a Folio Cloud account to keep your settings in sync across devices.
                                </span>
                            </div>
                            <button type="button" className="folio-btn folio-btn--primary ms-auto" onClick={connect}>
                                Connect
                            </button>
                        </div>
                    )}
                </div>
            </SettingCard>

            <SettingCard title="Sync Options">
                <SettingRow label="Auto Sync">
                    <SettingSwitch checked={autoSync} onChange={setAutoSync} />
                </SettingRow>

                <hr className="folio-divider" />

                <div className="folio-panel__body flex flex-wrap items-center gap-4">
                    <button type="button" className="folio-btn" onClick={syncNow}>
                        Sync Now
                    </button>
                    <span className="text-body-small text-medium-emphasis">
                        {lastSync ? `Last sync: ${lastSync}` : 'Last sync: Never'}
                    </span>
                </div>
            </SettingCard>
        </div>
    );
}
