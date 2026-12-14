import type { RidePlaceResponse } from '../../rides/dto/ride-response.dto.js';
import type { User } from '../../users/users.table.js';
import type { Rating } from '../ratings.table.js';

export type RatingPerson = Pick<User, 'id' | 'name' | 'university' | 'avatarUrl'>;

export interface RatingResponse {
    id: string;
    rideId: string;
    rateeId: string;
    score: number;
    comment: string | null;
    createdAt: string;
}

export interface RatingTargetResponse {
    user: RatingPerson;
    role: 'driver' | 'passenger';
    rating: RatingResponse | null;
}

export interface RideRatingsResponse {
    rideId: string;
    canRate: boolean;
    targets: RatingTargetResponse[];
}

export interface PendingRatingResponse {
    rideId: string;
    origin: RidePlaceResponse;
    destination: RidePlaceResponse;
    departureAt: string;
    completedAt: string | null;
    targets: RatingTargetResponse[];
}

export function toRatingResponse(rating: Rating): RatingResponse {
    return {
        id: rating.id,
        rideId: rating.rideId,
        rateeId: rating.rateeId,
        score: rating.score,
        comment: rating.comment,
        createdAt: rating.createdAt.toISOString(),
    };
}
