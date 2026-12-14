import { randomUUID } from 'node:crypto';
import { Global, Module, type INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { eq, sql } from 'drizzle-orm';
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
import { PasswordHasher } from './password-hasher.js';
import { userDevices } from './user-devices.table.js';
import { users } from './users.table.js';

const password = 'Carona@2026';
const tokenA = 'fcm_token_a_0123456789abcdef';
const tokenB = 'fcm_token_b_0123456789abcdef';
const tokenC = 'fcm_token_c_0123456789abcdef';

describe('User devices (integration)', () => {
    let app: INestApplication;
    let client: TestDatabase['client'];
    let db: Database;
    let firstUserId: string;
    let secondUserId: string;
    let firstJwt: string;
    let secondJwt: string;

    const http = () => request(app.getHttpServer());
    const register = (jwt: string, fcmToken: string) =>
        http()
            .put('/api/users/me/devices')
            .set('Authorization', `Bearer ${jwt}`)
            .send({ platform: 'android', fcmToken });
    const remove = (jwt: string, fcmToken: string) =>
        http()
            .delete('/api/users/me/devices')
            .set('Authorization', `Bearer ${jwt}`)
            .send({ fcmToken });

    beforeAll(async () => {
        ({ client, db } = await createTestDatabase());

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
            ],
        }).compile();

        app = moduleRef.createNestApplication({ logger: false });
        configureApp(app, { isProduction: false, corsOrigins: '' });
        await app.init();

        const passwordHash = await app.get(PasswordHasher).hash(password);
        firstUserId = randomUUID();
        secondUserId = randomUUID();
        await db.insert(users).values([
            {
                id: firstUserId,
                name: 'Primeiro Aluno',
                email: 'primeiro@pucminas.edu.br',
                phone: '31999999999',
                university: 'PUC Minas',
                passwordHash,
            },
            {
                id: secondUserId,
                name: 'Segundo Aluno',
                email: 'segundo@pucminas.edu.br',
                phone: '31988888888',
                university: 'PUC Minas',
                passwordHash,
            },
        ]);
        firstJwt = (
            await http()
                .post('/api/auth/login')
                .set('X-Client', 'mobile')
                .send({ email: 'primeiro@pucminas.edu.br', password })
                .expect(200)
        ).body.accessToken as string;
        secondJwt = (
            await http()
                .post('/api/auth/login')
                .set('X-Client', 'mobile')
                .send({ email: 'segundo@pucminas.edu.br', password })
                .expect(200)
        ).body.accessToken as string;
    });

    afterEach(async () => {
        await db.delete(userDevices);
    });

    afterAll(async () => {
        await app.close();
        await client.close();
    });

    it('keeps two devices for one user and refreshes an existing token without duplication', async () => {
        await register(firstJwt, tokenA).expect(200);
        await register(firstJwt, tokenB).expect(200);
        const before = await db.select().from(userDevices).where(eq(userDevices.fcmToken, tokenA));
        const repeated = await register(firstJwt, tokenA).expect(200);
        const devices = await db
            .select()
            .from(userDevices)
            .where(eq(userDevices.userId, firstUserId));

        expect(devices).toHaveLength(2);
        expect(repeated.body.id).toBe(before[0].id);
        expect(repeated.body).not.toHaveProperty('fcmToken');
        expect(
            devices.find((device) => device.fcmToken === tokenA)?.lastSeenAt.getTime()
        ).toBeGreaterThanOrEqual(before[0].lastSeenAt.getTime());
    });

    it('transfers the same token to a new account and never lets the previous account remove it', async () => {
        await register(firstJwt, tokenA).expect(200);
        await register(secondJwt, tokenA).expect(200);
        await remove(firstJwt, tokenA).expect(204);
        const devices = await db.select().from(userDevices);
        expect(devices).toHaveLength(1);
        expect(devices[0].userId).toBe(secondUserId);
    });

    it('removes a rotated token and makes repeated removal harmless', async () => {
        await register(firstJwt, tokenA).expect(200);
        await remove(firstJwt, tokenA).expect(204);
        await register(firstJwt, tokenC).expect(200);
        await remove(firstJwt, tokenA).expect(204);
        expect((await db.select().from(userDevices)).map((device) => device.fcmToken)).toEqual([
            tokenC,
        ]);
    });

    it('rejects unauthenticated and invalid requests', async () => {
        await http()
            .put('/api/users/me/devices')
            .send({ platform: 'android', fcmToken: tokenA })
            .expect(401);
        await http().delete('/api/users/me/devices').send({ fcmToken: tokenA }).expect(401);
        await register(firstJwt, 'short').expect(400);
        await http()
            .put('/api/users/me/devices')
            .set('Authorization', `Bearer ${firstJwt}`)
            .send({ platform: 'ios', fcmToken: tokenA })
            .expect(400);
    });

    it('deletes devices when the user is deleted and enables RLS', async () => {
        await register(firstJwt, tokenA).expect(200);
        const table = await db.execute(
            sql`select relrowsecurity from pg_class where relname = 'user_devices'`
        );
        expect(
            (table as unknown as { rows: { relrowsecurity: boolean }[] }).rows[0].relrowsecurity
        ).toBe(true);
        await db.delete(users).where(eq(users.id, firstUserId));
        expect(await db.select().from(userDevices)).toEqual([]);
    });
});
