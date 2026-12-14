import { ridePrice, type RidePrice } from '../ride-pricing.js';
import type { Ride } from '../rides.table.js';

export interface RidePlaceResponse {
    label: string;
    latitude: number;
    longitude: number;
}

export interface RideResponse {
    id: string;
    origin: RidePlaceResponse;
    destination: RidePlaceResponse;
    departureAt: string;
    seats: number;
    vehicle: { model: string; plate: string };
    price: RidePrice;
    status: Ride['status'];
    startedAt: string | null;
    completedAt: string | null;
    createdAt: string;
    updatedAt: string;
}

export function toRideResponse(ride: Ride): RideResponse {
    return {
        id: ride.id,
        origin: { label: ride.originLabel, ...ride.originLocation },
        destination: { label: ride.destinationLabel, ...ride.destinationLocation },
        departureAt: ride.departureAt.toISOString(),
        seats: ride.seats,
        vehicle: { model: ride.vehicleModel, plate: ride.vehiclePlate },
        price: ridePrice(ride.fareCents, ride.feeCents),
        status: ride.status,
        startedAt: ride.startedAt?.toISOString() ?? null,
        completedAt: ride.completedAt?.toISOString() ?? null,
        createdAt: ride.createdAt.toISOString(),
        updatedAt: ride.updatedAt.toISOString(),
    };
}
