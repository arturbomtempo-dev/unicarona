import {
    index,
    integer,
    pgEnum,
    pgTable,
    text,
    timestamp,
    uuid,
    varchar,
} from 'drizzle-orm/pg-core';
import { rideRequests } from '../ride-requests/ride-requests.table.js';
import { users } from '../users/users.table.js';

export const paymentStatus = pgEnum('payment_status', [
    'pending',
    'paid',
    'expired',
    'cancelled',
    'refund_pending',
    'refunded',
]);

export const payments = pgTable(
    'payments',
    {
        id: uuid().primaryKey(),
        requestId: uuid()
            .notNull()
            .unique()
            .references(() => rideRequests.id, { onDelete: 'cascade' }),
        passengerId: uuid()
            .notNull()
            .references(() => users.id, { onDelete: 'cascade' }),
        driverId: uuid()
            .notNull()
            .references(() => users.id, { onDelete: 'cascade' }),
        asaasCustomerId: varchar({ length: 64 }).notNull(),
        asaasPaymentId: varchar({ length: 64 }).notNull().unique(),
        amountCents: integer().notNull(),
        driverShareCents: integer().notNull(),
        pixCopyPaste: text().notNull(),
        pixQrCodeImage: text().notNull(),
        status: paymentStatus().notNull().default('pending'),
        expiresAt: timestamp({ withTimezone: true }).notNull(),
        paidAt: timestamp({ withTimezone: true }),
        refundRequestedAt: timestamp({ withTimezone: true }),
        refundAttempts: integer().notNull().default(0),
        refundNextAttemptAt: timestamp({ withTimezone: true }),
        refundedAt: timestamp({ withTimezone: true }),
        createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
        updatedAt: timestamp({ withTimezone: true })
            .notNull()
            .defaultNow()
            .$onUpdate(() => new Date()),
    },
    (table) => [
        index('payments_pending_expiry_index').on(table.status, table.expiresAt),
        index('payments_refund_queue_index').on(table.status, table.refundNextAttemptAt),
        index().on(table.passengerId),
    ]
).enableRLS();

export type Payment = typeof payments.$inferSelect;
export type NewPayment = typeof payments.$inferInsert;
