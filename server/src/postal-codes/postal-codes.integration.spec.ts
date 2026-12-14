import { randomUUID } from 'node:crypto';
import { Global, Module, type INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../app.setup.js';
import { AuthModule } from '../auth/auth.module.js';
import { DRIZZLE } from '../database/database.module.js';
import { FileStorage } from '../storage/file-storage.js';
import {
    createTestDatabase,
    InMemoryFileStorage,
    type TestDatabase,
} from '../testing/test-database.js';
import { PasswordHasher } from '../users/password-hasher.js';
import { users } from '../users/users.table.js';
import {
    PostalCodeGateway,
    PostalCodeLookupError,
    type PostalCodeAddress,
} from './postal-code-gateway.js';
import { PostalCodesModule } from './postal-codes.module.js';

const password = 'Carona@2026';

const campus: PostalCodeAddress = {
    postalCode: '30535901',
    address: 'Avenida Dom José Gaspar',
    province: 'Coração Eucarístico',
    city: 'Belo Horizonte',
    state: 'MG',
};

class FakePostalCodeGateway extends PostalCodeGateway {
    readonly lookups: string[] = [];
    result: PostalCodeAddress | null = campus;
    failWith: Error | null = null;

    async find(postalCode: string) {
        this.lookups.push(postalCode);
        if (this.failWith) {
            throw this.failWith;
        }
        return this.result;
    }
}

describe('Postal codes (integration)', () => {
    let app: INestApplication;
    let client: TestDatabase['client'];
    let gateway: FakePostalCodeGateway;
    let jwt: string;

    const http = () => request(app.getHttpServer());
    const lookup = (code: string) =>
        http().get(`/api/postal-codes/${code}`).set('Authorization', `Bearer ${jwt}`);

    beforeAll(async () => {
        let db: TestDatabase['db'];
        ({ client, db } = await createTestDatabase());
        gateway = new FakePostalCodeGateway();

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
                PostalCodesModule,
            ],
        })
            .overrideProvider(PostalCodeGateway)
            .useValue(gateway)
            .compile();

        app = moduleRef.createNestApplication({ logger: false });
        configureApp(app, { isProduction: false, corsOrigins: '' });
        await app.init();

        await db.insert(users).values({
            id: randomUUID(),
            name: 'Bruno Andrade',
            email: 'bruno@pucminas.edu.br',
            phone: '31999999999',
            university: 'PUC Minas',
            passwordHash: await app.get(PasswordHasher).hash(password),
        });
        const login = await http()
            .post('/api/auth/login')
            .set('X-Client', 'mobile')
            .send({ email: 'bruno@pucminas.edu.br', password })
            .expect(200);
        jwt = login.body.accessToken as string;
    });

    afterEach(() => {
        gateway.lookups.length = 0;
        gateway.result = campus;
        gateway.failWith = null;
    });

    afterAll(async () => {
        await app.close();
        await client.close();
    });

    it('returns the address and sends only the digits to the provider', async () => {
        const response = await lookup('30535-901').expect(200);

        expect(response.body).toEqual(campus);
        expect(gateway.lookups).toEqual(['30535901']);
    });

    it('rejects a postal code without 8 digits before calling the provider', async () => {
        const response = await lookup('3053').expect(400);

        expect(response.body.errors).toEqual([{ field: 'code', message: 'CEP inválido.' }]);
        expect(gateway.lookups).toEqual([]);
    });

    it('answers 404 when the postal code does not exist', async () => {
        gateway.result = null;
        const response = await lookup('99999999').expect(404);

        expect(response.body.message).toBe('CEP não encontrado.');
    });

    it('answers 502 with a hint to fill in by hand when the provider fails', async () => {
        gateway.failWith = new PostalCodeLookupError('down');
        const response = await lookup('30535901').expect(502);

        expect(response.body.message).toBe(
            'Não foi possível consultar o CEP agora. Preencha o endereço manualmente.'
        );
    });

    it('requires login', async () => {
        await http().get('/api/postal-codes/30535901').expect(401);
        expect(gateway.lookups).toEqual([]);
    });
});
