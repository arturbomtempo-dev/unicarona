import { toRideResponse, type RidePlaceResponse } from '../../rides/dto/ride-response.dto.js';
import type { Ride } from '../../rides/rides.table.js';
import { toPaymentSummary, type PaymentSummary } from '../../payments/dto/payment-response.dto.js';
import type { Payment } from '../../payments/payments.table.js';
import type { User } from '../../users/users.table.js';
import type { RideRequest } from '../ride-requests.table.js';

export interface RideRequestPersonResponse {
    id: string;
    name: string;
    university: string;
    avatarUrl: string | null;
}

export interface RideRequestRideSummary {
    id: string;
    origin: RidePlaceResponse;
    destination: RidePlaceResponse;
    departureAt: string;
    seats: number;
    status: Ride['status'];
    driver: RideRequestPersonResponse;
}

export interface RideRequestResponse {
    id: string;
    rideId: string;
    passengerId: string;
    status: RideRequest['status'];
    respondedAt: string | null;
    createdAt: string;
    updatedAt: string;
    ride: RideRequestRideSummary;
    passenger: RideRequestPersonResponse;
    payment: PaymentSummary | null;
}

export interface RideRequestRow {
    request: RideRequest;
    ride: Ride;
    driver: Pick<User, 'id' | 'name' | 'university' | 'avatarUrl'>;
    passenger: Pick<User, 'id' | 'name' | 'university' | 'avatarUrl'>;
    payment: Pick<Payment, 'status' | 'amountCents' | 'expiresAt'> | null;
}

export function toRideRequestResponse(row: RideRequestRow): RideRequestResponse {
    const ride = toRideResponse(row.ride);
    return {
        id: row.request.id,
        rideId: row.request.rideId,
        passengerId: row.request.passengerId,
        status: row.request.status,
        respondedAt: row.request.respondedAt?.toISOString() ?? null,
        createdAt: row.request.createdAt.toISOString(),
        updatedAt: row.request.updatedAt.toISOString(),
        ride: {
            id: ride.id,
            origin: ride.origin,
            destination: ride.destination,
            departureAt: ride.departureAt,
            seats: ride.seats,
            status: ride.status,
            driver: { ...row.driver },
        },
        passenger: { ...row.passenger },
        payment: toPaymentSummary(row.payment),
    };
}
