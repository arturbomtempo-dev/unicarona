import type { ApiClient } from './api-client';

export type MetricsRole = 'driver' | 'passenger';

export interface RoleMetrics {
    completedRides: number;
    averageRating: number | null;
    ratingCount: number;
}

export interface UserMetrics {
    driver: RoleMetrics & {
        passengersTransported: number;
        totalEarnedCents: number;
        monthlyEarningsCents: number;
    };
    passenger: RoleMetrics & { totalSpentCents: number };
    month: { startAt: string; endAt: string; timeZone: string };
}

export function fetchMyMetrics(api: ApiClient): Promise<UserMetrics> {
    return api.get<UserMetrics>('/metrics/me');
}

export function formatAverageRating(value: number | null): string {
    return value === null
        ? 'Sem avaliações'
        : value.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
}
