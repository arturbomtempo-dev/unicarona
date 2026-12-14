import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq } from 'drizzle-orm';
import { DRIZZLE, type Database } from '../database/database.module.js';
import { rideRequests } from '../ride-requests/ride-requests.table.js';
import { rides, type Ride } from '../rides/rides.table.js';
import { users } from '../users/users.table.js';
import { rideLocations, type NewRideLocation, type RideLocation } from './ride-locations.table.js';

export const MAX_PATH_POINTS = 2_000;

export interface TrackingDriver {
    name: string;
    avatarUrl: string | null;
}

@Injectable()
export class TrackingRepository {
    constructor(@Inject(DRIZZLE) private readonly db: Database) {}

    async findRide(id: string): Promise<Ride | undefined> {
        const [ride] = await this.db.select().from(rides).where(eq(rides.id, id)).limit(1);
        return ride;
    }

    async findDriver(driverId: string): Promise<TrackingDriver | undefined> {
        const [driver] = await this.db
            .select({ name: users.name, avatarUrl: users.avatarUrl })
            .from(users)
            .where(eq(users.id, driverId))
            .limit(1);
        return driver;
    }

    async isApprovedPassenger(rideId: string, passengerId: string): Promise<boolean> {
        const [request] = await this.db
            .select({ id: rideRequests.id })
            .from(rideRequests)
            .where(
                and(
                    eq(rideRequests.rideId, rideId),
                    eq(rideRequests.passengerId, passengerId),
                    eq(rideRequests.status, 'approved')
                )
            )
            .limit(1);
        return request !== undefined;
    }

    async record(location: NewRideLocation): Promise<RideLocation> {
        const [created] = await this.db.insert(rideLocations).values(location).returning();
        return created;
    }

    listPath(rideId: string): Promise<RideLocation[]> {
        return this.db
            .select()
            .from(rideLocations)
            .where(eq(rideLocations.rideId, rideId))
            .orderBy(asc(rideLocations.recordedAt))
            .limit(MAX_PATH_POINTS);
    }
}
