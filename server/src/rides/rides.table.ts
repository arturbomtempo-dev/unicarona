import { sql } from 'drizzle-orm';
import {
    check,
    index,
    integer,
    pgEnum,
    pgTable,
    smallint,
    timestamp,
    uuid,
    varchar,
} from 'drizzle-orm/pg-core';
import { users } from '../users/users.table.js';
import { geographyPoint } from './geography-point.js';

export const rideStatus = pgEnum('ride_status', [
    'published',
    'in_progress',
    'completed',
    'cancelled',
    'cancelled_no_show',
]);

export const rides = pgTable(
    'rides',
    {
        id: uuid().primaryKey(),
        driverId: uuid()
            .notNull()
            .references(() => users.id, { onDelete: 'cascade' }),
        originLabel: varchar({ length: 255 }).notNull(),
        originLocation: geographyPoint().notNull(),
        destinationLabel: varchar({ length: 255 }).notNull(),
        destinationLocation: geographyPoint().notNull(),
        departureAt: timestamp({ withTimezone: true }).notNull(),
        seats: smallint().notNull(),
        vehicleModel: varchar({ length: 60 }).notNull(),
        vehiclePlate: varchar({ length: 7 }).notNull(),
        fareCents: integer().notNull(),
        feeCents: integer().notNull(),
        status: rideStatus().notNull().default('published'),
        cancelledAt: timestamp({ withTimezone: true }),
        trackingToken: uuid().notNull().defaultRandom(),
        startedAt: timestamp({ withTimezone: true }),
        completedAt: timestamp({ withTimezone: true }),
        createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
        updatedAt: timestamp({ withTimezone: true })
            .notNull()
            .defaultNow()
            .$onUpdate(() => new Date()),
    },
    (table) => [
        index().on(table.driverId, table.departureAt),
        index().on(table.status, table.departureAt),
        index('rides_origin_location_index').using('gist', table.originLocation),
        index('rides_destination_location_index').using('gist', table.destinationLocation),
        check('rides_seats_check', sql`${table.seats} BETWEEN 1 AND 4`),
        check(
            'rides_vehicle_plate_check',
            sql`${table.vehiclePlate} ~ '^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$'`
        ),
        check('rides_price_check', sql`${table.fareCents} > 0 AND ${table.feeCents} >= 0`),
    ]
).enableRLS();

export type Ride = typeof rides.$inferSelect;
export type NewRide = typeof rides.$inferInsert;
