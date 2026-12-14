import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AppState, Platform, type AppStateStatus } from 'react-native';

import TripsScreen from '@/app/(tabs)/corrida';
import { toast } from '@/components/ui/toaster';
import { ApiError } from '@/lib/api-client';
import type { RideRequest } from '@/lib/ride-requests-api';

const mockFetchMine = jest.fn();
const mockCancel = jest.fn();
const mockGivenRatings = jest.fn();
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
    useSession: () => ({ user: { id: 'pass-1' } }),
}));

jest.mock('expo-router', () => ({
    useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}));

jest.mock('@/lib/api', () => ({ ...jest.requireActual('@/lib/api-client'), api: {} }));

jest.mock('@/lib/ratings-api', () => ({
    ...jest.requireActual('@/lib/ratings-api'),
    fetchGivenRatings: (...args: unknown[]) => mockGivenRatings(...args),
}));

jest.mock('@/lib/ride-requests-api', () => ({
    ...jest.requireActual('@/lib/ride-requests-api'),
    fetchMyRideRequests: (...args: unknown[]) => mockFetchMine(...args),
    cancelRideRequest: (...args: unknown[]) => mockCancel(...args),
}));

jest.mock('@/components/ui/toaster', () => ({
    toast: { success: jest.fn(), error: jest.fn() },
}));

jest.mock(
    'react-native-safe-area-context',
    () => jest.requireActual('react-native-safe-area-context/jest/mock').default
);

const departureAt = new Date(2026, 9, 21, 7, 20).toISOString();

const request = (
    status: RideRequest['status'] = 'pending',
    rideStatus: RideRequest['ride']['status'] = 'published'
): RideRequest => ({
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
        status: rideStatus,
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

describe('my requests screen', () => {
    const appStateListeners = new Set<(state: AppStateStatus) => void>();

    beforeEach(() => {
        jest.replaceProperty(Platform, 'OS', 'android');
        appStateListeners.clear();
        jest.spyOn(AppState, 'addEventListener').mockImplementation((event, listener) => {
            if (event === 'change') appStateListeners.add(listener);
            return { remove: () => appStateListeners.delete(listener) };
        });
        mockFetchMine.mockReset();
        mockCancel.mockReset();
        mockGivenRatings.mockReset();
        mockGivenRatings.mockResolvedValue([]);
        mockAddNotificationReceivedListener.mockClear();
        mockAddNotificationResponseReceivedListener.mockClear();
        jest.mocked(toast.success).mockReset();
        jest.mocked(toast.error).mockReset();
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('refreshes a pending request after returning from the background', async () => {
        mockFetchMine.mockResolvedValueOnce([request()]).mockResolvedValue([request('rejected')]);
        await render(<TripsScreen />);
        expect(await screen.findByText('Pendente')).toBeTruthy();

        await act(async () => {
            appStateListeners.forEach((listener) => listener('background'));
            appStateListeners.forEach((listener) => listener('active'));
        });

        expect(await screen.findByText('Recusada')).toBeTruthy();
        expect(screen.queryByText('Pendente')).toBeNull();
    });

    it.each(['response', 'error'])(
        'ignores a late %s after a more recent refresh',
        async (kind) => {
            let finishOlder = () => {};
            mockFetchMine
                .mockImplementationOnce(
                    () =>
                        new Promise<RideRequest[]>((resolve, reject) => {
                            finishOlder = () =>
                                kind === 'response'
                                    ? resolve([request()])
                                    : reject(new ApiError('network', 'offline'));
                        })
                )
                .mockResolvedValue([request('rejected')]);
            await render(<TripsScreen />);
            await waitFor(() => expect(mockFetchMine).toHaveBeenCalledTimes(1));

            await act(async () => {
                appStateListeners.forEach((listener) => listener('background'));
                appStateListeners.forEach((listener) => listener('active'));
            });
            expect(await screen.findByText('Recusada')).toBeTruthy();

            await act(async () => finishOlder());

            expect(screen.getByText('Recusada')).toBeTruthy();
            expect(screen.queryByText('Pendente')).toBeNull();
        }
    );

    it('refreshes when a notification is tapped while trips is already focused', async () => {
        mockFetchMine.mockResolvedValueOnce([request()]).mockResolvedValue([request('approved')]);
        await render(<TripsScreen />);
        expect(await screen.findByText('Pendente')).toBeTruthy();

        await act(async () => {
            mockAddNotificationResponseReceivedListener.mock.calls.forEach(([listener]) => {
                (listener as (response: unknown) => void)({
                    notification: {
                        request: {
                            content: {
                                data: {
                                    type: 'approved',
                                    recipientId: 'pass-1',
                                    requestId: 'req-1',
                                },
                            },
                        },
                    },
                });
            });
        });

        expect(await screen.findByText('Aprovada')).toBeTruthy();
    });

    it('shows an empty state when the passenger has no requests', async () => {
        mockFetchMine.mockResolvedValue([]);
        await render(<TripsScreen />);

        expect(await screen.findByText('Nenhuma solicitação ainda')).toBeTruthy();
    });

    it('offers to try again after a failure', async () => {
        mockFetchMine
            .mockRejectedValueOnce(new ApiError('network', 'offline'))
            .mockResolvedValueOnce([request()]);
        await render(<TripsScreen />);

        expect(await screen.findByText('Não foi possível carregar suas solicitações')).toBeTruthy();
        await fireEvent.press(screen.getByRole('button', { name: 'Tentar novamente' }));

        expect(await screen.findByText('Bruno Andrade')).toBeTruthy();
    });

    it('cancels a pending request after confirmation', async () => {
        mockFetchMine.mockResolvedValue([request()]);
        mockCancel.mockResolvedValue(request('cancelled'));
        await render(<TripsScreen />);

        await fireEvent.press(await screen.findByRole('button', { name: 'Cancelar' }));
        expect(screen.getByText('Cancelar esta solicitação?')).toBeTruthy();
        expect(mockCancel).not.toHaveBeenCalled();

        await fireEvent.press(screen.getByRole('button', { name: 'Cancelar solicitação' }));

        await waitFor(() => expect(mockCancel).toHaveBeenCalledWith({}, 'req-1'));
        expect(toast.success).toHaveBeenCalledWith('Solicitação cancelada.');
        expect(await screen.findByText('Cancelada')).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Cancelar' })).toBeNull();
    });

    it('allows cancel for approved published rides and hides it after the ride starts', async () => {
        mockFetchMine.mockResolvedValue([request('approved', 'published')]);
        await render(<TripsScreen />);

        expect(await screen.findByRole('button', { name: 'Cancelar' })).toBeTruthy();

        mockFetchMine.mockResolvedValue([request('approved', 'in_progress')]);
        await render(<TripsScreen />);

        expect(await screen.findByText('Em andamento')).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Cancelar' })).toBeNull();
    });

    it.each([
        ['pending', null, 'O motorista será avisado e você perderá o lugar na fila dessa carona.'],
        [
            'approved',
            null,
            'O motorista será avisado e sua vaga será liberada. Se você já pagou, o valor será devolvido.',
        ],
        [
            'approved',
            'pending',
            'O motorista será avisado e sua vaga será liberada. Se você já pagou, o valor será devolvido.',
        ],
        [
            'approved',
            'paid',
            'O motorista será avisado e sua vaga será liberada. O valor pago será devolvido.',
        ],
    ] as const)(
        'explains cancelling a %s request with payment %s',
        async (status, paymentStatus, message) => {
            const selected = request(status);
            if (paymentStatus) {
                selected.payment = {
                    status: paymentStatus,
                    amountCents: 600,
                    expiresAt: departureAt,
                };
            }
            mockFetchMine.mockResolvedValue([selected]);
            await render(<TripsScreen />);

            await fireEvent.press(await screen.findByRole('button', { name: 'Cancelar' }));

            expect(screen.getByText(message)).toBeTruthy();
            expect(mockCancel).not.toHaveBeenCalled();
        }
    );

    it('shows the rating already sent as rated and drops the rate button', async () => {
        const completed = request('approved', 'completed');
        mockFetchMine.mockResolvedValue([completed]);
        await render(<TripsScreen />);
        expect(await screen.findByText('Avaliar motorista')).toBeTruthy();
        expect(screen.queryByText('Avaliada')).toBeNull();
        await act(async () => {
            appStateListeners.forEach((listener) => listener('background'));
        });

        mockGivenRatings.mockResolvedValue([
            {
                id: 'rating-1',
                rideId: 'ride-1',
                rateeId: 'driver-1',
                score: 4,
                comment: 'Chegou na hora',
                createdAt: departureAt,
            },
        ]);
        await act(async () => {
            appStateListeners.forEach((listener) => listener('active'));
        });

        expect(await screen.findByText('Avaliada')).toBeTruthy();
        expect(screen.getByText('Chegou na hora')).toBeTruthy();
        expect(screen.getByLabelText('Sua nota: 4')).toBeTruthy();
        expect(screen.queryByText('Avaliar motorista')).toBeNull();
        expect(screen.queryByText('Concluída')).toBeNull();
    });
});
