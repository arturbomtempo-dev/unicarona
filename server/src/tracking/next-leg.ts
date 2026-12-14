import type { GeoPoint } from '../rides/geography-point.js';
import type { Ride } from '../rides/rides.table.js';
import type { PlannedRoute } from './route-planner.js';

export type RouteTarget = 'pickup' | 'destination';

export type RideRoute = PlannedRoute & { target: RouteTarget };

export interface NextLeg {
    from: GeoPoint;
    to: GeoPoint;
    target: RouteTarget;
}

const EARTH_RADIUS_METERS = 6_371_000;

export function nextLeg(
    ride: Pick<Ride, 'status' | 'originLocation' | 'destinationLocation'>,
    driver: GeoPoint | null
): NextLeg | null {
    if (ride.status === 'in_progress') {
        return {
            from: driver ?? ride.originLocation,
            to: ride.destinationLocation,
            target: 'destination',
        };
    }
    if (ride.status !== 'published') return null;
    return driver
        ? { from: driver, to: ride.originLocation, target: 'pickup' }
        : { from: ride.originLocation, to: ride.destinationLocation, target: 'destination' };
}

export function distanceMeters(a: GeoPoint, b: GeoPoint): number {
    const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
    const deltaLatitude = toRadians(b.latitude - a.latitude);
    const deltaLongitude = toRadians(b.longitude - a.longitude);
    const haversine =
        Math.sin(deltaLatitude / 2) ** 2 +
        Math.cos(toRadians(a.latitude)) *
            Math.cos(toRadians(b.latitude)) *
            Math.sin(deltaLongitude / 2) ** 2;
    return 2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(haversine));
}
