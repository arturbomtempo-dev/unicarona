import type { ApiClient } from '@/lib/api-client';

export function useApi(): ApiClient {
    return useNuxtApp().$api;
}
