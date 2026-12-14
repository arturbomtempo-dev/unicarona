import { ConflictException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { RIDE_NOT_FOUND_MESSAGE } from '../rides/rides.service.js';
import type { RecordLocationDto } from './dto/location.dto.js';
import {
    toRideTrackingResponse,
    type RealtimeConnection,
    toTrackedLocation,
    type RideTrackingResponse,
    type TrackedLocationResponse,
} from './dto/tracking-response.dto.js';
import { LocationBroadcaster } from './location-broadcaster.js';
import { REALTIME_CONNECTION } from './realtime-connection.js';
import { distanceMeters, nextLeg, type RideRoute, type RouteTarget } from './next-leg.js';
import { RoutePlanner, type PlannedRoute } from './route-planner.js';
import type { GeoPoint } from '../rides/geography-point.js';
import type { Ride } from '../rides/rides.table.js';
import { TrackingRepository } from './tracking.repository.js';
import { isSharingLocation, SHARING_LEAD_MINUTES, trackingChannel } from './tracking-window.js';

const MAX_CACHED_ROUTES = 500;
const REROUTE_DISTANCE_METERS = 150;

interface CachedRoute {
    target: RouteTarget;
    from: GeoPoint;
    route: RideRoute;
}

export const SHARING_CLOSED_MESSAGE =
    `A localização só é compartilhada de ${SHARING_LEAD_MINUTES} minutos antes da saída ` +
    'até o fim da corrida.';

@Injectable()
export class TrackingService {
    private readonly logger = new Logger(TrackingService.name);

    constructor(
        private readonly tracking: TrackingRepository,
        private readonly broadcaster: LocationBroadcaster,
        @Inject(REALTIME_CONNECTION) private readonly realtime: RealtimeConnection | null,
        private readonly routes: RoutePlanner
    ) {}

    private readonly plannedRoutes = new Map<string, CachedRoute>();
    private readonly pickupToDestination = new Map<string, PlannedRoute>();

    private async pickupToDestinationFor(ride: Ride): Promise<PlannedRoute | null> {
        if (ride.status !== 'published' && ride.status !== 'in_progress') return null;
        const cached = this.pickupToDestination.get(ride.id);
        if (cached) return cached;
        const route = await this.routes.plan(ride.originLocation, ride.destinationLocation);
        if (route) {
            if (this.pickupToDestination.size >= MAX_CACHED_ROUTES) {
                this.pickupToDestination.delete(this.pickupToDestination.keys().next().value!);
            }
            this.pickupToDestination.set(ride.id, route);
        }
        return route;
    }

    private async plannedRouteFor(ride: Ride, driver: GeoPoint | null): Promise<RideRoute | null> {
        const leg = nextLeg(ride, driver);
        if (!leg) return null;
        if (leg.from === ride.originLocation && leg.target === 'destination') {
            const trip = await this.pickupToDestinationFor(ride);
            return trip ? { ...trip, target: 'destination' } : null;
        }

        const cached = this.plannedRoutes.get(ride.id);
        if (
            cached?.target === leg.target &&
            distanceMeters(cached.from, leg.from) < REROUTE_DISTANCE_METERS
        ) {
            return cached.route;
        }

        const planned = await this.routes.plan(leg.from, leg.to);
        if (!planned) return cached?.target === leg.target ? cached.route : null;

        const route = { ...planned, target: leg.target };
        this.plannedRoutes.delete(ride.id);
        if (this.plannedRoutes.size >= MAX_CACHED_ROUTES) {
            this.plannedRoutes.delete(this.plannedRoutes.keys().next().value!);
        }
        this.plannedRoutes.set(ride.id, { target: leg.target, from: leg.from, route });
        return route;
    }

    async record(
        driverId: string,
        rideId: string,
        dto: RecordLocationDto
    ): Promise<TrackedLocationResponse> {
        const ride = await this.tracking.findRide(rideId);
        if (!ride || ride.driverId !== driverId) {
            throw new NotFoundException(RIDE_NOT_FOUND_MESSAGE);
        }
        if (!isSharingLocation(ride)) {
            throw new ConflictException(SHARING_CLOSED_MESSAGE);
        }

        const recorded = toTrackedLocation(
            await this.tracking.record({
                id: randomUUID(),
                rideId,
                location: { latitude: dto.latitude, longitude: dto.longitude },
                accuracyMeters: dto.accuracyMeters,
            })
        );
        await this.broadcaster.publish(trackingChannel(ride), recorded).catch((error: unknown) => {
            this.logger.warn(
                `Location broadcast failed: ${error instanceof Error ? error.message : 'unknown'}`
            );
        });
        return recorded;
    }

    async find(userId: string, rideId: string): Promise<RideTrackingResponse> {
        const ride = await this.tracking.findRide(rideId);
        if (!ride) {
            throw new NotFoundException(RIDE_NOT_FOUND_MESSAGE);
        }
        const isDriver = ride.driverId === userId;
        if (!isDriver && !(await this.tracking.isApprovedPassenger(rideId, userId))) {
            throw new NotFoundException(RIDE_NOT_FOUND_MESSAGE);
        }
        const path = await this.tracking.listPath(rideId);
        const driver = path.at(-1)?.location ?? null;
        const plannedRoute = await this.plannedRouteFor(ride, driver);
        const [tripRoute, driverProfile] = await Promise.all([
            this.pickupToDestinationFor(ride),
            this.tracking.findDriver(ride.driverId),
        ]);
        const rideRoute = plannedRoute?.target === 'pickup' ? tripRoute : null;
        return toRideTrackingResponse(
            ride,
            isDriver ? 'driver' : 'passenger',
            path,
            this.realtime,
            plannedRoute,
            rideRoute,
            tripRoute?.distanceMeters ?? null,
            driverProfile ?? null
        );
    }
}
