import { act, renderHook, waitFor } from '@testing-library/react-native';

import { api } from '@/lib/api';
import { DEFAULT_MOCKS } from '@/lib/api-client';
import type { UserMetrics } from '@/lib/metrics-api';
import { useMetrics } from '../use-metrics';

let mockUserId: string | undefined = 'first';

jest.mock('expo-router', () => ({
    useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('@/hooks/use-session', () => ({
    useSession: () => ({ user: mockUserId ? { id: mockUserId } : null }),
}));
jest.mock('@/lib/api', () => ({ api: { get: jest.fn() }, getErrorMessage: () => 'Sem conexão.' }));

const get = api.get as jest.Mock;
const metrics = DEFAULT_MOCKS['/metrics/me'] as UserMetrics;
const withEarnings = (totalEarnedCents: number): UserMetrics => ({
    ...metrics,
    driver: { ...metrics.driver, totalEarnedCents },
});

function deferredMetrics() {
    let resolve!: (value: UserMetrics) => void;
    let reject!: (cause: Error) => void;
    const promise = new Promise<UserMetrics>((done, fail) => {
        resolve = done;
        reject = fail;
    });
    return { promise, resolve, reject };
}

describe('useMetrics', () => {
    beforeEach(() => {
        get.mockReset().mockResolvedValue(metrics);
        mockUserId = 'first';
    });

    it('keeps the latest refresh when an older response arrives later', async () => {
        const old = deferredMetrics();
        get.mockReturnValueOnce(old.promise);
        const { result } = await renderHook(() => useMetrics());
        expect(result.current.state.phase).toBe('loading');
        get.mockResolvedValueOnce(withEarnings(200));
        await act(async () => result.current.refresh());
        await act(async () => old.resolve(withEarnings(100)));
        expect(result.current.state).toEqual({ phase: 'done', data: withEarnings(200) });
    });

    it('ignores both pending data and errors from an account that has changed', async () => {
        const old = deferredMetrics();
        get.mockReturnValueOnce(old.promise);
        const { result, rerender } = await renderHook(() => useMetrics());
        mockUserId = 'second';
        get.mockResolvedValueOnce(withEarnings(300));
        await rerender(undefined);
        await waitFor(() =>
            expect(result.current.state).toEqual({ phase: 'done', data: withEarnings(300) })
        );
        await act(async () => old.reject(new Error('old request failed')));
        expect(result.current.state).toEqual({ phase: 'done', data: withEarnings(300) });
        mockUserId = undefined;
        await rerender(undefined);
        expect(result.current.state.phase).toBe('loading');
        expect(get).toHaveBeenCalledTimes(2);
    });

    it('does not fetch while disabled and ignores a response pending when disabled', async () => {
        const pending = deferredMetrics();
        get.mockReturnValueOnce(pending.promise);
        const { result, rerender } = await renderHook(
            ({ enabled }: { enabled: boolean }) => useMetrics(enabled),
            {
                initialProps: { enabled: false },
            }
        );
        expect(get).not.toHaveBeenCalled();
        await act(async () => result.current.refresh());
        expect(get).not.toHaveBeenCalled();
        await rerender({ enabled: true });
        expect(get).toHaveBeenCalledTimes(1);
        await rerender({ enabled: false });
        await act(async () => pending.resolve(withEarnings(500)));
        expect(result.current.state.phase).toBe('loading');
        await rerender({ enabled: true });
        await waitFor(() => expect(result.current.state).toEqual({ phase: 'done', data: metrics }));
    });

    it('leaves focus refresh to the caller when explicitly configured', async () => {
        const { result } = await renderHook(() => useMetrics(true, { refreshOnFocus: false }));
        expect(get).not.toHaveBeenCalled();
        await act(async () => result.current.refresh());
        expect(result.current.state).toEqual({ phase: 'done', data: metrics });
        expect(get).toHaveBeenCalledTimes(1);
    });
});
