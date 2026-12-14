import type { ApiClient } from './api-client';

export type RideStatus =
    'published' | 'in_progress' | 'completed' | 'cancelled' | 'cancelled_no_show';

export interface RidePlace {
    label: string;
    latitude: number;
    longitude: number;
}

export interface RidePrice {
    fareCents: number;
    feeCents: number;
    totalCents: number;
}

export interface Ride {
    id: string;
    origin: RidePlace;
    destination: RidePlace;
    departureAt: string;
    seats: number;
    vehicle: { model: string; plate: string };
    price: RidePrice;
    status: RideStatus;
    startedAt: string | null;
    completedAt: string | null;
    createdAt: string;
    updatedAt: string;
}

export type RideHistoryRole = 'driver' | 'passenger';

export interface RideHistoryPerson {
    id: string;
    name: string;
    avatarUrl: string | null;
}

export interface RideHistoryReceivedRating {
    score: number;
    comment: string | null;
    createdAt: string;
}

export interface RideHistoryGivenRating extends RideHistoryReceivedRating {
    rateeId: string;
}

export interface RideHistoryEntry extends Ride {
    role: RideHistoryRole;
    driver: RideHistoryPerson;
    passengers: RideHistoryPerson[];
    earnedCents: number | null;
    myRatings: RideHistoryGivenRating[];
    receivedRatings: RideHistoryReceivedRating[];
    pendingRatingCount: number;
}

export interface PublishRideInput {
    origin: RidePlace;
    destination: RidePlace;
    departureAt: string;
    seats: number;
    vehicleModel: string;
    vehiclePlate: string;
}

export interface UpdateRideInput {
    departureAt?: string;
    seats?: number;
}

export function fetchRidePricing(api: ApiClient): Promise<RidePrice> {
    return api.get<RidePrice>('/rides/pricing');
}

export function fetchMyRides(api: ApiClient): Promise<Ride[]> {
    return api.get<Ride[]>('/rides/mine');
}

export function publishRide(api: ApiClient, input: PublishRideInput): Promise<Ride> {
    return api.post<Ride>('/rides', input);
}

export function updateRide(api: ApiClient, id: string, input: UpdateRideInput): Promise<Ride> {
    return api.patch<Ride>(`/rides/${id}`, input);
}

export function cancelRide(api: ApiClient, id: string): Promise<Ride> {
    return api.post<Ride>(`/rides/${id}/cancel`);
}

export function fetchRideHistory(api: ApiClient): Promise<RideHistoryEntry[]> {
    return api.get<RideHistoryEntry[]>('/rides/history');
}
