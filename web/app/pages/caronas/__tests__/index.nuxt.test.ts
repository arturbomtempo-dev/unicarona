import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { publishedRide } from '@/components/rides/__tests__/ride-request';
import { ApiError } from '@/lib/api-client';
import { fetchPendingRatings } from '@/lib/ratings-api';
import { fetchMyRides } from '@/lib/rides-api';
import RidesPage from '../index.vue';

mockNuxtImport('useAuth', () => () => ({
    user: { value: { id: 'driver-1', offersRides: true } },
    loadSession: () => Promise.resolve({ id: 'driver-1', offersRides: true }),
}));

vi.mock('vue-sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

vi.mock('@/lib/rides-api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/rides-api')>()),
    fetchMyRides: vi.fn(),
}));

vi.mock('@/lib/ratings-api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/ratings-api')>()),
    fetchPendingRatings: vi.fn(),
}));

type Page = Awaited<ReturnType<typeof mountSuspended<typeof RidesPage>>>;
const mounted: { unmount: () => void }[] = [];

async function openPage(): Promise<Page> {
    const page = await mountSuspended(RidesPage, { route: '/caronas' });
    mounted.push(page);
    await flushPromises();
    return page;
}

const content = (page: Page) => page.find('#conteudo');

describe('my rides page', () => {
    beforeEach(() => {
        vi.mocked(fetchMyRides).mockReset().mockResolvedValue([publishedRide()]);
        vi.mocked(fetchPendingRatings).mockReset().mockResolvedValue([]);
    });

    afterEach(() => {
        mounted.splice(0).forEach((page) => page.unmount());
    });

    it('lists the offered rides without the ride execution buttons', async () => {
        const page = await openPage();

        expect(page.find('h1').text()).toBe('Minhas caronas');
        expect(content(page).findAll('article')).toHaveLength(1);
        expect(content(page).text()).toContain('Estação Gameleira');
        expect(content(page).text()).not.toContain('Iniciar corrida');
        expect(content(page).text()).not.toContain('Concluir corrida');
        expect(page.find('a[href="/caronas/nova"]').exists()).toBe(true);
    });

    it('keeps the pending ratings on this page', async () => {
        const page = await openPage();

        expect(fetchPendingRatings).toHaveBeenCalledTimes(1);
        expect(content(page).find('#avaliacoes').exists()).toBe(true);
    });

    it('asks only to rate the passengers, since the driver is rated in the app', async () => {
        const person = (id: string, name: string, role: 'driver' | 'passenger') => ({
            user: { id, name, university: 'PUC Minas', avatarUrl: null },
            role,
            rating: null,
        });
        vi.mocked(fetchPendingRatings).mockResolvedValue([
            {
                rideId: 'r1',
                origin: { label: 'Estação Gameleira', latitude: -19.9372, longitude: -43.9879 },
                destination: { label: 'PUC Minas', latitude: -19.9227, longitude: -43.9925 },
                departureAt: '2030-10-10T10:20:00.000Z',
                completedAt: '2030-10-10T10:55:00.000Z',
                targets: [
                    person('u1', 'Bruno Andrade', 'passenger'),
                    person('u2', 'Camila Ribeiro', 'driver'),
                ],
            },
        ]);
        const page = await openPage();
        const ratings = content(page).find('#avaliacoes').text();

        expect(ratings).toContain('Bruno Andrade');
        expect(ratings).not.toContain('Camila Ribeiro');
        expect(ratings).not.toContain('Avalie o motorista');
    });

    it('explains an empty list', async () => {
        vi.mocked(fetchMyRides).mockResolvedValue([]);
        const page = await openPage();

        expect(content(page).text()).toContain('Nenhuma carona publicada');
    });

    it('shows the error and loads the rides again on request', async () => {
        vi.mocked(fetchMyRides)
            .mockRejectedValueOnce(new ApiError('network', 'offline'))
            .mockResolvedValue([publishedRide()]);
        const page = await openPage();

        expect(content(page).text()).toContain('Não foi possível carregar suas caronas');
        await content(page)
            .findAll('button')
            .find((button) => button.text() === 'Tentar de novo')!
            .trigger('click');
        await flushPromises();

        expect(content(page).findAll('article')).toHaveLength(1);
        expect(fetchPendingRatings).toHaveBeenCalledTimes(1);
    });
});
