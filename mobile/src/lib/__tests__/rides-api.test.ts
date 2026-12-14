import { ApiError, type ApiClient } from '../api-client';
import {
    canStartRide,
    cancelRide,
    completeRide,
    fetchMyRides,
    fetchRideHistory,
    fetchRidePricing,
    publishRide,
    searchRides,
    startRide,
    updateRide,
    type Ride,
    type RideHistoryEntry,
    type RideSearchResult,
} from '../rides-api';

const result: RideSearchResult = {
    id: 'r1',
    origin: { label: 'Estação Gameleira', latitude: -19.9372, longitude: -43.9879 },
    destination: { label: 'PUC Minas', latitude: -19.9227, longitude: -43.9925 },
    departureAt: '2026-10-21T10:20:00.000Z',
    seats: 3,
    vehicle: { model: 'Honda Fit 2020', plate: 'RNU4E19' },
    price: { fareCents: 525, feeCents: 75, totalCents: 600 },
    status: 'published',
    startedAt: null,
    completedAt: null,
    createdAt: '2026-10-20T12:00:00.000Z',
    updatedAt: '2026-10-20T12:00:00.000Z',
    driver: {
        id: 'd1',
        name: 'Lucas Fernandes',
        university: 'PUC Minas',
        avatarUrl: null,
    },
    originDistanceMeters: 240,
    destinationDistanceMeters: 85,
    myRequestStatus: null,
};

const input = {
    originLatitude: -19.9372,
    originLongitude: -43.9879,
    destinationLatitude: -19.9227,
    destinationLongitude: -43.9925,
    date: '2026-10-21',
};

function apiWith(get: jest.Mock) {
    return { get } as unknown as ApiClient;
}

describe('rides api search', () => {
    it('sends the route and the day as query parameters', async () => {
        const get = jest.fn().mockResolvedValue([result]);

        await expect(searchRides(apiWith(get), input)).resolves.toEqual([result]);
        expect(get).toHaveBeenCalledWith(
            '/rides/search?originLatitude=-19.9372&originLongitude=-43.9879' +
                '&destinationLatitude=-19.9227&destinationLongitude=-43.9925&date=2026-10-21'
        );
    });

    it('returns an empty list when no ride matches', async () => {
        const get = jest.fn().mockResolvedValue([]);

        await expect(searchRides(apiWith(get), input)).resolves.toEqual([]);
    });

    it('keeps failing so the screen can offer a retry', async () => {
        const error = new ApiError('network', 'offline');
        const get = jest.fn().mockRejectedValue(error);

        await expect(searchRides(apiWith(get), input)).rejects.toBe(error);
    });
});

describe('rides api history', () => {
    const entry: RideHistoryEntry = {
        ...result,
        status: 'completed',
        startedAt: '2026-10-21T10:22:00.000Z',
        completedAt: '2026-10-21T10:55:00.000Z',
        role: 'passenger',
        driver: { id: 'd1', name: 'Lucas Fernandes', avatarUrl: null },
        passengers: [],
        earnedCents: null,
        myRatings: [],
        receivedRatings: [],
        pendingRatingCount: 0,
    };

    it('reads the completed rides of the signed-in user', async () => {
        const get = jest.fn().mockResolvedValue([entry]);

        await expect(fetchRideHistory(apiWith(get))).resolves.toEqual([entry]);
        expect(get).toHaveBeenCalledWith('/rides/history');
    });

    it('keeps failing so the screen can offer a retry', async () => {
        const error = new ApiError('network', 'offline');
        const get = jest.fn().mockRejectedValue(error);

        await expect(fetchRideHistory(apiWith(get))).rejects.toBe(error);
    });
});

describe('rides api for the driver', () => {
    const ride: Ride = {
        id: 'r1',
        origin: result.origin,
        destination: result.destination,
        departureAt: '2026-10-21T10:20:00.000Z',
        seats: 3,
        vehicle: { model: 'Honda Fit 2020', plate: 'RNU4E19' },
        price: { fareCents: 525, feeCents: 75, totalCents: 600 },
        status: 'published',
        startedAt: null,
        completedAt: null,
        createdAt: '2026-10-20T12:00:00.000Z',
        updatedAt: '2026-10-20T12:00:00.000Z',
    };

    function driverApi() {
        return {
            get: jest.fn(),
            post: jest.fn().mockResolvedValue(ride),
            patch: jest.fn().mockResolvedValue(ride),
        };
    }

    const asClient = (api: ReturnType<typeof driverApi>) => api as unknown as ApiClient;

    it('reads the fixed price and the published rides', async () => {
        const api = driverApi();
        api.get.mockResolvedValueOnce(ride.price).mockResolvedValueOnce([ride]);

        await expect(fetchRidePricing(asClient(api))).resolves.toEqual(ride.price);
        await expect(fetchMyRides(asClient(api))).resolves.toEqual([ride]);
        expect(api.get.mock.calls).toEqual([['/rides/pricing'], ['/rides/mine']]);
    });

    it('publishes the ride without sending any price', async () => {
        const api = driverApi();
        const input = {
            origin: ride.origin,
            destination: ride.destination,
            departureAt: ride.departureAt,
            seats: 3,
            vehicleModel: 'Honda Fit 2020',
            vehiclePlate: 'RNU4E19',
        };

        await expect(publishRide(asClient(api), input)).resolves.toBe(ride);
        expect(api.post).toHaveBeenCalledWith('/rides', input);
        expect(JSON.stringify(api.post.mock.calls[0][1])).not.toMatch(/price|Cents/);
    });

    it('edits only the departure and the seats that changed', async () => {
        const api = driverApi();

        await updateRide(asClient(api), 'r1', { seats: 2 });
        await updateRide(asClient(api), 'r1', { departureAt: '2026-10-21T11:00:00.000Z' });

        expect(api.patch.mock.calls).toEqual([
            ['/rides/r1', { seats: 2 }],
            ['/rides/r1', { departureAt: '2026-10-21T11:00:00.000Z' }],
        ]);
    });

    it.each([
        ['cancels', cancelRide, '/rides/r1/cancel'],
        ['starts', startRide, '/rides/r1/start'],
        ['completes', completeRide, '/rides/r1/complete'],
    ] as const)('%s the ride through its own route', async (_, action, path) => {
        const api = driverApi();

        await expect(action(asClient(api), 'r1')).resolves.toBe(ride);
        expect(api.post).toHaveBeenCalledWith(path);
    });

    it('passes on the API refusal, such as starting a ride too late', async () => {
        const api = driverApi();
        const refusal = new ApiError('http', 'O prazo para iniciar a corrida acabou.', {
            status: 409,
        });
        api.post.mockRejectedValue(refusal);

        await expect(startRide(asClient(api), 'r1')).rejects.toBe(refusal);
    });

    describe('canStartRide', () => {
        const departure = new Date(ride.departureAt).getTime();
        const minutes = (value: number) => value * 60_000;

        it.each([
            ['a day before the departure', departure - minutes(24 * 60)],
            ['at the departure', departure],
            ['exactly 15 minutes after the departure', departure + minutes(15)],
        ])('lets the driver start a published ride %s', (_, now) => {
            expect(canStartRide(ride, now)).toBe(true);
        });

        it('stops offering to start once 15 minutes have passed, as the API does', () => {
            expect(canStartRide(ride, departure + minutes(15) + 1)).toBe(false);
        });

        it('uses the clock of the device when the screen gives no moment', () => {
            jest.useFakeTimers();
            try {
                jest.setSystemTime(departure + minutes(10));
                expect(canStartRide(ride)).toBe(true);

                jest.setSystemTime(departure + minutes(16));
                expect(canStartRide(ride)).toBe(false);
            } finally {
                jest.useRealTimers();
            }
        });

        it.each(['in_progress', 'completed', 'cancelled', 'cancelled_no_show'] as const)(
            'never offers to start a ride that is %s',
            (status) => {
                expect(canStartRide({ ...ride, status }, departure)).toBe(false);
            }
        );
    });
});
