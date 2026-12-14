import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'vue-sonner';

import { ApiError } from '@/lib/api-client';
import { deleteAccount } from '@/lib/users-api';
import AccountActionsCard from '../AccountActionsCard.vue';

const { signOut, forgetSession, navigate } = vi.hoisted(() => ({
    signOut: vi.fn(),
    forgetSession: vi.fn(),
    navigate: vi.fn(),
}));

mockNuxtImport('useAuth', () => () => ({
    signOut,
    forgetSession,
    loadSession: () => Promise.resolve({ id: 'u1' }),
}));
mockNuxtImport('navigateTo', () => navigate);

vi.mock('vue-sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

vi.mock('@/lib/users-api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/users-api')>()),
    deleteAccount: vi.fn(),
}));

const mounted: { unmount: () => void }[] = [];

async function openCard() {
    const card = await mountSuspended(AccountActionsCard, {
        props: { userId: 'u1' },
        attachTo: document.body,
    });
    mounted.push(card);
    return card;
}

function buttonNamed(name: string, root: ParentNode = document) {
    return [...root.querySelectorAll('button')].find(
        (button) => button.textContent?.trim() === name
    ) as HTMLButtonElement;
}

const confirmation = () => document.querySelector('[role="alertdialog"]');

async function askToDelete() {
    buttonNamed('Excluir conta').click();
    await flushPromises();
}

async function confirmDelete() {
    buttonNamed('Excluir conta', confirmation()!).click();
    await flushPromises();
}

describe('AccountActionsCard', () => {
    beforeEach(() => {
        signOut.mockReset().mockResolvedValue(undefined);
        forgetSession.mockReset();
        navigate.mockReset();
        vi.mocked(deleteAccount).mockReset().mockResolvedValue(undefined);
        vi.mocked(toast.success).mockClear();
        vi.mocked(toast.error).mockClear();
    });

    afterEach(() => {
        mounted.splice(0).forEach((card) => card.unmount());
    });

    describe('signing out', () => {
        it('ends the session, confirms it and opens the login', async () => {
            await openCard();

            buttonNamed('Sair da conta').click();
            await flushPromises();

            expect(signOut).toHaveBeenCalledTimes(1);
            expect(toast.success).toHaveBeenCalledWith('Você saiu da sua conta.');
            expect(navigate).toHaveBeenCalledWith('/login', { replace: true });
        });

        it('explains why the sign-out failed and stays on the page', async () => {
            signOut.mockRejectedValue(new ApiError('network', 'offline'));
            await openCard();

            buttonNamed('Sair da conta').click();
            await flushPromises();

            expect(toast.error).toHaveBeenCalledWith('Não foi possível sair.', {
                description:
                    'Não foi possível falar com o servidor. Confira sua conexão e tente novamente.',
            });
            expect(navigate).not.toHaveBeenCalled();
            expect(buttonNamed('Sair da conta').disabled).toBe(false);
        });

        it('shows the sign-out in progress and ignores a second click', async () => {
            let finish: () => void = () => undefined;
            signOut.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
            await openCard();

            buttonNamed('Sair da conta').click();
            await flushPromises();
            const leaving = buttonNamed('Saindo...');
            expect(leaving.disabled).toBe(true);
            expect(leaving.getAttribute('aria-busy')).toBe('true');
            leaving.click();

            expect(signOut).toHaveBeenCalledTimes(1);
            finish();
            await flushPromises();
        });
    });

    describe('deleting the account', () => {
        it('explains that the deletion is permanent before doing anything', async () => {
            await openCard();

            await askToDelete();

            expect(confirmation()?.textContent).toContain('Excluir sua conta?');
            expect(confirmation()?.textContent).toContain(
                'Seus dados e sua foto são apagados para sempre e você sai de todos os aparelhos. Não é possível desfazer.'
            );
            expect(deleteAccount).not.toHaveBeenCalled();
        });

        it('keeps the account when the person gives up', async () => {
            await openCard();
            await askToDelete();

            buttonNamed('Cancelar', confirmation()!).click();
            await flushPromises();

            expect(deleteAccount).not.toHaveBeenCalled();
            expect(confirmation()).toBeNull();
        });

        it('deletes the account, forgets the session without signing out and opens the login', async () => {
            await openCard();
            await askToDelete();

            await confirmDelete();

            expect(deleteAccount).toHaveBeenCalledWith(expect.anything(), 'u1');
            expect(forgetSession).toHaveBeenCalledTimes(1);
            expect(signOut).not.toHaveBeenCalled();
            expect(toast.success).toHaveBeenCalledWith('Sua conta foi excluída.', {
                description: 'Seus dados e sua foto foram apagados.',
            });
            expect(navigate).toHaveBeenCalledWith('/login', { replace: true });
        });

        it('keeps the session and the page when the deletion fails', async () => {
            vi.mocked(deleteAccount).mockRejectedValue(new ApiError('network', 'offline'));
            await openCard();
            await askToDelete();

            await confirmDelete();

            expect(toast.error).not.toHaveBeenCalled();
            expect(forgetSession).not.toHaveBeenCalled();
            expect(navigate).not.toHaveBeenCalled();
            expect(confirmation()?.querySelector('[role="alert"]')?.textContent).toContain(
                'Não foi possível falar com o servidor.'
            );
            expect(buttonNamed('Excluir conta', confirmation()!).disabled).toBe(false);
        });

        it('keeps the confirmation open while deleting and deletes the account only once', async () => {
            let finish: () => void = () => undefined;
            vi.mocked(deleteAccount).mockReturnValue(
                new Promise<void>((resolve) => (finish = resolve))
            );
            await openCard();
            await askToDelete();
            await confirmDelete();

            expect(confirmation()).not.toBeNull();
            const deleting = buttonNamed('Excluindo...', confirmation()!);
            expect(deleting.disabled).toBe(true);
            expect(deleting.getAttribute('aria-busy')).toBe('true');
            deleting.click();
            await flushPromises();

            expect(deleteAccount).toHaveBeenCalledTimes(1);
            finish();
            await flushPromises();
            expect(forgetSession).toHaveBeenCalledTimes(1);
            expect(confirmation()).toBeNull();
        });

        it('blocks Escape while deleting and allows it after a failure', async () => {
            let fail: (error: Error) => void = () => undefined;
            vi.mocked(deleteAccount).mockReturnValue(
                new Promise<void>((_resolve, reject) => (fail = reject))
            );
            await openCard();
            await askToDelete();
            await confirmDelete();

            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
            await flushPromises();

            expect(confirmation()).not.toBeNull();
            expect(buttonNamed('Cancelar', confirmation()!).disabled).toBe(true);
            fail(new ApiError('network', 'offline'));
            await flushPromises();
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
            await flushPromises();

            expect(confirmation()).toBeNull();
            expect(forgetSession).not.toHaveBeenCalled();
        });

        it('clears the error when retrying and when opening a new confirmation', async () => {
            vi.mocked(deleteAccount).mockRejectedValueOnce(new ApiError('network', 'offline'));
            await openCard();
            await askToDelete();
            await confirmDelete();

            expect(confirmation()?.querySelector('[role="alert"]')).not.toBeNull();
            buttonNamed('Cancelar', confirmation()!).click();
            await flushPromises();
            await askToDelete();

            expect(confirmation()?.querySelector('[role="alert"]')).toBeNull();
            vi.mocked(deleteAccount).mockRejectedValueOnce(new ApiError('network', 'offline'));
            await confirmDelete();
            let finish: () => void = () => undefined;
            vi.mocked(deleteAccount).mockReturnValue(
                new Promise<void>((resolve) => (finish = resolve))
            );
            await confirmDelete();

            expect(confirmation()?.querySelector('[role="alert"]')).toBeNull();
            expect(buttonNamed('Excluindo...', confirmation()!).disabled).toBe(true);
            finish();
            await flushPromises();
            expect(confirmation()).toBeNull();
            expect(deleteAccount).toHaveBeenCalledTimes(3);
        });
    });

    it('opens the help center', async () => {
        await openCard();

        buttonNamed('Central de ajuda').click();
        await flushPromises();

        expect(document.querySelector('[role="dialog"]')?.textContent).toContain(
            'Central de ajuda'
        );
    });

    it('signs out only once when the button is clicked twice in a row', async () => {
        await openCard();

        const button = buttonNamed('Sair da conta');
        button.click();
        button.click();
        await flushPromises();

        expect(signOut).toHaveBeenCalledTimes(1);
    });

    it('deletes the account only once when the confirmation is clicked twice in a row', async () => {
        await openCard();
        await askToDelete();

        const confirm = buttonNamed('Excluir conta', confirmation()!);
        confirm.click();
        confirm.click();
        await flushPromises();

        expect(deleteAccount).toHaveBeenCalledTimes(1);
    });

    it('closes the help center with Esc', async () => {
        await openCard();
        buttonNamed('Central de ajuda').click();
        await flushPromises();

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await flushPromises();

        expect(document.querySelector('[role="dialog"]')).toBeNull();
    });
});
