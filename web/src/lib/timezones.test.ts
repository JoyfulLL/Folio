import { describe, expect, it } from 'vitest';
import { getTimezoneOffsetMinutes, getUtcOffsetLabel } from './timezones';

describe('timezone helpers', () => {
    it('formats UTC offsets with signed hours and minutes', () => {
        expect(getUtcOffsetLabel(480)).toBe('+08:00');
        expect(getUtcOffsetLabel(-570)).toBe('-09:30');
        expect(getUtcOffsetLabel(0)).toBe('+00:00');
    });

    it('resolves IANA timezone offsets at a given unix time', () => {
        const unixSeconds = Math.floor(Date.UTC(2026, 11, 7, 12, 0, 0) / 1000);
        expect(getTimezoneOffsetMinutes(unixSeconds, 'Etc/GMT+12')).toBe(-720);
        expect(getTimezoneOffsetMinutes(unixSeconds, 'Asia/Shanghai')).toBe(480);
        expect(getTimezoneOffsetMinutes(unixSeconds, 'Pacific/Marquesas')).toBe(-570);
    });
});
