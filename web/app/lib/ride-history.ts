import type { RideHistoryEntry, RideHistoryRole } from './rides-api';

export type RideHistoryState =
    | { phase: 'loading' }
    | { phase: 'error'; message: string }
    | { phase: 'done'; rides: RideHistoryEntry[] };

export interface RideHistoryMonth {
    key: string;
    title: string;
    rides: RideHistoryEntry[];
}

const MONTH_TITLE = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' });
const FULL_DATE = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' });

export function rideHistoryDate(ride: RideHistoryEntry): Date {
    return new Date(ride.completedAt ?? ride.departureAt);
}

export function formatFullDate(date: Date): string {
    return FULL_DATE.format(date);
}

function monthTitle(date: Date): string {
    const title = MONTH_TITLE.format(date);
    return `${title.charAt(0).toUpperCase()}${title.slice(1)}`;
}

export const RECENT_RIDES_LIMIT = 3;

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

export function filterRideHistory(
    rides: RideHistoryEntry[],
    role: RideHistoryRole
): RideHistoryEntry[] {
    return rides.filter((ride) => ride.role === role);
}

export function groupRideHistoryByMonth(rides: RideHistoryEntry[]): RideHistoryMonth[] {
    const months: RideHistoryMonth[] = [];
    for (const ride of rides) {
        const date = rideHistoryDate(ride);
        const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        const current = months.at(-1);
        if (current?.key === key) {
            current.rides.push(ride);
        } else {
            months.push({ key, title: monthTitle(date), rides: [ride] });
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
