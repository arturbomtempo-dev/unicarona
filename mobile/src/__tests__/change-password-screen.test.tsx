import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { TextInput } from 'react-native';

import ChangePasswordScreen from '@/app/perfil/senha';
import { ApiError } from '@/lib/api-client';
import type { User } from '@/lib/users-api';

const mockChangePassword = jest.fn();
const mockBack = jest.fn();
const mockToastSuccess = jest.fn();
const mockToastError = jest.fn();
let mockCurrentUser: User | null;

jest.mock('@/lib/users-api', () => ({
    changePassword: (...args: unknown[]) => mockChangePassword(...args),
}));

jest.mock('@/hooks/use-session', () => ({
    useSession: () => ({ user: mockCurrentUser }),
}));

jest.mock('expo-router', () => ({
    router: { back: (...args: unknown[]) => mockBack(...args) },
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

const bruno: User = {
    id: 'u1',
    name: 'Bruno Andrade',
    email: 'bruno.andrade@pucminas.edu.br',
    phone: '31999999999',
    cpf: '52998224725',
    university: 'PUC Minas Coração Eucarístico',
    avatarUrl: null,
    status: 'active',
    offersRides: false,
    createdAt: '2026-09-01T12:00:00.000Z',
};

const CURRENT = 'Carona@2026';
const NEW = 'NovaSenha#2027';

const saveButton = () => screen.getByRole('button', { name: /Salvar nova senha|Salvando/ });

const focusMock = () => (TextInput.prototype as unknown as { focus: jest.Mock }).focus;

const lastFocused = () =>
    (focusMock().mock.contexts.at(-1) as { props: { accessibilityLabel?: string } } | undefined)
        ?.props.accessibilityLabel;

async function type(label: string, value: string) {
    await fireEvent.changeText(screen.getByLabelText(label), value);
}

async function leave(label: string) {
    await fireEvent(screen.getByLabelText(label), 'blur');
}

async function fillValidForm(password = NEW) {
    await type('Senha atual', CURRENT);
    await type('Nova senha', password);
    await type('Confirmar nova senha', password);
}

describe('ChangePasswordScreen', () => {
    beforeEach(() => {
        mockCurrentUser = bruno;
        mockChangePassword.mockReset().mockResolvedValue(bruno);
        mockBack.mockReset();
        mockToastSuccess.mockReset();
        mockToastError.mockReset();
    });

    it('starts empty, with the button disabled until the form is valid', async () => {
        await render(<ChangePasswordScreen />);

        for (const label of ['Senha atual', 'Nova senha', 'Confirmar nova senha']) {
            expect(screen.getByLabelText(label).props.value).toBe('');
        }
        expect(saveButton()).toBeDisabled();

        await fillValidForm();
        expect(saveButton()).toBeEnabled();
    });

    it('sends the current and the new password, then goes back with a toast', async () => {
        await render(<ChangePasswordScreen />);

        await fillValidForm();
        await fireEvent.press(saveButton());

        await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));
        expect(mockChangePassword).toHaveBeenCalledWith(expect.anything(), 'u1', {
            currentPassword: CURRENT,
            password: NEW,
        });
        expect(mockToastSuccess).toHaveBeenCalledWith('Senha alterada.', {
            description: 'Por segurança, saímos da sua conta nos outros aparelhos.',
        });
    });

    it('never sends the confirmation to the API', async () => {
        await render(<ChangePasswordScreen />);

        await fillValidForm();
        await fireEvent.press(saveButton());

        await waitFor(() => expect(mockChangePassword).toHaveBeenCalled());
        expect(mockChangePassword.mock.calls[0][2]).not.toHaveProperty('confirmPassword');
    });

    it('also sends from the done key of the confirmation field', async () => {
        await render(<ChangePasswordScreen />);

        await fillValidForm();
        await fireEvent(screen.getByLabelText('Confirmar nova senha'), 'submitEditing');

        await waitFor(() => expect(mockChangePassword).toHaveBeenCalledTimes(1));
    });

    it.each([
        ['Senha atual', '', 'Informe a senha atual.'],
        ['Nova senha', '', 'Informe a nova senha.'],
        ['Nova senha', 'curta1!', 'A senha deve ter pelo menos 8 caracteres.'],
        ['Nova senha', 'semnumero!', 'A senha deve ter pelo menos um número.'],
        ['Confirmar nova senha', '', 'Repita a nova senha.'],
    ])('shows the error of "%s" only after leaving the field', async (label, value, message) => {
        await render(<ChangePasswordScreen />);

        await type(label, value);
        expect(screen.queryByText(message)).toBeNull();
        await leave(label);

        expect(screen.getByText(message)).toBeOnTheScreen();
    });

    it('refuses a new password equal to the current one', async () => {
        await render(<ChangePasswordScreen />);

        await fillValidForm(CURRENT);
        await leave('Nova senha');

        expect(screen.getByText('A nova senha deve ser diferente da atual.')).toBeOnTheScreen();
        expect(saveButton()).toBeDisabled();
    });

    it('refuses a confirmation that does not match the new password', async () => {
        await render(<ChangePasswordScreen />);

        await type('Senha atual', CURRENT);
        await type('Nova senha', NEW);
        await type('Confirmar nova senha', 'OutraSenha#2027');
        await leave('Confirmar nova senha');

        expect(screen.getByText('As senhas não conferem.')).toBeOnTheScreen();
        expect(saveButton()).toBeDisabled();
    });

    it('shows how strong the new password is while the person types', async () => {
        await render(<ChangePasswordScreen />);

        await type('Nova senha', NEW);

        expect(screen.getByLabelText(/^Força da senha: /)).toBeOnTheScreen();
    });

    it('does not send an invalid form from the keyboard and shows every error', async () => {
        await render(<ChangePasswordScreen />);

        await fireEvent(screen.getByLabelText('Confirmar nova senha'), 'submitEditing');

        expect(screen.getByText('Informe a senha atual.')).toBeOnTheScreen();
        expect(screen.getByText('Informe a nova senha.')).toBeOnTheScreen();
        expect(screen.getByText('Repita a nova senha.')).toBeOnTheScreen();
        expect(mockChangePassword).not.toHaveBeenCalled();
    });

    it('shows a wrong current password on its field and keeps the screen open', async () => {
        mockChangePassword.mockRejectedValue(
            new ApiError('http', 'Dados inválidos.', {
                status: 400,
                serverMessage: 'Dados inválidos.',
                fieldErrors: [{ field: 'currentPassword', message: 'Senha atual incorreta.' }],
            })
        );
        await render(<ChangePasswordScreen />);

        await fillValidForm();
        await fireEvent.press(saveButton());

        expect(await screen.findByText('Senha atual incorreta.')).toBeOnTheScreen();
        expect(mockBack).not.toHaveBeenCalled();
        expect(mockToastError).not.toHaveBeenCalled();
        expect(saveButton()).toBeEnabled();
    });

    it('clears the wrong password message as soon as the person types it again', async () => {
        mockChangePassword.mockRejectedValue(
            new ApiError('http', 'Dados inválidos.', {
                status: 400,
                fieldErrors: [{ field: 'currentPassword', message: 'Senha atual incorreta.' }],
            })
        );
        await render(<ChangePasswordScreen />);

        await fillValidForm();
        await fireEvent.press(saveButton());
        expect(await screen.findByText('Senha atual incorreta.')).toBeOnTheScreen();

        await type('Senha atual', 'Carona@2025');

        expect(screen.queryByText('Senha atual incorreta.')).toBeNull();
    });

    it('puts a new password refused by the API on the new password field', async () => {
        mockChangePassword.mockRejectedValue(
            new ApiError('http', 'Dados inválidos.', {
                status: 400,
                fieldErrors: [{ field: 'password', message: 'Esta senha é muito comum.' }],
            })
        );
        await render(<ChangePasswordScreen />);

        await fillValidForm();
        await fireEvent.press(saveButton());

        expect(await screen.findByText('Esta senha é muito comum.')).toBeOnTheScreen();
    });

    it.each([
        [
            'without internet',
            new ApiError('network', 'offline'),
            'Não foi possível falar com o servidor. Confira sua conexão e tente novamente.',
        ],
        [
            'when too many changes were made in a minute',
            new ApiError('http', 'Muitas tentativas.', {
                status: 429,
                serverMessage: 'Muitas tentativas. Aguarde um minuto e tente de novo.',
            }),
            'Muitas tentativas. Aguarde um minuto e tente de novo.',
        ],
    ])('warns in a toast %s and lets the person try again', async (_, error, description) => {
        mockChangePassword.mockRejectedValueOnce(error);
        await render(<ChangePasswordScreen />);

        await fillValidForm();
        await fireEvent.press(saveButton());

        await waitFor(() =>
            expect(mockToastError).toHaveBeenCalledWith('Não foi possível alterar a senha.', {
                description,
            })
        );
        expect(screen.getByLabelText('Nova senha').props.value).toBe(NEW);

        await fireEvent.press(saveButton());
        await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));
    });

    it('locks the form while saving, so the password is never sent twice', async () => {
        let finish: () => void = () => undefined;
        mockChangePassword.mockReturnValue(
            new Promise<User>((resolve) => (finish = () => resolve(bruno)))
        );
        await render(<ChangePasswordScreen />);

        await fillValidForm();
        await fireEvent.press(saveButton());

        expect(await screen.findByText('Salvando...')).toBeOnTheScreen();
        for (const label of ['Senha atual', 'Nova senha', 'Confirmar nova senha']) {
            expect(screen.getByLabelText(label).props.editable).toBe(false);
        }
        await fireEvent.press(saveButton());
        expect(mockChangePassword).toHaveBeenCalledTimes(1);

        finish();
        await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));
    });

    it('moves to the next field with the next key of the keyboard', async () => {
        await render(<ChangePasswordScreen />);
        focusMock().mockClear();

        await fireEvent(screen.getByLabelText('Senha atual'), 'submitEditing');
        expect(lastFocused()).toBe('Nova senha');
        await fireEvent(screen.getByLabelText('Nova senha'), 'submitEditing');
        expect(lastFocused()).toBe('Confirmar nova senha');
    });

    it('hides the passwords until the person asks to see them', async () => {
        await render(<ChangePasswordScreen />);

        expect(screen.getByLabelText('Senha atual').props.secureTextEntry).toBe(true);
        await fireEvent.press(screen.getAllByRole('button', { name: 'Mostrar senha' })[0]);

        expect(screen.getByLabelText('Senha atual').props.secureTextEntry).toBe(false);
    });

    it.each(['Voltar', 'Cancelar'])('leaves without saving with "%s"', async (name) => {
        await render(<ChangePasswordScreen />);

        await fillValidForm();
        await fireEvent.press(screen.getByRole('button', { name }));

        expect(mockBack).toHaveBeenCalledTimes(1);
        expect(mockChangePassword).not.toHaveBeenCalled();
    });

    it('renders nothing when the session ends while the screen is open', async () => {
        await render(<ChangePasswordScreen />);
        expect(screen.getByText('Alterar senha')).toBeOnTheScreen();

        mockCurrentUser = null;
        await screen.rerender(<ChangePasswordScreen />);

        expect(screen.queryByText('Alterar senha')).toBeNull();
    });
});
