import { type Ref, watch } from 'vue';
import { f7, f7ready } from 'framework7-vue';
import type { Dialog, ColorPicker, Router } from 'framework7/types';

import { useI18n } from '@/locales/helpers.ts';

import type { ColorValue } from '@/core/color.ts';
import { TextDirection } from '@/core/text.ts';
import { FontSize, FONT_SIZE_PREVIEW_CLASSNAME_PREFIX } from '@/core/font.ts';

import { isEnableAnimate } from '../settings.ts';

export interface Framework7Dom {
    length: number;
    [index: number]: Element;
    find: (selector?: string) => Framework7Dom;
    offset(): { top: number; left: number };
    scrollTop(position: number, duration?: number, callback?: () => void): Framework7Dom;
    outerHeight(includeMargin?: boolean): number;
    css(property: string): string | number;
}

export function isiOS(): boolean {
    return ((/iphone|ipod|ipad/gi).test(navigator.platform) && (/Safari/i).test(navigator.appVersion));
}

export function isiOSHomeScreenMode(): boolean {
    return isiOS() && !!window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
}

const WEBCLIP_EXTERNAL_BOTTOM_INSET_CLASS: string = 'folio-webclip-external-bottom-inset';

/**
 * Smallest screen/innerHeight difference that still counts as a real system bar.
 * Anything below this is measurement noise (rounding, a transient resize).
 **/
const EXTERNAL_GAP_MIN: number = 8;

/**
 * Largest screen/innerHeight difference still believable as a system bar. A bigger
 * gap means screen.height was reported in a different unit (e.g. physical pixels),
 * so the comparison is meaningless and Framework7 must be left alone.
 **/
const EXTERNAL_GAP_MAX: number = 120;

export interface WebClipSafeAreaState {
    standalone: boolean;
    iosTheme: boolean;
    insetTop: number;
    insetBottom: number;
    screenHeight: number;
    innerHeight: number;
    /** screen.height - innerHeight: the part of the device screen no DOM element can paint. */
    externalGap: number;
    /** True when the bottom safe area is reserved both inside and outside the WebView. */
    duplicateBottomInset: boolean;
}

export function isStandaloneWebApp(): boolean {
    if (!!window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) {
        return true;
    }

    // Legacy iOS home-screen web app flag, still set by iOS for Web Clips.
    return (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function measureSafeAreaInset(side: 'top' | 'bottom'): number {
    const probe: HTMLDivElement = document.createElement('div');
    probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;height:0;'
        + `padding-${side}:env(safe-area-inset-${side});`;
    document.body.appendChild(probe);

    const computed: CSSStyleDeclaration = getComputedStyle(probe);
    const inset: number = parseFloat(side === 'top' ? computed.paddingTop : computed.paddingBottom) || 0;
    probe.remove();

    return inset;
}

/**
 * Measure whether the bottom safe area is being reserved twice.
 *
 * Deliberately NOT based on navigator.platform / userAgent sniffing: navigator.platform
 * is deprecated and reports "MacIntel" on iPhone under iOS UA reduction, which made the
 * previous isiOS()-based gate silently fail on iOS 26. Everything here is geometric:
 *
 *  - screen.height is the full device height, innerHeight is the WebView height, so their
 *    difference is the part of the screen iOS draws outside the WebView.
 *  - That gap only counts as a *bottom* bar when the top safe area is already inside the
 *    WebView (insetTop > 0). If insetTop is 0 the gap is the status bar instead, and
 *    zeroing the bottom inset would push the tab bar under the home indicator.
 *
 * The external strip does NOT have to be as tall as the inset. Measured on an iPhone 16
 * (393x852): innerHeight 827.3, screen.height 852.6, so the strip is only 25.3px while
 * env(safe-area-inset-bottom) is still 34px. An earlier version required
 * `externalGap >= insetBottom` and therefore never fired on that device.
 **/
export function getWebClipSafeAreaState(): WebClipSafeAreaState {
    const insetTop: number = measureSafeAreaInset('top');
    const insetBottom: number = measureSafeAreaInset('bottom');
    const screenHeight: number = window.screen.height;
    const innerHeight: number = window.innerHeight;
    const externalGap: number = screenHeight - innerHeight;

    return {
        standalone: isStandaloneWebApp(),
        iosTheme: document.documentElement.classList.contains('ios'),
        insetTop: insetTop,
        insetBottom: insetBottom,
        screenHeight: screenHeight,
        innerHeight: innerHeight,
        externalGap: externalGap,
        duplicateBottomInset: isStandaloneWebApp()
            && document.documentElement.classList.contains('ios')
            && insetBottom > 0
            && insetTop > 0
            && externalGap >= EXTERNAL_GAP_MIN
            && externalGap <= EXTERNAL_GAP_MAX
    };
}

/**
 * Zero Framework7's bottom safe area while the installed app is still drawing an
 * external system strip *and* reporting the same inset inside the WebView.
 *
 * The portrait viewport bug itself is handled in mobile.html: the status bar is
 * opaque (`default` / `black`) so the WebView starts below it and covers the rest
 * of the screen. With `black-translucent` iOS 18 leaves a 59px band at the bottom
 * that no DOM element can reach; a 100vh root cannot fix it here because the
 * Framework7 shell pins html/body with position:fixed, which suppresses the
 * viewport growth that the 100vh trick relies on.
 *
 * Re-evaluated on resize/orientation/visibility changes, so the class undoes
 * itself if iOS ever fixes the viewport on its own.
 **/
export function syncWebClipSafeAreaInsets(): void {
    const root: HTMLElement = document.documentElement;

    if (getWebClipSafeAreaState().duplicateBottomInset) {
        root.classList.add(WEBCLIP_EXTERNAL_BOTTOM_INSET_CLASS);
    } else {
        root.classList.remove(WEBCLIP_EXTERNAL_BOTTOM_INSET_CLASS);
    }
}

export function showLoading(delayConditionFunc?: () => boolean, delayMills?: number): void {
    if (!delayConditionFunc) {
        f7ready((f7) => {
            return f7.preloader.show();
        });
        return;
    }

    f7ready((f7) => {
        setTimeout(() => {
            if (delayConditionFunc()) {
                f7.preloader.show();
            }
        }, delayMills || 200);
    });
}

export function hideLoading(): void {
    f7ready((f7) => {
        return f7.preloader.hide();
    });
}

export function openPopover(selector: string, targetEl: HTMLElement): void {
    f7ready((f7) => {
        f7.popover.open(selector, targetEl);
    });
}

export function closePopover(selector: string): void {
    f7ready((f7) => {
        const popover = f7.popover.get(selector);

        if (popover) {
            popover.close();
        }
    });
}

export function closeAllDialog(): void {
    f7ready((f7) => {
        return f7.dialog.close();
    });
}

export function createInlineColorPicker(containerEl: HTMLElement, value: ColorValue, onChange: (value: ColorValue) => void): ColorPicker.ColorPicker {
    return f7.colorPicker.create({
        containerEl: containerEl,
        value: { hex: `#${value}` },
        modules: ['sb-spectrum', 'hue-slider', 'hex'],
        hexValueEditable: true,
        on: {
            // @ts-expect-error there is an "change" event in the ColorPicker module, but it is not declared in the type definition file
            change: (picker: ColorPicker.ColorPicker, color: ColorPicker.ColorPickerValue) => {
                if (color && color.hex) {
                    onChange(color.hex.replace(/^#/, '').substring(0, 6).toLowerCase());
                }
            }
        }
    });
}

export function isModalShowing(): number {
    return f7.$('.modal-in').length;
}

export function onSwipeoutDeleted(domId: string, callback: () => void): void {
    f7.swipeout.delete(f7.$('#' + domId), callback);
}

export function autoChangeTextareaSize(el: HTMLElement): void {
    f7.$(el).find('textarea').each((child: HTMLElement) => {
        child.scrollTop = 0;
        child.style.height = '';
        child.style.height = child.scrollHeight + 'px';
    });
}

export function setAppFontSize(type: number): void {
    const htmlElement = f7.$('html');
    const allFontSizes = FontSize.values();

    for (const fontSizeType of allFontSizes) {
        if (fontSizeType.type === type) {
            if (!htmlElement.hasClass(fontSizeType.className)) {
                htmlElement.addClass(fontSizeType.className);
            }
        } else {
            htmlElement.removeClass(fontSizeType.className);
        }
    }
}

export function getFontSizePreviewClassName(type: number): string {
    const allFontSizes = FontSize.values();

    for (const fontSizeType of allFontSizes) {
        if (fontSizeType.type === type) {
            return FONT_SIZE_PREVIEW_CLASSNAME_PREFIX + fontSizeType.className;
        }
    }

    return FONT_SIZE_PREVIEW_CLASSNAME_PREFIX + FontSize.Default.className;
}

export function getElementActualHeights(selector: string): Record<string, number> {
    const elements = f7.$(selector);
    const heights: Record<string, number> = {};

    if (!elements || !elements.length) {
        return heights;
    }

    for (const el of elements) {
        const rect = el.getBoundingClientRect();
        heights[el.id] = rect.height;
    }

    return heights;
}

export function getElementBoundingRect(selector: string): DOMRect | null {
    const elements = f7.$(selector);

    if (!elements || !elements.length) {
        return null;
    }

    const el = elements[0];
    return el.getBoundingClientRect();
}

export function scrollSheetToTop(sheetElement: HTMLElement | undefined, windowNormalInnerHeight: number): void {
    if (!sheetElement) {
        return;
    }

    const sheetHeight = sheetElement.offsetHeight;

    if (sheetHeight < windowNormalInnerHeight) {
        setTimeout(() => {
            const windowNewInnerHeight = window.innerHeight;

            if (windowNewInnerHeight < windowNormalInnerHeight && sheetHeight < windowNewInnerHeight) {
                window.scrollTo({ top: windowNormalInnerHeight - sheetHeight - 24, behavior: "smooth" });
            }
        }, 300);
    }
}

export function onInfiniteScrolling(callback: (e: Event) => void): void {
    f7.$('.infinite-scroll-content').on('scroll', (e: Event) => {
        callback(e);
    }, {
        passive: true
    });
}

export function useI18nUIComponents() {
    const { tt, te, getCurrentLanguageTextDirection } = useI18n();

    function routeBackOnError<T>(f7router: Router.Router, errorRef: Ref<T>): void {
        const unwatch = watch(errorRef, (newValue) => {
            if (newValue) {
                setTimeout(() => {
                    if (unwatch) {
                        unwatch();
                    }

                    f7router.back();
                }, 200);
            }
        }, {
            immediate: true
        });
    }

    function showAlert(message: string, confirmCallback?: (dialog: Dialog.Dialog, e: Event) => void): void {
        f7ready((f7) => {
            f7.dialog.create({
                title: tt('global.app.title'),
                text: te(message),
                animate: isEnableAnimate(),
                buttons: [
                    {
                        text: tt('OK'),
                        onClick: confirmCallback
                    }
                ]
            }).open();
        });
    }

    function showConfirm(message: string, confirmCallback?: (dialog: Dialog.Dialog, e: Event) => void, cancelCallback?: (dialog: Dialog.Dialog, e: Event) => void): void {
        const textDirection = getCurrentLanguageTextDirection();

        const cancelButton: Dialog.DialogButton = {
            text: tt('Cancel'),
            onClick: cancelCallback
        };

        const confirmButton: Dialog.DialogButton = {
            text: tt('OK'),
            strong: true,
            onClick: confirmCallback
        };

        f7ready((f7) => {
            f7.dialog.create({
                title: tt('global.app.title'),
                text: tt(message),
                animate: isEnableAnimate(),
                buttons: textDirection == TextDirection.RTL ? [confirmButton, cancelButton] : [cancelButton, confirmButton]
            }).open();
        });
    }

    function showPrompt(message: string, currentValue?: string, confirmCallback?: (value: string, dialog: Dialog.Dialog, e: Event) => void, cancelCallback?: (value: string, dialog: Dialog.Dialog, e: Event) => void): void {
        const textDirection = getCurrentLanguageTextDirection();

        const cancelButton: Dialog.DialogButton = {
            text: tt('Cancel'),
            onClick: (dialog, event) => {
                if (cancelCallback) {
                    const inputValue = dialog.$el.find('.dialog-input').val();
                    cancelCallback(inputValue, dialog, event);
                }
            }
        };

        const confirmButton: Dialog.DialogButton = {
            text: tt('OK'),
            strong: true,
            onClick: (dialog, event) => {
                if (confirmCallback) {
                    const inputValue = dialog.$el.find('.dialog-input').val();
                    confirmCallback(inputValue, dialog, event);
                }
            }
        };

        f7ready((f7) => {
            f7.dialog.create({
                title: tt('global.app.title'),
                text: tt(message),
                content: `<div class="dialog-input-field input"><input type="text" class="dialog-input" value="${currentValue || ''}" placeholder="${tt(message)}"></div>`,
                animate: isEnableAnimate(),
                buttons: textDirection == TextDirection.RTL ? [confirmButton, cancelButton] : [cancelButton, confirmButton]
            }).open();
        });
    }

    function showCancelableLoading(title: string, message: string, cancelButtonText?: string, cancelCallback?: (dialog: Dialog.Dialog, e: Event) => void): void {
        const cancelButton: Dialog.DialogButton = {
            text: cancelButtonText ? tt(cancelButtonText) : '',
            onClick: (dialog, event) => {
                if (cancelCallback) {
                    cancelCallback(dialog, event);
                }
            }
        };

        f7ready((f7) => {
            f7.dialog.create({
                title: tt(title),
                content: `<div class="preloader"><span class="preloader-inner">${[0, 1, 2, 3, 4, 5, 6, 7].map(() => '<span class="preloader-inner-line"></span>').join('')}</span></div>` + (message ? `<br/><div class="margin-top">${tt(message)}</div>` : ''),
                cssClass: 'dialog-preloader',
                animate: isEnableAnimate(),
                buttons: cancelButtonText ? [cancelButton] : []
            }).open();
        });
    }

    function showToast(message: string, timeout?: number): void {
        f7ready((f7) => {
            f7.toast.create({
                text: te(message),
                position: 'center',
                closeTimeout: timeout || 1500
            }).open();
        });
    }

    function openExternalUrl(url: string): void {
        const textDirection = getCurrentLanguageTextDirection();

        const cancelButton: Dialog.DialogButton = {
            text: tt('Cancel')
        };

        const confirmButton: Dialog.DialogButton = {
            text: tt('OK'),
            strong: true,
            onClick: () => {
                window.open(url, '_blank');
            }
        };

        f7ready((f7) => {
            f7.dialog.create({
                title: tt('global.app.title'),
                text: tt('Are you sure you want to open this link?'),
                content: `<div style="word-break: break-all">${url}</div>`,
                animate: isEnableAnimate(),
                buttons: textDirection == TextDirection.RTL ? [confirmButton, cancelButton] : [cancelButton, confirmButton]
            }).open();
        });
    }

    return {
        showAlert: showAlert,
        showConfirm: showConfirm,
        showPrompt: showPrompt,
        showCancelableLoading: showCancelableLoading,
        showToast: showToast,
        openExternalUrl,
        routeBackOnError
    }
}
