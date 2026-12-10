import { useEffect, useState } from 'react';
import { MdiIcon } from '@/app/mdi-icon';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { SettingCard, SettingRow, SettingSwitch } from '@/features/settings/settings-controls';
import { useAuthStore } from '@/stores/auth';
import { useSettingsStore } from '@/stores/settings';
import { disableCloudSettings, getCloudSettings, updateCloudSettings } from '@/api/settings';
import { mdiCloudOutline } from '@mdi/js';

export function CloudSyncSettingsPage() {
    const [connected, setConnected] = useState(false);
    const [autoSync, setAutoSync] = useState(false);
    const [lastSync, setLastSync] = useState<string | null>(null);
    const user = useAuthStore((state) => state.user);
    const settings = useSettingsStore();

    useEffect(() => {
        void getCloudSettings()
            .then((result) => setConnected(result !== false))
            .catch(() => setConnected(false));
    }, []);

    function connect(): void {
        void getCloudSettings()
            .then((result) => {
                if (result === false) {
                    showSnackbarMessage('Cloud sync is not enabled on this server');
                    return;
                }
                setConnected(true);
                showSnackbarMessage('Cloud sync account connected');
            })
            .catch((error: unknown) => {
                showSnackbarMessage(error instanceof Error ? error.message : 'Failed to connect cloud sync');
            });
    }

    function disconnect(): void {
        void disableCloudSettings()
            .then(() => {
                setConnected(false);
                setLastSync(null);
                showSnackbarMessage('Cloud sync disconnected');
            })
            .catch((error: unknown) => {
                showSnackbarMessage(error instanceof Error ? error.message : 'Failed to disconnect cloud sync');
            });
    }

    function syncNow(): void {
        void updateCloudSettings({
            settings: [
                {
                    settingKey: 'showAddTransactionButtonInDesktopNavbar',
                    settingValue: JSON.stringify(settings.showAddTransactionButtonInDesktopNavbar),
                },
                {
                    settingKey: 'showInsightsExplorerButtonInDesktopNavbar',
                    settingValue: JSON.stringify(settings.showInsightsExplorerButtonInDesktopNavbar),
                },
                {
                    settingKey: 'totalAmountExcludeAccountIds',
                    settingValue: JSON.stringify(settings.excludedAccountIdsInTotal),
                },
            ],
            fullUpdate: false,
        })
            .then(() => {
                setLastSync(new Date().toLocaleString());
                showSnackbarMessage('Sync completed');
            })
            .catch((error: unknown) => {
                showSnackbarMessage(error instanceof Error ? error.message : 'Failed to sync settings');
            });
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
                            <span className="folio-chip">{user?.email || user?.username || 'Folio user'}</span>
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
