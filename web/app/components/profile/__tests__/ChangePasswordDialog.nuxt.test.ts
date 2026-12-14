import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'vue-sonner';

import { ApiError } from '@/lib/api-client';
import { changePassword } from '@/lib/users-api';
import ChangePasswordDialog from '../ChangePasswordDialog.vue';

vi.mock('vue-sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

vi.mock('@/lib/users-api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/users-api')>()),
    changePassword: vi.fn(),
}));

type Dialog = Awaited<ReturnType<typeof openDialog>>;
const mounted: { unmount: () => void }[] = [];

async function openDialog() {
    const dialog = await mountSuspended(ChangePasswordDialog, {
        props: { userId: 'u1', open: true } as never,
    });
    mounted.push(dialog);
    await flushPromises();
    return dialog;
}

const field = (id: string) => document.getElementById(id) as HTMLInputElement;
const errorOf = (id: string) => document.getElementById(`${id}-error`)?.textContent?.trim();
const saveButton = () => document.querySelector('button[type="submit"]') as HTMLButtonElement;

async function type(id: string, value: string) {
    field(id).value = value;
    field(id).dispatchEvent(new Event('input', { bubbles: true }));
    await flushPromises();
}

async function save() {
    document
        .querySelector('form')!
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await flushPromises();
}

async function fillValidForm() {
    await type('currentPassword', 'Carona@2026');
    await type('newPassword', 'NovaSenha#2027');
    await type('confirmNewPassword', 'NovaSenha#2027');
}

const closed = (dialog: Dialog) => dialog.emitted('update:open')?.at(-1)?.[0] === false;

describe('ChangePasswordDialog', () => {
    beforeEach(() => {
        vi.mocked(changePassword)
            .mockReset()
            .mockResolvedValue({ id: 'u1' } as never);
        vi.mocked(toast.success).mockClear();
        vi.mocked(toast.error).mockClear();
    });

    afterEach(() => {
        mounted.splice(0).forEach((dialog) => dialog.unmount());
    });

    it('sends the current and the new password, closes and explains the other devices', async () => {
        const dialog = await openDialog();

        await fillValidForm();
        await save();

        expect(changePassword).toHaveBeenCalledWith(expect.anything(), 'u1', {
            currentPassword: 'Carona@2026',
            password: 'NovaSenha#2027',
        });
        expect(toast.success).toHaveBeenCalledWith('Senha alterada.', {
            description: 'Por segurança, saímos da sua conta nos outros aparelhos.',
        });
        expect(closed(dialog)).toBe(true);
    });

    it('shows every error of an empty form without calling the API', async () => {
        await openDialog();

        await save();

        expect(errorOf('currentPassword')).toBe('Informe a senha atual.');
        expect(errorOf('newPassword')).toBe('Informe a nova senha.');
        expect(errorOf('confirmNewPassword')).toBe('Repita a nova senha.');
        expect(changePassword).not.toHaveBeenCalled();
    });

    it('refuses a new password equal to the current one and a confirmation that differs', async () => {
        await openDialog();

        await type('currentPassword', 'Carona@2026');
        await type('newPassword', 'Carona@2026');
        await type('confirmNewPassword', 'Carona@2027');
        await save();

        expect(errorOf('newPassword')).toBe('A nova senha deve ser diferente da atual.');
        expect(errorOf('confirmNewPassword')).toBe('As senhas não conferem.');
    });

    it('shows a wrong current password on its field and stays open', async () => {
        vi.mocked(changePassword).mockRejectedValue(
            new ApiError('http', 'Dados inválidos.', {
                status: 400,
                fieldErrors: [{ field: 'currentPassword', message: 'Senha atual incorreta.' }],
            })
        );
        const dialog = await openDialog();

        await fillValidForm();
        await save();

        expect(errorOf('currentPassword')).toBe('Senha atual incorreta.');
        expect(toast.error).not.toHaveBeenCalled();
        expect(closed(dialog)).toBe(false);

        await type('currentPassword', 'Carona@2025');
        expect(errorOf('currentPassword')).toBeUndefined();
    });

    it('warns in a toast when the API cannot be reached', async () => {
        vi.mocked(changePassword).mockRejectedValue(new ApiError('network', 'offline'));
        const dialog = await openDialog();

        await fillValidForm();
        await save();

        expect(toast.error).toHaveBeenCalledWith('Não foi possível alterar a senha.', {
            description:
                'Não foi possível falar com o servidor. Confira sua conexão e tente novamente.',
        });
        expect(closed(dialog)).toBe(false);
    });

    it('locks the buttons while saving, so the password is never sent twice', async () => {
        let finish: () => void = () => undefined;
        vi.mocked(changePassword).mockReturnValue(
            new Promise((resolve) => (finish = () => resolve({ id: 'u1' } as never)))
        );
        await openDialog();

        await fillValidForm();
        await save();
        expect(saveButton().textContent?.trim()).toBe('Salvando...');
        expect(saveButton().disabled).toBe(true);
        await save();

        expect(changePassword).toHaveBeenCalledTimes(1);
        finish();
        await flushPromises();
    });

    it('opens empty again, without the passwords typed before', async () => {
        const dialog = await openDialog();
        await fillValidForm();

        await dialog.setProps({ open: false } as never);
        await dialog.setProps({ open: true } as never);
        await flushPromises();

        expect(field('currentPassword').value).toBe('');
        expect(field('newPassword').value).toBe('');
    });

    it('shows the error of each field only after the person leaves it', async () => {
        await openDialog();

        for (const [id, message] of [
            ['currentPassword', 'Informe a senha atual.'],
            ['newPassword', 'Informe a nova senha.'],
            ['confirmNewPassword', 'Repita a nova senha.'],
        ] as const) {
            expect(errorOf(id)).toBeUndefined();
            field(id).dispatchEvent(new Event('blur'));
            await flushPromises();
            expect(errorOf(id)).toBe(message);
        }
    });

    it('closes without saving with Cancelar', async () => {
        const dialog = await openDialog();

        [...document.querySelectorAll('button')]
            .find((button) => button.textContent?.trim() === 'Cancelar')!
            .click();
        await flushPromises();

        expect(closed(dialog)).toBe(true);
        expect(changePassword).not.toHaveBeenCalled();
    });

    it('closes without saving with Esc', async () => {
        const dialog = await openDialog();

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await flushPromises();

        expect(closed(dialog)).toBe(true);
        expect(changePassword).not.toHaveBeenCalled();
    });
});
