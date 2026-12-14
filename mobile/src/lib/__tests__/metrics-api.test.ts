import { createApiClient, DEFAULT_MOCKS, type ApiClient } from '../api-client';
import { fetchMyMetrics, formatAverageRating } from '../metrics-api';

describe('metrics api', () => {
    it('requests the authenticated account and supports the explicit mock mode', async () => {
        const metrics = DEFAULT_MOCKS['/metrics/me'];
        const get = jest.fn().mockResolvedValue(metrics);
        expect(await fetchMyMetrics({ get } as unknown as ApiClient)).toBe(metrics);
        expect(get).toHaveBeenCalledWith('/metrics/me');
        const api = createApiClient({ baseUrl: 'https://api.test', useMock: true });
        expect(await fetchMyMetrics(api)).toEqual(metrics);
    });

    it('formats received averages while preserving the absence of ratings', () => {
        expect(formatAverageRating(null)).toBe('Sem avaliações');
        expect(formatAverageRating(4.75)).toBe('4,75');
        expect(formatAverageRating(5)).toBe('5,0');
    });
});
