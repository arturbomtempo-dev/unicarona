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

export const START_TOLERANCE_MINUTES = 15;

export function canStartRide(ride: Ride, now = Date.now()): boolean {
    return (
        ride.status === 'published' &&
        now <= new Date(ride.departureAt).getTime() + START_TOLERANCE_MINUTES * 60_000
    );
}

export interface RideDriver {
    id: string;
    name: string;
    university: string;
    avatarUrl: string | null;
}

export type MyRequestStatus = 'pending' | 'approved';

export interface RideSearchResult extends Ride {
    driver: RideDriver;
    originDistanceMeters: number;
    destinationDistanceMeters: number;
    myRequestStatus: MyRequestStatus | null;
}

export type RideHistoryRole = 'driver' | 'passenger';

export type RideHistoryPerson = Pick<RideDriver, 'id' | 'name' | 'avatarUrl'>;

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

export interface SearchRidesInput {
    originLatitude: number;
    originLongitude: number;
    destinationLatitude: number;
    destinationLongitude: number;
    date: string;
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

export function startRide(api: ApiClient, id: string): Promise<Ride> {
    return api.post<Ride>(`/rides/${id}/start`);
}

export function completeRide(api: ApiClient, id: string): Promise<Ride> {
    return api.post<Ride>(`/rides/${id}/complete`);
}

export function fetchRideHistory(api: ApiClient): Promise<RideHistoryEntry[]> {
    return api.get<RideHistoryEntry[]>('/rides/history');
}

export function searchRides(api: ApiClient, input: SearchRidesInput): Promise<RideSearchResult[]> {
    const query = Object.entries(input)
        .map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`)
        .join('&');
    return api.get<RideSearchResult[]>(`/rides/search?${query}`);
}
