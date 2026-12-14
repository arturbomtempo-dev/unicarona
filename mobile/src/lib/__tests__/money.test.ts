import { formatCents } from '../money';

describe('formatCents', () => {
    it.each([
        [0, 'R$ 0,00'],
        [5, 'R$ 0,05'],
        [600, 'R$ 6,00'],
        [950, 'R$ 9,50'],
        [123456, 'R$ 1.234,56'],
        [100000000, 'R$ 1.000.000,00'],
        [-250, '-R$ 2,50'],
    ])('formats %i cents as %s', (cents, expected) => {
        expect(formatCents(cents)).toBe(expected);
    });
});
