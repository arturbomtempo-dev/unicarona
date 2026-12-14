import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { Messaging, MulticastMessage } from 'firebase-admin/messaging';
import type { Database } from '../database/database.module.js';
import type { EventMessage, EventQueue } from '../messaging/event-message.js';
import { EventsWorker } from '../messaging/events-worker.js';
import { MessageBroker } from '../messaging/message-broker.js';
import { MessagingUnavailableError } from '../messaging/messaging-unavailable.error.js';
import { PaymentsRepository } from '../payments/payments.repository.js';
import { payments, type NewPayment } from '../payments/payments.table.js';
import { rideRequests, type RideRequest } from '../ride-requests/ride-requests.table.js';
import { rides, type NewRide, type Ride } from '../rides/rides.table.js';
import { createTestDatabase, type TestDatabase } from '../testing/test-database.js';
import { UserDevicesRepository } from '../users/user-devices.repository.js';
import { userDevices } from '../users/user-devices.table.js';
import { users } from '../users/users.table.js';
import { notificationOutbox } from './notification-outbox.table.js';
import { PushNotificationsService } from './push-notifications.service.js';
import { RideRemindersConsumer } from './ride-reminders.consumer.js';
import { RIDE_REMINDER_EVENT, type RideReminderPayload } from './ride-reminders.events.js';
import { RideRemindersScheduler } from './ride-reminders.scheduler.js';
import { RideRemindersService } from './ride-reminders.service.js';

const NOW = new Date('2026-11-19T12:00:00.000Z');
const TEN_MINUTES_MS = 10 * 60_000;
const RETRY_MS = 5_000;

type Listener = (message: EventMessage) => Promise<void>;

class DeferredMessageBroker {
    readonly published: EventMessage<RideReminderPayload>[] = [];
    readonly pending: EventMessage<RideReminderPayload>[] = [];
    unavailable = false;
    private readonly listeners = new Map<EventQueue, Listener>();

    async publish(queue: EventQueue, type: string, payload: RideReminderPayload) {
        if (this.unavailable) throw new MessagingUnavailableError();
        const message = {
            id: randomUUID(),
            queue,
            type,
            payload,
            publishedAt: new Date().toISOString(),
        };
        this.published.push(message);
        this.pending.push(message);
        return message;
    }

    async consume(queue: EventQueue, listener: Listener): Promise<void> {
        this.listeners.set(queue, listener);
    }

    async redeliver(message: EventMessage): Promise<void> {
        const listener = this.listeners.get(message.queue);
        if (!listener) throw new Error('No worker is consuming this queue');
        await listener(message);
    }

    async drain(): Promise<void> {
        let message = this.pending.shift();
        while (message) {
            await this.redeliver(message);
            message = this.pending.shift();
        }
    }
}

describe('ride reminders through the notifications worker (integration)', () => {
    let client: TestDatabase['client'];
    let db: Database;
    let driverId: string;
    let passengerId: string;
    let deviceId: string;
    let broker: DeferredMessageBroker;
    let service: RideRemindersService;
    let push: PushNotificationsService;
    let scheduler: RideRemindersScheduler;
    const sendEachForMulticast = vi.fn();

    const insertUser = async (name: string) => {
        const id = randomUUID();
        await db.insert(users).values({
            id,
            name,
            email: `${id}@pucminas.edu.br`,
            phone: '31999999999',
            university: 'PUC Minas',
            passwordHash: 'hash',
        });
        return id;
    };

    const insertRide = async (overrides: Partial<NewRide> = {}) => {
        const [ride] = await db
            .insert(rides)
            .values({
                id: randomUUID(),
                driverId,
                originLabel: 'Estação Gameleira',
                originLocation: { latitude: -19.9372, longitude: -43.9879 },
                destinationLabel: 'PUC Minas',
                destinationLocation: { latitude: -19.9227, longitude: -43.9925 },
                departureAt: new Date(NOW.getTime() + TEN_MINUTES_MS),
                seats: 3,
                vehicleModel: 'Chevrolet Onix 2022',
                vehiclePlate: 'RNU4E19',
                fareCents: 501,
                feeCents: 99,
                ...overrides,
            })
            .returning();
        return ride;
    };

    const insertRequest = async (ride: Ride, status: RideRequest['status'] = 'approved') => {
        const [request] = await db
            .insert(rideRequests)
            .values({
                id: randomUUID(),
                rideId: ride.id,
                passengerId,
                status,
            })
            .returning();
        return request;
    };

    const insertPayment = (ride: Ride, request: RideRequest, overrides: Partial<NewPayment> = {}) =>
        db.insert(payments).values({
            id: randomUUID(),
            requestId: request.id,
            passengerId,
            driverId,
            asaasCustomerId: 'cus_test',
            asaasPaymentId: `pay_${randomUUID()}`,
            amountCents: ride.fareCents + ride.feeCents,
            driverShareCents: 501,
            pixCopyPaste: 'pix',
            pixQrCodeImage: 'qr',
            status: 'paid',
            expiresAt: new Date(NOW.getTime() - 60_000),
            ...overrides,
        });

    const reminders = () => db.select().from(notificationOutbox);

    async function startWorker(): Promise<void> {
        broker = new DeferredMessageBroker();
        push = new PushNotificationsService(
            db,
            { sendEachForMulticast } as unknown as Messaging,
            new UserDevicesRepository(db)
        );
        service = new RideRemindersService(db, broker as unknown as MessageBroker, push);
        const worker = new EventsWorker(broker as unknown as MessageBroker);
        new RideRemindersConsumer(worker, service).onModuleInit();
        await worker.onApplicationBootstrap();
        scheduler = new RideRemindersScheduler(service);
    }

    beforeAll(async () => {
        ({ client, db } = await createTestDatabase());
    });

    beforeEach(async () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(NOW);
        await db.delete(users);
        driverId = await insertUser('Bruno Andrade');
        passengerId = await insertUser('Camila Rocha');
        deviceId = randomUUID();
        await db.insert(userDevices).values({
            id: deviceId,
            userId: passengerId,
            fcmToken: 'passenger-token',
            platform: 'android',
        });
        sendEachForMulticast.mockReset();
        sendEachForMulticast.mockImplementation(async (message: MulticastMessage) => ({
            responses: message.tokens.map(() => ({ success: true })),
        }));
        await startWorker();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    afterAll(async () => {
        await client.close();
    });

    it('publishes at exactly ten minutes and lets only the registered worker send the push', async () => {
        const ride = await insertRide();
        const request = await insertRequest(ride);

        await scheduler.tick();

        expect(sendEachForMulticast).not.toHaveBeenCalled();
        const [event] = await reminders();
        expect(event).toMatchObject({
            requestId: request.id,
            rideId: ride.id,
            recipientId: passengerId,
            type: RIDE_REMINDER_EVENT,
            processedAt: null,
        });
        expect(broker.published).toHaveLength(1);
        expect(broker.published[0]).toMatchObject({
            queue: 'notifications',
            type: RIDE_REMINDER_EVENT,
            payload: { eventId: event.id },
        });

        await broker.drain();

        expect(sendEachForMulticast).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({
                tokens: ['passenger-token'],
                notification: {
                    title: 'Sua carona está chegando',
                    body: 'Sua carona parte às 09:10. Prepare-se para o embarque.',
                },
                android: {
                    priority: 'high',
                    ttl: TEN_MINUTES_MS,
                    notification: { channelId: 'unicarona', tag: event.id },
                },
                data: {
                    type: RIDE_REMINDER_EVENT,
                    requestId: request.id,
                    rideId: ride.id,
                    eventId: event.id,
                    recipientId: passengerId,
                },
            })
        );
        expect((await reminders())[0]).toMatchObject({
            processedAt: NOW,
            deliveredDeviceIds: [deviceId],
        });
    });

    it.each([TEN_MINUTES_MS + 1, 0, -1])(
        'does not schedule a departure %i milliseconds from now',
        async (offset) => {
            await insertRequest(
                await insertRide({ departureAt: new Date(NOW.getTime() + offset) })
            );

            expect(await service.publishDue()).toBe(0);
            expect(await reminders()).toEqual([]);
            expect(broker.published).toEqual([]);
        }
    );

    it.each(['pending', 'rejected', 'cancelled', 'expired'] as const)(
        'does not schedule a %s request',
        async (status) => {
            await insertRequest(await insertRide(), status);

            await scheduler.tick();

            expect(await reminders()).toEqual([]);
        }
    );

    it.each(['cancelled', 'cancelled_no_show', 'in_progress', 'completed'] as const)(
        'does not schedule a %s ride',
        async (status) => {
            await insertRequest(await insertRide({ status }));

            await scheduler.tick();

            expect(await reminders()).toEqual([]);
        }
    );

    it('deduplicates repeated publications and concurrent deliveries using the persisted event', async () => {
        await insertRequest(await insertRide());
        await Promise.all([service.publishDue(), service.publishDue()]);
        const [event] = await reminders();
        expect(await reminders()).toHaveLength(1);

        await Promise.all([service.deliver(event.id), service.deliver(event.id)]);
        await broker.drain();
        await service.deliver(event.id);
        vi.setSystemTime(new Date(NOW.getTime() + RETRY_MS));
        await scheduler.tick();

        expect(sendEachForMulticast).toHaveBeenCalledTimes(1);
        expect(await reminders()).toHaveLength(1);
        expect((await reminders())[0].processedAt).not.toBeNull();
    });

    it.each(['cancelled', 'cancelled_no_show', 'in_progress', 'completed'] as const)(
        'discards a queued reminder when the ride becomes %s',
        async (status) => {
            const ride = await insertRide();
            await insertRequest(ride);
            await scheduler.tick();
            await db.update(rides).set({ status }).where(eq(rides.id, ride.id));

            await broker.drain();

            expect(sendEachForMulticast).not.toHaveBeenCalled();
            expect((await reminders())[0].processedAt).not.toBeNull();
        }
    );

    it.each(['pending', 'cancelled', 'expired', 'rejected'] as const)(
        'discards a queued reminder when the request becomes %s',
        async (status) => {
            const request = await insertRequest(await insertRide());
            await scheduler.tick();
            await db.update(rideRequests).set({ status }).where(eq(rideRequests.id, request.id));

            await broker.drain();

            expect(sendEachForMulticast).not.toHaveBeenCalled();
            expect((await reminders())[0].processedAt).not.toBeNull();
        }
    );

    it('discards an old message consumed at departure time', async () => {
        await insertRequest(await insertRide());
        await scheduler.tick();
        vi.setSystemTime(new Date(NOW.getTime() + TEN_MINUTES_MS));

        await broker.drain();

        expect(sendEachForMulticast).not.toHaveBeenCalled();
        expect((await reminders())[0].processedAt).not.toBeNull();
    });

    it('keeps a paid request eligible even when the original PIX expiry has passed', async () => {
        const ride = await insertRide();
        await insertPayment(ride, await insertRequest(ride));

        await scheduler.tick();
        await broker.drain();

        expect(sendEachForMulticast).toHaveBeenCalledTimes(1);
    });

    it.each(['expired', 'cancelled', 'refund_pending', 'refunded'] as const)(
        'does not remind a request with a %s payment',
        async (status) => {
            const ride = await insertRide();
            await insertPayment(ride, await insertRequest(ride), { status });

            await scheduler.tick();
            await broker.drain();

            expect(sendEachForMulticast).not.toHaveBeenCalled();
            expect((await reminders())[0].processedAt).not.toBeNull();
        }
    );

    it.each([-1, 0])(
        'rejects pending PIX expired %i milliseconds from now before its expiry worker runs',
        async (offset) => {
            const ride = await insertRide();
            const request = await insertRequest(ride);
            await insertPayment(ride, request, {
                status: 'pending',
                expiresAt: new Date(NOW.getTime() + offset),
            });

            await scheduler.tick();
            await broker.drain();

            expect(sendEachForMulticast).not.toHaveBeenCalled();
            expect((await db.select().from(rideRequests))[0].status).toBe('approved');
            expect((await reminders())[0].processedAt).toBeNull();
        }
    );

    it('sends once after a late payment confirmation makes an expired pending PIX paid', async () => {
        const ride = await insertRide();
        const request = await insertRequest(ride);
        await insertPayment(ride, request, {
            status: 'pending',
            expiresAt: new Date(NOW.getTime() - 1),
        });
        await scheduler.tick();
        await broker.drain();
        const [reminder] = await reminders();
        expect(sendEachForMulticast).not.toHaveBeenCalled();
        expect(reminder.processedAt).toBeNull();

        const [payment] = await db
            .select()
            .from(payments)
            .where(eq(payments.requestId, request.id));
        expect(await new PaymentsRepository(db).markPaid(payment.asaasPaymentId)).toEqual({
            outcome: 'paid',
            paymentId: payment.id,
        });
        vi.setSystemTime(new Date(NOW.getTime() + RETRY_MS));
        await scheduler.tick();
        await broker.drain();

        expect(sendEachForMulticast).toHaveBeenCalledTimes(1);
        expect(
            (await reminders()).find((event) => event.id === reminder.id)?.processedAt
        ).not.toBeNull();
        await broker.redeliver(broker.published[0]);
        vi.setSystemTime(new Date(NOW.getTime() + RETRY_MS * 2));
        await scheduler.tick();
        await broker.drain();
        expect(sendEachForMulticast).toHaveBeenCalledTimes(1);
    });

    it('reminds an approved request whose pending PIX has not expired', async () => {
        const ride = await insertRide();
        await insertPayment(ride, await insertRequest(ride), {
            status: 'pending',
            expiresAt: new Date(NOW.getTime() + 60_000),
        });

        await scheduler.tick();
        await broker.drain();

        expect(sendEachForMulticast).toHaveBeenCalledTimes(1);
    });

    it('waits for the new due time after departure is postponed and reuses the original event', async () => {
        const ride = await insertRide();
        await insertRequest(ride);
        await scheduler.tick();
        const [original] = await reminders();
        await db
            .update(rides)
            .set({ departureAt: new Date(NOW.getTime() + 30 * 60_000) })
            .where(eq(rides.id, ride.id));

        await broker.drain();

        const dueAt = new Date(NOW.getTime() + 20 * 60_000);
        expect(sendEachForMulticast).not.toHaveBeenCalled();
        expect((await reminders())[0]).toMatchObject({
            id: original.id,
            processedAt: null,
        });
        vi.setSystemTime(new Date(dueAt.getTime() - 1));
        expect(await service.publishDue()).toBe(0);
        vi.setSystemTime(dueAt);
        await scheduler.tick();
        await broker.drain();

        expect(await reminders()).toHaveLength(1);
        expect(sendEachForMulticast).toHaveBeenCalledTimes(1);
        expect(broker.published.map((message) => message.payload.eventId)).toEqual([
            original.id,
            original.id,
        ]);
    });

    it('reevaluates an earlier departure after a reminder was postponed', async () => {
        const ride = await insertRide();
        await insertRequest(ride);
        await scheduler.tick();
        const [original] = await reminders();
        await db
            .update(rides)
            .set({ departureAt: new Date(NOW.getTime() + 30 * 60_000) })
            .where(eq(rides.id, ride.id));
        await broker.drain();
        vi.setSystemTime(new Date(NOW.getTime() + RETRY_MS));
        await db
            .update(rides)
            .set({ departureAt: new Date(NOW.getTime() + 5 * 60_000) })
            .where(eq(rides.id, ride.id));

        await scheduler.tick();
        await broker.drain();

        expect(sendEachForMulticast).toHaveBeenCalledTimes(1);
        expect((await reminders())[0].id).toBe(original.id);
    });

    it('recovers an unpublished reminder after the broker becomes available', async () => {
        await insertRequest(await insertRide());
        broker.unavailable = true;
        expect(await service.publishDue()).toBe(0);
        const [event] = await reminders();
        expect(event.processedAt).toBeNull();
        expect(sendEachForMulticast).not.toHaveBeenCalled();

        broker.unavailable = false;
        vi.setSystemTime(new Date(NOW.getTime() + RETRY_MS));
        expect(await service.publishDue()).toBe(1);
        await broker.drain();

        expect(sendEachForMulticast).toHaveBeenCalledTimes(1);
        expect((await reminders())[0].id).toBe(event.id);
    });

    it('republishes a lost broker event from the pending database row', async () => {
        await insertRequest(await insertRide());
        await scheduler.tick();
        broker.pending.length = 0;
        const first = broker.published[0];
        vi.setSystemTime(new Date(NOW.getTime() + RETRY_MS));

        await scheduler.tick();
        await broker.drain();

        expect(broker.published).toHaveLength(2);
        expect(broker.published[1].payload).toEqual(first.payload);
        expect(broker.published[1].id).not.toBe(first.id);
        expect(sendEachForMulticast).toHaveBeenCalledTimes(1);
    });

    it('retries a transient FCM failure through a new queue event', async () => {
        await insertRequest(await insertRide());
        sendEachForMulticast.mockRejectedValueOnce(new Error('FCM unavailable'));
        await scheduler.tick();
        await broker.drain();
        expect((await reminders())[0]).toMatchObject({ attempts: 1, processedAt: null });

        vi.setSystemTime(new Date(NOW.getTime() + RETRY_MS));
        await scheduler.tick();
        await broker.drain();

        expect(sendEachForMulticast).toHaveBeenCalledTimes(2);
        expect((await reminders())[0]).toMatchObject({
            attempts: 2,
            deliveredDeviceIds: [deviceId],
        });
        expect((await reminders())[0].processedAt).not.toBeNull();
    });

    it('persists partial delivery across a worker restart and retries only the failed device', async () => {
        const otherDeviceId = randomUUID();
        await db.insert(userDevices).values({
            id: otherDeviceId,
            userId: passengerId,
            fcmToken: 'second-token',
            platform: 'android',
        });
        await insertRequest(await insertRide());
        sendEachForMulticast.mockImplementationOnce(async (message: MulticastMessage) => ({
            responses: message.tokens.map((token) =>
                token === 'passenger-token'
                    ? { success: true }
                    : { success: false, error: { code: 'messaging/server-unavailable' } }
            ),
        }));

        await scheduler.tick();
        await broker.drain();
        expect((await reminders())[0]).toMatchObject({
            deliveredDeviceIds: [deviceId],
            processedAt: null,
        });
        await startWorker();
        vi.setSystemTime(new Date(NOW.getTime() + RETRY_MS));
        await scheduler.tick();
        await broker.drain();

        expect(sendEachForMulticast).toHaveBeenCalledTimes(2);
        expect(sendEachForMulticast.mock.calls[1][0].tokens).toEqual(['second-token']);
        const [event] = await reminders();
        expect(event.deliveredDeviceIds).toEqual([deviceId, otherDeviceId]);
        expect(event.processedAt).not.toBeNull();
        await broker.redeliver(broker.published[0]);
        expect(sendEachForMulticast).toHaveBeenCalledTimes(2);
    });

    it('never sends reminder events through the legacy direct outbox poller', async () => {
        await insertRequest(await insertRide());
        await scheduler.tick();

        await push.processPending();

        expect(sendEachForMulticast).not.toHaveBeenCalled();
        expect((await reminders())[0]).toMatchObject({ attempts: 0, processedAt: null });
        await broker.drain();
        expect(sendEachForMulticast).toHaveBeenCalledTimes(1);
    });

    it('removes an invalid token without blocking the reminder transaction', async () => {
        await insertRequest(await insertRide());
        sendEachForMulticast.mockResolvedValueOnce({
            responses: [
                { success: false, error: { code: 'messaging/registration-token-not-registered' } },
            ],
        });

        await scheduler.tick();
        await broker.drain();

        expect(await db.select().from(userDevices)).toEqual([]);
        expect((await reminders())[0]).toMatchObject({ deliveredDeviceIds: [deviceId] });
        expect((await reminders())[0].processedAt).not.toBeNull();
    });

    it('ignores a missing event or an outbox event of another notification type', async () => {
        const ride = await insertRide();
        const request = await insertRequest(ride);
        const id = randomUUID();
        await db.insert(notificationOutbox).values({
            id,
            requestId: request.id,
            rideId: ride.id,
            recipientId: passengerId,
            type: 'approved',
        });

        await service.deliver(randomUUID());
        await service.deliver(id);

        expect(sendEachForMulticast).not.toHaveBeenCalled();
        expect((await reminders())[0]).toMatchObject({ processedAt: null, attempts: 0 });
    });
});
