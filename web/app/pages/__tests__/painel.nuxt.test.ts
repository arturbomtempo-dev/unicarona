import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api-client';
import { fetchMyMetrics, type UserMetrics } from '@/lib/metrics-api';
import type { User } from '@/lib/users-api';
import DashboardPage from '../painel.vue';

const { currentUser } = await vi.hoisted(async () => {
    const { ref } = await import('vue');
    return { currentUser: ref<Partial<User> | null>(null) };
});

mockNuxtImport('useAuth', () => () => ({
    user: currentUser,
    loadSession: () => Promise.resolve(currentUser.value),
}));

vi.mock('@/lib/metrics-api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/metrics-api')>()),
    fetchMyMetrics: vi.fn(),
}));

const metrics: UserMetrics = {
    driver: {
        completedRides: 7,
        averageRating: 4.75,
        ratingCount: 6,
        passengersTransported: 12,
        totalEarnedCents: 4200,
        monthlyEarningsCents: 1500,
    },
    passenger: { completedRides: 1, averageRating: 5, ratingCount: 1, totalSpentCents: 600 },
    month: {
        startAt: '2026-11-01T03:00:00.000Z',
        endAt: '2026-12-01T03:00:00.000Z',
        timeZone: 'America/Sao_Paulo',
    },
};

type Page = Awaited<ReturnType<typeof mountSuspended<typeof DashboardPage>>>;
const mounted: { unmount: () => void }[] = [];

async function openPage(): Promise<Page> {
    const page = await mountSuspended(DashboardPage, { route: '/painel' });
    mounted.push(page);
    await flushPromises();
    return page;
}

const plain = (text: string) => text.replace(/\u00a0/g, ' ');
const roles = (page: Page) => page.findAll('[aria-label="Ver o resumo como"] [role="radio"]');
const cards = (page: Page) =>
    page.findAll('dl > div').map((card) => card.findAll('dt, dd').map((cell) => cell.text()));
const total = (page: Page) => plain(page.find('[aria-labelledby="metrics-total"]').text());

describe('dashboard page', () => {
    beforeEach(() => {
        currentUser.value = { id: 'u1', offersRides: false };
        vi.mocked(fetchMyMetrics).mockReset().mockResolvedValue(metrics);
    });

    afterEach(() => {
        mounted.splice(0).forEach((page) => page.unmount());
    });

    it('shows the passenger summary of a passenger', async () => {
        const page = await openPage();

        expect(page.find('h1').text()).toBe('Meu resumo');
        expect(roles(page).map((role) => role.attributes('aria-checked'))).toEqual([
            'true',
            'false',
        ]);
        expect(total(page)).toContain('Total gasto em caronas');
        expect(total(page)).toContain('R$ 6,00');
        expect(cards(page)).toEqual([
            ['Caronas realizadas', '1', 'Trajetos concluídos'],
            ['Nota média recebida', '5,0', '1 avaliação recebida'],
        ]);
        expect(page.text()).not.toContain('Seu histórico começa na primeira carona');
        expect(page.find('#conteudo a[href="/historico"]').text()).toBe('Ver histórico de caronas');
    });

    it('starts on the driver summary of a driver', async () => {
        currentUser.value = { id: 'u1', offersRides: true };
        const page = await openPage();

        expect(total(page)).toContain('Total arrecadado');
        expect(total(page)).toContain('R$ 42,00');
        expect(cards(page)).toEqual([
            ['Caronas oferecidas', '7', 'Trajetos concluídos'],
            ['Passageiros transportados', '12', 'Nas caronas concluídas'],
            ['Nota média recebida', '4,75', '6 avaliações recebidas'],
        ]);
    });

    it('switches the role on the page without loading again', async () => {
        const page = await openPage();

        await roles(page)[1]!.trigger('click');

        expect(roles(page)[1]!.attributes('aria-checked')).toBe('true');
        expect(total(page)).toContain('Total arrecadado');
        expect(fetchMyMetrics).toHaveBeenCalledTimes(1);
    });

    it('follows the mode when the person changes it elsewhere', async () => {
        const page = await openPage();

        currentUser.value = { id: 'u1', offersRides: true };
        await flushPromises();

        expect(roles(page)[1]!.attributes('aria-checked')).toBe('true');
    });

    it('invites a person without completed rides to the first one', async () => {
        vi.mocked(fetchMyMetrics).mockResolvedValue({
            ...metrics,
            passenger: {
                completedRides: 0,
                averageRating: null,
                ratingCount: 0,
                totalSpentCents: 0,
            },
            driver: { ...metrics.driver, completedRides: 0 },
        });
        const page = await openPage();

        expect(page.text()).toContain('Seu histórico começa na primeira carona');
        expect(page.text()).toContain(
            'Pegue uma carona e, quando a corrida for concluída, seus resultados aparecem aqui.'
        );
        expect(cards(page)[1]).toEqual([
            'Nota média recebida',
            'Sem avaliações',
            '0 avaliações recebidas',
        ]);

        await roles(page)[1]!.trigger('click');

        expect(page.text()).toContain(
            'Conclua uma carona como motorista para acompanhar seus resultados aqui.'
        );
    });

    it('shows that the summary is loading', async () => {
        vi.mocked(fetchMyMetrics).mockReturnValue(new Promise(() => undefined));
        const page = await openPage();

        expect(page.find('[role="status"]').text()).toBe('Carregando seu resumo...');
    });

    it('explains the failure and loads again on request', async () => {
        vi.mocked(fetchMyMetrics).mockRejectedValueOnce(new ApiError('network', 'offline'));
        const page = await openPage();

        const alert = page.find('[role="alert"]');
        expect(alert.text()).toContain('Não foi possível carregar seu resumo');
        expect(alert.text()).toContain(
            'Não foi possível falar com o servidor. Confira sua conexão e tente novamente.'
        );

        await alert.find('button').trigger('click');
        await flushPromises();

        expect(fetchMyMetrics).toHaveBeenCalledTimes(2);
        expect(total(page)).toContain('R$ 6,00');
    });
});
