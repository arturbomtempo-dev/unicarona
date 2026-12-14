import type { ApiClient } from '../api-client';
import {
    canRateRideRequest,
    createRating,
    driverPendingRatings,
    fetchPendingRatings,
    fetchGivenRatings,
    givenRatingFor,
    fetchRideRatings,
    pendingRatings,
    ratingHref,
    scoreLabel,
    validateRating,
    type PendingRating,
    type RideRatings,
} from '../ratings-api';

const person = { id: 'u1', name: 'Bruno', university: 'PUC Minas', avatarUrl: null };

describe('ratings api', () => {
    it('reads the people to rate and sends a rating to the ride', async () => {
        const get = jest.fn().mockResolvedValue({});
        const post = jest.fn().mockResolvedValue({});
        const api = { get, post } as unknown as ApiClient;

        await fetchRideRatings(api, 'ride-1');
        await createRating(api, 'ride-1', { rateeId: 'u1', score: 4, comment: '  Gentil  ' });
        await createRating(api, 'ride-1', { rateeId: 'u1', score: 5, comment: '   ' });

        expect(get).toHaveBeenCalledWith('/rides/ride-1/ratings');
        expect(post).toHaveBeenNthCalledWith(1, '/rides/ride-1/ratings', {
            rateeId: 'u1',
            score: 4,
            comment: 'Gentil',
        });
        expect(post).toHaveBeenNthCalledWith(2, '/rides/ride-1/ratings', {
            rateeId: 'u1',
            score: 5,
            comment: null,
        });
    });

    it('requires a score from 1 to 5 and a comment of up to 500 characters', () => {
        expect(validateRating(null, '')).toBe('Escolha uma nota de 1 a 5.');
        expect(validateRating(0, '')).toBe('Escolha uma nota de 1 a 5.');
        expect(validateRating(6, '')).toBe('Escolha uma nota de 1 a 5.');
        expect(validateRating(3, 'a'.repeat(501))).toBe(
            'O comentário deve ter no máximo 500 caracteres.'
        );
        expect(validateRating(1, '')).toBeNull();
        expect(validateRating(5, 'a'.repeat(500))).toBeNull();
    });

    it('lists only the people not rated yet', () => {
        const ratings: RideRatings = {
            rideId: 'ride-1',
            canRate: true,
            targets: [
                { user: person, role: 'passenger', rating: null },
                {
                    user: { ...person, id: 'u2' },
                    role: 'passenger',
                    rating: {
                        id: 'r1',
                        rideId: 'ride-1',
                        rateeId: 'u2',
                        score: 5,
                        comment: null,
                        createdAt: '2026-11-09T10:00:00.000Z',
                    },
                },
            ],
        };

        expect(pendingRatings(ratings).map((target) => target.user.id)).toEqual(['u1']);
    });

    it('offers the rating only for approved requests of completed rides', () => {
        expect(canRateRideRequest({ status: 'approved', ride: { status: 'completed' } })).toBe(
            true
        );
        expect(canRateRideRequest({ status: 'approved', ride: { status: 'in_progress' } })).toBe(
            false
        );
        expect(canRateRideRequest({ status: 'cancelled', ride: { status: 'completed' } })).toBe(
            false
        );
    });

    it('builds the route and the score labels', () => {
        expect(ratingHref('ride-1')).toEqual({
            pathname: '/avaliar/[id]',
            params: { id: 'ride-1' },
        });
        expect(scoreLabel(5)).toBe('Excelente');
        expect(scoreLabel(9)).toBe('');
    });

    describe('pending ratings', () => {
        const pending = (rideId: string, role: 'driver' | 'passenger'): PendingRating => ({
            rideId,
            origin: { label: 'A', latitude: 0, longitude: 0 },
            destination: { label: 'B', latitude: 0, longitude: 0 },
            departureAt: '2026-11-09T10:00:00.000Z',
            completedAt: null,
            targets: [{ user: person, role, rating: null }],
        });

        it('reads the pending rides', async () => {
            const get = jest
                .fn()
                .mockResolvedValue([pending('r1', 'driver'), pending('r2', 'passenger')]);
            const api = { get } as unknown as ApiClient;

            expect(await fetchPendingRatings(api)).toHaveLength(2);
            expect(get).toHaveBeenCalledWith('/ratings/pending');
        });

        it('reads the ratings already sent and finds the one for a ride and person', async () => {
            const sent = {
                id: 'x',
                rideId: 'r1',
                rateeId: 'u1',
                score: 4,
                comment: null,
                createdAt: '2026-11-09T10:00:00.000Z',
            };
            const get = jest.fn().mockResolvedValue([sent]);

            const given = await fetchGivenRatings({ get } as unknown as ApiClient);

            expect(get).toHaveBeenCalledWith('/ratings/given');
            expect(givenRatingFor(given, 'r1', 'u1')).toBe(sent);
            expect(givenRatingFor(given, 'r1', 'u2')).toBeUndefined();
            expect(givenRatingFor(given, 'r2', 'u1')).toBeUndefined();
        });

        it('turns a broken client into a rejected promise', async () => {
            await expect(fetchPendingRatings({} as ApiClient)).rejects.toBeInstanceOf(TypeError);
        });

        it('keeps only the rides where the user drove', () => {
            const list = [pending('r1', 'driver'), pending('r2', 'passenger')];

            expect(driverPendingRatings(list).map((item) => item.rideId)).toEqual(['r2']);
        });
    });
});
