import { computed, onScopeDispose, shallowRef, watch, type Ref } from 'vue';

import { getErrorMessage, type ApiClient } from '@/lib/api-client';
import { fetchMyMetrics, type UserMetrics } from '@/lib/metrics-api';

export type MetricsState =
    | { phase: 'loading' }
    | { phase: 'error'; message: string }
    | { phase: 'done'; data: UserMetrics };

export function useUserMetrics(api: ApiClient, userId: Readonly<Ref<string | undefined>>) {
    let generation = 0;
    const result = shallowRef<{ userId: string; state: MetricsState } | null>(null);

    async function refresh() {
        const requestId = ++generation;
        const owner = userId.value;
        if (!owner) return;
        result.value = { userId: owner, state: { phase: 'loading' } };
        try {
            const data = await fetchMyMetrics(api);
            if (generation === requestId) {
                result.value = { userId: owner, state: { phase: 'done', data } };
            }
        } catch (cause) {
            if (generation === requestId) {
                result.value = {
                    userId: owner,
                    state: { phase: 'error', message: getErrorMessage(cause) },
                };
            }
        }
    }

    watch(userId, () => void refresh(), { immediate: true, flush: 'sync' });
    onScopeDispose(() => {
        generation += 1;
    });

    const state = computed<MetricsState>(() =>
        result.value?.userId === userId.value && result.value
            ? result.value.state
            : { phase: 'loading' }
    );

    return { state, refresh };
}
