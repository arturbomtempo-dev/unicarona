import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { TextInput } from 'react-native';
import EditProfileScreen from '@/app/perfil/editar';
import { ApiError } from '@/lib/api-client';
import type { PickedImage, User } from '@/lib/users-api';

const mockUpdateProfile = jest.fn();
const mockMergeUser = jest.fn();
const mockBack = jest.fn();
const mockToastSuccess = jest.fn();
const mockToastError = jest.fn();
let mockCurrentUser: User | null;

const mockNewPhoto: PickedImage = {
    uri: 'file:///cache/nova-foto.jpg',
    mimeType: 'image/jpeg',
    fileName: 'nova-foto.jpg',
};

jest.mock('@/lib/users-api', () => ({
    updateProfile: (...args: unknown[]) => mockUpdateProfile(...args),
}));

jest.mock('@/hooks/use-session', () => ({
    useSession: () => ({ user: mockCurrentUser, mergeUser: mockMergeUser }),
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

jest.mock('@/components/ui/avatar-picker', () => {
    const { Pressable, Text, View } =
        jest.requireActual<typeof import('react-native')>('react-native');
    return {
        AvatarPicker: (props: {
            value: PickedImage | null;
            currentUrl?: string | null;
            onChange: (image: PickedImage | null) => void;
            onRemoveCurrent?: () => void;
            onInvalid: (message: string) => void;
            error?: string;
        }) => (
            <View>
                <Text>{`Foto atual: ${props.currentUrl ?? 'nenhuma'}`}</Text>
                {props.value ? <Text>{`Foto nova: ${props.value.fileName}`}</Text> : null}
                {props.error ? <Text>{props.error}</Text> : null}
                <Pressable accessibilityRole="button" onPress={() => props.onChange(mockNewPhoto)}>
                    <Text>Escolher foto</Text>
                </Pressable>
                <Pressable accessibilityRole="button" onPress={() => props.onRemoveCurrent?.()}>
                    <Text>Remover foto atual</Text>
                </Pressable>
                <Pressable
                    accessibilityRole="button"
                    onPress={() => props.onInvalid('Escolha uma imagem de até 5 MB.')}
                >
                    <Text>Escolher foto grande demais</Text>
                </Pressable>
            </View>
        ),
    };
});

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
    avatarUrl: 'https://cdn.unicarona.app/avatars/u1.webp',
    status: 'active',
    offersRides: false,
    createdAt: '2026-09-01T12:00:00.000Z',
};

const saveButton = () => screen.getByRole('button', { name: /Salvar alterações|Salvando/ });

async function type(label: string, value: string) {
    await fireEvent.changeText(screen.getByLabelText(label), value);
}

async function save() {
    await fireEvent.press(saveButton());
}

const focusMock = () => (TextInput.prototype as unknown as { focus: jest.Mock }).focus;

const lastFocused = () =>
    (focusMock().mock.contexts.at(-1) as { props: { accessibilityLabel?: string } } | undefined)
        ?.props.accessibilityLabel;

describe('EditProfileScreen', () => {
    beforeEach(() => {
        mockCurrentUser = bruno;
        mockUpdateProfile
            .mockReset()
            .mockImplementation((_api, _id, changes) => Promise.resolve({ ...bruno, ...changes }));
        mockMergeUser.mockReset();
        mockBack.mockReset();
        mockToastSuccess.mockReset();
        mockToastError.mockReset();
    });

    it('starts with the data of the account, the phone and the CPF already masked', async () => {
        await render(<EditProfileScreen />);

        expect(screen.getByLabelText('Nome completo').props.value).toBe('Bruno Andrade');
        expect(screen.getByLabelText('Telefone').props.value).toBe('(31) 99999-9999');
        expect(screen.getByLabelText('CPF').props.value).toBe('529.982.247-25');
        expect(screen.getByLabelText('E-mail acadêmico').props.value).toBe(
            'bruno.andrade@pucminas.edu.br'
        );
        expect(screen.getByText('PUC Minas Coração Eucarístico')).toBeOnTheScreen();
        expect(screen.getByText(`Foto atual: ${bruno.avatarUrl}`)).toBeOnTheScreen();
    });

    it('goes back without calling the API when nothing changed', async () => {
        await render(<EditProfileScreen />);

        await save();

        expect(mockUpdateProfile).not.toHaveBeenCalled();
        expect(mockBack).toHaveBeenCalledTimes(1);
    });

    it('sends only what changed, updates the session and goes back with a toast', async () => {
        await render(<EditProfileScreen />);

        await type('Nome completo', '  Bruno   Andrade Silva ');
        await type('Telefone', '31988887777');
        await save();

        await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));
        expect(mockUpdateProfile).toHaveBeenCalledWith(expect.anything(), 'u1', {
            name: 'Bruno Andrade Silva',
            phone: '(31) 98888-7777',
        });
        expect(mockMergeUser).toHaveBeenCalledWith(
            expect.objectContaining({ name: 'Bruno Andrade Silva' })
        );
        expect(mockToastSuccess).toHaveBeenCalledWith('Perfil atualizado.');
    });

    it('sends the new photo picked by the person', async () => {
        await render(<EditProfileScreen />);

        await fireEvent.press(screen.getByRole('button', { name: 'Escolher foto' }));
        expect(screen.getByText('Foto nova: nova-foto.jpg')).toBeOnTheScreen();
        await save();

        await waitFor(() =>
            expect(mockUpdateProfile).toHaveBeenCalledWith(expect.anything(), 'u1', {
                avatar: mockNewPhoto,
            })
        );
    });

    it('asks the API to remove the current photo', async () => {
        await render(<EditProfileScreen />);

        await fireEvent.press(screen.getByRole('button', { name: 'Remover foto atual' }));
        expect(screen.getByText('Foto atual: nenhuma')).toBeOnTheScreen();
        await save();

        await waitFor(() =>
            expect(mockUpdateProfile).toHaveBeenCalledWith(expect.anything(), 'u1', {
                removeAvatar: true,
            })
        );
    });

    it('keeps the new photo instead of removing it when the person picks one after removing', async () => {
        await render(<EditProfileScreen />);

        await fireEvent.press(screen.getByRole('button', { name: 'Remover foto atual' }));
        await fireEvent.press(screen.getByRole('button', { name: 'Escolher foto' }));
        await save();

        await waitFor(() =>
            expect(mockUpdateProfile).toHaveBeenCalledWith(expect.anything(), 'u1', {
                avatar: mockNewPhoto,
            })
        );
    });

    it('shows why a picked photo was refused', async () => {
        await render(<EditProfileScreen />);

        await fireEvent.press(screen.getByRole('button', { name: 'Escolher foto grande demais' }));

        expect(screen.getByText('Escolha uma imagem de até 5 MB.')).toBeOnTheScreen();
    });

    it('blocks an invalid CPF, showing the error as soon as the 11 digits are typed', async () => {
        await render(<EditProfileScreen />);

        await type('CPF', '1111111111');
        expect(screen.queryByText('CPF inválido.')).toBeNull();
        await type('CPF', '11111111111');

        expect(screen.getByText('CPF inválido.')).toBeOnTheScreen();
        await save();
        expect(mockUpdateProfile).not.toHaveBeenCalled();
    });

    it('asks for the CPF of an account that never filled it', async () => {
        mockCurrentUser = { ...bruno, cpf: null };
        await render(<EditProfileScreen />);

        expect(screen.getByLabelText('CPF').props.value).toBe('');
        expect(
            screen.getByText('Informe seu CPF para criar a carteira de recebimento.')
        ).toBeOnTheScreen();
        expect(saveButton()).toBeEnabled();

        await save();
        expect(screen.getByText('Informe o CPF.')).toBeOnTheScreen();
        expect(mockUpdateProfile).not.toHaveBeenCalled();

        await type('CPF', '39053344705');
        await save();

        await waitFor(() =>
            expect(mockUpdateProfile).toHaveBeenCalledWith(expect.anything(), 'u1', {
                cpf: '39053344705',
            })
        );
    });

    it('saves the CPF of an old account whose untouched data no longer follows the current rules', async () => {
        mockCurrentUser = {
            ...bruno,
            cpf: null,
            email: 'bruno.teste@email.com',
            name: 'Bruno',
        };
        await render(<EditProfileScreen />);

        await type('CPF', '39053344705');
        await save();

        await waitFor(() =>
            expect(mockUpdateProfile).toHaveBeenCalledWith(expect.anything(), 'u1', {
                cpf: '39053344705',
            })
        );
        expect(screen.queryByText('E-mail institucional inválido.')).toBeNull();
    });

    it('shows the error of an edited field when saving instead of only disabling the button', async () => {
        await render(<EditProfileScreen />);

        await type('Telefone', '3199');
        await save();

        expect(
            screen.getByText('Informe um celular com DDD, como (31) 99999-9999.')
        ).toBeOnTheScreen();
        expect(mockUpdateProfile).not.toHaveBeenCalled();
    });

    it('keeps the academic e-mail rule and warns that the login changes with the e-mail', async () => {
        await render(<EditProfileScreen />);

        await type('E-mail acadêmico', 'bruno@gmail.com');
        await fireEvent(screen.getByLabelText('E-mail acadêmico'), 'blur');
        expect(screen.getByText('E-mail institucional inválido.')).toBeOnTheScreen();

        await type('E-mail acadêmico', ' Bruno.Andrade@UFMG.edu.br ');
        expect(
            screen.getByText('Depois de salvar, você passa a entrar com este e-mail.')
        ).toBeOnTheScreen();
        await save();

        await waitFor(() =>
            expect(mockUpdateProfile).toHaveBeenCalledWith(expect.anything(), 'u1', {
                email: 'bruno.andrade@ufmg.edu.br',
            })
        );
    });

    it('sends the typed name when the university is not on the list', async () => {
        await render(<EditProfileScreen />);

        await fireEvent.press(screen.getByRole('button', { name: 'Universidade' }));
        await fireEvent.press(screen.getByRole('radio', { name: 'Outra universidade' }));
        await save();
        expect(screen.getByText('Informe o nome da sua universidade.')).toBeOnTheScreen();
        expect(mockUpdateProfile).not.toHaveBeenCalled();

        await type('Nome da universidade', 'IFMG Sabará');
        await save();

        await waitFor(() =>
            expect(mockUpdateProfile).toHaveBeenCalledWith(expect.anything(), 'u1', {
                university: 'IFMG Sabará',
            })
        );
    });

    it.each([
        ['CPF', 'Já existe uma conta com este CPF.', 'CPF', '39053344705'],
        ['e-mail', 'Já existe uma conta com este e-mail.', 'E-mail acadêmico', 'outra@ufmg.edu.br'],
    ])(
        'shows a %s that belongs to another account on its field and stays on the screen',
        async (_, message, label, value) => {
            mockUpdateProfile.mockRejectedValue(
                new ApiError('http', message, { status: 409, serverMessage: message })
            );
            await render(<EditProfileScreen />);

            await type(label, value);
            await save();

            expect(await screen.findByText(message)).toBeOnTheScreen();
            expect(mockBack).not.toHaveBeenCalled();
            expect(mockMergeUser).not.toHaveBeenCalled();
            expect(mockToastError).not.toHaveBeenCalled();
        }
    );

    it('clears the server error of a field as soon as the person types in it again', async () => {
        const message = 'Já existe uma conta com este CPF.';
        mockUpdateProfile.mockRejectedValue(
            new ApiError('http', message, { status: 409, serverMessage: message })
        );
        await render(<EditProfileScreen />);

        await type('CPF', '39053344705');
        await save();
        expect(await screen.findByText(message)).toBeOnTheScreen();

        await type('CPF', '52998224725');

        expect(screen.queryByText(message)).toBeNull();
    });

    it('puts each field error of the API next to its field', async () => {
        mockUpdateProfile.mockRejectedValue(
            new ApiError('http', 'Dados inválidos.', {
                status: 400,
                fieldErrors: [{ field: 'phone', message: 'DDD inválido.' }],
            })
        );
        await render(<EditProfileScreen />);

        await type('Telefone', '31988887777');
        await save();

        expect(await screen.findByText('DDD inválido.')).toBeOnTheScreen();
        expect(mockToastError).not.toHaveBeenCalled();
    });

    it('shows a photo that is too large on the photo', async () => {
        mockUpdateProfile.mockRejectedValue(
            new ApiError('http', 'A foto deve ter no máximo 5 MB.', {
                status: 413,
                serverMessage: 'A foto deve ter no máximo 5 MB.',
            })
        );
        await render(<EditProfileScreen />);

        await fireEvent.press(screen.getByRole('button', { name: 'Escolher foto' }));
        await save();

        expect(await screen.findByText('A foto deve ter no máximo 5 MB.')).toBeOnTheScreen();
    });

    it('warns in a toast without internet and lets the person try again', async () => {
        mockUpdateProfile.mockRejectedValueOnce(new ApiError('network', 'offline'));
        await render(<EditProfileScreen />);

        await type('Nome completo', 'Bruno Andrade Silva');
        await save();

        await waitFor(() =>
            expect(mockToastError).toHaveBeenCalledWith('Não foi possível salvar.', {
                description:
                    'Não foi possível falar com o servidor. Confira sua conexão e tente novamente.',
            })
        );
        expect(screen.getByLabelText('Nome completo').props.value).toBe('Bruno Andrade Silva');
        expect(saveButton()).toBeEnabled();

        await save();
        await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));
        expect(mockUpdateProfile).toHaveBeenCalledTimes(2);
    });

    it('does not send an invalid form from the keyboard and shows every error', async () => {
        await render(<EditProfileScreen />);

        await type('Nome completo', 'Bruno');
        await type('CPF', '11111111111');
        await fireEvent(screen.getByLabelText('E-mail acadêmico'), 'submitEditing');

        expect(screen.getByText('Informe nome e sobrenome.')).toBeOnTheScreen();
        expect(screen.getByText('CPF inválido.')).toBeOnTheScreen();
        expect(mockUpdateProfile).not.toHaveBeenCalled();
    });

    it('does not send again from the keyboard while the profile is being saved', async () => {
        let finish: (user: User) => void = () => undefined;
        mockUpdateProfile.mockReturnValue(new Promise<User>((resolve) => (finish = resolve)));
        await render(<EditProfileScreen />);

        await type('Nome completo', 'Bruno Andrade Silva');
        await fireEvent(screen.getByLabelText('E-mail acadêmico'), 'submitEditing');
        await fireEvent(screen.getByLabelText('E-mail acadêmico'), 'submitEditing');

        expect(mockUpdateProfile).toHaveBeenCalledTimes(1);
        finish({ ...bruno, name: 'Bruno Andrade Silva' });
        await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));
    });

    it('locks the form while saving, so the profile is never sent twice', async () => {
        let finish: (user: User) => void = () => undefined;
        mockUpdateProfile.mockReturnValue(new Promise<User>((resolve) => (finish = resolve)));
        await render(<EditProfileScreen />);

        await type('Nome completo', 'Bruno Andrade Silva');
        await save();

        expect(await screen.findByText('Salvando...')).toBeOnTheScreen();
        expect(screen.getByLabelText('Nome completo').props.editable).toBe(false);
        await save();
        expect(mockUpdateProfile).toHaveBeenCalledTimes(1);

        finish({ ...bruno, name: 'Bruno Andrade Silva' });
        await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));
    });

    it('moves to the next field with the next key of the keyboard', async () => {
        await render(<EditProfileScreen />);
        focusMock().mockClear();

        await fireEvent(screen.getByLabelText('Nome completo'), 'submitEditing');
        expect(lastFocused()).toBe('Telefone');
        await fireEvent(screen.getByLabelText('Telefone'), 'submitEditing');
        expect(lastFocused()).toBe('CPF');
        await fireEvent(screen.getByLabelText('CPF'), 'submitEditing');
        expect(lastFocused()).toBe('E-mail acadêmico');
    });

    it('goes from the CPF to the typed university and then to the e-mail', async () => {
        await render(<EditProfileScreen />);
        await fireEvent.press(screen.getByRole('button', { name: 'Universidade' }));
        await fireEvent.press(screen.getByRole('radio', { name: 'Outra universidade' }));
        focusMock().mockClear();

        await fireEvent(screen.getByLabelText('CPF'), 'submitEditing');
        expect(lastFocused()).toBe('Nome da universidade');
        await fireEvent(screen.getByLabelText('Nome da universidade'), 'submitEditing');
        expect(lastFocused()).toBe('E-mail acadêmico');
    });

    it.each([
        ['Nome completo', '', 'Informe o nome completo.'],
        ['Telefone', '3199', 'Informe um celular com DDD, como (31) 99999-9999.'],
    ])('shows the error of "%s" after leaving the field', async (label, value, message) => {
        await render(<EditProfileScreen />);

        await type(label, value);
        expect(screen.queryByText(message)).toBeNull();
        await fireEvent(screen.getByLabelText(label), 'blur');

        expect(screen.getByText(message)).toBeOnTheScreen();
    });

    it('asks for the name of a university that is not on the list after leaving the field', async () => {
        await render(<EditProfileScreen />);
        await fireEvent.press(screen.getByRole('button', { name: 'Universidade' }));
        await fireEvent.press(screen.getByRole('radio', { name: 'Outra universidade' }));

        await fireEvent(screen.getByLabelText('Nome da universidade'), 'blur');

        expect(screen.getByText('Informe o nome da sua universidade.')).toBeOnTheScreen();
    });

    it('renders nothing when the session ends while the screen is open', async () => {
        await render(<EditProfileScreen />);
        expect(screen.getByText('Editar perfil')).toBeOnTheScreen();

        mockCurrentUser = null;
        await screen.rerender(<EditProfileScreen />);

        expect(screen.queryByText('Editar perfil')).toBeNull();
        expect(screen.queryByLabelText('Nome completo')).toBeNull();
    });

    it.each(['Voltar', 'Cancelar'])('leaves without saving with "%s"', async (name) => {
        await render(<EditProfileScreen />);

        await type('Nome completo', 'Bruno Andrade Silva');
        await fireEvent.press(screen.getByRole('button', { name }));

        expect(mockBack).toHaveBeenCalledTimes(1);
        expect(mockUpdateProfile).not.toHaveBeenCalled();
    });
});
