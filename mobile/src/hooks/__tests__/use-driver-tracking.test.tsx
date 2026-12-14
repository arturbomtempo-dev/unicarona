import { render, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';

import type { Ride } from '@/lib/rides-api';

import { DriverTrackingProvider, followedRide, useDriverTracking } from '../use-driver-tracking';

const mockFetchMyRides = jest.fn();
const mockUseLocationSharing = jest.fn();
let mockUser: { id: string; offersRides: boolean } | null = { id: 'driver-1', offersRides: true };

jest.mock('@/lib/api', () => ({ ...jest.requireActual('@/lib/api-client'), api: {} }));
jest.mock('@/lib/rides-api', () => ({
    ...jest.requireActual('@/lib/rides-api'),
    fetchMyRides: (...args: unknown[]) => mockFetchMyRides(...args),
}));
jest.mock('@/hooks/use-session', () => ({
    useSession: () => ({ status: mockUser ? 'signed-in' : 'signed-out', user: mockUser }),
}));
jest.mock('@/hooks/use-location-sharing', () => ({
    useLocationSharing: (rideId: string | null, enabled: boolean) => {
        mockUseLocationSharing(rideId, enabled);
        return { state: { phase: enabled ? 'starting' : 'off' }, retry: jest.fn() };
    },
}));

const NOW = Date.now();
const ride = (id: string, minutesToDeparture: number, status: Ride['status'] = 'published') =>
    ({
        id,
        status,
        departureAt: new Date(NOW + minutesToDeparture * 60_000).toISOString(),
    }) as Ride;

function FollowedRide() {
    const { rideId } = useDriverTracking();
    return <Text>{rideId ?? 'nenhuma'}</Text>;
}

describe('followedRide', () => {
    it('follows the ride in progress first', () => {
        expect(followedRide([ride('soon', 5), ride('running', -20, 'in_progress')], NOW)?.id).toBe(
            'running'
        );
    });

    it('follows the earliest ride inside the 10 minute window', () => {
        expect(followedRide([ride('later', 8), ride('sooner', 2)], NOW)?.id).toBe('sooner');
    });

    it('ignores rides outside the window or not started 15 minutes after departure', () => {
        expect(followedRide([ride('tomorrow', 24 * 60), ride('forgotten', -16)], NOW)).toBe(null);
    });
});

describe('DriverTrackingProvider', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockUser = { id: 'driver-1', offersRides: true };
    });

    it('finds the ride to follow and starts sending its location', async () => {
        mockFetchMyRides.mockResolvedValue([ride('ride-1', 5)]);
        await render(
            <DriverTrackingProvider>
                <FollowedRide />
            </DriverTrackingProvider>
        );

        expect(await screen.findByText('ride-1')).toBeTruthy();
        await waitFor(() =>
            expect(mockUseLocationSharing).toHaveBeenLastCalledWith('ride-1', true)
        );
    });

    it('does nothing for passengers', async () => {
        mockUser = { id: 'passenger-1', offersRides: false };
        await render(
            <DriverTrackingProvider>
                <FollowedRide />
            </DriverTrackingProvider>
        );

        expect(screen.getByText('nenhuma')).toBeTruthy();
        expect(mockFetchMyRides).not.toHaveBeenCalled();
        expect(mockUseLocationSharing).toHaveBeenLastCalledWith(null, false);
    });
});
