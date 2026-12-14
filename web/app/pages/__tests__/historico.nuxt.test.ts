import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api-client';
import { fetchRideHistory } from '@/lib/rides-api';
import type { User } from '@/lib/users-api';
import { asDriver, bruno, historyEntry } from '@/components/rides/__tests__/ride-history-entry';
import HistoryPage from '../historico.vue';

const { currentUser } = await vi.hoisted(async () => {
    const { ref } = await import('vue');
    return { currentUser: ref<Partial<User> | null>(null) };
});

mockNuxtImport('useAuth', () => () => ({
    user: currentUser,
    loadSession: () => Promise.resolve(currentUser.value),
}));

vi.mock('@/lib/rides-api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/rides-api')>()),
    fetchRideHistory: vi.fn(),
}));

const septemberRide = historyEntry();
const augustRide = historyEntry({
    id: 'r2',
    destination: { label: 'Savassi', latitude: -19.9381, longitude: -43.9347 },
    completedAt: new Date(2026, 7, 3, 18, 40).toISOString(),
});
const drivenRide = asDriver([bruno], { id: 'r3' });

type Page = Awaited<ReturnType<typeof mountSuspended<typeof HistoryPage>>>;
const mounted: { unmount: () => void }[] = [];

async function openPage(): Promise<Page> {
    const page = await mountSuspended(HistoryPage, {
        route: '/historico',
        attachTo: document.body,
    });
    mounted.push(page);
    await flushPromises();
    return page;
}

const roles = (page: Page) => page.findAll('[role="radio"]');
const months = (page: Page) => page.findAll('section h2').map((title) => title.text());
const cards = (page: Page) => page.findAllComponents({ name: 'RideHistoryCard' });

describe('history page', () => {
    beforeEach(() => {
        currentUser.value = { id: 'u9', name: 'Rafael Teixeira', offersRides: false };
        vi.mocked(fetchRideHistory)
            .mockReset()
            .mockResolvedValue([septemberRide, augustRide, drivenRide]);
    });

    afterEach(() => {
        mounted.splice(0).forEach((page) => page.unmount());
    });

    it('shows the passenger rides grouped by month for a passenger', async () => {
        const page = await openPage();

        expect(page.text()).toContain('Histórico de caronas');
        expect(roles(page)[0]!.attributes('aria-checked')).toBe('true');
        expect(months(page)).toEqual(['Setembro de 2026', 'Agosto de 2026']);
        expect(cards(page)).toHaveLength(2);
        expect(fetchRideHistory).toHaveBeenCalledTimes(1);
    });

    it('starts on the driver rides for a driver', async () => {
        currentUser.value = { id: 'u9', name: 'Rafael Teixeira', offersRides: true };
        const page = await openPage();

        expect(roles(page)[1]!.attributes('aria-checked')).toBe('true');
        expect(cards(page)).toHaveLength(1);
        expect(page.text()).toContain('com Bruno Andrade');
    });

    it('filters on the page when the role changes, without loading again', async () => {
        const page = await openPage();

        await roles(page)[1]!.trigger('click');

        expect(months(page)).toEqual(['Setembro de 2026']);
        expect(cards(page)).toHaveLength(1);
        expect(fetchRideHistory).toHaveBeenCalledTimes(1);
    });

    it('shows that the history is loading', async () => {
        vi.mocked(fetchRideHistory).mockReturnValue(new Promise(() => undefined));
        const page = await openPage();

        expect(page.find('[role="status"]').text()).toBe('Carregando seu histórico...');
        expect(cards(page)).toHaveLength(0);
    });

    it('explains the failure and loads again on request', async () => {
        vi.mocked(fetchRideHistory).mockRejectedValueOnce(new ApiError('network', 'offline'));
        const page = await openPage();

        const alert = page.find('[role="alert"]');
        expect(alert.text()).toContain('Não foi possível carregar seu histórico');
        expect(alert.text()).toContain(
            'Não foi possível falar com o servidor. Confira sua conexão e tente novamente.'
        );

        await alert.find('button').trigger('click');
        await flushPromises();

        expect(fetchRideHistory).toHaveBeenCalledTimes(2);
        expect(page.find('[role="alert"]').exists()).toBe(false);
        expect(cards(page)).toHaveLength(2);
    });

    it('explains an empty history for each role', async () => {
        vi.mocked(fetchRideHistory).mockResolvedValue([]);
        const page = await openPage();

        expect(page.text()).toContain('Nenhuma viagem como passageiro');
        expect(page.text()).toContain(
            'As caronas que você pegar aparecem aqui depois que o motorista concluir a corrida.'
        );

        await roles(page)[1]!.trigger('click');

        expect(page.text()).toContain('Nenhuma carona oferecida concluída');
        expect(page.text()).toContain(
            'As caronas que você oferecer aparecem aqui assim que você concluir a corrida.'
        );
    });

    it('opens the receipt of the chosen ride with the name of the person', async () => {
        const page = await openPage();

        await cards(page)[1]!.trigger('click');
        await flushPromises();

        const receipt = document.querySelector('[role="dialog"]')!;
        expect(receipt.textContent).toContain('Comprovante da carona');
        expect(receipt.textContent).toContain('Rafael Teixeira');
        expect(receipt.textContent).toContain('Estação Gameleira → Savassi');
    });

    it('opens the receipt without a name when the session has none', async () => {
        currentUser.value = null;
        const page = await openPage();

        await cards(page)[0]!.trigger('click');
        await flushPromises();

        const passengerRow = document.querySelector('[role="dialog"] dl > div dd')!;
        expect(passengerRow.textContent?.trim()).toBe('');
    });

    it('closes the receipt with Esc', async () => {
        const page = await openPage();
        await cards(page)[0]!.trigger('click');
        await flushPromises();

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await flushPromises();

        expect(document.querySelector('[role="dialog"]')).toBeNull();
    });
});
