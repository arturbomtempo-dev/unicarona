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
import { LocationBroadcaster, type BroadcastLocation } from './location-broadcaster.js';
import type { GeoPoint } from '../rides/geography-point.js';
import { RoutePlanner, type PlannedRoute } from './route-planner.js';
import { TrackingModule } from './tracking.module.js';

const PASSWORD = 'Carona@2026';
const DRIVER_EMAIL = 'bruno.andrade@pucminas.edu.br';
const PASSENGER_EMAIL = 'camila.rocha@pucminas.edu.br';
const OTHER_PASSENGER_EMAIL = 'pedro.lima@pucminas.edu.br';

class RecordingBroadcaster extends LocationBroadcaster {
    readonly published: { channel: string; location: BroadcastLocation }[] = [];
    failing = false;

    async publish(channel: string, location: BroadcastLocation): Promise<void> {
        if (this.failing) throw new Error('offline');
        this.published.push({ channel, location });
    }
}

class CountingRoutePlanner extends RoutePlanner {
    calls = 0;
    legs: { from: GeoPoint; to: GeoPoint }[] = [];

    async plan(from: GeoPoint, to: GeoPoint): Promise<PlannedRoute | null> {
        this.calls += 1;
        this.legs.push({ from, to });
        return {
            path: [
                { latitude: -19.9372, longitude: -43.9879 },
                { latitude: -19.9227, longitude: -43.9925 },
            ],
            distanceMeters: 2100,
            durationSeconds: 360,
        };
    }
}

describe('Tracking (integration)', () => {
    let app: INestApplication;
    let client: TestDatabase['client'];
    let db: Database;
    let broadcaster: RecordingBroadcaster;
    let routePlanner: CountingRoutePlanner;
    let driverJwt: string;
    let passengerJwt: string;
    let otherPassengerJwt: string;
    let driverId: string;
    let passengerId: string;
    let otherPassengerId: string;

    const http = () => request(app.getHttpServer());
    const as = (jwt: string, req: request.Test) => req.set('Authorization', `Bearer ${jwt}`);
    const sendLocation = (rideId: string, body: object = position(), jwt = driverJwt) =>
        as(jwt, http().post(`/api/rides/${rideId}/locations`)).send(body);
    const tracking = (rideId: string, jwt = passengerJwt) =>
        as(jwt, http().get(`/api/rides/${rideId}/tracking`));
    const position = (latitude = -19.93, longitude = -43.99) => ({
        latitude,
        longitude,
        accuracyMeters: 8,
    });
    const login = async (email: string) =>
        (
            await http()
                .post('/api/auth/login')
                .set('X-Client', 'mobile')
                .send({ email, password: PASSWORD })
                .expect(200)
        ).body.accessToken as string;

    const insertRide = async (minutesToDeparture: number, overrides: Partial<NewRide> = {}) => {
        const ride: NewRide = {
            id: randomUUID(),
            driverId,
            originLabel: 'Estação Gameleira',
            originLocation: { latitude: -19.9372, longitude: -43.9879 },
            destinationLabel: 'PUC Minas',
            destinationLocation: { latitude: -19.9227, longitude: -43.9925 },
            departureAt: new Date(Date.now() + minutesToDeparture * 60_000),
            seats: 2,
            vehicleModel: 'Chevrolet Onix 2022',
            vehiclePlate: 'RNU4E19',
            fareCents: 501,
            feeCents: 99,
            ...overrides,
        };
        await db.insert(rides).values(ride);
        return ride.id;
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

        broadcaster = new RecordingBroadcaster();
        routePlanner = new CountingRoutePlanner();
        const moduleRef = await Test.createTestingModule({
            imports: [
                ConfigModule.forRoot({
                    isGlobal: true,
                    ignoreEnvFile: true,
                    load: [
                        () => ({
                            JWT_SECRET: 'test-secret-with-at-least-32-characters!!',
                            NODE_ENV: 'test',
                            SUPABASE_URL: 'https://project.supabase.co',
                            SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
                        }),
                    ],
                }),
                TestInfrastructureModule,
                MessagingModule,
                AuthModule,
                TrackingModule,
            ],
        })
            .overrideProvider(LocationBroadcaster)
            .useValue(broadcaster)
            .overrideProvider(RoutePlanner)
            .useValue(routePlanner)
            .compile();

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
        const passenger = account(PASSENGER_EMAIL, false);
        const otherPassenger = account(OTHER_PASSENGER_EMAIL, false);
        await db.insert(users).values([driver, passenger, otherPassenger]);
        driverId = driver.id;
        passengerId = passenger.id;
        otherPassengerId = otherPassenger.id;

        driverJwt = await login(DRIVER_EMAIL);
        passengerJwt = await login(PASSENGER_EMAIL);
        otherPassengerJwt = await login(OTHER_PASSENGER_EMAIL);
    });

    afterEach(async () => {
        await db.delete(rides);
        broadcaster.published.length = 0;
        broadcaster.failing = false;
    });

    afterAll(async () => {
        await app.close();
        await client.close();
    });

    it('records the driver position and broadcasts it on the ride channel', async () => {
        const id = await insertRide(-5, { status: 'in_progress', startedAt: new Date() });

        const response = await sendLocation(id).expect(201);

        expect(response.body).toMatchObject({ latitude: -19.93, longitude: -43.99 });
        expect(response.body.accuracyMeters).toBe(8);
        expect(broadcaster.published).toHaveLength(1);
        expect(broadcaster.published[0].channel).toMatch(/^ride-tracking:[0-9a-f-]{36}$/);
        expect(broadcaster.published[0].location).toEqual(response.body);
    });

    it('starts sharing 10 minutes before departure, before the ride starts', async () => {
        const soon = await insertRide(5);
        const later = await insertRide(15);

        await sendLocation(soon).expect(201);
        const closed = await sendLocation(later).expect(409);
        expect(closed.body.message).toBe(
            'A localização só é compartilhada de 10 minutos antes da saída até o fim da corrida.'
        );
    });

    it.each([
        ['completed', { status: 'completed' as const, completedAt: new Date() }],
        ['cancelled', { status: 'cancelled' as const, cancelledAt: new Date() }],
    ])('stops sharing once the ride is %s', async (_, overrides) => {
        const id = await insertRide(-5, overrides);

        await sendLocation(id).expect(409);
    });

    it('keeps sharing up to 15 minutes after a departure that has not started', async () => {
        const id = await insertRide(-14);

        await sendLocation(id).expect(201);
    });

    it('stops sharing 15 minutes after a departure that never started', async () => {
        const id = await insertRide(-16);

        await sendLocation(id).expect(409);
    });

    it('stops sharing once the ride is cancelled for a missing driver', async () => {
        const id = await insertRide(-20, {
            status: 'cancelled_no_show' as const,
            cancelledAt: new Date(),
        });

        await sendLocation(id).expect(409);
    });

    it('accepts a position without accuracy', async () => {
        const id = await insertRide(5);

        const response = await sendLocation(id, { latitude: -19.93, longitude: -43.99 }).expect(
            201
        );
        expect(response.body.accuracyMeters).toBeNull();
    });

    it('keeps the position even when the broadcast fails', async () => {
        const id = await insertRide(5);
        broadcaster.failing = true;

        await sendLocation(id).expect(201);

        await db.insert(rideRequests).values({
            id: randomUUID(),
            rideId: id,
            passengerId,
            status: 'approved',
        });
        expect((await tracking(id).expect(200)).body.path).toHaveLength(1);
    });

    it('only lets the driver of the ride send positions', async () => {
        const id = await insertRide(5);

        await sendLocation(id, position(), passengerJwt).expect(404);
        await sendLocation(randomUUID()).expect(404);
    });

    it('lists every invalid field at once', async () => {
        const id = await insertRide(5);

        const response = await sendLocation(id, {
            latitude: 91,
            longitude: 'abc',
            accuracyMeters: -1,
        }).expect(400);

        expect(response.body.errors).toEqual([
            { field: 'latitude', message: 'A latitude deve estar entre -90 e 90.' },
            { field: 'longitude', message: 'Informe a longitude.' },
            { field: 'accuracyMeters', message: 'A precisão não pode ser negativa.' },
        ]);
    });

    it('gives approved passengers the path, the last position and the channel', async () => {
        const id = await insertRide(-5, { status: 'in_progress', startedAt: new Date() });
        await db.insert(rideRequests).values({
            id: randomUUID(),
            rideId: id,
            passengerId,
            status: 'approved',
        });
        await sendLocation(id, position(-19.93, -43.99)).expect(201);
        await sendLocation(id, position(-19.925, -43.991)).expect(201);

        const response = await tracking(id).expect(200);

        expect(response.body).toMatchObject({
            rideId: id,
            viewerRole: 'passenger',
            status: 'in_progress',
            sharing: true,
            event: 'location',
            realtime: { url: 'https://project.supabase.co', key: 'sb_publishable_test' },
            channel: broadcaster.published[0].channel,
            lastLocation: { latitude: -19.925, longitude: -43.991 },
            origin: { label: 'Estação Gameleira' },
            destination: { label: 'PUC Minas' },
            driver: { name: 'bruno.andrade', avatarUrl: null },
            vehicle: { model: 'Chevrolet Onix 2022', plate: 'RNU4E19' },
            tripDistanceMeters: 2100,
        });
        expect(response.body.path.map((point: { latitude: number }) => point.latitude)).toEqual([
            -19.93, -19.925,
        ]);
        expect((await tracking(id, driverJwt).expect(200)).body.channel).toBe(
            response.body.channel
        );
    });

    it('reports when sharing starts and an empty path before it', async () => {
        const id = await insertRide(60);

        const response = await tracking(id, driverJwt).expect(200);

        expect(response.body).toMatchObject({
            viewerRole: 'driver',
            sharing: false,
            lastLocation: null,
            path: [],
        });
        expect(
            Date.parse(response.body.departureAt) - Date.parse(response.body.sharingStartsAt)
        ).toBe(10 * 60_000);
    });

    it('plans the route from pickup to destination once per ride', async () => {
        const id = await insertRide(60);
        routePlanner.calls = 0;

        const first = await tracking(id, driverJwt).expect(200);
        await tracking(id, driverJwt).expect(200);

        expect(first.body.plannedRoute).toEqual({
            target: 'destination',
            path: [
                { latitude: -19.9372, longitude: -43.9879 },
                { latitude: -19.9227, longitude: -43.9925 },
            ],
            distanceMeters: 2100,
            durationSeconds: 360,
        });
        expect(routePlanner.calls).toBe(1);
    });

    it('routes from the driver to the pickup, then to the destination once started', async () => {
        const id = await insertRide(5);
        routePlanner.calls = 0;
        routePlanner.legs = [];

        await sendLocation(id, position(-19.95, -43.97)).expect(201);
        const approaching = await tracking(id, driverJwt).expect(200);
        expect(approaching.body.plannedRoute.target).toBe('pickup');
        expect(approaching.body.rideRoute.distanceMeters).toBe(2100);
        expect(routePlanner.legs).toEqual([
            {
                from: { latitude: -19.95, longitude: -43.97 },
                to: { latitude: -19.9372, longitude: -43.9879 },
            },
            {
                from: { latitude: -19.9372, longitude: -43.9879 },
                to: { latitude: -19.9227, longitude: -43.9925 },
            },
        ]);

        await sendLocation(id, position(-19.9505, -43.97)).expect(201);
        await tracking(id, driverJwt).expect(200);
        expect(routePlanner.calls).toBe(2);

        await sendLocation(id, position(-19.94, -43.97)).expect(201);
        await tracking(id, driverJwt).expect(200);
        expect(routePlanner.calls).toBe(3);

        await db.update(rides).set({ status: 'in_progress' }).where(eq(rides.id, id));
        const riding = await tracking(id, driverJwt).expect(200);
        expect(riding.body.plannedRoute.target).toBe('destination');
        expect(riding.body.rideRoute).toBeNull();
        expect(routePlanner.legs.at(-1)?.to).toEqual({ latitude: -19.9227, longitude: -43.9925 });

        await db.update(rides).set({ status: 'completed' }).where(eq(rides.id, id));
        expect((await tracking(id, driverJwt).expect(200)).body.plannedRoute).toBeNull();
    });

    it('hides the ride from passengers who are not approved', async () => {
        const id = await insertRide(5);
        await db.insert(rideRequests).values({
            id: randomUUID(),
            rideId: id,
            passengerId: otherPassengerId,
            status: 'pending',
        });

        await tracking(id).expect(404);
        await tracking(id, otherPassengerJwt).expect(404);
        await tracking(randomUUID(), driverJwt).expect(404);
    });

    it('requires authentication', async () => {
        await http().get(`/api/rides/${randomUUID()}/tracking`).expect(401);
        await http().post(`/api/rides/${randomUUID()}/locations`).send(position()).expect(401);
    });
});
