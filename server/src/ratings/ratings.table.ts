import { sql } from 'drizzle-orm';
import {
    check,
    index,
    pgTable,
    smallint,
    timestamp,
    uniqueIndex,
    uuid,
    varchar,
} from 'drizzle-orm/pg-core';
import { rides } from '../rides/rides.table.js';
import { users } from '../users/users.table.js';

export const MAX_RATING_COMMENT_LENGTH = 500;

export const ratings = pgTable(
    'ratings',
    {
        id: uuid().primaryKey(),
        rideId: uuid()
            .notNull()
            .references(() => rides.id, { onDelete: 'cascade' }),
        raterId: uuid()
            .notNull()
            .references(() => users.id, { onDelete: 'cascade' }),
        rateeId: uuid()
            .notNull()
            .references(() => users.id, { onDelete: 'cascade' }),
        score: smallint().notNull(),
        comment: varchar({ length: MAX_RATING_COMMENT_LENGTH }),
        createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [
        uniqueIndex('ratings_ride_rater_ratee_unique').on(
            table.rideId,
            table.raterId,
            table.rateeId
        ),
        index().on(table.rateeId, table.createdAt),
        check('ratings_score_check', sql`${table.score} BETWEEN 1 AND 5`),
        check('ratings_not_self_check', sql`${table.raterId} <> ${table.rateeId}`),
    ]
).enableRLS();

export type Rating = typeof ratings.$inferSelect;
export type NewRating = typeof ratings.$inferInsert;
