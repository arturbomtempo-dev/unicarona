import type { User } from '../../users/users.table.js';
import type { Ride } from '../rides.table.js';
import { toRideResponse, type RideResponse } from './ride-response.dto.js';

export interface RideDriverResponse {
    id: string;
    name: string;
    university: string;
    avatarUrl: string | null;
}

export type ActiveRequestStatus = 'pending' | 'approved';

export interface RideSearchResult extends RideResponse {
    driver: RideDriverResponse;
    originDistanceMeters: number;
    destinationDistanceMeters: number;
    myRequestStatus: ActiveRequestStatus | null;
}

export interface RideSearchRow {
    ride: Ride;
    driver: Pick<User, 'id' | 'name' | 'university' | 'avatarUrl'>;
    originDistanceMeters: number;
    destinationDistanceMeters: number;
    reservedCount: number;
    myRequestStatus: ActiveRequestStatus | null;
}

export function toRideSearchResult(row: RideSearchRow): RideSearchResult {
    const ride = toRideResponse(row.ride);
    return {
        ...ride,
        seats: ride.seats - row.reservedCount,
        driver: { ...row.driver },
        originDistanceMeters: Math.round(row.originDistanceMeters),
        destinationDistanceMeters: Math.round(row.destinationDistanceMeters),
        myRequestStatus: row.myRequestStatus,
    };
}
