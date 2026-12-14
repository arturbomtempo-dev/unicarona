import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'vue-sonner';

import { ApiError } from '@/lib/api-client';
import type { User } from '@/lib/users-api';
import { fetchWallet, fetchWalletDetails, type Wallet, type WalletDetails } from '@/lib/wallet-api';
import WalletPage from '../nova.vue';

const { currentUser } = await vi.hoisted(async () => {
    const { ref } = await import('vue');
    return { currentUser: ref<Partial<User> | null>(null) };
});

mockNuxtImport('useAuth', () => () => ({
    user: currentUser,
    loadSession: () => Promise.resolve(currentUser.value),
}));

vi.mock('vue-sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

vi.mock('@/lib/wallet-api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/wallet-api')>()),
    fetchWallet: vi.fn(),
    fetchWalletDetails: vi.fn(),
}));

const inProgress: Wallet = {
    id: 'w1',
    status: 'in_progress',
    asaasWalletId: 'asaas-123',
    steps: [
        { key: 'data_sent', state: 'done' },
        { key: 'activation_email', state: 'in_progress' },
        { key: 'asaas_access', state: 'pending' },
        { key: 'documents', state: 'pending' },
        { key: 'release', state: 'pending' },
    ],
    secondsRemaining: 30,
    createdAt: '2026-11-20T12:00:00.000Z',
};

const active: Wallet = { ...inProgress, status: 'active', secondsRemaining: null };

const details: WalletDetails = {
    holder: { name: 'Rafael Teixeira', email: 'rafael@pucminas.edu.br', cpf: '529.982.247-25' },
    account: { agency: '0001', number: '123456', digit: '7' },
    asaasWalletId: 'asaas-123',
    earnings: { receivedCents: 4200, toReleaseCents: 600 },
    panelUrl: 'https://sandbox.asaas.com',
    createdAt: '2026-11-20T12:00:00.000Z',
};

type Page = Awaited<ReturnType<typeof mountSuspended<typeof WalletPage>>>;
const mounted: { unmount: () => void }[] = [];

async function openPage(): Promise<Page> {
    const page = await mountSuspended(WalletPage, {
        route: '/carteira/nova',
        attachTo: document.body,
    });
    mounted.push(page);
    await flushPromises();
    return page;
}

const plain = (text: string) => text.replace(/\u00a0/g, ' ');
const steps = (page: Page) => page.findAll('ol > li').map((step) => step.attributes('aria-label'));
const accountRows = (page: Page) =>
    page
        .findAll('[aria-label="Conta no Asaas"] dl > div')
        .map((row) => [row.find('dt').text(), row.find('dd').text()]);

function buttonNamed(page: Page, name: string) {
    return page.findAll('button').find((button) => button.text() === name)!;
}

async function poll() {
    await vi.advanceTimersByTimeAsync(3000);
    await flushPromises();
}

describe('wallet page', () => {
    beforeEach(() => {
        currentUser.value = { id: 'u1', cpf: '52998224725', offersRides: true };
        vi.mocked(fetchWallet).mockReset().mockResolvedValue(null);
        vi.mocked(fetchWalletDetails).mockReset().mockResolvedValue(details);
        vi.mocked(toast.success).mockClear();
    });

    afterEach(() => {
        mounted.splice(0).forEach((page) => page.unmount());
        vi.useRealTimers();
    });

    it('offers the signup form when there is no wallet', async () => {
        const page = await openPage();

        expect(page.text()).toContain('Carteira digital');
        expect(page.find('a[aria-label="Voltar ao perfil"]').attributes('href')).toBe('/perfil');
        expect(page.findComponent({ name: 'WalletSignupForm' }).exists()).toBe(true);
    });

    it('shows that the wallet is loading', async () => {
        vi.mocked(fetchWallet).mockReturnValue(new Promise(() => undefined));
        const page = await openPage();

        expect(page.find('[role="status"]').text()).toBe('Carregando a carteira...');
    });

    it('explains the failure and loads again on request', async () => {
        vi.mocked(fetchWallet).mockRejectedValueOnce(new ApiError('network', 'offline'));
        const page = await openPage();

        expect(page.find('[role="alert"]').text()).toBe(
            'Não foi possível falar com o servidor. Confira sua conexão e tente novamente.'
        );

        await buttonNamed(page, 'Tentar novamente').trigger('click');
        await flushPromises();

        expect(fetchWallet).toHaveBeenCalledTimes(2);
        expect(page.findComponent({ name: 'WalletSignupForm' }).exists()).toBe(true);
    });

    it('shows each step of a signup in progress', async () => {
        vi.mocked(fetchWallet).mockResolvedValue(inProgress);
        const page = await openPage();

        expect(page.text()).toContain('Cadastro em andamento');
        expect(page.text()).toContain('O Asaas está preparando a sua carteira.');
        expect(steps(page)).toEqual([
            'Dados enviados: concluída',
            'E-mail de ativação: em andamento',
            'Acesso ao Asaas: aguardando',
            'Documentos: aguardando',
            'Carteira liberada: aguardando',
        ]);
        expect(page.text()).toContain('Você envia os documentos de identidade no site do Asaas.');
    });

    it('follows the signup every 3 seconds and announces the active wallet', async () => {
        vi.useFakeTimers();
        vi.mocked(fetchWallet).mockResolvedValueOnce(inProgress);
        const page = await openPage();

        vi.mocked(fetchWallet).mockResolvedValueOnce({
            ...inProgress,
            steps: inProgress.steps.map((step) => ({ ...step, state: 'done' as const })),
        });
        await poll();
        expect(steps(page)[4]).toBe('Carteira liberada: concluída');
        expect(toast.success).not.toHaveBeenCalled();

        vi.mocked(fetchWallet).mockResolvedValueOnce(active);
        await poll();

        expect(toast.success).toHaveBeenCalledWith('Sua carteira está ativa.');
        expect(page.text()).toContain('Carteira ativa');
        expect(fetchWalletDetails).toHaveBeenCalledTimes(1);

        await poll();
        expect(fetchWallet).toHaveBeenCalledTimes(3);
    });

    it('keeps following when a check fails or finds no wallet', async () => {
        vi.useFakeTimers();
        vi.mocked(fetchWallet).mockResolvedValueOnce(inProgress);
        const page = await openPage();

        vi.mocked(fetchWallet).mockRejectedValueOnce(new ApiError('network', 'offline'));
        await poll();
        vi.mocked(fetchWallet).mockResolvedValueOnce(null);
        await poll();

        expect(page.text()).toContain('Cadastro em andamento');
        vi.mocked(fetchWallet).mockResolvedValueOnce(active);
        await poll();
        expect(page.text()).toContain('Carteira ativa');
    });

    it('stops following when it leaves the page', async () => {
        vi.useFakeTimers();
        vi.mocked(fetchWallet).mockResolvedValue(inProgress);
        const page = await openPage();

        mounted.splice(mounted.indexOf(page), 1);
        page.unmount();
        await poll();

        expect(fetchWallet).toHaveBeenCalledTimes(1);
    });

    it('shows the amounts and the Asaas account of an active wallet', async () => {
        vi.mocked(fetchWallet).mockResolvedValue(active);
        const page = await openPage();

        expect(page.find('h2').text()).toBe('Carteira ativa');
        const amounts = plain(page.find('[aria-label="Valores"]').text());
        expect(amounts).toContain('Recebido pelas caronas');
        expect(amounts).toContain('R$ 42,00');
        expect(amounts).toContain('A liberar');
        expect(amounts).toContain('R$ 6,00');
        expect(accountRows(page)).toEqual([
            ['Titular', 'Rafael Teixeira'],
            ['CPF', '529.982.247-25'],
            ['E-mail', 'rafael@pucminas.edu.br'],
            ['Agência', '0001'],
            ['Conta', '123456-7'],
            ['ID da carteira', 'asaas-123'],
        ]);
        const asaas = page.find('a[href="https://sandbox.asaas.com"]');
        expect(asaas.text()).toBe('Ver saldo e sacar no Asaas');
        expect(asaas.attributes('target')).toBe('_blank');
        expect(asaas.attributes('rel')).toBe('noopener noreferrer');
    });

    it('says the bank account is still being created', async () => {
        vi.mocked(fetchWallet).mockResolvedValue(active);
        vi.mocked(fetchWalletDetails).mockResolvedValue({ ...details, account: null });
        const page = await openPage();

        expect(accountRows(page)[3]).toEqual(['Agência', 'Em geração']);
        expect(accountRows(page)[4]).toEqual(['Conta', 'Em geração']);
    });

    it('explains the amount still to be released', async () => {
        vi.mocked(fetchWallet).mockResolvedValue(active);
        const page = await openPage();
        const help = page.find('button[aria-label="O que é o valor a liberar"]');
        expect(help.attributes('aria-expanded')).toBe('false');

        await help.trigger('click');
        await flushPromises();

        expect(help.attributes('aria-expanded')).toBe('true');
        expect(document.body.textContent).toContain(
            'Pagamentos de passageiros que já foram confirmados'
        );
    });

    it('shows that the details are loading', async () => {
        vi.mocked(fetchWallet).mockResolvedValue(active);
        vi.mocked(fetchWalletDetails).mockReturnValue(new Promise(() => undefined));
        const page = await openPage();

        expect(page.find('[role="status"]').text()).toBe('Carregando os detalhes da carteira...');
    });

    it('explains a failure of the details and loads them again on request', async () => {
        vi.mocked(fetchWallet).mockResolvedValue(active);
        vi.mocked(fetchWalletDetails).mockRejectedValueOnce(new ApiError('network', 'offline'));
        const page = await openPage();

        expect(page.find('[role="alert"]').text()).toBe(
            'Não foi possível falar com o servidor. Confira sua conexão e tente novamente.'
        );

        await buttonNamed(page, 'Tentar novamente').trigger('click');
        await flushPromises();

        expect(fetchWalletDetails).toHaveBeenCalledTimes(2);
        expect(page.text()).toContain('Recebido pelas caronas');
    });

    it('follows the wallet created by the form', async () => {
        const page = await openPage();

        page.findComponent({ name: 'WalletSignupForm' }).vm.$emit('created', inProgress);
        await flushPromises();

        expect(page.text()).toContain('Cadastro em andamento');
    });

    it('loads the wallet again when the form finds one already created', async () => {
        const page = await openPage();
        vi.mocked(fetchWallet).mockResolvedValue(active);

        page.findComponent({ name: 'WalletSignupForm' }).vm.$emit('already-created');
        await flushPromises();

        expect(fetchWallet).toHaveBeenCalledTimes(2);
        expect(page.text()).toContain('Carteira ativa');
    });

    it('opens the explanation of the amount to release on focus and closes it with Esc', async () => {
        vi.mocked(fetchWallet).mockResolvedValue(active);
        const page = await openPage();
        const help = page.find('button[aria-label="O que é o valor a liberar"]');

        await help.trigger('focus');
        await flushPromises();
        expect(help.attributes('aria-expanded')).toBe('true');

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await flushPromises();

        expect(help.attributes('aria-expanded')).toBe('false');
    });
});
