import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'vue-sonner';

import { ApiError } from '@/lib/api-client';
import { fetchMyMetrics, type UserMetrics } from '@/lib/metrics-api';
import { setOffersRides, type User } from '@/lib/users-api';
import { fetchWallet, type Wallet } from '@/lib/wallet-api';
import ProfilePage from '../perfil.vue';

const { currentUser, reload, mergeUser } = await vi.hoisted(async () => {
    const { ref } = await import('vue');
    const currentUser = ref<User | null>(null);
    return {
        currentUser,
        reload: vi.fn(),
        mergeUser: vi.fn((user: User) => {
            currentUser.value = user;
        }),
    };
});

mockNuxtImport('useAuth', () => () => ({
    user: currentUser,
    reload,
    mergeUser,
    loadSession: () => Promise.resolve(currentUser.value),
}));

vi.mock('vue-sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

vi.mock('@/lib/metrics-api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/metrics-api')>()),
    fetchMyMetrics: vi.fn(),
}));

vi.mock('@/lib/wallet-api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/wallet-api')>()),
    fetchWallet: vi.fn(),
}));

vi.mock('@/lib/users-api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/users-api')>()),
    setOffersRides: vi.fn(),
}));

const rafael: User = {
    id: 'u1',
    name: 'Rafael Teixeira',
    email: 'rafael@pucminas.edu.br',
    phone: '31999998888',
    cpf: '52998224725',
    university: 'PUC Minas',
    avatarUrl: null,
    status: 'active',
    offersRides: false,
    createdAt: '2026-08-01T12:00:00.000Z',
};

const metrics: UserMetrics = {
    driver: {
        completedRides: 7,
        averageRating: 4.8,
        ratingCount: 6,
        passengersTransported: 12,
        totalEarnedCents: 4200,
        monthlyEarningsCents: 1500,
    },
    passenger: { completedRides: 3, averageRating: null, ratingCount: 0, totalSpentCents: 1800 },
    month: {
        startAt: '2026-11-01T03:00:00.000Z',
        endAt: '2026-12-01T03:00:00.000Z',
        timeZone: 'America/Sao_Paulo',
    },
};

type Page = Awaited<ReturnType<typeof mountSuspended<typeof ProfilePage>>>;
const mounted: { unmount: () => void }[] = [];

async function openPage(): Promise<Page> {
    const page = await mountSuspended(ProfilePage, { route: '/perfil', attachTo: document.body });
    mounted.push(page);
    await flushPromises();
    return page;
}

const stats = (page: Page) =>
    page
        .findAll('section[aria-labelledby="perfil-nome"] dl > div')
        .map((stat) => [stat.find('dt').text(), stat.find('dd').text()]);
const walletLink = (page: Page) => page.find('a[href="/carteira/nova"]');
const perspective = (page: Page) =>
    page.findAll('[aria-labelledby="perspectiva-titulo"] [role="radio"]');

function buttonNamed(name: string) {
    return [...document.querySelectorAll('button')].find(
        (button) => button.textContent?.trim() === name
    ) as HTMLButtonElement;
}

describe('profile page', () => {
    beforeEach(() => {
        currentUser.value = { ...rafael };
        reload.mockReset().mockResolvedValue(undefined);
        mergeUser.mockClear();
        vi.mocked(fetchMyMetrics).mockReset().mockResolvedValue(metrics);
        vi.mocked(fetchWallet).mockReset().mockResolvedValue(null);
        vi.mocked(setOffersRides).mockReset();
        vi.mocked(toast.success).mockClear();
        vi.mocked(toast.error).mockClear();
    });

    afterEach(() => {
        mounted.splice(0).forEach((page) => page.unmount());
    });

    it('shows the identity, the contacts and the passenger metrics of a passenger', async () => {
        const page = await openPage();

        expect(page.text()).toContain('Meu perfil');
        expect(page.find('#perfil-nome').text()).toBe('Rafael Teixeira');
        expect(page.text()).toContain('PUC Minas');
        expect(page.text()).toContain('Estudante verificado');
        expect(page.text()).toContain('rafael@pucminas.edu.br');
        expect(page.text()).toContain('(31) 99999-8888');
        expect(stats(page)).toEqual([
            ['Avaliação', 'Sem avaliações'],
            ['Caronas concluídas', '3'],
        ]);
        expect(reload).toHaveBeenCalledTimes(1);
        expect(walletLink(page).exists()).toBe(false);
        expect(fetchWallet).not.toHaveBeenCalled();
        expect(perspective(page).map((radio) => radio.attributes('aria-checked'))).toEqual([
            'false',
            'true',
        ]);
    });

    it('shows the driver metrics and the wallet card of a driver without a wallet', async () => {
        currentUser.value = { ...rafael, offersRides: true };
        const page = await openPage();

        expect(stats(page)).toEqual([
            ['Avaliação', '4,8'],
            ['Caronas concluídas', '7'],
        ]);
        expect(walletLink(page).attributes('aria-label')).toBe(
            'Carteira digital, não criada. Criar carteira no Asaas'
        );
        expect(walletLink(page).text()).toContain('Não criada');
    });

    it('shows the status of the wallet of a driver', async () => {
        currentUser.value = { ...rafael, offersRides: true };
        vi.mocked(fetchWallet).mockResolvedValue({ status: 'in_progress' } as Wallet);
        const page = await openPage();

        expect(walletLink(page).attributes('aria-label')).toBe(
            'Carteira digital, em andamento. Ver carteira'
        );
        expect(walletLink(page).text()).toContain('Em andamento');
    });

    it('treats a wallet that cannot be checked as not created', async () => {
        currentUser.value = { ...rafael, offersRides: true };
        vi.mocked(fetchWallet).mockRejectedValue(new ApiError('network', 'offline'));
        const page = await openPage();

        expect(walletLink(page).text()).toContain('Não criada');
    });

    it('warns when the data could not be refreshed and keeps the known profile', async () => {
        reload.mockRejectedValue(new ApiError('network', 'offline'));
        const page = await openPage();

        expect(toast.error).toHaveBeenCalledWith('Não foi possível atualizar seus dados.', {
            description:
                'Não foi possível falar com o servidor. Confira sua conexão e tente novamente.',
        });
        expect(page.find('#perfil-nome').text()).toBe('Rafael Teixeira');
    });

    it('shows nothing while there is no user', async () => {
        currentUser.value = null;
        const page = await openPage();

        expect(page.find('#perfil-nome').exists()).toBe(false);
        expect(fetchMyMetrics).not.toHaveBeenCalled();
    });

    it('shows the metrics loading and unavailable before they arrive', async () => {
        vi.mocked(fetchMyMetrics).mockReturnValue(new Promise(() => undefined));
        const page = await openPage();

        expect(page.text()).toContain('Carregando métricas...');
        expect(stats(page)).toEqual([
            ['Avaliação', 'Indisponível'],
            ['Caronas concluídas', 'Indisponível'],
        ]);
    });

    it('explains a metrics failure and loads them again on request', async () => {
        vi.mocked(fetchMyMetrics).mockRejectedValueOnce(new ApiError('network', 'offline'));
        const page = await openPage();

        expect(page.find('[role="alert"]').text()).toBe('Não foi possível carregar suas métricas.');

        buttonNamed('Tentar carregar métricas').click();
        await flushPromises();

        expect(fetchMyMetrics).toHaveBeenCalledTimes(2);
        expect(stats(page)[1]).toEqual(['Caronas concluídas', '3']);
    });

    it('links to the full summary', async () => {
        const page = await openPage();

        expect(page.find('#conteudo a[href="/painel"]').text()).toContain('Meu resumo');
    });

    it('switches to the driver mode, loads the wallet and confirms it', async () => {
        const driver = { ...rafael, offersRides: true };
        vi.mocked(setOffersRides).mockResolvedValue(driver);
        const page = await openPage();

        await perspective(page)[0]!.trigger('click');
        await flushPromises();

        expect(setOffersRides).toHaveBeenCalledWith(expect.anything(), 'u1', true);
        expect(mergeUser).toHaveBeenCalledWith(driver);
        expect(toast.success).toHaveBeenCalledWith('Você está no modo motorista.');
        expect(fetchWallet).toHaveBeenCalledTimes(1);
        expect(walletLink(page).exists()).toBe(true);
        expect(stats(page)[1]).toEqual(['Caronas concluídas', '7']);
    });

    it('switches back to the passenger mode', async () => {
        currentUser.value = { ...rafael, offersRides: true };
        vi.mocked(setOffersRides).mockResolvedValue({ ...rafael, offersRides: false });
        const page = await openPage();

        await perspective(page)[1]!.trigger('click');
        await flushPromises();

        expect(toast.success).toHaveBeenCalledWith('Você está no modo passageiro.');
        expect(walletLink(page).exists()).toBe(false);
    });

    it('locks the perspective while it changes', async () => {
        let finish: (user: User) => void = () => undefined;
        vi.mocked(setOffersRides).mockReturnValue(new Promise((resolve) => (finish = resolve)));
        const page = await openPage();

        await perspective(page)[0]!.trigger('click');

        expect(perspective(page).every((radio) => radio.attributes('disabled') !== undefined)).toBe(
            true
        );
        finish({ ...rafael, offersRides: true });
        await flushPromises();
        expect(perspective(page).some((radio) => radio.attributes('disabled') !== undefined)).toBe(
            false
        );
    });

    it('explains why the perspective did not change', async () => {
        vi.mocked(setOffersRides).mockRejectedValue(new ApiError('network', 'offline'));
        const page = await openPage();

        await perspective(page)[0]!.trigger('click');
        await flushPromises();

        expect(toast.error).toHaveBeenCalledWith('Não foi possível trocar a perspectiva.', {
            description:
                'Não foi possível falar com o servidor. Confira sua conexão e tente novamente.',
        });
        expect(mergeUser).not.toHaveBeenCalled();
        expect(perspective(page)[1]!.attributes('aria-checked')).toBe('true');
    });

    it('ignores a click on the perspective already active', async () => {
        const page = await openPage();

        await perspective(page)[1]!.trigger('click');

        expect(setOffersRides).not.toHaveBeenCalled();
    });

    it('opens the profile editor and keeps the saved data', async () => {
        await openPage();

        buttonNamed('Editar perfil').click();
        await flushPromises();

        expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Editar perfil');
        const editor = mounted[0] as unknown as Page;
        const updated = { ...rafael, name: 'Rafael T. Souza' };
        editor.findComponent({ name: 'EditProfileDialog' }).vm.$emit('saved', updated);
        await flushPromises();

        expect(mergeUser).toHaveBeenCalledWith(updated);
        expect(editor.find('#perfil-nome').text()).toBe('Rafael T. Souza');
    });

    it('opens the password change', async () => {
        await openPage();

        buttonNamed('Alterar senha').click();
        await flushPromises();

        expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Alterar senha');
    });

    it('switches the theme from the appearance card', async () => {
        const page = await openPage();
        const colorMode = useColorMode();
        colorMode.preference = 'light';
        await flushPromises();

        const themeSwitch = page.find('[aria-label="Usar tema escuro"]');
        expect(page.text()).toContain('Tema claro');
        await themeSwitch.trigger('click');
        await flushPromises();

        expect(colorMode.preference).toBe('dark');
        await page.find('[aria-label="Usar tema escuro"]').trigger('click');
        expect(colorMode.preference).toBe('light');
    });

    it('closes the profile editor and the password change with Esc', async () => {
        await openPage();

        for (const name of ['Editar perfil', 'Alterar senha']) {
            buttonNamed(name).click();
            await flushPromises();
            expect(document.querySelector('[role="dialog"]')).not.toBeNull();

            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
            await flushPromises();
            expect(document.querySelector('[role="dialog"]')).toBeNull();
        }
    });
});
