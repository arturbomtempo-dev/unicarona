import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { useSession } from '@/hooks/use-session';
import { api, getErrorMessage } from '@/lib/api';
import { fetchRideHistory, type RideHistoryEntry } from '@/lib/rides-api';

export type RideHistoryState =
    | { phase: 'loading' }
    | { phase: 'error'; message: string }
    | { phase: 'done'; rides: RideHistoryEntry[] };

export function useRideHistory() {
    const { user } = useSession();
    const userId = user?.id;
    const generation = useRef(0);
    const [result, setResult] = useState<{ userId: string; state: RideHistoryState } | null>(null);

    const refresh = useCallback(async () => {
        const requestId = ++generation.current;
        if (!userId) return;
        setResult({ userId, state: { phase: 'loading' } });
        try {
            const rides = await fetchRideHistory(api);
            if (generation.current === requestId) {
                setResult({ userId, state: { phase: 'done', rides } });
            }
        } catch (cause) {
            if (generation.current === requestId) {
                setResult({ userId, state: { phase: 'error', message: getErrorMessage(cause) } });
            }
        }
    }, [userId]);

    useFocusEffect(
        useCallback(() => {
            void refresh();
            return () => {
                generation.current += 1;
            };
        }, [refresh])
    );

    const state: RideHistoryState =
        result && result.userId === userId ? result.state : { phase: 'loading' };

    return { state, refresh };
}
