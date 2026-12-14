import TrackingScreen from '@/app/(tabs)/trajeto/[id]';
import type { LocationSharingState } from '@/hooks/use-location-sharing';
import type { RideTracking } from '@/lib/tracking-api';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

const mockFetchTracking = jest.fn();
const mockStartRide = jest.fn();
const mockCompleteRide = jest.fn();
const mockRetry = jest.fn();
const mockRefresh = jest.fn();
let mockOnLocation: ((location: unknown) => void) | null = null;
let mockFollowedRideId: string | null = 'ride-1';
let mockSharing: LocationSharingState = { phase: 'off' };

jest.mock('expo-router', () => ({
    router: { back: jest.fn(), push: jest.fn() },
    useLocalSearchParams: () => ({ id: 'ride-1' }),
}));

jest.mock('@/lib/api', () => ({ ...jest.requireActual('@/lib/api-client'), api: {} }));

jest.mock('@/lib/tracking-api', () => ({
    ...jest.requireActual('@/lib/tracking-api'),
    fetchRideTracking: (...args: unknown[]) => mockFetchTracking(...args),
}));

jest.mock('@/lib/rides-api', () => ({
    ...jest.requireActual('@/lib/rides-api'),
    startRide: (...args: unknown[]) => mockStartRide(...args),
    completeRide: (...args: unknown[]) => mockCompleteRide(...args),
}));

jest.mock('@/hooks/use-driver-tracking', () => ({
    useDriverTracking: () => ({
        rideId: mockFollowedRideId,
        state: mockSharing,
        retry: mockRetry,
        refresh: mockRefresh,
    }),
}));

jest.mock('@/lib/ride-realtime', () => ({
    subscribeToRideLocations: (
        _connection: unknown,
        _channel: string,
        _event: string,
        onLocation: (location: unknown) => void
    ) => {
        mockOnLocation = onLocation;
        return () => {
            mockOnLocation = null;
        };
    },
}));

jest.mock('@/components/ui/toaster', () => ({
    toast: { success: jest.fn(), error: jest.fn() },
}));

jest.mock(
    'react-native-safe-area-context',
    () => jest.requireActual('react-native-safe-area-context/jest/mock').default
);

const minutesFromNow = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();

const tracking = (overrides: Partial<RideTracking> = {}): RideTracking => ({
    rideId: 'ride-1',
    viewerRole: 'driver',
    status: 'published',
    origin: { label: 'Estação Gameleira', latitude: -19.93, longitude: -43.98 },
    destination: { label: 'PUC Minas', latitude: -19.92, longitude: -43.99 },
    departureAt: minutesFromNow(5),
    startedAt: null,
    completedAt: null,
    sharing: true,
    sharingStartsAt: minutesFromNow(-5),
    channel: 'ride-tracking:abc',
    event: 'location',
    realtime: null,
    plannedRoute: null,
    rideRoute: null,
    tripDistanceMeters: null,
    driver: { name: 'Bruno Andrade', avatarUrl: null },
    vehicle: { model: 'Chevrolet Onix 2022', plate: 'RNU4E19' },
    lastLocation: null,
    path: [],
    ...overrides,
});

const ride = (status: string) => ({
    id: 'ride-1',
    status,
    startedAt: status === 'published' ? null : minutesFromNow(0),
    completedAt: status === 'completed' ? minutesFromNow(0) : null,
});

const here = () => ({
    latitude: -19.95,
    longitude: -43.97,
    accuracyMeters: 8,
    recordedAt: new Date().toISOString(),
});

const route = (
    target: 'pickup' | 'destination',
    distanceMeters: number,
    durationSeconds: number
) => ({
    target,
    path: [
        { latitude: -19.95, longitude: -43.97 },
        { latitude: -19.93, longitude: -43.98 },
    ],
    distanceMeters,
    durationSeconds,
});

describe('tracking screen', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockSharing = { phase: 'off' };
        mockFollowedRideId = 'ride-1';
    });

    it('shows the live tracking title and the route of the ride', async () => {
        mockFetchTracking.mockResolvedValue(tracking());
        await render(<TrackingScreen />);

        expect(await screen.findByText('Acompanhamento ao vivo')).toBeTruthy();
        expect(screen.getByText('Estação Gameleira')).toBeTruthy();
        expect(screen.getByText('PUC Minas')).toBeTruthy();
    });

    it('tells the passenger how long until the driver reaches the pickup', async () => {
        mockFetchTracking.mockResolvedValue(
            tracking({
                viewerRole: 'passenger',
                lastLocation: here(),
                plannedRoute: route('pickup', 1100, 470),
            })
        );
        await render(<TrackingScreen />);

        expect(await screen.findByText('A 8 min do ponto de embarque')).toBeTruthy();
        expect(screen.getByText('Bruno Andrade')).toBeTruthy();
        expect(screen.getByText('Chevrolet Onix 2022 · RNU4E19')).toBeTruthy();
        expect(screen.queryByText('Progresso do trajeto')).toBeNull();
        expect(screen.queryByRole('button', { name: /Ligar/ })).toBeNull();
    });

    it('shows the trip progress once the ride is underway', async () => {
        mockFetchTracking.mockResolvedValue(
            tracking({
                viewerRole: 'passenger',
                status: 'in_progress',
                lastLocation: here(),
                plannedRoute: route('destination', 5000, 600),
                tripDistanceMeters: 10000,
            })
        );
        await render(<TrackingScreen />);

        expect(await screen.findByText('A 10 min do destino')).toBeTruthy();
        expect(screen.getByText('Progresso do trajeto')).toBeTruthy();
        expect(screen.getByText('50%')).toBeTruthy();
    });

    it('waits for the driver before the first position arrives', async () => {
        mockFetchTracking.mockResolvedValue(tracking({ viewerRole: 'passenger' }));
        await render(<TrackingScreen />);

        expect(await screen.findByText('Aguardando o motorista')).toBeTruthy();
    });

    it('moves the passenger map as soon as a new position arrives', async () => {
        mockFetchTracking.mockResolvedValue(
            tracking({
                viewerRole: 'passenger',
                status: 'in_progress',
                realtime: { url: 'https://project.supabase.co', key: 'sb_publishable_test' },
                plannedRoute: route('destination', 5000, 600),
            })
        );
        await render(<TrackingScreen />);
        expect(await screen.findByText('Aguardando o motorista')).toBeTruthy();

        await act(async () => mockOnLocation?.(here()));

        expect(await screen.findByText('A 10 min do destino')).toBeTruthy();
    });

    it('shows the driver where the route goes and lets them start', async () => {
        mockSharing = {
            phase: 'sharing',
            lastSentAt: Date.now(),
            failing: false,
            background: true,
        };
        mockFetchTracking.mockResolvedValue(
            tracking({ lastLocation: here(), plannedRoute: route('pickup', 1100, 190) })
        );
        mockStartRide.mockResolvedValue(ride('in_progress'));
        await render(<TrackingScreen />);

        expect(await screen.findByText('até o embarque: 1,1 km, 3 min')).toBeTruthy();
        await fireEvent.press(screen.getByRole('button', { name: 'Iniciar corrida' }));
        const start = screen.getAllByRole('button', { name: 'Iniciar corrida' });
        await fireEvent.press(start[start.length - 1]);

        expect(mockStartRide).toHaveBeenCalledWith(expect.anything(), 'ride-1');
        expect(await screen.findByRole('button', { name: 'Concluir corrida' })).toBeTruthy();
        expect(mockRefresh).toHaveBeenCalled();
    });

    it('completes the ride and thanks the driver', async () => {
        mockFetchTracking.mockResolvedValue(
            tracking({ status: 'in_progress', lastLocation: here() })
        );
        mockCompleteRide.mockResolvedValue(ride('completed'));
        await render(<TrackingScreen />);

        await fireEvent.press(await screen.findByRole('button', { name: 'Concluir corrida' }));
        const complete = screen.getAllByRole('button', { name: 'Concluir corrida' });
        await fireEvent.press(complete[complete.length - 1]);

        expect(await screen.findByText('Corrida concluída. Obrigado por dirigir!')).toBeTruthy();
        expect(screen.getByText('Corrida concluída')).toBeTruthy();
    });

    it('asks the driver again for the location permission', async () => {
        mockSharing = { phase: 'denied' };
        mockFetchTracking.mockResolvedValue(tracking());
        await render(<TrackingScreen />);

        await fireEvent.press(await screen.findByRole('button', { name: 'Permitir localização' }));

        expect(mockRetry).toHaveBeenCalled();
    });

    it('warns the driver only when the sending has a problem', async () => {
        mockSharing = { phase: 'sharing', lastSentAt: null, failing: true, background: true };
        mockFetchTracking.mockResolvedValue(tracking());
        await render(<TrackingScreen />);

        expect(
            await screen.findByText('Sem conexão. Tentando enviar sua posição de novo.')
        ).toBeTruthy();
        expect(screen.queryByText(/Última posição/)).toBeNull();
    });

    it('asks the app to look again when it is not following this ride yet', async () => {
        mockFollowedRideId = null;
        mockFetchTracking.mockResolvedValue(tracking());
        await render(<TrackingScreen />);

        await screen.findByText('Acompanhamento ao vivo');
        expect(mockRefresh).toHaveBeenCalled();
    });

    it('offers to try again when the tracking cannot be loaded', async () => {
        mockFetchTracking.mockRejectedValueOnce(new Error('offline'));
        mockFetchTracking.mockResolvedValueOnce(tracking());
        await render(<TrackingScreen />);

        await fireEvent.press(await screen.findByRole('button', { name: 'Tentar novamente' }));

        expect(await screen.findByRole('button', { name: 'Iniciar corrida' })).toBeTruthy();
    });
});
