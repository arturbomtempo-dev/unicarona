import { describe, expect, it, vi } from 'vitest';
import { effectScope, ref } from 'vue';

import { useUserMetrics } from '../../composables/useUserMetrics';
import { createApiClient, DEFAULT_MOCKS, type ApiClient } from '../api-client';
import { fetchMyMetrics, formatAverageRating, type UserMetrics } from '../metrics-api';

const metrics = DEFAULT_MOCKS['/metrics/me'] as UserMetrics;

describe('metrics', () => {
    it('requests the authenticated account and supports the explicit mock mode', async () => {
        const get = vi.fn().mockResolvedValue(metrics);
        expect(await fetchMyMetrics({ get } as unknown as ApiClient)).toBe(metrics);
        expect(get).toHaveBeenCalledWith('/metrics/me');
        const api = createApiClient({ baseUrl: '/api', useMock: true });
        expect(await fetchMyMetrics(api)).toEqual(metrics);
    });

    it('formats the received average without inventing a zero rating', () => {
        expect(formatAverageRating(null)).toBe('Sem avaliações');
        expect(formatAverageRating(4.75)).toBe('4,75');
        expect(formatAverageRating(5)).toBe('5,0');
    });

    it('ignores an older response after retrying and recovers from a failure', async () => {
        let resolveOld!: (data: UserMetrics) => void;
        const get = vi.fn().mockReturnValueOnce(
            new Promise((resolve) => {
                resolveOld = resolve;
            })
        );
        const scope = effectScope();
        const resource = scope.run(() =>
            useUserMetrics({ get } as unknown as ApiClient, ref('me'))
        )!;
        expect(resource.state.value.phase).toBe('loading');
        get.mockRejectedValueOnce(new Error('offline'));
        await resource.refresh();
        expect(resource.state.value.phase).toBe('error');
        get.mockResolvedValueOnce(metrics);
        await resource.refresh();
        resolveOld({ ...metrics, passenger: { ...metrics.passenger, totalSpentCents: 999999 } });
        await Promise.resolve();
        expect(resource.state.value).toEqual({ phase: 'done', data: metrics });
        scope.stop();
    });

    it('clears another account metrics and ignores its pending result', async () => {
        let resolveOld!: (data: UserMetrics) => void;
        const get = vi
            .fn()
            .mockReturnValueOnce(
                new Promise((resolve) => {
                    resolveOld = resolve;
                })
            )
            .mockResolvedValue(metrics);
        const userId = ref<string | undefined>('first');
        const scope = effectScope();
        const resource = scope.run(() => useUserMetrics({ get } as unknown as ApiClient, userId))!;
        userId.value = 'second';
        expect(resource.state.value.phase).toBe('loading');
        await Promise.resolve();
        resolveOld({ ...metrics, passenger: { ...metrics.passenger, completedRides: 900 } });
        await Promise.resolve();
        expect(resource.state.value).toEqual({ phase: 'done', data: metrics });
        userId.value = undefined;
        expect(resource.state.value.phase).toBe('loading');
        scope.stop();
    });

    it('keeps the newer metrics when an older request fails late', async () => {
        let rejectOld!: (error: Error) => void;
        const get = vi
            .fn()
            .mockReturnValueOnce(
                new Promise((_resolve, reject) => {
                    rejectOld = reject;
                })
            )
            .mockResolvedValue(metrics);
        const scope = effectScope();
        const resource = scope.run(() =>
            useUserMetrics({ get } as unknown as ApiClient, ref('me'))
        )!;
        await resource.refresh();
        rejectOld(new Error('offline'));
        await Promise.resolve();
        expect(resource.state.value).toEqual({ phase: 'done', data: metrics });
        scope.stop();
    });

    it('ignores a response that arrives after the screen is closed', async () => {
        let resolveLate!: (data: UserMetrics) => void;
        const get = vi.fn().mockReturnValueOnce(
            new Promise((resolve) => {
                resolveLate = resolve;
            })
        );
        const scope = effectScope();
        const resource = scope.run(() =>
            useUserMetrics({ get } as unknown as ApiClient, ref('me'))
        )!;
        scope.stop();
        resolveLate(metrics);
        await Promise.resolve();
        expect(resource.state.value.phase).toBe('loading');
    });
});
