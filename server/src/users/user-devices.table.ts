import { sql } from 'drizzle-orm';
import { check, index, pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { users } from './users.table.js';

export const userDevices = pgTable(
    'user_devices',
    {
        id: uuid().primaryKey(),
        userId: uuid()
            .notNull()
            .references(() => users.id, { onDelete: 'cascade' }),
        fcmToken: varchar({ length: 4096 }).notNull().unique(),
        platform: varchar({ length: 16 }).notNull(),
        createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
        lastSeenAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [
        index().on(table.userId),
        check('user_devices_platform_check', sql`${table.platform} = 'android'`),
    ]
).enableRLS();

export type UserDevice = typeof userDevices.$inferSelect;
