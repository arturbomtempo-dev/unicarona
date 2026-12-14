import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'vue-sonner';

import { ApiError } from '@/lib/api-client';
import { registerUser } from '@/lib/users-api';
import SignUpPage from '../cadastro.vue';

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }));

mockNuxtImport('navigateTo', () => navigate);
mockNuxtImport('useAuth', () => () => ({ loadSession: () => Promise.resolve(null) }));

vi.mock('vue-sonner', () => ({
    toast: { error: vi.fn(), success: vi.fn(), dismiss: vi.fn() },
}));

vi.mock('@/lib/users-api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/users-api')>()),
    registerUser: vi.fn(),
}));

async function openSignUp() {
    return mountSuspended(SignUpPage, { route: '/cadastro' });
}

type Page = Awaited<ReturnType<typeof openSignUp>>;

const photo = new File(['photo'], 'eu.jpg', { type: 'image/jpeg' });

const inputValue = (page: Page, id: string) =>
    (page.find(`#${id}`).element as HTMLInputElement).value;

const errorOf = (page: Page, field: string) => page.find(`#${field}-error`);

const submitButton = (page: Page) => page.find('button[type="submit"]');

async function chooseUniversity(page: Page, university: string) {
    const select = page.findComponent({ name: 'Select' });
    select.vm.$emit('update:modelValue', university);
    select.vm.$emit('update:open', false);
    await flushPromises();
}

async function fillValidForm(page: Page) {
    await page.find('#name').setValue('Bruno Andrade');
    await page.find('#phone').setValue('31999999999');
    await page.find('#cpf').setValue('52998224725');
    await chooseUniversity(page, 'PUC Minas Coração Eucarístico');
    await page.find('#email').setValue('Bruno.Andrade@PUCMinas.edu.br');
    await page.find('#password').setValue('Carona@2026');
    await page.find('#confirmPassword').setValue('Carona@2026');
}

async function submit(page: Page) {
    await page.find('form').trigger('submit');
    await flushPromises();
}

describe('sign-up page', () => {
    beforeEach(() => {
        vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:avatar-preview');
        vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
        navigate.mockReset();
        vi.mocked(registerUser)
            .mockReset()
            .mockResolvedValue({ id: 'u1' } as never);
        vi.mocked(toast.success).mockClear();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('keeps the button disabled until the whole form is valid', async () => {
        const page = await openSignUp();
        expect(submitButton(page).attributes('disabled')).toBeDefined();

        await fillValidForm(page);

        expect(submitButton(page).attributes('disabled')).toBeUndefined();
    });

    it('masks the phone and the CPF while the person types', async () => {
        const page = await openSignUp();

        await page.find('#phone').setValue('31999999999');
        await page.find('#cpf').setValue('52998224725');

        expect(inputValue(page, 'phone')).toBe('(31) 99999-9999');
        expect(inputValue(page, 'cpf')).toBe('529.982.247-25');
    });

    it('confirms an academic e-mail and refuses others after leaving the field', async () => {
        const page = await openSignUp();

        await page.find('#email').setValue('bruno@pucminas.edu.br');
        expect(page.text()).toContain('E-mail verificado');

        await page.find('#email').setValue('bruno@gmail.com');
        expect(page.text()).not.toContain('E-mail verificado');
        expect(errorOf(page, 'email').exists()).toBe(false);
        await page.find('#email').trigger('blur');

        expect(errorOf(page, 'email').text()).toBe('E-mail institucional inválido.');
    });

    it('refuses an invalid CPF after leaving the field', async () => {
        const page = await openSignUp();

        await page.find('#cpf').setValue('11111111111');
        await page.find('#cpf').trigger('blur');

        expect(errorOf(page, 'cpf').text()).toBe('CPF inválido.');
    });

    it('asks for the university name only when "Outra universidade" is chosen', async () => {
        const page = await openSignUp();
        expect(page.find('#customUniversity').exists()).toBe(false);

        await chooseUniversity(page, 'Outra universidade');
        await page.find('#customUniversity').trigger('blur');

        expect(errorOf(page, 'customUniversity').text()).toBe(
            'Informe o nome da sua universidade.'
        );
    });

    it('shows how strong the password is while the person types', async () => {
        const page = await openSignUp();

        await page.find('#password').setValue('Carona@2026');

        expect(page.text()).toMatch(/Força da senha: \S+/);
    });

    it('refuses a confirmation that does not match the password', async () => {
        const page = await openSignUp();

        await page.find('#password').setValue('Carona@2026');
        await page.find('#confirmPassword').setValue('Carona@2027');
        await page.find('#confirmPassword').trigger('blur');

        expect(errorOf(page, 'confirmPassword').text()).toBe('As senhas não conferem.');
    });

    it('creates the account with the photo, confirms it and opens the login', async () => {
        const page = await openSignUp();

        await fillValidForm(page);
        page.findComponent({ name: 'AvatarPicker' }).vm.$emit('update:modelValue', photo);
        await submit(page);

        expect(registerUser).toHaveBeenCalledWith(expect.anything(), {
            name: 'Bruno Andrade',
            email: 'bruno.andrade@pucminas.edu.br',
            phone: '(31) 99999-9999',
            cpf: '52998224725',
            university: 'PUC Minas Coração Eucarístico',
            password: 'Carona@2026',
            avatar: photo,
        });
        expect(toast.success).toHaveBeenCalledWith('Conta criada com sucesso!', {
            description: 'Agora é só entrar com seu e-mail acadêmico e sua senha.',
        });
        expect(navigate).toHaveBeenCalledWith('/login');
    });

    it('sends the typed university when it is not on the list', async () => {
        const page = await openSignUp();

        await fillValidForm(page);
        await chooseUniversity(page, 'Outra universidade');
        await page.find('#customUniversity').setValue('  Faculdade   Pitágoras ');
        await submit(page);

        expect(vi.mocked(registerUser).mock.calls[0]![1]).toMatchObject({
            university: 'Faculdade Pitágoras',
            avatar: null,
        });
    });

    it.each([
        ['an e-mail', 'Já existe uma conta com este e-mail.', 'email'],
        ['a CPF', 'Já existe uma conta com este CPF.', 'cpf'],
    ])('shows %s that already has an account on its field', async (_, message, field) => {
        vi.mocked(registerUser).mockRejectedValue(
            new ApiError('http', message, { status: 409, serverMessage: message })
        );
        const page = await openSignUp();

        await fillValidForm(page);
        await submit(page);

        expect(errorOf(page, field).text()).toBe(message);
        expect(navigate).not.toHaveBeenCalled();
        expect(toast.success).not.toHaveBeenCalled();
    });

    it('shows a photo that is too large on the photo', async () => {
        vi.mocked(registerUser).mockRejectedValue(
            new ApiError('http', 'x', {
                status: 413,
                serverMessage: 'A foto de perfil deve ter no máximo 5 MB.',
            })
        );
        const page = await openSignUp();

        await fillValidForm(page);
        await submit(page);

        expect(page.text()).toContain('A foto de perfil deve ter no máximo 5 MB.');
    });

    it('explains a failure without fields above the button and lets the person try again', async () => {
        vi.mocked(registerUser).mockRejectedValueOnce(new ApiError('network', 'offline'));
        const page = await openSignUp();

        await fillValidForm(page);
        await submit(page);

        const alert = page.find('p[role="alert"]');
        expect(alert.text()).toBe(
            'Não foi possível falar com o servidor. Confira sua conexão e tente novamente.'
        );
        expect(submitButton(page).attributes('disabled')).toBeUndefined();

        await submit(page);
        expect(page.find('p[role="alert"]').exists()).toBe(false);
        expect(navigate).toHaveBeenCalledWith('/login');
    });

    it('clears the error of the API on a field as soon as the person changes it', async () => {
        const message = 'Já existe uma conta com este e-mail.';
        vi.mocked(registerUser).mockRejectedValue(
            new ApiError('http', message, { status: 409, serverMessage: message })
        );
        const page = await openSignUp();

        await fillValidForm(page);
        await submit(page);
        await page.find('#email').setValue('bruno.andrade2@pucminas.edu.br');

        expect(errorOf(page, 'email').exists()).toBe(false);
    });

    it('locks the button while creating the account, so it is never sent twice', async () => {
        let finish: () => void = () => undefined;
        vi.mocked(registerUser).mockReturnValue(
            new Promise((resolve) => (finish = () => resolve({ id: 'u1' } as never)))
        );
        const page = await openSignUp();

        await fillValidForm(page);
        await page.find('form').trigger('submit');
        await page.vm.$nextTick();

        expect(submitButton(page).text()).toBe('Criando sua conta...');
        expect(submitButton(page).attributes('aria-busy')).toBe('true');
        await page.find('form').trigger('submit');
        expect(registerUser).toHaveBeenCalledTimes(1);

        finish();
        await flushPromises();
        expect(navigate).toHaveBeenCalledWith('/login');
    });

    it('links to the login for people who already have an account', async () => {
        const page = await openSignUp();

        expect(page.find('a[href="/login"]').text()).toBe('Já tenho uma conta');
    });

    it('shows the error of the name, the phone and the password after leaving them', async () => {
        const page = await openSignUp();

        await page.find('#name').setValue('Bruno');
        await page.find('#name').trigger('blur');
        await page.find('#phone').setValue('3133334444');
        await page.find('#phone').trigger('blur');
        await page.find('#password').trigger('blur');

        expect(errorOf(page, 'name').text()).toBe('Informe nome e sobrenome.');
        expect(errorOf(page, 'phone').text()).toBe(
            'Informe um celular com DDD, como (31) 99999-9999.'
        );
        expect(errorOf(page, 'password').text()).toBe('Informe a senha.');
    });

    it('explains an invalid photo', async () => {
        const page = await openSignUp();

        page.findComponent({ name: 'AvatarPicker' }).vm.$emit(
            'invalid',
            'Envie uma imagem JPG, PNG ou WebP.'
        );
        await flushPromises();

        expect(errorOf(page, 'avatar').text()).toBe('Envie uma imagem JPG, PNG ou WebP.');
    });

    it('moves the focus to the university name once "Outra universidade" is chosen', async () => {
        const page = await mountSuspended(SignUpPage, {
            route: '/cadastro',
            attachTo: document.body,
        });
        const content = page.findComponent({ name: 'SelectContent' });
        const keepDefault = new Event('focus', { cancelable: true });

        content.vm.$emit('closeAutoFocus', keepDefault);
        expect(keepDefault.defaultPrevented).toBe(false);

        await chooseUniversity(page, 'Outra universidade');
        const focusName = new Event('focus', { cancelable: true });
        content.vm.$emit('closeAutoFocus', focusName);
        await flushPromises();

        expect(focusName.defaultPrevented).toBe(true);
        expect(document.activeElement?.id).toBe('customUniversity');
        page.unmount();
    });
});
