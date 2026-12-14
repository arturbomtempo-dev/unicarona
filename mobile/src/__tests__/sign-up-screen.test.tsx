import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import SignUpScreen from '@/app/(auth)/cadastro';
import { ApiError } from '@/lib/api-client';

const mockRegisterUser = jest.fn();
const mockToastSuccess = jest.fn();
const mockToastError = jest.fn();
const mockDismissTo = jest.fn();
const mockSignIn = jest.fn();

jest.mock('@/lib/users-api', () => ({
    registerUser: (...args: unknown[]) => mockRegisterUser(...args),
}));

jest.mock('@/hooks/use-session', () => ({
    useSession: () => ({ signIn: (...args: unknown[]) => mockSignIn(...args) }),
}));

jest.mock('sonner-native', () => ({
    toast: {
        success: (...args: unknown[]) => mockToastSuccess(...args),
        error: (...args: unknown[]) => mockToastError(...args),
        dismiss: jest.fn(),
    },
    Toaster: () => null,
}));

jest.mock('expo-router', () => ({
    router: { dismissTo: (...args: unknown[]) => mockDismissTo(...args) },
}));

jest.mock('expo-image-picker', () => ({
    launchImageLibraryAsync: jest.fn(),
    launchCameraAsync: jest.fn(),
    getMediaLibraryPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
    requestMediaLibraryPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
    getCameraPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
    requestCameraPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
}));

jest.mock(
    'react-native-safe-area-context',
    () => jest.requireActual('react-native-safe-area-context/jest/mock').default
);

const submitButton = () =>
    screen.getByRole('button', { name: /Criar minha conta|Criando|Tentar entrar novamente/ });

async function type(label: string, value: string) {
    await fireEvent.changeText(screen.getByLabelText(label), value);
}

async function chooseUniversity(name: string) {
    await fireEvent.press(screen.getByRole('button', { name: 'Universidade' }));
    await fireEvent.press(screen.getByRole('radio', { name }));
}

async function fillValidForm() {
    await type('Nome completo', 'Bruno Andrade');
    await type('Telefone', '31999999999');
    await type('CPF', '52998224725');
    await chooseUniversity('PUC Minas Coração Eucarístico');
    await type('E-mail acadêmico', 'Bruno.Andrade@pucminas.edu.br');
    await type('Senha', 'Carona@2026');
    await type('Confirmar senha', 'Carona@2026');
}

describe('SignUpScreen', () => {
    beforeEach(() => {
        mockRegisterUser.mockReset();
        mockToastSuccess.mockReset();
        mockToastError.mockReset();
        mockDismissTo.mockReset();
        mockSignIn.mockReset().mockResolvedValue({});
    });

    it('masks the phone while the person types', async () => {
        await render(<SignUpScreen />);

        await type('Telefone', '31999999999');

        expect(screen.getByLabelText('Telefone').props.value).toBe('(31) 99999-9999');
    });

    it('asks for the university name only when "Outra universidade" is chosen', async () => {
        await render(<SignUpScreen />);
        expect(screen.queryByLabelText('Nome da universidade')).toBeNull();

        await chooseUniversity('Outra universidade');

        expect(screen.getByLabelText('Nome da universidade')).toBeTruthy();
    });

    it('masks the CPF while the person types', async () => {
        await render(<SignUpScreen />);

        await type('CPF', '52998224725');

        expect(screen.getByLabelText('CPF').props.value).toBe('529.982.247-25');
    });

    it('blocks an invalid CPF and shows the error after leaving the field', async () => {
        await render(<SignUpScreen />);
        await fillValidForm();

        await type('CPF', '11111111111');
        await fireEvent(screen.getByLabelText('CPF'), 'blur');

        expect(await screen.findByText('CPF inválido.')).toBeTruthy();
        expect(submitButton()).toBeDisabled();
    });

    it('shows a repeated CPF on the CPF field', async () => {
        mockRegisterUser.mockRejectedValue(
            new ApiError('http', 'x', {
                status: 409,
                serverMessage: 'Já existe uma conta com este CPF.',
            })
        );
        await render(<SignUpScreen />);
        await fillValidForm();

        await fireEvent.press(submitButton());

        expect(await screen.findByText('Já existe uma conta com este CPF.')).toBeTruthy();
        expect(screen.queryByText('Já existe uma conta com este e-mail.')).toBeNull();
    });

    it('marks an academic e-mail as verified', async () => {
        await render(<SignUpScreen />);

        await type('E-mail acadêmico', 'bruno@pucminas.edu.br');

        expect(screen.getByText('E-mail verificado')).toBeTruthy();
    });

    it('keeps the button disabled until the whole form is valid', async () => {
        await render(<SignUpScreen />);
        expect(submitButton()).toBeDisabled();

        await fillValidForm();

        expect(submitButton()).toBeEnabled();
    });

    it('creates the account and signs in before opening the permission flow', async () => {
        mockRegisterUser.mockResolvedValue({});
        await render(<SignUpScreen />);
        await fillValidForm();

        await fireEvent.press(submitButton());

        await waitFor(() =>
            expect(mockSignIn).toHaveBeenCalledWith(
                { email: 'bruno.andrade@pucminas.edu.br', password: 'Carona@2026' },
                { afterSignUp: true }
            )
        );
        expect(mockRegisterUser).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({
                name: 'Bruno Andrade',
                email: 'bruno.andrade@pucminas.edu.br',
                phone: '(31) 99999-9999',
                cpf: '52998224725',
                university: 'PUC Minas Coração Eucarístico',
                avatar: null,
            })
        );
        expect(mockToastSuccess).toHaveBeenCalledWith('Conta criada com sucesso!', {
            description: 'Agora configure as permissões do aplicativo.',
        });
    });

    it('retries login without creating a second account when the first login fails', async () => {
        mockRegisterUser.mockResolvedValue({});
        mockSignIn.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({});
        await render(<SignUpScreen />);
        await fillValidForm();

        await fireEvent.press(submitButton());
        await waitFor(() => expect(mockToastError).toHaveBeenCalled());
        await fireEvent.press(submitButton());

        await waitFor(() => expect(mockSignIn).toHaveBeenCalledTimes(2));
        expect(mockRegisterUser).toHaveBeenCalledTimes(1);
    });

    it('shows a repeated e-mail on the e-mail field', async () => {
        mockRegisterUser.mockRejectedValue(
            new ApiError('http', 'x', {
                status: 409,
                serverMessage: 'Já existe uma conta com este e-mail.',
            })
        );
        await render(<SignUpScreen />);
        await fillValidForm();

        await fireEvent.press(submitButton());

        expect(await screen.findByText('Já existe uma conta com este e-mail.')).toBeTruthy();
        expect(mockDismissTo).not.toHaveBeenCalled();
    });
});
