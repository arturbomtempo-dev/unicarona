import { randomUUID } from 'node:crypto';
import type { Database } from '../database/database.module.js';
import { rides } from '../rides/rides.table.js';
import { createTestDatabase, type TestDatabase } from '../testing/test-database.js';
import { users } from '../users/users.table.js';
import { RatingAlreadyExistsError, RatingsRepository } from './ratings.repository.js';

describe('ratings repository (integration)', () => {
    let client: TestDatabase['client'];
    let db: Database;
    let repository: RatingsRepository;
    let driverId: string;
    let passengerId: string;
    let rideId: string;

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

    const rating = (overrides: Partial<Parameters<RatingsRepository['insert']>[0]> = {}) => ({
        id: randomUUID(),
        rideId,
        raterId: passengerId,
        rateeId: driverId,
        score: 5,
        comment: null,
        ...overrides,
    });

    beforeAll(async () => {
        ({ client, db } = await createTestDatabase());
        repository = new RatingsRepository(db);
    });

    beforeEach(async () => {
        await db.delete(users);
        driverId = await insertUser('Bruno Andrade', 'bruno.andrade@pucminas.edu.br');
        passengerId = await insertUser('Camila Rocha', 'camila.rocha@pucminas.edu.br');
        rideId = randomUUID();
        await db.insert(rides).values({
            id: rideId,
            driverId,
            originLabel: 'Estação Gameleira',
            originLocation: { latitude: -19.9372, longitude: -43.9879 },
            destinationLabel: 'PUC Minas',
            destinationLocation: { latitude: -19.9227, longitude: -43.9925 },
            departureAt: new Date('2026-11-10T10:20:00.000Z'),
            seats: 3,
            vehicleModel: 'Chevrolet Onix 2022',
            vehiclePlate: 'RNU4E19',
            fareCents: 501,
            feeCents: 99,
            status: 'completed',
            completedAt: new Date('2026-11-10T10:50:00.000Z'),
        });
    });

    afterAll(async () => {
        await client.close();
    });

    it('finds no driver for an unknown account', async () => {
        expect(await repository.findDriver(randomUUID())).toBeNull();
    });

    it('reports a second rating of the same person on the same ride as a repeat', async () => {
        await repository.insert(rating());

        await expect(repository.insert(rating())).rejects.toBeInstanceOf(RatingAlreadyExistsError);
    });

    it('lets the database reject a self rating without calling it a repeat', async () => {
        const failure = repository
            .insert(rating({ rateeId: passengerId }))
            .catch((error: unknown) => error);

        expect(await failure).toBeInstanceOf(Error);
        expect(await failure).not.toBeInstanceOf(RatingAlreadyExistsError);
    });
});
