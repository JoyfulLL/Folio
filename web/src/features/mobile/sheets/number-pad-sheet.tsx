import { useEffect, useMemo, useState } from 'react';
import { NumeralSystem } from '@/core/numeral';
import { AMOUNT_FACTOR } from '@/consts/numeral';
import { ALL_CURRENCIES } from '@/consts/currency';
import {
    BIG_DECIMAL_ZERO,
    parseBigDecimal,
    isBigDecimal,
} from '@/lib/numeral';
import { t } from '@/locales/t';
import { cn } from '@/shared/lib/utils';
import { MdiIcon } from '@/app/mdi-icon';
import { mdiDelete } from '@mdi/js';
import { MobileSheet, SheetPageContent } from './mobile-sheet';

export interface NumberPadSheetProps {
    show: boolean;
    onClose: () => void;
    value: number;
    onConfirm: (value: number) => void;
    minValue?: number;
    maxValue?: number;
    currency?: string;
    flipNegative?: boolean;
    hint?: string;
}

function isNumber(value: unknown): value is number {
    return typeof value === 'number';
}

export function NumberPadSheet({
    show,
    onClose,
    value,
    onConfirm,
    minValue,
    maxValue,
    currency,
    flipNegative,
    hint,
}: NumberPadSheetProps) {
    const [currentValue, setCurrentValue] = useState('');
    const [previousValue, setPreviousValue] = useState('');
    const [symbol, setSymbol] = useState('');
    const [showPaste, setShowPaste] = useState(false);

    const decimalSeparator = '.';
    const digits = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

    const supportDecimalSeparator = useMemo(() => {
        if (!currency || !ALL_CURRENCIES[currency] || !isNumber(ALL_CURRENCIES[currency]!.fraction)) {
            return true;
        }
        return (ALL_CURRENCIES[currency]!.fraction as number) > 0;
    }, [currency]);

    function getInitedStringValue(input: number, flip?: boolean): string {
        const v = flip ? -input : input;
        return getStringValue(parseBigDecimal(v), true);
    }

    function getStringValue(input: unknown, hideZero: boolean): string {
        if (!isBigDecimal(input)) {
            return '';
        }
        const textual = input.toString();
        const pos = textual.indexOf(decimalSeparator);
        if (pos < 0) {
            if (hideZero && textual === NumeralSystem.WesternArabicNumerals.digitZero) return '';
            return textual;
        }
        const integer = textual.substring(0, pos);
        let decimals = textual.substring(pos + 1);
        decimals = decimals.replace(/0+$/, '');
        if (!decimals) {
            if (hideZero && integer === NumeralSystem.WesternArabicNumerals.digitZero) return '';
            return integer;
        }
        return `${integer}${decimalSeparator}${decimals}`;
    }

    useEffect(() => {
        if (show) {
            setCurrentValue(getInitedStringValue(value, flipNegative));
            setPreviousValue('');
            setSymbol('');
        }
    }, [show]);

    const display = useMemo(() => {
        if (symbol) {
            return `${previousValue} ${symbol} ${currentValue}`;
        }
        return currentValue;
    }, [previousValue, symbol, currentValue]);

    const displayClass = display.length >= 28
        ? 'numpad-value-extra-small'
        : display.length >= 22 ? 'numpad-value-small'
            : display.length >= 16 ? 'numpad-value-normal' : 'numpad-value-large';

    function inputNum(num: number): void {
        let next = currentValue;
        if (!previousValue && symbol === '−') {
            if (isNumber(minValue) && minValue >= 0) return;
            next = '-' + next;
            setSymbol('');
        }
        if (next === '0') {
            setCurrentValue(num.toString());
            return;
        } else if (next === '-0') {
            setCurrentValue('-' + num.toString());
            return;
        }
        const pos = next.indexOf(decimalSeparator);
        if (pos >= 0 && next.substring(pos + 1).length >= 2) return;

        const newValue = next + num.toString();
        if (isNumber(minValue) && Number.parseFloat(newValue) < minValue) return;
        if (isNumber(maxValue) && Number.parseFloat(newValue) > maxValue) return;
        setCurrentValue(newValue);
    }

    function inputDoubleNum(num: number): void {
        inputNum(num);
        inputNum(num);
    }

    function inputDecimalSeparator(): void {
        let next = currentValue;
        if (next.indexOf(decimalSeparator) >= 0) return;
        if (!previousValue && symbol === '−') {
            next = '-' + next;
            setSymbol('');
        }
        if (next.length < 1) next = '0';
        else if (next === '-') next = '-0';
        setCurrentValue(next + decimalSeparator);
    }

    function setOp(nextSymbol: string): void {
        if (currentValue) {
            if (symbol) {
                if (!calculate()) return;
            }
            setPreviousValue(currentValue);
            setCurrentValue('');
        }
        setSymbol(nextSymbol);
    }

    function backspace(): void {
        if (!currentValue || currentValue.length < 1) {
            if (symbol) {
                setCurrentValue(previousValue);
                setPreviousValue('');
                setSymbol('');
            }
            return;
        }
        setCurrentValue(currentValue.substring(0, currentValue.length - 1));
    }

    async function paste(): Promise<void> {
        setShowPaste(false);
        try {
            const text = await navigator.clipboard.readText();
            if (!text) return;
            const parsed = Number.parseFloat(text);
            if (Number.isNaN(parsed) || !Number.isFinite(parsed)) {
                window.alert(t('Cannot parse amount from clipboard'));
                return;
            }
            if (isNumber(minValue) && parsed < minValue) {
                window.alert(t('Numeric Overflow'));
                return;
            }
            if (isNumber(maxValue) && parsed > maxValue) {
                window.alert(t('Numeric Overflow'));
                return;
            }
            setCurrentValue(getStringValue(parseBigDecimal(parsed), false));
        } catch {
            // Clipboard permission denied — keep the current value.
        }
    }

    function calculate(): boolean {
        if (symbol && currentValue.length >= 1) {
            const previous = parseBigDecimal(Number.parseFloat(previousValue));
            const current = parseBigDecimal(Number.parseFloat(currentValue));
            let finalValue = BIG_DECIMAL_ZERO;

            switch (symbol) {
                case '+':
                    finalValue = previous.add(current);
                    break;
                case '−':
                    finalValue = previous.subtract(current);
                    break;
                case '×':
                    finalValue = previous.multiply(current).divide(AMOUNT_FACTOR).truncate();
                    break;
            }

            if (isNumber(minValue) && finalValue.lessThan(minValue)) {
                window.alert(t('Numeric Overflow'));
                return false;
            }
            if (isNumber(maxValue) && finalValue.greaterThan(maxValue)) {
                window.alert(t('Numeric Overflow'));
                return false;
            }

            setCurrentValue(getStringValue(finalValue, false));
            setPreviousValue('');
            setSymbol('');
            return true;
        } else if (symbol && currentValue.length < 1) {
            setCurrentValue(previousValue);
            setPreviousValue('');
            setSymbol('');
            return true;
        }
        return true;
    }

    function confirm(): void {
        if (symbol && currentValue) {
            if (calculate()) {
                return;
            }
        }
        let finalValue = Number.parseFloat(currentValue || '0');
        if (flipNegative) {
            finalValue = -finalValue;
        }
        onConfirm(finalValue);
        onClose();
    }

    const button = (label: string, onClick: () => void, className?: string, key?: string) => (
        <button key={key ?? label} type="button" className={cn('numpad-button', className)} onClick={onClick}>
            <span className="numpad-button-text">{label}</span>
        </button>
    );

    return (
        <MobileSheet show={show} onClose={onClose} className="numpad-sheet" style={{ height: 'auto' }}>
            <SheetPageContent className="margin-top no-padding-top">
                {hint && <div className="sheet-hint" style={{ marginTop: 12 }}>{hint}</div>}
                <div className="numpad-values" onClick={() => setShowPaste(true)}>
                    <span id="numpad-value" className={cn('numpad-value', displayClass)}>{display}</span>
                </div>
                {showPaste && (
                    <div className="numpad-paste-popover">
                        <button type="button" onClick={() => void paste()}>{t('Paste')}</button>
                    </div>
                )}
                <div className="numpad-buttons">
                    <div className="numpad-row">
                        {button(digits[7]!, () => inputNum(7), 'numpad-button-num')}
                        {button(digits[8]!, () => inputNum(8), 'numpad-button-num')}
                        {button(digits[9]!, () => inputNum(9), 'numpad-button-num')}
                        {button('×', () => setOp('×'), 'numpad-button-function no-right-border')}
                    </div>
                    <div className="numpad-row">
                        {button(digits[4]!, () => inputNum(4), 'numpad-button-num')}
                        {button(digits[5]!, () => inputNum(5), 'numpad-button-num')}
                        {button(digits[6]!, () => inputNum(6), 'numpad-button-num')}
                        {button('−', () => setOp('−'), 'numpad-button-function no-right-border')}
                    </div>
                    <div className="numpad-row">
                        {button(digits[1]!, () => inputNum(1), 'numpad-button-num')}
                        {button(digits[2]!, () => inputNum(2), 'numpad-button-num')}
                        {button(digits[3]!, () => inputNum(3), 'numpad-button-num')}
                        {button('+', () => setOp('+'), 'numpad-button-function no-right-border')}
                    </div>
                    <div className="numpad-row">
                        {supportDecimalSeparator
                            ? button(decimalSeparator, inputDecimalSeparator, 'numpad-button-num')
                            : button('00', () => inputDoubleNum(0), 'numpad-button-num')}
                        {button(digits[0]!, () => inputNum(0), 'numpad-button-num')}
                        <button type="button" className="numpad-button numpad-button-num" aria-label={t('Delete')} onClick={backspace}>
                            <MdiIcon path={mdiDelete} size={22} />
                        </button>
                        <button type="button" className="numpad-button numpad-button-confirm no-right-border no-bottom-border" onClick={confirm}>
                            <span className={cn('numpad-button-text', !symbol && 'numpad-button-text-confirm')}>{symbol ? '=' : t('OK')}</span>
                        </button>
                    </div>
                </div>
            </SheetPageContent>
        </MobileSheet>
    );
}
