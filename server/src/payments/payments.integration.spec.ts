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
import { RideRequestsModule } from '../ride-requests/ride-requests.module.js';
import { rideRequests } from '../ride-requests/ride-requests.table.js';
import { RidesModule } from '../rides/rides.module.js';
import { rides } from '../rides/rides.table.js';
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
import { PaymentsModule } from './payments.module.js';
import { PaymentsService, PAYMENT_EXPIRATION_MINUTES } from './payments.service.js';
import { payments } from './payments.table.js';

const PASSWORD = 'Carona@2026';
const CPFS: Record<string, string> = {
    'bruno.andrade@pucminas.edu.br': '11144477735',
    'camila.rocha@pucminas.edu.br': '39053344705',
    'pedro.lima@pucminas.edu.br': '12345678909',
};
const WEBHOOK_TOKEN = 'webhook-token-with-16-chars';

describe('Payments (integration)', () => {
    let app: INestApplication;
    let client: TestDatabase['client'];
    let db: Database;
    let asaas: FakeAsaasGateway;
    let broker: InMemoryMessageBroker;
    let service: PaymentsService;
    let driverJwt: string;
    let passengerJwt: string;
    let otherPassengerJwt: string;
    let driverId: string;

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

    const insertRide = async (seats = 1) => {
        const [ride] = await db
            .insert(rides)
            .values({
                id: randomUUID(),
                driverId,
                originLabel: 'Estação Gameleira',
                originLocation: { latitude: -19.9372, longitude: -43.9879 },
                destinationLabel: 'PUC Minas',
                destinationLocation: { latitude: -19.9227, longitude: -43.9925 },
                departureAt: new Date(Date.now() + 24 * 3_600_000),
                seats,
                vehicleModel: 'Chevrolet Onix 2022',
                vehiclePlate: 'RNU4E19',
                fareCents: 525,
                feeCents: 75,
            })
            .returning();
        return ride;
    };

    const approvedRequest = async (options: { jwt?: string; rideId?: string } = {}) => {
        const ride = options.rideId ? { id: options.rideId } : await insertRide();
        const created = (
            await as(options.jwt ?? passengerJwt, http().post('/api/ride-requests')).send({
                rideId: ride.id,
            })
        ).body;
        await as(driverJwt, http().post(`/api/ride-requests/${created.id}/approve`)).expect(200);
        return { ride, requestId: created.id as string };
    };

    const paymentOf = async (requestId: string) =>
        (await db.select().from(payments).where(eq(payments.requestId, requestId)))[0];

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
                            ASAAS_WEBHOOK_TOKEN: WEBHOOK_TOKEN,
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
        service = app.get(PaymentsService);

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
        const driver = account('bruno.andrade@pucminas.edu.br', true);
        const passenger = account('camila.rocha@pucminas.edu.br', false);
        const otherPassenger = account('pedro.lima@pucminas.edu.br', false);
        await db.insert(users).values([driver, passenger, otherPassenger]);
        driverId = driver.id;
        await db.insert(wallets).values({
            id: randomUUID(),
            userId: driver.id,
            cpf: '52998224725',
            birthDate: '1995-05-10',
            postalCode: '30535610',
            address: 'Rua Teste',
            addressNumber: '10',
            province: 'Centro',
            asaasAccountId: 'acc_driver',
            asaasWalletId: 'wallet_driver',
        });

        driverJwt = await login(driver.email);
        passengerJwt = await login(passenger.email);
        otherPassengerJwt = await login(otherPassenger.email);
    });

    afterEach(async () => {
        asaas.chargeFailures = 0;
        asaas.chargeAttempts = 0;
        asaas.refundFailures = 0;
        asaas.paymentStatus = 'PENDING';
        asaas.customers.length = 0;
        asaas.payments.length = 0;
        asaas.cancelledPayments.length = 0;
        asaas.refundedPayments.length = 0;
        asaas.refundStatuses.length = 0;
        asaas.refundOutcome = 'DONE';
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

    it('generates a PIX charge split to the driver when the request is approved', async () => {
        const { requestId } = await approvedRequest();

        expect(asaas.customers).toMatchObject([{ cpfCnpj: '39053344705' }]);
        expect(asaas.payments).toMatchObject([
            {
                valueCents: 600,
                externalReference: requestId,
                split: { walletId: 'wallet_driver', fixedValueCents: 501 },
            },
        ]);
        const response = await as(
            passengerJwt,
            http().get(`/api/payments/ride-requests/${requestId}`)
        ).expect(200);
        expect(response.body).toMatchObject({
            requestId,
            status: 'pending',
            amountCents: 600,
            pixCopyPaste: '00020126pix-copy-paste',
            pixQrCodeImage: 'aW1hZ2U=',
        });
        const expiresInMs = new Date(response.body.expiresAt).getTime() - Date.now();
        expect(expiresInMs).toBeGreaterThan((PAYMENT_EXPIRATION_MINUTES - 1) * 60_000);
        expect(expiresInMs).toBeLessThanOrEqual(PAYMENT_EXPIRATION_MINUTES * 60_000);
    });

    it('exposes the payment summary inside the passenger request list', async () => {
        const { requestId } = await approvedRequest();

        const list = await as(passengerJwt, http().get('/api/ride-requests/mine')).expect(200);

        expect(list.body[0]).toMatchObject({
            id: requestId,
            payment: { status: 'pending', amountCents: 600 },
        });
    });

    it('retries the charge up to 3 times and recovers from transient failures', async () => {
        asaas.chargeFailures = 2;

        const { requestId } = await approvedRequest();

        expect(asaas.chargeAttempts).toBe(3);
        expect((await paymentOf(requestId)).status).toBe('pending');
    });

    it('reverts the approval to pending when the charge fails 3 times', async () => {
        asaas.chargeFailures = 3;
        const ride = await insertRide();
        const created = (
            await as(passengerJwt, http().post('/api/ride-requests')).send({ rideId: ride.id })
        ).body;

        await as(driverJwt, http().post(`/api/ride-requests/${created.id}/approve`)).expect(502);

        expect(asaas.chargeAttempts).toBe(3);
        const [reverted] = await db.select().from(rideRequests);
        expect(reverted.status).toBe('pending');
        expect(await paymentOf(created.id)).toBeUndefined();
        const approvals = await db
            .select()
            .from(notificationOutbox)
            .where(eq(notificationOutbox.type, 'approved'));
        expect(approvals).toHaveLength(0);
    });

    it('hides the payment from other passengers', async () => {
        const { requestId } = await approvedRequest();

        await as(otherPassengerJwt, http().get(`/api/payments/ride-requests/${requestId}`)).expect(
            404
        );
    });

    it('confirms the payment and notifies the driver when the webhook arrives', async () => {
        const { requestId } = await approvedRequest();
        const payment = await paymentOf(requestId);

        await http()
            .post('/api/payments/webhooks/asaas')
            .set('asaas-access-token', WEBHOOK_TOKEN)
            .send({ event: 'PAYMENT_RECEIVED', payment: { id: payment.asaasPaymentId } })
            .expect(204);

        const confirmed = await paymentOf(requestId);
        expect(confirmed.status).toBe('paid');
        expect(confirmed.paidAt).not.toBeNull();
        const outbox = await db
            .select()
            .from(notificationOutbox)
            .where(eq(notificationOutbox.type, 'payment_confirmed'));
        expect(outbox).toMatchObject([{ recipientId: driverId, requestId }]);
    });

    it('rejects webhooks with a wrong token', async () => {
        await http()
            .post('/api/payments/webhooks/asaas')
            .set('asaas-access-token', 'wrong-token-wrong-token')
            .send({ event: 'PAYMENT_RECEIVED', payment: { id: 'pay_1' } })
            .expect(401);
        await http()
            .post('/api/payments/webhooks/asaas')
            .send({ event: 'PAYMENT_RECEIVED', payment: { id: 'pay_1' } })
            .expect(401);
    });

    it('confirms the payment by polling Asaas when the webhook is late', async () => {
        const { requestId } = await approvedRequest();
        asaas.paymentStatus = 'CONFIRMED';

        const response = await as(
            passengerJwt,
            http().get(`/api/payments/ride-requests/${requestId}`)
        ).expect(200);

        expect(response.body).toMatchObject({ status: 'paid', pixCopyPaste: null });
    });

    it('expires an unpaid charge, frees the seat and notifies the driver', async () => {
        const { ride, requestId } = await approvedRequest();
        await db
            .update(payments)
            .set({ expiresAt: new Date(Date.now() - 1_000) })
            .where(eq(payments.requestId, requestId));

        expect(await service.publishDueEvents()).toBe(1);

        expect(broker.published).toMatchObject([{ queue: 'payments', type: 'expire' }]);
        expect((await paymentOf(requestId)).status).toBe('expired');
        const [request] = await db.select().from(rideRequests);
        expect(request.status).toBe('expired');
        expect(asaas.cancelledPayments).toHaveLength(1);
        const released = await db
            .select()
            .from(notificationOutbox)
            .where(eq(notificationOutbox.type, 'seat_released'));
        expect(released).toMatchObject([{ recipientId: driverId, requestId }]);

        const another = await as(otherPassengerJwt, http().post('/api/ride-requests')).send({
            rideId: ride.id,
        });
        expect(another.status).toBe(201);
    });

    it('does not expire a charge that is still within the 15 minutes', async () => {
        const { requestId } = await approvedRequest();

        expect(await service.publishDueEvents()).toBe(0);
        expect(broker.published).toHaveLength(0);
        expect((await paymentOf(requestId)).status).toBe('pending');
    });

    it('does not expire a charge that was paid but whose webhook has not arrived', async () => {
        const { requestId } = await approvedRequest();
        await db
            .update(payments)
            .set({ expiresAt: new Date(Date.now() - 1_000) })
            .where(eq(payments.requestId, requestId));
        asaas.paymentStatus = 'RECEIVED';

        await service.publishDueEvents();

        expect((await paymentOf(requestId)).status).toBe('paid');
    });

    it('publishes the refund event right after the passenger cancels and the worker refunds it', async () => {
        const { requestId } = await approvedRequest();
        asaas.paymentStatus = 'CONFIRMED';
        await as(passengerJwt, http().get(`/api/payments/ride-requests/${requestId}`)).expect(200);

        await as(passengerJwt, http().post(`/api/ride-requests/${requestId}/cancel`)).expect(200);

        const refunded = await paymentOf(requestId);
        expect(broker.published).toMatchObject([
            { queue: 'payments', type: 'refund', payload: { paymentId: refunded.id } },
        ]);
        expect(asaas.refundedPayments).toEqual([refunded.asaasPaymentId]);
        expect(refunded.status).toBe('refunded');
        const requestedToRefundedMs =
            refunded.refundedAt!.getTime() - refunded.refundRequestedAt!.getTime();
        expect(requestedToRefundedMs).toBeLessThan(2 * 60_000);
    });

    it('retries a failed refund later without losing it', async () => {
        const { requestId } = await approvedRequest();
        asaas.paymentStatus = 'CONFIRMED';
        await as(passengerJwt, http().get(`/api/payments/ride-requests/${requestId}`)).expect(200);
        asaas.refundFailures = 1;

        await service.refundForRequest(requestId);

        const failed = await paymentOf(requestId);
        expect(failed.status).toBe('refund_pending');
        expect(await service.refundPayment(failed.id)).toBe(false);

        const later = new Date(Date.now() + 61_000);
        expect(await service.refundPayment(failed.id, later)).toBe(true);
        expect((await paymentOf(requestId)).status).toBe('refunded');
    });

    it('marks the charge as refunded when the refund call fails but Asaas already refunded it', async () => {
        const { requestId } = await approvedRequest();
        asaas.paymentStatus = 'CONFIRMED';
        await as(passengerJwt, http().get(`/api/payments/ride-requests/${requestId}`)).expect(200);
        asaas.refundFailures = 1;
        asaas.paymentStatus = 'REFUNDED';

        await service.refundForRequest(requestId);

        expect((await paymentOf(requestId)).status).toBe('refunded');
    });

    it('keeps the refund pending while Asaas waits for authorization and never asks twice', async () => {
        const { requestId } = await approvedRequest();
        asaas.paymentStatus = 'CONFIRMED';
        await as(passengerJwt, http().get(`/api/payments/ride-requests/${requestId}`)).expect(200);
        asaas.refundOutcome = 'AWAITING_CRITICAL_ACTION_AUTHORIZATION';

        await service.refundForRequest(requestId);

        const waiting = await paymentOf(requestId);
        expect(waiting.status).toBe('refund_pending');
        const later = new Date(Date.now() + 5 * 60_000);
        await service.refundPayment(waiting.id, later);
        expect(asaas.refundedPayments).toHaveLength(1);

        asaas.refundStatuses[0] = 'DONE';
        await service.refundPayment(waiting.id, new Date(Date.now() + 30 * 60_000));
        expect((await paymentOf(requestId)).status).toBe('refunded');
        expect(asaas.refundedPayments).toHaveLength(1);
    });

    it.each(['AWAITING_CUSTOMER_EXTERNAL_AUTHORIZATION', 'BANK_PROCESSING', 'SOMETHING_NEW'])(
        'treats the unknown refund status %s as still in progress and does not ask again',
        async (status) => {
            const { requestId } = await approvedRequest();
            asaas.paymentStatus = 'CONFIRMED';
            await as(passengerJwt, http().get(`/api/payments/ride-requests/${requestId}`)).expect(
                200
            );
            asaas.refundOutcome = status;
            await service.refundForRequest(requestId);
            const waiting = await paymentOf(requestId);

            await service.refundPayment(waiting.id, new Date(Date.now() + 5 * 60_000));
            await service.refundPayment(waiting.id, new Date(Date.now() + 60 * 60_000));

            expect(asaas.refundedPayments).toHaveLength(1);
            expect((await paymentOf(requestId)).status).toBe('refund_pending');
        }
    );

    it('asks Asaas again when the previous refund was cancelled', async () => {
        const { requestId } = await approvedRequest();
        asaas.paymentStatus = 'CONFIRMED';
        await as(passengerJwt, http().get(`/api/payments/ride-requests/${requestId}`)).expect(200);
        asaas.refundOutcome = 'AWAITING_CRITICAL_ACTION_AUTHORIZATION';
        await service.refundForRequest(requestId);
        const waiting = await paymentOf(requestId);

        asaas.refundStatuses[0] = 'CANCELLED';
        asaas.refundOutcome = 'DONE';
        await service.refundPayment(waiting.id, new Date(Date.now() + 5 * 60_000));

        expect(asaas.refundedPayments).toHaveLength(2);
        expect((await paymentOf(requestId)).status).toBe('refunded');
    });

    it('stops asking Asaas after the attempt limit instead of retrying forever', async () => {
        const { requestId } = await approvedRequest();
        asaas.paymentStatus = 'CONFIRMED';
        await as(passengerJwt, http().get(`/api/payments/ride-requests/${requestId}`)).expect(200);
        asaas.refundFailures = 100;
        await service.refundForRequest(requestId);
        const queued = await paymentOf(requestId);

        for (let attempt = 1; attempt <= 12; attempt++) {
            await service.refundPayment(queued.id, new Date(Date.now() + attempt * 3_600_000));
        }

        const stopped = await paymentOf(requestId);
        expect(stopped.status).toBe('refund_pending');
        expect(stopped.refundAttempts).toBe(10);
        expect(await service.publishDueEvents(new Date(Date.now() + 99 * 3_600_000))).toBe(0);
    });

    it('recovers a refund whose event could not be published once the broker is back', async () => {
        const { requestId } = await approvedRequest();
        asaas.paymentStatus = 'CONFIRMED';
        await as(passengerJwt, http().get(`/api/payments/ride-requests/${requestId}`)).expect(200);
        broker.unavailable = true;

        await as(passengerJwt, http().post(`/api/ride-requests/${requestId}/cancel`)).expect(200);
        expect((await paymentOf(requestId)).status).toBe('refund_pending');

        broker.unavailable = false;
        expect(await service.publishDueEvents()).toBe(1);
        expect((await paymentOf(requestId)).status).toBe('refunded');
    });

    it('does not publish the same event again while it is being processed', async () => {
        const { requestId } = await approvedRequest();
        await db
            .update(payments)
            .set({ expiresAt: new Date(Date.now() - 1_000) })
            .where(eq(payments.requestId, requestId));
        asaas.paymentStatus = 'PENDING';
        vi.spyOn(service, 'expirePayment').mockResolvedValue(false);

        expect(await service.publishDueEvents()).toBe(1);
        expect(await service.publishDueEvents()).toBe(0);
        vi.restoreAllMocks();
    });

    it('refunds a charge that was paid in Asaas even when the webhook never arrived', async () => {
        const { requestId } = await approvedRequest();
        asaas.paymentStatus = 'CONFIRMED';

        await as(passengerJwt, http().post(`/api/ride-requests/${requestId}/cancel`)).expect(200);

        const refunded = await paymentOf(requestId);
        expect(refunded.status).toBe('refunded');
        expect(asaas.refundedPayments).toEqual([refunded.asaasPaymentId]);
        expect(asaas.cancelledPayments).toHaveLength(0);
    });

    it('cancels the charge instead of refunding when nothing was paid', async () => {
        const { requestId } = await approvedRequest();

        await as(passengerJwt, http().post(`/api/ride-requests/${requestId}/cancel`)).expect(200);

        expect((await paymentOf(requestId)).status).toBe('cancelled');
        expect(asaas.cancelledPayments).toHaveLength(1);
        expect(asaas.refundedPayments).toHaveLength(0);
    });

    it('schedules a refund when the payment arrives after the charge expired', async () => {
        const { requestId } = await approvedRequest();
        const payment = await paymentOf(requestId);
        await db
            .update(payments)
            .set({ expiresAt: new Date(Date.now() - 1_000) })
            .where(eq(payments.requestId, requestId));
        await service.publishDueEvents();

        await http()
            .post('/api/payments/webhooks/asaas')
            .set('asaas-access-token', WEBHOOK_TOKEN)
            .send({ event: 'PAYMENT_RECEIVED', payment: { id: payment.asaasPaymentId } })
            .expect(204);

        const refunded = await paymentOf(requestId);
        expect(refunded.status).toBe('refunded');
        expect(asaas.refundedPayments).toEqual([refunded.asaasPaymentId]);
    });

    it('approves the refund authorization that the platform itself requested', async () => {
        const { requestId } = await approvedRequest();
        asaas.paymentStatus = 'CONFIRMED';
        await as(passengerJwt, http().get(`/api/payments/ride-requests/${requestId}`)).expect(200);
        await as(passengerJwt, http().post(`/api/ride-requests/${requestId}/cancel`)).expect(200);

        const response = await http()
            .post('/api/payments/webhooks/asaas/authorizations')
            .set('asaas-access-token', WEBHOOK_TOKEN)
            .send({
                type: 'PIX_REFUND',
                pixRefund: { value: 6, originalTransaction: { value: 6 } },
            })
            .expect(200);

        expect(response.body).toEqual({ status: 'APPROVED' });
    });

    it('approves the platform refund even when the payload carries nulls, strings and extra fields', async () => {
        const { requestId } = await approvedRequest();
        asaas.paymentStatus = 'CONFIRMED';
        await as(passengerJwt, http().get(`/api/payments/ride-requests/${requestId}`)).expect(200);
        await as(passengerJwt, http().post(`/api/ride-requests/${requestId}/cancel`)).expect(200);

        const withNulls = await http()
            .post('/api/payments/webhooks/asaas/authorizations')
            .set('asaas-access-token', WEBHOOK_TOKEN)
            .send({
                type: 'PIX_REFUND',
                pixRefund: {
                    id: 'abc',
                    value: 6,
                    status: 'AWAITING_REQUEST',
                    originalTransaction: { id: 'x', value: null, effectiveDate: null },
                    externalAccount: { name: 'Fulano', document: null },
                },
            })
            .expect(200);
        const asText = await http()
            .post('/api/payments/webhooks/asaas/authorizations')
            .set('asaas-access-token', WEBHOOK_TOKEN)
            .send({ type: 'PIX_REFUND', pixRefund: { value: '6.00' } })
            .expect(200);

        expect(withNulls.body).toEqual({ status: 'APPROVED' });
        expect(asText.body).toEqual({ status: 'APPROVED' });
    });

    it('refuses a refund authorization that carries no usable value', async () => {
        const noValue = await http()
            .post('/api/payments/webhooks/asaas/authorizations')
            .set('asaas-access-token', WEBHOOK_TOKEN)
            .send({ type: 'PIX_REFUND', pixRefund: null })
            .expect(200);

        expect(noValue.body.status).toBe('REFUSED');
    });

    it('refuses refunds the platform never asked for and any other critical operation', async () => {
        const unknownRefund = await http()
            .post('/api/payments/webhooks/asaas/authorizations')
            .set('asaas-access-token', WEBHOOK_TOKEN)
            .send({ type: 'PIX_REFUND', pixRefund: { value: 6 } })
            .expect(200);
        const transfer = await http()
            .post('/api/payments/webhooks/asaas/authorizations')
            .set('asaas-access-token', WEBHOOK_TOKEN)
            .send({ type: 'TRANSFER' })
            .expect(200);

        expect(unknownRefund.body.status).toBe('REFUSED');
        expect(transfer.body).toEqual({
            status: 'REFUSED',
            refuseReason: 'Operação não prevista.',
        });
    });

    it('rejects authorization requests with a wrong token', async () => {
        await http()
            .post('/api/payments/webhooks/asaas/authorizations')
            .set('asaas-access-token', 'wrong-token-wrong-token')
            .send({ type: 'PIX_REFUND', pixRefund: { value: 6 } })
            .expect(401);
    });

    it('marks the charge as refunded when Asaas confirms the refund', async () => {
        const { requestId } = await approvedRequest();
        const payment = await paymentOf(requestId);

        await http()
            .post('/api/payments/webhooks/asaas')
            .set('asaas-access-token', WEBHOOK_TOKEN)
            .send({ event: 'PAYMENT_REFUNDED', payment: { id: payment.asaasPaymentId } })
            .expect(204);

        expect((await paymentOf(requestId)).status).toBe('refunded');
    });

    it('refunds every paid passenger and voids unpaid charges when the driver cancels the ride', async () => {
        const ride = await insertRide(2);
        const paid = await approvedRequest({ rideId: ride.id });
        const unpaid = await approvedRequest({ rideId: ride.id, jwt: otherPassengerJwt });
        asaas.paymentStatus = 'CONFIRMED';
        await as(passengerJwt, http().get(`/api/payments/ride-requests/${paid.requestId}`)).expect(
            200
        );
        asaas.paymentStatus = 'PENDING';

        await as(driverJwt, http().post(`/api/rides/${ride.id}/cancel`)).expect(200);

        expect((await paymentOf(paid.requestId)).status).toBe('refunded');
        expect((await paymentOf(unpaid.requestId)).status).toBe('cancelled');
        expect(asaas.refundedPayments).toEqual([(await paymentOf(paid.requestId)).asaasPaymentId]);
        expect(asaas.cancelledPayments).toEqual([
            (await paymentOf(unpaid.requestId)).asaasPaymentId,
        ]);
    });
});
