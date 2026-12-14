import type { RideRequest } from '@/lib/ride-requests-api';
import type { Ride } from '@/lib/rides-api';

type RideRequestOverrides = Omit<Partial<RideRequest>, 'ride'> & {
    ride?: Partial<RideRequest['ride']>;
};

export function rideRequest(overrides: RideRequestOverrides = {}): RideRequest {
    const { ride, ...rest } = overrides;
    return {
        id: 'req-1',
        rideId: 'ride-1',
        passengerId: 'passenger-1',
        status: 'pending',
        respondedAt: null,
        createdAt: '2030-10-10T12:00:00.000Z',
        updatedAt: '2030-10-10T12:00:00.000Z',
        passenger: {
            id: 'passenger-1',
            name: 'Camila Ribeiro',
            university: 'PUC Minas',
            avatarUrl: null,
        },
        payment: null,
        ...rest,
        ride: {
            id: 'ride-1',
            origin: { label: 'Estação Gameleira', latitude: -19.9372, longitude: -43.9879 },
            destination: { label: 'PUC Minas', latitude: -19.9227, longitude: -43.9925 },
            departureAt: new Date(2030, 9, 11, 7, 20).toISOString(),
            seats: 3,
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
}

export function publishedRide(overrides: Partial<Ride> = {}): Ride {
    return {
        id: 'ride-1',
        origin: { label: 'Estação Gameleira', latitude: -19.9372, longitude: -43.9879 },
        destination: { label: 'PUC Minas', latitude: -19.9227, longitude: -43.9925 },
        departureAt: new Date(2030, 9, 11, 7, 20).toISOString(),
        seats: 2,
        vehicle: { model: 'Chevrolet Onix', plate: 'RNU4E19' },
        price: { fareCents: 525, feeCents: 75, totalCents: 600 },
        status: 'published',
        startedAt: null,
        completedAt: null,
        createdAt: '2030-10-01T12:00:00.000Z',
        updatedAt: '2030-10-01T12:00:00.000Z',
        ...overrides,
    };
}
