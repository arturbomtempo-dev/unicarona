import type { Rating } from '../../ratings/ratings.table.js';
import type { User } from '../../users/users.table.js';
import type { Ride } from '../rides.table.js';
import { toRideResponse, type RideResponse } from './ride-response.dto.js';

export const MAX_HISTORY_RESULTS = 200;

export type RideHistoryRole = 'driver' | 'passenger';

export type RideHistoryPerson = Pick<User, 'id' | 'name' | 'avatarUrl'>;

export interface RideHistoryRow {
    ride: Ride;
    role: RideHistoryRole;
    driver: RideHistoryPerson;
    passengers: RideHistoryPerson[];
    earnedCents: number | null;
}

export type RideHistoryRating = Pick<
    Rating,
    'rideId' | 'raterId' | 'rateeId' | 'score' | 'comment' | 'createdAt'
>;

export interface GivenRatingResponse {
    rateeId: string;
    score: number;
    comment: string | null;
    createdAt: string;
}

export interface ReceivedRatingResponse {
    score: number;
    comment: string | null;
    createdAt: string;
}

export interface RideHistoryEntry extends RideResponse {
    role: RideHistoryRole;
    driver: RideHistoryPerson;
    passengers: RideHistoryPerson[];
    earnedCents: number | null;
    myRatings: GivenRatingResponse[];
    receivedRatings: ReceivedRatingResponse[];
    pendingRatingCount: number;
}

const byCreation = (a: RideHistoryRating, b: RideHistoryRating) =>
    a.createdAt.getTime() - b.createdAt.getTime();

export function toRideHistoryEntry(
    row: RideHistoryRow,
    userId: string,
    ratings: RideHistoryRating[]
): RideHistoryEntry {
    const onRide = ratings.filter((rating) => rating.rideId === row.ride.id).sort(byCreation);
    const given = onRide.filter((rating) => rating.raterId === userId);
    const received = onRide.filter((rating) => rating.rateeId === userId);
    const counterparts =
        row.role === 'driver' ? row.passengers.map((passenger) => passenger.id) : [row.driver.id];
    const rated = new Set(given.map((rating) => rating.rateeId));

    return {
        ...toRideResponse(row.ride),
        role: row.role,
        driver: { ...row.driver },
        passengers: row.passengers.map((passenger) => ({ ...passenger })),
        earnedCents: row.earnedCents,
        myRatings: given.map((rating) => ({
            rateeId: rating.rateeId,
            score: rating.score,
            comment: rating.comment,
            createdAt: rating.createdAt.toISOString(),
        })),
        receivedRatings: received.map((rating) => ({
            score: rating.score,
            comment: rating.comment,
            createdAt: rating.createdAt.toISOString(),
        })),
        pendingRatingCount: counterparts.filter((id) => !rated.has(id)).length,
    };
}
