import { Fragment, type ReactNode } from 'react';
import { NavLink, Outlet } from 'react-router';
import { MdiIcon } from '@/app/mdi-icon';
import { PageLayout } from '@/components/desktop/page-layout';
import {
    mdiAccountOutline,
    mdiChartPieOutline,
    mdiClipboardTextClockOutline,
    mdiClipboardTextOutline,
    mdiCloudOutline,
    mdiCodeBraces,
    mdiCogOutline,
    mdiDatabaseClockOutline,
    mdiDatabaseCogOutline,
    mdiFileTableBoxOutline,
    mdiLockOpenOutline,
    mdiOnepassword,
    mdiPoundBoxOutline,
    mdiRhombusSplitOutline,
    mdiShapePlusOutline,
    mdiShieldAccountOutline,
    mdiSwapHorizontal,
} from '@mdi/js';

interface SettingsNavSection {
    title: string;
    items: Array<{ to: string; icon: string; label: string }>;
}

const SETTINGS_NAV_SECTIONS: SettingsNavSection[] = [
    {
        title: 'User Settings',
        items: [
            { to: '/settings/user/basic', icon: mdiAccountOutline, label: 'User Profile' },
            { to: '/settings/user/security', icon: mdiShieldAccountOutline, label: 'Security' },
            { to: '/settings/user/two_factor', icon: mdiOnepassword, label: 'Two-Factor Authentication' },
        ],
    },
    {
        title: 'Basis Data',
        items: [
            { to: '/category/list', icon: mdiRhombusSplitOutline, label: 'Transaction Categories' },
            { to: '/tag/list', icon: mdiPoundBoxOutline, label: 'Transaction Tags' },
            { to: '/template/list', icon: mdiClipboardTextOutline, label: 'Transaction Templates' },
            { to: '/schedule/list', icon: mdiClipboardTextClockOutline, label: 'Scheduled Transactions' },
            { to: '/custom_icon/list', icon: mdiShapePlusOutline, label: 'Custom Icons' },
            { to: '/presets/import/list', icon: mdiFileTableBoxOutline, label: 'Import Presets' },
            { to: '/settings/user/data_management', icon: mdiDatabaseCogOutline, label: 'Data Management' },
        ],
    },
    {
        title: 'Application Settings',
        items: [
            { to: '/settings/preferences', icon: mdiCogOutline, label: 'Preferences' },
            { to: '/settings/application_lock', icon: mdiLockOpenOutline, label: 'Application Lock' },
            { to: '/settings/statistics', icon: mdiChartPieOutline, label: 'Statistics Settings' },
            { to: '/settings/cloud_sync', icon: mdiCloudOutline, label: 'Settings Sync' },
            { to: '/exchange_rate', icon: mdiSwapHorizontal, label: 'Exchange Rates Data' },
            { to: '/settings/browser_cache', icon: mdiDatabaseClockOutline, label: 'Browser Cache Management' },
            { to: '/settings/developer_tools', icon: mdiCodeBraces, label: 'Developer Tools' },
        ],
    },
];

function settingsNavItems() {
    return (
        <>
            {SETTINGS_NAV_SECTIONS.map((section) => (
                <Fragment key={section.title}>
                    <li className="nav-section-title">
                        <div className="title-wrapper">
                            <span className="title-text">{section.title}</span>
                        </div>
                    </li>
                    {section.items.map((item) => (
                        <li key={item.to} className="nav-link">
                            <NavLink to={item.to} className={({ isActive }) => (isActive ? 'router-link-exact-active' : undefined)}>
                                <MdiIcon path={item.icon} size={19} className="nav-item-icon" />
                                <span className="nav-item-title text-truncate">{item.label}</span>
                            </NavLink>
                        </li>
                    ))}
                </Fragment>
            ))}
        </>
    );
}

export function SettingsPageFrame({ children }: { children: ReactNode }) {
    return (
        <PageLayout navItems={settingsNavItems()}>
            {children}
        </PageLayout>
    );
}

export function SettingsPageLayout() {
    return <SettingsPageFrame><Outlet /></SettingsPageFrame>;
}
