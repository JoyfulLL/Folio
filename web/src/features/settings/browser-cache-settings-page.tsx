import { useState } from 'react';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { SettingCard, SettingRow, SettingSwitch } from '@/features/settings/settings-controls';

export function BrowserCacheSettingsPage() {
    const [cacheSizeMB, setCacheSizeMB] = useState(4.2);
    const [entryCount, setEntryCount] = useState(128);
    const [clearOnExit, setClearOnExit] = useState(false);
    const [clearing, setClearing] = useState(false);

    function clearCache(): void {
        if (clearing) {
            return;
        }

        setClearing(true);

        window.setTimeout(() => {
            setClearing(false);
            setCacheSizeMB(0);
            setEntryCount(0);
            showSnackbarMessage('Browser cache cleared');
        }, 900);
    }

    return (
        <SettingCard title="Browser Cache">
            <div className="setting-item-group">
                <SettingRow label="Cache Size">
                    <span className="text-body-medium">{clearing ? 'Calculating…' : `${cacheSizeMB.toFixed(1)} MB`}</span>
                </SettingRow>
                <SettingRow label="Cached Entries">
                    <span className="text-body-medium">{clearing ? '—' : entryCount}</span>
                </SettingRow>
                <SettingRow label="Clear Cache on Exit">
                    <SettingSwitch checked={clearOnExit} onChange={setClearOnExit} />
                </SettingRow>
            </div>

            <hr className="folio-divider" />

            <div className="folio-panel__body text-body-medium text-medium-emphasis">
                Cached files include map data, transaction pictures and exchange rates data. Clearing the cache does not delete your transactions.
            </div>

            <div className="setting-item__footer">
                <button type="button" className="folio-btn folio-btn--tonal" disabled={clearing} onClick={clearCache}>
                    {clearing ? 'Clearing…' : 'Clear Cache'}
                </button>
            </div>
        </SettingCard>
    );
}
