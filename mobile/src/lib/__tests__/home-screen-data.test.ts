import {
    countPendingIncoming,
    countTransportedPassengers,
    formatDepartureHeadline,
    mergeSuggestions,
    pendingIncomingLabel,
    pickApprovedPassengerRequest,
    pickDriverRideInProgress,
    pickLivePassengerRequest,
    pickNextDriverRide,
    pickPendingPassengerRequest,
    recentRoutes,
    suggestionSearches,
    upcomingDriverRides,
} from '@/lib/home-screen-data';
import type { RideRequest } from '@/lib/ride-requests-api';
import type { Ride, RidePlace, RideSearchResult } from '@/lib/rides-api';

const NOW = new Date(2026, 9, 22, 7, 0).getTime();
const minutesFromNow = (minutes: number) => new Date(NOW + minutes * 60_000).toISOString();

const GAMELEIRA: RidePlace = {
    label: 'Estação Gameleira',
    latitude: -19.9372,
    longitude: -43.9879,
};
const PUC: RidePlace = { label: 'PUC Minas', latitude: -19.9227, longitude: -43.9925 };
const SAVASSI: RidePlace = { label: 'Savassi', latitude: -19.9385, longitude: -43.9353 };

function request(
    id: string,
    status: RideRequest['status'],
    rideStatus: RideRequest['ride']['status'],
    options: { departureIn?: number; createdIn?: number; from?: RidePlace; to?: RidePlace } = {}
): RideRequest {
    const createdAt = minutesFromNow(options.createdIn ?? -60);
    return {
        id,
        rideId: `ride-${id}`,
        passengerId: 'pass-1',
        status,
        respondedAt: null,
        createdAt,
        updatedAt: createdAt,
        ride: {
            id: `ride-${id}`,
            origin: options.from ?? GAMELEIRA,
            destination: options.to ?? PUC,
            departureAt: minutesFromNow(options.departureIn ?? 24 * 60),
            seats: 2,
            status: rideStatus,
            driver: { id: 'driver-1', name: 'Bruno Andrade', university: 'PUC', avatarUrl: null },
        },
        passenger: { id: 'pass-1', name: 'Camila Ribeiro', university: 'PUC', avatarUrl: null },
        payment: null,
    };
}

function ride(id: string, status: Ride['status'], departureIn: number): Ride {
    return {
        id,
        origin: GAMELEIRA,
        destination: PUC,
        departureAt: minutesFromNow(departureIn),
        seats: 3,
        vehicle: { model: 'Gol', plate: 'ABC1D23' },
        price: { fareCents: 501, feeCents: 99, totalCents: 600 },
        status,
        startedAt: null,
        completedAt: null,
        createdAt: minutesFromNow(-120),
        updatedAt: minutesFromNow(-120),
    };
}

function searchResult(
    id: string,
    departureIn: number,
    myRequestStatus: RideSearchResult['myRequestStatus'] = null
): RideSearchResult {
    return {
        ...ride(id, 'published', departureIn),
        driver: { id: 'driver-2', name: 'Ana Souza', university: 'UFMG', avatarUrl: null },
        originDistanceMeters: 100,
        destinationDistanceMeters: 200,
        myRequestStatus,
    };
}

describe('passenger home data', () => {
    it('follows an approved ride once the 10 minute window opens', () => {
        const soon = request('soon', 'approved', 'published', { departureIn: 5 });
        const later = request('later', 'approved', 'published', { departureIn: 60 });

        expect(pickLivePassengerRequest([later, soon], NOW)?.id).toBe('soon');
        expect(pickLivePassengerRequest([later], NOW)).toBeNull();
    });

    it('prefers the ride already in progress', () => {
        const soon = request('soon', 'approved', 'published', { departureIn: 5 });
        const running = request('running', 'approved', 'in_progress', { departureIn: -10 });

        expect(pickLivePassengerRequest([soon, running], NOW)?.id).toBe('running');
    });

    it('never follows a pending or cancelled request', () => {
        const pending = request('pending', 'pending', 'published', { departureIn: 5 });
        const cancelled = request('cancelled', 'cancelled', 'in_progress', { departureIn: -5 });

        expect(pickLivePassengerRequest([pending, cancelled], NOW)).toBeNull();
    });

    it('picks the earliest pending and approved requests of rides still waiting to start', () => {
        const requests = [
            request('pending-late', 'pending', 'published', { departureIn: 300 }),
            request('pending-soon', 'pending', 'published', { departureIn: 90 }),
            request('approved-late', 'approved', 'published', { departureIn: 200 }),
            request('approved-soon', 'approved', 'published', { departureIn: 100 }),
            request('approved-done', 'approved', 'completed', { departureIn: -300 }),
        ];

        expect(pickPendingPassengerRequest(requests)?.id).toBe('pending-soon');
        expect(pickApprovedPassengerRequest(requests)?.id).toBe('approved-soon');
        expect(pickPendingPassengerRequest([])).toBeNull();
        expect(pickApprovedPassengerRequest([])).toBeNull();
    });

    it('keeps the two most recent distinct routes', () => {
        const requests = [
            request('old', 'cancelled', 'published', { createdIn: -300, to: SAVASSI }),
            request('newest', 'pending', 'published', { createdIn: -10 }),
            request('repeated', 'approved', 'published', { createdIn: -60 }),
            request('back', 'expired', 'published', { createdIn: -120, from: PUC, to: GAMELEIRA }),
        ];

        expect(recentRoutes(requests)).toEqual([
            { origin: GAMELEIRA, destination: PUC },
            { origin: PUC, destination: GAMELEIRA },
        ]);
    });

    it('searches each recent route today and tomorrow', () => {
        const searches = suggestionSearches(
            [request('one', 'pending', 'published')],
            new Date(2026, 9, 22, 23, 30)
        );

        expect(searches).toEqual([
            {
                originLatitude: GAMELEIRA.latitude,
                originLongitude: GAMELEIRA.longitude,
                destinationLatitude: PUC.latitude,
                destinationLongitude: PUC.longitude,
                date: '2026-10-22',
            },
            {
                originLatitude: GAMELEIRA.latitude,
                originLongitude: GAMELEIRA.longitude,
                destinationLatitude: PUC.latitude,
                destinationLongitude: PUC.longitude,
                date: '2026-10-23',
            },
        ]);
        expect(suggestionSearches([])).toEqual([]);
    });

    it('merges the suggestions without repeats or rides already requested', () => {
        const merged = mergeSuggestions([
            [searchResult('b', 120), searchResult('a', 60)],
            [searchResult('a', 60), searchResult('requested', 30, 'pending')],
        ]);

        expect(merged.map((item) => item.id)).toEqual(['a', 'b']);
        expect(
            mergeSuggestions([[1, 2, 3, 4, 5, 6].map((n) => searchResult(`r${n}`, n))]).length
        ).toBe(5);
    });
});

describe('driver home data', () => {
    it('counts pending requests of rides that have not started', () => {
        expect(
            countPendingIncoming([
                request('a', 'pending', 'published'),
                request('b', 'pending', 'in_progress'),
                request('c', 'approved', 'published'),
            ])
        ).toBe(1);
    });

    it('counts passengers of completed rides only', () => {
        expect(
            countTransportedPassengers([
                request('done', 'approved', 'completed'),
                request('done-2', 'approved', 'completed'),
                request('running', 'approved', 'in_progress'),
                request('cancelled', 'cancelled', 'completed'),
            ])
        ).toBe(2);
    });

    it('sorts the upcoming rides and finds the one in progress', () => {
        const rides = [
            ride('late', 'published', 300),
            ride('done', 'completed', -300),
            ride('soon', 'published', 30),
            ride('running', 'in_progress', -10),
        ];

        expect(upcomingDriverRides(rides).map((item) => item.id)).toEqual([
            'running',
            'soon',
            'late',
        ]);
        expect(pickNextDriverRide(rides)?.id).toBe('running');
        expect(pickDriverRideInProgress(rides)?.id).toBe('running');
        expect(pickDriverRideInProgress([ride('soon', 'published', 30)])).toBeNull();
        expect(pickNextDriverRide([])).toBeNull();
    });

    it('describes the departure and the pending requests', () => {
        const now = new Date(2026, 9, 22, 6, 0);

        expect(formatDepartureHeadline(new Date(2026, 9, 22, 7, 20).toISOString(), now)).toBe(
            'Hoje, 07:20'
        );
        expect(formatDepartureHeadline(new Date(2026, 9, 23, 7, 20).toISOString(), now)).toBe(
            '23 out, 07:20'
        );
        expect(pendingIncomingLabel(0)).toBe('Nenhum pedido aguardando');
        expect(pendingIncomingLabel(1)).toBe('1 pedido aguardando');
        expect(pendingIncomingLabel(3)).toBe('3 pedidos aguardando');
    });
});
