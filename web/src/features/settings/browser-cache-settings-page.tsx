import { useCallback, useEffect, useState } from 'react';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { SettingCard, SettingRow, SettingSwitch } from '@/features/settings/settings-controls';
import { useAppPreferences } from '@/lib/app-preferences';
import { clearAllBrowserCaches, loadBrowserCacheStatistics } from '@/lib/cache';
import type { BrowserCacheStatistics } from '@/core/cache';

const EMPTY_STATISTICS: BrowserCacheStatistics = {
    totalCacheSize: 0,
    codeCacheSize: 0,
    assetsCacheSize: 0,
    mapCacheSize: 0,
    userAvatarCacheSize: 0,
    transactionPictureCacheSize: 0,
    customIconCacheSize: 0,
    othersCacheSize: 0,
};

function formatBytes(bytes: number): string {
    if (!bytes) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    return `${(bytes / 1024 ** index).toFixed(2)} ${units[index]}`;
}

export function BrowserCacheSettingsPage() {
    const [preferences, updatePreferences] = useAppPreferences();
    const [statistics, setStatistics] = useState<BrowserCacheStatistics>(EMPTY_STATISTICS);
    const [loading, setLoading] = useState(true);
    const [clearing, setClearing] = useState(false);

    const refresh = useCallback(() => {
        setLoading(true);
        loadBrowserCacheStatistics()
            .then(setStatistics)
            .catch((error: unknown) => showSnackbarMessage(error instanceof Error ? error.message : 'Failed to load browser cache statistics'))
            .finally(() => setLoading(false));
    }, []);

    useEffect(() => { refresh(); }, [refresh]);

    async function clearCache(): Promise<void> {
        if (clearing) return;
        setClearing(true);
        try {
            await clearAllBrowserCaches();
            setStatistics(EMPTY_STATISTICS);
            showSnackbarMessage('Browser cache cleared');
            refresh();
        } catch {
            showSnackbarMessage('Failed to clear browser cache');
        } finally {
            setClearing(false);
        }
    }

    return (
        <SettingCard title="Browser Cache">
            <div className="setting-item-group">
                <SettingRow label="Total Cache Size">
                    <span className="text-body-medium">{loading ? 'Calculating…' : formatBytes(statistics.totalCacheSize)}</span>
                </SettingRow>
                <SettingRow label="Application Code">
                    <span className="text-body-medium">{loading ? '…' : formatBytes(statistics.codeCacheSize)}</span>
                </SettingRow>
                <SettingRow label="Resource Files">
                    <span className="text-body-medium">{loading ? '…' : formatBytes(statistics.assetsCacheSize)}</span>
                </SettingRow>
                <SettingRow label="Map Data">
                    <span className="text-body-medium">{loading ? '…' : formatBytes(statistics.mapCacheSize)}</span>
                </SettingRow>
                <SettingRow label="User Avatars">
                    <span className="text-body-medium">{loading ? '…' : formatBytes(statistics.userAvatarCacheSize)}</span>
                </SettingRow>
                <SettingRow label="Transaction Pictures">
                    <span className="text-body-medium">{loading ? '…' : formatBytes(statistics.transactionPictureCacheSize)}</span>
                </SettingRow>
                <SettingRow label="Custom Icons">
                    <span className="text-body-medium">{loading ? '…' : formatBytes(statistics.customIconCacheSize)}</span>
                </SettingRow>
                <SettingRow label="Clear Cache on Exit">
                    <SettingSwitch
                        checked={preferences.clearCacheOnExit}
                        onChange={(clearCacheOnExit) => updatePreferences({ clearCacheOnExit })}
                    />
                </SettingRow>
            </div>

            <hr className="folio-divider" />

            <div className="folio-panel__body text-body-medium text-medium-emphasis">
                Cached files include map data, transaction pictures and exchange rates data. Clearing the cache does not delete your transactions.
            </div>

            <div className="setting-item__footer">
                <button type="button" className="folio-btn folio-btn--tonal" disabled={clearing} onClick={() => void clearCache()}>
                    {clearing ? 'Clearing…' : 'Clear Cache'}
                </button>
            </div>
        </SettingCard>
    );
}
