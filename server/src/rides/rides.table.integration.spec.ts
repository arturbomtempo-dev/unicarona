import { randomUUID } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import type { Database } from '../database/database.module.js';
import { createTestDatabase, type TestDatabase } from '../testing/test-database.js';
import { users } from '../users/users.table.js';
import { rides, type NewRide } from './rides.table.js';

const GAMELEIRA = { latitude: -19.9372, longitude: -43.9879 };
const PUC_CORACAO_EUCARISTICO = { latitude: -19.9227, longitude: -43.9925 };

describe('rides table (integration)', () => {
    let client: TestDatabase['client'];
    let db: Database;
    let driverId: string;

    const ride = (overrides: Partial<NewRide> = {}): NewRide => ({
        id: randomUUID(),
        driverId,
        originLabel: 'Estação Gameleira',
        originLocation: GAMELEIRA,
        destinationLabel: 'PUC Minas, Campus Coração Eucarístico',
        destinationLocation: PUC_CORACAO_EUCARISTICO,
        departureAt: new Date('2026-10-17T10:20:00Z'),
        seats: 2,
        vehicleModel: 'Chevrolet Onix 2022',
        vehiclePlate: 'RNU4E19',
        fareCents: 525,
        feeCents: 75,
        ...overrides,
    });

    beforeAll(async () => {
        ({ client, db } = await createTestDatabase());
        driverId = randomUUID();
        await db.insert(users).values({
            id: driverId,
            name: 'Bruno Andrade',
            email: 'bruno.andrade@pucminas.edu.br',
            phone: '31999999999',
            university: 'PUC Minas',
            passwordHash: 'hash',
        });
    });

    afterAll(async () => {
        await client.close();
    });

    it('stores origin and destination as geography points and reads them back', async () => {
        const [created] = await db.insert(rides).values(ride()).returning();

        expect(created.status).toBe('published');
        expect(created.originLocation).toEqual(GAMELEIRA);
        expect(created.destinationLocation).toEqual(PUC_CORACAO_EUCARISTICO);

        const [{ type, meters }] = (
            await client.query<{ type: string; meters: number }>(
                `SELECT pg_typeof(origin_location)::text AS type,
                        ST_Distance(origin_location, destination_location) AS meters
                 FROM rides WHERE id = $1`,
                [created.id]
            )
        ).rows;
        expect(type).toBe('geography');
        expect(meters).toBeGreaterThan(1_500);
        expect(meters).toBeLessThan(1_800);
    });

    it('finds rides whose origin is within a radius using the geography column', async () => {
        const nearby = await db
            .select({ id: rides.id })
            .from(rides)
            .where(
                sql`ST_DWithin(${rides.originLocation}, ST_MakePoint(${GAMELEIRA.longitude}, ${GAMELEIRA.latitude})::geography, 1000)`
            );
        expect(nearby.length).toBeGreaterThan(0);
    });

    it.each([
        ['zero seats', { seats: 0 }],
        ['more than four seats', { seats: 5 }],
        ['an invalid plate', { vehiclePlate: 'ABC-123' }],
        ['a lowercase plate', { vehiclePlate: 'rnu4e19' }],
    ])('rejects %s', async (_, overrides) => {
        await expect(db.insert(rides).values(ride(overrides))).rejects.toThrow();
    });

    it('accepts the old plate format', async () => {
        await expect(
            db.insert(rides).values(ride({ vehiclePlate: 'HMG1234' }))
        ).resolves.toBeDefined();
    });

    it('removes the rides when the driver account is deleted', async () => {
        await db.delete(users).where(eq(users.id, driverId));
        expect(await db.select().from(rides)).toHaveLength(0);
    });
});
