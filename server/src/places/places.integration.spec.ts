import { Global, Module, type INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { configureApp } from '../app.setup.js';
import { AuthModule } from '../auth/auth.module.js';
import { DRIZZLE, type Database } from '../database/database.module.js';
import { FileStorage } from '../storage/file-storage.js';
import {
    createTestDatabase,
    InMemoryFileStorage,
    type TestDatabase,
} from '../testing/test-database.js';
import { PasswordHasher } from '../users/password-hasher.js';
import { users } from '../users/users.table.js';
import {
    PlacesGateway,
    PlacesLookupError,
    PlacesNotConfiguredError,
    type PlaceSuggestion,
} from './places-gateway.js';
import { PlacesModule } from './places.module.js';

const PASSWORD = 'Carona@2026';
const EMAIL = 'bruno.andrade@pucminas.edu.br';

const GAMELEIRA: PlaceSuggestion = {
    id: '1',
    label: 'Estação Gameleira',
    description: 'Avenida Amazonas, Gameleira, Belo Horizonte',
    latitude: -19.9372,
    longitude: -43.9879,
};

class FakePlacesGateway extends PlacesGateway {
    readonly queries: string[] = [];
    failWith: Error | null = null;

    autocomplete(query: string): Promise<PlaceSuggestion[]> {
        this.queries.push(query);
        if (this.failWith) {
            return Promise.reject(this.failWith);
        }
        return Promise.resolve(query.includes('gameleira') ? [GAMELEIRA] : []);
    }
}

describe('Places (integration)', () => {
    let app: INestApplication;
    let client: TestDatabase['client'];
    let db: Database;
    let gateway: FakePlacesGateway;
    let jwt: string;

    const search = (q?: string) => {
        const req = request(app.getHttpServer()).get('/api/places/autocomplete');
        return (q === undefined ? req : req.query({ q })).set('Authorization', `Bearer ${jwt}`);
    };

    beforeAll(async () => {
        ({ client, db } = await createTestDatabase());
        gateway = new FakePlacesGateway();

        @Global()
        @Module({
            providers: [
                { provide: DRIZZLE, useValue: db },
                { provide: FileStorage, useValue: new InMemoryFileStorage() },
            ],
            exports: [DRIZZLE, FileStorage],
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
                PlacesModule,
            ],
        })
            .overrideProvider(PlacesGateway)
            .useValue(gateway)
            .compile();

        app = moduleRef.createNestApplication({ logger: false });
        configureApp(app, { isProduction: false, corsOrigins: '' });
        await app.init();

        await db.insert(users).values({
            id: randomUUID(),
            name: 'Bruno Andrade',
            email: EMAIL,
            phone: '31999999999',
            university: 'PUC Minas',
            passwordHash: await app.get(PasswordHasher).hash(PASSWORD),
        });
        jwt = (
            await request(app.getHttpServer())
                .post('/api/auth/login')
                .set('X-Client', 'mobile')
                .send({ email: EMAIL, password: PASSWORD })
                .expect(200)
        ).body.accessToken as string;
    });

    afterEach(() => {
        gateway.failWith = null;
    });

    afterAll(async () => {
        await app.close();
        await client.close();
    });

    it('returns the suggestions with their coordinates', async () => {
        const response = await search('Estação Gameleira').expect(200);
        expect(response.body).toEqual([GAMELEIRA]);
    });

    it('answers repeated searches from the cache, ignoring case and extra spaces', async () => {
        const before = gateway.queries.length;

        await search('Gameleira BH').expect(200);
        const repeated = await search('  gameleira   bh ').expect(200);

        expect(repeated.body).toEqual([GAMELEIRA]);
        expect(gateway.queries.slice(before)).toEqual(['gameleira bh']);
    });

    it('returns an empty list when nothing matches', async () => {
        await expect(search('rua que nao existe').expect(200)).resolves.toHaveProperty('body', []);
    });

    it.each([
        ['missing', undefined],
        ['too short', 'pu'],
        ['only spaces', '      '],
        ['too long', 'a'.repeat(121)],
    ])('rejects a %s query', async (_, q) => {
        const response = await search(q).expect(400);
        expect(response.body.errors[0].field).toBe('q');
    });

    it('answers 503 when the LocationIQ key is not configured', async () => {
        gateway.failWith = new PlacesNotConfiguredError();
        const response = await search('praça sete').expect(503);
        expect(response.body.message).toBe('A busca de endereço está indisponível no momento.');
    });

    it('answers 502 and does not cache when LocationIQ fails', async () => {
        gateway.failWith = new PlacesLookupError('LocationIQ responded 429');
        await search('savassi').expect(502);

        gateway.failWith = null;
        const before = gateway.queries.length;
        await search('savassi').expect(200);
        expect(gateway.queries.length).toBe(before + 1);
    });

    it('requires authentication', async () => {
        await request(app.getHttpServer())
            .get('/api/places/autocomplete')
            .query({ q: 'gameleira' })
            .expect(401);
    });
});
