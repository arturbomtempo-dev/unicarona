import { formatRideDate, toTimeInput } from './ride-form';
import type { RideRequest } from './ride-requests-api';
import type { Ride } from './rides-api';

export const HOME_RIDE_LIMIT = 3;

const byDeparture = (left: { departureAt: string }, right: { departureAt: string }) =>
    new Date(left.departureAt).getTime() - new Date(right.departureAt).getTime();

function nextPassengerRequest(
    requests: RideRequest[],
    status: 'pending' | 'approved'
): RideRequest | null {
    return (
        requests
            .filter((request) => request.status === status && request.ride.status === 'published')
            .sort((left, right) => byDeparture(left.ride, right.ride))[0] ?? null
    );
}

export function pickApprovedPassengerRequest(requests: RideRequest[]): RideRequest | null {
    return nextPassengerRequest(requests, 'approved');
}

export function pickPendingPassengerRequest(requests: RideRequest[]): RideRequest | null {
    return nextPassengerRequest(requests, 'pending');
}

export function pickInProgressPassengerRequest(requests: RideRequest[]): RideRequest | null {
    return (
        requests.find(
            (request) => request.status === 'approved' && request.ride.status === 'in_progress'
        ) ?? null
    );
}

export function upcomingDriverRides(rides: Ride[]): Ride[] {
    return rides
        .filter((ride) => ride.status === 'published' || ride.status === 'in_progress')
        .sort(byDeparture);
}

export function pickNextDriverRide(rides: Ride[]): Ride | null {
    return rides.filter((ride) => ride.status === 'published').sort(byDeparture)[0] ?? null;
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

export function firstName(name: string | undefined): string {
    return name?.trim().split(/\s+/)[0] ?? '';
}
