import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import LoginScreen from '@/app/(auth)/login';
import { ApiError } from '@/lib/api-client';

const mockSignIn = jest.fn();
const mockToastError = jest.fn();

jest.mock('@/hooks/use-session', () => ({
    useSession: () => ({ signIn: mockSignIn }),
}));

jest.mock('sonner-native', () => ({
    toast: { error: (...args: unknown[]) => mockToastError(...args), dismiss: jest.fn() },
    Toaster: () => null,
}));

jest.mock('expo-router', () => ({
    Link: ({ children }: { children: unknown }) => children,
}));

jest.mock(
    'react-native-safe-area-context',
    () => jest.requireActual('react-native-safe-area-context/jest/mock').default
);

async function fill(email: string, password: string) {
    await fireEvent.changeText(screen.getByLabelText('E-mail acadêmico'), email);
    await fireEvent.changeText(screen.getByLabelText('Senha'), password);
}

const submitButton = () => screen.getByRole('button', { name: /Entrar/ });

describe('LoginScreen', () => {
    beforeEach(() => {
        mockSignIn.mockReset();
        mockToastError.mockReset();
    });

    it('keeps the button disabled until both fields have something typed', async () => {
        await render(<LoginScreen />);
        expect(submitButton()).toBeDisabled();
        await fill('bruno@pucminas.edu.br', '');
        expect(submitButton()).toBeDisabled();
        await fill('bruno@pucminas.edu.br', 'Carona@2026');
        expect(submitButton()).toBeEnabled();
    });

    it('shows the field error and does not call the API for an invalid e-mail', async () => {
        await render(<LoginScreen />);
        await fill('bruno', 'Carona@2026');

        await fireEvent.press(submitButton());

        expect(screen.getByText('Informe um e-mail válido.')).toBeTruthy();
        expect(mockSignIn).not.toHaveBeenCalled();
    });

    it('signs in with the normalized e-mail', async () => {
        mockSignIn.mockResolvedValue({});
        await render(<LoginScreen />);
        await fill('  Bruno@PUCMinas.edu.br ', 'Carona@2026');

        await fireEvent.press(submitButton());

        expect(mockSignIn).toHaveBeenCalledWith({
            email: 'bruno@pucminas.edu.br',
            password: 'Carona@2026',
        });
    });

    it('warns about wrong credentials in a toast and keeps what was typed', async () => {
        mockSignIn.mockRejectedValue(
            new ApiError('http', 'x', { status: 401, serverMessage: 'E-mail ou senha incorretos.' })
        );
        await render(<LoginScreen />);
        await fill('bruno@pucminas.edu.br', 'Errada@2026');

        await fireEvent.press(submitButton());

        await waitFor(() =>
            expect(mockToastError).toHaveBeenCalledWith('E-mail ou senha incorretos.', {
                description: 'Confira os dados e tente novamente.',
            })
        );
        expect(screen.getByLabelText('E-mail acadêmico').props.value).toBe('bruno@pucminas.edu.br');
        expect(screen.getByLabelText('Senha').props.value).toBe('Errada@2026');
    });

    it('lets the person show and hide the password', async () => {
        await render(<LoginScreen />);

        expect(screen.getByLabelText('Senha').props.secureTextEntry).toBe(true);
        await fireEvent.press(screen.getByRole('button', { name: 'Mostrar senha' }));
        expect(screen.getByLabelText('Senha').props.secureTextEntry).toBe(false);
    });
});
