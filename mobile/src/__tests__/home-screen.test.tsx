import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import HomeScreen from '@/app/(tabs)/inicio';
import { toast } from '@/components/ui/toaster';
import { ApiError } from '@/lib/api-client';
import type { RideRequest } from '@/lib/ride-requests-api';
import type { Ride, RideSearchResult } from '@/lib/rides-api';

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

const mockPush = jest.fn();
const mockNavigate = jest.fn();
const mockFetchMine = jest.fn();
const mockSearch = jest.fn();
const mockFetchIncoming = jest.fn();
const mockFetchMyRides = jest.fn();
const mockCancel = jest.fn();
const mockCreateRequest = jest.fn();

let mockMode: 'passenger' | 'driver' = 'passenger';
let mockRefreshHome: (() => void) | undefined;

jest.mock('expo-notifications', () => ({
    setNotificationHandler: jest.fn(),
    addNotificationReceivedListener: () => ({ remove: jest.fn() }),
    addNotificationResponseReceivedListener: () => ({ remove: jest.fn() }),
    getPresentedNotificationsAsync: jest.fn().mockResolvedValue([]),
    dismissNotificationAsync: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('expo-router', () => ({
    router: {
        push: (...args: unknown[]) => mockPush(...args),
        navigate: (...args: unknown[]) => mockNavigate(...args),
    },
    useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}));

jest.mock('@/hooks/use-ride-request-refresh', () => ({
    useRideRequestRefresh: (_destination: string, refresh: () => void) => {
        mockRefreshHome = refresh;
        jest.requireActual('react').useEffect(() => {
            refresh();
        }, [refresh]);
    },
}));

jest.mock('@/hooks/use-mode', () => ({
    useMode: () => ({ mode: mockMode }),
}));

jest.mock('@/hooks/use-session', () => ({
    useSession: () => ({
        user: { id: 'user-1', name: 'Camila Ribeiro', avatarUrl: null },
    }),
}));

jest.mock('@/lib/api', () => ({ ...jest.requireActual('@/lib/api-client'), api: {} }));

jest.mock('@/lib/ride-requests-api', () => ({
    ...jest.requireActual('@/lib/ride-requests-api'),
    fetchMyRideRequests: (...args: unknown[]) => mockFetchMine(...args),
    fetchIncomingRideRequests: (...args: unknown[]) => mockFetchIncoming(...args),
    cancelRideRequest: (...args: unknown[]) => mockCancel(...args),
    createRideRequest: (...args: unknown[]) => mockCreateRequest(...args),
}));

jest.mock('@/lib/rides-api', () => ({
    ...jest.requireActual('@/lib/rides-api'),
    searchRides: (...args: unknown[]) => mockSearch(...args),
    fetchMyRides: (...args: unknown[]) => mockFetchMyRides(...args),
}));

jest.mock('@/components/ui/toaster', () => ({
    toast: { success: jest.fn(), error: jest.fn(), info: jest.fn() },
}));

jest.mock(
    'react-native-safe-area-context',
    () => jest.requireActual('react-native-safe-area-context/jest/mock').default
);

const minutesFromNow = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();

const GAMELEIRA = { label: 'Estação Gameleira', latitude: -19.9372, longitude: -43.9879 };
const PUC = { label: 'PUC Minas', latitude: -19.9227, longitude: -43.9925 };

const rideRequest = (
    overrides: Partial<Omit<RideRequest, 'ride'>> & {
        ride?: Partial<RideRequest['ride']>;
    } = {}
): RideRequest => {
    const { ride, ...rest } = overrides;
    return {
        id: 'req-1',
        rideId: 'ride-1',
        passengerId: 'user-1',
        status: 'pending',
        respondedAt: null,
        createdAt: minutesFromNow(-60),
        updatedAt: minutesFromNow(-60),
        payment: null,
        passenger: {
            id: 'user-1',
            name: 'Camila Ribeiro',
            university: 'PUC Minas',
            avatarUrl: null,
        },
        ...rest,
        ride: {
            id: 'ride-1',
            origin: GAMELEIRA,
            destination: PUC,
            departureAt: minutesFromNow(24 * 60),
            seats: 2,
            status: 'published',
            driver: {
                id: 'driver-1',
                name: 'Bruno Andrade',
                university: 'PUC Minas',
                avatarUrl: null,
            },
            ...ride,
        },
    };
};

const driverRide = (overrides: Partial<Ride> = {}): Ride => ({
    id: 'mine-1',
    origin: { label: 'Barreiro', latitude: -19.97, longitude: -44.01 },
    destination: { label: 'Centro', latitude: -19.92, longitude: -43.94 },
    departureAt: minutesFromNow(3 * 60),
    seats: 3,
    vehicle: { model: 'HB20', plate: 'ZZZ9Z99' },
    price: { fareCents: 501, feeCents: 99, totalCents: 600 },
    status: 'published',
    startedAt: null,
    completedAt: null,
    createdAt: minutesFromNow(-60),
    updatedAt: minutesFromNow(-60),
    ...overrides,
});

const searchResult = (): RideSearchResult => ({
    ...driverRide({ id: 'ride-search-1' }),
    driver: { id: 'driver-2', name: 'Ana Souza', university: 'UFMG', avatarUrl: null },
    originDistanceMeters: 400,
    destinationDistanceMeters: 500,
    myRequestStatus: null,
});

describe('HomeScreen', () => {
    beforeEach(() => {
        mockMode = 'passenger';
        mockRefreshHome = undefined;
        jest.clearAllMocks();
        mockFetchMine.mockResolvedValue([rideRequest()]);
        mockSearch.mockResolvedValue([searchResult()]);
        mockFetchMetrics.mockReset().mockResolvedValue(mockMetrics);
        mockFetchIncoming.mockResolvedValue([]);
        mockFetchMyRides.mockResolvedValue([]);
    });

    describe('passenger', () => {
        it('greets the passenger and shows the pending request and suggested rides', async () => {
            await render(<HomeScreen />);

            expect(await screen.findByText('Ana Souza')).toBeTruthy();
            expect(screen.getByText('Olá, Camila!')).toBeTruthy();
            expect(screen.getByText('Para onde vamos hoje?')).toBeTruthy();
            expect(screen.getByText('Aguardando resposta do motorista')).toBeTruthy();
            expect(screen.getByText('Encontre sua próxima carona')).toBeTruthy();
            expect(screen.getByText('Rotas escolhidas para você')).toBeTruthy();
        });

        it('suggests rides on the route of the latest request, today and tomorrow', async () => {
            await render(<HomeScreen />);

            await screen.findByText('Ana Souza');
            expect(mockSearch).toHaveBeenCalledTimes(2);
            expect(mockSearch).toHaveBeenCalledWith(
                {},
                expect.objectContaining({
                    originLatitude: GAMELEIRA.latitude,
                    originLongitude: GAMELEIRA.longitude,
                    destinationLatitude: PUC.latitude,
                    destinationLongitude: PUC.longitude,
                })
            );
        });

        it('explains the suggestions before the first request without searching', async () => {
            mockFetchMine.mockResolvedValue([]);
            await render(<HomeScreen />);

            expect(await screen.findByText('Suas rotas aparecem aqui')).toBeTruthy();
            expect(mockSearch).not.toHaveBeenCalled();
        });

        it('says when there is no ride on the usual routes', async () => {
            mockSearch.mockResolvedValue([]);
            await render(<HomeScreen />);

            expect(await screen.findByText('Nenhuma carona nova nas suas rotas')).toBeTruthy();
        });

        it('follows the driver live once the approved ride is about to leave', async () => {
            mockFetchMine.mockResolvedValue([
                rideRequest({
                    status: 'approved',
                    rideId: 'ride-live',
                    ride: { id: 'ride-live', departureAt: minutesFromNow(5) },
                }),
            ]);
            await render(<HomeScreen />);

            expect(await screen.findByText('Seu motorista está a caminho')).toBeTruthy();
            expect(screen.getByText('Motorista a caminho')).toBeTruthy();
            await fireEvent.press(screen.getByRole('button', { name: 'Acompanhar ao vivo' }));
            expect(mockPush).toHaveBeenCalledWith({
                pathname: '/trajeto/[id]',
                params: { id: 'ride-live' },
            });
        });

        it('shows the ride in progress on the way to the destination', async () => {
            mockFetchMine.mockResolvedValue([
                rideRequest({
                    status: 'approved',
                    ride: { status: 'in_progress', departureAt: minutesFromNow(-10) },
                }),
            ]);
            await render(<HomeScreen />);

            expect(await screen.findByText('A caminho do destino')).toBeTruthy();
            expect(screen.getByText('Em andamento')).toBeTruthy();
        });

        it('shows the next approved ride instead of the search invitation', async () => {
            mockFetchMine.mockResolvedValue([rideRequest({ status: 'approved' })]);
            await render(<HomeScreen />);

            expect(await screen.findByText('Sua próxima carona')).toBeTruthy();
            expect(screen.queryByText('Encontre sua próxima carona')).toBeNull();
            expect(screen.queryByText('Aguardando resposta do motorista')).toBeNull();
        });

        it('drops a ride cancelled because the driver did not show up', async () => {
            mockFetchMine.mockResolvedValue([
                rideRequest({
                    status: 'cancelled',
                    ride: { status: 'cancelled_no_show', departureAt: minutesFromNow(-20) },
                }),
            ]);
            await render(<HomeScreen />);

            expect(await screen.findByText('Encontre sua próxima carona')).toBeTruthy();
            expect(screen.queryByText('Seu motorista está a caminho')).toBeNull();
            expect(screen.queryByText('Aguardando resposta do motorista')).toBeNull();
            expect(screen.queryByText('Sua próxima carona')).toBeNull();
        });

        it('cancels the pending request from the home', async () => {
            mockCancel.mockResolvedValue({ ...rideRequest(), status: 'cancelled' });
            await render(<HomeScreen />);

            await fireEvent.press(
                await screen.findByRole('button', { name: 'Cancelar solicitação' })
            );
            expect(await screen.findByText('Cancelar esta solicitação?')).toBeTruthy();
            const confirmButtons = screen.getAllByRole('button', { name: 'Cancelar solicitação' });
            await fireEvent.press(confirmButtons[confirmButtons.length - 1]);

            await waitFor(() => expect(mockCancel).toHaveBeenCalledWith({}, 'req-1'));
            expect(toast.success).toHaveBeenCalledWith('Solicitação cancelada.');
            await waitFor(() =>
                expect(screen.queryByText('Aguardando resposta do motorista')).toBeNull()
            );
        });

        it('opens the tabs and the ride history from the quick access', async () => {
            await render(<HomeScreen />);

            await fireEvent.press(await screen.findByRole('button', { name: 'Buscar carona' }));
            expect(mockNavigate).toHaveBeenCalledWith('/buscar');
            await fireEvent.press(screen.getByRole('button', { name: 'Minhas viagens' }));
            expect(mockNavigate).toHaveBeenCalledWith('/corrida');
            await fireEvent.press(screen.getByRole('button', { name: 'Comprovantes' }));
            expect(mockPush).toHaveBeenCalledWith('/historico');
        });

        it('explains the refund before cancelling an approved paid request from home', async () => {
            mockFetchMine.mockResolvedValue([
                rideRequest({
                    status: 'approved',
                    payment: {
                        status: 'paid',
                        amountCents: 600,
                        expiresAt: minutesFromNow(15),
                    },
                }),
            ]);
            await render(<HomeScreen />);

            await fireEvent.press(await screen.findByRole('button', { name: 'Cancelar' }));

            expect(
                screen.getByText(
                    'O motorista será avisado e sua vaga será liberada. O valor pago será devolvido.'
                )
            ).toBeTruthy();
            expect(mockCancel).not.toHaveBeenCalled();
        });

        it('shows the error and loads again on retry', async () => {
            mockFetchMine.mockRejectedValueOnce(
                new ApiError('network', 'Sem conexão com a internet.')
            );
            await render(<HomeScreen />);

            expect(await screen.findByText('Não foi possível carregar o início')).toBeTruthy();
            await fireEvent.press(screen.getByRole('button', { name: 'Tentar novamente' }));
            expect(await screen.findByText('Ana Souza')).toBeTruthy();
        });
    });

    describe('driver', () => {
        beforeEach(() => {
            mockMode = 'driver';
        });

        it('refreshes metrics with the home event callback and keeps rides after a metrics failure', async () => {
            mockFetchMyRides.mockResolvedValue([driverRide()]);
            await render(<HomeScreen />);
            expect(await screen.findByText('R$ 17,00')).toBeTruthy();
            expect(mockFetchMetrics).toHaveBeenCalledTimes(1);

            mockFetchMetrics.mockResolvedValueOnce({
                ...mockMetrics,
                driver: {
                    ...mockMetrics.driver,
                    monthlyEarningsCents: 2300,
                    passengersTransported: 14,
                },
            });
            await act(async () => mockRefreshHome?.());
            expect(await screen.findByText('R$ 23,00')).toBeTruthy();
            expect(screen.getByText('14')).toBeTruthy();
            expect(screen.getByText('HB20 · ZZZ9Z99')).toBeTruthy();

            mockFetchMetrics.mockRejectedValueOnce(new Error('offline'));
            await act(async () => mockRefreshHome?.());
            expect(
                await screen.findByRole('button', { name: 'Tentar carregar métricas' })
            ).toBeTruthy();
            expect(screen.getByText('HB20 · ZZZ9Z99')).toBeTruthy();
            expect(mockFetchMetrics).toHaveBeenCalledTimes(3);
        });

        it('shows the next ride, the pending requests, the metrics and the rides', async () => {
            mockFetchIncoming.mockResolvedValue([
                rideRequest(),
                rideRequest({
                    id: 'done-1',
                    status: 'approved',
                    ride: { status: 'completed' },
                }),
                rideRequest({
                    id: 'done-2',
                    status: 'approved',
                    ride: { status: 'completed' },
                }),
            ]);
            mockFetchMyRides.mockResolvedValue([driverRide()]);
            await render(<HomeScreen />);

            expect(await screen.findByText('Sua próxima saída está quase completa')).toBeTruthy();
            expect(screen.getByText('Pronto para dirigir?')).toBeTruthy();
            expect(screen.getByText('1 pedido aguardando')).toBeTruthy();
            expect(screen.getByText('Arrecadado neste mês')).toBeTruthy();
            expect(await screen.findByText('R$ 17,00')).toBeTruthy();
            expect(screen.getByText('Passageiros transportados')).toBeTruthy();
            expect(screen.getByText('12')).toBeTruthy();
            expect(screen.getByText('Aguardando início')).toBeTruthy();
            expect(screen.getByText('HB20 · ZZZ9Z99')).toBeTruthy();

            await fireEvent.press(screen.getByRole('button', { name: 'Ver solicitações' }));
            expect(mockNavigate).toHaveBeenCalledWith('/solicitacoes');
            await fireEvent.press(screen.getByRole('link', { name: 'Ver todas as caronas' }));
            expect(mockNavigate).toHaveBeenCalledWith('/publicar');
        });

        it('keeps the rides visible when the metrics fail and retries them separately', async () => {
            mockFetchMetrics.mockRejectedValueOnce(new Error('offline'));
            mockFetchMyRides.mockResolvedValue([driverRide()]);
            await render(<HomeScreen />);
            expect(await screen.findByText('HB20 · ZZZ9Z99')).toBeTruthy();
            await fireEvent.press(
                await screen.findByRole('button', { name: 'Tentar carregar métricas' })
            );
            expect(await screen.findByText('R$ 17,00')).toBeTruthy();
        });

        it('opens the live route of the ride in progress', async () => {
            mockFetchMyRides.mockResolvedValue([
                driverRide({ id: 'running', status: 'in_progress' }),
            ]);
            await render(<HomeScreen />);

            expect(await screen.findByText('Corrida em andamento')).toBeTruthy();
            await fireEvent.press(screen.getByRole('button', { name: 'Abrir trajeto' }));
            expect(mockPush).toHaveBeenCalledWith({
                pathname: '/trajeto/[id]',
                params: { id: 'running' },
            });
        });

        it('invites the driver to offer a ride when nothing is published', async () => {
            await render(<HomeScreen />);

            expect(await screen.findByText('Nenhuma saída publicada')).toBeTruthy();
            expect(screen.getByText('Nenhuma carona publicada')).toBeTruthy();
            await fireEvent.press(screen.getByRole('button', { name: 'Oferecer carona' }));
            expect(mockNavigate).toHaveBeenCalledWith('/publicar');
        });
    });
});
