import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import StarRating from '../StarRating.vue';

describe('StarRating', () => {
    it('starts without a score under the default label', async () => {
        const rating = await mountSuspended(StarRating);

        expect(rating.attributes('aria-label')).toBe('Nota');
        const stars = rating.findAll('[role="radio"]');
        expect(stars.map((star) => star.attributes('aria-label'))).toEqual([
            '1 estrela',
            '2 estrelas',
            '3 estrelas',
            '4 estrelas',
            '5 estrelas',
        ]);
        expect(stars.every((star) => star.attributes('aria-checked') === 'false')).toBe(true);
        expect(rating.find('.fill-primary').exists()).toBe(false);
    });

    it('fills the stars up to the score', async () => {
        const rating = await mountSuspended(StarRating, { props: { modelValue: 3 } });

        expect(rating.findAll('.fill-primary')).toHaveLength(3);
    });

    it('cannot be changed when read only', async () => {
        const rating = await mountSuspended(StarRating, {
            props: { modelValue: 4, readonly: true },
        });

        expect(
            rating
                .findAll('[role="radio"]')
                .every((star) => star.attributes('disabled') !== undefined)
        ).toBe(true);
        await rating.findAll('[role="radio"]')[0]!.trigger('click');
        expect(rating.emitted('update:modelValue')).toBeUndefined();
    });
});
