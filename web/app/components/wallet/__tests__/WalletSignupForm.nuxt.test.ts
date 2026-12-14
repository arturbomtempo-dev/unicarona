import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'vue-sonner';

import { ApiError } from '@/lib/api-client';
import { lookupPostalCode } from '@/lib/postal-code-api';
import type { User } from '@/lib/users-api';
import { createWallet, type Wallet } from '@/lib/wallet-api';
import { ASAAS_ACCOUNT_HELP_URL } from '@/lib/wallet-form';
import WalletSignupForm from '../WalletSignupForm.vue';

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
    createWallet: vi.fn(),
}));

vi.mock('@/lib/postal-code-api', () => ({ lookupPostalCode: vi.fn() }));

const wallet = { status: 'in_progress' } as Wallet;

type Form = Awaited<ReturnType<typeof openForm>>;

async function openForm() {
    return mountSuspended(WalletSignupForm, { attachTo: document.body });
}

const mounted: { unmount: () => void }[] = [];

const input = (form: Form, field: string) => form.find(`#wallet-${field}`);
const valueOf = (form: Form, field: string) =>
    (input(form, field).element as HTMLInputElement).value;
const errorOf = (form: Form, field: string) => form.find(`#wallet-${field}-error`);

async function fillValidForm(form: Form) {
    await input(form, 'birthDate').setValue('10052000');
    await input(form, 'postalCode').setValue('30535901');
    await flushPromises();
    await input(form, 'address').setValue('Avenida Dom José Gaspar');
    await input(form, 'addressNumber').setValue(' 500 ');
    await input(form, 'province').setValue('Coração Eucarístico');
}

async function submit(form: Form) {
    await form.find('form').trigger('submit');
    await flushPromises();
}

describe('WalletSignupForm', () => {
    beforeEach(async () => {
        currentUser.value = { id: 'u1', cpf: '52998224725', offersRides: true };
        vi.mocked(createWallet).mockReset().mockResolvedValue(wallet);
        vi.mocked(lookupPostalCode).mockReset().mockResolvedValue({ status: 'not_found' });
        vi.mocked(toast.error).mockClear();
    });

    afterEach(() => {
        mounted.splice(0).forEach((form) => form.unmount());
    });

    async function open() {
        const form = await openForm();
        mounted.push(form);
        return form;
    }

    it('asks for the CPF in the profile before showing the form', async () => {
        currentUser.value = { id: 'u1', cpf: null, offersRides: true };
        const form = await open();

        expect(form.text()).toContain('Informe seu CPF no perfil');
        expect(form.find('a[href="/perfil"]').text()).toBe('Ir para o perfil');
        expect(form.find('form').exists()).toBe(false);
    });

    it('shows every missing field when sending an empty form, without calling the API', async () => {
        const form = await open();

        await submit(form);

        expect(errorOf(form, 'birthDate').text()).toBe('Informe a data de nascimento.');
        expect(errorOf(form, 'postalCode').text()).toBe('Informe o CEP.');
        expect(errorOf(form, 'address').text()).toBe('Informe o endereço.');
        expect(errorOf(form, 'addressNumber').text()).toBe('Informe o número.');
        expect(errorOf(form, 'province').text()).toBe('Informe o bairro.');
        expect(createWallet).not.toHaveBeenCalled();
    });

    it('masks the birth date and the postal code and refuses people under 18', async () => {
        const form = await open();

        await input(form, 'birthDate').setValue('01012015');
        await input(form, 'postalCode').setValue('30535901');
        await input(form, 'birthDate').trigger('blur');

        expect(valueOf(form, 'birthDate')).toBe('01/01/2015');
        expect(valueOf(form, 'postalCode')).toBe('30535-901');
        expect(errorOf(form, 'birthDate').text()).toBe('Você precisa ter 18 anos ou mais.');
    });

    describe('postal code lookup', () => {
        it('fills the address and the neighborhood once the 8 digits are typed', async () => {
            vi.mocked(lookupPostalCode).mockResolvedValue({
                status: 'found',
                address: {
                    postalCode: '30535901',
                    address: 'Avenida Dom José Gaspar',
                    province: 'Coração Eucarístico',
                    city: 'Belo Horizonte',
                    state: 'MG',
                },
            });
            const form = await open();

            await input(form, 'postalCode').setValue('3053590');
            expect(lookupPostalCode).not.toHaveBeenCalled();
            await input(form, 'postalCode').setValue('30535901');
            await flushPromises();

            expect(lookupPostalCode).toHaveBeenCalledWith(expect.anything(), '30535901');
            expect(valueOf(form, 'address')).toBe('Avenida Dom José Gaspar');
            expect(valueOf(form, 'province')).toBe('Coração Eucarístico');
            expect(form.text()).toContain('Belo Horizonte - MG');
            expect(document.activeElement?.id).toBe('wallet-addressNumber');
        });

        it('keeps what was typed when the postal code has no street', async () => {
            vi.mocked(lookupPostalCode).mockResolvedValue({
                status: 'found',
                address: {
                    postalCode: '35400000',
                    address: '',
                    province: '',
                    city: 'Ouro Preto',
                    state: 'MG',
                },
            });
            const form = await open();
            await input(form, 'address').setValue('Rua Direita');

            await input(form, 'postalCode').setValue('35400000');
            await flushPromises();

            expect(valueOf(form, 'address')).toBe('Rua Direita');
            expect(document.activeElement?.id).toBe('wallet-address');
        });

        it.each([
            ['not_found', 'CEP não encontrado. Confira o número ou preencha à mão.'],
            ['unavailable', 'Não foi possível buscar o endereço. Preencha à mão.'],
        ] as const)(
            'lets the person type by hand when the lookup is %s',
            async (status, notice) => {
                vi.mocked(lookupPostalCode).mockResolvedValue({ status });
                const form = await open();

                await input(form, 'postalCode').setValue('30535901');
                await flushPromises();

                expect(form.text()).toContain(notice);
                expect(input(form, 'address').attributes('disabled')).toBeUndefined();
            }
        );

        it('ignores the answer of an older postal code typed before the current one', async () => {
            let answerOld: (value: Awaited<ReturnType<typeof lookupPostalCode>>) => void = () =>
                undefined;
            vi.mocked(lookupPostalCode)
                .mockReturnValueOnce(new Promise((resolve) => (answerOld = resolve)))
                .mockResolvedValueOnce({ status: 'not_found' });
            const form = await open();

            await input(form, 'postalCode').setValue('11111111');
            await input(form, 'postalCode').setValue('30535901');
            await flushPromises();
            answerOld({
                status: 'found',
                address: {
                    postalCode: '11111111',
                    address: 'Rua Antiga',
                    province: 'Centro',
                    city: 'Outra Cidade',
                    state: 'SP',
                },
            });
            await flushPromises();

            expect(valueOf(form, 'address')).toBe('');
            expect(form.text()).not.toContain('Outra Cidade');
        });
    });

    it('creates the wallet with the form data in the API format', async () => {
        const form = await open();

        await fillValidForm(form);
        await submit(form);

        expect(createWallet).toHaveBeenCalledWith(expect.anything(), {
            birthDate: '2000-05-10',
            postalCode: '30535901',
            address: 'Avenida Dom José Gaspar',
            addressNumber: '500',
            province: 'Coração Eucarístico',
        });
        expect(form.emitted('created')?.[0]).toEqual([wallet]);
    });

    it('sends the complement only when the person filled it', async () => {
        const form = await open();

        await fillValidForm(form);
        await input(form, 'complement').setValue(' Bloco B ');
        await submit(form);

        expect(vi.mocked(createWallet).mock.calls[0]![1]).toMatchObject({ complement: 'Bloco B' });
    });

    it('guides the person to the Asaas help when the CPF already has a wallet there', async () => {
        const message = 'Este CPF já tem uma conta no Asaas.';
        vi.mocked(createWallet).mockRejectedValue(
            new ApiError('http', 'x', { status: 422, serverMessage: message })
        );
        const form = await open();

        await fillValidForm(form);
        await submit(form);

        expect(form.find('p[role="alert"]').text()).toBe(message);
        expect(form.find(`a[href="${ASAAS_ACCOUNT_HELP_URL}"]`).exists()).toBe(true);
        expect(form.emitted('created')).toBeUndefined();
    });

    it('tells the page when the wallet was already created in another tab', async () => {
        vi.mocked(createWallet).mockRejectedValue(
            new ApiError('http', 'x', {
                status: 409,
                serverMessage: 'Você já criou a sua carteira.',
            })
        );
        const form = await open();

        await fillValidForm(form);
        await submit(form);

        expect(form.emitted('alreadyCreated')).toHaveLength(1);
    });

    it('shows the Asaas message in a toast when the service is down', async () => {
        vi.mocked(createWallet).mockRejectedValue(
            new ApiError('http', 'x', {
                status: 502,
                serverMessage: 'O Asaas está indisponível. Tente novamente em instantes.',
            })
        );
        const form = await open();

        await fillValidForm(form);
        await submit(form);

        expect(toast.error).toHaveBeenCalledWith('Não foi possível criar a carteira.', {
            description: 'O Asaas está indisponível. Tente novamente em instantes.',
        });
    });

    it('puts a field error of the API on its field and keeps the typed values', async () => {
        vi.mocked(createWallet).mockRejectedValue(
            new ApiError('http', 'x', {
                status: 400,
                fieldErrors: [{ field: 'postalCode', message: 'CEP fora da área atendida.' }],
            })
        );
        const form = await open();

        await fillValidForm(form);
        await submit(form);

        expect(errorOf(form, 'postalCode').text()).toBe('CEP fora da área atendida.');
        expect(valueOf(form, 'address')).toBe('Avenida Dom José Gaspar');
        expect(toast.error).not.toHaveBeenCalled();
    });

    it('locks the button while creating, so the wallet is never sent twice', async () => {
        let finish: () => void = () => undefined;
        vi.mocked(createWallet).mockReturnValue(
            new Promise((resolve) => (finish = () => resolve(wallet)))
        );
        const form = await open();

        await fillValidForm(form);
        await form.find('form').trigger('submit');
        await form.vm.$nextTick();

        const button = form.find('button[type="submit"]');
        expect(button.text()).toBe('Criando...');
        expect(button.attributes('disabled')).toBeDefined();
        await form.find('form').trigger('submit');
        expect(createWallet).toHaveBeenCalledTimes(1);

        finish();
        await flushPromises();
    });

    it('shows the error of each address field only after the person leaves it', async () => {
        const form = await open();

        expect(errorOf(form, 'postalCode').exists()).toBe(false);
        for (const field of ['postalCode', 'province', 'address', 'addressNumber', 'complement']) {
            await input(form, field).trigger('blur');
        }

        expect(errorOf(form, 'postalCode').text()).toBe('Informe o CEP.');
        expect(errorOf(form, 'province').text()).toBe('Informe o bairro.');
        expect(errorOf(form, 'address').text()).toBe('Informe o endereço.');
        expect(errorOf(form, 'addressNumber').text()).toBe('Informe o número.');
        expect(errorOf(form, 'complement').exists()).toBe(false);

        await input(form, 'complement').setValue('C'.repeat(81));
        expect(errorOf(form, 'complement').text()).toBe(
            'O complemento deve ter no máximo 80 caracteres.'
        );
    });
});
