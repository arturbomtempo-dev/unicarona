import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import RideHistoryCard from '../RideHistoryCard.vue';
import { asDriver, bruno, historyEntry, lucas } from './ride-history-entry';

async function openCard(ride = historyEntry()) {
    return mountSuspended(RideHistoryCard, { props: { ride } });
}

const plain = (text: string | undefined) => (text ?? '').replace(/\u00a0/g, ' ');

describe('RideHistoryCard', () => {
    it('shows the route, the day, the driver and the price paid by the passenger', async () => {
        const card = await openCard();

        expect(card.text()).toContain('Estação Gameleira → PUC Minas');
        expect(plain(card.text())).toContain('15 set · por Bruno Andrade · R$ 6,00');
        expect(card.find('[data-slot="badge"]').exists()).toBe(false);
        expect(plain(card.attributes('aria-label'))).toBe(
            'Ver comprovante: Estação Gameleira → PUC Minas, 15 set · por Bruno Andrade · R$ 6,00'
        );
    });

    it('shows the passengers and the amount received by the driver', async () => {
        const card = await openCard(asDriver([bruno, lucas]));

        expect(plain(card.text())).toContain(
            '15 set · com Bruno Andrade e Lucas Fernandes · R$ 10,02'
        );
    });

    it('leaves the counterpart out when the driver had no passengers', async () => {
        const card = await openCard(asDriver([], { earnedCents: null }));

        expect(plain(card.text())).toContain('15 set · R$ 0,00');
    });

    it('marks a ride that still needs a rating', async () => {
        const card = await openCard(historyEntry({ pendingRatingCount: 1 }));

        expect(card.find('[data-slot="badge"]').text()).toBe('Avaliação pendente');
        expect(card.attributes('aria-label')).toMatch(/, avaliação pendente$/);
    });

    it('marks a ride already rated', async () => {
        const card = await openCard(
            historyEntry({
                myRatings: [{ rateeId: 'u1', score: 5, comment: null, createdAt: '2026-09-15' }],
            })
        );

        expect(card.find('[data-slot="badge"]').text()).toBe('Avaliada');
        expect(card.attributes('aria-label')).toMatch(/, avaliada$/);
    });

    it('asks to open the receipt of the ride', async () => {
        const ride = historyEntry();
        const card = await openCard(ride);

        await card.trigger('click');

        expect(card.emitted('open')).toEqual([[ride]]);
    });
});
