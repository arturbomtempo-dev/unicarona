import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'vue-sonner';

import { ApiError } from '@/lib/api-client';
import SignOutButton from '../SignOutButton.vue';

const { signOut, navigate } = vi.hoisted(() => ({ signOut: vi.fn(), navigate: vi.fn() }));

mockNuxtImport('useAuth', () => () => ({
    signOut,
    loadSession: () => Promise.resolve({ id: 'u1' }),
}));
mockNuxtImport('navigateTo', () => navigate);

vi.mock('vue-sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

describe('SignOutButton', () => {
    beforeEach(() => {
        signOut.mockReset().mockResolvedValue(undefined);
        navigate.mockReset();
        vi.mocked(toast.success).mockClear();
        vi.mocked(toast.error).mockClear();
    });

    it('signs out from the side menu and opens the login', async () => {
        const button = await mountSuspended(SignOutButton);
        expect(button.text()).toBe('Sair');

        await button.find('button').trigger('click');
        await flushPromises();

        expect(signOut).toHaveBeenCalledTimes(1);
        expect(toast.success).toHaveBeenCalledWith('Você saiu da sua conta.');
        expect(navigate).toHaveBeenCalledWith('/login', { replace: true });
    });

    it('shows only the icon, with an accessible name, in the compact version', async () => {
        const button = await mountSuspended(SignOutButton, { props: { compact: true } });

        expect(button.text()).toBe('');
        expect(button.find('button').attributes('aria-label')).toBe('Sair da conta');

        await button.find('button').trigger('click');
        await flushPromises();
        expect(signOut).toHaveBeenCalledTimes(1);
    });

    it('explains why the sign-out failed and lets the person try again', async () => {
        signOut.mockRejectedValueOnce(new ApiError('network', 'offline'));
        const button = await mountSuspended(SignOutButton);

        await button.find('button').trigger('click');
        await flushPromises();

        expect(toast.error).toHaveBeenCalledWith('Não foi possível sair.', {
            description:
                'Não foi possível falar com o servidor. Confira sua conexão e tente novamente.',
        });
        expect(navigate).not.toHaveBeenCalled();
        expect(button.find('button').attributes('disabled')).toBeUndefined();
    });

    it('shows the sign-out in progress and ignores a second click', async () => {
        let finish: () => void = () => undefined;
        signOut.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
        const button = await mountSuspended(SignOutButton);

        await button.find('button').trigger('click');
        expect(button.text()).toBe('Saindo...');
        expect(button.find('button').attributes('aria-busy')).toBe('true');
        await button.find('button').trigger('click');

        expect(signOut).toHaveBeenCalledTimes(1);
        finish();
        await flushPromises();
    });

    it('signs out only once when it is clicked twice in a row', async () => {
        const button = await mountSuspended(SignOutButton);

        const element = button.find('button').element as HTMLButtonElement;
        element.click();
        element.click();
        await flushPromises();

        expect(signOut).toHaveBeenCalledTimes(1);
    });
});
