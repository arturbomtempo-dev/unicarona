import { Inject, Injectable } from '@nestjs/common';
import { and, asc, desc, eq, inArray, or } from 'drizzle-orm';
import { DRIZZLE, type Database } from '../database/database.module.js';
import { rideRequests } from '../ride-requests/ride-requests.table.js';
import { rides, type Ride } from '../rides/rides.table.js';
import { users } from '../users/users.table.js';
import type { RatingPerson } from './dto/rating-response.dto.js';
import { ratings, type NewRating, type Rating } from './ratings.table.js';

const UNIQUE_VIOLATION = '23505';

export class RatingAlreadyExistsError extends Error {}

const personColumns = {
    id: users.id,
    name: users.name,
    university: users.university,
    avatarUrl: users.avatarUrl,
};

function isUniqueViolation(error: unknown): boolean {
    let current: unknown = error;
    while (typeof current === 'object' && current !== null) {
        if ((current as { code?: unknown }).code === UNIQUE_VIOLATION) return true;
        current = (current as { cause?: unknown }).cause;
    }
    return false;
}

@Injectable()
export class RatingsRepository {
    constructor(@Inject(DRIZZLE) private readonly db: Database) {}

    async findRide(rideId: string): Promise<Ride | null> {
        const [ride] = await this.db.select().from(rides).where(eq(rides.id, rideId)).limit(1);
        return ride ?? null;
    }

    listCompletedRidesOf(userId: string, limit: number): Promise<Ride[]> {
        const approvedRideIds = this.db
            .select({ rideId: rideRequests.rideId })
            .from(rideRequests)
            .where(and(eq(rideRequests.passengerId, userId), eq(rideRequests.status, 'approved')));
        return this.db
            .select()
            .from(rides)
            .where(
                and(
                    eq(rides.status, 'completed'),
                    or(eq(rides.driverId, userId), inArray(rides.id, approvedRideIds))
                )
            )
            .orderBy(desc(rides.completedAt))
            .limit(limit);
    }

    async findDriver(driverId: string): Promise<RatingPerson | null> {
        const [driver] = await this.db
            .select(personColumns)
            .from(users)
            .where(eq(users.id, driverId))
            .limit(1);
        return driver ?? null;
    }

    listApprovedPassengers(rideId: string): Promise<RatingPerson[]> {
        return this.db
            .select(personColumns)
            .from(rideRequests)
            .innerJoin(users, eq(users.id, rideRequests.passengerId))
            .where(and(eq(rideRequests.rideId, rideId), eq(rideRequests.status, 'approved')))
            .orderBy(asc(rideRequests.createdAt));
    }

    listByRater(rideId: string, raterId: string): Promise<Rating[]> {
        return this.db
            .select()
            .from(ratings)
            .where(and(eq(ratings.rideId, rideId), eq(ratings.raterId, raterId)));
    }

    listGivenBy(raterId: string, limit: number): Promise<Rating[]> {
        return this.db
            .select()
            .from(ratings)
            .where(eq(ratings.raterId, raterId))
            .orderBy(desc(ratings.createdAt))
            .limit(limit);
    }

    async insert(rating: NewRating): Promise<Rating> {
        try {
            const [created] = await this.db.insert(ratings).values(rating).returning();
            return created;
        } catch (error) {
            if (isUniqueViolation(error)) throw new RatingAlreadyExistsError();
            throw error;
        }
    }
}
