import { describe, expect, it, vi } from 'vitest';

import type { ApiClient } from '../api-client';
import {
    createRating,
    fetchPendingRatings,
    ratingTargetTitle,
    scoreLabel,
    validateRating,
    withoutTarget,
    type PendingRating,
    type RatingTarget,
} from '../ratings-api';

const place = { label: 'PUC Minas', latitude: -19.9, longitude: -43.9 };
const target = (id: string, role: RatingTarget['role'] = 'passenger'): RatingTarget => ({
    user: { id, name: id, university: 'PUC Minas', avatarUrl: null },
    role,
    rating: null,
});
const pending = (rideId: string, ids: string[]): PendingRating => ({
    rideId,
    origin: place,
    destination: place,
    departureAt: '2026-11-09T10:00:00.000Z',
    completedAt: null,
    targets: ids.map((id) => target(id)),
});

describe('ratings api', () => {
    it('reads the pending ratings and sends a rating to the ride', async () => {
        const api = {
            get: vi.fn().mockResolvedValue([]),
            post: vi.fn().mockResolvedValue({}),
        };
        const client = api as unknown as ApiClient;

        await fetchPendingRatings(client);
        await createRating(client, 'ride-1', { rateeId: 'u1', score: 4, comment: '  Gentil  ' });
        await createRating(client, 'ride-1', { rateeId: 'u1', score: 5, comment: '   ' });

        expect(api.get).toHaveBeenCalledWith('/ratings/pending');
        expect(api.post).toHaveBeenNthCalledWith(1, '/rides/ride-1/ratings', {
            rateeId: 'u1',
            score: 4,
            comment: 'Gentil',
        });
        expect(api.post).toHaveBeenNthCalledWith(2, '/rides/ride-1/ratings', {
            rateeId: 'u1',
            score: 5,
            comment: null,
        });
    });

    it('requires a score from 1 to 5 and a comment of up to 500 characters', () => {
        expect(validateRating(null, '')).toBe('Escolha uma nota de 1 a 5.');
        expect(validateRating(6, '')).toBe('Escolha uma nota de 1 a 5.');
        expect(validateRating(3, 'a'.repeat(501))).toBe(
            'O comentário deve ter no máximo 500 caracteres.'
        );
        expect(validateRating(1, '')).toBeNull();
        expect(validateRating(5, 'a'.repeat(500))).toBeNull();
    });

    it('drops a rated person and the ride once nobody is left to rate', () => {
        const list = [pending('r1', ['a', 'b']), pending('r2', ['c'])];

        const afterA = withoutTarget(list, 'r1', 'a');
        expect(afterA.map((item) => item.targets.length)).toEqual([1, 1]);

        const afterC = withoutTarget(afterA, 'r2', 'c');
        expect(afterC.map((item) => item.rideId)).toEqual(['r1']);
    });

    it('labels the scores and the people', () => {
        expect(scoreLabel(1)).toBe('Muito ruim');
        expect(scoreLabel(0)).toBe('');
        expect(ratingTargetTitle({ role: 'driver' })).toBe('Avalie o motorista');
        expect(ratingTargetTitle({ role: 'passenger' })).toBe('Avalie o passageiro');
    });
});
