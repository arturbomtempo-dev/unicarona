import {
    index,
    integer,
    jsonb,
    pgEnum,
    pgTable,
    timestamp,
    uniqueIndex,
    uuid,
} from 'drizzle-orm/pg-core';
import { rideRequests } from '../ride-requests/ride-requests.table.js';
import { users } from '../users/users.table.js';

export const rideRequestNotificationType = pgEnum('ride_request_notification_type', [
    'requested',
    'approved',
    'rejected',
    'seat_released',
    'payment_confirmed',
    'ride_started',
    'ride_completed',
    'ride_cancelled_no_show',
    'ride_reminder',
    'request_cancelled',
]);

export const notificationOutbox = pgTable(
    'notification_outbox',
    {
        id: uuid().primaryKey(),
        requestId: uuid()
            .notNull()
            .references(() => rideRequests.id, { onDelete: 'cascade' }),
        rideId: uuid().notNull(),
        recipientId: uuid()
            .notNull()
            .references(() => users.id, { onDelete: 'cascade' }),
        type: rideRequestNotificationType().notNull(),
        attempts: integer().notNull().default(0),
        nextAttemptAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
        processingAt: timestamp({ withTimezone: true }),
        processedAt: timestamp({ withTimezone: true }),
        deliveredDeviceIds: jsonb().$type<string[]>().notNull().default([]),
        createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [
        uniqueIndex('notification_outbox_request_type_unique').on(table.requestId, table.type),
        index('notification_outbox_pending_index').on(table.processedAt, table.nextAttemptAt),
    ]
).enableRLS();

export type NotificationOutboxEvent = typeof notificationOutbox.$inferSelect;
