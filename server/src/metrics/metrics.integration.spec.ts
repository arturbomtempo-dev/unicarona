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
import { payments, type NewPayment } from '../payments/payments.table.js';
import { ratings } from '../ratings/ratings.table.js';
import { rideRequests, type NewRideRequest } from '../ride-requests/ride-requests.table.js';
import { rides, type NewRide } from '../rides/rides.table.js';
import { FileStorage } from '../storage/file-storage.js';
import {
    createTestDatabase,
    InMemoryFileStorage,
    type TestDatabase,
} from '../testing/test-database.js';
import { PasswordHasher } from '../users/password-hasher.js';
import { users } from '../users/users.table.js';
import { MetricsModule } from './metrics.module.js';
import { MetricsService } from './metrics.service.js';

const PASSWORD = 'Carona@2026';
const NOW = new Date('2026-11-19T15:00:00.000Z');
const DRIVER = 'bruno.andrade@pucminas.edu.br';
const PASSENGER = 'camila.rocha@pucminas.edu.br';
const SECOND_PASSENGER = 'pedro.lima@pucminas.edu.br';
const STRANGER = 'ana.souza@pucminas.edu.br';

describe('Personal metrics (integration)', () => {
    let app: INestApplication;
    let client: TestDatabase['client'];
    let db: Database;
    let service: MetricsService;
    const jwt: Record<string, string> = {};
    const id: Record<string, string> = {};

    const http = () => request(app.getHttpServer());
    const get = (email: string, query = '') =>
        http().get(`/api/metrics/me${query}`).set('Authorization', `Bearer ${jwt[email]}`);

    const rideValues = (overrides: Partial<NewRide> = {}): NewRide => ({
        id: randomUUID(),
        driverId: id[DRIVER],
        originLabel: 'Estação Gameleira',
        originLocation: { latitude: -19.9372, longitude: -43.9879 },
        destinationLabel: 'PUC Minas',
        destinationLocation: { latitude: -19.9227, longitude: -43.9925 },
        departureAt: new Date('2026-11-18T12:00:00.000Z'),
        seats: 4,
        vehicleModel: 'Chevrolet Onix 2022',
        vehiclePlate: 'RNU4E19',
        fareCents: 501,
        feeCents: 99,
        status: 'completed',
        completedAt: new Date('2026-11-18T12:30:00.000Z'),
        ...overrides,
    });

    async function insertRide(overrides: Partial<NewRide> = {}): Promise<string> {
        const ride = rideValues(overrides);
        await db.insert(rides).values(ride);
        return ride.id;
    }

    async function insertRequest(
        rideId: string,
        passenger = PASSENGER,
        status: NewRideRequest['status'] = 'approved'
    ): Promise<string> {
        const requestId = randomUUID();
        await db.insert(rideRequests).values({
            id: requestId,
            rideId,
            passengerId: id[passenger],
            status,
        });
        return requestId;
    }

    async function insertPayment(requestId: string, overrides: Partial<NewPayment> = {}) {
        await db.insert(payments).values({
            id: randomUUID(),
            requestId,
            passengerId: id[PASSENGER],
            driverId: id[DRIVER],
            asaasCustomerId: 'customer-test',
            asaasPaymentId: randomUUID(),
            amountCents: 600,
            driverShareCents: 501,
            pixCopyPaste: 'pix-test',
            pixQrCodeImage: 'qr-test',
            status: 'paid',
            expiresAt: new Date('2026-11-18T11:00:00.000Z'),
            paidAt: new Date('2026-11-18T10:00:00.000Z'),
            ...overrides,
        });
    }

    async function insertRating(rideId: string, rater: string, ratee: string, score: number) {
        await db.insert(ratings).values({
            id: randomUUID(),
            rideId,
            raterId: id[rater],
            rateeId: id[ratee],
            score,
        });
    }

    beforeAll(async () => {
        ({ client, db } = await createTestDatabase());

        @Global()
        @Module({
            providers: [
                { provide: DRIZZLE, useValue: db },
                { provide: FIREBASE_MESSAGING, useValue: {} },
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
                AuthModule,
                MetricsModule,
            ],
        }).compile();

        app = moduleRef.createNestApplication({ logger: false });
        configureApp(app, { isProduction: false, corsOrigins: '' });
        await app.init();
        service = app.get(MetricsService);

        const passwordHash = await app.get(PasswordHasher).hash(PASSWORD);
        const accounts = [DRIVER, PASSENGER, SECOND_PASSENGER, STRANGER].map((email) => ({
            id: randomUUID(),
            name: email.split('@')[0],
            email,
            phone: '31999999999',
            university: 'PUC Minas',
            passwordHash,
            offersRides: email === DRIVER,
        }));
        await db.insert(users).values(accounts);
        for (const account of accounts) {
            id[account.email] = account.id;
            jwt[account.email] = (
                await http()
                    .post('/api/auth/login')
                    .set('X-Client', 'mobile')
                    .send({ email: account.email, password: PASSWORD })
                    .expect(200)
            ).body.accessToken;
        }
    });

    afterEach(async () => {
        await db.delete(rides);
    });

    afterAll(async () => {
        await app.close();
        await client.close();
    });

    it('requires an authenticated session', async () => {
        await http().get('/api/metrics/me').expect(401);
        await http().get('/api/metrics/me').set('Authorization', 'Bearer invalid').expect(401);
    });

    it('returns zero counts and amounts with null averages before the first ride', async () => {
        const response = await get(DRIVER).expect(200);

        expect(response.body.driver).toEqual({
            completedRides: 0,
            passengersTransported: 0,
            averageRating: null,
            ratingCount: 0,
            totalEarnedCents: 0,
            monthlyEarningsCents: 0,
        });
        expect(response.body.passenger).toEqual({
            completedRides: 0,
            averageRating: null,
            ratingCount: 0,
            totalSpentCents: 0,
        });
    });

    it('counts a completed route once with several passengers and once without passengers', async () => {
        const rideId = await insertRide();
        const first = await insertRequest(rideId);
        const second = await insertRequest(rideId, SECOND_PASSENGER);
        await insertPayment(first);
        await insertPayment(second, {
            passengerId: id[SECOND_PASSENGER],
            amountCents: 650,
            driverShareCents: 520,
        });
        await insertRating(rideId, PASSENGER, DRIVER, 5);
        await insertRating(rideId, SECOND_PASSENGER, DRIVER, 3);
        await insertRating(rideId, DRIVER, PASSENGER, 4);
        await insertRide();

        const driver = await get(DRIVER).expect(200);
        const passenger = await get(PASSENGER).expect(200);
        const secondPassenger = await get(SECOND_PASSENGER).expect(200);

        expect(driver.body.driver).toMatchObject({
            completedRides: 2,
            passengersTransported: 2,
            averageRating: 4,
            ratingCount: 2,
            totalEarnedCents: 1021,
        });
        expect(passenger.body.passenger).toEqual({
            completedRides: 1,
            averageRating: 4,
            ratingCount: 1,
            totalSpentCents: 600,
        });
        expect(secondPassenger.body.passenger.totalSpentCents).toBe(650);
    });

    it('keeps ratings and history separate for the two roles regardless of the active mode', async () => {
        const driven = await insertRide();
        const drivingRequest = await insertRequest(driven);
        await insertPayment(drivingRequest);
        await insertRating(driven, PASSENGER, DRIVER, 5);

        const ridden = await insertRide({ driverId: id[PASSENGER] });
        const passengerRequest = await insertRequest(ridden, DRIVER);
        await insertPayment(passengerRequest, {
            passengerId: id[DRIVER],
            driverId: id[PASSENGER],
            amountCents: 725,
            driverShareCents: 600,
        });
        await insertRating(ridden, PASSENGER, DRIVER, 2);

        const before = await get(DRIVER).expect(200);
        await db.update(users).set({ offersRides: false }).where(eq(users.id, id[DRIVER]));
        const after = await get(DRIVER).expect(200);

        expect(before.body.driver.averageRating).toBe(5);
        expect(before.body.passenger.averageRating).toBe(2);
        expect(before.body.driver.completedRides).toBe(1);
        expect(before.body.passenger.completedRides).toBe(1);
        expect(before.body.driver.totalEarnedCents).toBe(501);
        expect(before.body.passenger.totalSpentCents).toBe(725);
        expect(after.body).toEqual(before.body);
    });

    it('averages individual received ratings rather than averaging route averages', async () => {
        const first = await insertRide();
        await insertRequest(first);
        await insertRequest(first, SECOND_PASSENGER);
        await insertRating(first, PASSENGER, DRIVER, 5);
        await insertRating(first, SECOND_PASSENGER, DRIVER, 5);
        const second = await insertRide();
        await insertRequest(second);
        await insertRating(second, PASSENGER, DRIVER, 1);

        const response = await get(DRIVER).expect(200);

        expect(response.body.driver.averageRating).toBe(3.67);
        expect(response.body.driver.ratingCount).toBe(3);
        expect(response.body.passenger.averageRating).toBeNull();
    });

    it.each(['published', 'in_progress', 'cancelled', 'cancelled_no_show'] as const)(
        'excludes counts, payments and received ratings of a %s ride',
        async (status) => {
            const rideId = await insertRide({ status });
            const requestId = await insertRequest(rideId);
            await insertPayment(requestId);
            await insertRating(rideId, PASSENGER, DRIVER, 5);
            await insertRating(rideId, DRIVER, PASSENGER, 4);

            const driver = await service.get(id[DRIVER], NOW);
            const passenger = await service.get(id[PASSENGER], NOW);

            expect(driver.driver.completedRides).toBe(0);
            expect(driver.driver.passengersTransported).toBe(0);
            expect(driver.driver.totalEarnedCents).toBe(0);
            expect(driver.driver.averageRating).toBeNull();
            expect(passenger.passenger.completedRides).toBe(0);
            expect(passenger.passenger.totalSpentCents).toBe(0);
            expect(passenger.passenger.averageRating).toBeNull();
        }
    );

    it.each(['pending', 'rejected', 'cancelled', 'expired'] as const)(
        'excludes passenger participation and money when the request is %s',
        async (status) => {
            const rideId = await insertRide();
            const requestId = await insertRequest(rideId, PASSENGER, status);
            await insertPayment(requestId);

            const driver = await service.get(id[DRIVER], NOW);
            const passenger = await service.get(id[PASSENGER], NOW);

            expect(driver.driver.completedRides).toBe(1);
            expect(driver.driver.passengersTransported).toBe(0);
            expect(driver.driver.totalEarnedCents).toBe(0);
            expect(passenger.passenger.completedRides).toBe(0);
            expect(passenger.passenger.totalSpentCents).toBe(0);
        }
    );

    it.each(['pending', 'expired', 'cancelled', 'refund_pending', 'refunded'] as const)(
        'counts a completed participation but excludes %s payments from financial totals',
        async (status) => {
            const rideId = await insertRide();
            const requestId = await insertRequest(rideId);
            await insertPayment(requestId, { status });

            const driver = await service.get(id[DRIVER], NOW);
            const passenger = await service.get(id[PASSENGER], NOW);

            expect(driver.driver.completedRides).toBe(1);
            expect(driver.driver.passengersTransported).toBe(1);
            expect(driver.driver.totalEarnedCents).toBe(0);
            expect(driver.driver.monthlyEarningsCents).toBe(0);
            expect(passenger.passenger.completedRides).toBe(1);
            expect(passenger.passenger.totalSpentCents).toBe(0);
        }
    );

    it('isolates accounts and ignores client-supplied user identifiers', async () => {
        const rideId = await insertRide();
        const requestId = await insertRequest(rideId);
        await insertPayment(requestId);
        await insertRating(rideId, PASSENGER, DRIVER, 5);

        const stranger = await get(STRANGER, `?userId=${id[DRIVER]}`).expect(200);
        expect(stranger.body.driver.completedRides).toBe(0);
        expect(stranger.body.driver.totalEarnedCents).toBe(0);
        expect(stranger.body.driver.averageRating).toBeNull();
        expect(stranger.body.passenger.completedRides).toBe(0);
        expect(stranger.body.passenger.totalSpentCents).toBe(0);
    });

    it('aggregates more rides than the history endpoint returns', async () => {
        const completed = Array.from({ length: 205 }, () => rideValues());
        await db.insert(rides).values(completed);
        await db.insert(rideRequests).values(
            completed.map((ride) => ({
                id: randomUUID(),
                rideId: ride.id,
                passengerId: id[PASSENGER],
                status: 'approved' as const,
            }))
        );

        const driver = await service.get(id[DRIVER], NOW);
        const passenger = await service.get(id[PASSENGER], NOW);

        expect(driver.driver.completedRides).toBe(205);
        expect(driver.driver.passengersTransported).toBe(205);
        expect(passenger.passenger.completedRides).toBe(205);
    });

    it('uses completion month in Sao Paulo with inclusive start, exclusive end and a legacy fallback', async () => {
        const completionDates = [
            '2026-11-01T02:59:59.999Z',
            '2026-11-01T03:00:00.000Z',
            '2026-12-01T02:59:59.999Z',
            '2026-12-01T03:00:00.000Z',
            null,
        ];
        for (const date of completionDates) {
            const rideId = await insertRide({
                completedAt: date ? new Date(date) : null,
                departureAt: new Date('2026-11-15T12:00:00.000Z'),
            });
            const requestId = await insertRequest(rideId);
            await insertPayment(requestId, { paidAt: new Date('2026-10-01T12:00:00.000Z') });
        }

        const response = await service.get(id[DRIVER], NOW);

        expect(response.driver.totalEarnedCents).toBe(2505);
        expect(response.driver.monthlyEarningsCents).toBe(1503);
        expect(response.month).toEqual({
            startAt: '2026-11-01T03:00:00.000Z',
            endAt: '2026-12-01T03:00:00.000Z',
            timeZone: 'America/Sao_Paulo',
        });
    });

    it('selects the local month before the UTC month and handles the year boundary', async () => {
        const response = await service.get(id[DRIVER], new Date('2027-01-01T02:59:59.999Z'));

        expect(response.month).toEqual({
            startAt: '2026-12-01T03:00:00.000Z',
            endAt: '2027-01-01T03:00:00.000Z',
            timeZone: 'America/Sao_Paulo',
        });
    });

    it('keeps cent totals above the PostgreSQL integer range without rounding or overflow', async () => {
        for (let index = 0; index < 2; index += 1) {
            const rideId = await insertRide();
            const requestId = await insertRequest(rideId);
            await insertPayment(requestId, {
                amountCents: 1_600_000_000,
                driverShareCents: 1_500_000_000,
            });
        }

        const driver = await service.get(id[DRIVER], NOW);
        const passenger = await service.get(id[PASSENGER], NOW);

        expect(driver.driver.totalEarnedCents).toBe(3_000_000_000);
        expect(driver.driver.monthlyEarningsCents).toBe(3_000_000_000);
        expect(passenger.passenger.totalSpentCents).toBe(3_200_000_000);
    });
});
