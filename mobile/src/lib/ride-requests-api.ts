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

export function createRideRequest(api: ApiClient, rideId: string): Promise<RideRequest> {
    return api.post<RideRequest>('/ride-requests', { rideId });
}

export function fetchMyRideRequests(api: ApiClient): Promise<RideRequest[]> {
    return api.get<RideRequest[]>('/ride-requests/mine');
}

export function fetchIncomingRideRequests(api: ApiClient): Promise<RideRequest[]> {
    return api.get<RideRequest[]>('/ride-requests/incoming');
}

export const APPROVE_TIMEOUT_MS = 45_000;

export function approveRideRequest(api: ApiClient, id: string): Promise<RideRequest> {
    return api.post<RideRequest>(`/ride-requests/${id}/approve`, undefined, {
        timeoutMs: APPROVE_TIMEOUT_MS,
    });
}

export function rejectRideRequest(api: ApiClient, id: string): Promise<RideRequest> {
    return api.post<RideRequest>(`/ride-requests/${id}/reject`);
}

export function cancelRideRequest(api: ApiClient, id: string): Promise<RideRequest> {
    return api.post<RideRequest>(`/ride-requests/${id}/cancel`);
}

export function canCancelRideRequest(request: RideRequest): boolean {
    return (
        (request.status === 'pending' || request.status === 'approved') &&
        request.ride.status === 'published'
    );
}

export const NO_SHOW_NOTICE =
    'O motorista não iniciou a corrida em até 15 minutos e a carona foi cancelada. Se você pagou, o valor será devolvido.';

export function wasCancelledForNoShow(request: RideRequest): boolean {
    return request.ride.status === 'cancelled_no_show';
}

export function formatRideRoute(origin: string, destination: string): string {
    return `${origin} → ${destination}`;
}
