import { Global, Module, type INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { getStorageToken } from '@nestjs/throttler';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { configureApp } from '../app.setup.js';
import { DRIZZLE, type Database } from '../database/database.module.js';
import { FileStorage } from '../storage/file-storage.js';
import {
    createTestDatabase,
    InMemoryFileStorage,
    type TestDatabase,
} from '../testing/test-database.js';
import { PasswordHasher } from '../users/password-hasher.js';
import { users } from '../users/users.table.js';
import { AuthModule } from './auth.module.js';
import { sessions } from './sessions.table.js';
import { JWT_AUDIENCE, JWT_ISSUER } from './tokens.js';

const JWT_SECRET = 'test-secret-with-at-least-32-characters!!';
const PASSWORD = 'Carona@2026';
const EMAIL = 'bruno.andrade@pucminas.edu.br';
const INVALID_CREDENTIALS = 'E-mail ou senha incorretos.';
const SESSION_EXPIRED = 'Sua sessão expirou. Faça login novamente.';
const UNAUTHENTICATED = 'Faça login para continuar.';

type SetCookie = string[];

function cookiesOf(response: request.Response): SetCookie {
    const header = response.headers['set-cookie'] as unknown;
    return Array.isArray(header) ? (header as string[]) : [];
}

function cookieValue(cookies: SetCookie, name: string): string | undefined {
    const cookie = cookies.find((c) => c.startsWith(`${name}=`));
    return cookie?.slice(name.length + 1).split(';')[0];
}

describe('Authentication (integration)', () => {
    let app: INestApplication;
    let client: TestDatabase['client'];
    let db: Database;
    let userId: string;

    const http = () => request(app.getHttpServer());

    const loginMobile = () =>
        http()
            .post('/api/auth/login')
            .set('X-Client', 'mobile')
            .send({ email: EMAIL, password: PASSWORD })
            .expect(200);

    const loginWeb = () =>
        http().post('/api/auth/login').send({ email: EMAIL, password: PASSWORD }).expect(200);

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
                    load: [() => ({ JWT_SECRET, NODE_ENV: 'test' })],
                }),
                TestInfrastructureModule,
                AuthModule,
            ],
        }).compile();

        app = moduleRef.createNestApplication({ logger: false });
        configureApp(app, { isProduction: false, corsOrigins: '' });
        await app.init();

        const passwordHash = await app.get(PasswordHasher).hash(PASSWORD);
        userId = randomUUID();
        await db.insert(users).values([
            {
                id: userId,
                name: 'Bruno Andrade',
                email: EMAIL,
                phone: '31999999999',
                university: 'PUC Minas',
                passwordHash,
            },
            {
                id: randomUUID(),
                name: 'Conta Inativa',
                email: 'inativa@pucminas.edu.br',
                phone: '31988888888',
                university: 'PUC Minas',
                passwordHash,
                status: 'inactive',
            },
        ]);
    });

    afterEach(async () => {
        vi.useRealTimers();
        await db.delete(sessions);
        const throttlerStorage = app.get(getStorageToken()) as {
            storage: Map<string, unknown>;
            hitExpirations: Map<string, unknown>;
        };
        throttlerStorage.storage.clear();
        throttlerStorage.hitExpirations.clear();
    });

    afterAll(async () => {
        await app.close();
        await client.close();
    });

    describe('POST /api/auth/login', () => {
        it('web: sets HttpOnly cookies and never returns the tokens in the body', async () => {
            const response = await loginWeb();
            const cookies = cookiesOf(response);

            expect(response.body).toEqual({
                user: expect.objectContaining({ id: userId, email: EMAIL }),
                accessTokenExpiresAt: expect.any(String),
            });
            expect(JSON.stringify(response.body)).not.toMatch(/token"|password/i);

            const access = cookies.find((c) => c.startsWith('unicarona_access='))!;
            const refresh = cookies.find((c) => c.startsWith('unicarona_refresh='))!;
            expect(access).toMatch(/HttpOnly/);
            expect(access).toMatch(/SameSite=Lax/);
            expect(access).toMatch(/Path=\/(;|$)/);
            expect(refresh).toMatch(/HttpOnly/);
            expect(refresh).toMatch(/Path=\/(;|$)/);
            expect(response.headers['cache-control']).toBe('no-store');
        });

        it('mobile: returns the tokens in the body and sets no cookie', async () => {
            const response = await loginMobile();

            expect(response.body).toEqual({
                user: expect.objectContaining({ id: userId }),
                tokenType: 'Bearer',
                accessToken: expect.any(String),
                accessTokenExpiresAt: expect.any(String),
                refreshToken: expect.stringMatching(/^[0-9a-f-]{36}\.[A-Za-z0-9_-]{43}$/),
                refreshTokenExpiresAt: expect.any(String),
            });
            expect(cookiesOf(response)).toEqual([]);
        });

        it('stores only the hash of the refresh token', async () => {
            const { body } = await loginMobile();
            const [session] = await db.select().from(sessions);

            expect(session.refreshTokenHash).toMatch(/^[0-9a-f]{64}$/);
            expect(body.refreshToken).not.toContain(session.refreshTokenHash);
            expect(session.clientType).toBe('mobile');
        });

        it.each([
            ['wrong password', EMAIL, 'Errada@2026'],
            ['unknown e-mail', 'ninguem@pucminas.edu.br', PASSWORD],
            ['inactive account', 'inativa@pucminas.edu.br', PASSWORD],
        ])('answers the same generic 401 for %s', async (_case, email, password) => {
            const response = await http()
                .post('/api/auth/login')
                .send({ email, password })
                .expect(401);

            expect(response.body).toEqual({
                statusCode: 401,
                error: 'Unauthorized',
                message: INVALID_CREDENTIALS,
            });
            expect(cookiesOf(response)).toEqual([]);
            expect(await db.$count(sessions)).toBe(0);
        });

        it('ignores e-mail case and surrounding spaces', async () => {
            await http()
                .post('/api/auth/login')
                .send({ email: '  Bruno.Andrade@PUCMINAS.EDU.BR ', password: PASSWORD })
                .expect(200);
        });

        it('answers 400 when e-mail or password are missing', async () => {
            const response = await http().post('/api/auth/login').send({}).expect(400);

            expect(response.body.errors.map((e: { field: string }) => e.field).sort()).toEqual([
                'email',
                'password',
            ]);
        });

        it('blocks the 6th attempt for the same e-mail within a minute', async () => {
            for (let attempt = 0; attempt < 5; attempt++) {
                await http()
                    .post('/api/auth/login')
                    .send({ email: EMAIL, password: 'Errada@2026' })
                    .expect(401);
            }

            const blocked = await http()
                .post('/api/auth/login')
                .send({ email: EMAIL, password: PASSWORD })
                .expect(429);

            expect(blocked.body.message).toBe(
                'Muitas tentativas em pouco tempo. Aguarde um minuto e tente novamente.'
            );

            await http()
                .post('/api/auth/login')
                .send({ email: 'outra@pucminas.edu.br', password: PASSWORD })
                .expect(401);
        });
    });

    describe('protected routes (global JwtAuthGuard)', () => {
        it('rejects a request without token', async () => {
            const response = await http().get('/api/users/me').expect(401);

            expect(response.body.message).toBe(UNAUTHENTICATED);
        });

        it('mobile: accepts the Bearer token', async () => {
            const { body } = await loginMobile();

            const response = await http()
                .get('/api/users/me')
                .set('Authorization', `Bearer ${body.accessToken}`)
                .expect(200);

            expect(response.body).toEqual(expect.objectContaining({ id: userId, email: EMAIL }));
        });

        it('web: accepts the HttpOnly cookie', async () => {
            const cookies = cookiesOf(await loginWeb());
            const access = cookieValue(cookies, 'unicarona_access');

            await http()
                .get('/api/users/me')
                .set('Cookie', `unicarona_access=${access}`)
                .expect(200);
        });

        it('keeps public routes open', async () => {
            await http().post('/api/users').send({}).expect(400);
        });

        it('rejects a tampered token', async () => {
            const { body } = await loginMobile();
            const [header, payload, signature] = body.accessToken.split('.');
            const forged = Buffer.from(
                JSON.stringify({ sub: randomUUID(), sid: randomUUID() })
            ).toString('base64url');

            await http()
                .get('/api/users/me')
                .set('Authorization', `Bearer ${header}.${forged}.${signature}`)
                .expect(401);
            expect(payload).toBeDefined();
        });

        it('rejects a token signed with another secret', async () => {
            const { body } = await loginMobile();
            const { sub, sid } = new JwtService().decode(body.accessToken);
            const foreign = await new JwtService().signAsync(
                { sub, sid },
                {
                    secret: 'another-secret-with-at-least-32-characters',
                    issuer: JWT_ISSUER,
                    audience: JWT_AUDIENCE,
                }
            );

            await http().get('/api/users/me').set('Authorization', `Bearer ${foreign}`).expect(401);
        });

        it('rejects an unsigned token (alg none)', async () => {
            const { body } = await loginMobile();
            const { sub, sid } = new JwtService().decode(body.accessToken);
            const encode = (value: object) =>
                Buffer.from(JSON.stringify(value)).toString('base64url');
            const unsigned = `${encode({ alg: 'none', typ: 'JWT' })}.${encode({
                sub,
                sid,
                iss: JWT_ISSUER,
                aud: JWT_AUDIENCE,
                exp: Math.floor(Date.now() / 1000) + 600,
            })}.`;

            await http()
                .get('/api/users/me')
                .set('Authorization', `Bearer ${unsigned}`)
                .expect(401);
        });

        it('rejects an access token after 1 hour', async () => {
            const { body } = await loginMobile();
            vi.useFakeTimers({ toFake: ['Date'] });
            vi.setSystemTime(Date.now() + 61 * 60 * 1000);

            await http()
                .get('/api/users/me')
                .set('Authorization', `Bearer ${body.accessToken}`)
                .expect(401);
        });

        it('cuts access immediately when the account is deactivated', async () => {
            const { body } = await loginMobile();
            await db.update(users).set({ status: 'inactive' }).where(eq(users.id, userId));

            try {
                await http()
                    .get('/api/users/me')
                    .set('Authorization', `Bearer ${body.accessToken}`)
                    .expect(401);
            } finally {
                await db.update(users).set({ status: 'active' }).where(eq(users.id, userId));
            }
        });
    });

    describe('POST /api/auth/refresh', () => {
        it('mobile: rotates the refresh token and the old one stops working', async () => {
            const login = await loginMobile();

            const refreshed = await http()
                .post('/api/auth/refresh')
                .set('X-Client', 'mobile')
                .send({ refreshToken: login.body.refreshToken })
                .expect(200);

            expect(refreshed.body.refreshToken).not.toBe(login.body.refreshToken);
            await http()
                .get('/api/users/me')
                .set('Authorization', `Bearer ${refreshed.body.accessToken}`)
                .expect(200);

            const reused = await http()
                .post('/api/auth/refresh')
                .set('X-Client', 'mobile')
                .send({ refreshToken: login.body.refreshToken })
                .expect(401);
            expect(reused.body.message).toBe(SESSION_EXPIRED);
        });

        it('tolerates a concurrent retry of the previous token without killing the session', async () => {
            const login = await loginMobile();
            const refreshed = await http()
                .post('/api/auth/refresh')
                .set('X-Client', 'mobile')
                .send({ refreshToken: login.body.refreshToken })
                .expect(200);

            await http()
                .post('/api/auth/refresh')
                .set('X-Client', 'mobile')
                .send({ refreshToken: login.body.refreshToken })
                .expect(401);

            await http()
                .post('/api/auth/refresh')
                .set('X-Client', 'mobile')
                .send({ refreshToken: refreshed.body.refreshToken })
                .expect(200);
        });

        it('revokes the whole session when a stolen old token is reused later', async () => {
            const login = await loginMobile();
            const refreshed = await http()
                .post('/api/auth/refresh')
                .set('X-Client', 'mobile')
                .send({ refreshToken: login.body.refreshToken })
                .expect(200);

            vi.useFakeTimers({ toFake: ['Date'] });
            vi.setSystemTime(Date.now() + 60 * 1000);

            await http()
                .post('/api/auth/refresh')
                .set('X-Client', 'mobile')
                .send({ refreshToken: login.body.refreshToken })
                .expect(401);

            await http()
                .post('/api/auth/refresh')
                .set('X-Client', 'mobile')
                .send({ refreshToken: refreshed.body.refreshToken })
                .expect(401);
            await http()
                .get('/api/users/me')
                .set('Authorization', `Bearer ${refreshed.body.accessToken}`)
                .expect(401);
        });

        it('web: reads the refresh cookie and sets new cookies', async () => {
            const cookies = cookiesOf(await loginWeb());
            const refresh = cookieValue(cookies, 'unicarona_refresh');

            const response = await http()
                .post('/api/auth/refresh')
                .set('Cookie', `unicarona_refresh=${refresh}`)
                .expect(200);

            expect(cookieValue(cookiesOf(response), 'unicarona_refresh')).not.toBe(refresh);
            expect(response.body).not.toHaveProperty('refreshToken');
        });

        it('web: ignores a refresh token sent in the body', async () => {
            const login = await loginMobile();

            await http()
                .post('/api/auth/refresh')
                .send({ refreshToken: login.body.refreshToken })
                .expect(401);
        });

        it('does not let a mobile session be refreshed as web, nor the other way round', async () => {
            const mobile = await loginMobile();
            await http()
                .post('/api/auth/refresh')
                .set('Cookie', `unicarona_refresh=${mobile.body.refreshToken}`)
                .expect(401);

            const webRefresh = cookieValue(cookiesOf(await loginWeb()), 'unicarona_refresh');
            await http()
                .post('/api/auth/refresh')
                .set('X-Client', 'mobile')
                .send({ refreshToken: webRefresh })
                .expect(401);
        });

        it.each([[undefined], ['lixo'], [`${randomUUID()}.${'a'.repeat(43)}`]])(
            'answers 401 for the refresh token %j',
            async (refreshToken) => {
                const response = await http()
                    .post('/api/auth/refresh')
                    .set('X-Client', 'mobile')
                    .send({ refreshToken })
                    .expect(401);

                expect(response.body.message).toBe(SESSION_EXPIRED);
            }
        );
    });

    describe('POST /api/auth/logout', () => {
        it('mobile: revokes the session, so both tokens stop working at once', async () => {
            const { body } = await loginMobile();

            await http()
                .post('/api/auth/logout')
                .set('X-Client', 'mobile')
                .send({ refreshToken: body.refreshToken })
                .expect(204);

            await http()
                .get('/api/users/me')
                .set('Authorization', `Bearer ${body.accessToken}`)
                .expect(401);
            await http()
                .post('/api/auth/refresh')
                .set('X-Client', 'mobile')
                .send({ refreshToken: body.refreshToken })
                .expect(401);
        });

        it('web: revokes the session and clears both cookies', async () => {
            const cookies = cookiesOf(await loginWeb());
            const refresh = cookieValue(cookies, 'unicarona_refresh');

            const response = await http()
                .post('/api/auth/logout')
                .set('Cookie', `unicarona_refresh=${refresh}`)
                .expect(204);

            const cleared = cookiesOf(response);
            expect(cleared.find((c) => c.startsWith('unicarona_access=;'))).toMatch(
                /Expires=Thu, 01 Jan 1970/
            );
            expect(cleared.find((c) => c.startsWith('unicarona_refresh=;'))).toMatch(
                /Expires=Thu, 01 Jan 1970/
            );

            const [session] = await db.select().from(sessions);
            expect(session.revokedAt).toBeInstanceOf(Date);
        });

        it('mobile: logs out with just the Bearer access token', async () => {
            const { body } = await loginMobile();

            await http()
                .post('/api/auth/logout')
                .set('Authorization', `Bearer ${body.accessToken}`)
                .expect(204);

            await http()
                .get('/api/users/me')
                .set('Authorization', `Bearer ${body.accessToken}`)
                .expect(401);
            await http()
                .post('/api/auth/refresh')
                .set('X-Client', 'mobile')
                .send({ refreshToken: body.refreshToken })
                .expect(401);
        });

        it('web: logs out with just the access cookie', async () => {
            const access = cookieValue(cookiesOf(await loginWeb()), 'unicarona_access');

            await http()
                .post('/api/auth/logout')
                .set('Cookie', `unicarona_access=${access}`)
                .expect(204);

            await http()
                .get('/api/users/me')
                .set('Cookie', `unicarona_access=${access}`)
                .expect(401);
        });

        it('logs out with the refresh token after the access token expired', async () => {
            const { body } = await loginMobile();
            vi.useFakeTimers({ toFake: ['Date'] });
            vi.setSystemTime(Date.now() + 61 * 60 * 1000);

            await http()
                .post('/api/auth/logout')
                .set('X-Client', 'mobile')
                .set('Authorization', `Bearer ${body.accessToken}`)
                .send({ refreshToken: body.refreshToken })
                .expect(204);

            const [session] = await db.select().from(sessions);
            expect(session.revokedAt).toBeInstanceOf(Date);
        });

        it('is idempotent: logging out without a session still answers 204', async () => {
            await http().post('/api/auth/logout').expect(204);
        });

        it('keeps other sessions of the same user active', async () => {
            const phone = await loginMobile();
            const laptop = await loginMobile();

            await http()
                .post('/api/auth/logout')
                .set('X-Client', 'mobile')
                .send({ refreshToken: phone.body.refreshToken })
                .expect(204);

            await http()
                .get('/api/users/me')
                .set('Authorization', `Bearer ${laptop.body.accessToken}`)
                .expect(200);
        });
    });
});
