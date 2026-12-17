import { describe, expect, it } from 'vitest';

import {
	getHeatmapColors,
	getHeatmapLevelThresholds,
	getHeatmapVisualMapPieces
} from '@/core/chart.ts';

describe('getHeatmapColors', () => {
	it('uses warm terracotta palettes that match the application background', () => {
		expect(getHeatmapColors(true).levels).toEqual([ '#79503f', '#a4694c', '#cc9068', '#f0bd99' ]);
		expect(getHeatmapColors(true).emptyCell).toBe('#2a2420');
		expect(getHeatmapColors(false).levels).toEqual([ '#fae9df', '#f5d1b9', '#ecb08a', '#dd9064' ]);
		expect(getHeatmapColors(false).emptyCell).toBe('#f1ece5');
	});
});

describe('getHeatmapLevelThresholds', () => {
	it('returns zero thresholds for an empty dataset', () => {
		expect(getHeatmapLevelThresholds([])).toEqual({ min: 0, q1: 0, q2: 0, q3: 0, max: 0 });
	});

	it('uses the value itself when only one value exists', () => {
		expect(getHeatmapLevelThresholds([ 7 ])).toEqual({ min: 7, q1: 7, q2: 7, q3: 7, max: 7 });
	});

	it('splits values into interpolated quartiles without mutating the input', () => {
		const values = [ 8, 1, 4, 6, 3, 7, 2, 5 ];

		expect(getHeatmapLevelThresholds(values)).toEqual({ min: 1, q1: 2.75, q2: 4.5, q3: 6.25, max: 8 });
		expect(values).toEqual([ 8, 1, 4, 6, 3, 7, 2, 5 ]);
	});

	it('keeps all thresholds equal when every value is identical', () => {
		expect(getHeatmapLevelThresholds([ 3, 3, 3, 3 ])).toEqual({ min: 3, q1: 3, q2: 3, q3: 3, max: 3 });
	});
});

describe('getHeatmapVisualMapPieces', () => {
	it('maps four non-overlapping ranges to the four palette levels', () => {
		const colors = getHeatmapColors(false);
		const pieces = getHeatmapVisualMapPieces({ min: 1, q1: 2, q2: 3, q3: 4, max: 5 }, colors);

		expect(pieces).toEqual([
			{ gte: 1, lt: 2, color: '#fae9df' },
			{ gte: 2, lt: 3, color: '#f5d1b9' },
			{ gte: 3, lt: 4, color: '#ecb08a' },
			{ gte: 4, lte: 5, color: '#dd9064' }
		]);
	});
});
