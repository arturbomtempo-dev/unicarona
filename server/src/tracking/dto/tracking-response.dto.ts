import type { RidePlaceResponse } from '../../rides/dto/ride-response.dto.js';
import type { Ride } from '../../rides/rides.table.js';
import type { RideLocation } from '../ride-locations.table.js';
import type { RideRoute } from '../next-leg.js';
import type { PlannedRoute } from '../route-planner.js';
import type { TrackingDriver } from '../tracking.repository.js';
import {
    isSharingLocation,
    LOCATION_EVENT,
    sharingStartsAt,
    trackingChannel,
} from '../tracking-window.js';

export interface TrackedLocationResponse {
    latitude: number;
    longitude: number;
    accuracyMeters: number | null;
    recordedAt: string;
}

export type TrackingViewerRole = 'driver' | 'passenger';

export interface RealtimeConnection {
    url: string;
    key: string;
}

export interface RideTrackingResponse {
    rideId: string;
    viewerRole: TrackingViewerRole;
    status: Ride['status'];
    origin: RidePlaceResponse;
    destination: RidePlaceResponse;
    departureAt: string;
    startedAt: string | null;
    completedAt: string | null;
    sharing: boolean;
    sharingStartsAt: string;
    channel: string;
    event: string;
    realtime: RealtimeConnection | null;
    plannedRoute: RideRoute | null;
    rideRoute: PlannedRoute | null;
    tripDistanceMeters: number | null;
    driver: TrackingDriver | null;
    vehicle: { model: string; plate: string };
    lastLocation: TrackedLocationResponse | null;
    path: TrackedLocationResponse[];
}

export function toTrackedLocation(location: RideLocation): TrackedLocationResponse {
    return {
        latitude: location.location.latitude,
        longitude: location.location.longitude,
        accuracyMeters: location.accuracyMeters,
        recordedAt: location.recordedAt.toISOString(),
    };
}

export function toRideTrackingResponse(
    ride: Ride,
    viewerRole: TrackingViewerRole,
    locations: RideLocation[],
    realtime: RealtimeConnection | null,
    plannedRoute: RideRoute | null,
    rideRoute: PlannedRoute | null,
    tripDistanceMeters: number | null,
    driver: TrackingDriver | null,
    now = new Date()
): RideTrackingResponse {
    const path = locations.map(toTrackedLocation);
    return {
        rideId: ride.id,
        viewerRole,
        status: ride.status,
        origin: { label: ride.originLabel, ...ride.originLocation },
        destination: { label: ride.destinationLabel, ...ride.destinationLocation },
        departureAt: ride.departureAt.toISOString(),
        startedAt: ride.startedAt?.toISOString() ?? null,
        completedAt: ride.completedAt?.toISOString() ?? null,
        sharing: isSharingLocation(ride, now),
        sharingStartsAt: sharingStartsAt(ride).toISOString(),
        channel: trackingChannel(ride),
        event: LOCATION_EVENT,
        realtime,
        plannedRoute,
        rideRoute,
        tripDistanceMeters,
        driver,
        vehicle: { model: ride.vehicleModel, plate: ride.vehiclePlate },
        lastLocation: path.at(-1) ?? null,
        path,
    };
}
