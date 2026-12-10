import { useEffect, useMemo, useState } from 'react';
import type { UserCustomIconInfoResponse } from '@/models/user_custom_icon.ts';
import { useCustomIconsStore } from '@/stores/customIcons';
import { ALL_CATEGORY_ICONS } from '@/consts/icon';
import { getSystemIconsInRows } from '@/lib/icon';
import { getColorsInRows } from '@/lib/color';
import { t } from '@/locales/t';
import { cn } from '@/shared/lib/utils';
import { IconType, type SystemIconInfo } from '@/core/icon';
import { MdiIcon } from '@/app/mdi-icon';
import { mdiCheck } from '@mdi/js';
import {
    MobileSheet,
    SheetCloseButton,
    SheetPageContent,
    SheetSegmented,
    SheetToolbar,
} from './mobile-sheet';
import { ItemIcon } from './selection-utils';

/* ------------------------------------------------------------------ */
/* ColorSelectionSheet                                                 */
/* ------------------------------------------------------------------ */

export interface ColorSelectionSheetProps {
    show: boolean;
    onClose: () => void;
    value: string;
    onConfirm: (value: string) => void;
    allSystemColorInfos: string[];
    columnCount?: number;
}

export function ColorSelectionSheet({
    show, onClose, value, onConfirm, allSystemColorInfos, columnCount,
}: ColorSelectionSheetProps) {
    const [tab, setTab] = useState<'system' | 'custom'>('system');
    const [current, setCurrent] = useState(value);
    const [customColor, setCustomColor] = useState('#3f51b5');

    const itemPerRow = columnCount || 7;
    const rows = useMemo(() => getColorsInRows(allSystemColorInfos, itemPerRow), [allSystemColorInfos, itemPerRow]);

    useEffect(() => {
        if (show) {
            setCurrent(value);
            setTab(allSystemColorInfos.includes(value) ? 'system' : 'custom');
            if (!allSystemColorInfos.includes(value)) {
                setCustomColor(value.startsWith('#') ? value : `#${value}`);
            }
        }
    }, [show, value, allSystemColorInfos]);

    function selectColor(color: string): void {
        setCurrent(color);
        onConfirm(color);
    }

    return (
        <MobileSheet show={show} onClose={onClose} style={{ height: tab === 'custom' ? 420 : 'auto' }}>
            <SheetToolbar
                left={<SheetCloseButton onClick={onClose} />}
                center={
                    <SheetSegmented
                        value={tab}
                        onChange={setTab}
                        options={[
                            { value: 'system', label: t('System Colors') },
                            { value: 'custom', label: t('Custom Color') },
                        ]}
                    />
                }
            />
            <SheetPageContent>
                {tab === 'system' ? (
                    <div className="sheet-padding" style={{ padding: '8px' }}>
                        {rows.map((row, rowIndex) => (
                            <div
                                key={rowIndex}
                                className={cn('color-grid-row', row.some((info) => info.color === current) && 'row-has-selected-item')}
                                style={{ gridTemplateColumns: `repeat(${itemPerRow}, minmax(0, 1fr))` }}
                            >
                                {row.map((info) => (
                                    <div key={info.color} className="text-align-center">
                                        <button
                                            type="button"
                                            className="color-swatch"
                                            style={{ background: `#${info.color}` }}
                                            aria-label={`#${info.color}`}
                                            onClick={() => selectColor(info.color)}
                                        >
                                            {current === info.color && (
                                                <span className="color-swatch__check"><MdiIcon path={mdiCheck} size={14} /></span>
                                            )}
                                        </button>
                                    </div>
                                ))}
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="sheet-padding">
                        <input
                            type="color"
                            className="custom-color-input"
                            value={/^#[0-9a-f]{6}$/i.test(customColor) ? customColor : '#3f51b5'}
                            onChange={(event) => {
                                setCustomColor(event.target.value);
                                selectColor(event.target.value.replace(/^#/, ''));
                            }}
                        />
                        <input
                            type="text"
                            className="credential-input sheet-gap-top"
                            value={customColor}
                            aria-label="Hex color"
                            onChange={(event) => {
                                setCustomColor(event.target.value);
                                const hex = event.target.value.replace(/^#/, '');
                                if (/^[0-9a-f]{6}$/i.test(hex)) selectColor(hex);
                            }}
                        />
                    </div>
                )}
            </SheetPageContent>
        </MobileSheet>
    );
}

/* ------------------------------------------------------------------ */
/* IconSelectionSheet                                                  */
/* ------------------------------------------------------------------ */

export interface IconSelectionSheetProps {
    show: boolean;
    onClose: () => void;
    value: string;
    iconType: number;
    onConfirm: (value: string, iconType: number) => void;
    color?: string;
    columnCount?: number;
    customIcons?: UserCustomIconInfoResponse[];
    enableCustomIcons?: boolean;
}

export function IconSelectionSheet({
    show, onClose, value, iconType, onConfirm, color, columnCount, customIcons = [], enableCustomIcons = true,
}: IconSelectionSheetProps) {
    const [tab, setTab] = useState<'system' | 'custom'>(iconType === IconType.UserCustom ? 'custom' : 'system');
    const [current, setCurrent] = useState(value);
    const loadAllCustomIcons = useCustomIconsStore((state) => state.loadAllCustomIcons);
    const [loadedCustom, setLoadedCustom] = useState<UserCustomIconInfoResponse[]>(customIcons);

    useEffect(() => {
        if (show) {
            setCurrent(value);
            setTab(iconType === IconType.UserCustom ? 'custom' : 'system');
            if (customIcons.length === 0 && enableCustomIcons) {
                loadAllCustomIcons({ force: false })
                    .then((icons) => setLoadedCustom(icons))
                    .catch(() => undefined);
            } else {
                setLoadedCustom(customIcons);
            }
        }
    }, [show, value, iconType, customIcons, enableCustomIcons, loadAllCustomIcons]);

    const itemPerRow = columnCount || 7;
    const systemRows = useMemo(() => getSystemIconsInRows(ALL_CATEGORY_ICONS as Record<string, SystemIconInfo>, itemPerRow), [itemPerRow]);

    const customRows = useMemo(() => {
        const ret: UserCustomIconInfoResponse[][] = [];
        for (let i = 0; i < loadedCustom.length; i += itemPerRow) {
            ret.push(loadedCustom.slice(i, i + itemPerRow));
        }
        return ret;
    }, [loadedCustom, itemPerRow]);

    const largestRowCount = Math.max(systemRows.length, customRows.length);
    const heightClass = largestRowCount > 10
        ? 'icon-selection-huge-sheet'
        : largestRowCount > 6 ? 'icon-selection-large-sheet' : 'icon-selection-default-sheet';

    function selectIcon(id: string, type: number): void {
        setCurrent(id);
        onConfirm(id, type);
    }

    function renderRow(icons: Array<{ id: string; icon: string }>, rowIndex: number, type: number): React.ReactNode {
        return (
            <div
                key={rowIndex}
                className={cn('color-grid-row', icons.some((info) => info.id === current) && 'row-has-selected-item')}
                style={{ gridTemplateColumns: `repeat(${itemPerRow}, minmax(0, 1fr))` }}
            >
                {icons.map((info) => (
                    <div key={info.id} className="text-align-center">
                        <button
                            type="button"
                            className="icon-swatch"
                            onClick={() => selectIcon(info.id, type)}
                        >
                            <ItemIcon iconType={type === IconType.UserCustom ? 'user-custom' : 'fixed'} iconId={info.icon} color={color} size={26} />
                            {current === info.id && (
                                <span className="icon-swatch__check"><MdiIcon path={mdiCheck} size={12} /></span>
                            )}
                        </button>
                    </div>
                ))}
            </div>
        );
    }

    return (
        <MobileSheet show={show} onClose={onClose} className={heightClass}>
            <SheetToolbar
                left={<SheetCloseButton onClick={onClose} />}
                center={
                    <SheetSegmented
                        value={tab}
                        onChange={setTab}
                        options={[
                            { value: 'system', label: t('System Icons') },
                            ...(enableCustomIcons ? [{ value: 'custom' as const, label: t('Custom Icons') }] : []),
                        ]}
                    />
                }
            />
            <SheetPageContent>
                <div className="sheet-padding" style={{ padding: 8 }}>
                    {tab === 'system' ? (
                        systemRows.map((row, index) => renderRow(row, index, IconType.System))
                    ) : (
                        loadedCustom.length === 0
                            ? <div className="sheet-hint">{t('No available custom icons')}</div>
                            : customRows.map((row, index) => renderRow(row.map((item) => ({ id: item.id, icon: item.id })), index, IconType.UserCustom))
                    )}
                </div>
            </SheetPageContent>
        </MobileSheet>
    );
}
