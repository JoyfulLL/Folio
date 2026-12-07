import { Link, NavLink, useNavigate } from 'react-router';
import { MdiIcon } from '@/app/mdi-icon';
import { Menu } from '@/shared/components/menu';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { useThemeStore, type ThemeMode } from '@/stores/theme';
import { useSettingsStore } from '@/stores/settings';
import { useTransactionsStore } from '@/stores/transactions';
import { useAuthStore } from '@/stores/auth';
import { cn } from '@/shared/lib/utils';
import {
    mdiAccount,
    mdiAccountOutline,
    mdiCellphone,
    mdiChartPie,
    mdiChartPieOutline,
    mdiCogOutline,
    mdiCompass,
    mdiCompassOutline,
    mdiCreditCard,
    mdiCreditCardOutline,
    mdiHome,
    mdiHomeOutline,
    mdiListBox,
    mdiListBoxOutline,
    mdiLockOutline,
    mdiLogout,
    mdiPlus,
    mdiThemeLightDark,
    mdiWeatherNight,
    mdiWeatherSunny,
} from '@mdi/js';

export interface NavItem {
    to: string;
    label: string;
    icon: string;
    activeIcon: string;
    end?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
    { to: '/', label: 'Home', icon: mdiHomeOutline, activeIcon: mdiHome, end: true },
    { to: '/transaction/list', label: 'Transactions', icon: mdiListBoxOutline, activeIcon: mdiListBox },
    { to: '/statistics/transaction', label: 'Reports', icon: mdiChartPieOutline, activeIcon: mdiChartPie },
    { to: '/insights/explorer', label: 'Insights Explorer', icon: mdiCompassOutline, activeIcon: mdiCompass },
    { to: '/account/list', label: 'Accounts', icon: mdiCreditCardOutline, activeIcon: mdiCreditCard },
];

const THEME_ICONS: Record<ThemeMode, string> = {
    light: mdiWeatherSunny,
    dark: mdiWeatherNight,
    system: mdiThemeLightDark,
};

const THEME_NEXT: Record<ThemeMode, ThemeMode> = {
    light: 'dark',
    dark: 'system',
    system: 'light',
};

const THEME_LABELS: Record<ThemeMode, string> = {
    light: 'Switch to dark theme',
    dark: 'Switch to system theme',
    system: 'Switch to light theme',
};

export function NavIconLinks({ className }: { className?: string }) {
    const navigate = useNavigate();
    const openAddDialog = useTransactionsStore((state) => state.openAddDialog);
    const showAddButton = useSettingsStore((state) => state.showAddTransactionButtonInDesktopNavbar);
    const showInsightsExplorer = useSettingsStore((state) => state.showInsightsExplorerButtonInDesktopNavbar);

    return (
        <nav className={cn('folio-navbar__nav', className)}>
            {NAV_ITEMS.filter((item) => item.to !== '/insights/explorer' || showInsightsExplorer).map((item) => (
                <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    aria-label={item.label}
                    className={({ isActive }) => cn('folio-nav-btn', isActive && 'folio-nav-btn--active')}
                >
                    {({ isActive }) => <MdiIcon path={isActive ? item.activeIcon : item.icon} size={22} />}
                </NavLink>
            ))}
            {showAddButton && (
                <button
                    type="button"
                    className="folio-nav-btn folio-nav-add ms-1"
                    aria-label="Add transaction"
                    onClick={() => {
                        navigate('/transaction/list');
                        openAddDialog();
                    }}
                >
                    <MdiIcon path={mdiPlus} size={22} />
                </button>
            )}
        </nav>
    );
}

export function NavbarRightActions() {
    const navigate = useNavigate();
    const mode = useThemeStore((state) => state.mode);
    const setMode = useThemeStore((state) => state.setMode);
    const user = useAuthStore((state) => state.user);
    const logout = useAuthStore((state) => state.logout);

    return (
        <div className="ms-auto flex shrink-0 items-center gap-1">
            <button type="button" className="folio-nav-btn" aria-label="Mobile interface">
                <MdiIcon path={mdiCellphone} size={20} />
            </button>
            <button
                type="button"
                className="folio-nav-btn"
                aria-label={THEME_LABELS[mode]}
                onClick={() => setMode(THEME_NEXT[mode])}
            >
                <MdiIcon path={THEME_ICONS[mode]} size={20} />
            </button>
            <Menu
                portal
                align="end"
                trigger={({ toggle }) => (
                    <button type="button" className="folio-nav-btn" aria-label="Account" onClick={toggle}>
                        <MdiIcon path={mdiAccount} size={22} />
                    </button>
                )}
            >
                {(close) => (
                    <>
                        <div className="px-2.5 py-1.5 text-body-medium text-medium-emphasis">
                            {user?.nickname || user?.username || user?.email || 'Folio User'}
                        </div>
                        <hr className="folio-divider" />
                        <button
                            type="button"
                            className="folio-menu__item"
                            onClick={() => {
                                close();
                                navigate('/settings/user/basic');
                            }}
                        >
                            <MdiIcon path={mdiAccountOutline} size={18} />
                            User Profile
                        </button>
                        <button
                            type="button"
                            className="folio-menu__item"
                            onClick={() => {
                                close();
                                navigate('/settings/preferences');
                            }}
                        >
                            <MdiIcon path={mdiCogOutline} size={18} />
                            Settings
                        </button>
                        <hr className="folio-divider" />
                        <button
                            type="button"
                            className="folio-menu__item"
                            onClick={() => {
                                close();
                                showSnackbarMessage('Application lock is not available in the demo');
                            }}
                        >
                            <MdiIcon path={mdiLockOutline} size={18} />
                            Lock Application
                        </button>
                        <button
                            type="button"
                            className="folio-menu__item"
                            onClick={() => {
                                close();
                                void logout().then(() => navigate('/login'));
                            }}
                        >
                            <MdiIcon path={mdiLogout} size={18} />
                            Log Out
                        </button>
                    </>
                )}
            </Menu>
        </div>
    );
}

export function TopNavbar() {
    return (
        <header className="folio-navbar">
            <Link to="/" className="folio-navbar__brand shrink-0">
                <img src="/img/folio-192.png" alt="" className="size-7 shrink-0 rounded-md" />
                <span className="folio-navbar__title">Folio</span>
            </Link>

            <NavIconLinks />

            <NavbarRightActions />
        </header>
    );
}
