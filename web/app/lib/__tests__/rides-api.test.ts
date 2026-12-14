import { describe, expect, it, vi } from 'vitest';

import { ApiError, type ApiClient } from '../api-client';
import { searchPlaces } from '../places-api';
import {
    cancelRide,
    fetchMyRides,
    fetchRideHistory,
    fetchRidePricing,
    publishRide,
    updateRide,
    type PublishRideInput,
} from '../rides-api';

function fakeApi() {
    return {
        get: vi.fn().mockResolvedValue([]),
        post: vi.fn().mockResolvedValue({}),
        patch: vi.fn().mockResolvedValue({}),
    };
}

const asClient = (api: ReturnType<typeof fakeApi>) => api as unknown as ApiClient;

describe('rides api', () => {
    it('calls each ride route', async () => {
        const api = fakeApi();
        const input = { seats: 2 } as PublishRideInput;

        await fetchRidePricing(asClient(api));
        await fetchMyRides(asClient(api));
        await publishRide(asClient(api), input);
        await updateRide(asClient(api), 'r1', { seats: 3 });
        await cancelRide(asClient(api), 'r1');
        await fetchRideHistory(asClient(api));

        expect(api.get.mock.calls).toEqual([
            ['/rides/pricing'],
            ['/rides/mine'],
            ['/rides/history'],
        ]);
        expect(api.post.mock.calls).toEqual([['/rides', input], ['/rides/r1/cancel']]);
        expect(api.patch).toHaveBeenCalledWith('/rides/r1', { seats: 3 });
    });
});

describe('ride history api', () => {
    it('keeps failing so the page can offer a retry', async () => {
        const api = fakeApi();
        const error = new ApiError('network', 'offline');
        api.get.mockRejectedValue(error);

        await expect(fetchRideHistory(asClient(api))).rejects.toBe(error);
    });
});

describe('places api', () => {
    it('encodes the typed text and returns the suggestions', async () => {
        const api = fakeApi();
        api.get.mockResolvedValue([{ id: '1' }]);

        await expect(searchPlaces(asClient(api), ' Praça Sete & Centro ')).resolves.toEqual({
            status: 'found',
            suggestions: [{ id: '1' }],
        });
        expect(api.get).toHaveBeenCalledWith(
            '/places/autocomplete?q=Pra%C3%A7a%20Sete%20%26%20Centro'
        );
    });

    it('uses the API message when the search is unavailable', async () => {
        const api = fakeApi();
        api.get.mockRejectedValue(
            new ApiError('http', 'Unavailable', {
                status: 503,
                serverMessage: 'A busca de endereço está indisponível no momento.',
            })
        );

        await expect(searchPlaces(asClient(api), 'praça sete')).resolves.toEqual({
            status: 'unavailable',
            message: 'A busca de endereço está indisponível no momento.',
        });
    });

    it('falls back to a generic message on network failures', async () => {
        const api = fakeApi();
        api.get.mockRejectedValue(new ApiError('network', 'offline'));

        const result = await searchPlaces(asClient(api), 'praça sete');
        expect(result.status).toBe('unavailable');
    });
});
