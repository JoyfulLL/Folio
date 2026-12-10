import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';
import { SelectPicker } from '@/shared/components/select-picker';

export function SettingCard({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="folio-panel setting-items">
            <div className="folio-panel__title">{title}</div>
            <div>{children}</div>
        </section>
    );
}

export function SettingRow({ label, children, controlWidth }: { label: string; children: ReactNode; controlWidth?: string }) {
    return (
        <div className="setting-item">
            <span>{label}</span>
            <div className="setting-item__control" style={controlWidth ? { width: controlWidth } : undefined}>
                {children}
            </div>
        </div>
    );
}

export function SettingSwitch({ checked, onChange, disabled = false }: { checked: boolean; onChange: (value: boolean) => void; disabled?: boolean }) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            className={cn('folio-switch', checked && 'folio-switch--on')}
            disabled={disabled}
            onClick={() => onChange(!checked)}
        >
            <span className="folio-switch__thumb" />
        </button>
    );
}

export function SettingSelect({
    value,
    options,
    onChange,
    disabled = false,
    placeholder,
}: {
    value: string;
    options: Array<{ value: string; label: string }>;
    onChange: (value: string) => void;
    disabled?: boolean;
    placeholder?: string;
}) {
    return (
        <SelectPicker
            value={value}
            options={options}
            onChange={onChange}
            disabled={disabled}
            placeholder={placeholder}
            ariaLabel={placeholder}
        />
    );
}
