import { formatMonthYear, monthOf } from './calendar';
import type { RideHistoryEntry, RideHistoryRole } from './rides-api';
import { RIDE_HISTORY_ROUTE } from './routes';

const RECENT_RIDES_LIMIT = 3;

export function rideHistoryHref(role: RideHistoryRole) {
    return { pathname: RIDE_HISTORY_ROUTE, params: { role } } as const;
}

export function recentRideHistory(rides: RideHistoryEntry[], role: RideHistoryRole) {
    const completed = rides
        .filter((ride) => ride.role === role && ride.status === 'completed')
        .sort(
            (first, second) => rideHistoryDate(second).getTime() - rideHistoryDate(first).getTime()
        );
    return {
        rides: completed.slice(0, RECENT_RIDES_LIMIT),
        hasMore: completed.length > RECENT_RIDES_LIMIT,
    };
}

export interface RideHistoryMonth {
    key: string;
    title: string;
    rides: RideHistoryEntry[];
}

export function rideHistoryDate(ride: RideHistoryEntry): Date {
    return new Date(ride.completedAt ?? ride.departureAt);
}

export function filterRideHistory(
    rides: RideHistoryEntry[],
    role: RideHistoryRole
): RideHistoryEntry[] {
    return rides.filter((ride) => ride.role === role);
}

export function groupRideHistoryByMonth(rides: RideHistoryEntry[]): RideHistoryMonth[] {
    const months: RideHistoryMonth[] = [];
    for (const ride of rides) {
        const month = monthOf(rideHistoryDate(ride));
        const key = `${month.year}-${String(month.month + 1).padStart(2, '0')}`;
        const current = months.at(-1);
        if (current?.key === key) {
            current.rides.push(ride);
        } else {
            months.push({ key, title: formatMonthYear(month), rides: [ride] });
        }
    }
    return months;
}

export function rideHistoryAmountCents(ride: RideHistoryEntry): number {
    return ride.role === 'driver' ? (ride.earnedCents ?? 0) : ride.price.totalCents;
}

export function rideHistoryCounterpart(ride: RideHistoryEntry): string | null {
    if (ride.role === 'passenger') return `por ${ride.driver.name}`;

    const [first, second, ...others] = ride.passengers.map((passenger) => passenger.name);
    if (!first) return null;
    if (!second) return `com ${first}`;
    if (others.length === 0) return `com ${first} e ${second}`;
    return `com ${first} e mais ${others.length + 1}`;
}

export type RideHistoryRatingStatus = 'pending' | 'rated';

export function rideHistoryRatingStatus(ride: RideHistoryEntry): RideHistoryRatingStatus | null {
    if (ride.pendingRatingCount > 0) return 'pending';
    return ride.myRatings.length > 0 ? 'rated' : null;
}

export function rideHistoryRateeName(ride: RideHistoryEntry, rateeId: string): string {
    if (ride.driver.id === rateeId) return ride.driver.name;
    return ride.passengers.find((passenger) => passenger.id === rateeId)?.name ?? 'Participante';
}

export function rideHistoryRateLabel(ride: RideHistoryEntry): string {
    if (ride.role === 'passenger') return 'Avaliar motorista';
    return ride.pendingRatingCount === 1 ? 'Avaliar passageiro' : 'Avaliar passageiros';
}
