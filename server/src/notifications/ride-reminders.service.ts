import { Inject, Injectable, Logger } from '@nestjs/common';
import { and, asc, eq, getTableColumns, gt, isNull, lte, ne, notExists, or } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { DRIZZLE, type Database } from '../database/database.module.js';
import { MessageBroker } from '../messaging/message-broker.js';
import { payments } from '../payments/payments.table.js';
import { rideRequests } from '../ride-requests/ride-requests.table.js';
import { rides } from '../rides/rides.table.js';
import { userDevices } from '../users/user-devices.table.js';
import { notificationOutbox } from './notification-outbox.table.js';
import { PushNotificationsService } from './push-notifications.service.js';
import { RIDE_REMINDER_EVENT } from './ride-reminders.events.js';

const REMINDER_WINDOW_MS = 10 * 60_000;
const RETRY_MS = 5_000;
const BATCH_SIZE = 100;

@Injectable()
export class RideRemindersService {
    private readonly logger = new Logger(RideRemindersService.name);

    constructor(
        @Inject(DRIZZLE) private readonly db: Database,
        private readonly broker: MessageBroker,
        private readonly push: PushNotificationsService
    ) {}

    async publishDue(now = new Date()): Promise<number> {
        const candidates = await this.db
            .select({
                requestId: rideRequests.id,
                rideId: rides.id,
                recipientId: rideRequests.passengerId,
            })
            .from(rideRequests)
            .innerJoin(rides, eq(rides.id, rideRequests.rideId))
            .where(
                and(
                    eq(rideRequests.status, 'approved'),
                    eq(rides.status, 'published'),
                    gt(rides.departureAt, now),
                    lte(rides.departureAt, new Date(now.getTime() + REMINDER_WINDOW_MS)),
                    notExists(
                        this.db
                            .select({ id: notificationOutbox.id })
                            .from(notificationOutbox)
                            .where(
                                and(
                                    eq(notificationOutbox.requestId, rideRequests.id),
                                    eq(notificationOutbox.type, RIDE_REMINDER_EVENT)
                                )
                            )
                    )
                )
            )
            .orderBy(asc(rides.departureAt), asc(rideRequests.id))
            .limit(BATCH_SIZE);

        if (candidates.length) {
            await this.db
                .insert(notificationOutbox)
                .values(
                    candidates.map((candidate): typeof notificationOutbox.$inferInsert => ({
                        ...candidate,
                        id: randomUUID(),
                        type: RIDE_REMINDER_EVENT,
                        nextAttemptAt: now,
                    }))
                )
                .onConflictDoNothing();
        }

        const pending = await this.db
            .select(getTableColumns(notificationOutbox))
            .from(notificationOutbox)
            .innerJoin(rides, eq(rides.id, notificationOutbox.rideId))
            .innerJoin(rideRequests, eq(rideRequests.id, notificationOutbox.requestId))
            .where(
                and(
                    eq(notificationOutbox.type, RIDE_REMINDER_EVENT),
                    isNull(notificationOutbox.processedAt),
                    lte(notificationOutbox.nextAttemptAt, now),
                    or(
                        lte(rides.departureAt, new Date(now.getTime() + REMINDER_WINDOW_MS)),
                        ne(rides.status, 'published'),
                        ne(rideRequests.status, 'approved')
                    )
                )
            )
            .orderBy(asc(notificationOutbox.nextAttemptAt), asc(notificationOutbox.id))
            .limit(BATCH_SIZE);

        let published = 0;
        for (const event of pending) {
            const [reserved] = await this.db
                .update(notificationOutbox)
                .set({ nextAttemptAt: new Date(now.getTime() + RETRY_MS) })
                .where(
                    and(
                        eq(notificationOutbox.id, event.id),
                        eq(notificationOutbox.nextAttemptAt, event.nextAttemptAt),
                        isNull(notificationOutbox.processedAt)
                    )
                )
                .returning({ id: notificationOutbox.id });
            if (!reserved) continue;
            try {
                await this.broker.publish('notifications', RIDE_REMINDER_EVENT, {
                    eventId: event.id,
                });
                published += 1;
            } catch {
                this.logger.warn('Ride reminder publication failed; the event remains pending');
            }
        }
        return published;
    }

    async deliver(eventId: string, now = new Date()): Promise<void> {
        const [candidate] = await this.db
            .select()
            .from(notificationOutbox)
            .where(
                and(
                    eq(notificationOutbox.id, eventId),
                    eq(notificationOutbox.type, RIDE_REMINDER_EVENT)
                )
            )
            .limit(1);
        if (!candidate || candidate.processedAt) return;

        await this.db.transaction(async (tx) => {
            const [ride] = await tx
                .select()
                .from(rides)
                .where(eq(rides.id, candidate.rideId))
                .for('update', { skipLocked: true })
                .limit(1);
            if (!ride) return;
            const [request] = await tx
                .select()
                .from(rideRequests)
                .where(eq(rideRequests.id, candidate.requestId))
                .for('update', { skipLocked: true })
                .limit(1);
            if (!request) return;
            const [event] = await tx
                .select()
                .from(notificationOutbox)
                .where(
                    and(eq(notificationOutbox.id, eventId), isNull(notificationOutbox.processedAt))
                )
                .for('update', { skipLocked: true })
                .limit(1);
            if (!event) return;

            const [payment] = await tx
                .select()
                .from(payments)
                .where(eq(payments.requestId, request.id))
                .limit(1);
            const paymentInvalid =
                payment && payment.status !== 'paid' && payment.status !== 'pending';
            if (
                ride.status !== 'published' ||
                request.status !== 'approved' ||
                request.rideId !== ride.id ||
                request.passengerId !== event.recipientId ||
                ride.departureAt <= now ||
                paymentInvalid
            ) {
                await tx
                    .update(notificationOutbox)
                    .set({ processedAt: now, processingAt: null })
                    .where(eq(notificationOutbox.id, event.id));
                return;
            }
            const dueAt = new Date(ride.departureAt.getTime() - REMINDER_WINDOW_MS);
            if (dueAt > now) {
                await tx
                    .update(notificationOutbox)
                    .set({ nextAttemptAt: new Date(now.getTime() + RETRY_MS) })
                    .where(eq(notificationOutbox.id, event.id));
                return;
            }
            if (payment?.status === 'pending' && payment.expiresAt <= now) {
                await tx
                    .update(notificationOutbox)
                    .set({ nextAttemptAt: new Date(now.getTime() + RETRY_MS) })
                    .where(eq(notificationOutbox.id, event.id));
                return;
            }

            const devices = await tx
                .select({ id: userDevices.id, fcmToken: userDevices.fcmToken })
                .from(userDevices)
                .where(eq(userDevices.userId, event.recipientId));
            const pendingDevices = devices.filter(
                (device) => !event.deliveredDeviceIds.includes(device.id)
            );
            const result = await this.push.sendToDevices(
                event,
                pendingDevices,
                ride.departureAt,
                async (fcmToken) => {
                    await tx
                        .delete(userDevices)
                        .where(
                            and(
                                eq(userDevices.userId, event.recipientId),
                                eq(userDevices.fcmToken, fcmToken)
                            )
                        );
                }
            );
            await tx
                .update(notificationOutbox)
                .set({
                    attempts: event.attempts + 1,
                    deliveredDeviceIds: [...event.deliveredDeviceIds, ...result.deliveredDeviceIds],
                    nextAttemptAt: new Date(now.getTime() + RETRY_MS),
                    processedAt: result.retry ? null : now,
                    processingAt: null,
                })
                .where(eq(notificationOutbox.id, event.id));
        });
    }
}
