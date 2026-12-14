import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api-client';
import type { Ride } from '@/lib/rides-api';
import type { User } from '@/lib/users-api';
import { fetchWallet, type Wallet } from '@/lib/wallet-api';
import OfferRidePage from '../nova.vue';

const { currentUser } = await vi.hoisted(async () => {
    const { ref } = await import('vue');
    return { currentUser: ref<Partial<User> | null>(null) };
});

const { navigateToMock } = vi.hoisted(() => ({ navigateToMock: vi.fn() }));

mockNuxtImport('navigateTo', () => navigateToMock);

mockNuxtImport('useAuth', () => () => ({
    user: currentUser,
    loadSession: () => Promise.resolve(currentUser.value),
}));

vi.mock('@/lib/wallet-api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/wallet-api')>()),
    fetchWallet: vi.fn(),
}));

vi.mock('@/lib/rides-api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/rides-api')>()),
    fetchRidePricing: () => Promise.resolve({ fareCents: 525, feeCents: 75, totalCents: 600 }),
    fetchMyRides: () => Promise.resolve([]),
}));

async function openPage() {
    const page = await mountSuspended(OfferRidePage, { route: '/caronas/nova' });
    await flushPromises();
    return page;
}

const offerForm = (page: Awaited<ReturnType<typeof openPage>>) =>
    page.findComponent({ name: 'RideOfferForm' });

describe('offer ride page', () => {
    beforeEach(() => {
        currentUser.value = { id: 'u1', offersRides: true, cpf: '52998224725' };
        navigateToMock.mockReset();
        vi.mocked(fetchWallet)
            .mockReset()
            .mockResolvedValue({ status: 'active' } as Wallet);
    });

    it('sends a passenger to the profile to turn on the driver mode, without asking for a wallet', async () => {
        currentUser.value = { id: 'u1', offersRides: false };
        const page = await openPage();

        expect(page.text()).toContain('Ative o modo motorista para oferecer caronas');
        expect(
            page.findAll('a[href="/perfil"]').some((link) => link.text() === 'Ir para o perfil')
        ).toBe(true);
        expect(fetchWallet).not.toHaveBeenCalled();
        expect(offerForm(page).exists()).toBe(false);
    });

    it('stays blocked while the wallet is being checked', async () => {
        vi.mocked(fetchWallet).mockReturnValue(new Promise(() => undefined));
        const page = await mountSuspended(OfferRidePage, { route: '/caronas/nova' });

        expect(page.find('[role="status"]').text()).toBe('Verificando a carteira...');
        expect(offerForm(page).exists()).toBe(false);
    });

    it('asks a driver without a wallet to create one', async () => {
        vi.mocked(fetchWallet).mockResolvedValue(null);
        const page = await openPage();

        expect(page.text()).toContain(
            'Você precisa de uma carteira para receber o valor de cada carona.'
        );
        expect(page.find('a[href="/carteira/nova"]').text()).toBe('Criar carteira');
        expect(offerForm(page).exists()).toBe(false);
    });

    it('sends a driver whose wallet signup is still running to follow it', async () => {
        vi.mocked(fetchWallet).mockResolvedValue({ status: 'in_progress' } as Wallet);
        const page = await openPage();

        expect(page.text()).toContain('O cadastro da sua carteira ainda está em andamento.');
        expect(page.find('a[href="/carteira/nova"]').text()).toBe('Acompanhar cadastro');
        expect(offerForm(page).exists()).toBe(false);
    });

    it('keeps blocking when the wallet cannot be checked', async () => {
        vi.mocked(fetchWallet).mockRejectedValue(new ApiError('network', 'offline'));
        const page = await openPage();

        expect(page.find('a[href="/carteira/nova"]').exists()).toBe(true);
        expect(offerForm(page).exists()).toBe(false);
    });

    it('shows only the form to publish, with a way to the published rides', async () => {
        const page = await openPage();

        expect(offerForm(page).exists()).toBe(true);
        expect(page.findComponent({ name: 'PublishedRides' }).exists()).toBe(false);
        expect(page.text()).toContain('Nova carona');
        expect(page.find('#conteudo a[href="/caronas"]').text()).toBe('Ver minhas caronas');
    });

    it('opens my rides after the form publishes a ride', async () => {
        const page = await openPage();

        offerForm(page).vm.$emit('published', { id: 'r1' } as Ride);
        await flushPromises();

        expect(navigateToMock).toHaveBeenCalledWith('/caronas');
    });
});
