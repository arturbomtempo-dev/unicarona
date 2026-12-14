import { summarizeSplits } from './wallet-earnings.js';

describe('summarizeSplits', () => {
    it('is zero when nothing was sent to the wallet', () => {
        expect(summarizeSplits([])).toEqual({ receivedCents: 0, toReleaseCents: 0 });
    });

    it('counts only finished splits as received and credits in transit as to release', () => {
        expect(
            summarizeSplits([
                { status: 'DONE', totalValue: 3.5 },
                { status: 'DONE', totalValue: 6 },
                { status: 'AWAITING_CREDIT', totalValue: 2.25 },
            ])
        ).toEqual({ receivedCents: 950, toReleaseCents: 225 });
    });

    it('ignores splits of charges nobody paid, cancelled, refused and refunded ones', () => {
        expect(
            summarizeSplits([
                { status: 'PENDING', totalValue: 7 },
                { status: 'CANCELLED', totalValue: 7 },
                { status: 'REFUSED', totalValue: 7 },
                { status: 'REFUNDED', totalValue: 7 },
            ])
        ).toEqual({ receivedCents: 0, toReleaseCents: 0 });
    });

    it('avoids floating point drift when converting reais to cents', () => {
        expect(
            summarizeSplits([
                { status: 'DONE', totalValue: 0.1 },
                { status: 'DONE', totalValue: 0.2 },
            ]).receivedCents
        ).toBe(30);
    });
});
