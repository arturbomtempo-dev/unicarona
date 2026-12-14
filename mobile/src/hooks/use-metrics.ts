import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { useSession } from '@/hooks/use-session';
import { api, getErrorMessage } from '@/lib/api';
import { fetchMyMetrics, type UserMetrics } from '@/lib/metrics-api';

export type MetricsState =
    | { phase: 'loading' }
    | { phase: 'error'; message: string }
    | { phase: 'done'; data: UserMetrics };

export function useMetrics(enabled = true, { refreshOnFocus = true } = {}) {
    const { user } = useSession();
    const userId = user?.id;
    const generation = useRef(0);
    const [result, setResult] = useState<{ userId: string; state: MetricsState } | null>(null);

    const refresh = useCallback(async () => {
        const requestId = ++generation.current;
        if (!userId || !enabled) return;
        setResult({ userId, state: { phase: 'loading' } });
        try {
            const data = await fetchMyMetrics(api);
            if (generation.current === requestId) {
                setResult({ userId, state: { phase: 'done', data } });
            }
        } catch (cause) {
            if (generation.current === requestId) {
                setResult({ userId, state: { phase: 'error', message: getErrorMessage(cause) } });
            }
        }
    }, [enabled, userId]);

    useFocusEffect(
        useCallback(() => {
            if (refreshOnFocus) void refresh();
            return () => {
                generation.current += 1;
            };
        }, [refresh, refreshOnFocus])
    );

    const state: MetricsState =
        enabled && result && result.userId === userId ? result.state : { phase: 'loading' };

    return { state, refresh };
}
