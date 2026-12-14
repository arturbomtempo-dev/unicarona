import { Alert, Platform } from 'react-native';

import ProfileScreen from '@/app/(tabs)/perfil';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

const mockMetrics = {
    driver: {
        completedRides: 7,
        passengersTransported: 12,
        averageRating: 4.75,
        ratingCount: 4,
        totalEarnedCents: 4500,
        monthlyEarningsCents: 1700,
    },
    passenger: { completedRides: 3, averageRating: 4.5, ratingCount: 2, totalSpentCents: 1800 },
    month: {
        startAt: '2026-11-01T03:00:00.000Z',
        endAt: '2026-12-01T03:00:00.000Z',
        timeZone: 'America/Sao_Paulo',
    },
};
const mockFetchMetrics = jest.fn();

jest.mock('@/lib/metrics-api', () => ({
    ...jest.requireActual('@/lib/metrics-api'),
    fetchMyMetrics: (...args: unknown[]) => mockFetchMetrics(...args),
}));

const mockReload = jest.fn();
const mockMergeUser = jest.fn();
const mockSignOut = jest.fn();
const mockForgetSession = jest.fn();
const mockPush = jest.fn();
const mockSetPreference = jest.fn();
const mockSetOffersRides = jest.fn();
const mockDeleteAccount = jest.fn();
const mockToastSuccess = jest.fn();
const mockToastError = jest.fn();
const mockRemoveRegisteredDevice = jest.fn();
const mockClearRegisteredDevice = jest.fn();
const mockFetchWallet = jest.fn();

const baseUser = {
    id: '1',
    name: 'Bruno Andrade',
    email: 'bruno.andrade@pucminas.edu.br',
    phone: '31999999999',
    cpf: '52998224725',
    university: 'PUC Minas Coração Eucarístico',
    avatarUrl: null,
    status: 'active' as const,
    offersRides: false,
    createdAt: '2026-01-01T00:00:00.000Z',
};

let mockCurrentUser: typeof baseUser | null = baseUser;

jest.mock('@/hooks/use-session', () => ({
    useSession: () => ({
        user: mockCurrentUser,
        reload: mockReload,
        mergeUser: mockMergeUser,
        signOut: mockSignOut,
        forgetSession: mockForgetSession,
    }),
}));

const mockColors = new Proxy({}, { get: () => '#000000' }) as Record<string, string>;

jest.mock('@/hooks/use-theme', () => ({
    useTheme: () => ({
        theme: 'light',
        colors: mockColors,
        preference: 'system',
        setPreference: mockSetPreference,
    }),
}));

jest.mock('@/lib/api', () => ({
    api: {},
    getErrorMessage: () => 'Algo deu errado.',
}));

jest.mock('@/lib/users-api', () => ({
    setOffersRides: (...args: unknown[]) => mockSetOffersRides(...args),
    deleteAccount: (...args: unknown[]) => mockDeleteAccount(...args),
}));

jest.mock('@/lib/wallet-api', () => ({
    fetchWallet: (...args: unknown[]) => mockFetchWallet(...args),
}));

jest.mock('@/lib/device-notifications', () => ({
    removeRegisteredDevice: (...args: unknown[]) => mockRemoveRegisteredDevice(...args),
    clearRegisteredDevice: (...args: unknown[]) => mockClearRegisteredDevice(...args),
}));

jest.mock('sonner-native', () => ({
    toast: Object.assign((...args: unknown[]) => mockToastSuccess(...args), {
        success: (...args: unknown[]) => mockToastSuccess(...args),
        error: (...args: unknown[]) => mockToastError(...args),
        dismiss: jest.fn(),
    }),
}));

jest.mock('expo-router', () => ({
    router: {
        push: (...args: unknown[]) => mockPush(...args),
        navigate: (...args: unknown[]) => mockPush(...args),
    },
    useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}));

jest.mock(
    'react-native-safe-area-context',
    () => jest.requireActual('react-native-safe-area-context/jest/mock').default
);

describe('ProfileScreen', () => {
    beforeEach(() => {
        mockCurrentUser = baseUser;
        mockFetchMetrics.mockReset().mockResolvedValue(mockMetrics);
        mockReload.mockReset().mockResolvedValue(baseUser);
        mockMergeUser.mockReset();
        mockSignOut.mockReset().mockResolvedValue(undefined);
        mockForgetSession.mockReset();
        mockPush.mockReset();
        mockSetPreference.mockReset();
        mockSetOffersRides.mockReset();
        mockDeleteAccount.mockReset().mockResolvedValue(undefined);
        mockToastSuccess.mockReset();
        mockToastError.mockReset();
        mockRemoveRegisteredDevice.mockReset().mockResolvedValue(undefined);
        mockClearRegisteredDevice.mockReset().mockResolvedValue(undefined);
        mockFetchWallet.mockReset().mockResolvedValue(null);
        Platform.OS = 'android';
    });

    it("shows the user's name, university, phone and real stats", async () => {
        await render(<ProfileScreen />);

        expect(screen.getByText('Bruno Andrade')).toBeTruthy();
        expect(screen.getByText('PUC Minas Coração Eucarístico')).toBeTruthy();
        expect(screen.getByText('(31) 99999-9999')).toBeTruthy();
        expect(await screen.findByText('4,5')).toBeTruthy();
        expect(screen.getByText('3')).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Caixa de notificações' })).toBeNull();
    });

    it.each([false, true])(
        'opens the ride history in both modes (offers rides: %s)',
        async (offersRides) => {
            mockCurrentUser = { ...baseUser, offersRides };
            await render(<ProfileScreen />);

            await fireEvent.press(
                await screen.findByRole('button', {
                    name: 'Histórico de caronas. Ver caronas concluídas e comprovantes',
                })
            );

            expect(mockPush).toHaveBeenCalledWith('/historico');
        }
    );

    it('shows the driver metrics after changing perspective', async () => {
        mockCurrentUser = { ...baseUser, offersRides: true };
        await render(<ProfileScreen />);
        expect(await screen.findByText('4,75')).toBeTruthy();
        expect(screen.getByText('7')).toBeTruthy();
    });

    it('opens the metrics summary', async () => {
        await render(<ProfileScreen />);
        await fireEvent.press(
            screen.getByRole('button', { name: 'Meu resumo. Ver métricas de caronas e avaliações' })
        );
        expect(mockPush).toHaveBeenCalledWith('/painel');
    });

    it('shows a retry instead of fake zero metrics after an error', async () => {
        mockFetchMetrics.mockRejectedValueOnce(new Error('offline'));
        await render(<ProfileScreen />);
        await fireEvent.press(
            await screen.findByRole('button', { name: 'Tentar carregar métricas' })
        );
        expect(await screen.findByText('4,5')).toBeTruthy();
    });

    it('does not show the wallet card for a passenger', async () => {
        await render(<ProfileScreen />);

        expect(screen.queryByText('Carteira digital')).toBeNull();
    });

    it('shows the wallet card for a driver and opens it', async () => {
        mockCurrentUser = { ...baseUser, offersRides: true };
        await render(<ProfileScreen />);

        await fireEvent.press(
            screen.getByRole('button', {
                name: 'Carteira digital, não criada. Criar carteira no Asaas',
            })
        );

        expect(mockPush).toHaveBeenCalledWith('/carteira/nova');
    });

    it.each([
        ['in_progress', 'Em andamento'],
        ['active', 'Ativa'],
    ])('shows the %s wallet state on the card', async (status, label) => {
        mockCurrentUser = { ...baseUser, offersRides: true };
        mockFetchWallet.mockResolvedValue({ status });
        await render(<ProfileScreen />);

        expect(await screen.findByText(label)).toBeTruthy();
        expect(
            screen.getByRole('button', {
                name: `Carteira digital, ${label.toLowerCase()}. Ver carteira`,
            })
        ).toBeTruthy();
    });

    it('does not ask for the wallet of a passenger', async () => {
        await render(<ProfileScreen />);

        expect(mockFetchWallet).not.toHaveBeenCalled();
    });

    it('opens the edit profile screen', async () => {
        await render(<ProfileScreen />);

        await fireEvent.press(screen.getByRole('button', { name: 'Editar perfil' }));

        expect(mockPush).toHaveBeenCalledWith('/perfil/editar');
    });

    it('opens the change password screen', async () => {
        await render(<ProfileScreen />);

        await fireEvent.press(screen.getByRole('button', { name: 'Alterar senha' }));

        expect(mockPush).toHaveBeenCalledWith('/perfil/senha');
    });

    it('changes the appearance preference', async () => {
        await render(<ProfileScreen />);

        await fireEvent.press(screen.getByRole('radio', { name: 'Escuro' }));

        expect(mockSetPreference).toHaveBeenCalledWith('dark');
    });

    it('switches to driver mode and shows a success toast', async () => {
        mockSetOffersRides.mockResolvedValue({ ...baseUser, offersRides: true });
        await render(<ProfileScreen />);

        await fireEvent.press(screen.getByRole('radio', { name: 'Motorista' }));

        await waitFor(() =>
            expect(mockMergeUser).toHaveBeenCalledWith({
                ...baseUser,
                offersRides: true,
            })
        );
        expect(mockToastSuccess).toHaveBeenCalledWith('Você está no modo motorista.');
    });

    it('signs out', async () => {
        await render(<ProfileScreen />);

        await fireEvent.press(screen.getByRole('button', { name: 'Sair da conta' }));

        await waitFor(() => expect(mockSignOut).toHaveBeenCalledTimes(1));
        expect(mockRemoveRegisteredDevice).toHaveBeenCalledWith(baseUser.id);
        expect(mockToastSuccess).toHaveBeenCalledWith('Você saiu da sua conta.');
    });

    it('signs out even when the device cannot be unlinked without internet', async () => {
        mockRemoveRegisteredDevice.mockRejectedValue(new Error('offline'));
        await render(<ProfileScreen />);

        await fireEvent.press(screen.getByRole('button', { name: 'Sair da conta' }));

        await waitFor(() => expect(mockSignOut).toHaveBeenCalledTimes(1));
        expect(mockToastError).not.toHaveBeenCalled();
        expect(mockToastSuccess).toHaveBeenCalledWith('Você saiu da sua conta.');
    });

    it('opens the notification settings on Android', async () => {
        await render(<ProfileScreen />);

        await fireEvent.press(screen.getByRole('button', { name: 'Notificações' }));

        expect(mockPush).toHaveBeenCalledWith('/notificacoes');
    });

    it('hides the notification settings on iOS, where there is no push yet', async () => {
        Platform.OS = 'ios';
        await render(<ProfileScreen />);

        expect(screen.queryByRole('button', { name: 'Notificações' })).toBeNull();
    });

    it('asks for confirmation before deleting the account, then deletes it', async () => {
        jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
            const destructive = buttons?.find((button) => button.style === 'destructive');
            destructive?.onPress?.();
        });
        await render(<ProfileScreen />);

        await fireEvent.press(screen.getByRole('button', { name: 'Excluir conta' }));

        await waitFor(() => expect(mockDeleteAccount).toHaveBeenCalledWith({}, baseUser.id));
        expect(mockForgetSession).toHaveBeenCalledTimes(1);
        expect(mockToastSuccess).toHaveBeenCalledWith('Sua conta foi excluída.', expect.anything());
    });

    it('shows a retry option when the profile cannot be loaded', async () => {
        mockCurrentUser = null;
        mockReload.mockRejectedValue(new Error('network'));
        await render(<ProfileScreen />);

        await waitFor(() =>
            expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeTruthy()
        );
    });
});
