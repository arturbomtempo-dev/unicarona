import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gt, isNull, ne } from 'drizzle-orm';
import { DRIZZLE, type Database } from '../database/database.module.js';
import { users, type User } from '../users/users.table.js';
import { sessions, type NewSession, type Session } from './sessions.table.js';

export interface SessionWithUser {
    session: Session;
    user: User;
}

export interface RotateSessionInput {
    id: string;
    currentHash: string;
    nextHash: string;
    expiresAt: Date;
}

@Injectable()
export class SessionsRepository {
    constructor(@Inject(DRIZZLE) private readonly db: Database) {}

    async create(session: NewSession): Promise<Session> {
        const [created] = await this.db.insert(sessions).values(session).returning();
        return created;
    }

    async findById(id: string): Promise<Session | undefined> {
        const [session] = await this.db.select().from(sessions).where(eq(sessions.id, id)).limit(1);
        return session;
    }

    async findActiveWithUser(id: string, now = new Date()): Promise<SessionWithUser | undefined> {
        const [row] = await this.db
            .select({ session: sessions, user: users })
            .from(sessions)
            .innerJoin(users, eq(users.id, sessions.userId))
            .where(
                and(eq(sessions.id, id), isNull(sessions.revokedAt), gt(sessions.expiresAt, now))
            )
            .limit(1);
        return row;
    }

    async rotate({ id, currentHash, nextHash, expiresAt }: RotateSessionInput): Promise<boolean> {
        const now = new Date();
        const updated = await this.db
            .update(sessions)
            .set({
                refreshTokenHash: nextHash,
                previousRefreshTokenHash: currentHash,
                rotatedAt: now,
                lastUsedAt: now,
                expiresAt,
            })
            .where(
                and(
                    eq(sessions.id, id),
                    eq(sessions.refreshTokenHash, currentHash),
                    isNull(sessions.revokedAt)
                )
            )
            .returning({ id: sessions.id });
        return updated.length === 1;
    }

    async revokeOthers(userId: string, keepSessionId: string): Promise<void> {
        await this.db
            .update(sessions)
            .set({ revokedAt: new Date() })
            .where(
                and(
                    eq(sessions.userId, userId),
                    ne(sessions.id, keepSessionId),
                    isNull(sessions.revokedAt)
                )
            );
    }

    async revoke(id: string): Promise<void> {
        await this.db
            .update(sessions)
            .set({ revokedAt: new Date() })
            .where(and(eq(sessions.id, id), isNull(sessions.revokedAt)));
    }
}
