import { useState } from 'react';
import { mdiClose } from '@mdi/js';
import { MdiIcon } from '@/app/mdi-icon';
import { DESKTOP_OVERVIEW_WIDGET_DEFINITIONS } from '@/consts/overview_layout';
import type {
    DesktopOverviewWidgetLayout,
    OverviewWidgetSettingItem,
    OverviewWidgetSettingValue,
} from '@/core/overview_layout';
import {
    buildWidgetTagFilter,
    parseWidgetTagFilter,
    WidgetAmountFilterField,
    WidgetEntityPicker,
} from './widget-entity-picker';
import { cn } from '@/shared/lib/utils';

interface WidgetSettingsDialogProps {
    widget: DesktopOverviewWidgetLayout;
    onSave: (settings: Record<string, OverviewWidgetSettingValue>) => void;
    onClose: () => void;
}

interface PickerRequest {
    item: OverviewWidgetSettingItem;
    ids: string[];
    tagType: number;
}

function asArray(value: OverviewWidgetSettingValue | undefined): (string | number)[] {
    return Array.isArray(value) ? value : [];
}

function SettingField({
    item,
    value,
    settings,
    onChange,
    onPick,
}: {
    item: OverviewWidgetSettingItem;
    value: OverviewWidgetSettingValue | undefined;
    settings: Record<string, OverviewWidgetSettingValue>;
    onChange: (value: OverviewWidgetSettingValue) => void;
    onPick: (item: OverviewWidgetSettingItem) => void;
}) {
    if (item.condition && !item.condition(settings)) {
        return null;
    }

    if (item.settingType === 'switch') {
        return (
            <label className="flex items-center gap-2">
                <input type="checkbox" checked={value === true} onChange={(event) => onChange(event.target.checked)} />
                <span>{item.displayName}</span>
            </label>
        );
    }

    if (item.settingType === 'accountSelect' || item.settingType === 'categorySelect' || item.settingType === 'tagSelect') {
        const ids = item.settingType === 'tagSelect'
            ? parseWidgetTagFilter(value).ids
            : asArray(value).map(String);
        const label = ids.length === 0
            ? 'All'
            : ids.length === 1
                ? ids[0]
                : `${ids.length} selected`;

        return (
            <div className="widget-setting-field">
                <span>{item.displayName}</span>
                <button type="button" className="folio-btn w-full justify-between" onClick={() => onPick(item)}>
                    <span>{label}</span>
                    <span>Choose…</span>
                </button>
            </div>
        );
    }

    if (item.settingType === 'amountFilter') {
        return (
            <div className="widget-setting-field">
                <span>{item.displayName}</span>
                <WidgetAmountFilterField value={typeof value === 'string' ? value : ''} onChange={onChange} />
            </div>
        );
    }

    if (item.settingType === 'customSelect' && item.multiple) {
        const selected = asArray(value);
        return (
            <fieldset className="widget-setting-field">
                <legend>{item.displayName}</legend>
                <div className="flex flex-wrap gap-3">
                    {item.selectValues.map((option) => (
                        <label key={String(option.value)} className="flex items-center gap-1.5">
                            <input
                                type="checkbox"
                                checked={selected.includes(option.value)}
                                onChange={(event) => {
                                    const next = event.target.checked
                                        ? [...selected, option.value]
                                        : selected.filter((entry) => entry !== option.value);
                                    onChange(next);
                                }}
                            />
                            <span>{option.name}</span>
                        </label>
                    ))}
                </div>
            </fieldset>
        );
    }

    if (item.settingType === 'customSelect' || item.settingType === 'itemCountSelect' || item.settingType === 'monthSelect') {
        const options = item.settingType === 'customSelect'
            ? item.selectValues.map((option) => ({ name: option.name, value: option.value }))
            : (item.settingType === 'itemCountSelect' ? item.itemCountValues : item.monthValues).map((entry) => ({ name: String(entry), value: entry }));

        return (
            <label className="widget-setting-field">
                <span>{item.displayName}</span>
                <select className="folio-select" value={String(value ?? '')} onChange={(event) => {
                    const raw = event.target.value;
                    const matched = options.find((option) => String(option.value) === raw);
                    onChange(matched?.value ?? raw);
                }}>
                    {options.map((option) => (
                        <option key={String(option.value)} value={String(option.value)}>{option.name}</option>
                    ))}
                </select>
            </label>
        );
    }

    const inputType = item.settingType === 'color' ? 'color' : item.settingType === 'amount' ? 'number' : 'text';
    const inputValue = Array.isArray(value) ? value.join(',') : String(value ?? '');

    return (
        <label className="widget-setting-field">
            <span>{item.displayName}</span>
            <input
                type={inputType}
                className="folio-input"
                placeholder={item.settingType === 'textbox' ? item.placeholder : undefined}
                value={inputValue}
                onChange={(event) => {
                    if (item.settingType === 'amount') {
                        onChange(Number(event.target.value));
                    } else {
                        onChange(event.target.value);
                    }
                }}
            />
        </label>
    );
}

export function WidgetSettingsDialog({ widget, onSave, onClose }: WidgetSettingsDialogProps) {
    const definition = DESKTOP_OVERVIEW_WIDGET_DEFINITIONS[widget.type];
    const [settings, setSettings] = useState<Record<string, OverviewWidgetSettingValue>>(() => ({
        ...definition?.defaultSettings,
        ...widget.settings,
    }));
    const [picker, setPicker] = useState<PickerRequest | null>(null);

    function openPicker(item: OverviewWidgetSettingItem): void {
        const value = settings[item.settingName];
        setPicker({
            item,
            ids: item.settingType === 'tagSelect'
                ? parseWidgetTagFilter(value).ids
                : asArray(value).map(String),
            tagType: item.settingType === 'tagSelect' ? parseWidgetTagFilter(value).type : 0,
        });
    }

    function updateSetting(name: string, value: OverviewWidgetSettingValue): void {
        setSettings((current) => ({ ...current, [name]: value }));
    }

    return (
        <>
            <div className="folio-dialog-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
                <div className="folio-dialog data-dialog" role="dialog" aria-modal="true" aria-label="Widget Settings">
                    <div className="folio-dialog__header">
                        <h2 className="folio-dialog__title">{definition?.name ?? 'Widget'} Settings</h2>
                        <button type="button" className="icon-btn ms-auto" aria-label="Close" onClick={onClose}>
                            <MdiIcon path={mdiClose} size={22} />
                        </button>
                    </div>
                    <div className="folio-dialog__body">
                        <div className="folio-dialog__content flex flex-col gap-4">
                            {(definition?.supportsSettings ?? []).map((item) => (
                                <SettingField
                                    key={item.settingName}
                                    item={item}
                                    value={settings[item.settingName]}
                                    settings={settings}
                                    onChange={(value) => updateSetting(item.settingName, value)}
                                    onPick={openPicker}
                                />
                            ))}
                        </div>
                    </div>
                    <div className="folio-dialog__footer">
                        <button type="button" className={cn('folio-btn folio-btn--tonal')} onClick={onClose}>Cancel</button>
                        <button type="button" className="folio-btn folio-btn--primary ms-2" onClick={() => onSave(settings)}>Save</button>
                    </div>
                </div>
            </div>

            {picker && (
                <WidgetEntityPicker
                    open
                    kind={picker.item.settingType === 'accountSelect' ? 'account' : picker.item.settingType === 'categorySelect' ? 'category' : 'tag'}
                    title={picker.item.displayName}
                    value={picker.ids}
                    includeHidden={picker.item.settingType !== 'accountSelect' || !('disableHiddenAccounts' in picker.item) || !picker.item.disableHiddenAccounts}
                    tagType={picker.tagType}
                    onTagTypeChange={(type) => setPicker((current) => current ? { ...current, tagType: type } : current)}
                    onConfirm={(ids) => {
                        updateSetting(
                            picker.item.settingName,
                            picker.item.settingType === 'tagSelect' ? buildWidgetTagFilter(picker.tagType, ids) : ids,
                        );
                        setPicker(null);
                    }}
                    onClose={() => setPicker(null)}
                />
            )}
        </>
    );
}
