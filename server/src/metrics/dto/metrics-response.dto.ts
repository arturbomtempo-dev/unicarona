export interface RoleMetrics {
    completedRides: number;
    averageRating: number | null;
    ratingCount: number;
}

export interface DriverMetrics extends RoleMetrics {
    passengersTransported: number;
    totalEarnedCents: number;
    monthlyEarningsCents: number;
}

export interface PassengerMetrics extends RoleMetrics {
    totalSpentCents: number;
}

export interface MetricsResponse {
    driver: DriverMetrics;
    passenger: PassengerMetrics;
    month: {
        startAt: string;
        endAt: string;
        timeZone: string;
    };
}
