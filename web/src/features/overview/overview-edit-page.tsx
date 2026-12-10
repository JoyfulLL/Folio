import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { mdiApplicationExport, mdiApplicationImport, mdiClose, mdiContentSaveOutline, mdiDeleteSweepOutline, mdiDotsVertical, mdiPlus, mdiRestore } from '@mdi/js';
import { MdiIcon } from '@/app/mdi-icon';
import { PageLayout } from '@/components/desktop/page-layout';
import { Menu } from '@/shared/components/menu';
import { createClientSessionId } from '@/shared/lib/id';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { DEFAULT_DESKTOP_OVERVIEW_LAYOUT, DESKTOP_OVERVIEW_WIDGET_DEFINITIONS } from '@/consts/overview_layout';
import {
    OverviewWidgetType,
    type DesktopOverviewLayout,
    type DesktopOverviewWidgetLayout,
    type OverviewWidgetSettingValue,
} from '@/core/overview_layout';
import {
    cloneDesktopOverviewLayout,
    cloneWidget,
    compactDesktopOverviewWidgets,
    findDesktopOverviewWidgetDuplicatePosition,
    findDesktopOverviewWidgetPosition,
    isDefaultDesktopOverviewLayout,
    normalizeDesktopOverviewLayout,
    parseDesktopOverviewLayout,
    resolveDesktopOverviewWidgetCollisions,
    serializeDesktopOverviewLayout,
} from '@/lib/overview_layout';
import { useSettingsStore } from '@/stores/settings';
import { OverviewDashboard } from './overview-dashboard';
import { WidgetSettingsDialog } from './widget-settings-dialog';

function readInitialLayout(value: string): DesktopOverviewLayout {
    if (!value) {
        return cloneDesktopOverviewLayout(DEFAULT_DESKTOP_OVERVIEW_LAYOUT);
    }

    try {
        return parseDesktopOverviewLayout(value);
    } catch {
        return cloneDesktopOverviewLayout(DEFAULT_DESKTOP_OVERVIEW_LAYOUT);
    }
}

export function OverviewEditPage() {
    const navigate = useNavigate();
    const savedLayout = useSettingsStore((state) => state.desktopOverviewPageLayout);
    const setDesktopOverviewPageLayout = useSettingsStore((state) => state.setDesktopOverviewPageLayout);
    const [initialLayout] = useState(() => readInitialLayout(savedLayout));
    const [draftLayout, setDraftLayout] = useState(() => cloneDesktopOverviewLayout(initialLayout));
    const [configuringWidget, setConfiguringWidget] = useState<DesktopOverviewWidgetLayout | null>(null);

    const initialJson = useMemo(() => serializeDesktopOverviewLayout(initialLayout), [initialLayout]);
    const isModified = useMemo(() => serializeDesktopOverviewLayout(draftLayout) !== initialJson, [draftLayout, initialJson]);

    useEffect(() => {
        const onBeforeUnload = (event: BeforeUnloadEvent) => {
            if (isModified) {
                event.preventDefault();
            }
        };

        window.addEventListener('beforeunload', onBeforeUnload);
        return () => window.removeEventListener('beforeunload', onBeforeUnload);
    }, [isModified]);

    function save(): void {
        const normalized = normalizeDesktopOverviewLayout(draftLayout);

        setDesktopOverviewPageLayout(isDefaultDesktopOverviewLayout(normalized) ? '' : serializeDesktopOverviewLayout(normalized));
        navigate('/');
    }

    function cancel(): void {
        if (isModified && !window.confirm('Discard unsaved layout changes?')) {
            return;
        }

        navigate('/settings/preferences');
    }

    function addWidget(type: OverviewWidgetType): void {
        const definition = DESKTOP_OVERVIEW_WIDGET_DEFINITIONS[type];

        if (!definition) {
            return;
        }

        setDraftLayout((current) => {
            const position = findDesktopOverviewWidgetPosition(current.widgets, definition.defaultWidth, definition.defaultHeight);
            const widget: DesktopOverviewWidgetLayout = {
                id: createClientSessionId(),
                type,
                ...position,
                w: definition.defaultWidth,
                h: definition.defaultHeight,
                settings: { ...definition.defaultSettings },
            };

            return {
                ...current,
                widgets: [...current.widgets, widget],
            };
        });
    }

    function duplicateWidget(widget: DesktopOverviewWidgetLayout): void {
        setDraftLayout((current) => {
            const position = findDesktopOverviewWidgetDuplicatePosition(current.widgets, widget);
            const duplicated: DesktopOverviewWidgetLayout = {
                ...cloneWidget(widget),
                id: createClientSessionId(),
                ...position,
            };
            const widgets = resolveDesktopOverviewWidgetCollisions([...current.widgets, duplicated], duplicated.id);

            return {
                ...current,
                widgets: compactDesktopOverviewWidgets(widgets, duplicated.id),
            };
        });
    }

    function removeWidget(id: string): void {
        setDraftLayout((current) => ({
            ...current,
            widgets: compactDesktopOverviewWidgets(current.widgets.filter((widget) => widget.id !== id)),
        }));
    }

    function saveWidgetSettings(settings: Record<string, OverviewWidgetSettingValue>): void {
        if (!configuringWidget) {
            return;
        }

        setDraftLayout((current) => ({
            ...current,
            widgets: current.widgets.map((widget) => widget.id === configuringWidget.id ? { ...widget, settings } : widget),
        }));
        setConfiguringWidget(null);
    }

    function clearLayout(): void {
        if (!draftLayout.widgets.length || !window.confirm('Clear all widgets from the layout?')) {
            return;
        }

        setDraftLayout({ widgets: [] });
    }

    function resetLayout(): void {
        if (!window.confirm('Reset the layout to its default value?')) {
            return;
        }

        setDraftLayout(cloneDesktopOverviewLayout(DEFAULT_DESKTOP_OVERVIEW_LAYOUT));
    }

    function exportLayout(): void {
        const blob = new Blob([serializeDesktopOverviewLayout(draftLayout, true)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'folio-overview-layout.json';
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    }

    function importLayout(): void {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json,application/json';
        input.onchange = async () => {
            const file = input.files?.[0];

            if (!file) {
                return;
            }

            try {
                setDraftLayout(normalizeDesktopOverviewLayout(JSON.parse(await file.text())));
                showSnackbarMessage('Layout imported');
            } catch {
                showSnackbarMessage('Layout import failed. Please make sure the layout is valid and try again.');
            }
        };
        input.click();
    }

    const toolbar = (
        <>
            <button type="button" className="folio-nav-btn" aria-label="Save" title="Save" onClick={save}>
                <MdiIcon path={mdiContentSaveOutline} size={22} />
            </button>
            <button type="button" className="folio-nav-btn ms-1" aria-label="Cancel" title="Cancel" onClick={cancel}>
                <MdiIcon path={mdiClose} size={22} />
            </button>
            <Menu
                align="end"
                trigger={({ toggle }) => (
                    <button type="button" className="folio-nav-btn ms-1" aria-label="More" title="More" onClick={toggle}>
                        <MdiIcon path={mdiDotsVertical} size={22} />
                    </button>
                )}
            >
                {(close) => (
                    <>
                        {Object.values(DESKTOP_OVERVIEW_WIDGET_DEFINITIONS)
                            .filter((definition) => definition.type !== OverviewWidgetType.AddTransactionButton)
                            .map((definition) => (
                                <button
                                    key={definition.type}
                                    type="button"
                                    className="folio-menu__item"
                                    onClick={() => { close(); addWidget(definition.type); }}
                                >
                                    <MdiIcon path={mdiPlus} size={18} /> {definition.name}
                                </button>
                            ))}
                        <hr className="folio-divider my-1" />
                        <button type="button" className="folio-menu__item" onClick={() => { close(); clearLayout(); }}>
                            <MdiIcon path={mdiDeleteSweepOutline} size={18} /> Clear Layout
                        </button>
                        <hr className="folio-divider my-1" />
                        <button type="button" className="folio-menu__item" onClick={() => { close(); importLayout(); }}>
                            <MdiIcon path={mdiApplicationImport} size={18} /> Import Layout
                        </button>
                        <button type="button" className="folio-menu__item" onClick={() => { close(); exportLayout(); }}>
                            <MdiIcon path={mdiApplicationExport} size={18} /> Export Layout
                        </button>
                        <hr className="folio-divider my-1" />
                        <button type="button" className="folio-menu__item" onClick={() => { close(); resetLayout(); }}>
                            <MdiIcon path={mdiRestore} size={18} /> Reset to Default
                        </button>
                    </>
                )}
            </Menu>
        </>
    );

    return (
        <PageLayout navItems={null} noNavbar toolbar={toolbar}>
            <OverviewDashboard
                layout={draftLayout}
                editing
                onChange={setDraftLayout}
                onAdd={() => addWidget(OverviewWidgetType.CurrentMonthOverview)}
                onConfigure={setConfiguringWidget}
                onDuplicate={duplicateWidget}
                onRemove={removeWidget}
            />
            {configuringWidget && (
                <WidgetSettingsDialog
                    widget={configuringWidget}
                    onSave={saveWidgetSettings}
                    onClose={() => setConfiguringWidget(null)}
                />
            )}
        </PageLayout>
    );
}
