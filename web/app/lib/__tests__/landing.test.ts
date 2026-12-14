import { describe, expect, it } from 'vitest';

import {
    CONVENIENCE_FEE_CENTS,
    LANDING_SECTIONS,
    rideTotalCents,
    SAMPLE_FARE_CENTS,
    SAMPLE_TOTAL_CENTS,
} from '@/lib/landing';
import { formatCents } from '@/lib/money';

describe('landing content', () => {
    it('adds the convenience fee to the fixed fare', () => {
        expect(rideTotalCents(SAMPLE_FARE_CENTS, CONVENIENCE_FEE_CENTS)).toBe(600);
        expect(SAMPLE_TOTAL_CENTS).toBe(600);
    });

    it('uses unique section anchors', () => {
        const ids = LANDING_SECTIONS.map((section) => section.id);
        expect(new Set(ids).size).toBe(ids.length);
    });
});

describe('formatCents', () => {
    it('formats cents as Brazilian reais without breaking after the symbol', () => {
        expect(formatCents(525)).toBe('R$\u00a05,25');
        expect(formatCents(600)).toBe('R$\u00a06,00');
        expect(formatCents(123456)).toBe('R$\u00a01.234,56');
    });
});
