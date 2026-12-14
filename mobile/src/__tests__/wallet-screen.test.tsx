import NewWalletScreen from '@/app/carteira/nova';
import { ApiError } from '@/lib/api-client';
import type { Wallet, WalletDetails } from '@/lib/wallet-api';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockFetchWallet = jest.fn();
const mockCreateWallet = jest.fn();
const mockFetchWalletDetails = jest.fn();
const mockLookupPostalCode = jest.fn();
const mockToastSuccess = jest.fn();
const mockToastError = jest.fn();

let mockUser: { cpf: string | null } = { cpf: '52998224725' };

jest.mock('@/hooks/use-session', () => ({
    useSession: () => ({ user: mockUser }),
}));

jest.mock('expo-router', () => ({
    router: {
        push: (...args: unknown[]) => mockPush(...args),
        back: (...args: unknown[]) => mockBack(...args),
    },
}));

jest.mock('@/lib/api', () => ({
    api: {},
    ...jest.requireActual('@/lib/api-client'),
}));

jest.mock('@/lib/wallet-api', () => ({
    fetchWallet: (...args: unknown[]) => mockFetchWallet(...args),
    createWallet: (...args: unknown[]) => mockCreateWallet(...args),
    fetchWalletDetails: (...args: unknown[]) => mockFetchWalletDetails(...args),
}));

jest.mock('@/lib/postal-code-api', () => ({
    lookupPostalCode: (...args: unknown[]) => mockLookupPostalCode(...args),
}));

jest.mock('sonner-native', () => ({
    toast: {
        success: (...args: unknown[]) => mockToastSuccess(...args),
        error: (...args: unknown[]) => mockToastError(...args),
        dismiss: jest.fn(),
    },
    Toaster: () => null,
}));

jest.mock(
    'react-native-safe-area-context',
    () => jest.requireActual('react-native-safe-area-context/jest/mock').default
);

const inProgress: Wallet = {
    id: 'w1',
    status: 'in_progress',
    asaasWalletId: 'wallet_abc',
    steps: [
        { key: 'data_sent', state: 'done' },
        { key: 'activation_email', state: 'in_progress' },
        { key: 'asaas_access', state: 'pending' },
        { key: 'documents', state: 'pending' },
        { key: 'release', state: 'pending' },
    ],
    secondsRemaining: 40,
    createdAt: '2026-10-04T12:00:00.000Z',
};

const details: WalletDetails = {
    holder: { name: 'Bruno Andrade', email: 'bruno@pucminas.edu.br', cpf: '***.982.247-**' },
    account: { agency: '0001', number: '359249', digit: '3' },
    asaasWalletId: 'wallet_abc',
    earnings: { receivedCents: 950, toReleaseCents: 225 },
    panelUrl: 'https://sandbox.asaas.com',
    createdAt: '2026-10-04T12:00:00.000Z',
};

const active: Wallet = {
    ...inProgress,
    status: 'active',
    steps: inProgress.steps.map((step) => ({ ...step, state: 'done' as const })),
    secondsRemaining: null,
};

async function fillForm() {
    const fields: [string, string][] = [
        ['Data de nascimento', '10052000'],
        ['CEP', '30535901'],
        ['Endereço', 'Avenida Dom José Gaspar'],
        ['Número', '500'],
        ['Bairro', 'Coração Eucarístico'],
    ];
    for (const [label, value] of fields) {
        await fireEvent.changeText(screen.getByLabelText(label), value);
    }
}

describe('wallet screen', () => {
    beforeEach(() => {
        mockUser = { cpf: '52998224725' };
        mockPush.mockReset();
        mockBack.mockReset();
        mockFetchWallet.mockReset();
        mockCreateWallet.mockReset();
        mockFetchWalletDetails.mockReset().mockResolvedValue(details);
        mockLookupPostalCode.mockReset().mockResolvedValue({ status: 'unavailable' });
        mockToastSuccess.mockReset();
        mockToastError.mockReset();
    });

    it('shows the form when the driver has no wallet and sends the digits', async () => {
        mockFetchWallet.mockResolvedValue(null);
        mockCreateWallet.mockResolvedValue(inProgress);
        await render(<NewWalletScreen />);
        await screen.findByLabelText('Data de nascimento');

        await fillForm();
        await fireEvent.press(screen.getByRole('button', { name: 'Criar carteira' }));

        await waitFor(() => expect(mockCreateWallet).toHaveBeenCalled());
        expect(mockCreateWallet.mock.calls[0][1]).toEqual({
            birthDate: '2000-05-10',
            postalCode: '30535901',
            address: 'Avenida Dom José Gaspar',
            addressNumber: '500',
            province: 'Coração Eucarístico',
        });
        expect(await screen.findByText('Cadastro em andamento')).toBeTruthy();
    });

    it('asks the person to fill the CPF in the profile before creating the wallet', async () => {
        mockUser = { cpf: null };
        mockFetchWallet.mockResolvedValue(null);
        await render(<NewWalletScreen />);

        expect(await screen.findByText('Informe seu CPF no perfil')).toBeTruthy();
        expect(screen.queryByLabelText('CEP')).toBeNull();
        await fireEvent.press(screen.getByRole('button', { name: 'Editar perfil' }));
        expect(mockPush).toHaveBeenCalledWith('/perfil/editar');
    });

    it('puts the server field error next to its field and keeps the typed values', async () => {
        mockFetchWallet.mockResolvedValue(null);
        mockCreateWallet.mockRejectedValue(
            new ApiError('http', 'Bad request', {
                status: 400,
                fieldErrors: [{ field: 'postalCode', message: 'CEP inválido.' }],
            })
        );
        await render(<NewWalletScreen />);
        await screen.findByLabelText('Data de nascimento');

        await fillForm();
        await fireEvent.press(screen.getByRole('button', { name: 'Criar carteira' }));

        expect(await screen.findByText('CEP inválido.')).toBeTruthy();
        expect(screen.getByLabelText('Data de nascimento').props.value).toBe('10/05/2000');
    });

    it('guides the person to Asaas support when the CPF already has a wallet there', async () => {
        const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
        mockFetchWallet.mockResolvedValue(null);
        mockCreateWallet.mockRejectedValue(
            new ApiError('http', 'Unprocessable', {
                status: 422,
                serverMessage:
                    'Já existe uma carteira no Asaas com este CPF. Para recuperá-la ou excluí-la, fale com o suporte do Asaas.',
            })
        );
        await render(<NewWalletScreen />);
        await screen.findByLabelText('Data de nascimento');

        await fillForm();
        await fireEvent.press(screen.getByRole('button', { name: 'Criar carteira' }));

        expect(
            await screen.findByText(/Já existe uma carteira no Asaas com este CPF/)
        ).toBeTruthy();
        await fireEvent.press(
            screen.getByRole('link', { name: 'Ver como excluir a conta no Asaas' })
        );
        expect(openURL).toHaveBeenCalledWith(expect.stringContaining('central.ajuda.asaas.com'));
        openURL.mockRestore();
    });

    it('shows a toast with the server message when Asaas is unavailable', async () => {
        mockFetchWallet.mockResolvedValue(null);
        mockCreateWallet.mockRejectedValue(
            new ApiError('http', 'Unavailable', {
                status: 503,
                serverMessage: 'O serviço de carteira está indisponível no momento.',
            })
        );
        await render(<NewWalletScreen />);
        await screen.findByLabelText('Data de nascimento');

        await fillForm();
        await fireEvent.press(screen.getByRole('button', { name: 'Criar carteira' }));

        await waitFor(() =>
            expect(mockToastError).toHaveBeenCalledWith('Não foi possível criar a carteira.', {
                description: 'O serviço de carteira está indisponível no momento.',
            })
        );
    });

    describe('postal code autocomplete', () => {
        const campus = {
            postalCode: '30535901',
            address: 'Avenida Dom José Gaspar',
            province: 'Coração Eucarístico',
            city: 'Belo Horizonte',
            state: 'MG',
        };

        async function openForm() {
            mockFetchWallet.mockResolvedValue(null);
            await render(<NewWalletScreen />);
            await screen.findByLabelText('Data de nascimento');
        }

        it('fills the address and the neighborhood once the 8 digits are typed', async () => {
            mockLookupPostalCode.mockResolvedValue({ status: 'found', address: campus });
            await openForm();

            await fireEvent.changeText(screen.getByLabelText('CEP'), '30535901');

            await waitFor(() =>
                expect(screen.getByLabelText('Endereço').props.value).toBe(
                    'Avenida Dom José Gaspar'
                )
            );
            expect(mockLookupPostalCode.mock.calls[0][1]).toBe('30535901');
            expect(screen.getByLabelText('Bairro').props.value).toBe('Coração Eucarístico');
            expect(screen.getByText('Belo Horizonte - MG')).toBeTruthy();
        });

        it('does not look anything up before the postal code is complete', async () => {
            await openForm();

            await fireEvent.changeText(screen.getByLabelText('CEP'), '3053');

            expect(mockLookupPostalCode).not.toHaveBeenCalled();
        });

        it('keeps what was typed when the postal code has no street', async () => {
            mockLookupPostalCode.mockResolvedValue({
                status: 'found',
                address: { ...campus, address: '', province: '' },
            });
            await openForm();
            await fireEvent.changeText(screen.getByLabelText('Endereço'), 'Rua Digitada');

            await fireEvent.changeText(screen.getByLabelText('CEP'), '35900000');

            expect(await screen.findByText('Belo Horizonte - MG')).toBeTruthy();
            expect(screen.getByLabelText('Endereço').props.value).toBe('Rua Digitada');
        });

        it('says when the postal code does not exist and lets the person type', async () => {
            mockLookupPostalCode.mockResolvedValue({ status: 'not_found' });
            await openForm();

            await fireEvent.changeText(screen.getByLabelText('CEP'), '99999999');

            expect(
                await screen.findByText('CEP não encontrado. Confira o número ou preencha à mão.')
            ).toBeTruthy();
            await fireEvent.changeText(screen.getByLabelText('Endereço'), 'Rua Qualquer');
            expect(screen.getByLabelText('Endereço').props.value).toBe('Rua Qualquer');
        });

        it('asks to type by hand when the lookup is unavailable', async () => {
            await openForm();

            await fireEvent.changeText(screen.getByLabelText('CEP'), '30535901');

            expect(
                await screen.findByText('Não foi possível buscar o endereço. Preencha à mão.')
            ).toBeTruthy();
        });
    });

    it('shows the signup progress without a countdown', async () => {
        mockFetchWallet.mockResolvedValue(inProgress);
        await render(<NewWalletScreen />);

        expect(await screen.findByText('Cadastro em andamento')).toBeTruthy();
        expect(screen.queryByText(/Faltam/)).toBeNull();
        expect(screen.getByLabelText('E-mail de ativação: em andamento')).toBeTruthy();
    });

    it('polls until the wallet becomes active and then shows its details', async () => {
        jest.useFakeTimers();
        try {
            mockFetchWallet.mockResolvedValueOnce(inProgress).mockResolvedValue(active);
            await render(<NewWalletScreen />);
            await screen.findByText('Cadastro em andamento');

            await act(async () => {
                await jest.advanceTimersByTimeAsync(3000);
            });

            expect(await screen.findByText('Carteira ativa')).toBeTruthy();
            expect(mockToastSuccess).toHaveBeenCalledWith('Sua carteira está ativa.');
            expect(await screen.findByText('R$ 9,50')).toBeTruthy();
        } finally {
            jest.useRealTimers();
        }
    });

    describe('details of the active wallet', () => {
        it('shows the earnings and the Asaas account right away', async () => {
            mockFetchWallet.mockResolvedValue(active);
            await render(<NewWalletScreen />);

            expect(await screen.findByText('Carteira ativa')).toBeTruthy();
            expect(await screen.findByText('R$ 9,50')).toBeTruthy();
            expect(screen.getByText('R$ 2,25')).toBeTruthy();
            expect(screen.getByText('359249-3')).toBeTruthy();
            expect(screen.queryByRole('button', { name: 'Publicar carona' })).toBeNull();
        });

        it('opens the Asaas site to see the balance and withdraw', async () => {
            const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
            mockFetchWallet.mockResolvedValue(active);
            await render(<NewWalletScreen />);

            await fireEvent.press(
                await screen.findByRole('button', { name: 'Ver saldo e sacar no Asaas' })
            );

            expect(openURL).toHaveBeenCalledWith('https://sandbox.asaas.com');
            openURL.mockRestore();
        });

        it('offers to try again when the details cannot be loaded', async () => {
            mockFetchWallet.mockResolvedValue(active);
            mockFetchWalletDetails.mockRejectedValueOnce(new ApiError('network', 'offline'));
            await render(<NewWalletScreen />);

            await fireEvent.press(await screen.findByRole('button', { name: 'Tentar novamente' }));

            expect(await screen.findByText('R$ 9,50')).toBeTruthy();
        });
    });

    it('offers to try again when the wallet cannot be loaded', async () => {
        mockFetchWallet.mockRejectedValueOnce(new ApiError('network', 'offline'));
        mockFetchWallet.mockResolvedValue(null);
        await render(<NewWalletScreen />);

        expect(
            await screen.findByText(
                'Não foi possível falar com o servidor. Confira sua conexão e tente novamente.'
            )
        ).toBeTruthy();

        await fireEvent.press(screen.getByRole('button', { name: 'Tentar novamente' }));

        expect(await screen.findByLabelText('Data de nascimento')).toBeTruthy();
    });

    it('goes back with the back button', async () => {
        mockFetchWallet.mockResolvedValue(active);
        await render(<NewWalletScreen />);
        await screen.findByText('Carteira ativa');

        await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));

        expect(mockBack).toHaveBeenCalled();
    });
});
