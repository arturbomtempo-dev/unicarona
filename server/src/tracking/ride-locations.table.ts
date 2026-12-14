import { index, pgTable, real, timestamp, uuid } from 'drizzle-orm/pg-core';
import { geographyPoint } from '../rides/geography-point.js';
import { rides } from '../rides/rides.table.js';

export const rideLocations = pgTable(
    'ride_locations',
    {
        id: uuid().primaryKey(),
        rideId: uuid()
            .notNull()
            .references(() => rides.id, { onDelete: 'cascade' }),
        location: geographyPoint().notNull(),
        accuracyMeters: real(),
        recordedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [index().on(table.rideId, table.recordedAt)]
).enableRLS();

export type RideLocation = typeof rideLocations.$inferSelect;
export type NewRideLocation = typeof rideLocations.$inferInsert;
