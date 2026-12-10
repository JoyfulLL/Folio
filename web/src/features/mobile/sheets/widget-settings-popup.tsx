import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
    MOBILE_OVERVIEW_WIDGET_DEFINITIONS,
} from '@/consts/overview_layout';
import { cloneWidget } from '@/lib/overview_layout';
import type {
    MobileOverviewWidgetLayout,
    OverviewWidgetSettingItem,
    OverviewWidgetSettingValue,
    OverviewWidgetCustomSelectSettingItem,
} from '@/core/overview_layout';
import { getDisplayColor } from '@/lib/color';
import { t } from '@/locales/t';
import { cn } from '@/shared/lib/utils';
import { MdiIcon } from '@/app/mdi-icon';
import { mdiClose, mdiCheck, mdiUnfoldMoreHorizontal, mdiToggleSwitch, mdiToggleSwitchOff } from '@mdi/js';
import { ItemIcon } from './selection-utils';
import {
    buildWidgetTagFilter,
    parseWidgetTagFilter,
    WidgetAmountFilterField,
    WidgetEntityPicker,
} from '@/features/overview/widget-entity-picker';

interface EntityPickerRequest {
    setting: OverviewWidgetSettingItem;
    ids: string[];
    tagType: number;
}

const TAG_TYPE_LABELS: Record<number, string> = {
    0: 'Any',
    1: 'All',
    2: 'Exclude Any',
    3: 'Exclude All',
};

export interface WidgetSettingsPopupProps {
    show: boolean;
    onClose: () => void;
    value: MobileOverviewWidgetLayout | null;
    onConfirm: (value: MobileOverviewWidgetLayout) => void;
    defaultCurrency?: string;
}

function isArray(value: unknown): value is unknown[] {
    return Array.isArray(value);
}

export function WidgetSettingsPopup({ show, onClose, value, onConfirm }: WidgetSettingsPopupProps) {
    const [widget, setWidget] = useState<MobileOverviewWidgetLayout | null>(null);
    const [currentSetting, setCurrentSetting] = useState<OverviewWidgetSettingItem | undefined>(undefined);
    const [popoverOpen, setPopoverOpen] = useState(false);
    const [entityPicker, setEntityPicker] = useState<EntityPickerRequest | null>(null);

    useEffect(() => {
        if (!show || !value) {
            if (show) onClose();
            return;
        }
        const cloned = cloneWidget(value);
        const defaults = MOBILE_OVERVIEW_WIDGET_DEFINITIONS[value.type]?.defaultSettings ?? {};
        cloned.settings = { ...defaults, ...cloned.settings };
        setWidget(cloned);
        setCurrentSetting(undefined);
        setPopoverOpen(false);
        setEntityPicker(null);
    }, [show, value]);

    const supportsSettings = useMemo(() => (
        widget ? MOBILE_OVERVIEW_WIDGET_DEFINITIONS[widget.type]?.supportsSettings ?? [] : []
    ), [widget]);

    function getSettingValue(name: string): OverviewWidgetSettingValue | undefined {
        return widget?.settings[name];
    }

    function updateSettingValue(name: string, settingValue: OverviewWidgetSettingValue): void {
        setWidget((current) => current ? { ...current, settings: { ...current.settings, [name]: settingValue } } : current);
    }

    function updateMultipleValue(setting: OverviewWidgetCustomSelectSettingItem, optionValue: string | number, checked: boolean): void {
        const currentValue = getSettingValue(setting.settingName);
        const selected = isArray(currentValue) ? [...currentValue] : [];
        const index = selected.indexOf(optionValue);
        if (checked && index < 0) {
            if (setting.allValue !== undefined && optionValue === setting.allValue) {
                updateSettingValue(setting.settingName, [optionValue]);
                return;
            }
            selected.push(optionValue);
        } else if (!checked && index >= 0) {
            if (selected.length <= 1) return;
            selected.splice(index, 1);
        }
        if (setting.allValue !== undefined && optionValue !== setting.allValue) {
            const allIndex = selected.indexOf(setting.allValue);
            if (allIndex >= 0) selected.splice(allIndex, 1);
        }
        updateSettingValue(setting.settingName, selected as OverviewWidgetSettingValue);
    }

    function getOptions(setting: OverviewWidgetSettingItem): Array<{ name: string; value: string | number; disabled?: boolean }> {
        if (setting.settingType === 'itemCountSelect') {
            return setting.itemCountValues.map((value) => ({ name: `${value}`, value }));
        }
        if (setting.settingType === 'monthSelect') {
            return setting.monthValues.map((value) => ({ name: t('format.misc.nMonths', { n: value }), value }));
        }
        if (setting.settingType === 'customSelect') {
            return setting.selectValues.map((option) => ({ name: t(option.name), value: option.value, disabled: option.disabled?.(widget?.settings, { aiTextRecognitionEnabled: false, aiImageRecognitionEnabled: false }) }));
        }
        return [];
    }

    function displayName(setting: OverviewWidgetSettingItem): string {
        const value = getSettingValue(setting.settingName);
        if (setting.settingType === 'accountSelect' || setting.settingType === 'categorySelect') {
            return isArray(value) && value.length > 0 ? `${value.length} selected` : t('All');
        }
        if (setting.settingType === 'tagSelect') {
            const filter = parseWidgetTagFilter(value);
            return filter.ids.length > 0
                ? `${filter.ids.length} tags · ${TAG_TYPE_LABELS[filter.type] ?? TAG_TYPE_LABELS[0]}`
                : t('All');
        }
        if (setting.settingType === 'amountFilter') {
            return value ? t('Custom') : t('All');
        }
        if (setting.settingType === 'amount') {
            return String(value ?? 0);
        }
        return getOptions(setting).find((option) => option.value === value)?.name ?? '';
    }

    function openEntityPicker(setting: OverviewWidgetSettingItem): void {
        const value = getSettingValue(setting.settingName);
        const parsedTag = parseWidgetTagFilter(value);
        setEntityPicker({
            setting,
            ids: setting.settingType === 'tagSelect'
                ? parsedTag.ids
                : (isArray(value) ? value : []).map(String),
            tagType: parsedTag.type,
        });
    }

    function confirm(): void {
        if (widget) onConfirm(widget);
        onClose();
    }

    if (!show) {
        return null;
    }

    return createPortal(
        <div className="f7-popup-root f7-popup-root--visible">
            <div className="f7-popup-backdrop" onClick={onClose} />
            <div className="f7-popup" role="dialog" aria-modal="true">
                <div className="mobile-navbar">
                    <div className="mobile-navbar__side"><button type="button" aria-label={t('Close')} onClick={onClose}><MdiIcon path={mdiClose} size={22} /></button></div>
                    <h1 className="mobile-navbar__title">{t('Widget Settings')}</h1>
                    <div className="mobile-navbar__side mobile-navbar__side--end"><button type="button" aria-label={t('Apply')} onClick={confirm}><MdiIcon path={mdiCheck} size={22} /></button></div>
                </div>

                <div className="f7-popup-content">
                    <div className="f7-list f7-list--inset f7-list--dividers">
                        {supportsSettings.map((setting, index) => {
                            if (setting.condition && !setting.condition(widget?.settings)) return null;

                            if (setting.settingType === 'accountSelect' || setting.settingType === 'categorySelect' || setting.settingType === 'tagSelect') {
                                return (
                                    <button
                                        key={setting.settingName}
                                        type="button"
                                        className="f7-list-item"
                                        onClick={() => openEntityPicker(setting)}
                                    >
                                        <span className="f7-list-item__content">
                                            <span className="f7-list-item__title">{t(setting.displayName)}</span>
                                            <span className="f7-list-item__after">{displayName(setting)}</span>
                                        </span>
                                    </button>
                                );
                            }

                            if (setting.settingType === 'amountFilter') {
                                return (
                                    <div key={setting.settingName} className="f7-list-item widget-setting-textbox">
                                        <span className="f7-list-item__content">
                                            <span className="f7-list-item__title">{t(setting.displayName)}</span>
                                        </span>
                                        <WidgetAmountFilterField
                                            value={typeof getSettingValue(setting.settingName) === 'string' ? String(getSettingValue(setting.settingName)) : ''}
                                            onChange={(value) => updateSettingValue(setting.settingName, value)}
                                        />
                                    </div>
                                );
                            }

                            if (setting.settingType === 'customSelect' && setting.multiple) {
                                return (
                                    <div key={`${setting.settingName}-${index}`} className="widget-setting-group">
                                        <div className="f7-list-item f7-list-item--group-title"><small>{t(setting.displayName)}</small></div>
                                        {setting.selectValues.map((option) => {
                                            const value = getSettingValue(setting.settingName);
                                            const checked = isArray(value) && value.includes(option.value);
                                            const lastSelected = isArray(value) && value.length === 1 && value[0] === option.value;
                                            return (
                                                <button
                                                    key={`${setting.settingName}-${option.value}`}
                                                    type="button"
                                                    className="f7-list-item"
                                                    disabled={lastSelected || option.disabled?.(widget?.settings, { aiTextRecognitionEnabled: false, aiImageRecognitionEnabled: false })}
                                                    onClick={() => updateMultipleValue(setting, option.value, !checked)}
                                                >
                                                    <span className="f7-list-item__content">
                                                        <span className="f7-list-item__check"><span className={cn('f7-list-item__checkbox', checked && 'f7-list-item__checkbox--checked')}>{checked && <MdiIcon path={mdiCheck} size={12} />}</span></span>
                                                        <span className="f7-list-item__title">{t(option.name)}</span>
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                );
                            }

                            if (setting.settingType === 'switch') {
                                const checked = !!getSettingValue(setting.settingName);
                                return (
                                    <button key={setting.settingName} type="button" className="f7-list-item" onClick={() => updateSettingValue(setting.settingName, !checked)}>
                                        <span className="f7-list-item__content">
                                            <span className="f7-list-item__title">{t(setting.displayName)}</span>
                                            <span className="f7-list-item__after"><MdiIcon path={checked ? mdiToggleSwitch : mdiToggleSwitchOff} size={24} /></span>
                                        </span>
                                    </button>
                                );
                            }

                            if (setting.settingType === 'color') {
                                const color = String(getSettingValue(setting.settingName) ?? '');
                                return (
                                    <label key={setting.settingName} className="f7-list-item widget-setting-color">
                                        <span className="f7-list-item__content">
                                            <span className="f7-list-item__title">{t(setting.displayName)}</span>
                                            <span className="f7-list-item__after">
                                                <span className="color-picker-display">
                                                    <ItemIcon iconType="fixed" iconId="las la-fill" color={color} size={22} />
                                                    <MdiIcon path={mdiUnfoldMoreHorizontal} size={16} />
                                                </span>
                                                <input
                                                    type="color"
                                                    className="widget-color-input"
                                                    value={getDisplayColor(color) || '#3f51b5'}
                                                    onChange={(event) => updateSettingValue(setting.settingName, event.target.value.replace(/^#/, ''))}
                                                />
                                            </span>
                                        </span>
                                    </label>
                                );
                            }

                            if (setting.settingType === 'textbox') {
                                return (
                                    <label key={setting.settingName} className="f7-list-item widget-setting-textbox">
                                        <span className="f7-list-item__content">
                                            <span className="f7-list-item__title">{t(setting.displayName)}</span>
                                        </span>
                                        <input
                                            type="text"
                                            className="credential-input"
                                            placeholder={setting.placeholder ? t(setting.placeholder) : undefined}
                                            value={String(getSettingValue(setting.settingName) ?? '')}
                                            onChange={(event) => updateSettingValue(setting.settingName, event.target.value)}
                                        />
                                    </label>
                                );
                            }

                            const hasOptions = setting.settingType === 'itemCountSelect' || setting.settingType === 'monthSelect' || setting.settingType === 'customSelect';
                            return (
                                <button
                                    key={setting.settingName}
                                    type="button"
                                    className="f7-list-item"
                                    onClick={() => {
                                        setCurrentSetting(setting);
                                        if (hasOptions) setPopoverOpen(true);
                                    }}
                                >
                                    <span className="f7-list-item__content">
                                        <span className="f7-list-item__title">{t(setting.displayName)}</span>
                                        <span className="f7-list-item__after">{displayName(setting)}</span>
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {popoverOpen && currentSetting && (
                    <div className="widget-setting-popover">
                        <div className="sheet-hint">{t(currentSetting.displayName)}</div>
                        {getOptions(currentSetting).map((option) => {
                            const selected = getSettingValue(currentSetting.settingName) === option.value;
                            return (
                                <button
                                    key={String(option.value)}
                                    type="button"
                                    className={cn('f7-list-item', selected && 'list-item-selected')}
                                    disabled={option.disabled}
                                    onClick={() => {
                                        updateSettingValue(currentSetting.settingName, option.value);
                                        setPopoverOpen(false);
                                    }}
                                >
                                    <span className="f7-list-item__content">
                                        <span className="f7-list-item__title">{option.name}</span>
                                        {selected && <span className="f7-list-item__after"><MdiIcon path={mdiCheck} size={16} /></span>}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                )}

                {entityPicker && (
                    <WidgetEntityPicker
                        open
                        kind={entityPicker.setting.settingType === 'accountSelect' ? 'account' : entityPicker.setting.settingType === 'categorySelect' ? 'category' : 'tag'}
                        title={t(entityPicker.setting.displayName)}
                        value={entityPicker.ids}
                        includeHidden={entityPicker.setting.settingType !== 'accountSelect' || !('disableHiddenAccounts' in entityPicker.setting) || !entityPicker.setting.disableHiddenAccounts}
                        tagType={entityPicker.tagType}
                        onTagTypeChange={(type) => setEntityPicker((current) => current ? { ...current, tagType: type } : current)}
                        onConfirm={(ids) => {
                            updateSettingValue(
                                entityPicker.setting.settingName,
                                entityPicker.setting.settingType === 'tagSelect'
                                    ? buildWidgetTagFilter(entityPicker.tagType, ids)
                                    : ids,
                            );
                            setEntityPicker(null);
                        }}
                        onClose={() => setEntityPicker(null)}
                    />
                )}
            </div>
        </div>,
        document.body,
    );
}
