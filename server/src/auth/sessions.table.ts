import { char, index, pgEnum, pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { users } from '../users/users.table.js';

export const clientType = pgEnum('client_type', ['web', 'mobile']);

export const sessions = pgTable(
    'sessions',
    {
        id: uuid().primaryKey(),
        userId: uuid()
            .notNull()
            .references(() => users.id, { onDelete: 'cascade' }),
        clientType: clientType().notNull(),
        refreshTokenHash: char({ length: 64 }).notNull(),
        previousRefreshTokenHash: char({ length: 64 }),
        rotatedAt: timestamp({ withTimezone: true }),
        userAgent: varchar({ length: 255 }),
        ipAddress: varchar({ length: 45 }),
        createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
        lastUsedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
        expiresAt: timestamp({ withTimezone: true }).notNull(),
        revokedAt: timestamp({ withTimezone: true }),
    },
    (table) => [index().on(table.userId)]
).enableRLS();

export type Session = typeof sessions.$inferSelect;
export type NewSession = typeof sessions.$inferInsert;
export type ClientType = (typeof clientType.enumValues)[number];
