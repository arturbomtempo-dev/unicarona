import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'vue-sonner';

import { ApiError } from '@/lib/api-client';
import LoginPage from '../login.vue';

const { signIn, navigate } = vi.hoisted(() => ({ signIn: vi.fn(), navigate: vi.fn() }));

mockNuxtImport('useAuth', () => () => ({ signIn, loadSession: () => Promise.resolve(null) }));
mockNuxtImport('navigateTo', () => navigate);

vi.mock('vue-sonner', () => ({
    toast: { error: vi.fn(), success: vi.fn(), dismiss: vi.fn() },
}));

async function openLogin(route = '/login') {
    return mountSuspended(LoginPage, { route });
}

type Page = Awaited<ReturnType<typeof openLogin>>;

async function fill(page: Page, email: string, password: string) {
    await page.find('#email').setValue(email);
    await page.find('#password').setValue(password);
}

async function submit(page: Page) {
    await page.find('form').trigger('submit');
    await flushPromises();
}

const errorOf = (page: Page, field: string) => page.find(`#${field}-error`);

describe('login page', () => {
    beforeEach(() => {
        signIn.mockReset().mockResolvedValue({ id: 'u1' });
        navigate.mockReset();
        vi.mocked(toast.error).mockClear();
        vi.mocked(toast.dismiss).mockClear();
    });

    it('asks for the academic e-mail and the password, with a link to create an account', async () => {
        const page = await openLogin();

        expect(page.text()).toContain('Entre na UniCarona');
        expect(page.find('#email').attributes('type')).toBe('email');
        expect(page.find('#password').attributes('autocomplete')).toBe('current-password');
        expect(page.find('a[href="/cadastro"]').text()).toBe('Criar uma conta');
    });

    it('shows the error of a field only after leaving it', async () => {
        const page = await openLogin();

        await page.find('#email').setValue('bruno');
        expect(errorOf(page, 'email').exists()).toBe(false);
        await page.find('#email').trigger('blur');

        expect(errorOf(page, 'email').text()).toBe('Informe um e-mail válido.');
        expect(page.find('#email').attributes('aria-invalid')).toBe('true');
        expect(page.find('#email').attributes('aria-describedby')).toBe('email-error');
    });

    it('shows every error when sending an empty form, without calling the API', async () => {
        const page = await openLogin();

        await submit(page);

        expect(errorOf(page, 'email').text()).toBe('Informe o e-mail acadêmico.');
        expect(errorOf(page, 'password').text()).toBe('Informe a senha.');
        expect(signIn).not.toHaveBeenCalled();
    });

    it('signs in with the normalized e-mail and opens the home page', async () => {
        const page = await openLogin();

        await fill(page, '  Bruno.Andrade@PUCMinas.edu.br ', 'Carona@2026');
        await submit(page);

        expect(signIn).toHaveBeenCalledWith({
            email: 'bruno.andrade@pucminas.edu.br',
            password: 'Carona@2026',
        });
        expect(navigate).toHaveBeenCalledWith('/inicio', { replace: true });
    });

    it('goes back to the private page that sent the visitor to the login', async () => {
        const page = await openLogin('/login?redirect=/historico');

        await fill(page, 'bruno@pucminas.edu.br', 'Carona@2026');
        await submit(page);

        expect(navigate).toHaveBeenCalledWith('/historico', { replace: true });
    });

    it('never follows an external redirect after the login', async () => {
        const page = await openLogin('/login?redirect=https://evil.example');

        await fill(page, 'bruno@pucminas.edu.br', 'Carona@2026');
        await submit(page);

        expect(navigate).toHaveBeenCalledWith('/inicio', { replace: true });
    });

    it('warns about wrong credentials in a toast and keeps what was typed', async () => {
        signIn.mockRejectedValue(new ApiError('http', 'x', { status: 401 }));
        const page = await openLogin();

        await fill(page, 'bruno@pucminas.edu.br', 'Senha@Errada1');
        await submit(page);

        expect(toast.error).toHaveBeenCalledWith('E-mail ou senha incorretos.', {
            description: 'Confira os dados e tente novamente.',
        });
        expect(errorOf(page, 'email').exists()).toBe(false);
        expect((page.find('#email').element as HTMLInputElement).value).toBe(
            'bruno@pucminas.edu.br'
        );
        expect(navigate).not.toHaveBeenCalled();
    });

    it.each([
        [
            'too many attempts',
            new ApiError('http', 'x', {
                status: 429,
                serverMessage: 'Muitas tentativas. Aguarde um minuto e tente de novo.',
            }),
            'Muitas tentativas. Aguarde um minuto e tente de novo.',
        ],
        [
            'no internet',
            new ApiError('network', 'offline'),
            'Não foi possível falar com o servidor. Confira sua conexão e tente novamente.',
        ],
    ])('explains %s in a toast', async (_, error, description) => {
        signIn.mockRejectedValue(error);
        const page = await openLogin();

        await fill(page, 'bruno@pucminas.edu.br', 'Carona@2026');
        await submit(page);

        expect(toast.error).toHaveBeenCalledWith('Não foi possível entrar.', { description });
    });

    it('puts a field error of the API on its field and clears it when the field changes', async () => {
        signIn.mockRejectedValue(
            new ApiError('http', 'x', {
                status: 400,
                fieldErrors: [{ field: 'email', message: 'E-mail com formato inválido.' }],
            })
        );
        const page = await openLogin();

        await fill(page, 'bruno@pucminas.edu.br', 'Carona@2026');
        await submit(page);
        expect(errorOf(page, 'email').text()).toBe('E-mail com formato inválido.');
        expect(toast.error).not.toHaveBeenCalled();

        await page.find('#email').setValue('bruno.andrade@pucminas.edu.br');

        expect(errorOf(page, 'email').exists()).toBe(false);
    });

    it('locks the button while signing in, so the login is never sent twice', async () => {
        let finish: () => void = () => undefined;
        signIn.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
        const page = await openLogin();

        await fill(page, 'bruno@pucminas.edu.br', 'Carona@2026');
        await page.find('form').trigger('submit');
        await page.vm.$nextTick();

        const button = page.find('button[type="submit"]');
        expect(button.text()).toBe('Entrando...');
        expect(button.attributes('disabled')).toBeDefined();
        expect(button.attributes('aria-busy')).toBe('true');
        await page.find('form').trigger('submit');
        expect(signIn).toHaveBeenCalledTimes(1);

        finish();
        await flushPromises();
        expect(page.find('button[type="submit"]').text()).toBe('Entrar');
    });

    it('clears the previous toast before trying again', async () => {
        const page = await openLogin();

        await fill(page, 'bruno@pucminas.edu.br', 'Carona@2026');
        await submit(page);

        expect(toast.dismiss).toHaveBeenCalledTimes(1);
    });

    it('asks for the password after leaving the field empty', async () => {
        const page = await openLogin();

        await page.find('#password').trigger('blur');

        expect(errorOf(page, 'password').text()).toBe('Informe a senha.');
    });
});
