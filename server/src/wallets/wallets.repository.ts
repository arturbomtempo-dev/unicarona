import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE, type Database } from '../database/database.module.js';
import { wallets, type NewWallet, type Wallet } from './wallets.table.js';

const UNIQUE_VIOLATION = '23505';

export class WalletAlreadyExistsError extends Error {}

function isUniqueViolation(error: unknown): boolean {
    let current: unknown = error;
    while (typeof current === 'object' && current !== null) {
        if ((current as { code?: unknown }).code === UNIQUE_VIOLATION) {
            return true;
        }
        current = (current as { cause?: unknown }).cause;
    }
    return false;
}

@Injectable()
export class WalletsRepository {
    constructor(@Inject(DRIZZLE) private readonly db: Database) {}

    async findByUserId(userId: string): Promise<Wallet | undefined> {
        const [wallet] = await this.db
            .select()
            .from(wallets)
            .where(eq(wallets.userId, userId))
            .limit(1);
        return wallet;
    }

    async create(wallet: NewWallet): Promise<Wallet> {
        try {
            const [created] = await this.db.insert(wallets).values(wallet).returning();
            return created;
        } catch (error) {
            if (isUniqueViolation(error)) {
                throw new WalletAlreadyExistsError();
            }
            throw error;
        }
    }
}
