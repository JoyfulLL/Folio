import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, Outlet, useLocation, useNavigate } from 'react-router';
import { MdiIcon } from '@/app/mdi-icon';
import { APPLICATION_LOGO_PATH } from '@/consts/asset';
import { MobileNavbarPortalContext } from '@/features/mobile/mobile-navbar-portal';
import { prepareAmountKeyboard } from '@/features/mobile/amount-keyboard';
import { listTemplates, TEMPLATE_TYPE_NORMAL } from '@/api/templates';
import type { TransactionTemplateInfoResponse } from '@/api/types';
import {
    mdiChartPieOutline,
    mdiChevronLeft,
    mdiCogOutline,
    mdiCreditCardOutline,
    mdiFileDocumentOutline,
    mdiListBoxOutline,
    mdiPlus,
} from '@mdi/js';
import { AddTransactionDialog } from '@/features/transactions/add-transaction-dialog';
import { showSnackbarMessage, SnackBar } from '@/shared/components/snackbar';
import { useAuthStore } from '@/stores/auth';

const AUTH_PATHS = new Set([
    '/login',
    '/signup',
    '/verify_email',
    '/forgetpassword',
    '/resetpassword',
    '/unlock',
    '/oauth2_callback',
]);

const TITLE_RULES: Array<{ pattern: RegExp; title: string }> = [
    { pattern: /^\/transaction\/list$/, title: 'Details' },
    { pattern: /^\/transaction\/(add|edit|detail)$/, title: 'Transaction' },
    { pattern: /^\/transaction\/filter\/amount$/, title: 'Filter Amount' },
    { pattern: /^\/transaction\/filter\/tag$/, title: 'Filter Tags' },
    { pattern: /^\/account\/list$/, title: 'Account List' },
    { pattern: /^\/account\/(add|edit)$/, title: 'Account' },
    { pattern: /^\/account\/liabilities$/, title: 'Liabilities' },
    { pattern: /^\/account\/reconciliation_statements$/, title: 'Reconciliation Statement' },
    { pattern: /^\/account\/move_all_transactions$/, title: 'Move All Transactions' },
    { pattern: /^\/account\/reshape$/, title: 'Convert to Group' },
    { pattern: /^\/statistics\/transaction$/, title: 'Statistics' },
    { pattern: /^\/statistic(s)?\/settings$/, title: 'Statistics Settings' },
    { pattern: /^\/insights\/explorer$/, title: 'Insights Explorer' },
    { pattern: /^\/settings$/, title: 'Settings' },
    { pattern: /^\/settings\/preferences$/, title: 'Preferences' },
    { pattern: /^\/settings\/textsize$/, title: 'Text Size' },
    { pattern: /^\/settings\/chart_color_scheme$/, title: 'Chart Color Scheme' },
    { pattern: /^\/settings\/filter\/(account|category|tag)$/, title: 'Filter Settings' },
    { pattern: /^\/about$/, title: 'About' },
    { pattern: /^\/user\/sessions$/, title: 'Sessions' },
    { pattern: /^\/settings\/user\/basic$/, title: 'User Profile' },
    { pattern: /^\/settings\/user\/security$/, title: 'Security' },
    { pattern: /^\/settings\/user\/two_factor$/, title: 'Two-Factor Authentication' },
    { pattern: /^\/settings\/user\/data_management$/, title: 'Data Management' },
    { pattern: /^\/settings\/application_lock$/, title: 'Application Lock' },
    { pattern: /^\/settings\/statistics$/, title: 'Statistics Settings' },
    { pattern: /^\/settings\/cloud_sync$/, title: 'Settings Sync' },
    { pattern: /^\/settings\/browser_cache$/, title: 'Browser Cache' },
    { pattern: /^\/settings\/developer_tools$/, title: 'Developer Tools' },
    { pattern: /^\/category\//, title: 'Transaction Categories' },
    { pattern: /^\/tag\//, title: 'Transaction Tags' },
    { pattern: /^\/template\//, title: 'Transaction Templates' },
    { pattern: /^\/schedule\//, title: 'Scheduled Transactions' },
    { pattern: /^\/custom_icon\//, title: 'Custom Icons' },
    { pattern: /^\/presets\/import\//, title: 'Import Presets' },
    { pattern: /^\/exchange_rate$/, title: 'Exchange Rates' },
    { pattern: /^\/overview\/edit$/, title: 'Home Layout' },
];

function mobileTitle(pathname: string): string {
    if (pathname === '/') {
        return 'Folio';
    }

    return TITLE_RULES.find((rule) => rule.pattern.test(pathname))?.title ?? 'Folio';
}

const TAB_ITEMS = [
    { to: '/transaction/list', label: 'Details', icon: mdiListBoxOutline, match: /^\/transaction\// },
    { to: '/account/list', label: 'Accounts', icon: mdiCreditCardOutline, match: /^\/account\// },
    { to: '/statistics/transaction', label: 'Statistics', icon: mdiChartPieOutline, match: /^\/statistics\// },
    { to: '/settings', label: 'Settings', icon: mdiCogOutline, match: /^\/settings|^\/category\/|^\/tag\/|^\/template\/|^\/schedule\/|^\/custom_icon\/|^\/presets\// },
];

export function MobileShell() {
    const location = useLocation();
    const navigate = useNavigate();
    const refreshProfile = useAuthStore((state) => state.refreshProfile);
    const authPage = AUTH_PATHS.has(location.pathname);
    const isHome = location.pathname === '/';
    const canGoBack = !authPage && !isHome;
    const [navbarActionsEl, setNavbarActionsEl] = useState<HTMLElement | null>(null);
    const [navbarTitleEl, setNavbarTitleEl] = useState<HTMLElement | null>(null);
    const [titleOverride, setTitleOverrideState] = useState<{ path: string; title: string } | null>(null);
    const setTitleOverride = useCallback((title: string | null) => {
        setTitleOverrideState(title === null ? null : { path: location.pathname, title });
    }, [location.pathname]);
    const navbarSlots = useMemo(
        () => ({ actionsEl: navbarActionsEl, titleEl: navbarTitleEl, setTitleOverride }),
        [navbarActionsEl, navbarTitleEl, setTitleOverride],
    );
    const activeTitle = titleOverride && titleOverride.path === location.pathname ? titleOverride.title : null;

    function goBack(): void {
        const historyIndex = (window.history.state as { idx?: number } | null)?.idx ?? 0;
        if (historyIndex > 0) {
            navigate(-1);
        } else {
            navigate('/', { replace: true });
        }
    }

    const [templates, setTemplates] = useState<TransactionTemplateInfoResponse[]>([]);
    const [showTemplatePopover, setShowTemplatePopover] = useState(false);
    const [loadingTemplates, setLoadingTemplates] = useState(false);
    const pressTimerRef = useRef<number | null>(null);
    const longPressedRef = useRef(false);

    useEffect(() => {
        if (useAuthStore.getState().token) {
            void refreshProfile();
        }
    }, [refreshProfile]);

    useEffect(() => () => {
        if (pressTimerRef.current !== null) {
            window.clearTimeout(pressTimerRef.current);
        }
    }, []);

    function cancelLongPress(): void {
        if (pressTimerRef.current !== null) {
            window.clearTimeout(pressTimerRef.current);
            pressTimerRef.current = null;
        }
    }

    function openTemplatePopover(): void {
        longPressedRef.current = true;
        setShowTemplatePopover(true);
        setLoadingTemplates(true);

        void listTemplates(TEMPLATE_TYPE_NORMAL)
            .then((result) => setTemplates(result.filter((template) => !template.hidden)))
            .catch((error: unknown) => {
                setTemplates([]);
                showSnackbarMessage(error instanceof Error ? error.message : 'Unable to load transaction templates');
            })
            .finally(() => setLoadingTemplates(false));
    }

    return (
        <MobileNavbarPortalContext.Provider value={navbarSlots}>
            <div className="folio-app folio-mobile">
                <div className="folio-wallpaper" aria-hidden="true" />

                {!authPage && (
                    <header className="mobile-navbar">
                        <div className="mobile-navbar__side">
                            {canGoBack && (
                                <button
                                    type="button"
                                    className="mobile-navbar__back"
                                    aria-label="Back"
                                    onClick={goBack}
                                >
                                    <MdiIcon path={mdiChevronLeft} size={24} />
                                </button>
                            )}
                        </div>
                        <div className="mobile-navbar__center" ref={setNavbarTitleEl}>
                            {isHome ? (
                                <Link to="/" className="mobile-navbar__brand">
                                    <img src={APPLICATION_LOGO_PATH} alt="" />
                                    <span>{mobileTitle(location.pathname)}</span>
                                </Link>
                            ) : activeTitle !== null ? (
                                <h1 className="mobile-navbar__title">{activeTitle}</h1>
                            ) : location.pathname === '/statistics/transaction' ? null : (
                                <h1 className="mobile-navbar__title">{mobileTitle(location.pathname)}</h1>
                            )}
                        </div>
                        <div className="mobile-navbar__side mobile-navbar__side--end" ref={setNavbarActionsEl} />
                    </header>
                )}

                <main className={authPage ? 'mobile-page mobile-page--auth' : 'mobile-page'}>
                    <div key={location.pathname} className="mobile-page-transition">
                        <Outlet />
                    </div>
                </main>

                {isHome && (
                    <nav className="mobile-tabbar" aria-label="Main navigation">
                        {TAB_ITEMS.slice(0, 2).map((item) => (
                            <Link
                                key={item.to}
                                to={item.to}
                                className="mobile-tabbar__item"
                                aria-current={item.match.test(location.pathname) ? 'page' : undefined}
                            >
                                <MdiIcon path={item.icon} size={24} />
                                <span>{item.label}</span>
                            </Link>
                        ))}

                        <button
                            type="button"
                            className="mobile-tabbar__add"
                            aria-label="Add transaction"
                            onPointerDown={(event) => {
                                if (event.pointerType === 'mouse' && event.button !== 0) {
                                    return;
                                }
                                longPressedRef.current = false;
                                cancelLongPress();
                                pressTimerRef.current = window.setTimeout(() => {
                                    pressTimerRef.current = null;
                                    openTemplatePopover();
                                }, 500);
                            }}
                            onPointerUp={cancelLongPress}
                            onPointerLeave={cancelLongPress}
                            onPointerCancel={cancelLongPress}
                            onContextMenu={(event) => event.preventDefault()}
                            onClick={(event) => {
                                if (longPressedRef.current) {
                                    event.preventDefault();
                                    longPressedRef.current = false;
                                    return;
                                }
                                prepareAmountKeyboard();
                                navigate('/transaction/add');
                            }}
                        >
                            <MdiIcon path={mdiPlus} size={30} />
                        </button>

                        {TAB_ITEMS.slice(2).map((item) => (
                            <Link
                                key={item.to}
                                to={item.to}
                                className="mobile-tabbar__item"
                                aria-current={item.match.test(location.pathname) ? 'page' : undefined}
                            >
                                <MdiIcon path={item.icon} size={24} />
                                <span>{item.label}</span>
                            </Link>
                        ))}
                    </nav>
                )}

                {showTemplatePopover && createPortal(
                    <div className="mobile-template-popover-layer" onClick={() => setShowTemplatePopover(false)}>
                        <div className="mobile-template-popover" role="menu" onClick={(event) => event.stopPropagation()}>
                            <div className="mobile-template-popover__title">Transaction Templates</div>
                            {loadingTemplates && <div className="mobile-template-popover__empty">Loading templates…</div>}
                            {!loadingTemplates && templates.length === 0 && (
                                <div className="mobile-template-popover__empty">No transaction templates</div>
                            )}
                            {!loadingTemplates && templates.map((template) => (
                                <button
                                    key={template.id}
                                    type="button"
                                    role="menuitem"
                                    className="mobile-template-popover__item"
                                    onClick={() => {
                                        setShowTemplatePopover(false);
                                        prepareAmountKeyboard();
                                        navigate(`/transaction/add?templateId=${encodeURIComponent(template.id)}`);
                                    }}
                                >
                                    <MdiIcon path={mdiFileDocumentOutline} size={20} />
                                    <span>{template.name}</span>
                                </button>
                            ))}
                        </div>
                    </div>,
                    document.body,
                )}

                <AddTransactionDialog portal />
                <SnackBar />
            </div>
        </MobileNavbarPortalContext.Provider>
    );
}
