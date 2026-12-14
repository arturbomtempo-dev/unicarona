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
import { MessagingModule } from '../messaging/messaging.module.js';
import { notificationOutbox } from '../notifications/notification-outbox.table.js';
import { payments } from '../payments/payments.table.js';
import { ratings } from '../ratings/ratings.table.js';
import { rideRequests } from '../ride-requests/ride-requests.table.js';
import { FileStorage } from '../storage/file-storage.js';
import {
    createTestDatabase,
    InMemoryFileStorage,
    type TestDatabase,
} from '../testing/test-database.js';
import { PasswordHasher } from '../users/password-hasher.js';
import { users } from '../users/users.table.js';
import { wallets } from '../wallets/wallets.table.js';
import { todayInRideTimeZone } from './dto/ride-search.dto.js';
import type { GeoPoint } from './geography-point.js';
import { RidesModule } from './rides.module.js';
import { RIDE_SEATS_BELOW_APPROVED_MESSAGE } from './rides.service.js';
import { rides, type NewRide } from './rides.table.js';

const PASSWORD = 'Carona@2026';
const DRIVER_EMAIL = 'bruno.andrade@pucminas.edu.br';
const OTHER_DRIVER_EMAIL = 'laura.souza@pucminas.edu.br';
const PASSENGER_EMAIL = 'camila.rocha@pucminas.edu.br';
const NO_WALLET_EMAIL = 'pedro.lima@pucminas.edu.br';
const PENDING_WALLET_EMAIL = 'ana.melo@pucminas.edu.br';
const INACTIVE_DRIVER_EMAIL = 'rafael.dias@pucminas.edu.br';
const ONBOARDING_SECONDS = 45;

const hoursFromNow = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
const METERS_PER_LATITUDE_DEGREE = 110_700;

const GAMELEIRA: GeoPoint = { latitude: -19.9372, longitude: -43.9879 };
const PUC_CORACAO_EUCARISTICO: GeoPoint = { latitude: -19.9227, longitude: -43.9925 };

const northOf = (point: GeoPoint, meters: number): GeoPoint => ({
    latitude: point.latitude + meters / METERS_PER_LATITUDE_DEGREE,
    longitude: point.longitude,
});

const addDays = (date: string, days: number) =>
    new Date(Date.parse(`${date}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

const brasiliaTime = (date: string, time: string) => new Date(`${date}T${time}:00-03:00`);

const validRide = () => ({
    origin: { label: 'Estação Gameleira', latitude: -19.9372, longitude: -43.9879 },
    destination: {
        label: 'PUC Minas, Campus Coração Eucarístico',
        latitude: -19.9227,
        longitude: -43.9925,
    },
    departureAt: hoursFromNow(24),
    seats: 2,
    vehicleModel: 'Chevrolet Onix 2022',
    vehiclePlate: 'rnu-4e19',
});

describe('Rides (integration)', () => {
    let app: INestApplication;
    let client: TestDatabase['client'];
    let db: Database;
    let driverJwt: string;
    let otherDriverJwt: string;
    let passengerJwt: string;
    let noWalletJwt: string;
    let pendingWalletJwt: string;
    let driverId: string;
    let otherDriverId: string;
    let inactiveDriverId: string;

    const http = () => request(app.getHttpServer());
    const as = (jwt: string, req: request.Test) => req.set('Authorization', `Bearer ${jwt}`);
    const publish = (jwt = driverJwt, body: object = validRide()) =>
        as(jwt, http().post('/api/rides')).send(body);
    const login = async (email: string) =>
        (
            await http()
                .post('/api/auth/login')
                .set('X-Client', 'mobile')
                .send({ email, password: PASSWORD })
                .expect(200)
        ).body.accessToken as string;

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
                            WALLET_ONBOARDING_SECONDS: ONBOARDING_SECONDS,
                            ASAAS_API_URL: 'https://api-sandbox.asaas.com/v3',
                        }),
                    ],
                }),
                TestInfrastructureModule,
                MessagingModule,
                AuthModule,
                RidesModule,
            ],
        }).compile();

        app = moduleRef.createNestApplication({ logger: false });
        configureApp(app, { isProduction: false, corsOrigins: '' });
        await app.init();

        const passwordHash = await app.get(PasswordHasher).hash(PASSWORD);
        const account = (email: string, offersRides: boolean) => ({
            id: randomUUID(),
            name: email.split('@')[0],
            email,
            phone: '31999999999',
            university: 'PUC Minas',
            passwordHash,
            offersRides,
        });
        const driver = account(DRIVER_EMAIL, true);
        const otherDriver = account(OTHER_DRIVER_EMAIL, true);
        const passenger = account(PASSENGER_EMAIL, false);
        const pendingWalletDriver = account(PENDING_WALLET_EMAIL, true);
        const inactiveDriver = {
            ...account(INACTIVE_DRIVER_EMAIL, true),
            status: 'inactive' as const,
        };
        await db
            .insert(users)
            .values([
                driver,
                otherDriver,
                passenger,
                pendingWalletDriver,
                inactiveDriver,
                account(NO_WALLET_EMAIL, true),
            ]);
        driverId = driver.id;
        otherDriverId = otherDriver.id;
        inactiveDriverId = inactiveDriver.id;

        const onboardingFinished = new Date(Date.now() - 2 * ONBOARDING_SECONDS * 1000);
        const wallet = (userId: string, createdAt: Date) => ({
            id: randomUUID(),
            userId,
            cpf: '52998224725',
            birthDate: '2000-05-10',
            postalCode: '30535901',
            address: 'Avenida Dom José Gaspar',
            addressNumber: '500',
            province: 'Coração Eucarístico',
            asaasAccountId: `acc_${userId}`,
            asaasWalletId: `wal_${userId}`,
            createdAt,
        });
        await db
            .insert(wallets)
            .values([
                wallet(driver.id, onboardingFinished),
                wallet(otherDriver.id, onboardingFinished),
                wallet(passenger.id, onboardingFinished),
                wallet(pendingWalletDriver.id, new Date()),
            ]);

        driverJwt = await login(DRIVER_EMAIL);
        otherDriverJwt = await login(OTHER_DRIVER_EMAIL);
        passengerJwt = await login(PASSENGER_EMAIL);
        noWalletJwt = await login(NO_WALLET_EMAIL);
        pendingWalletJwt = await login(PENDING_WALLET_EMAIL);
    });

    afterEach(async () => {
        await db.delete(rides);
    });

    afterAll(async () => {
        await app.close();
        await client.close();
    });

    it('returns the fixed price with the transaction fee', async () => {
        const response = await as(driverJwt, http().get('/api/rides/pricing')).expect(200);
        expect(response.body).toEqual({ fareCents: 501, feeCents: 99, totalCents: 600 });
    });

    it('publishes a ride with normalized plate, fixed price and geographic points', async () => {
        const response = await publish().expect(201);

        expect(response.body).toMatchObject({
            origin: { label: 'Estação Gameleira', latitude: -19.9372, longitude: -43.9879 },
            destination: { latitude: -19.9227, longitude: -43.9925 },
            seats: 2,
            vehicle: { model: 'Chevrolet Onix 2022', plate: 'RNU4E19' },
            price: { fareCents: 501, feeCents: 99, totalCents: 600 },
            status: 'published',
        });

        const [{ type }] = (
            await client.query<{ type: string }>(
                'SELECT pg_typeof(origin_location)::text AS type FROM rides WHERE id = $1',
                [response.body.id]
            )
        ).rows;
        expect(type).toBe('geography');
    });

    it('ignores a price sent by the client', async () => {
        const response = await publish(driverJwt, { ...validRide(), fareCents: 1 }).expect(201);
        expect(response.body.price.totalCents).toBe(600);
    });

    it('blocks publishing while the user is in passenger mode', async () => {
        const response = await publish(passengerJwt).expect(403);
        expect(response.body.message).toBe(
            'Ative o modo motorista no perfil para oferecer caronas.'
        );
    });

    it.each([
        ['has no wallet', () => noWalletJwt],
        ['is still finishing the wallet signup', () => pendingWalletJwt],
    ])('blocks publishing while the driver %s', async (_, jwt) => {
        const response = await publish(jwt()).expect(403);
        expect(response.body.message).toBe(
            'Conclua a criação da sua carteira para publicar caronas.'
        );
        expect(await db.select().from(rides)).toHaveLength(0);
    });

    it('requires authentication', async () => {
        await http().post('/api/rides').send(validRide()).expect(401);
    });

    it('lists every invalid field at once', async () => {
        const response = await publish(driverJwt, {
            ...validRide(),
            origin: { label: 'Estação Gameleira' },
            departureAt: hoursFromNow(0.25),
            seats: 5,
            vehiclePlate: 'AB1234',
        }).expect(400);

        expect(response.body.errors.map((error: { field: string }) => error.field)).toEqual([
            'origin.latitude',
            'origin.longitude',
            'departureAt',
            'seats',
            'vehiclePlate',
        ]);
    });

    it('lists only my active rides, nearest departure first', async () => {
        const later = (await publish(driverJwt, { ...validRide(), departureAt: hoursFromNow(48) }))
            .body.id;
        const sooner = (await publish()).body.id;
        const cancelled = (await publish()).body.id;
        await as(driverJwt, http().post(`/api/rides/${cancelled}/cancel`)).expect(200);
        await publish(otherDriverJwt);

        const response = await as(driverJwt, http().get('/api/rides/mine')).expect(200);
        expect(response.body.map((ride: { id: string }) => ride.id)).toEqual([sooner, later]);
    });

    it('edits departure time and seats, keeping the price', async () => {
        const { id } = (await publish()).body;
        const departureAt = hoursFromNow(30);

        const response = await as(driverJwt, http().patch(`/api/rides/${id}`))
            .send({ departureAt, seats: 3, fareCents: 1, vehiclePlate: 'XYZ9A99' })
            .expect(200);

        expect(response.body.departureAt).toBe(departureAt);
        expect(response.body.seats).toBe(3);
        expect(response.body.price.totalCents).toBe(600);
        expect(response.body.vehicle.plate).toBe('RNU4E19');
    });

    it('rejects an empty edit', async () => {
        const { id } = (await publish()).body;
        const response = await as(driverJwt, http().patch(`/api/rides/${id}`))
            .send({})
            .expect(400);
        expect(response.body.message).toBe('Informe o novo horário ou a quantidade de vagas.');
    });

    it('hides rides from other drivers on edit and cancel', async () => {
        const { id } = (await publish()).body;

        await as(otherDriverJwt, http().patch(`/api/rides/${id}`))
            .send({ seats: 1 })
            .expect(404);
        await as(otherDriverJwt, http().post(`/api/rides/${id}/cancel`)).expect(404);
        await as(driverJwt, http().post(`/api/rides/${randomUUID()}/cancel`)).expect(404);
    });

    it('rejects an invalid ride id', async () => {
        const response = await as(driverJwt, http().post('/api/rides/abc/cancel')).expect(400);
        expect(response.body.errors).toEqual([
            { field: 'id', message: 'Identificador de carona inválido.' },
        ]);
    });

    it('cancels a ride once and blocks further changes', async () => {
        const { id } = (await publish()).body;

        const cancelled = await as(driverJwt, http().post(`/api/rides/${id}/cancel`)).expect(200);
        expect(cancelled.body.status).toBe('cancelled');

        const again = await as(driverJwt, http().post(`/api/rides/${id}/cancel`)).expect(409);
        expect(again.body.message).toBe('Esta carona já foi cancelada.');
        await as(driverJwt, http().patch(`/api/rides/${id}`))
            .send({ seats: 1 })
            .expect(409);

        const [stored] = await db.select().from(rides).where(eq(rides.id, id));
        expect(stored.cancelledAt).toBeInstanceOf(Date);
    });

    it('cancels pending and approved requests together with the ride', async () => {
        const { id } = (await publish()).body;
        const [passenger] = await db.select().from(users).where(eq(users.email, PASSENGER_EMAIL));
        const [otherPassenger] = await db
            .select()
            .from(users)
            .where(eq(users.email, NO_WALLET_EMAIL));
        await db.insert(rideRequests).values([
            { id: randomUUID(), rideId: id, passengerId: passenger.id, status: 'pending' },
            { id: randomUUID(), rideId: id, passengerId: otherPassenger.id, status: 'approved' },
        ]);

        await as(driverJwt, http().post(`/api/rides/${id}/cancel`)).expect(200);

        const requests = await db.select().from(rideRequests).where(eq(rideRequests.rideId, id));
        expect(requests.map((request) => request.status).sort()).toEqual([
            'cancelled',
            'cancelled',
        ]);
    });

    it('refuses to reduce seats below the number already approved', async () => {
        const { id } = (await publish()).body;
        const [passenger] = await db.select().from(users).where(eq(users.email, PASSENGER_EMAIL));
        const [otherPassenger] = await db
            .select()
            .from(users)
            .where(eq(users.email, NO_WALLET_EMAIL));
        await db.insert(rideRequests).values([
            { id: randomUUID(), rideId: id, passengerId: passenger.id, status: 'approved' },
            { id: randomUUID(), rideId: id, passengerId: otherPassenger.id, status: 'approved' },
        ]);

        const response = await as(
            driverJwt,
            http().patch(`/api/rides/${id}`).send({ seats: 1 })
        ).expect(409);
        expect(response.body.message).toBe(RIDE_SEATS_BELOW_APPROVED_MESSAGE);
    });

    it('refuses to reduce seats below pending reservations', async () => {
        const { id } = (await publish()).body;
        const [passenger] = await db.select().from(users).where(eq(users.email, PASSENGER_EMAIL));
        const [otherPassenger] = await db
            .select()
            .from(users)
            .where(eq(users.email, NO_WALLET_EMAIL));
        await db.insert(rideRequests).values([
            { id: randomUUID(), rideId: id, passengerId: passenger.id, status: 'pending' },
            { id: randomUUID(), rideId: id, passengerId: otherPassenger.id, status: 'pending' },
        ]);

        const response = await as(
            driverJwt,
            http().patch(`/api/rides/${id}`).send({ seats: 1 })
        ).expect(409);
        expect(response.body.message).toBe(RIDE_SEATS_BELOW_APPROVED_MESSAGE);
    });

    it('blocks changes once the ride has started', async () => {
        const { id } = (await publish()).body;
        await db.update(rides).set({ status: 'in_progress' }).where(eq(rides.id, id));

        const response = await as(driverJwt, http().post(`/api/rides/${id}/cancel`)).expect(409);
        expect(response.body.message).toBe(
            'Só é possível alterar caronas que ainda não começaram.'
        );
    });

    describe('ride execution', () => {
        const minutesFromNow = (minutes: number) =>
            new Date(Date.now() + minutes * 60_000).toISOString();
        const start = (id: string, jwt = driverJwt) =>
            as(jwt, http().post(`/api/rides/${id}/start`));
        const complete = (id: string, jwt = driverJwt) =>
            as(jwt, http().post(`/api/rides/${id}/complete`));
        const publishDepartingIn = async (minutes: number) => {
            const { id } = (await publish()).body;
            await db
                .update(rides)
                .set({ departureAt: new Date(minutesFromNow(minutes)) })
                .where(eq(rides.id, id));
            return id as string;
        };
        const passengerIds = async () => {
            const [passenger] = await db
                .select()
                .from(users)
                .where(eq(users.email, PASSENGER_EMAIL));
            const [otherPassenger] = await db
                .select()
                .from(users)
                .where(eq(users.email, NO_WALLET_EMAIL));
            return [passenger.id, otherPassenger.id];
        };

        afterEach(async () => {
            await db.delete(notificationOutbox);
        });

        it('starts and completes a ride, recording both moments', async () => {
            const id = await publishDepartingIn(5);

            const started = await start(id).expect(200);
            expect(started.body).toMatchObject({ status: 'in_progress', completedAt: null });
            expect(Date.parse(started.body.startedAt)).not.toBeNaN();

            const completed = await complete(id).expect(200);
            expect(completed.body.status).toBe('completed');
            expect(Date.parse(completed.body.completedAt)).toBeGreaterThanOrEqual(
                Date.parse(started.body.startedAt)
            );
        });

        it.each([
            ['well before departure', 24 * 60],
            ['up to 15 minutes after departure', -14],
        ])('allows starting %s', async (_, minutes) => {
            const id = await publishDepartingIn(minutes);

            await start(id).expect(200);
        });

        it('refuses to start once departure is more than 15 minutes past', async () => {
            const id = await publishDepartingIn(-16);

            const response = await start(id).expect(409);
            expect(response.body.message).toBe(
                'O prazo para iniciar acabou 15 minutos depois do horário de saída. A carona é ' +
                    'cancelada automaticamente e os passageiros são reembolsados.'
            );
        });

        it('refuses to start twice and to complete a ride that has not started', async () => {
            const id = await publishDepartingIn(5);

            const early = await complete(id).expect(409);
            expect(early.body.message).toBe('Só é possível concluir uma corrida em andamento.');

            await start(id).expect(200);
            const again = await start(id).expect(409);
            expect(again.body.message).toBe('Esta corrida já foi iniciada ou concluída.');

            await complete(id).expect(200);
            await complete(id).expect(409);
        });

        it('refuses to start or complete a cancelled ride', async () => {
            const id = await publishDepartingIn(5);
            await as(driverJwt, http().post(`/api/rides/${id}/cancel`)).expect(200);

            expect((await start(id).expect(409)).body.message).toBe(
                'Esta carona já foi cancelada.'
            );
            expect((await complete(id).expect(409)).body.message).toBe(
                'Esta carona já foi cancelada.'
            );
        });

        it('hides rides from other drivers', async () => {
            const id = await publishDepartingIn(5);

            await start(id, otherDriverJwt).expect(404);
            await start(randomUUID()).expect(404);
            await db.update(rides).set({ status: 'in_progress' }).where(eq(rides.id, id));
            await complete(id, otherDriverJwt).expect(404);
        });

        it('rejects an invalid ride id', async () => {
            const response = await as(driverJwt, http().post('/api/rides/abc/start')).expect(400);
            expect(response.body.errors).toEqual([
                { field: 'id', message: 'Identificador de carona inválido.' },
            ]);
        });

        it('rejects pending requests and notifies approved passengers on start', async () => {
            const id = await publishDepartingIn(5);
            const [pendingPassenger, approvedPassenger] = await passengerIds();
            const approvedRequest = randomUUID();
            await db.insert(rideRequests).values([
                { id: randomUUID(), rideId: id, passengerId: pendingPassenger, status: 'pending' },
                {
                    id: approvedRequest,
                    rideId: id,
                    passengerId: approvedPassenger,
                    status: 'approved',
                },
            ]);

            await start(id).expect(200);

            const requests = await db
                .select()
                .from(rideRequests)
                .where(eq(rideRequests.rideId, id));
            expect(
                Object.fromEntries(requests.map((item) => [item.passengerId, item.status]))
            ).toEqual({ [pendingPassenger]: 'rejected', [approvedPassenger]: 'approved' });

            await complete(id).expect(200);

            const events = await db
                .select()
                .from(notificationOutbox)
                .where(eq(notificationOutbox.rideId, id));
            expect(
                events.map(({ type, requestId, recipientId }) => ({ type, requestId, recipientId }))
            ).toEqual(
                expect.arrayContaining([
                    {
                        type: 'ride_started',
                        requestId: approvedRequest,
                        recipientId: approvedPassenger,
                    },
                    {
                        type: 'ride_completed',
                        requestId: approvedRequest,
                        recipientId: approvedPassenger,
                    },
                ])
            );
            expect(events).toHaveLength(2);
        });

        it('keeps an in-progress ride in the driver list and drops it once completed', async () => {
            const id = await publishDepartingIn(5);
            await start(id).expect(200);

            const listIds = async () =>
                (await as(driverJwt, http().get('/api/rides/mine')).expect(200)).body.map(
                    (ride: { id: string }) => ride.id
                );
            expect(await listIds()).toContain(id);

            await complete(id).expect(200);
            expect(await listIds()).not.toContain(id);
        });

        it('requires authentication', async () => {
            await http().post(`/api/rides/${randomUUID()}/start`).expect(401);
            await http().post(`/api/rides/${randomUUID()}/complete`).expect(401);
        });
    });

    describe('search', () => {
        const searchDay = addDays(todayInRideTimeZone(), 7);

        const insertRide = async (overrides: Partial<NewRide> = {}) => {
            const ride: NewRide = {
                id: randomUUID(),
                driverId: otherDriverId,
                originLabel: 'Estação Gameleira',
                originLocation: GAMELEIRA,
                destinationLabel: 'PUC Minas, Campus Coração Eucarístico',
                destinationLocation: PUC_CORACAO_EUCARISTICO,
                departureAt: brasiliaTime(searchDay, '07:20'),
                seats: 2,
                vehicleModel: 'Chevrolet Onix 2022',
                vehiclePlate: 'RNU4E19',
                fareCents: 525,
                feeCents: 75,
                ...overrides,
            };
            await db.insert(rides).values(ride);
            return ride.id;
        };

        const routeQuery = (
            date = searchDay,
            origin = GAMELEIRA,
            destination = PUC_CORACAO_EUCARISTICO
        ) => ({
            originLatitude: origin.latitude,
            originLongitude: origin.longitude,
            destinationLatitude: destination.latitude,
            destinationLongitude: destination.longitude,
            date,
        });

        const search = (query: object = routeQuery(), jwt = passengerJwt) =>
            as(jwt, http().get('/api/rides/search').query(query));

        const foundIds = async (query?: object, jwt?: string) =>
            (await search(query, jwt).expect(200)).body.map((ride: { id: string }) => ride.id);

        it('finds rides near both points, nearest destination first', async () => {
            const farthest = await insertRide({
                destinationLocation: northOf(PUC_CORACAO_EUCARISTICO, 800),
            });
            const nearest = await insertRide();
            const middle = await insertRide({
                destinationLocation: northOf(PUC_CORACAO_EUCARISTICO, 400),
            });

            const response = await search().expect(200);

            expect(response.body.map((ride: { id: string }) => ride.id)).toEqual([
                nearest,
                middle,
                farthest,
            ]);
            const distances = response.body.map(
                (ride: { destinationDistanceMeters: number }) => ride.destinationDistanceMeters
            );
            expect(distances[0]).toBe(0);
            expect(distances[1]).toBeGreaterThan(350);
            expect(distances[1]).toBeLessThan(450);
            expect(distances[2]).toBeGreaterThan(750);
            expect(distances[2]).toBeLessThan(850);
        });

        it('returns the ride with its public driver data and price', async () => {
            const id = await insertRide({ originLocation: northOf(GAMELEIRA, 240) });

            const [ride] = (await search().expect(200)).body;

            expect(ride).toMatchObject({
                id,
                origin: { label: 'Estação Gameleira' },
                destination: { label: 'PUC Minas, Campus Coração Eucarístico' },
                departureAt: brasiliaTime(searchDay, '07:20').toISOString(),
                seats: 2,
                vehicle: { model: 'Chevrolet Onix 2022', plate: 'RNU4E19' },
                price: { fareCents: 525, feeCents: 75, totalCents: 600 },
                status: 'published',
                driver: {
                    id: otherDriverId,
                    name: 'laura.souza',
                    university: 'PUC Minas',
                    avatarUrl: null,
                },
                destinationDistanceMeters: 0,
            });
            expect(ride.originDistanceMeters).toBeGreaterThan(200);
            expect(ride.originDistanceMeters).toBeLessThan(280);
            expect(ride.driver).not.toHaveProperty('email');
            expect(ride.driver).not.toHaveProperty('phone');
        });

        it('hides a ride whose pending or approved requests already reserve every seat', async () => {
            const openId = await insertRide({ vehiclePlate: 'ABC1D23' });
            const approvedFullId = await insertRide({ vehiclePlate: 'DEF2G34', seats: 1 });
            const pendingFullId = await insertRide({ vehiclePlate: 'GHI3J45', seats: 1 });
            const [passenger] = await db
                .select()
                .from(users)
                .where(eq(users.email, PASSENGER_EMAIL));
            await db.insert(rideRequests).values([
                {
                    id: randomUUID(),
                    rideId: openId,
                    passengerId: passenger.id,
                    status: 'pending',
                },
                {
                    id: randomUUID(),
                    rideId: approvedFullId,
                    passengerId: passenger.id,
                    status: 'approved',
                },
                {
                    id: randomUUID(),
                    rideId: pendingFullId,
                    passengerId: passenger.id,
                    status: 'pending',
                },
            ]);

            const response = await search().expect(200);

            expect(response.body.map((ride: { id: string }) => ride.id)).toEqual([openId]);
            expect(response.body[0].seats).toBe(1);
        });

        it('tells the passenger which rides already have an active request from them', async () => {
            const pendingId = await insertRide({ vehiclePlate: 'ABC1D23' });
            const approvedId = await insertRide({ vehiclePlate: 'DEF2G34' });
            const rejectedId = await insertRide({ vehiclePlate: 'GHI3J45' });
            const freeId = await insertRide({ vehiclePlate: 'JKL4M56' });
            const [passenger] = await db
                .select()
                .from(users)
                .where(eq(users.email, PASSENGER_EMAIL));
            await db.insert(rideRequests).values([
                {
                    id: randomUUID(),
                    rideId: pendingId,
                    passengerId: passenger.id,
                    status: 'pending',
                },
                {
                    id: randomUUID(),
                    rideId: approvedId,
                    passengerId: passenger.id,
                    status: 'approved',
                },
                {
                    id: randomUUID(),
                    rideId: rejectedId,
                    passengerId: passenger.id,
                    status: 'rejected',
                },
            ]);

            const statusOf = (rides: { id: string; myRequestStatus: string | null }[]) =>
                Object.fromEntries(rides.map((ride) => [ride.id, ride.myRequestStatus]));

            expect(statusOf((await search().expect(200)).body)).toEqual({
                [pendingId]: 'pending',
                [approvedId]: 'approved',
                [rejectedId]: null,
                [freeId]: null,
            });
            expect(
                Object.values(statusOf((await search(routeQuery(), driverJwt).expect(200)).body))
            ).toEqual([null, null, null, null]);
        });

        it('leaves out rides whose origin or destination is beyond 1 km', async () => {
            const inside = await insertRide({
                originLocation: northOf(GAMELEIRA, 900),
                destinationLocation: northOf(PUC_CORACAO_EUCARISTICO, 900),
            });
            await insertRide({ originLocation: northOf(GAMELEIRA, 1200) });
            await insertRide({ destinationLocation: northOf(PUC_CORACAO_EUCARISTICO, 1200) });

            expect(await foundIds()).toEqual([inside]);
        });

        it('breaks distance ties by the earliest departure', async () => {
            const later = await insertRide({ departureAt: brasiliaTime(searchDay, '09:00') });
            const earlier = await insertRide({ departureAt: brasiliaTime(searchDay, '06:40') });

            expect(await foundIds()).toEqual([earlier, later]);
        });

        it('matches the chosen day in Brasília time', async () => {
            const nextDay = addDays(searchDay, 1);
            const lateNight = await insertRide({ departureAt: brasiliaTime(searchDay, '23:30') });
            const earlyMorning = await insertRide({
                departureAt: brasiliaTime(nextDay, '00:15'),
            });

            expect(await foundIds(routeQuery(searchDay))).toEqual([lateNight]);
            expect(await foundIds(routeQuery(nextDay))).toEqual([earlyMorning]);
        });

        it('hides rides departing in less than 30 minutes', async () => {
            const minutesFromNow = (minutes: number) => new Date(Date.now() + minutes * 60_000);
            const tooSoon = await insertRide({ departureAt: minutesFromNow(20) });
            const inTime = await insertRide({ departureAt: minutesFromNow(40) });

            const found = await foundIds(routeQuery(todayInRideTimeZone(minutesFromNow(40))));

            expect(found).toContain(inTime);
            expect(found).not.toContain(tooSoon);
        });

        it('leaves out cancelled and started rides, my own rides and inactive drivers', async () => {
            const available = await insertRide();
            const mine = await insertRide({
                driverId,
                departureAt: brasiliaTime(searchDay, '08:00'),
            });
            await insertRide({ status: 'cancelled', cancelledAt: new Date() });
            await insertRide({ status: 'in_progress' });
            await insertRide({ driverId: inactiveDriverId });

            expect(await foundIds(routeQuery(), driverJwt)).toEqual([available]);
            expect(await foundIds(routeQuery(), passengerJwt)).toEqual([available, mine]);
        });

        it('returns an empty list when nothing matches', async () => {
            await insertRide();

            expect(await foundIds(routeQuery(addDays(searchDay, 1)))).toEqual([]);
        });

        it('lists every invalid search parameter at once', async () => {
            const response = await search({
                originLatitude: 'abc',
                originLongitude: '',
                destinationLatitude: '95',
                date: addDays(todayInRideTimeZone(), -1),
            }).expect(400);

            expect(response.body.errors).toEqual([
                {
                    field: 'originLatitude',
                    message: 'Escolha o endereço de origem entre as sugestões.',
                },
                {
                    field: 'originLongitude',
                    message: 'Escolha o endereço de origem entre as sugestões.',
                },
                {
                    field: 'destinationLatitude',
                    message: 'Escolha o endereço de destino entre as sugestões.',
                },
                {
                    field: 'destinationLongitude',
                    message: 'Escolha o endereço de destino entre as sugestões.',
                },
                { field: 'date', message: 'Escolha uma data a partir de hoje.' },
            ]);
        });

        it('rejects a date in another format or that does not exist', async () => {
            const nextYear = Number(todayInRideTimeZone().slice(0, 4)) + 1;
            const dateError = async (date: string) =>
                (await search(routeQuery(date)).expect(400)).body.errors;

            expect(await dateError('21/10/2026')).toEqual([
                { field: 'date', message: 'Informe a data no formato AAAA-MM-DD.' },
            ]);
            expect(await dateError(`${nextYear}-02-30`)).toEqual([
                { field: 'date', message: 'Informe uma data válida.' },
            ]);
        });

        it('requires authentication', async () => {
            await http().get('/api/rides/search').query(routeQuery()).expect(401);
        });
    });
    describe('history', () => {
        const history = (jwt: string) => as(jwt, http().get('/api/rides/history'));
        const userId = async (email: string) =>
            (await db.select({ id: users.id }).from(users).where(eq(users.email, email)))[0].id;

        const completeRideWith = async (passengerEmail: string) => {
            const { id } = (await publish()).body as { id: string };
            await db
                .update(rides)
                .set({ departureAt: new Date(Date.now() + 5 * 60_000) })
                .where(eq(rides.id, id));
            const requestId = randomUUID();
            const passengerId = await userId(passengerEmail);
            await db
                .insert(rideRequests)
                .values({ id: requestId, rideId: id, passengerId, status: 'approved' });
            await db.insert(payments).values({
                id: randomUUID(),
                requestId,
                passengerId,
                driverId,
                asaasCustomerId: 'cus_test',
                asaasPaymentId: `pay_${requestId}`,
                amountCents: 600,
                driverShareCents: 480,
                pixCopyPaste: 'pix',
                pixQrCodeImage: 'qr',
                status: 'paid',
                expiresAt: new Date(Date.now() + 60 * 60_000),
            });
            await as(driverJwt, http().post(`/api/rides/${id}/start`)).expect(200);
            await as(driverJwt, http().post(`/api/rides/${id}/complete`)).expect(200);
            return id;
        };

        afterEach(async () => {
            await db.delete(notificationOutbox);
        });

        it('shows a completed ride to the driver with the passengers and the earnings', async () => {
            const id = await completeRideWith(PASSENGER_EMAIL);

            const { body } = await history(driverJwt).expect(200);

            expect(body).toEqual([
                expect.objectContaining({
                    id,
                    status: 'completed',
                    completedAt: expect.any(String),
                    origin: expect.objectContaining({ label: 'Estação Gameleira' }),
                    price: { fareCents: 501, feeCents: 99, totalCents: 600 },
                    role: 'driver',
                    driver: { id: driverId, name: 'bruno.andrade', avatarUrl: null },
                    passengers: [
                        {
                            id: await userId(PASSENGER_EMAIL),
                            name: 'camila.rocha',
                            avatarUrl: null,
                        },
                    ],
                    earnedCents: 480,
                }),
            ]);
        });

        it('shows the same ride to the passenger with the driver and without earnings', async () => {
            const id = await completeRideWith(PASSENGER_EMAIL);

            const { body } = await history(passengerJwt).expect(200);

            expect(body).toEqual([
                expect.objectContaining({
                    id,
                    role: 'passenger',
                    driver: { id: driverId, name: 'bruno.andrade', avatarUrl: null },
                    passengers: [],
                    earnedCents: null,
                }),
            ]);
        });

        it('leaves out cancelled rides and rides the user did not take part in', async () => {
            const { id } = (await publish()).body as { id: string };
            await as(driverJwt, http().post(`/api/rides/${id}/cancel`)).expect(200);
            await completeRideWith(NO_WALLET_EMAIL);

            expect((await history(driverJwt).expect(200)).body).toHaveLength(1);
            expect((await history(passengerJwt).expect(200)).body).toEqual([]);
            expect((await history(otherDriverJwt).expect(200)).body).toEqual([]);
        });

        it('keeps a rated ride, with the ratings given and the anonymous ratings received', async () => {
            const id = await completeRideWith(PASSENGER_EMAIL);
            const passengerId = await userId(PASSENGER_EMAIL);
            await db.insert(ratings).values([
                {
                    id: randomUUID(),
                    rideId: id,
                    raterId: passengerId,
                    rateeId: driverId,
                    score: 5,
                    comment: 'Pontual e muito educado.',
                },
                {
                    id: randomUUID(),
                    rideId: id,
                    raterId: driverId,
                    rateeId: passengerId,
                    score: 4,
                    comment: null,
                },
            ]);

            const [asPassenger] = (await history(passengerJwt).expect(200)).body;
            const [asDriver] = (await history(driverJwt).expect(200)).body;

            expect(asPassenger).toMatchObject({
                id,
                myRatings: [
                    {
                        rateeId: driverId,
                        score: 5,
                        comment: 'Pontual e muito educado.',
                        createdAt: expect.any(String),
                    },
                ],
                receivedRatings: [{ score: 4, comment: null, createdAt: expect.any(String) }],
                pendingRatingCount: 0,
            });
            expect(asPassenger.receivedRatings[0]).not.toHaveProperty('raterId');
            expect(asDriver).toMatchObject({
                id,
                myRatings: [{ rateeId: passengerId, score: 4 }],
                receivedRatings: [{ score: 5, comment: 'Pontual e muito educado.' }],
                pendingRatingCount: 0,
            });
        });

        it('counts who is still missing a rating', async () => {
            await completeRideWith(PASSENGER_EMAIL);

            const [asPassenger] = (await history(passengerJwt).expect(200)).body;
            const [asDriver] = (await history(driverJwt).expect(200)).body;

            expect(asPassenger).toMatchObject({
                myRatings: [],
                receivedRatings: [],
                pendingRatingCount: 1,
            });
            expect(asDriver.pendingRatingCount).toBe(1);
        });

        it('requires authentication', async () => {
            await http().get('/api/rides/history').expect(401);
        });
    });
});
