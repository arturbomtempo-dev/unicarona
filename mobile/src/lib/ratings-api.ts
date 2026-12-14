import type { ApiClient } from './api-client';
import type { RidePlace } from './rides-api';

export const MAX_COMMENT_LENGTH = 500;
export const MIN_SCORE = 1;
export const MAX_SCORE = 5;

export interface RatingPerson {
    id: string;
    name: string;
    university: string;
    avatarUrl: string | null;
}

export interface Rating {
    id: string;
    rideId: string;
    rateeId: string;
    score: number;
    comment: string | null;
    createdAt: string;
}

export interface RatingTarget {
    user: RatingPerson;
    role: 'driver' | 'passenger';
    rating: Rating | null;
}

export interface RideRatings {
    rideId: string;
    canRate: boolean;
    targets: RatingTarget[];
}

export interface PendingRating {
    rideId: string;
    origin: RidePlace;
    destination: RidePlace;
    departureAt: string;
    completedAt: string | null;
    targets: RatingTarget[];
}

export interface RatingInput {
    rateeId: string;
    score: number;
    comment: string;
}

export function fetchRideRatings(api: ApiClient, rideId: string): Promise<RideRatings> {
    return api.get<RideRatings>(`/rides/${rideId}/ratings`);
}

export async function fetchPendingRatings(api: ApiClient): Promise<PendingRating[]> {
    return api.get<PendingRating[]>('/ratings/pending');
}

export async function fetchGivenRatings(api: ApiClient): Promise<Rating[]> {
    return api.get<Rating[]>('/ratings/given');
}

export function givenRatingFor(
    given: Rating[],
    rideId: string,
    rateeId: string
): Rating | undefined {
    return given.find((rating) => rating.rideId === rideId && rating.rateeId === rateeId);
}

export function driverPendingRatings(pending: PendingRating[]): PendingRating[] {
    return pending.filter((item) => item.targets.some((target) => target.role === 'passenger'));
}

export function createRating(api: ApiClient, rideId: string, input: RatingInput): Promise<Rating> {
    const comment = input.comment.trim();
    return api.post<Rating>(`/rides/${rideId}/ratings`, {
        rateeId: input.rateeId,
        score: input.score,
        comment: comment === '' ? null : comment,
    });
}

export function validateRating(score: number | null, comment: string): string | null {
    if (score === null || score < MIN_SCORE || score > MAX_SCORE) {
        return 'Escolha uma nota de 1 a 5.';
    }
    if (comment.trim().length > MAX_COMMENT_LENGTH) {
        return `O comentário deve ter no máximo ${MAX_COMMENT_LENGTH} caracteres.`;
    }
    return null;
}

export function pendingRatings(ratings: RideRatings): RatingTarget[] {
    return ratings.targets.filter((target) => target.rating === null);
}

export function ratingHref(rideId: string) {
    return { pathname: '/avaliar/[id]', params: { id: rideId } } as const;
}

export function canRateRideRequest(request: { status: string; ride: { status: string } }): boolean {
    return request.status === 'approved' && request.ride.status === 'completed';
}

const SCORE_LABEL: Record<number, string> = {
    1: 'Muito ruim',
    2: 'Ruim',
    3: 'Regular',
    4: 'Bom',
    5: 'Excelente',
};

export function scoreLabel(score: number): string {
    return SCORE_LABEL[score] ?? '';
}

export function ratingTargetTitle(target: RatingTarget): string {
    return target.role === 'driver' ? 'Avalie o motorista' : 'Avalie o passageiro';
}
