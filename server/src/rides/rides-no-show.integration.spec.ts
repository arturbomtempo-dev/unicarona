import { randomUUID } from 'node:crypto';
import { Global, Module, type INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { configureApp } from '../app.setup.js';
import { AuthModule } from '../auth/auth.module.js';
import { DRIZZLE, type Database } from '../database/database.module.js';
import { FIREBASE_MESSAGING } from '../firebase/firebase.module.js';
import { MessageBroker } from '../messaging/message-broker.js';
import { MessagingModule } from '../messaging/messaging.module.js';
import { notificationOutbox } from '../notifications/notification-outbox.table.js';
import { PaymentsModule } from '../payments/payments.module.js';
import { PaymentsService } from '../payments/payments.service.js';
import { payments } from '../payments/payments.table.js';
import { RideRequestsModule } from '../ride-requests/ride-requests.module.js';
import { rideRequests } from '../ride-requests/ride-requests.table.js';
import { FileStorage } from '../storage/file-storage.js';
import { FakeAsaasGateway } from '../testing/fake-asaas-gateway.js';
import { InMemoryMessageBroker } from '../testing/in-memory-message-broker.js';
import {
    createTestDatabase,
    InMemoryFileStorage,
    type TestDatabase,
} from '../testing/test-database.js';
import { PasswordHasher } from '../users/password-hasher.js';
import { users } from '../users/users.table.js';
import { AsaasGateway } from '../wallets/asaas/asaas-gateway.js';
import { wallets } from '../wallets/wallets.table.js';
import { RidesModule } from './rides.module.js';
import { RidesScheduler } from './rides.scheduler.js';
import { RidesService } from './rides.service.js';
import { rides, type Ride } from './rides.table.js';

const PASSWORD = 'Carona@2026';
const DRIVER_EMAIL = 'bruno.andrade@pucminas.edu.br';
const PAYING_EMAIL = 'camila.rocha@pucminas.edu.br';
const UNPAID_EMAIL = 'pedro.lima@pucminas.edu.br';
const WAITING_EMAIL = 'ana.melo@pucminas.edu.br';
const CPFS: Record<string, string> = {
    [DRIVER_EMAIL]: '11144477735',
    [PAYING_EMAIL]: '39053344705',
    [UNPAID_EMAIL]: '12345678909',
    [WAITING_EMAIL]: '86288366757',
};

const minutesFromNow = (minutes: number) => new Date(Date.now() + minutes * 60_000);

describe('Ride cancellation for a missing driver (integration)', () => {
    let app: INestApplication;
    let client: TestDatabase['client'];
    let db: Database;
    let asaas: FakeAsaasGateway;
    let broker: InMemoryMessageBroker;
    let service: RidesService;
    let driverId: string;
    let driverJwt: string;
    const passengers: Record<string, { id: string; jwt: string }> = {};

    const http = () => request(app.getHttpServer());
    const as = (jwt: string, req: request.Test) => req.set('Authorization', `Bearer ${jwt}`);
    const login = async (email: string) =>
        (
            await http()
                .post('/api/auth/login')
                .set('X-Client', 'mobile')
                .send({ email, password: PASSWORD })
                .expect(200)
        ).body.accessToken as string;

    const insertRide = async (overrides: Partial<Ride> = {}) => {
        const [ride] = await db
            .insert(rides)
            .values({
                id: randomUUID(),
                driverId,
                originLabel: 'Estação Gameleira',
                originLocation: { latitude: -19.9372, longitude: -43.9879 },
                destinationLabel: 'PUC Minas',
                destinationLocation: { latitude: -19.9227, longitude: -43.9925 },
                departureAt: minutesFromNow(24 * 60),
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

    const moveDeparture = (rideId: string, minutes: number) =>
        db
            .update(rides)
            .set({ departureAt: minutesFromNow(minutes) })
            .where(eq(rides.id, rideId));

    const requestSeat = async (rideId: string, email: string) =>
        (
            await as(passengers[email].jwt, http().post('/api/ride-requests'))
                .send({ rideId })
                .expect(201)
        ).body.id as string;

    const approve = (requestId: string) =>
        as(driverJwt, http().post(`/api/ride-requests/${requestId}/approve`)).expect(200);

    const payFor = async (requestId: string, email: string) => {
        asaas.paymentStatus = 'CONFIRMED';
        await as(
            passengers[email].jwt,
            http().get(`/api/payments/ride-requests/${requestId}`)
        ).expect(200);
        asaas.paymentStatus = 'PENDING';
    };

    const rideOf = async (rideId: string) =>
        (await db.select().from(rides).where(eq(rides.id, rideId)))[0];
    const paymentOf = async (requestId: string) =>
        (await db.select().from(payments).where(eq(payments.requestId, requestId)))[0];
    const notificationsOf = (rideId: string) =>
        db.select().from(notificationOutbox).where(eq(notificationOutbox.rideId, rideId));

    beforeAll(async () => {
        ({ client, db } = await createTestDatabase());
        asaas = new FakeAsaasGateway();
        broker = new InMemoryMessageBroker();

        @Global()
        @Module({
            providers: [
                { provide: DRIZZLE, useValue: db },
                { provide: FIREBASE_MESSAGING, useValue: { sendEachForMulticast: vi.fn() } },
                { provide: FileStorage, useValue: new InMemoryFileStorage() },
            ],
            exports: [DRIZZLE, FIREBASE_MESSAGING, FileStorage],
        })
        class TestInfrastructureModule {}

        const moduleRef = await Test.createTestingModule({
            imports: [
                ConfigModule.forRoot({
                    isGlobal: true,
                    ignoreEnvFile: true,
                    load: [
                        () => ({
                            JWT_SECRET: 'test-secret-with-at-least-32-characters!!',
                            NODE_ENV: 'test',
                            ASAAS_PIX_FEE_CENTS: 99,
                        }),
                    ],
                }),
                TestInfrastructureModule,
                MessagingModule,
                AuthModule,
                PaymentsModule,
                RideRequestsModule,
                RidesModule,
            ],
        })
            .overrideProvider(AsaasGateway)
            .useValue(asaas)
            .overrideProvider(MessageBroker)
            .useValue(broker)
            .compile();

        app = moduleRef.createNestApplication({ logger: false });
        configureApp(app, { isProduction: false, corsOrigins: '' });
        await app.init();
        service = app.get(RidesService);

        const passwordHash = await app.get(PasswordHasher).hash(PASSWORD);
        const accounts = Object.entries(CPFS).map(([email, cpf]) => ({
            id: randomUUID(),
            name: email.split('@')[0].replace('.', ' '),
            email,
            phone: '31999999999',
            cpf,
            university: 'PUC Minas',
            passwordHash,
            offersRides: email === DRIVER_EMAIL,
        }));
        await db.insert(users).values(accounts);
        driverId = accounts.find((account) => account.email === DRIVER_EMAIL)!.id;
        await db.insert(wallets).values({
            id: randomUUID(),
            userId: driverId,
            cpf: '52998224725',
            birthDate: '1995-05-10',
            postalCode: '30535610',
            address: 'Rua Teste',
            addressNumber: '10',
            province: 'Centro',
            asaasAccountId: 'acc_driver',
            asaasWalletId: 'wallet_driver',
        });

        driverJwt = await login(DRIVER_EMAIL);
        for (const account of accounts.filter((item) => item.email !== DRIVER_EMAIL)) {
            passengers[account.email] = { id: account.id, jwt: await login(account.email) };
        }
    });

    afterEach(async () => {
        vi.restoreAllMocks();
        asaas.paymentStatus = 'PENDING';
        asaas.customers.length = 0;
        asaas.payments.length = 0;
        asaas.cancelledPayments.length = 0;
        asaas.refundedPayments.length = 0;
        asaas.refundStatuses.length = 0;
        broker.reset();
        await db.delete(notificationOutbox);
        await db.delete(payments);
        await db.delete(rideRequests);
        await db.delete(rides);
    });

    afterAll(async () => {
        await app.close();
        await client.close();
    });

    it('cancels a ride not started 15 minutes after departure, refunds and notifies every passenger', async () => {
        const ride = await insertRide();
        const paid = await requestSeat(ride.id, PAYING_EMAIL);
        await approve(paid);
        await payFor(paid, PAYING_EMAIL);
        const unpaid = await requestSeat(ride.id, UNPAID_EMAIL);
        await approve(unpaid);
        const waiting = await requestSeat(ride.id, WAITING_EMAIL);
        await db.delete(notificationOutbox);
        await moveDeparture(ride.id, -16);

        expect(await service.publishNoShowEvents()).toBe(1);

        expect(broker.published).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    queue: 'rides',
                    type: 'no_show',
                    payload: { rideId: ride.id },
                }),
            ])
        );
        const cancelled = await rideOf(ride.id);
        expect(cancelled.status).toBe('cancelled_no_show');
        expect(cancelled.cancelledAt).toBeInstanceOf(Date);

        const requests = await db
            .select()
            .from(rideRequests)
            .where(eq(rideRequests.rideId, ride.id));
        expect(requests.map((item) => item.status)).toEqual([
            'cancelled',
            'cancelled',
            'cancelled',
        ]);

        const refunded = await paymentOf(paid);
        const voided = await paymentOf(unpaid);
        expect(refunded.status).toBe('refunded');
        expect(voided.status).toBe('cancelled');
        expect(asaas.refundedPayments).toEqual([refunded.asaasPaymentId]);
        expect(asaas.cancelledPayments).toEqual([voided.asaasPaymentId]);

        const events = await notificationsOf(ride.id);
        expect(
            events.map(({ type, requestId, recipientId }) => ({ type, requestId, recipientId }))
        ).toEqual(
            expect.arrayContaining([
                {
                    type: 'ride_cancelled_no_show',
                    requestId: paid,
                    recipientId: passengers[PAYING_EMAIL].id,
                },
                {
                    type: 'ride_cancelled_no_show',
                    requestId: unpaid,
                    recipientId: passengers[UNPAID_EMAIL].id,
                },
                {
                    type: 'ride_cancelled_no_show',
                    requestId: waiting,
                    recipientId: passengers[WAITING_EMAIL].id,
                },
            ])
        );
        expect(events).toHaveLength(3);
    });

    it('runs from the scheduler tick', async () => {
        const ride = await insertRide({ departureAt: minutesFromNow(-20) });

        await app.get(RidesScheduler).tick();

        expect((await rideOf(ride.id)).status).toBe('cancelled_no_show');
    });

    it('waits the full 15 minutes after departure', async () => {
        const ride = await insertRide({ departureAt: minutesFromNow(-14) });

        expect(await service.publishNoShowEvents()).toBe(0);
        expect(await service.cancelForNoShow(ride.id)).toBe(false);
        expect((await rideOf(ride.id)).status).toBe('published');
    });

    it.each([
        ['started', { status: 'in_progress' as const, startedAt: minutesFromNow(-25) }],
        ['completed', { status: 'completed' as const, completedAt: minutesFromNow(-5) }],
        ['cancelled by the driver', { status: 'cancelled' as const, cancelledAt: new Date() }],
    ])('leaves a ride that was %s alone', async (_, overrides) => {
        const ride = await insertRide({ departureAt: minutesFromNow(-30), ...overrides });

        expect(await service.publishNoShowEvents()).toBe(0);
        expect(await service.cancelForNoShow(ride.id)).toBe(false);
        expect((await rideOf(ride.id)).status).toBe(overrides.status);
    });

    it('keeps the notification and the refund to a single one when the event repeats', async () => {
        const ride = await insertRide();
        const paid = await requestSeat(ride.id, PAYING_EMAIL);
        await approve(paid);
        await payFor(paid, PAYING_EMAIL);
        await db.delete(notificationOutbox);
        await moveDeparture(ride.id, -20);

        expect(await service.cancelForNoShow(ride.id)).toBe(true);
        expect(await service.cancelForNoShow(ride.id)).toBe(false);

        expect(asaas.refundedPayments).toHaveLength(1);
        expect(await notificationsOf(ride.id)).toHaveLength(1);
    });

    it('finishes the refunds when a repeated event finds the ride already cancelled', async () => {
        const ride = await insertRide();
        const paid = await requestSeat(ride.id, PAYING_EMAIL);
        await approve(paid);
        await payFor(paid, PAYING_EMAIL);
        await moveDeparture(ride.id, -20);
        await db
            .update(rides)
            .set({ status: 'cancelled_no_show', cancelledAt: new Date() })
            .where(eq(rides.id, ride.id));

        expect(await service.cancelForNoShow(ride.id)).toBe(false);

        expect((await paymentOf(paid)).status).toBe('refunded');
    });

    it('retries the refunds when they fail after the ride was cancelled', async () => {
        const ride = await insertRide();
        const paid = await requestSeat(ride.id, PAYING_EMAIL);
        await approve(paid);
        await payFor(paid, PAYING_EMAIL);
        await db.delete(notificationOutbox);
        await moveDeparture(ride.id, -20);
        const refunds = vi
            .spyOn(app.get(PaymentsService), 'refundForRide')
            .mockRejectedValueOnce(new Error('database unavailable'));

        expect(await service.publishNoShowEvents()).toBe(0);
        expect((await rideOf(ride.id)).status).toBe('cancelled_no_show');
        expect((await paymentOf(paid)).status).toBe('paid');

        refunds.mockRestore();
        expect(await service.publishNoShowEvents()).toBe(1);

        expect((await paymentOf(paid)).status).toBe('refunded');
        expect(await notificationsOf(ride.id)).toHaveLength(1);
        expect(await service.publishNoShowEvents(minutesFromNow(1))).toBe(0);
    });

    it('does not publish the same ride again while its event is being processed', async () => {
        await insertRide({ departureAt: minutesFromNow(-20) });
        vi.spyOn(service, 'cancelForNoShow').mockResolvedValue(false);

        expect(await service.publishNoShowEvents()).toBe(1);
        expect(await service.publishNoShowEvents()).toBe(0);
        expect(await service.publishNoShowEvents(minutesFromNow(1))).toBe(1);
    });

    it('cancels once the broker is back when the event could not be published', async () => {
        const ride = await insertRide({ departureAt: minutesFromNow(-20) });
        broker.unavailable = true;

        expect(await service.publishNoShowEvents()).toBe(0);
        expect((await rideOf(ride.id)).status).toBe('published');

        broker.unavailable = false;
        expect(await service.publishNoShowEvents()).toBe(1);
        expect((await rideOf(ride.id)).status).toBe('cancelled_no_show');
    });

    it('no longer lets the driver start, edit or cancel the ride', async () => {
        const ride = await insertRide({ departureAt: minutesFromNow(-20) });
        await service.publishNoShowEvents();

        const start = await as(driverJwt, http().post(`/api/rides/${ride.id}/start`)).expect(409);
        expect(start.body.message).toBe('Esta carona já foi cancelada.');
        await as(driverJwt, http().post(`/api/rides/${ride.id}/cancel`)).expect(409);
        const mine = await as(driverJwt, http().get('/api/rides/mine')).expect(200);
        expect(mine.body.map((item: { id: string }) => item.id)).not.toContain(ride.id);
    });

    it('shows the cancellation in the passenger request list', async () => {
        const ride = await insertRide();
        const requestId = await requestSeat(ride.id, WAITING_EMAIL);
        await moveDeparture(ride.id, -20);
        await service.publishNoShowEvents();

        const mine = await as(
            passengers[WAITING_EMAIL].jwt,
            http().get('/api/ride-requests/mine')
        ).expect(200);
        expect(mine.body).toEqual([
            expect.objectContaining({
                id: requestId,
                status: 'cancelled',
                ride: expect.objectContaining({ status: 'cancelled_no_show' }),
            }),
        ]);
    });
});
