import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { and, asc, count, desc, eq, inArray } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { DRIZZLE, type Database } from '../database/database.module.js';
import { notificationOutbox } from '../notifications/notification-outbox.table.js';
import { payments } from '../payments/payments.table.js';
import { rides } from '../rides/rides.table.js';
import { users } from '../users/users.table.js';
import type { RideRequestRow } from './dto/ride-request-response.dto.js';
import { rideRequests, type NewRideRequest, type RideRequest } from './ride-requests.table.js';

const UNIQUE_VIOLATION = '23505';
const ACTIVE_REQUEST_STATUSES: RideRequest['status'][] = ['pending', 'approved'];

export class ActiveRideRequestExistsError extends Error {}
export class RideRequestNoSeatsError extends Error {}

const drivers = alias(users, 'ride_request_drivers');
const passengers = alias(users, 'ride_request_passengers');

function isUniqueViolation(error: unknown): boolean {
    let current: unknown = error;
    while (typeof current === 'object' && current !== null) {
        if ((current as { code?: unknown }).code === UNIQUE_VIOLATION) {
            return true;
        }
        current = (current as { cause?: unknown }).cause;
    }
    return false;
}

const requestRow = {
    request: rideRequests,
    ride: rides,
    driver: {
        id: drivers.id,
        name: drivers.name,
        university: drivers.university,
        avatarUrl: drivers.avatarUrl,
    },
    payment: {
        status: payments.status,
        amountCents: payments.amountCents,
        expiresAt: payments.expiresAt,
    },
    passenger: {
        id: passengers.id,
        name: passengers.name,
        university: passengers.university,
        avatarUrl: passengers.avatarUrl,
    },
};

@Injectable()
export class RideRequestsRepository {
    constructor(@Inject(DRIZZLE) private readonly db: Database) {}

    private withPeople() {
        return this.db
            .select(requestRow)
            .from(rideRequests)
            .innerJoin(rides, eq(rides.id, rideRequests.rideId))
            .innerJoin(drivers, eq(drivers.id, rides.driverId))
            .innerJoin(passengers, eq(passengers.id, rideRequests.passengerId))
            .leftJoin(payments, eq(payments.requestId, rideRequests.id));
    }

    async createForPassenger(request: NewRideRequest, departingAfter: Date): Promise<RideRequest> {
        return this.db.transaction(async (tx) => {
            const [ride] = await tx
                .select()
                .from(rides)
                .where(eq(rides.id, request.rideId))
                .for('update')
                .limit(1);
            if (!ride) throw new RideMissingError();
            if (ride.driverId === request.passengerId) throw new OwnRideRequestError();
            if (ride.status !== 'published') throw new RideRequestRideNotOpenError();
            const [driver] = await tx
                .select({ status: users.status })
                .from(users)
                .where(eq(users.id, ride.driverId))
                .limit(1);
            if (driver?.status !== 'active') throw new RideRequestRideNotOpenError();
            if (ride.departureAt.getTime() <= departingAfter.getTime()) {
                throw new RideDepartureTooSoonError();
            }

            const [existing] = await tx
                .select()
                .from(rideRequests)
                .where(
                    and(
                        eq(rideRequests.rideId, ride.id),
                        eq(rideRequests.passengerId, request.passengerId),
                        inArray(rideRequests.status, ACTIVE_REQUEST_STATUSES)
                    )
                )
                .limit(1);
            if (existing) throw new ActiveRideRequestExistsError();

            const [reserved] = await tx
                .select({ total: count() })
                .from(rideRequests)
                .where(
                    and(
                        eq(rideRequests.rideId, ride.id),
                        inArray(rideRequests.status, ACTIVE_REQUEST_STATUSES)
                    )
                );
            if (Number(reserved?.total ?? 0) >= ride.seats) throw new RideRequestNoSeatsError();

            try {
                const [created] = await tx.insert(rideRequests).values(request).returning();
                await tx.insert(notificationOutbox).values({
                    id: randomUUID(),
                    requestId: created.id,
                    rideId: ride.id,
                    recipientId: ride.driverId,
                    type: 'requested',
                });
                return created;
            } catch (error) {
                if (isUniqueViolation(error)) throw new ActiveRideRequestExistsError();
                throw error;
            }
        });
    }

    async findDetailedById(id: string): Promise<RideRequestRow | undefined> {
        const [row] = await this.withPeople().where(eq(rideRequests.id, id)).limit(1);
        return row;
    }

    listByPassenger(passengerId: string): Promise<RideRequestRow[]> {
        return this.withPeople()
            .where(eq(rideRequests.passengerId, passengerId))
            .orderBy(desc(rideRequests.createdAt), asc(rideRequests.id));
    }

    listIncomingByDriver(driverId: string): Promise<RideRequestRow[]> {
        return this.withPeople()
            .where(eq(rides.driverId, driverId))
            .orderBy(desc(rideRequests.createdAt), asc(rideRequests.id));
    }

    async approveForDriver(requestId: string, driverId: string): Promise<RideRequest> {
        return this.db.transaction(async (tx) => {
            const [row] = await tx
                .select({
                    requestId: rideRequests.id,
                    requestStatus: rideRequests.status,
                    rideId: rides.id,
                    rideStatus: rides.status,
                    seats: rides.seats,
                    driverId: rides.driverId,
                    passengerId: rideRequests.passengerId,
                })
                .from(rideRequests)
                .innerJoin(rides, eq(rides.id, rideRequests.rideId))
                .where(eq(rideRequests.id, requestId))
                .for('update')
                .limit(1);

            if (!row) {
                throw new RideRequestNotFoundError();
            }
            if (row.driverId !== driverId) {
                throw new RideRequestOwnershipError();
            }
            if (row.requestStatus !== 'pending') {
                throw new RideRequestNotPendingError();
            }
            if (row.rideStatus !== 'published') {
                throw new RideRequestRideNotOpenError();
            }

            await tx
                .select({ id: rides.id })
                .from(rides)
                .where(eq(rides.id, row.rideId))
                .for('update')
                .limit(1);

            const [approvedCount] = await tx
                .select({ total: count() })
                .from(rideRequests)
                .where(
                    and(eq(rideRequests.rideId, row.rideId), eq(rideRequests.status, 'approved'))
                );

            if (Number(approvedCount?.total ?? 0) >= row.seats) {
                throw new RideRequestNoSeatsError();
            }

            const [updated] = await tx
                .update(rideRequests)
                .set({ status: 'approved', respondedAt: new Date() })
                .where(and(eq(rideRequests.id, requestId), eq(rideRequests.status, 'pending')))
                .returning();

            if (!updated) {
                throw new RideRequestNotPendingError();
            }
            return updated;
        });
    }

    async enqueueApprovedNotification(requestId: string): Promise<void> {
        const [row] = await this.db
            .select({ rideId: rideRequests.rideId, passengerId: rideRequests.passengerId })
            .from(rideRequests)
            .where(and(eq(rideRequests.id, requestId), eq(rideRequests.status, 'approved')))
            .limit(1);
        if (!row) return;
        await this.db
            .insert(notificationOutbox)
            .values({
                id: randomUUID(),
                requestId,
                rideId: row.rideId,
                recipientId: row.passengerId,
                type: 'approved',
            })
            .onConflictDoNothing();
    }

    async revertApproval(requestId: string): Promise<void> {
        await this.db
            .update(rideRequests)
            .set({ status: 'pending', respondedAt: null })
            .where(and(eq(rideRequests.id, requestId), eq(rideRequests.status, 'approved')));
    }

    async rejectForDriver(requestId: string, driverId: string): Promise<RideRequest> {
        return this.db.transaction(async (tx) => {
            const [row] = await tx
                .select({
                    requestStatus: rideRequests.status,
                    driverId: rides.driverId,
                    rideStatus: rides.status,
                    rideId: rides.id,
                    passengerId: rideRequests.passengerId,
                })
                .from(rideRequests)
                .innerJoin(rides, eq(rides.id, rideRequests.rideId))
                .where(eq(rideRequests.id, requestId))
                .for('update')
                .limit(1);

            if (!row) {
                throw new RideRequestNotFoundError();
            }
            if (row.driverId !== driverId) {
                throw new RideRequestOwnershipError();
            }
            if (row.requestStatus !== 'pending') {
                throw new RideRequestNotPendingError();
            }
            if (row.rideStatus !== 'published') {
                throw new RideRequestRideNotOpenError();
            }

            const [updated] = await tx
                .update(rideRequests)
                .set({ status: 'rejected', respondedAt: new Date() })
                .where(and(eq(rideRequests.id, requestId), eq(rideRequests.status, 'pending')))
                .returning();

            if (!updated) {
                throw new RideRequestNotPendingError();
            }
            await tx.insert(notificationOutbox).values({
                id: randomUUID(),
                requestId: updated.id,
                rideId: row.rideId,
                recipientId: row.passengerId,
                type: 'rejected',
            });
            return updated;
        });
    }

    async cancelForPassenger(requestId: string, passengerId: string): Promise<RideRequest> {
        return this.db.transaction(async (tx) => {
            const [row] = await tx
                .select({
                    requestStatus: rideRequests.status,
                    passengerId: rideRequests.passengerId,
                    rideStatus: rides.status,
                    rideId: rides.id,
                    driverId: rides.driverId,
                })
                .from(rideRequests)
                .innerJoin(rides, eq(rides.id, rideRequests.rideId))
                .where(eq(rideRequests.id, requestId))
                .for('update')
                .limit(1);

            if (!row) {
                throw new RideRequestNotFoundError();
            }
            if (row.passengerId !== passengerId) {
                throw new RideRequestOwnershipError();
            }
            if (row.requestStatus !== 'pending' && row.requestStatus !== 'approved') {
                throw new RideRequestNotCancellableError();
            }
            if (row.rideStatus !== 'published') {
                throw new RideRequestCancelClosedError();
            }

            const [updated] = await tx
                .update(rideRequests)
                .set({ status: 'cancelled' })
                .where(
                    and(
                        eq(rideRequests.id, requestId),
                        inArray(rideRequests.status, ACTIVE_REQUEST_STATUSES)
                    )
                )
                .returning();

            if (!updated) {
                throw new RideRequestNotCancellableError();
            }
            await tx.insert(notificationOutbox).values({
                id: randomUUID(),
                requestId: updated.id,
                rideId: row.rideId,
                recipientId: row.driverId,
                type: 'request_cancelled',
            });
            return updated;
        });
    }
}

export class RideRequestNotFoundError extends Error {}
export class RideRequestOwnershipError extends Error {}
export class RideRequestNotPendingError extends Error {}
export class RideRequestRideNotOpenError extends Error {}
export class RideRequestNotCancellableError extends Error {}
export class RideRequestCancelClosedError extends Error {}
export class RideMissingError extends Error {}
export class OwnRideRequestError extends Error {}
export class RideDepartureTooSoonError extends Error {}
