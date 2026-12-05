import { describe, expect, it } from 'vitest';

import { getContrastTextColor, getContrastIconColor } from '@/lib/color.ts';
import {
    DEFAULT_MOBILE_OVERVIEW_WIDGET_LIGHT_BACKGROUND_COLOR,
    DEFAULT_MOBILE_OVERVIEW_WIDGET_DARK_BACKGROUND_COLOR
} from '@/consts/color.ts';

describe('getContrastTextColor', () => {
    it('returns black for a light background', () => {
        expect(getContrastTextColor(DEFAULT_MOBILE_OVERVIEW_WIDGET_LIGHT_BACKGROUND_COLOR)).toBe('000000');
    });

    it('returns white for a dark background', () => {
        expect(getContrastTextColor('112233')).toBe('ffffff');
    });
});

describe('getContrastIconColor', () => {
    it('uses the original icon color for the default light background', () => {
        expect(getContrastIconColor(DEFAULT_MOBILE_OVERVIEW_WIDGET_LIGHT_BACKGROUND_COLOR)).toBe(DEFAULT_MOBILE_OVERVIEW_WIDGET_DARK_BACKGROUND_COLOR);
    });

    it('lightens a dark background with the original default opacity', () => {
        expect(getContrastIconColor(DEFAULT_MOBILE_OVERVIEW_WIDGET_DARK_BACKGROUND_COLOR)).toBe('ffffff99');
    });
});
