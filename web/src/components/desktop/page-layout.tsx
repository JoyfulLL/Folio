import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { MdiIcon } from '@/app/mdi-icon';
import { APPLICATION_LOGO_PATH } from '@/consts/asset';
import { NavIconLinks, NavbarRightActions } from '@/app/top-navbar';
import { cn } from '@/shared/lib/utils';
import { mdiMenu } from '@mdi/js';

interface PageLayoutProps {
    navItems: ReactNode;
    navItemsClassName?: string;
    noNavbar?: boolean;
    toolbar?: ReactNode;
    children: ReactNode;
}

export function PageLayout({ navItems, navItemsClassName, noNavbar = false, toolbar, children }: PageLayoutProps) {
    const location = useLocation();
    const [sidebarOpen, setSidebarOpen] = useState(false);

    useEffect(() => {
        setSidebarOpen(false);
    }, [location.pathname]);

    if (noNavbar) {
        return (
            <div className="layout-wrapper layout-nav-type-vertical">
                <div className="layout-content-wrapper layout-content-wrapper--no-navbar">
                    <header className="layout-navbar navbar-blur">
                        <div className="navbar-content-container flex items-center gap-2">
                            <Link to="/" className="app-logo flex shrink-0 items-center gap-2.5">
                                <img src={APPLICATION_LOGO_PATH} alt="" className="main-logo rounded-md" />
                                <span className="app-title">Folio</span>
                            </Link>
                            <div className="navbar-content flex min-w-0 flex-1 items-center">
                                <div className="app-top-toolbar d-inline-flex app-top-toolbar-without-navbar">
                                    {toolbar}
                                </div>
                            </div>
                            <NavbarRightActions />
                        </div>
                    </header>

                    <main className="layout-page-content">
                        <div className="page-content-container">{children}</div>
                    </main>
                </div>
            </div>
        );
    }

    return (
        <div className="layout-wrapper layout-nav-type-vertical">
            <aside className={cn('layout-vertical-nav overlay-nav', sidebarOpen && 'visible')}>
                <div className="nav-header">
                    <Link to="/" className="app-logo flex items-center gap-2.5">
                        <img src={APPLICATION_LOGO_PATH} alt="" className="main-logo rounded-md" />
                        <span className="app-title">Folio</span>
                    </Link>
                </div>
                <ul className={cn('nav-items', navItemsClassName)}>{navItems}</ul>
            </aside>

            <div
                className={cn('layout-overlay', sidebarOpen && 'visible')}
                role="presentation"
                onClick={() => setSidebarOpen(false)}
            />

            <div className="layout-content-wrapper">
                <header className="layout-navbar navbar-blur">
                    <div className="navbar-content-container flex items-center gap-2">
                        <button
                            type="button"
                            className="folio-nav-btn folio-sidebar-toggle"
                            aria-label="Open navigation"
                            onClick={() => setSidebarOpen((open) => !open)}
                        >
                            <MdiIcon path={mdiMenu} size={22} />
                        </button>
                        <div className="navbar-content flex min-w-0 flex-1 items-center">
                            <NavIconLinks />
                        </div>
                        <NavbarRightActions />
                    </div>
                </header>

                <main className="layout-page-content">
                    <div className="page-content-container">{children}</div>
                </main>
            </div>
        </div>
    );
}
