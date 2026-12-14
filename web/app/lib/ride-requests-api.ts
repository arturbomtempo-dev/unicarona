import type { ApiClient } from './api-client';
import type { PaymentSummary } from './payments-api';
import type { RidePlace, RideStatus } from './rides-api';

export type RideRequestStatus = 'pending' | 'approved' | 'rejected' | 'cancelled' | 'expired';

export interface RideRequestPerson {
    id: string;
    name: string;
    university: string;
    avatarUrl: string | null;
}

export interface RideRequestRide {
    id: string;
    origin: RidePlace;
    destination: RidePlace;
    departureAt: string;
    seats: number;
    status: RideStatus;
    driver: RideRequestPerson;
}

export interface RideRequest {
    id: string;
    rideId: string;
    passengerId: string;
    status: RideRequestStatus;
    respondedAt: string | null;
    createdAt: string;
    updatedAt: string;
    ride: RideRequestRide;
    passenger: RideRequestPerson;
    payment: PaymentSummary | null;
}

export function fetchMyRideRequests(api: ApiClient): Promise<RideRequest[]> {
    return api.get<RideRequest[]>('/ride-requests/mine');
}

export function formatRideRoute(origin: string, destination: string): string {
    return `${origin} → ${destination}`;
}
