import { useEffect, useState } from 'react';
import moment from 'moment';
import { useNavigate } from 'react-router';
import { getLatestExchangeRates } from '@/api/exchangeRates';
import { MdiIcon } from '@/app/mdi-icon';
import { Menu } from '@/shared/components/menu';
import { cn } from '@/shared/lib/utils';
import { isUserScheduledTransactionEnabled } from '@/lib/server_settings';
import { useAuthStore } from '@/stores/auth';
import { useSettingsStore } from '@/stores/settings';
import { useThemeStore, type ThemeMode } from '@/stores/theme';
import { MobileListGroup, MobileRow } from '@/features/mobile/mobile-ui';
import {
    SelectRow,
    ToggleRow,
    useMobileSettings,
} from '@/features/mobile/mobile-settings-detail-pages';
import { ALL_TIMEZONES } from '@/lib/timezones';
import packageInfo from '../../../package.json';
import {
    mdiAccountOutline,
    mdiCheck,
    mdiChevronRight,
    mdiThemeLightDark,
    mdiWeatherNight,
    mdiWeatherSunny,
} from '@mdi/js';

const THEME_OPTIONS: Array<{ value: ThemeMode; label: string; icon: string }> = [
    { value: 'light', label: 'Light', icon: mdiWeatherSunny },
    { value: 'dark', label: 'Dark', icon: mdiWeatherNight },
    { value: 'system', label: 'System', icon: mdiThemeLightDark },
];

export function MobileSettingsPage() {
    const navigate = useNavigate();
    const user = useAuthStore((state) => state.user);
    const logout = useAuthStore((state) => state.logout);
    const setForceDesktop = useSettingsStore((state) => state.setForceDesktop);
    const setMobilePreview = useSettingsStore((state) => state.setMobilePreview);
    const mode = useThemeStore((state) => state.mode);
    const setMode = useThemeStore((state) => state.setMode);
    const appLocked = useSettingsStore((state) => state.appLocked);
    const [values, update] = useMobileSettings();
    const [confirmLogout, setConfirmLogout] = useState(false);
    const [confirmDesktop, setConfirmDesktop] = useState(false);
    const [exchangeRatesDate, setExchangeRatesDate] = useState('');

    useEffect(() => {
        let active = true;
        void getLatestExchangeRates()
            .then((result) => {
                if (active && result.updateTime) {
                    setExchangeRatesDate(moment.unix(result.updateTime).format('LL'));
                }
            })
            .catch(() => undefined);
        return () => { active = false; };
    }, []);

    const themeLabel = THEME_OPTIONS.find((option) => option.value === mode)?.label ?? 'System';

    return (
        <div className="mobile-settings">
            <div className="mobile-page-content">
                <MobileListGroup title={user?.nickname || user?.username || user?.email || 'Folio User'}>
                    <MobileRow icon={<MdiIcon path={mdiAccountOutline} size={22} />} title="User Profile" to="/user/profile" />
                    <MobileRow title="Transaction Categories" to="/category/all" />
                    <MobileRow title="Transaction Tags" to="/tag/list" />
                    <MobileRow title="Transaction Templates" to="/template/list" />
                    {isUserScheduledTransactionEnabled() && <MobileRow title="Scheduled Transactions" to="/schedule/list" />}
                    <MobileRow title="Data Management" to="/user/data/management" />
                    <MobileRow title="Two-Factor Authentication" to="/user/2fa" />
                    <MobileRow title="Device & Sessions" to="/user/sessions" />
                    <button
                        type="button"
                        className="mobile-row mobile-row--danger"
                        onClick={() => setConfirmLogout(true)}
                    >
                        <span className="mobile-row__text"><span className="mobile-row__title">Log Out</span></span>
                    </button>
                </MobileListGroup>

                <MobileListGroup title="Application">
                    <Menu
                        portal
                        panelClassName="mobile-action-panel"
                        trigger={({ toggle }) => (
                            <button type="button" className="mobile-row" onClick={toggle}>
                                <span className="mobile-row__icon"><MdiIcon path={mdiThemeLightDark} size={22} /></span>
                                <span className="mobile-row__text"><span className="mobile-row__title">Theme</span></span>
                                <span className="mobile-row__after">{themeLabel}</span>
                                <MdiIcon path={mdiChevronRight} size={18} className="mobile-row__chevron" />
                            </button>
                        )}
                    >
                        {(close) => (
                            <>
                                {THEME_OPTIONS.map((option) => (
                                    <button
                                        key={option.value}
                                        type="button"
                                        className={cn('folio-menu__item', mode === option.value && 'folio-menu__item--active')}
                                        onClick={() => { setMode(option.value); close(); }}
                                    >
                                        <span className="flex w-5 shrink-0 justify-center">
                                            {mode === option.value && <MdiIcon path={mdiCheck} size={16} />}
                                        </span>
                                        <MdiIcon path={option.icon} size={18} />
                                        {option.label}
                                    </button>
                                ))}
                            </>
                        )}
                    </Menu>
                    <MobileRow title="Text Size" to="/settings/textsize" />
                    <SelectRow
                        title="Timezone"
                        value={values.timezone}
                        options={ALL_TIMEZONES.map((timezone) => ({ value: timezone.timezoneName, label: `${timezone.displayName} (${timezone.timezoneName})` }))}
                        onChange={(timezone) => update({ timezone })}
                    />
                    <MobileRow title="Application Lock" to="/app_lock" after={appLocked ? 'Enabled' : 'Disabled'} />
                    <MobileRow title="Exchange Rates Data" to="/exchange_rates" after={exchangeRatesDate} />
                    <MobileRow title="Preferences" to="/settings/preferences" />
                    <MobileRow title="Statistics Settings" to="/statistic/settings" />
                    <MobileRow title="Settings Sync" to="/settings/sync" />
                    <ToggleRow title="Enable Swipe Back" checked={values.swipeBack} onChange={(swipeBack) => update({ swipeBack })} />
                    <ToggleRow title="Enable Animation" checked={values.animation} onChange={(animation) => update({ animation })} />
                    <MobileRow title="Browser Cache Management" to="/settings/browser_caches" />
                    <button
                        type="button"
                        className="mobile-row"
                        onClick={() => setConfirmDesktop(true)}
                    >
                        <span className="mobile-row__text"><span className="mobile-row__title">Switch to Desktop Version</span></span>
                    </button>
                    <MobileRow title="About" to="/about" after={packageInfo.version} />
                </MobileListGroup>
            </div>

            {confirmDesktop && (
                <div className="mobile-confirm" role="dialog" aria-modal="true">
                    <div className="mobile-confirm__box">
                        <strong>Switch to Desktop Version?</strong>
                        <p>Are you sure you want to switch to desktop version?</p>
                        <div className="mobile-confirm__actions">
                            <button type="button" onClick={() => setConfirmDesktop(false)}>Cancel</button>
                            <button
                                type="button"
                                className="mobile-confirm__danger"
                                onClick={() => {
                                    setMobilePreview(false);
                                    setForceDesktop(true);
                                    setConfirmDesktop(false);
                                    navigate('/', { replace: true });
                                }}
                            >
                                Switch
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {confirmLogout && (
                <div className="mobile-confirm" role="dialog" aria-modal="true">
                    <div className="mobile-confirm__box">
                        <strong>Log out?</strong>
                        <p>Are you sure you want to log out?</p>
                        <div className="mobile-confirm__actions">
                            <button type="button" onClick={() => setConfirmLogout(false)}>Cancel</button>
                            <button
                                type="button"
                                className="mobile-confirm__danger"
                                onClick={() => {
                                    setConfirmLogout(false);
                                    void logout().then(() => navigate('/login'));
                                }}
                            >
                                Log Out
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
