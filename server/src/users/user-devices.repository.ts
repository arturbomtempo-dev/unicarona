import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE, type Database } from '../database/database.module.js';
import { userDevices, type UserDevice } from './user-devices.table.js';

@Injectable()
export class UserDevicesRepository {
    constructor(@Inject(DRIZZLE) private readonly db: Database) {}

    async listTokens(userId: string): Promise<string[]> {
        const devices = await this.db
            .select({ fcmToken: userDevices.fcmToken })
            .from(userDevices)
            .where(eq(userDevices.userId, userId));
        return devices.map((device) => device.fcmToken);
    }

    async register(userId: string, fcmToken: string): Promise<UserDevice> {
        const [device] = await this.db
            .insert(userDevices)
            .values({ id: randomUUID(), userId, fcmToken, platform: 'android' })
            .onConflictDoUpdate({
                target: userDevices.fcmToken,
                set: { userId, platform: 'android', lastSeenAt: new Date() },
            })
            .returning();
        return device;
    }

    async remove(userId: string, fcmToken: string): Promise<void> {
        await this.db
            .delete(userDevices)
            .where(and(eq(userDevices.userId, userId), eq(userDevices.fcmToken, fcmToken)));
    }
}
