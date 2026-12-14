import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AppState, Platform, type AppStateStatus } from 'react-native';

import RequestsScreen from '@/app/(tabs)/solicitacoes';
import { toast } from '@/components/ui/toaster';
import { ApiError } from '@/lib/api-client';
import type { RideRequest } from '@/lib/ride-requests-api';

const mockPush = jest.fn();
const mockFetchIncoming = jest.fn();
const mockFetchPending = jest.fn();
const mockApprove = jest.fn();
const mockReject = jest.fn();
const mockAddNotificationReceivedListener = jest.fn((_listener: unknown) => ({
    remove: jest.fn(),
}));
const mockAddNotificationResponseReceivedListener = jest.fn((_listener: unknown) => ({
    remove: jest.fn(),
}));

jest.mock('expo-notifications', () => ({
    addNotificationReceivedListener: (listener: unknown) =>
        mockAddNotificationReceivedListener(listener),
    addNotificationResponseReceivedListener: (listener: unknown) =>
        mockAddNotificationResponseReceivedListener(listener),
}));

jest.mock('@/hooks/use-session', () => ({
    useSession: () => ({ user: { id: 'driver-1' } }),
}));

jest.mock('expo-router', () => ({
    router: { push: (...args: unknown[]) => mockPush(...args) },
    useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}));

jest.mock('@/lib/api', () => ({ ...jest.requireActual('@/lib/api-client'), api: {} }));

jest.mock('@/lib/ratings-api', () => ({
    ...jest.requireActual('@/lib/ratings-api'),
    fetchPendingRatings: (...args: unknown[]) => mockFetchPending(...args),
}));

jest.mock('@/lib/ride-requests-api', () => ({
    ...jest.requireActual('@/lib/ride-requests-api'),
    fetchIncomingRideRequests: (...args: unknown[]) => mockFetchIncoming(...args),
    approveRideRequest: (...args: unknown[]) => mockApprove(...args),
    rejectRideRequest: (...args: unknown[]) => mockReject(...args),
}));

jest.mock('@/components/ui/toaster', () => ({
    toast: { success: jest.fn(), error: jest.fn() },
}));

jest.mock(
    'react-native-safe-area-context',
    () => jest.requireActual('react-native-safe-area-context/jest/mock').default
);

const departureAt = new Date(2026, 9, 21, 7, 20).toISOString();

const request = (status: RideRequest['status'] = 'pending'): RideRequest => ({
    id: 'req-1',
    rideId: 'ride-1',
    passengerId: 'pass-1',
    status,
    respondedAt: null,
    createdAt: departureAt,
    updatedAt: departureAt,
    ride: {
        id: 'ride-1',
        origin: { label: 'Estação Gameleira', latitude: -19.9372, longitude: -43.9879 },
        destination: { label: 'PUC Minas', latitude: -19.9227, longitude: -43.9925 },
        departureAt,
        seats: 2,
        status: 'published',
        driver: {
            id: 'driver-1',
            name: 'Bruno Andrade',
            university: 'PUC Minas',
            avatarUrl: null,
        },
    },
    passenger: {
        id: 'pass-1',
        name: 'Camila Ribeiro',
        university: 'PUC Minas',
        avatarUrl: null,
    },
    payment: null,
});

describe('incoming requests screen', () => {
    const appStateListeners = new Set<(state: AppStateStatus) => void>();

    beforeEach(() => {
        jest.replaceProperty(Platform, 'OS', 'android');
        appStateListeners.clear();
        jest.spyOn(AppState, 'addEventListener').mockImplementation((event, listener) => {
            if (event === 'change') appStateListeners.add(listener);
            return { remove: () => appStateListeners.delete(listener) };
        });
        mockPush.mockReset();
        mockFetchIncoming.mockReset();
        mockFetchPending.mockReset();
        mockFetchPending.mockResolvedValue([]);
        mockApprove.mockReset();
        mockReject.mockReset();
        mockAddNotificationReceivedListener.mockClear();
        mockAddNotificationResponseReceivedListener.mockClear();
        jest.mocked(toast.success).mockReset();
        jest.mocked(toast.error).mockReset();
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('refreshes incoming requests after returning from the background', async () => {
        mockFetchIncoming.mockResolvedValueOnce([]).mockResolvedValue([request()]);
        await render(<RequestsScreen />);
        expect(await screen.findByText('Nenhum pedido por enquanto')).toBeTruthy();

        await act(async () => {
            appStateListeners.forEach((listener) => listener('background'));
            appStateListeners.forEach((listener) => listener('active'));
        });

        expect(await screen.findByText('Camila Ribeiro')).toBeTruthy();
    });

    it.each(['response', 'error'])(
        'ignores a late %s after a more recent refresh',
        async (kind) => {
            let finishOlder = () => {};
            mockFetchIncoming
                .mockImplementationOnce(
                    () =>
                        new Promise<RideRequest[]>((resolve, reject) => {
                            finishOlder = () =>
                                kind === 'response'
                                    ? resolve([])
                                    : reject(new ApiError('network', 'offline'));
                        })
                )
                .mockResolvedValue([request()]);
            await render(<RequestsScreen />);
            await waitFor(() => expect(mockFetchIncoming).toHaveBeenCalledTimes(1));

            await act(async () => {
                appStateListeners.forEach((listener) => listener('background'));
                appStateListeners.forEach((listener) => listener('active'));
            });
            expect(await screen.findByText('Camila Ribeiro')).toBeTruthy();

            await act(async () => finishOlder());

            expect(screen.getByText('Camila Ribeiro')).toBeTruthy();
        }
    );

    it('refreshes when a notification is tapped while requests is already focused', async () => {
        mockFetchIncoming.mockResolvedValueOnce([]).mockResolvedValue([request()]);
        await render(<RequestsScreen />);
        expect(await screen.findByText('Nenhum pedido por enquanto')).toBeTruthy();

        await act(async () => {
            mockAddNotificationResponseReceivedListener.mock.calls.forEach(([listener]) => {
                (listener as (response: unknown) => void)({
                    notification: {
                        request: {
                            content: {
                                data: {
                                    type: 'requested',
                                    recipientId: 'driver-1',
                                    requestId: 'req-1',
                                },
                            },
                        },
                    },
                });
            });
        });

        expect(await screen.findByText('Camila Ribeiro')).toBeTruthy();
    });

    it('shows an empty state when there are no requests', async () => {
        mockFetchIncoming.mockResolvedValue([]);
        await render(<RequestsScreen />);

        expect(await screen.findByText('Nenhum pedido por enquanto')).toBeTruthy();
    });

    it.each(['received', 'tapped'])(
        'refreshes a cancelled request when its notification is %s',
        async (event) => {
            mockFetchIncoming
                .mockResolvedValueOnce([request()])
                .mockResolvedValue([request('cancelled')]);
            await render(<RequestsScreen />);
            expect(await screen.findByText('Pendente')).toBeTruthy();

            const notification = {
                request: {
                    content: {
                        data: {
                            type: 'request_cancelled',
                            recipientId: 'driver-1',
                            requestId: 'req-1',
                        },
                    },
                },
            };
            await act(async () => {
                const listeners =
                    event === 'received'
                        ? mockAddNotificationReceivedListener
                        : mockAddNotificationResponseReceivedListener;
                listeners.mock.calls.forEach(([listener]) => {
                    (listener as (value: unknown) => void)(
                        event === 'received' ? notification : { notification }
                    );
                });
            });

            expect(await screen.findByText('Cancelada')).toBeTruthy();
            expect(screen.queryByRole('button', { name: 'Aprovar vaga' })).toBeNull();
        }
    );

    it('offers to try again after a failure', async () => {
        mockFetchIncoming
            .mockRejectedValueOnce(new ApiError('network', 'offline'))
            .mockResolvedValueOnce([request()]);
        await render(<RequestsScreen />);

        expect(await screen.findByText('Não foi possível carregar os pedidos')).toBeTruthy();
        await fireEvent.press(screen.getByRole('button', { name: 'Tentar novamente' }));

        expect(await screen.findByText('Camila Ribeiro')).toBeTruthy();
        expect(mockFetchIncoming).toHaveBeenCalledTimes(2);
    });

    it('approves a pending request', async () => {
        mockFetchIncoming.mockResolvedValue([request()]);
        mockApprove.mockResolvedValue(request('approved'));
        await render(<RequestsScreen />);

        await fireEvent.press(await screen.findByRole('button', { name: 'Aprovar vaga' }));

        await waitFor(() => expect(mockApprove).toHaveBeenCalledWith({}, 'req-1'));
        expect(toast.success).toHaveBeenCalledWith('Vaga aprovada.');
        expect(await screen.findByText('Aprovada')).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Aprovar vaga' })).toBeNull();
    });

    it('explains a failed PIX charge with the API message and keeps the request pending', async () => {
        const message =
            'Não foi possível gerar o QR code PIX agora. Tente aprovar novamente em instantes.';
        mockFetchIncoming.mockResolvedValue([request()]);
        mockApprove.mockRejectedValue(
            new ApiError('http', 'HTTP 502', { status: 502, serverMessage: message })
        );
        await render(<RequestsScreen />);

        await fireEvent.press(await screen.findByRole('button', { name: 'Aprovar vaga' }));

        await waitFor(() =>
            expect(toast.error).toHaveBeenCalledWith('Não foi possível aprovar.', {
                description: message,
            })
        );
        expect(screen.getByRole('button', { name: 'Aprovar vaga' })).toBeTruthy();
    });

    it('rejects only after the destructive confirmation', async () => {
        mockFetchIncoming.mockResolvedValue([request()]);
        mockReject.mockResolvedValue(request('rejected'));
        await render(<RequestsScreen />);

        await fireEvent.press(await screen.findByRole('button', { name: 'Recusar' }));
        expect(screen.getByText('Recusar esta solicitação?')).toBeTruthy();
        expect(
            screen.getByText(
                'Quem pediu a vaga será avisado e poderá procurar outra opção de trajeto.'
            )
        ).toBeTruthy();
        expect(mockReject).not.toHaveBeenCalled();

        await fireEvent.press(screen.getByRole('button', { name: 'Recusar solicitação' }));

        await waitFor(() => expect(mockReject).toHaveBeenCalledWith({}, 'req-1'));
        expect(toast.success).toHaveBeenCalledWith('Solicitação recusada.');
        expect(await screen.findByText('Recusada')).toBeTruthy();
    });

    it('opens the public passenger profile from the passenger area', async () => {
        mockFetchIncoming.mockResolvedValue([request()]);
        await render(<RequestsScreen />);

        await fireEvent.press(
            await screen.findByRole('button', { name: 'Ver perfil de Camila Ribeiro' })
        );

        expect(mockPush).toHaveBeenCalledWith({
            pathname: '/passageiro/[id]',
            params: {
                id: 'pass-1',
                name: 'Camila Ribeiro',
                university: 'PUC Minas',
                ridesCount: '0',
            },
        });
    });

    it('lets the driver open the pending ratings of finished rides', async () => {
        mockFetchIncoming.mockResolvedValue([]);
        mockFetchPending.mockResolvedValue([
            {
                rideId: 'ride-9',
                origin: { label: 'Estação Gameleira', latitude: 0, longitude: 0 },
                destination: { label: 'PUC Minas', latitude: 0, longitude: 0 },
                departureAt,
                completedAt: null,
                targets: [
                    {
                        user: { id: 'p1', name: 'Duda Vieira', university: 'PUC', avatarUrl: null },
                        role: 'passenger',
                        rating: null,
                    },
                ],
            },
            {
                rideId: 'ride-10',
                origin: { label: 'Outra', latitude: 0, longitude: 0 },
                destination: { label: 'Rota', latitude: 0, longitude: 0 },
                departureAt,
                completedAt: null,
                targets: [
                    {
                        user: {
                            id: 'd1',
                            name: 'Outro Motorista',
                            university: 'PUC',
                            avatarUrl: null,
                        },
                        role: 'driver',
                        rating: null,
                    },
                ],
            },
        ]);
        await render(<RequestsScreen />);

        expect(await screen.findByText('Avaliações pendentes')).toBeTruthy();
        expect(screen.getByText('Uma corrida espera sua avaliação')).toBeTruthy();
        expect(screen.queryByText('Avaliação pendente: Outro Motorista')).toBeNull();
        await fireEvent.press(screen.getByText('Avaliar passageiros'));
        expect(mockPush).toHaveBeenCalledWith({
            pathname: '/avaliar/[id]',
            params: { id: 'ride-9' },
        });

        mockPush.mockClear();
        await fireEvent.press(screen.getByText('Avaliar passageiro'));

        expect(mockPush).toHaveBeenCalledWith({
            pathname: '/avaliar/[id]',
            params: { id: 'ride-9' },
        });
    });
});
