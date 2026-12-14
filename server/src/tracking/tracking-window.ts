import type { Ride } from '../rides/rides.table.js';
import { startDeadline } from '../rides/start-deadline.js';

export const SHARING_LEAD_MINUTES = 10;
export const LOCATION_EVENT = 'location';

export function sharingStartsAt(ride: Pick<Ride, 'departureAt'>): Date {
    return new Date(ride.departureAt.getTime() - SHARING_LEAD_MINUTES * 60_000);
}

export function isSharingLocation(
    ride: Pick<Ride, 'status' | 'departureAt'>,
    now = new Date()
): boolean {
    if (ride.status === 'in_progress') return true;
    if (ride.status !== 'published') return false;
    return (
        now.getTime() >= sharingStartsAt(ride).getTime() &&
        now.getTime() <= startDeadline(ride).getTime()
    );
}

export function trackingChannel(ride: Pick<Ride, 'trackingToken'>): string {
    return `ride-tracking:${ride.trackingToken}`;
}
