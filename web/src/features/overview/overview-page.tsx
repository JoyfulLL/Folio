import { useMemo } from 'react';
import { DEFAULT_DESKTOP_OVERVIEW_LAYOUT } from '@/consts/overview_layout';
import { cloneDesktopOverviewLayout, parseDesktopOverviewLayout } from '@/lib/overview_layout';
import { useSettingsStore } from '@/stores/settings';
import { OverviewDashboard } from './overview-dashboard';

export function OverviewPage() {
    const savedLayout = useSettingsStore((state) => state.desktopOverviewPageLayout);

    const layout = useMemo(() => {
        if (!savedLayout) {
            return cloneDesktopOverviewLayout(DEFAULT_DESKTOP_OVERVIEW_LAYOUT);
        }

        try {
            return parseDesktopOverviewLayout(savedLayout);
        } catch {
            return cloneDesktopOverviewLayout(DEFAULT_DESKTOP_OVERVIEW_LAYOUT);
        }
    }, [savedLayout]);

    return <OverviewDashboard layout={layout} />;
}
