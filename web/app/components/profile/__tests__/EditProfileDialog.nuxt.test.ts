import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'vue-sonner';

import { ApiError } from '@/lib/api-client';
import { updateProfile, type User } from '@/lib/users-api';
import EditProfileDialog from '../EditProfileDialog.vue';

vi.mock('vue-sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

vi.mock('@/lib/users-api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/users-api')>()),
    updateProfile: vi.fn(),
}));

const bruno: User = {
    id: 'u1',
    name: 'Bruno Andrade',
    email: 'bruno.andrade@pucminas.edu.br',
    phone: '31999999999',
    cpf: '52998224725',
    university: 'PUC Minas Coração Eucarístico',
    avatarUrl: 'https://cdn.unicarona.app/avatars/u1.webp',
    status: 'active',
    offersRides: false,
    createdAt: '2026-09-01T12:00:00.000Z',
} as User;

const photo = new File(['photo'], 'nova.jpg', { type: 'image/jpeg' });

type Dialog = Awaited<ReturnType<typeof openDialog>>;
const mounted: { unmount: () => void }[] = [];

async function openDialog(user: User = bruno) {
    const dialog = await mountSuspended(EditProfileDialog, {
        props: { user, open: true } as never,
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

async function leave(id: string) {
    field(id).dispatchEvent(new Event('blur'));
    await flushPromises();
}

async function save() {
    document
        .querySelector('form')!
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await flushPromises();
}

const closed = (dialog: Dialog) => dialog.emitted('update:open')?.at(-1)?.[0] === false;

describe('EditProfileDialog', () => {
    beforeEach(() => {
        vi.mocked(updateProfile)
            .mockReset()
            .mockImplementation((_api, _id, changes) => Promise.resolve({ ...bruno, ...changes }));
        vi.mocked(toast.success).mockClear();
        vi.mocked(toast.error).mockClear();
        vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:avatar-preview');
        vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    });

    afterEach(() => {
        mounted.splice(0).forEach((dialog) => dialog.unmount());
        vi.restoreAllMocks();
    });

    it('opens with the data of the account, the phone and the CPF masked', async () => {
        await openDialog();

        expect(field('editName').value).toBe('Bruno Andrade');
        expect(field('editEmail').value).toBe('bruno.andrade@pucminas.edu.br');
        expect(field('editPhone').value).toBe('(31) 99999-9999');
        expect(field('editCpf').value).toBe('529.982.247-25');
        expect(document.body.textContent).toContain('PUC Minas Coração Eucarístico');
    });

    it('closes without calling the API when nothing changed', async () => {
        const dialog = await openDialog();

        await save();

        expect(updateProfile).not.toHaveBeenCalled();
        expect(closed(dialog)).toBe(true);
    });

    it('sends only what changed, hands the updated user to the page and closes', async () => {
        const dialog = await openDialog();

        await type('editName', '  Bruno   Andrade Silva ');
        await type('editPhone', '31988887777');
        await save();

        expect(updateProfile).toHaveBeenCalledWith(expect.anything(), 'u1', {
            name: 'Bruno Andrade Silva',
            phone: '(31) 98888-7777',
        });
        expect(dialog.emitted('saved')?.[0]?.[0]).toMatchObject({ name: 'Bruno Andrade Silva' });
        expect(toast.success).toHaveBeenCalledWith('Perfil atualizado.');
        expect(closed(dialog)).toBe(true);
    });

    it('sends the CPF as digits only, for an account that never filled it', async () => {
        await openDialog({ ...bruno, cpf: null });
        expect(field('editCpf').value).toBe('');

        await type('editCpf', '39053344705');
        await save();

        expect(updateProfile).toHaveBeenCalledWith(expect.anything(), 'u1', {
            cpf: '39053344705',
        });
    });

    it('sends the new photo and asks to remove the current one only when asked', async () => {
        const dialog = await openDialog();
        const picker = dialog.findComponent({ name: 'AvatarPicker' });

        picker.vm.$emit('removeCurrent');
        await flushPromises();
        expect(picker.props('currentUrl')).toBeNull();
        picker.vm.$emit('update:modelValue', photo);
        await save();

        expect(updateProfile).toHaveBeenCalledWith(expect.anything(), 'u1', { avatar: photo });
    });

    it('asks to remove the current photo', async () => {
        const dialog = await openDialog();

        dialog.findComponent({ name: 'AvatarPicker' }).vm.$emit('removeCurrent');
        await save();

        expect(updateProfile).toHaveBeenCalledWith(expect.anything(), 'u1', {
            removeAvatar: true,
        });
    });

    it('warns that the login changes with the e-mail and sends it normalized', async () => {
        await openDialog();

        await type('editEmail', ' Bruno.Andrade@UFMG.edu.br ');
        expect(document.getElementById('editEmail-hint')?.textContent?.trim()).toBe(
            'Depois de salvar, você passa a entrar com este e-mail.'
        );
        await save();

        expect(updateProfile).toHaveBeenCalledWith(expect.anything(), 'u1', {
            email: 'bruno.andrade@ufmg.edu.br',
        });
    });

    it('keeps the sign-up rules, showing each error after leaving the field', async () => {
        await openDialog();

        await type('editCpf', '11111111111');
        expect(errorOf('editCpf')).toBeUndefined();
        await leave('editCpf');
        expect(errorOf('editCpf')).toBe('CPF inválido.');

        await type('editEmail', 'bruno@gmail.com');
        await leave('editEmail');
        expect(errorOf('editEmail')).toBe('E-mail institucional inválido.');

        await save();
        expect(updateProfile).not.toHaveBeenCalled();
    });

    it('asks for the name of a university that is not on the list', async () => {
        const dialog = await openDialog();

        dialog
            .findComponent({ name: 'Select' })
            .vm.$emit('update:modelValue', 'Outra universidade');
        await flushPromises();
        await save();
        expect(document.getElementById('customUniversity-error')?.textContent?.trim()).toBe(
            'Informe o nome da sua universidade.'
        );

        await type('editCustomUniversity', 'IFMG Sabará');
        await save();
        expect(updateProfile).toHaveBeenCalledWith(expect.anything(), 'u1', {
            university: 'IFMG Sabará',
        });
    });

    it('shows the error of the typed university after leaving the field', async () => {
        const dialog = await openDialog();
        dialog
            .findComponent({ name: 'Select' })
            .vm.$emit('update:modelValue', 'Outra universidade');
        await flushPromises();
        expect(document.getElementById('customUniversity-error')).toBeNull();

        await new Promise((resolve) => setTimeout(resolve, 0));
        await leave('editCustomUniversity');

        expect(document.getElementById('customUniversity-error')?.textContent?.trim()).toBe(
            'Informe o nome da sua universidade.'
        );
        expect(field('editCustomUniversity').getAttribute('aria-describedby')).toBe(
            'customUniversity-error'
        );
    });

    it.each([
        ['CPF', 'Já existe uma conta com este CPF.', 'editCpf', '39053344705'],
        ['e-mail', 'Já existe uma conta com este e-mail.', 'editEmail', 'outra@ufmg.edu.br'],
    ])(
        'shows a %s of another account on its field and stays open',
        async (_, message, id, value) => {
            vi.mocked(updateProfile).mockRejectedValue(
                new ApiError('http', message, { status: 409, serverMessage: message })
            );
            const dialog = await openDialog();

            await type(id, value);
            await save();

            expect(errorOf(id)).toBe(message);
            expect(closed(dialog)).toBe(false);
            expect(dialog.emitted('saved')).toBeUndefined();
            expect(toast.error).not.toHaveBeenCalled();
        }
    );

    it('warns in a toast when the API cannot be reached and keeps what was typed', async () => {
        vi.mocked(updateProfile).mockRejectedValue(new ApiError('network', 'offline'));
        const dialog = await openDialog();

        await type('editName', 'Bruno Andrade Silva');
        await save();

        expect(toast.error).toHaveBeenCalledWith('Não foi possível salvar.', {
            description:
                'Não foi possível falar com o servidor. Confira sua conexão e tente novamente.',
        });
        expect(field('editName').value).toBe('Bruno Andrade Silva');
        expect(closed(dialog)).toBe(false);
    });

    it('locks the buttons while saving, so the profile is never sent twice', async () => {
        let finish: () => void = () => undefined;
        vi.mocked(updateProfile).mockReturnValue(
            new Promise((resolve) => (finish = () => resolve(bruno)))
        );
        await openDialog();

        await type('editName', 'Bruno Andrade Silva');
        await save();

        expect(saveButton().textContent?.trim()).toBe('Salvando...');
        expect(saveButton().disabled).toBe(true);
        await save();
        expect(updateProfile).toHaveBeenCalledTimes(1);

        finish();
        await flushPromises();
    });

    it('starts again from the account data every time it opens', async () => {
        const dialog = await openDialog();
        await type('editName', 'Nome Que Não Foi Salvo');

        await dialog.setProps({ open: false } as never);
        await dialog.setProps({ open: true } as never);
        await flushPromises();

        expect(field('editName').value).toBe('Bruno Andrade');
    });

    it('closes without saving with Cancelar', async () => {
        const dialog = await openDialog();

        await type('editName', 'Bruno Andrade Silva');
        const cancel = [...document.querySelectorAll('button')].find(
            (button) => button.textContent?.trim() === 'Cancelar'
        )!;
        cancel.click();
        await flushPromises();

        expect(closed(dialog)).toBe(true);
        expect(updateProfile).not.toHaveBeenCalled();
    });

    it('shows the error of the name, the phone and the typed university after leaving them', async () => {
        await openDialog();

        await type('editName', 'Bruno');
        await leave('editName');
        expect(errorOf('editName')).toBe('Informe nome e sobrenome.');

        await type('editPhone', '3133334444');
        await leave('editPhone');
        expect(errorOf('editPhone')).toBe('Informe um celular com DDD, como (31) 99999-9999.');
    });

    it('explains an invalid photo', async () => {
        const dialog = await openDialog();

        dialog
            .findComponent({ name: 'AvatarPicker' })
            .vm.$emit('invalid', 'Envie uma imagem JPG, PNG ou WebP.');
        await flushPromises();

        expect(document.getElementById('editAvatar-error')?.textContent?.trim()).toBe(
            'Envie uma imagem JPG, PNG ou WebP.'
        );
    });

    it('closes without saving with Esc', async () => {
        const dialog = await openDialog();

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await flushPromises();

        expect(closed(dialog)).toBe(true);
        expect(updateProfile).not.toHaveBeenCalled();
    });
});
