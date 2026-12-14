import { sql } from 'drizzle-orm';
import { index, pgEnum, pgTable, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { rides } from '../rides/rides.table.js';
import { users } from '../users/users.table.js';

export const rideRequestStatus = pgEnum('ride_request_status', [
    'pending',
    'approved',
    'rejected',
    'cancelled',
    'expired',
]);

export const rideRequests = pgTable(
    'ride_requests',
    {
        id: uuid().primaryKey(),
        rideId: uuid()
            .notNull()
            .references(() => rides.id, { onDelete: 'cascade' }),
        passengerId: uuid()
            .notNull()
            .references(() => users.id, { onDelete: 'cascade' }),
        status: rideRequestStatus().notNull().default('pending'),
        respondedAt: timestamp({ withTimezone: true }),
        createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
        updatedAt: timestamp({ withTimezone: true })
            .notNull()
            .defaultNow()
            .$onUpdate(() => new Date()),
    },
    (table) => [
        index().on(table.rideId, table.status),
        index().on(table.passengerId, table.createdAt),
        uniqueIndex('ride_requests_ride_passenger_active_unique')
            .on(table.rideId, table.passengerId)
            .where(sql`${table.status} IN ('pending', 'approved')`),
    ]
).enableRLS();

export type RideRequest = typeof rideRequests.$inferSelect;
export type NewRideRequest = typeof rideRequests.$inferInsert;
