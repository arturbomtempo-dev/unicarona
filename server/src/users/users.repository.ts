import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE, type Database } from '../database/database.module.js';
import { users, type NewUser, type User } from './users.table.js';

const UNIQUE_VIOLATION = '23505';

export class EmailAlreadyInUseError extends Error {}
export class CpfAlreadyInUseError extends Error {}

function findUniqueViolation(error: unknown): { message?: string } | undefined {
    let current: unknown = error;
    while (typeof current === 'object' && current !== null) {
        if ((current as { code?: unknown }).code === UNIQUE_VIOLATION) {
            return current as { message?: string };
        }
        current = (current as { cause?: unknown }).cause;
    }
    return undefined;
}

function uniqueViolationError(error: unknown, email: string | undefined): Error | undefined {
    const violation = findUniqueViolation(error);
    if (!violation) return undefined;
    return /cpf/i.test(violation.message ?? '')
        ? new CpfAlreadyInUseError()
        : new EmailAlreadyInUseError(String(email));
}

@Injectable()
export class UsersRepository {
    constructor(@Inject(DRIZZLE) private readonly db: Database) {}

    async existsByEmail(email: string): Promise<boolean> {
        const [row] = await this.db
            .select({ id: users.id })
            .from(users)
            .where(eq(users.email, email))
            .limit(1);
        return row !== undefined;
    }

    async existsByCpf(cpf: string, exceptUserId?: string): Promise<boolean> {
        const [row] = await this.db
            .select({ id: users.id })
            .from(users)
            .where(eq(users.cpf, cpf))
            .limit(1);
        return row !== undefined && row.id !== exceptUserId;
    }

    async findByEmail(email: string): Promise<User | undefined> {
        const [user] = await this.db.select().from(users).where(eq(users.email, email)).limit(1);
        return user;
    }

    async findById(id: string): Promise<User | undefined> {
        const [user] = await this.db.select().from(users).where(eq(users.id, id)).limit(1);
        return user;
    }

    async update(id: string, changes: Partial<NewUser>): Promise<User | undefined> {
        try {
            const [updated] = await this.db
                .update(users)
                .set(changes)
                .where(eq(users.id, id))
                .returning();
            return updated;
        } catch (error) {
            throw uniqueViolationError(error, changes.email) ?? error;
        }
    }

    async delete(id: string): Promise<User | undefined> {
        const [deleted] = await this.db.delete(users).where(eq(users.id, id)).returning();
        return deleted;
    }

    async create(user: NewUser): Promise<User> {
        try {
            const [created] = await this.db.insert(users).values(user).returning();
            return created;
        } catch (error) {
            throw uniqueViolationError(error, user.email) ?? error;
        }
    }
}
