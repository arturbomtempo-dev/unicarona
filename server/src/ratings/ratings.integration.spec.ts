import { randomUUID } from 'node:crypto';
import { Global, Module, type INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../app.setup.js';
import { AuthModule } from '../auth/auth.module.js';
import { DRIZZLE, type Database } from '../database/database.module.js';
import { FIREBASE_MESSAGING } from '../firebase/firebase.module.js';
import { MessagingModule } from '../messaging/messaging.module.js';
import { rideRequests } from '../ride-requests/ride-requests.table.js';
import { rides, type NewRide } from '../rides/rides.table.js';
import { FileStorage } from '../storage/file-storage.js';
import {
    createTestDatabase,
    InMemoryFileStorage,
    type TestDatabase,
} from '../testing/test-database.js';
import { PasswordHasher } from '../users/password-hasher.js';
import { users } from '../users/users.table.js';
import { ratings } from './ratings.table.js';
import { RatingsModule } from './ratings.module.js';

const PASSWORD = 'Carona@2026';
const DRIVER_EMAIL = 'bruno.andrade@pucminas.edu.br';
const PASSENGER_EMAIL = 'camila.rocha@pucminas.edu.br';
const OTHER_PASSENGER_EMAIL = 'pedro.lima@pucminas.edu.br';
const STRANGER_EMAIL = 'ana.souza@pucminas.edu.br';

describe('Ratings (integration)', () => {
    let app: INestApplication;
    let client: TestDatabase['client'];
    let db: Database;
    const jwt: Record<string, string> = {};
    const id: Record<string, string> = {};

    const http = () => request(app.getHttpServer());
    const as = (email: string, req: request.Test) =>
        req.set('Authorization', `Bearer ${jwt[email]}`);
    const rate = (rideId: string, email: string, body: object) =>
        as(email, http().post(`/api/rides/${rideId}/ratings`)).send(body);
    const list = (rideId: string, email: string) =>
        as(email, http().get(`/api/rides/${rideId}/ratings`));

    const insertRide = async (overrides: Partial<NewRide> = {}) => {
        const ride: NewRide = {
            id: randomUUID(),
            driverId: id[DRIVER_EMAIL],
            originLabel: 'Estação Gameleira',
            originLocation: { latitude: -19.9372, longitude: -43.9879 },
            destinationLabel: 'PUC Minas',
            destinationLocation: { latitude: -19.9227, longitude: -43.9925 },
            departureAt: new Date(Date.now() - 3_600_000),
            seats: 2,
            vehicleModel: 'Chevrolet Onix 2022',
            vehiclePlate: 'RNU4E19',
            fareCents: 501,
            feeCents: 99,
            status: 'completed',
            startedAt: new Date(Date.now() - 3_000_000),
            completedAt: new Date(Date.now() - 1_800_000),
            ...overrides,
        };
        await db.insert(rides).values(ride);
        await db.insert(rideRequests).values(
            [PASSENGER_EMAIL, OTHER_PASSENGER_EMAIL].map((email) => ({
                id: randomUUID(),
                rideId: ride.id!,
                passengerId: id[email],
                status: 'approved' as const,
            }))
        );
        return ride.id!;
    };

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
                MessagingModule,
                AuthModule,
                RatingsModule,
            ],
        }).compile();

        app = moduleRef.createNestApplication({ logger: false });
        configureApp(app, { isProduction: false, corsOrigins: '' });
        await app.init();

        const passwordHash = await app.get(PasswordHasher).hash(PASSWORD);
        const emails = [DRIVER_EMAIL, PASSENGER_EMAIL, OTHER_PASSENGER_EMAIL, STRANGER_EMAIL];
        const accounts = emails.map((email) => ({
            id: randomUUID(),
            name: email.split('@')[0],
            email,
            phone: '31999999999',
            university: 'PUC Minas',
            passwordHash,
            offersRides: email === DRIVER_EMAIL,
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

    it('lets the passenger rate the driver after the ride is completed', async () => {
        const rideId = await insertRide();

        const response = await rate(rideId, PASSENGER_EMAIL, {
            rateeId: id[DRIVER_EMAIL],
            score: 5,
            comment: '  Muito pontual!  ',
        }).expect(201);

        expect(response.body).toMatchObject({
            rideId,
            rateeId: id[DRIVER_EMAIL],
            score: 5,
            comment: 'Muito pontual!',
        });
    });

    it('lets the driver rate each approved passenger, without a comment', async () => {
        const rideId = await insertRide();

        for (const email of [PASSENGER_EMAIL, OTHER_PASSENGER_EMAIL]) {
            const response = await rate(rideId, DRIVER_EMAIL, {
                rateeId: id[email],
                score: 4,
            }).expect(201);
            expect(response.body.comment).toBeNull();
        }
        expect(await db.select().from(ratings)).toHaveLength(2);
    });

    it('allows only one rating per rater, ratee and ride', async () => {
        const rideId = await insertRide();
        const body = { rateeId: id[DRIVER_EMAIL], score: 3 };

        await rate(rideId, PASSENGER_EMAIL, body).expect(201);
        const duplicate = await rate(rideId, PASSENGER_EMAIL, { ...body, score: 1 }).expect(409);

        expect(duplicate.body.message).toBe('Você já avaliou essa pessoa nesta carona.');
        await rate(rideId, OTHER_PASSENGER_EMAIL, body).expect(201);
    });

    it.each(['published', 'in_progress', 'cancelled', 'cancelled_no_show'] as const)(
        'refuses to rate while the ride is %s',
        async (status) => {
            const rideId = await insertRide({ status, completedAt: null });

            const response = await rate(rideId, PASSENGER_EMAIL, {
                rateeId: id[DRIVER_EMAIL],
                score: 5,
            }).expect(409);
            expect(response.body.message).toBe(
                'Só é possível avaliar depois que a carona for concluída.'
            );
        }
    );

    it.each([0, 6, 3.5, '5'])('rejects the invalid score %s', async (score) => {
        const rideId = await insertRide();

        await rate(rideId, PASSENGER_EMAIL, { rateeId: id[DRIVER_EMAIL], score }).expect(400);
    });

    it('rejects a comment longer than 500 characters', async () => {
        const rideId = await insertRide();

        await rate(rideId, PASSENGER_EMAIL, {
            rateeId: id[DRIVER_EMAIL],
            score: 5,
            comment: 'a'.repeat(501),
        }).expect(400);
    });

    it('does not let people outside the ride rate or see it', async () => {
        const rideId = await insertRide();
        const body = { rateeId: id[DRIVER_EMAIL], score: 5 };

        await rate(rideId, STRANGER_EMAIL, body).expect(404);
        await list(rideId, STRANGER_EMAIL).expect(404);
        await rate(randomUUID(), PASSENGER_EMAIL, body).expect(404);
    });

    it('does not let a passenger rate another passenger or themselves', async () => {
        const rideId = await insertRide();

        await rate(rideId, PASSENGER_EMAIL, {
            rateeId: id[OTHER_PASSENGER_EMAIL],
            score: 5,
        }).expect(404);
        await rate(rideId, PASSENGER_EMAIL, { rateeId: id[PASSENGER_EMAIL], score: 5 }).expect(404);
        await rate(rideId, DRIVER_EMAIL, { rateeId: id[DRIVER_EMAIL], score: 5 }).expect(404);
    });

    it('does not let a passenger without an approved request rate the ride', async () => {
        const rideId = await insertRide();
        await db.insert(rideRequests).values({
            id: randomUUID(),
            rideId,
            passengerId: id[STRANGER_EMAIL],
            status: 'rejected',
        });

        await rate(rideId, STRANGER_EMAIL, { rateeId: id[DRIVER_EMAIL], score: 5 }).expect(404);
    });

    it('lists who can be rated and what was already sent', async () => {
        const rideId = await insertRide();
        await rate(rideId, DRIVER_EMAIL, { rateeId: id[PASSENGER_EMAIL], score: 2 }).expect(201);

        const asDriver = (await list(rideId, DRIVER_EMAIL).expect(200)).body;
        expect(asDriver.canRate).toBe(true);
        expect(asDriver.targets).toHaveLength(2);
        const rated = asDriver.targets.find(
            (t: { user: { id: string } }) => t.user.id === id[PASSENGER_EMAIL]
        );
        expect(rated.role).toBe('passenger');
        expect(rated.rating.score).toBe(2);
        const pending = asDriver.targets.find(
            (t: { user: { id: string } }) => t.user.id === id[OTHER_PASSENGER_EMAIL]
        );
        expect(pending.rating).toBeNull();

        const asPassenger = (await list(rideId, PASSENGER_EMAIL).expect(200)).body;
        expect(asPassenger.targets).toHaveLength(1);
        expect(asPassenger.targets[0]).toMatchObject({ role: 'driver', rating: null });
        expect(asPassenger.targets[0].user.id).toBe(id[DRIVER_EMAIL]);
    });

    it('reports canRate false while the ride is not completed', async () => {
        const rideId = await insertRide({ status: 'in_progress', completedAt: null });

        expect((await list(rideId, PASSENGER_EMAIL).expect(200)).body.canRate).toBe(false);
    });

    it('lists the completed rides that still have someone to rate', async () => {
        const pendingRide = await insertRide();
        const doneRide = await insertRide();
        await insertRide({ status: 'in_progress', completedAt: null });
        await rate(doneRide, PASSENGER_EMAIL, { rateeId: id[DRIVER_EMAIL], score: 5 }).expect(201);

        const asPassenger = (
            await as(PASSENGER_EMAIL, http().get('/api/ratings/pending')).expect(200)
        ).body;
        expect(asPassenger.map((item: { rideId: string }) => item.rideId)).toEqual([pendingRide]);
        expect(asPassenger[0].targets).toHaveLength(1);
        expect(asPassenger[0].origin.label).toBe('Estação Gameleira');

        const asDriver = (await as(DRIVER_EMAIL, http().get('/api/ratings/pending')).expect(200))
            .body;
        expect(asDriver).toHaveLength(2);
        expect(asDriver[0].targets).toHaveLength(2);

        const asStranger = (
            await as(STRANGER_EMAIL, http().get('/api/ratings/pending')).expect(200)
        ).body;
        expect(asStranger).toEqual([]);
    });

    it('lists a pending ride without a completion date as an old record', async () => {
        const legacyRide = await insertRide({ completedAt: null });

        const [pending] = (
            await as(PASSENGER_EMAIL, http().get('/api/ratings/pending')).expect(200)
        ).body;

        expect(pending).toMatchObject({ rideId: legacyRide, completedAt: null });
    });

    it('lists the ratings the user has sent, newest first', async () => {
        const first = await insertRide();
        const second = await insertRide();
        await rate(first, PASSENGER_EMAIL, { rateeId: id[DRIVER_EMAIL], score: 3 }).expect(201);
        await rate(second, PASSENGER_EMAIL, {
            rateeId: id[DRIVER_EMAIL],
            score: 5,
            comment: 'Ótimo',
        }).expect(201);
        await rate(second, DRIVER_EMAIL, { rateeId: id[PASSENGER_EMAIL], score: 1 }).expect(201);

        const given = (await as(PASSENGER_EMAIL, http().get('/api/ratings/given')).expect(200))
            .body;

        expect(given.map((item: { rideId: string }) => item.rideId)).toEqual([second, first]);
        expect(given[0]).toMatchObject({ rateeId: id[DRIVER_EMAIL], score: 5, comment: 'Ótimo' });
        const none = (await as(STRANGER_EMAIL, http().get('/api/ratings/given')).expect(200)).body;
        expect(none).toEqual([]);
    });

    it('requires authentication', async () => {
        await http().get(`/api/rides/${randomUUID()}/ratings`).expect(401);
    });
});
