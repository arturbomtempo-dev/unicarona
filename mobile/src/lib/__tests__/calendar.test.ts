import {
    addMonths,
    buildMonth,
    compareMonths,
    formatDate,
    formatDayMonth,
    formatFullDate,
    formatLongDate,
    formatMonthYear,
    isDayDisabled,
    isSameDay,
    startOfDay,
    toIsoDate,
} from '../calendar';

describe('buildMonth', () => {
    it('starts each week on Sunday and pads with empty days', () => {
        const weeks = buildMonth({ year: 2026, month: 8 });

        expect(weeks[0]!.slice(0, 2)).toEqual([null, null]);
        expect(weeks[0]![2]!.getDate()).toBe(1);
        expect(weeks.every((week) => week.length === 7)).toBe(true);
        const days = weeks.flat().filter(Boolean);
        expect(days).toHaveLength(30);
        expect(days[29]!.getDate()).toBe(30);
    });

    it('handles February in leap and common years', () => {
        expect(buildMonth({ year: 2028, month: 1 }).flat().filter(Boolean)).toHaveLength(29);
        expect(buildMonth({ year: 2027, month: 1 }).flat().filter(Boolean)).toHaveLength(28);
    });

    it('uses 4 weeks when the month fits exactly (February 2026 starts on Sunday)', () => {
        expect(buildMonth({ year: 2026, month: 1 })).toHaveLength(4);
    });
});

describe('addMonths', () => {
    it('rolls the year forward and backward', () => {
        expect(addMonths({ year: 2026, month: 11 }, 1)).toEqual({ year: 2027, month: 0 });
        expect(addMonths({ year: 2026, month: 0 }, -1)).toEqual({ year: 2025, month: 11 });
        expect(addMonths({ year: 2026, month: 8 }, 0)).toEqual({ year: 2026, month: 8 });
        expect(addMonths({ year: 2026, month: 5 }, -18)).toEqual({ year: 2024, month: 11 });
    });
});

describe('compareMonths', () => {
    it('is negative, zero or positive according to the order', () => {
        expect(compareMonths({ year: 2026, month: 3 }, { year: 2026, month: 8 })).toBeLessThan(0);
        expect(compareMonths({ year: 2026, month: 8 }, { year: 2026, month: 8 })).toBe(0);
        expect(compareMonths({ year: 2027, month: 0 }, { year: 2026, month: 11 })).toBeGreaterThan(
            0
        );
    });
});

describe('isSameDay and startOfDay', () => {
    it('compares by day and ignores the time', () => {
        expect(isSameDay(new Date(2026, 8, 20, 7, 30), new Date(2026, 8, 20, 23, 59))).toBe(true);
        expect(isSameDay(new Date(2026, 8, 20), new Date(2026, 8, 21))).toBe(false);
        expect(isSameDay(null, new Date())).toBe(false);
        expect(startOfDay(new Date(2026, 8, 20, 15, 45)).getHours()).toBe(0);
    });
});

describe('isDayDisabled', () => {
    const min = new Date(2026, 8, 20, 18, 0);
    const max = new Date(2026, 8, 25);

    it('allows the minimum and maximum days themselves, even with a time', () => {
        expect(isDayDisabled(new Date(2026, 8, 20), min, max)).toBe(false);
        expect(isDayDisabled(new Date(2026, 8, 25), min, max)).toBe(false);
    });

    it('blocks before the minimum and after the maximum', () => {
        expect(isDayDisabled(new Date(2026, 8, 19), min, max)).toBe(true);
        expect(isDayDisabled(new Date(2026, 8, 26), min, max)).toBe(true);
    });

    it('without limits, nothing is blocked', () => {
        expect(isDayDisabled(new Date(1990, 0, 1))).toBe(false);
    });
});

describe('Portuguese formatting', () => {
    it('writes the short date, the long date and the month title', () => {
        const date = new Date(2026, 8, 20);

        expect(formatDate(date)).toBe('20 set 2026');
        expect(formatDayMonth(date)).toBe('20 set');
        expect(formatFullDate(date)).toBe('20 de setembro de 2026');
        expect(formatLongDate(date)).toBe('domingo, 20 de setembro de 2026');
        expect(formatMonthYear({ year: 2026, month: 2 })).toBe('Março de 2026');
    });
});

describe('toIsoDate', () => {
    it('writes the local day, padded, without shifting to UTC', () => {
        expect(toIsoDate(new Date(2026, 0, 5))).toBe('2026-01-05');
        expect(toIsoDate(new Date(2026, 9, 21, 23, 30))).toBe('2026-10-21');
    });
});
