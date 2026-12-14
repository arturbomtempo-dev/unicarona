import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import HomeDriverMetrics from '../HomeDriverMetrics.vue';

const plain = (text: string) => text.replace(/\u00a0/g, ' ');

describe('HomeDriverMetrics', () => {
    it('shows the earnings of the month and the passengers carried', async () => {
        const card = await mountSuspended(HomeDriverMetrics, {
            props: {
                monthlyEarningsCents: 2625,
                passengersTransported: 14,
            },
        });

        const pairs = card
            .findAll('dl > div')
            .map((item) => [item.find('dt').text(), plain(item.find('dd').text())]);
        expect(pairs).toEqual([
            ['Arrecadado neste mês', 'R$ 26,25'],
            ['Passageiros transportados', '14'],
        ]);
    });
});
