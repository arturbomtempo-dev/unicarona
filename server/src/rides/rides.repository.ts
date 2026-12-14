import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
    and,
    asc,
    count,
    desc,
    eq,
    gt,
    inArray,
    isNotNull,
    lte,
    ne,
    or,
    sql,
    type SQL,
    type SQLWrapper,
} from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { DRIZZLE, type Database } from '../database/database.module.js';
import {
    notificationOutbox,
    type NotificationOutboxEvent,
} from '../notifications/notification-outbox.table.js';
import { payments } from '../payments/payments.table.js';
import { ratings } from '../ratings/ratings.table.js';
import { rideRequests } from '../ride-requests/ride-requests.table.js';
import { users } from '../users/users.table.js';
import type {
    RideHistoryPerson,
    RideHistoryRating,
    RideHistoryRole,
    RideHistoryRow,
} from './dto/ride-history-response.dto.js';
import type { ActiveRequestStatus, RideSearchRow } from './dto/ride-search-response.dto.js';
import { RIDE_TIME_ZONE } from './dto/ride-search.dto.js';
import type { GeoPoint } from './geography-point.js';
import { rides, type NewRide, type Ride } from './rides.table.js';
import { latestNoShowDeparture } from './start-deadline.js';

export class RideSeatsBelowApprovedError extends Error {}

const NO_SHOW_BATCH_SIZE = 20;

type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

const reservedRequestCount = (rideId: SQLWrapper): SQL<number> =>
    sql<number>`(
        select count(*)::int
        from ${rideRequests}
        where ${rideRequests.rideId} = ${rideId}
          and ${rideRequests.status} in ('pending', 'approved')
    )`;

const activeRequestStatusOf = (rideId: SQLWrapper, passengerId: string) =>
    sql<ActiveRequestStatus | null>`(
        select ${rideRequests.status}
        from ${rideRequests}
        where ${rideRequests.rideId} = ${rideId}
          and ${rideRequests.passengerId} = ${passengerId}
          and ${rideRequests.status} in ('pending', 'approved')
        limit 1
    )`;

const approvedPassengersOf = (rideId: SQLWrapper): SQL<RideHistoryPerson[]> =>
    sql<RideHistoryPerson[]>`coalesce((
        select json_agg(
            json_build_object(
                'id', ${users.id},
                'name', ${users.name},
                'avatarUrl', ${users.avatarUrl}
            )
            order by ${rideRequests.createdAt}, ${users.id}
        )
        from ${rideRequests}
        inner join ${users} on ${users.id} = ${rideRequests.passengerId}
        where ${rideRequests.rideId} = ${rideId}
          and ${rideRequests.status} = 'approved'
    ), '[]'::json)`;

const paidDriverShareOf = (rideId: SQLWrapper): SQL<number> =>
    sql<number>`(
        select coalesce(sum(${payments.driverShareCents}), 0)::int
        from ${payments}
        inner join ${rideRequests} on ${rideRequests.id} = ${payments.requestId}
        where ${rideRequests.rideId} = ${rideId}
          and ${rideRequests.status} = 'approved'
          and ${payments.status} = 'paid'
    )`;

const parseJson = <T>(value: unknown): T =>
    (typeof value === 'string' ? JSON.parse(value) : value) as T;

const ACTIVE_STATUSES: Ride['status'][] = ['published', 'in_progress'];

export interface RideSearchCriteria {
    passengerId: string;
    origin: GeoPoint;
    destination: GeoPoint;
    date: string;
    departingAfter: Date;
    radiusMeters: number;
    limit: number;
}

const geographyOf = ({ latitude, longitude }: GeoPoint): SQL =>
    sql`ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)::geography`;

const startOfDay = (date: string, daysAfter = 0): SQL =>
    sql`((${date}::date + ${daysAfter}::integer)::timestamp AT TIME ZONE ${RIDE_TIME_ZONE})`;

@Injectable()
export class RidesRepository {
    constructor(@Inject(DRIZZLE) private readonly db: Database) {}

    async create(ride: NewRide): Promise<Ride> {
        const [created] = await this.db.insert(rides).values(ride).returning();
        return created;
    }

    async findOwned(id: string, driverId: string): Promise<Ride | undefined> {
        const [ride] = await this.db
            .select()
            .from(rides)
            .where(and(eq(rides.id, id), eq(rides.driverId, driverId)))
            .limit(1);
        return ride;
    }

    async findById(id: string): Promise<Ride | undefined> {
        const [ride] = await this.db.select().from(rides).where(eq(rides.id, id)).limit(1);
        return ride;
    }

    listNoShow(now: Date): Promise<Pick<Ride, 'id'>[]> {
        return this.db
            .select({ id: rides.id })
            .from(rides)
            .where(
                and(
                    eq(rides.status, 'published'),
                    lte(rides.departureAt, latestNoShowDeparture(now))
                )
            )
            .orderBy(asc(rides.departureAt))
            .limit(NO_SHOW_BATCH_SIZE);
    }

    listUnsettledNoShow(): Promise<Pick<Ride, 'id'>[]> {
        return this.db
            .selectDistinct({ id: rides.id })
            .from(rides)
            .innerJoin(rideRequests, eq(rideRequests.rideId, rides.id))
            .innerJoin(payments, eq(payments.requestId, rideRequests.id))
            .where(
                and(
                    eq(rides.status, 'cancelled_no_show'),
                    inArray(payments.status, ['paid', 'pending'])
                )
            )
            .limit(NO_SHOW_BATCH_SIZE);
    }

    async cancelNoShow(id: string, now: Date): Promise<Ride | undefined> {
        return this.db.transaction(async (tx) => {
            const [cancelled] = await tx
                .update(rides)
                .set({ status: 'cancelled_no_show', cancelledAt: now })
                .where(
                    and(
                        eq(rides.id, id),
                        eq(rides.status, 'published'),
                        lte(rides.departureAt, latestNoShowDeparture(now))
                    )
                )
                .returning();
            if (!cancelled) return undefined;

            const affected = await tx
                .update(rideRequests)
                .set({ status: 'cancelled' })
                .where(
                    and(
                        eq(rideRequests.rideId, id),
                        inArray(rideRequests.status, ['pending', 'approved'])
                    )
                )
                .returning({ id: rideRequests.id, passengerId: rideRequests.passengerId });
            if (affected.length > 0) {
                await tx
                    .insert(notificationOutbox)
                    .values(
                        affected.map((request) => ({
                            id: randomUUID(),
                            requestId: request.id,
                            rideId: id,
                            recipientId: request.passengerId,
                            type: 'ride_cancelled_no_show' as const,
                        }))
                    )
                    .onConflictDoNothing();
            }
            return cancelled;
        });
    }

    listActiveByDriver(driverId: string): Promise<Ride[]> {
        return this.db
            .select()
            .from(rides)
            .where(and(eq(rides.driverId, driverId), inArray(rides.status, ACTIVE_STATUSES)))
            .orderBy(asc(rides.departureAt));
    }

    search(criteria: RideSearchCriteria): Promise<RideSearchRow[]> {
        const originPoint = geographyOf(criteria.origin);
        const destinationPoint = geographyOf(criteria.destination);
        const originDistance = sql<number>`ST_Distance(${rides.originLocation}, ${originPoint})`;
        const destinationDistance = sql<number>`ST_Distance(${rides.destinationLocation}, ${destinationPoint})`;

        return this.db
            .select({
                ride: rides,
                driver: {
                    id: users.id,
                    name: users.name,
                    university: users.university,
                    avatarUrl: users.avatarUrl,
                },
                originDistanceMeters: originDistance.mapWith(Number),
                destinationDistanceMeters: destinationDistance.mapWith(Number),
                reservedCount: reservedRequestCount(rides.id).mapWith(Number),
                myRequestStatus: activeRequestStatusOf(rides.id, criteria.passengerId),
            })
            .from(rides)
            .innerJoin(users, eq(users.id, rides.driverId))
            .where(
                and(
                    eq(rides.status, 'published'),
                    ne(rides.driverId, criteria.passengerId),
                    eq(users.status, 'active'),
                    gt(rides.departureAt, criteria.departingAfter),
                    sql`${rides.departureAt} >= ${startOfDay(criteria.date)}`,
                    sql`${rides.departureAt} < ${startOfDay(criteria.date, 1)}`,
                    sql`ST_DWithin(${rides.originLocation}, ${originPoint}, ${criteria.radiusMeters})`,
                    sql`ST_DWithin(${rides.destinationLocation}, ${destinationPoint}, ${criteria.radiusMeters})`,
                    sql`${rides.seats} > ${reservedRequestCount(rides.id)}`
                )
            )
            .orderBy(destinationDistance, asc(rides.departureAt), asc(rides.id))
            .limit(criteria.limit);
    }

    listHistory(userId: string, limit: number): Promise<RideHistoryRow[]> {
        const myRequest = alias(rideRequests, 'my_request');
        const asDriver = eq(rides.driverId, userId);

        return this.db
            .select({
                ride: rides,
                role: sql<RideHistoryRole>`case when ${asDriver} then 'driver' else 'passenger' end`,
                driver: { id: users.id, name: users.name, avatarUrl: users.avatarUrl },
                passengers: sql<RideHistoryPerson[]>`case
                    when ${asDriver} then ${approvedPassengersOf(rides.id)}
                    else '[]'::json
                end`.mapWith(parseJson<RideHistoryPerson[]>),
                earnedCents: sql<number | null>`case
                    when ${asDriver} then ${paidDriverShareOf(rides.id)}
                end`.mapWith((value: unknown) => (value === null ? null : Number(value))),
            })
            .from(rides)
            .innerJoin(users, eq(users.id, rides.driverId))
            .leftJoin(
                myRequest,
                and(
                    eq(myRequest.rideId, rides.id),
                    eq(myRequest.passengerId, userId),
                    eq(myRequest.status, 'approved')
                )
            )
            .where(and(eq(rides.status, 'completed'), or(asDriver, isNotNull(myRequest.id))))
            .orderBy(desc(rides.completedAt), desc(rides.id))
            .limit(limit);
    }

    listHistoryRatings(userId: string, rideIds: string[]): Promise<RideHistoryRating[]> {
        if (rideIds.length === 0) return Promise.resolve([]);
        return this.db
            .select({
                rideId: ratings.rideId,
                raterId: ratings.raterId,
                rateeId: ratings.rateeId,
                score: ratings.score,
                comment: ratings.comment,
                createdAt: ratings.createdAt,
            })
            .from(ratings)
            .where(
                and(
                    inArray(ratings.rideId, rideIds),
                    or(eq(ratings.raterId, userId), eq(ratings.rateeId, userId))
                )
            );
    }

    async updatePublished(
        id: string,
        changes: Partial<Pick<Ride, 'departureAt' | 'seats' | 'status' | 'cancelledAt'>>
    ): Promise<Ride | undefined> {
        return this.db.transaction(async (tx) => {
            const [current] = await tx
                .select()
                .from(rides)
                .where(and(eq(rides.id, id), eq(rides.status, 'published')))
                .for('update')
                .limit(1);
            if (!current) return undefined;

            if (changes.seats !== undefined && changes.seats < current.seats) {
                const [reserved] = await tx
                    .select({ total: count() })
                    .from(rideRequests)
                    .where(
                        and(
                            eq(rideRequests.rideId, id),
                            inArray(rideRequests.status, ['pending', 'approved'])
                        )
                    );
                if (changes.seats < Number(reserved?.total ?? 0)) {
                    throw new RideSeatsBelowApprovedError();
                }
            }

            const [updated] = await tx
                .update(rides)
                .set(changes)
                .where(and(eq(rides.id, id), eq(rides.status, 'published')))
                .returning();
            if (!updated) return undefined;

            if (updated.status === 'cancelled') {
                await tx
                    .update(rideRequests)
                    .set({ status: 'cancelled' })
                    .where(
                        and(
                            eq(rideRequests.rideId, id),
                            inArray(rideRequests.status, ['pending', 'approved'])
                        )
                    );
            }
            return updated;
        });
    }

    async start(id: string, startedAt: Date): Promise<Ride | undefined> {
        return this.db.transaction(async (tx) => {
            const [started] = await tx
                .update(rides)
                .set({ status: 'in_progress', startedAt })
                .where(and(eq(rides.id, id), eq(rides.status, 'published')))
                .returning();
            if (!started) return undefined;

            await tx
                .update(rideRequests)
                .set({ status: 'rejected', respondedAt: startedAt })
                .where(and(eq(rideRequests.rideId, id), eq(rideRequests.status, 'pending')));
            await this.notifyApprovedPassengers(tx, id, 'ride_started');
            return started;
        });
    }

    async complete(id: string, completedAt: Date): Promise<Ride | undefined> {
        return this.db.transaction(async (tx) => {
            const [completed] = await tx
                .update(rides)
                .set({ status: 'completed', completedAt })
                .where(and(eq(rides.id, id), eq(rides.status, 'in_progress')))
                .returning();
            if (!completed) return undefined;

            await this.notifyApprovedPassengers(tx, id, 'ride_completed');
            return completed;
        });
    }

    private async notifyApprovedPassengers(
        tx: Transaction,
        rideId: string,
        type: Extract<NotificationOutboxEvent['type'], 'ride_started' | 'ride_completed'>
    ): Promise<void> {
        const approved = await tx
            .select({ id: rideRequests.id, passengerId: rideRequests.passengerId })
            .from(rideRequests)
            .where(and(eq(rideRequests.rideId, rideId), eq(rideRequests.status, 'approved')));
        if (approved.length === 0) return;

        await tx
            .insert(notificationOutbox)
            .values(
                approved.map((request) => ({
                    id: randomUUID(),
                    requestId: request.id,
                    rideId,
                    recipientId: request.passengerId,
                    type,
                }))
            )
            .onConflictDoNothing();
    }
}
