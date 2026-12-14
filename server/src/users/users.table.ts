import { boolean, pgEnum, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';

export const accountStatus = pgEnum('account_status', ['active', 'inactive', 'deleted']);

export const users = pgTable('users', {
    id: uuid().primaryKey(),
    name: varchar({ length: 120 }).notNull(),
    email: varchar({ length: 254 }).notNull().unique(),
    phone: varchar({ length: 20 }).notNull(),
    cpf: varchar({ length: 11 }).unique(),
    university: varchar({ length: 120 }).notNull(),
    passwordHash: text().notNull(),
    avatarUrl: text(),
    status: accountStatus().notNull().default('active'),
    offersRides: boolean().notNull().default(false),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true })
        .notNull()
        .defaultNow()
        .$onUpdate(() => new Date()),
}).enableRLS();

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
