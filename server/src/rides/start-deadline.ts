import type { Ride } from './rides.table.js';

export const START_TOLERANCE_MINUTES = 15;

const START_TOLERANCE_MS = START_TOLERANCE_MINUTES * 60_000;

export function startDeadline(ride: Pick<Ride, 'departureAt'>): Date {
    return new Date(ride.departureAt.getTime() + START_TOLERANCE_MS);
}

export function isPastStartDeadline(ride: Pick<Ride, 'departureAt'>, now = new Date()): boolean {
    return now.getTime() > startDeadline(ride).getTime();
}

export function latestNoShowDeparture(now: Date): Date {
    return new Date(now.getTime() - START_TOLERANCE_MS);
}
