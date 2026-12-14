import { date, pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { users } from '../users/users.table.js';

export const wallets = pgTable('wallets', {
    id: uuid().primaryKey(),
    userId: uuid()
        .notNull()
        .unique()
        .references(() => users.id, { onDelete: 'cascade' }),
    cpf: varchar({ length: 11 }).notNull(),
    birthDate: date({ mode: 'string' }).notNull(),
    postalCode: varchar({ length: 8 }).notNull(),
    address: varchar({ length: 120 }).notNull(),
    addressNumber: varchar({ length: 20 }).notNull(),
    complement: varchar({ length: 80 }),
    province: varchar({ length: 80 }).notNull(),
    asaasAccountId: varchar({ length: 64 }).notNull(),
    asaasWalletId: varchar({ length: 64 }).notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
}).enableRLS();

export type Wallet = typeof wallets.$inferSelect;
export type NewWallet = typeof wallets.$inferInsert;
