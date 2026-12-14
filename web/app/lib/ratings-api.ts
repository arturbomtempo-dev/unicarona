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

export function fetchPendingRatings(api: ApiClient): Promise<PendingRating[]> {
    return api.get<PendingRating[]>('/ratings/pending');
}

export function pendingRatingsFor(
    pending: PendingRating[],
    role: RatingTarget['role']
): PendingRating[] {
    return pending
        .map((item) => ({
            ...item,
            targets: item.targets.filter((target) => target.role === role),
        }))
        .filter((item) => item.targets.length > 0);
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

export function ratingTargetTitle(target: Pick<RatingTarget, 'role'>): string {
    return target.role === 'driver' ? 'Avalie o motorista' : 'Avalie o passageiro';
}

export function withoutTarget(pending: PendingRating[], rideId: string, rateeId: string) {
    return pending
        .map((item) =>
            item.rideId === rideId
                ? { ...item, targets: item.targets.filter((target) => target.user.id !== rateeId) }
                : item
        )
        .filter((item) => item.targets.length > 0);
}
