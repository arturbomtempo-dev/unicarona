import { Global, Module, type INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { configureApp } from '../app.setup.js';
import { AuthModule } from '../auth/auth.module.js';
import { DRIZZLE, type Database } from '../database/database.module.js';
import { FIREBASE_MESSAGING } from '../firebase/firebase.module.js';
import { MessageBroker } from '../messaging/message-broker.js';
import { MessagingModule } from '../messaging/messaging.module.js';
import { notificationOutbox } from '../notifications/notification-outbox.table.js';
import { PushNotificationsService } from '../notifications/push-notifications.service.js';
import { PaymentsService } from '../payments/payments.service.js';
import { payments } from '../payments/payments.table.js';
import type { GeoPoint } from '../rides/geography-point.js';
import { rides, type NewRide } from '../rides/rides.table.js';
import { FileStorage } from '../storage/file-storage.js';
import { FakeAsaasGateway } from '../testing/fake-asaas-gateway.js';
import { InMemoryMessageBroker } from '../testing/in-memory-message-broker.js';
import {
    createTestDatabase,
    InMemoryFileStorage,
    type TestDatabase,
} from '../testing/test-database.js';
import { PasswordHasher } from '../users/password-hasher.js';
import { UserDevicesRepository } from '../users/user-devices.repository.js';
import { userDevices } from '../users/user-devices.table.js';
import { users } from '../users/users.table.js';
import { AsaasGateway } from '../wallets/asaas/asaas-gateway.js';
import { wallets } from '../wallets/wallets.table.js';
import { RideRequestsModule } from './ride-requests.module.js';
import { RideRequestsRepository } from './ride-requests.repository.js';
import {
    CPF_REQUIRED_MESSAGE,
    DUPLICATE_REQUEST_MESSAGE,
    OWN_RIDE_REQUEST_MESSAGE,
    REQUEST_CANCEL_CLOSED_MESSAGE,
    REQUEST_NO_SEATS_MESSAGE,
    REQUEST_NOT_CANCELLABLE_MESSAGE,
    REQUEST_NOT_FOUND_MESSAGE,
    REQUEST_NOT_PENDING_MESSAGE,
    REQUEST_REJECT_CLOSED_MESSAGE,
    REQUEST_RIDE_NOT_OPEN_MESSAGE,
    RIDE_DEPARTURE_TOO_SOON_MESSAGE,
    RIDE_NOT_FOUND_MESSAGE,
    RIDE_NOT_REQUESTABLE_MESSAGE,
} from './ride-requests.service.js';
import { rideRequests } from './ride-requests.table.js';

const CPFS: Record<string, string> = {
    'bruno.andrade@pucminas.edu.br': '11144477735',
    'laura.souza@pucminas.edu.br': '52998224725',
    'camila.rocha@pucminas.edu.br': '39053344705',
    'pedro.lima@pucminas.edu.br': '12345678909',
};
const PASSWORD = 'Carona@2026';
const DRIVER_EMAIL = 'bruno.andrade@pucminas.edu.br';
const OTHER_DRIVER_EMAIL = 'laura.souza@pucminas.edu.br';
const PASSENGER_EMAIL = 'camila.rocha@pucminas.edu.br';
const OTHER_PASSENGER_EMAIL = 'pedro.lima@pucminas.edu.br';

const GAMELEIRA: GeoPoint = { latitude: -19.9372, longitude: -43.9879 };
const PUC: GeoPoint = { latitude: -19.9227, longitude: -43.9925 };

const hoursFromNow = (hours: number) => new Date(Date.now() + hours * 3_600_000);
const minutesFromNow = (minutes: number) => new Date(Date.now() + minutes * 60_000);

describe('RideRequests (integration)', () => {
    const sendEachForMulticast = vi.fn();
    let app: INestApplication;
    let client: TestDatabase['client'];
    let db: Database;
    let driverJwt: string;
    let otherDriverJwt: string;
    let passengerJwt: string;
    let otherPassengerJwt: string;
    let driverId: string;
    let otherDriverId: string;
    let passengerId: string;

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

    const insertRide = async (overrides: Partial<NewRide> = {}) => {
        const ride: NewRide = {
            id: randomUUID(),
            driverId,
            originLabel: 'Estação Gameleira',
            originLocation: GAMELEIRA,
            destinationLabel: 'PUC Minas, Campus Coração Eucarístico',
            destinationLocation: PUC,
            departureAt: hoursFromNow(24),
            seats: 2,
            vehicleModel: 'Chevrolet Onix 2022',
            vehiclePlate: 'RNU4E19',
            fareCents: 525,
            feeCents: 75,
            ...overrides,
        };
        const [created] = await db.insert(rides).values(ride).returning();
        return created;
    };

    const requestRide = (jwt: string, rideId: string) =>
        as(jwt, http().post('/api/ride-requests')).send({ rideId });

    beforeAll(async () => {
        ({ client, db } = await createTestDatabase());

        @Global()
        @Module({
            providers: [
                { provide: DRIZZLE, useValue: db },
                { provide: FIREBASE_MESSAGING, useValue: { sendEachForMulticast } },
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
                        }),
                    ],
                }),
                TestInfrastructureModule,
                MessagingModule,
                AuthModule,
                RideRequestsModule,
            ],
        })
            .overrideProvider(AsaasGateway)
            .useValue(new FakeAsaasGateway())
            .overrideProvider(MessageBroker)
            .useValue(new InMemoryMessageBroker())
            .compile();

        app = moduleRef.createNestApplication({ logger: false });
        configureApp(app, { isProduction: false, corsOrigins: '' });
        await app.init();

        const passwordHash = await app.get(PasswordHasher).hash(PASSWORD);
        const account = (email: string, offersRides: boolean) => ({
            id: randomUUID(),
            name: email.split('@')[0].replace('.', ' '),
            email,
            phone: '31999999999',
            cpf: CPFS[email],
            university: 'PUC Minas',
            passwordHash,
            offersRides,
        });
        const driver = account(DRIVER_EMAIL, true);
        const otherDriver = account(OTHER_DRIVER_EMAIL, true);
        const passenger = account(PASSENGER_EMAIL, false);
        const otherPassenger = account(OTHER_PASSENGER_EMAIL, false);
        await db.insert(users).values([driver, otherDriver, passenger, otherPassenger]);
        await db.insert(wallets).values(
            [driver, otherDriver].map((owner, index) => ({
                id: randomUUID(),
                userId: owner.id,
                cpf: '52998224725',
                birthDate: '1995-05-10',
                postalCode: '30535610',
                address: 'Rua Teste',
                addressNumber: '10',
                province: 'Centro',
                asaasAccountId: `acc_${index}`,
                asaasWalletId: `wallet_${index}`,
            }))
        );
        driverId = driver.id;
        otherDriverId = otherDriver.id;
        passengerId = passenger.id;

        driverJwt = await login(DRIVER_EMAIL);
        otherDriverJwt = await login(OTHER_DRIVER_EMAIL);
        passengerJwt = await login(PASSENGER_EMAIL);
        otherPassengerJwt = await login(OTHER_PASSENGER_EMAIL);
    });

    afterEach(async () => {
        sendEachForMulticast.mockReset();
        await db.delete(userDevices);
        await db.delete(notificationOutbox);
        await db.delete(payments);
        await db.delete(rideRequests);
        await db.delete(rides);
    });

    afterAll(async () => {
        await app.close();
        await client.close();
    });

    it('requires the passenger to have a CPF before requesting a seat', async () => {
        const ride = await insertRide();
        await db.update(users).set({ cpf: null }).where(eq(users.id, passengerId));

        const response = await requestRide(passengerJwt, ride.id).expect(409);

        expect(response.body.message).toBe(CPF_REQUIRED_MESSAGE);
        await db.update(users).set({ cpf: CPFS[PASSENGER_EMAIL] }).where(eq(users.id, passengerId));
    });

    it('lets a passenger request a published ride and list the request', async () => {
        const ride = await insertRide();

        const created = await requestRide(passengerJwt, ride.id).expect(201);

        expect(created.body).toMatchObject({
            rideId: ride.id,
            passengerId,
            status: 'pending',
            respondedAt: null,
            ride: {
                id: ride.id,
                seats: 2,
                status: 'published',
                driver: { id: driverId, university: 'PUC Minas' },
            },
            passenger: { id: passengerId, university: 'PUC Minas' },
        });
        expect(created.body.respondedAt).toBeNull();
        expect(await db.select().from(notificationOutbox)).toMatchObject([
            {
                requestId: created.body.id,
                rideId: ride.id,
                recipientId: driverId,
                type: 'requested',
            },
        ]);

        const mine = await as(passengerJwt, http().get('/api/ride-requests/mine')).expect(200);
        expect(mine.body).toHaveLength(1);
        expect(mine.body[0].id).toBe(created.body.id);

        const incoming = await as(driverJwt, http().get('/api/ride-requests/incoming')).expect(200);
        expect(incoming.body).toHaveLength(1);
        expect(incoming.body[0].passenger.id).toBe(passengerId);
    });

    it('approves and rejects pending requests for the ride owner', async () => {
        const ride = await insertRide({ seats: 2 });
        const first = (await requestRide(passengerJwt, ride.id).expect(201)).body;
        const second = (await requestRide(otherPassengerJwt, ride.id).expect(201)).body;

        const approved = await as(
            driverJwt,
            http().post(`/api/ride-requests/${first.id}/approve`)
        ).expect(200);
        expect(approved.body.status).toBe('approved');
        expect(approved.body.respondedAt).toEqual(expect.any(String));

        const rejected = await as(
            driverJwt,
            http().post(`/api/ride-requests/${second.id}/reject`)
        ).expect(200);
        expect(rejected.body.status).toBe('rejected');
        expect(rejected.body.respondedAt).toEqual(expect.any(String));
        expect(await db.select().from(notificationOutbox)).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    requestId: first.id,
                    recipientId: driverId,
                    type: 'requested',
                }),
                expect.objectContaining({
                    requestId: second.id,
                    recipientId: driverId,
                    type: 'requested',
                }),
                expect.objectContaining({
                    requestId: first.id,
                    recipientId: passengerId,
                    type: 'approved',
                }),
                expect.objectContaining({ requestId: second.id, type: 'rejected' }),
            ])
        );
    });

    it('delivers the request to registered driver devices and marks it processed', async () => {
        const ride = await insertRide();
        const created = (await requestRide(passengerJwt, ride.id).expect(201)).body;
        await app.get(UserDevicesRepository).register(driverId, 'driver-fcm-token');
        sendEachForMulticast.mockResolvedValue({ responses: [{ success: true }] });

        await app.get(PushNotificationsService).processPending();

        expect(sendEachForMulticast).toHaveBeenCalledWith(
            expect.objectContaining({
                tokens: ['driver-fcm-token'],
                android: expect.objectContaining({ priority: 'high' }),
                data: expect.objectContaining({
                    type: 'requested',
                    requestId: created.id,
                    rideId: ride.id,
                    recipientId: driverId,
                }),
            })
        );
        const [event] = await db.select().from(notificationOutbox);
        expect(event.processedAt).toBeInstanceOf(Date);
        expect(event.attempts).toBe(1);
    });

    it('removes an invalid device token after a failed delivery', async () => {
        const ride = await insertRide();
        await requestRide(passengerJwt, ride.id).expect(201);
        await app.get(UserDevicesRepository).register(driverId, 'expired-fcm-token');
        sendEachForMulticast.mockResolvedValue({
            responses: [
                { success: false, error: { code: 'messaging/registration-token-not-registered' } },
            ],
        });

        await app.get(PushNotificationsService).processPending();

        expect(await app.get(UserDevicesRepository).listTokens(driverId)).toEqual([]);
        const [event] = await db.select().from(notificationOutbox);
        expect(event.processedAt).toBeInstanceOf(Date);
    });

    it('finishes an event without sending when the recipient has no device', async () => {
        const ride = await insertRide();
        await requestRide(passengerJwt, ride.id).expect(201);

        await app.get(PushNotificationsService).processPending();

        expect(sendEachForMulticast).not.toHaveBeenCalled();
        const [event] = await db.select().from(notificationOutbox);
        expect(event.processedAt).toBeInstanceOf(Date);
    });

    it('keeps a failed delivery pending without undoing the request', async () => {
        const ride = await insertRide();
        const created = (await requestRide(passengerJwt, ride.id).expect(201)).body;
        await app.get(UserDevicesRepository).register(driverId, 'temporary-fcm-token');
        sendEachForMulticast.mockRejectedValue(new Error('FCM unavailable'));

        await app.get(PushNotificationsService).processPending();

        const [event] = await db.select().from(notificationOutbox);
        expect(event.processedAt).toBeNull();
        expect(event.nextAttemptAt.getTime()).toBeGreaterThan(Date.now());
        expect(event.attempts).toBe(1);
        expect((await db.select().from(rideRequests))[0].id).toBe(created.id);
    });

    it('sends approval and rejection to each passenger', async () => {
        const ride = await insertRide();
        const approved = (await requestRide(passengerJwt, ride.id).expect(201)).body;
        const rejected = (await requestRide(otherPassengerJwt, ride.id).expect(201)).body;
        await app.get(UserDevicesRepository).register(passengerId, 'approved-fcm-token');
        const [otherPassenger] = await db
            .select({ id: users.id })
            .from(users)
            .where(eq(users.email, OTHER_PASSENGER_EMAIL));
        await app.get(UserDevicesRepository).register(otherPassenger.id, 'rejected-fcm-token');
        sendEachForMulticast.mockResolvedValue({ responses: [{ success: true }] });

        await as(driverJwt, http().post(`/api/ride-requests/${approved.id}/approve`)).expect(200);
        await as(driverJwt, http().post(`/api/ride-requests/${rejected.id}/reject`)).expect(200);
        await app.get(PushNotificationsService).processPending();

        expect(sendEachForMulticast).toHaveBeenCalledTimes(2);
        expect(sendEachForMulticast).toHaveBeenCalledWith(
            expect.objectContaining({
                tokens: ['approved-fcm-token'],
                data: expect.objectContaining({ type: 'approved', requestId: approved.id }),
            })
        );
        expect(sendEachForMulticast).toHaveBeenCalledWith(
            expect.objectContaining({
                tokens: ['rejected-fcm-token'],
                data: expect.objectContaining({ type: 'rejected', requestId: rejected.id }),
            })
        );
    });

    it('allows the passenger to cancel pending and approved requests while the ride is published', async () => {
        const ride = await insertRide();
        const pending = (await requestRide(passengerJwt, ride.id).expect(201)).body;

        const cancelledPending = await as(
            passengerJwt,
            http().post(`/api/ride-requests/${pending.id}/cancel`)
        ).expect(200);
        expect(cancelledPending.body.status).toBe('cancelled');

        const again = (await requestRide(passengerJwt, ride.id).expect(201)).body;
        await as(driverJwt, http().post(`/api/ride-requests/${again.id}/approve`)).expect(200);

        const cancelledApproved = await as(
            passengerJwt,
            http().post(`/api/ride-requests/${again.id}/cancel`)
        ).expect(200);
        expect(cancelledApproved.body.status).toBe('cancelled');
    });

    it.each(['pending', 'approved', 'paid'] as const)(
        'notifies the driver once when the passenger cancels a request in state %s',
        async (state) => {
            const ride = await insertRide();
            const created = (await requestRide(passengerJwt, ride.id).expect(201)).body;
            if (state !== 'pending') {
                await as(driverJwt, http().post(`/api/ride-requests/${created.id}/approve`)).expect(
                    200
                );
            }
            if (state === 'paid') {
                await db
                    .update(payments)
                    .set({ status: 'paid', paidAt: new Date() })
                    .where(eq(payments.requestId, created.id));
            }
            await db.delete(notificationOutbox);

            await as(passengerJwt, http().post(`/api/ride-requests/${created.id}/cancel`)).expect(
                200
            );

            expect(await db.select().from(notificationOutbox)).toMatchObject([
                {
                    requestId: created.id,
                    rideId: ride.id,
                    recipientId: driverId,
                    type: 'request_cancelled',
                    processedAt: null,
                },
            ]);
            if (state === 'paid') {
                const [payment] = await db
                    .select()
                    .from(payments)
                    .where(eq(payments.requestId, created.id));
                expect(['refund_pending', 'refunded']).toContain(payment.status);
            }
        }
    );

    it('does not duplicate the cancellation event when the passenger repeats the operation', async () => {
        const ride = await insertRide();
        const created = (await requestRide(passengerJwt, ride.id).expect(201)).body;
        await db.delete(notificationOutbox);

        await as(passengerJwt, http().post(`/api/ride-requests/${created.id}/cancel`)).expect(200);
        await as(passengerJwt, http().post(`/api/ride-requests/${created.id}/cancel`)).expect(409);

        expect(await db.select().from(notificationOutbox)).toMatchObject([
            { requestId: created.id, type: 'request_cancelled' },
        ]);
    });

    it('persists one event when two cancellation attempts arrive together', async () => {
        const ride = await insertRide();
        const created = (await requestRide(passengerJwt, ride.id).expect(201)).body;
        await db.delete(notificationOutbox);

        const responses = await Promise.all([
            as(passengerJwt, http().post(`/api/ride-requests/${created.id}/cancel`)),
            as(passengerJwt, http().post(`/api/ride-requests/${created.id}/cancel`)),
        ]);

        expect(responses.map((response) => response.status).sort((a, b) => a - b)).toEqual([
            200, 409,
        ]);
        expect(await db.select().from(notificationOutbox)).toMatchObject([
            { requestId: created.id, type: 'request_cancelled' },
        ]);
    });

    it('rolls the cancellation back when the notification event cannot be persisted', async () => {
        const ride = await insertRide();
        const created = (await requestRide(passengerJwt, ride.id).expect(201)).body;
        await db.delete(notificationOutbox);
        await client.exec(`
            CREATE FUNCTION reject_cancellation_event() RETURNS trigger AS $$
            BEGIN
                IF NEW.type::text = 'request_cancelled' THEN
                    RAISE EXCEPTION 'notification storage unavailable';
                END IF;
                RETURN NEW;
            END;
            $$ LANGUAGE plpgsql;
            CREATE TRIGGER reject_cancellation_event
                BEFORE INSERT ON notification_outbox
                FOR EACH ROW EXECUTE FUNCTION reject_cancellation_event();
        `);
        try {
            await as(passengerJwt, http().post(`/api/ride-requests/${created.id}/cancel`)).expect(
                500
            );

            const [stored] = await db
                .select()
                .from(rideRequests)
                .where(eq(rideRequests.id, created.id));
            expect(stored.status).toBe('pending');
            expect(await db.select().from(notificationOutbox)).toEqual([]);
        } finally {
            await client.exec(`
                DROP TRIGGER reject_cancellation_event ON notification_outbox;
                DROP FUNCTION reject_cancellation_event();
            `);
        }
    });

    it('does not notify the driver when cancellation is forbidden', async () => {
        const ride = await insertRide();
        const created = (await requestRide(passengerJwt, ride.id).expect(201)).body;
        await db.delete(notificationOutbox);

        await as(otherPassengerJwt, http().post(`/api/ride-requests/${created.id}/cancel`)).expect(
            404
        );
        expect(await db.select().from(notificationOutbox)).toEqual([]);

        await db.update(rides).set({ status: 'in_progress' }).where(eq(rides.id, ride.id));
        await as(passengerJwt, http().post(`/api/ride-requests/${created.id}/cancel`)).expect(409);
        expect(await db.select().from(notificationOutbox)).toEqual([]);

        await db.update(rides).set({ status: 'published' }).where(eq(rides.id, ride.id));
        await as(driverJwt, http().post(`/api/ride-requests/${created.id}/reject`)).expect(200);
        await db.delete(notificationOutbox);
        await as(passengerJwt, http().post(`/api/ride-requests/${created.id}/cancel`)).expect(409);
        expect(await db.select().from(notificationOutbox)).toEqual([]);
    });

    it('delivers the cancellation only to the driver and marks its event processed', async () => {
        const ride = await insertRide();
        const created = (await requestRide(passengerJwt, ride.id).expect(201)).body;
        await db.delete(notificationOutbox);
        await app.get(UserDevicesRepository).register(driverId, 'driver-cancellation-token');
        await app.get(UserDevicesRepository).register(passengerId, 'passenger-token');
        sendEachForMulticast.mockResolvedValue({ responses: [{ success: true }] });
        await as(passengerJwt, http().post(`/api/ride-requests/${created.id}/cancel`)).expect(200);

        await app.get(PushNotificationsService).processPending();

        expect(sendEachForMulticast).toHaveBeenCalledTimes(1);
        expect(sendEachForMulticast).toHaveBeenCalledWith(
            expect.objectContaining({
                tokens: ['driver-cancellation-token'],
                notification: {
                    title: 'Solicitação de carona cancelada',
                    body: 'Um passageiro cancelou a solicitação de vaga na sua carona.',
                },
                data: expect.objectContaining({
                    type: 'request_cancelled',
                    requestId: created.id,
                    rideId: ride.id,
                    recipientId: driverId,
                }),
            })
        );
        const [event] = await db.select().from(notificationOutbox);
        expect(event.processedAt).toBeInstanceOf(Date);
    });

    it('keeps the cancellation committed and retries its notification after a delivery failure', async () => {
        const ride = await insertRide();
        const created = (await requestRide(passengerJwt, ride.id).expect(201)).body;
        await db.delete(notificationOutbox);
        await app.get(UserDevicesRepository).register(driverId, 'driver-cancellation-token');
        sendEachForMulticast.mockRejectedValue(new Error('FCM unavailable'));
        await as(passengerJwt, http().post(`/api/ride-requests/${created.id}/cancel`)).expect(200);

        await app.get(PushNotificationsService).processPending();

        const [event] = await db.select().from(notificationOutbox);
        expect(event).toMatchObject({ type: 'request_cancelled', attempts: 1, processedAt: null });
        expect(event.nextAttemptAt.getTime()).toBeGreaterThan(Date.now());
        const [stored] = await db
            .select()
            .from(rideRequests)
            .where(eq(rideRequests.id, created.id));
        expect(stored.status).toBe('cancelled');

        await db
            .update(notificationOutbox)
            .set({ nextAttemptAt: new Date(Date.now() - 1_000) })
            .where(eq(notificationOutbox.id, event.id));
        sendEachForMulticast.mockResolvedValue({ responses: [{ success: true }] });

        await app.get(PushNotificationsService).processPending();

        const [retried] = await db.select().from(notificationOutbox);
        expect(retried.attempts).toBe(2);
        expect(retried.processedAt).toBeInstanceOf(Date);
        expect(sendEachForMulticast).toHaveBeenCalledTimes(2);
    });

    it('starts notification dispatch before a subsequent refund failure', async () => {
        const ride = await insertRide();
        const created = (await requestRide(passengerJwt, ride.id).expect(201)).body;
        await db.delete(notificationOutbox);
        const dispatch = vi.spyOn(app.get(PushNotificationsService), 'kick');
        const refund = vi
            .spyOn(app.get(PaymentsService), 'refundForRequest')
            .mockRejectedValueOnce(new Error('refund unavailable'));
        try {
            await as(passengerJwt, http().post(`/api/ride-requests/${created.id}/cancel`)).expect(
                500
            );

            expect(dispatch).toHaveBeenCalledTimes(1);
            expect(dispatch.mock.invocationCallOrder[0]).toBeLessThan(
                refund.mock.invocationCallOrder[0]
            );
            expect(await db.select().from(notificationOutbox)).toMatchObject([
                { requestId: created.id, type: 'request_cancelled' },
            ]);
        } finally {
            dispatch.mockRestore();
            refund.mockRestore();
        }
    });

    it('blocks cancel after the ride becomes in_progress', async () => {
        const ride = await insertRide();
        const created = (await requestRide(passengerJwt, ride.id).expect(201)).body;
        await as(driverJwt, http().post(`/api/ride-requests/${created.id}/approve`)).expect(200);
        await db.update(rides).set({ status: 'in_progress' }).where(eq(rides.id, ride.id));

        const response = await as(
            passengerJwt,
            http().post(`/api/ride-requests/${created.id}/cancel`)
        ).expect(409);
        expect(response.body.message).toBe(REQUEST_CANCEL_CLOSED_MESSAGE);
    });

    it('rejects requesting the own ride', async () => {
        const ride = await insertRide();
        const response = await requestRide(driverJwt, ride.id).expect(403);
        expect(response.body.message).toBe(OWN_RIDE_REQUEST_MESSAGE);
        expect(await db.select().from(notificationOutbox)).toEqual([]);
    });

    it('rejects a second active request for the same ride and passenger', async () => {
        const ride = await insertRide();
        await requestRide(passengerJwt, ride.id).expect(201);
        const response = await requestRide(passengerJwt, ride.id).expect(409);
        expect(response.body.message).toBe(DUPLICATE_REQUEST_MESSAGE);
    });

    it('rejects requests when departure is less than 30 minutes away', async () => {
        const ride = await insertRide({ departureAt: minutesFromNow(20) });
        const response = await requestRide(passengerJwt, ride.id).expect(409);
        expect(response.body.message).toBe(RIDE_DEPARTURE_TOO_SOON_MESSAGE);
    });

    it('rejects requests at the 30-minute cutoff', async () => {
        const ride = await insertRide({ departureAt: minutesFromNow(30) });
        const response = await requestRide(passengerJwt, ride.id).expect(409);
        expect(response.body.message).toBe(RIDE_DEPARTURE_TOO_SOON_MESSAGE);
    });

    it('rejects requests when the driver account is inactive', async () => {
        const ride = await insertRide();
        await db.update(users).set({ status: 'inactive' }).where(eq(users.id, driverId));

        const response = await requestRide(passengerJwt, ride.id).expect(409);

        expect(response.body.message).toBe(RIDE_NOT_REQUESTABLE_MESSAGE);
        await db.update(users).set({ status: 'active' }).where(eq(users.id, driverId));
    });

    it('rejects requests for rides that are not published', async () => {
        const ride = await insertRide({ status: 'cancelled' });
        const response = await requestRide(passengerJwt, ride.id).expect(409);
        expect(response.body.message).toBe(RIDE_NOT_REQUESTABLE_MESSAGE);
    });

    it('returns 404 for an unknown ride', async () => {
        const response = await requestRide(passengerJwt, randomUUID()).expect(404);
        expect(response.body.message).toBe(RIDE_NOT_FOUND_MESSAGE);
    });

    it('hides other drivers requests and blocks foreign approve or reject', async () => {
        const ride = await insertRide();
        const created = (await requestRide(passengerJwt, ride.id).expect(201)).body;

        const incoming = await as(otherDriverJwt, http().get('/api/ride-requests/incoming')).expect(
            200
        );
        expect(incoming.body).toEqual([]);

        const approve = await as(
            otherDriverJwt,
            http().post(`/api/ride-requests/${created.id}/approve`)
        ).expect(404);
        expect(approve.body.message).toBe(REQUEST_NOT_FOUND_MESSAGE);

        const reject = await as(
            otherDriverJwt,
            http().post(`/api/ride-requests/${created.id}/reject`)
        ).expect(404);
        expect(reject.body.message).toBe(REQUEST_NOT_FOUND_MESSAGE);
    });

    it('blocks passengers from cancelling someone else request', async () => {
        const ride = await insertRide();
        const created = (await requestRide(passengerJwt, ride.id).expect(201)).body;

        const response = await as(
            otherPassengerJwt,
            http().post(`/api/ride-requests/${created.id}/cancel`)
        ).expect(404);
        expect(response.body.message).toBe(REQUEST_NOT_FOUND_MESSAGE);
    });

    it('blocks approve when approved requests already fill the seats', async () => {
        const ride = await insertRide({ seats: 1 });
        const first = (await requestRide(passengerJwt, ride.id).expect(201)).body;
        const [otherPassenger] = await db
            .select()
            .from(users)
            .where(eq(users.email, OTHER_PASSENGER_EMAIL));
        const secondId = randomUUID();
        await db.insert(rideRequests).values({
            id: secondId,
            rideId: ride.id,
            passengerId: otherPassenger.id,
            status: 'pending',
        });
        const second = { id: secondId };

        await as(driverJwt, http().post(`/api/ride-requests/${first.id}/approve`)).expect(200);

        const response = await as(
            driverJwt,
            http().post(`/api/ride-requests/${second.id}/approve`)
        ).expect(409);
        expect(response.body.message).toBe(REQUEST_NO_SEATS_MESSAGE);

        const stillPending = await db
            .select()
            .from(rideRequests)
            .where(eq(rideRequests.id, second.id));
        expect(stillPending[0]?.status).toBe('pending');
    });

    it('approves only one request when two approvals race for the last seat', async () => {
        const ride = await insertRide({ seats: 1 });
        const first = (await requestRide(passengerJwt, ride.id).expect(201)).body;
        const [otherPassenger] = await db
            .select()
            .from(users)
            .where(eq(users.email, OTHER_PASSENGER_EMAIL));
        const secondId = randomUUID();
        await db.insert(rideRequests).values({
            id: secondId,
            rideId: ride.id,
            passengerId: otherPassenger.id,
            status: 'pending',
        });
        const second = { id: secondId };

        const results = await Promise.allSettled([
            as(driverJwt, http().post(`/api/ride-requests/${first.id}/approve`)),
            as(driverJwt, http().post(`/api/ride-requests/${second.id}/approve`)),
        ]);

        const statuses = await Promise.all(
            results.map(async (result) => {
                if (result.status !== 'fulfilled') {
                    throw result.reason;
                }
                return result.value.status;
            })
        );

        expect(statuses.sort((left, right) => left - right)).toEqual([200, 409]);

        const approved = await db
            .select()
            .from(rideRequests)
            .where(eq(rideRequests.status, 'approved'));
        expect(approved).toHaveLength(1);
    });

    it('blocks approving or rejecting a request that is no longer pending', async () => {
        const ride = await insertRide();
        const created = (await requestRide(passengerJwt, ride.id).expect(201)).body;
        await as(driverJwt, http().post(`/api/ride-requests/${created.id}/approve`)).expect(200);

        const approveAgain = await as(
            driverJwt,
            http().post(`/api/ride-requests/${created.id}/approve`)
        ).expect(409);
        expect(approveAgain.body.message).toBe(REQUEST_NOT_PENDING_MESSAGE);

        const reject = await as(
            driverJwt,
            http().post(`/api/ride-requests/${created.id}/reject`)
        ).expect(409);
        expect(reject.body.message).toBe(REQUEST_NOT_PENDING_MESSAGE);
    });

    it('blocks cancelling a rejected request', async () => {
        const ride = await insertRide();
        const created = (await requestRide(passengerJwt, ride.id).expect(201)).body;
        await as(driverJwt, http().post(`/api/ride-requests/${created.id}/reject`)).expect(200);

        const response = await as(
            passengerJwt,
            http().post(`/api/ride-requests/${created.id}/cancel`)
        ).expect(409);
        expect(response.body.message).toBe(REQUEST_NOT_CANCELLABLE_MESSAGE);
    });

    it('reserves the last seat as soon as a request is created', async () => {
        const ride = await insertRide({ seats: 1 });
        await requestRide(passengerJwt, ride.id).expect(201);

        const response = await requestRide(otherPassengerJwt, ride.id).expect(409);
        expect(response.body.message).toBe(REQUEST_NO_SEATS_MESSAGE);
    });

    it('accepts only one request when two passengers race for the last seat', async () => {
        const ride = await insertRide({ seats: 1 });

        const results = await Promise.allSettled([
            requestRide(passengerJwt, ride.id),
            requestRide(otherPassengerJwt, ride.id),
        ]);

        const statuses = await Promise.all(
            results.map(async (result) => {
                if (result.status !== 'fulfilled') throw result.reason;
                return result.value.status;
            })
        );
        expect(statuses.sort((left, right) => left - right)).toEqual([201, 409]);

        const conflict = results.find(
            (result) => result.status === 'fulfilled' && result.value.status === 409
        );
        if (conflict?.status !== 'fulfilled') throw new Error('missing conflict response');
        expect(conflict.value.body.message).toBe(REQUEST_NO_SEATS_MESSAGE);

        const pending = await db
            .select()
            .from(rideRequests)
            .where(eq(rideRequests.rideId, ride.id));
        expect(pending).toHaveLength(1);
        expect(pending[0]?.status).toBe('pending');
    });

    it('blocks a new request when every seat is already approved', async () => {
        const ride = await insertRide({ seats: 1 });
        const created = (await requestRide(passengerJwt, ride.id).expect(201)).body;
        await as(driverJwt, http().post(`/api/ride-requests/${created.id}/approve`)).expect(200);

        const response = await requestRide(otherPassengerJwt, ride.id).expect(409);
        expect(response.body.message).toBe(REQUEST_NO_SEATS_MESSAGE);
    });

    it('blocks rejecting a pending request after the ride starts', async () => {
        const ride = await insertRide();
        const created = (await requestRide(passengerJwt, ride.id).expect(201)).body;
        await db.update(rides).set({ status: 'in_progress' }).where(eq(rides.id, ride.id));

        const response = await as(
            driverJwt,
            http().post(`/api/ride-requests/${created.id}/reject`)
        ).expect(409);
        expect(response.body.message).toBe(REQUEST_REJECT_CLOSED_MESSAGE);
    });

    it('validates the ride id and request id', async () => {
        const badCreate = await requestRide(passengerJwt, 'not-a-uuid').expect(400);
        expect(badCreate.body.errors).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    field: 'rideId',
                    message: 'Identificador de carona inválido.',
                }),
            ])
        );

        const badApprove = await as(
            driverJwt,
            http().post('/api/ride-requests/not-a-uuid/approve')
        ).expect(400);
        expect(badApprove.body.errors).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    field: 'id',
                    message: 'Identificador de solicitação inválido.',
                }),
            ])
        );
    });

    it.each([
        ['approve', 'driver'],
        ['reject', 'driver'],
        ['cancel', 'passenger'],
    ] as const)('answers 404 to %s a request that does not exist', async (action, actor) => {
        const response = await as(
            actor === 'driver' ? driverJwt : passengerJwt,
            http().post(`/api/ride-requests/${randomUUID()}/${action}`)
        ).expect(404);

        expect(response.body.message).toBe(REQUEST_NOT_FOUND_MESSAGE);
    });

    it('blocks approving a pending request once the ride has started, without charging', async () => {
        const ride = await insertRide();
        const created = (await requestRide(passengerJwt, ride.id).expect(201)).body;
        await db.update(rides).set({ status: 'in_progress' }).where(eq(rides.id, ride.id));

        const response = await as(
            driverJwt,
            http().post(`/api/ride-requests/${created.id}/approve`)
        ).expect(409);

        expect(response.body.message).toBe(REQUEST_RIDE_NOT_OPEN_MESSAGE);
        const [stored] = await db
            .select()
            .from(rideRequests)
            .where(eq(rideRequests.id, created.id));
        expect(stored.status).toBe('pending');
        expect(await db.select().from(payments)).toHaveLength(0);
    });

    it('does not tell the passenger about an approval that was already undone', async () => {
        const ride = await insertRide();
        const created = (await requestRide(passengerJwt, ride.id).expect(201)).body;

        await app.get(RideRequestsRepository).enqueueApprovedNotification(created.id);

        const approvals = await db
            .select()
            .from(notificationOutbox)
            .where(eq(notificationOutbox.type, 'approved'));
        expect(approvals).toHaveLength(0);
    });

    it('keeps passenger and driver lists scoped to the actor', async () => {
        const ride = await insertRide();
        const otherRide = await insertRide({ driverId: otherDriverId, vehiclePlate: 'ABC1D23' });
        await requestRide(passengerJwt, ride.id).expect(201);
        await requestRide(otherPassengerJwt, otherRide.id).expect(201);

        const mine = await as(passengerJwt, http().get('/api/ride-requests/mine')).expect(200);
        expect(mine.body).toHaveLength(1);
        expect(mine.body[0].rideId).toBe(ride.id);

        const incoming = await as(driverJwt, http().get('/api/ride-requests/incoming')).expect(200);
        expect(incoming.body).toHaveLength(1);
        expect(incoming.body[0].passengerId).toBe(passengerId);
    });
});
