import { toIsoDate } from './calendar';
import { formatRideDate, toTimeInput } from './ride-form';
import type { RideRequest } from './ride-requests-api';
import type { Ride, RidePlace, RideSearchResult, SearchRidesInput } from './rides-api';
import { canTrackRideRequest } from './tracking-api';

export const SUGGESTED_ROUTES_LIMIT = 2;
export const SUGGESTED_RIDES_LIMIT = 5;
export const SUGGESTION_DAYS = 2;

const byDeparture = (left: { departureAt: string }, right: { departureAt: string }) =>
    new Date(left.departureAt).getTime() - new Date(right.departureAt).getTime();

export function pickLivePassengerRequest(
    requests: RideRequest[],
    now = Date.now()
): RideRequest | null {
    const live = requests.filter((request) => canTrackRideRequest(request, now));
    return (
        live.find((request) => request.ride.status === 'in_progress') ??
        [...live].sort((left, right) => byDeparture(left.ride, right.ride))[0] ??
        null
    );
}

export function pickPendingPassengerRequest(requests: RideRequest[]): RideRequest | null {
    return (
        requests
            .filter(
                (request) => request.status === 'pending' && request.ride.status === 'published'
            )
            .sort((left, right) => byDeparture(left.ride, right.ride))[0] ?? null
    );
}

export function pickApprovedPassengerRequest(requests: RideRequest[]): RideRequest | null {
    return (
        requests
            .filter(
                (request) => request.status === 'approved' && request.ride.status === 'published'
            )
            .sort((left, right) => byDeparture(left.ride, right.ride))[0] ?? null
    );
}

export function countPendingIncoming(requests: RideRequest[]): number {
    return requests.filter(
        (request) => request.status === 'pending' && request.ride.status === 'published'
    ).length;
}

export function countTransportedPassengers(requests: RideRequest[]): number {
    return requests.filter(
        (request) => request.status === 'approved' && request.ride.status === 'completed'
    ).length;
}

export function upcomingDriverRides(rides: Ride[]): Ride[] {
    return rides
        .filter((ride) => ride.status === 'published' || ride.status === 'in_progress')
        .sort(byDeparture);
}

export function pickNextDriverRide(rides: Ride[]): Ride | null {
    return upcomingDriverRides(rides)[0] ?? null;
}

export function pickDriverRideInProgress(rides: Ride[]): Ride | null {
    return rides.find((ride) => ride.status === 'in_progress') ?? null;
}

export function formatDepartureHeadline(iso: string, now = new Date()): string {
    const date = new Date(iso);
    const sameDay =
        date.getFullYear() === now.getFullYear() &&
        date.getMonth() === now.getMonth() &&
        date.getDate() === now.getDate();
    const time = toTimeInput(iso);
    return sameDay ? `Hoje, ${time}` : `${formatRideDate(iso)}, ${time}`;
}

export function pendingIncomingLabel(count: number): string {
    if (count === 0) return 'Nenhum pedido aguardando';
    if (count === 1) return '1 pedido aguardando';
    return `${count} pedidos aguardando`;
}

interface RecentRoute {
    origin: RidePlace;
    destination: RidePlace;
}

const placeKey = ({ latitude, longitude }: RidePlace) =>
    `${latitude.toFixed(3)},${longitude.toFixed(3)}`;

export function recentRoutes(
    requests: RideRequest[],
    limit = SUGGESTED_ROUTES_LIMIT
): RecentRoute[] {
    const seen = new Set<string>();
    const routes: RecentRoute[] = [];
    const newestFirst = [...requests].sort(
        (left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()
    );
    for (const { ride } of newestFirst) {
        const key = `${placeKey(ride.origin)}>${placeKey(ride.destination)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        routes.push({ origin: ride.origin, destination: ride.destination });
        if (routes.length === limit) break;
    }
    return routes;
}

export function suggestionSearches(
    requests: RideRequest[],
    today = new Date()
): SearchRidesInput[] {
    const days = Array.from({ length: SUGGESTION_DAYS }, (_, offset) =>
        toIsoDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset))
    );
    return recentRoutes(requests).flatMap(({ origin, destination }) =>
        days.map((date) => ({
            originLatitude: origin.latitude,
            originLongitude: origin.longitude,
            destinationLatitude: destination.latitude,
            destinationLongitude: destination.longitude,
            date,
        }))
    );
}

export function mergeSuggestions(
    results: RideSearchResult[][],
    limit = SUGGESTED_RIDES_LIMIT
): RideSearchResult[] {
    const unique = new Map<string, RideSearchResult>();
    for (const ride of results.flat()) {
        if (ride.myRequestStatus === null && !unique.has(ride.id)) unique.set(ride.id, ride);
    }
    return [...unique.values()].sort(byDeparture).slice(0, limit);
}
