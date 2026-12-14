import { randomUUID } from 'node:crypto';
import type { Database } from '../database/database.module.js';
import { payments, type NewPayment } from '../payments/payments.table.js';
import { ratings } from '../ratings/ratings.table.js';
import { rideRequests, type RideRequest } from '../ride-requests/ride-requests.table.js';
import { createTestDatabase, type TestDatabase } from '../testing/test-database.js';
import { users } from '../users/users.table.js';
import { RidesRepository } from './rides.repository.js';
import { rides, type NewRide, type Ride } from './rides.table.js';

const GAMELEIRA = { latitude: -19.9372, longitude: -43.9879 };
const PUC_CORACAO_EUCARISTICO = { latitude: -19.9227, longitude: -43.9925 };
const HISTORY_LIMIT = 50;

const at = (date: string) => new Date(`${date}:00-03:00`);

describe('ride history (integration)', () => {
    let client: TestDatabase['client'];
    let db: Database;
    let repository: RidesRepository;
    let rafael: string;
    let bruno: string;
    let camila: string;
    let lucas: string;

    const insertUser = async (name: string, email: string) => {
        const id = randomUUID();
        await db.insert(users).values({
            id,
            name,
            email,
            phone: '31999999999',
            university: 'PUC Minas',
            passwordHash: 'hash',
        });
        return id;
    };

    const insertRide = async (driverId: string, overrides: Partial<NewRide> = {}) => {
        const [ride] = await db
            .insert(rides)
            .values({
                id: randomUUID(),
                driverId,
                originLabel: 'Estação Gameleira',
                originLocation: GAMELEIRA,
                destinationLabel: 'PUC Minas - Campus Coração Eucarístico',
                destinationLocation: PUC_CORACAO_EUCARISTICO,
                departureAt: at('2026-11-10T07:20'),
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

    const insertCompletedRide = (driverId: string, completedAt: string) =>
        insertRide(driverId, {
            status: 'completed',
            departureAt: at(completedAt),
            startedAt: at(completedAt),
            completedAt: at(completedAt),
        });

    const insertRequest = async (
        ride: Ride,
        passengerId: string,
        status: RideRequest['status'] = 'approved',
        createdAt = at('2026-11-01T10:00')
    ) => {
        const [request] = await db
            .insert(rideRequests)
            .values({ id: randomUUID(), rideId: ride.id, passengerId, status, createdAt })
            .returning();
        return request;
    };

    const insertPayment = (
        request: RideRequest,
        ride: Ride,
        driverShareCents: number,
        status: NewPayment['status']
    ) =>
        db.insert(payments).values({
            id: randomUUID(),
            requestId: request.id,
            passengerId: request.passengerId,
            driverId: ride.driverId,
            asaasCustomerId: 'cus_test',
            asaasPaymentId: `pay_${randomUUID()}`,
            amountCents: ride.fareCents + ride.feeCents,
            driverShareCents,
            pixCopyPaste: 'pix',
            pixQrCodeImage: 'qr',
            status,
            expiresAt: at('2026-11-01T11:00'),
        });

    beforeAll(async () => {
        ({ client, db } = await createTestDatabase());
        repository = new RidesRepository(db);
    });

    beforeEach(async () => {
        await db.delete(users);
        rafael = await insertUser('Rafael Teixeira', 'rafael.teixeira@pucminas.edu.br');
        bruno = await insertUser('Bruno Andrade', 'bruno.andrade@pucminas.edu.br');
        camila = await insertUser('Camila Rocha', 'camila.rocha@pucminas.edu.br');
        lucas = await insertUser('Lucas Fernandes', 'lucas.fernandes@pucminas.edu.br');
    });

    afterAll(async () => {
        await client.close();
    });

    it('lists completed rides as driver and as passenger, most recently completed first', async () => {
        const offered = await insertCompletedRide(rafael, '2026-11-12T18:00');
        await insertRequest(offered, camila);
        const taken = await insertCompletedRide(bruno, '2026-11-13T07:20');
        await insertRequest(taken, rafael);
        const older = await insertCompletedRide(bruno, '2026-10-02T07:20');
        await insertRequest(older, rafael);

        const history = await repository.listHistory(rafael, HISTORY_LIMIT);

        expect(history.map(({ ride, role }) => [ride.id, role])).toEqual([
            [taken.id, 'passenger'],
            [offered.id, 'driver'],
            [older.id, 'passenger'],
        ]);
    });

    it('leaves out rides that were not completed', async () => {
        for (const status of [
            'published',
            'in_progress',
            'cancelled',
            'cancelled_no_show',
        ] as const) {
            await insertRide(rafael, { status });
            const taken = await insertRide(bruno, { status });
            await insertRequest(taken, rafael, status === 'published' ? 'approved' : 'cancelled');
        }

        expect(await repository.listHistory(rafael, HISTORY_LIMIT)).toEqual([]);
    });

    it('leaves out completed rides where the passenger request was not approved', async () => {
        for (const status of ['rejected', 'cancelled', 'expired'] as const) {
            const ride = await insertCompletedRide(bruno, '2026-11-12T07:20');
            await insertRequest(ride, rafael, status);
        }

        expect(await repository.listHistory(rafael, HISTORY_LIMIT)).toEqual([]);
    });

    it('lists the approved passengers of a ride the user drove, in request order', async () => {
        const ride = await insertCompletedRide(rafael, '2026-11-12T18:00');
        await insertRequest(ride, lucas, 'approved', at('2026-11-11T09:00'));
        await insertRequest(ride, camila, 'approved', at('2026-11-11T08:00'));
        await insertRequest(ride, bruno, 'rejected', at('2026-11-11T07:00'));

        const [entry] = await repository.listHistory(rafael, HISTORY_LIMIT);

        expect(entry.driver).toEqual({ id: rafael, name: 'Rafael Teixeira', avatarUrl: null });
        expect(entry.passengers).toEqual([
            { id: camila, name: 'Camila Rocha', avatarUrl: null },
            { id: lucas, name: 'Lucas Fernandes', avatarUrl: null },
        ]);
    });

    it('sums only the paid driver share of approved passengers as earnings', async () => {
        const ride = await insertCompletedRide(rafael, '2026-11-12T18:00');
        await insertPayment(await insertRequest(ride, camila), ride, 501, 'paid');
        await insertPayment(await insertRequest(ride, lucas), ride, 480, 'paid');
        await insertPayment(await insertRequest(ride, bruno, 'cancelled'), ride, 501, 'refunded');

        const [entry] = await repository.listHistory(rafael, HISTORY_LIMIT);

        expect(entry.earnedCents).toBe(981);
    });

    it('reports zero earnings for a driven ride without paid payments', async () => {
        const ride = await insertCompletedRide(rafael, '2026-11-12T18:00');
        await insertPayment(await insertRequest(ride, camila), ride, 501, 'pending');

        const [entry] = await repository.listHistory(rafael, HISTORY_LIMIT);

        expect(entry.earnedCents).toBe(0);
    });

    it('shows the driver to the passenger without exposing the other passengers', async () => {
        const ride = await insertCompletedRide(bruno, '2026-11-12T07:20');
        await insertPayment(await insertRequest(ride, rafael), ride, 501, 'paid');
        await insertRequest(ride, camila);

        const [entry] = await repository.listHistory(rafael, HISTORY_LIMIT);

        expect(entry).toMatchObject({
            role: 'passenger',
            driver: { id: bruno, name: 'Bruno Andrade', avatarUrl: null },
            passengers: [],
            earnedCents: null,
        });
        expect(entry.ride).toMatchObject({ fareCents: 501, feeCents: 99 });
    });

    it('keeps each user history separate', async () => {
        const offered = await insertCompletedRide(bruno, '2026-11-12T07:20');
        await insertRequest(offered, camila);

        expect(await repository.listHistory(rafael, HISTORY_LIMIT)).toEqual([]);
        expect((await repository.listHistory(camila, HISTORY_LIMIT))[0].role).toBe('passenger');
        expect((await repository.listHistory(bruno, HISTORY_LIMIT))[0].role).toBe('driver');
    });

    it('returns at most the requested number of rides', async () => {
        for (const day of ['10', '11', '12']) {
            await insertCompletedRide(rafael, `2026-11-${day}T18:00`);
        }

        const history = await repository.listHistory(rafael, 2);

        expect(history.map(({ ride }) => ride.completedAt)).toEqual([
            at('2026-11-12T18:00'),
            at('2026-11-11T18:00'),
        ]);
    });

    describe('ratings', () => {
        const rate = (ride: Ride, raterId: string, rateeId: string, score: number) =>
            db.insert(ratings).values({
                id: randomUUID(),
                rideId: ride.id,
                raterId,
                rateeId,
                score,
                comment: null,
            });

        it('returns the ratings the user gave or received on the requested rides', async () => {
            const ride = await insertCompletedRide(rafael, '2026-11-12T18:00');
            await insertRequest(ride, camila);
            await insertRequest(ride, lucas);
            await rate(ride, rafael, camila, 5);
            await rate(ride, lucas, rafael, 4);

            const found = await repository.listHistoryRatings(rafael, [ride.id]);

            expect(found.map(({ raterId, rateeId, score }) => [raterId, rateeId, score])).toEqual(
                expect.arrayContaining([
                    [rafael, camila, 5],
                    [lucas, rafael, 4],
                ])
            );
            expect(found).toHaveLength(2);
        });

        it('leaves out ratings exchanged between other participants and other rides', async () => {
            const ride = await insertCompletedRide(bruno, '2026-11-12T07:20');
            await insertRequest(ride, rafael);
            await insertRequest(ride, camila);
            await rate(ride, bruno, camila, 3);
            const otherRide = await insertCompletedRide(bruno, '2026-11-11T07:20');
            await insertRequest(otherRide, rafael);
            await rate(otherRide, rafael, bruno, 5);

            expect(await repository.listHistoryRatings(rafael, [ride.id])).toEqual([]);
        });

        it('skips the query when there is no ride', async () => {
            expect(await repository.listHistoryRatings(rafael, [])).toEqual([]);
        });
    });
});
