import { mdiArrowLeft, mdiArrowRight, mdiCheck } from '@mdi/js';
import { MdiIcon } from '@/app/mdi-icon';
import { Menu } from '@/shared/components/menu';
import { cn } from '@/shared/lib/utils';

interface PeriodSwitcherProps {
    options: readonly string[];
    value: string;
    onChange: (value: string) => void;
    onShift?: (delta: number) => void;
    canShift?: boolean;
    label?: string;
    className?: string;
}

export function PeriodSwitcher({
    options,
    value,
    onChange,
    onShift,
    canShift = true,
    label,
    className,
}: PeriodSwitcherProps) {
    const index = Math.max(0, options.indexOf(value));
    const previousDisabled = !canShift && !onShift ? index <= 0 : !canShift;
    const nextDisabled = !canShift && !onShift ? index >= options.length - 1 : !canShift;

    function shift(delta: number): void {
        if (onShift) {
            onShift(delta);
            return;
        }

        const next = options[index + delta];
        if (next) {
            onChange(next);
        }
    }

    return (
        <div className={cn('folio-period-switcher', className)}>
            <button
                type="button"
                className="folio-btn folio-btn--icon"
                aria-label="Previous period"
                disabled={previousDisabled}
                onClick={() => shift(-1)}
            >
                <MdiIcon path={mdiArrowLeft} size={20} />
            </button>

            <Menu
                portal
                trigger={({ toggle }) => (
                    <button type="button" className="folio-btn folio-period-switcher__label" onClick={toggle}>
                        {label ?? value}
                    </button>
                )}
            >
                {(close) => options.map((option) => (
                    <button
                        key={option}
                        type="button"
                        role="menuitemradio"
                        aria-checked={option === value}
                        className={cn('folio-menu__item', option === value && 'folio-menu__item--active')}
                        onClick={() => {
                            onChange(option);
                            close();
                        }}
                    >
                        <span className="w-4">
                            {option === value && <MdiIcon path={mdiCheck} size={16} />}
                        </span>
                        {option}
                    </button>
                ))}
            </Menu>

            <button
                type="button"
                className="folio-btn folio-btn--icon"
                aria-label="Next period"
                disabled={nextDisabled}
                onClick={() => shift(1)}
            >
                <MdiIcon path={mdiArrowRight} size={20} />
            </button>
        </div>
    );
}
