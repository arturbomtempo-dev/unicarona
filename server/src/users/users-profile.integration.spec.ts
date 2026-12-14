import { Global, Module, type INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { getStorageToken } from '@nestjs/throttler';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import request from 'supertest';
import { configureApp } from '../app.setup.js';
import { AuthModule } from '../auth/auth.module.js';
import { sessions } from '../auth/sessions.table.js';
import { DRIZZLE, type Database } from '../database/database.module.js';
import { FileStorage } from '../storage/file-storage.js';
import {
    createTestDatabase,
    InMemoryFileStorage,
    type TestDatabase,
} from '../testing/test-database.js';
import { PasswordHasher } from './password-hasher.js';
import {
    CpfAlreadyInUseError,
    EmailAlreadyInUseError,
    UsersRepository,
} from './users.repository.js';
import { users } from './users.table.js';

const PASSWORD = 'Carona@2026';
const EMAIL = 'bruno.andrade@pucminas.edu.br';

const photo = (background = '#7c3aed') =>
    sharp({ create: { width: 800, height: 600, channels: 3, background } })
        .png()
        .toBuffer();

describe('User profile: update, delete and password (integration)', () => {
    let app: INestApplication;
    let client: TestDatabase['client'];
    let db: Database;
    let storage: InMemoryFileStorage;
    let passwordHash: string;
    let userId: string;
    let token: string;

    const http = () => request(app.getHttpServer());
    const auth = (req: request.Test, bearer = token) =>
        req.set('Authorization', `Bearer ${bearer}`);

    const patch = (body: object) => auth(http().patch(`/api/users/${userId}`)).send(body);
    const login = (password = PASSWORD) =>
        http().post('/api/auth/login').set('X-Client', 'mobile').send({ email: EMAIL, password });

    beforeAll(async () => {
        ({ client, db } = await createTestDatabase());
        storage = new InMemoryFileStorage();

        @Global()
        @Module({
            providers: [
                { provide: DRIZZLE, useValue: db },
                { provide: FileStorage, useValue: storage },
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

        passwordHash = await app.get(PasswordHasher).hash(PASSWORD);
    });

    beforeEach(async () => {
        userId = randomUUID();
        await db.insert(users).values({
            id: userId,
            name: 'Bruno Andrade',
            email: EMAIL,
            phone: '31999999999',
            cpf: '52998224725',
            university: 'PUC Minas',
            passwordHash,
        });
        token = (await login().expect(200)).body.accessToken;
    });

    afterEach(async () => {
        await db.delete(users);
        storage.files.clear();
        const throttlerStorage = app.get(getStorageToken()) as {
            storage: Map<string, unknown>;
            hitExpirations: Map<string, unknown>;
        };
        throttlerStorage.storage.clear();
        throttlerStorage.hitExpirations.clear();
        vi.restoreAllMocks();
    });

    afterAll(async () => {
        await app.close();
        await client.close();
    });

    describe('PATCH /api/users/me', () => {
        it('updates only the fields that were sent', async () => {
            const before = (await db.select().from(users).where(eq(users.id, userId)))[0];

            const response = await auth(http().patch(`/api/users/${userId}`))
                .send({ name: '  Bruno   Andrade   Silva ' })
                .expect(200);

            expect(response.body).toEqual(
                expect.objectContaining({
                    name: 'Bruno Andrade Silva',
                    phone: '31999999999',
                    university: 'PUC Minas',
                    email: EMAIL,
                })
            );
            const [after] = await db.select().from(users).where(eq(users.id, userId));
            expect(after.updatedAt.getTime()).toBeGreaterThanOrEqual(before.updatedAt.getTime());
        });

        it('applies the same rules as the sign-up to every field that is sent', async () => {
            const response = await auth(http().patch(`/api/users/${userId}`))
                .send({ name: 'Bruno', phone: '(31) 3333-4444', university: '' })
                .expect(400);

            expect(response.body.errors).toEqual(
                expect.arrayContaining([
                    { field: 'name', message: 'Informe nome e sobrenome.' },
                    {
                        field: 'phone',
                        message: 'Informe um celular com DDD, como (31) 99999-9999.',
                    },
                    {
                        field: 'university',
                        message: 'A universidade deve ter pelo menos 2 caracteres.',
                    },
                ])
            );
        });

        it('updates the CPF, normalized to digits', async () => {
            const response = await patch({ cpf: '390.533.447-05' }).expect(200);

            expect(response.body.cpf).toBe('39053344705');
        });

        it('rejects an invalid CPF and a CPF that belongs to another account', async () => {
            const invalid = await patch({ cpf: '111.111.111-11' }).expect(400);
            expect(invalid.body.errors).toEqual([
                { field: 'cpf', message: 'Informe um CPF válido.' },
            ]);

            await db.insert(users).values({
                id: randomUUID(),
                name: 'Laura Souza',
                email: 'laura.souza@pucminas.edu.br',
                phone: '31988887777',
                cpf: '39053344705',
                university: 'PUC Minas',
                passwordHash: 'x',
            });
            const taken = await patch({ cpf: '390.533.447-05' }).expect(409);
            expect(taken.body.message).toBe('Já existe uma conta com este CPF.');
        });

        it('answers 409 when another account takes the CPF at the same time', async () => {
            await db.insert(users).values({
                id: randomUUID(),
                name: 'Laura Souza',
                email: 'laura.souza@pucminas.edu.br',
                phone: '31988887777',
                cpf: '39053344705',
                university: 'PUC Minas',
                passwordHash: 'x',
            });
            vi.spyOn(app.get(UsersRepository), 'existsByCpf').mockResolvedValueOnce(false);

            const response = await patch({ cpf: '390.533.447-05' }).expect(409);

            expect(response.body.message).toBe('Já existe uma conta com este CPF.');
            const [stored] = await db.select().from(users).where(eq(users.id, userId));
            expect(stored.cpf).not.toBe('39053344705');
        });

        it('lets an account keep its own CPF when it sends it again', async () => {
            await patch({ cpf: '529.982.247-25' }).expect(200);
        });

        it('normalizes the phone just like the sign-up', async () => {
            const response = await auth(http().patch(`/api/users/${userId}`))
                .send({ phone: '(31) 98888-7777' })
                .expect(200);

            expect(response.body.phone).toBe('31988887777');
        });

        it('answers 400 when nothing was sent', async () => {
            const response = await auth(http().patch(`/api/users/${userId}`))
                .send({})
                .expect(400);

            expect(response.body.message).toBe('Informe ao menos um dado para atualizar.');
        });

        it('replaces the photo and deletes the previous file', async () => {
            const first = await auth(http().patch(`/api/users/${userId}`))
                .attach('avatar', await photo(), { filename: 'a.png', contentType: 'image/png' })
                .expect(200);
            const firstPath = storage.pathFromPublicUrl(first.body.avatarUrl)!;
            expect(storage.files.has(firstPath)).toBe(true);

            const second = await auth(http().patch(`/api/users/${userId}`))
                .field('name', 'Bruno Andrade')
                .attach('avatar', await photo('#16a34a'), {
                    filename: 'b.png',
                    contentType: 'image/png',
                })
                .expect(200);

            expect(second.body.avatarUrl).not.toBe(first.body.avatarUrl);
            expect(storage.files.has(firstPath)).toBe(false);
            expect([...storage.files.keys()]).toEqual([
                storage.pathFromPublicUrl(second.body.avatarUrl),
            ]);
        });

        it('removes the photo with removeAvatar', async () => {
            const withPhoto = await auth(http().patch(`/api/users/${userId}`))
                .attach('avatar', await photo(), { filename: 'a.png', contentType: 'image/png' })
                .expect(200);
            expect(withPhoto.body.avatarUrl).not.toBeNull();

            const response = await auth(http().patch(`/api/users/${userId}`))
                .field('removeAvatar', 'true')
                .expect(200);

            expect(response.body.avatarUrl).toBeNull();
            expect(storage.files.size).toBe(0);
        });

        it('rejects a new photo and removeAvatar at the same time', async () => {
            const response = await auth(http().patch(`/api/users/${userId}`))
                .field('removeAvatar', 'true')
                .attach('avatar', await photo(), { filename: 'a.png', contentType: 'image/png' })
                .expect(400);

            expect(response.body.errors[0].field).toBe('avatar');
            expect(storage.files.size).toBe(0);
        });

        it('rejects an invalid photo without touching the profile', async () => {
            await auth(http().patch(`/api/users/${userId}`))
                .field('name', 'Outro Nome')
                .attach('avatar', Buffer.from('%PDF-1.7'), {
                    filename: 'a.png',
                    contentType: 'image/png',
                })
                .expect(400);

            const [user] = await db.select().from(users).where(eq(users.id, userId));
            expect(user.name).toBe('Bruno Andrade');
        });

        it('requires login', async () => {
            await http().patch(`/api/users/${userId}`).send({ name: 'Bruno Andrade' }).expect(401);
        });

        it('forbids updating another user, before reading the body or the photo', async () => {
            const otherId = randomUUID();
            await db.insert(users).values({
                id: otherId,
                name: 'Outra Pessoa',
                email: 'outra@ufmg.edu.br',
                phone: '31977776666',
                university: 'UFMG',
                passwordHash,
            });

            const response = await auth(http().patch(`/api/users/${otherId}`))
                .field('name', 'x')
                .attach('avatar', await photo(), { filename: 'a.png', contentType: 'image/png' })
                .expect(403);

            expect(response.body).toEqual({
                statusCode: 403,
                error: 'Forbidden',
                message: 'Você só pode alterar ou excluir a sua própria conta.',
            });
            const [other] = await db.select().from(users).where(eq(users.id, otherId));
            expect(other.name).toBe('Outra Pessoa');
            expect(storage.files.size).toBe(0);
        });

        it('forbids an id that does not exist, without revealing it', async () => {
            await auth(http().patch(`/api/users/${randomUUID()}`))
                .send({ name: 'Bruno Andrade' })
                .expect(403);
        });

        it('rejects an id that is not a UUID', async () => {
            const response = await auth(http().patch('/api/users/me'))
                .send({ name: 'Bruno Andrade' })
                .expect(400);

            expect(response.body.errors).toEqual([
                { field: 'id', message: 'Identificador de usuário inválido.' },
            ]);
        });

        it('accepts the id in upper case', async () => {
            await auth(http().patch(`/api/users/${userId.toUpperCase()}`))
                .send({ name: 'Bruno Andrade' })
                .expect(200);
        });
    });

    describe('UsersRepository', () => {
        it('passes on a database failure that is not a duplicate, so it becomes a 500', async () => {
            const failure = await app
                .get(UsersRepository)
                .update(userId, { cpf: '123456789012' })
                .catch((error: unknown) => error);

            expect(failure).toBeInstanceOf(Error);
            expect(failure).not.toBeInstanceOf(CpfAlreadyInUseError);
            expect(failure).not.toBeInstanceOf(EmailAlreadyInUseError);
        });

        it('passes on a failed sign-up that is not a duplicate', async () => {
            const failure = await app
                .get(UsersRepository)
                .create({
                    id: randomUUID(),
                    name: 'Laura Souza',
                    email: 'laura.souza@pucminas.edu.br',
                    phone: '31988887777',
                    university: 'x'.repeat(500),
                    passwordHash,
                })
                .catch((error: unknown) => error);

            expect(failure).toBeInstanceOf(Error);
            expect(failure).not.toBeInstanceOf(EmailAlreadyInUseError);
        });
    });

    describe('DELETE /api/users/:id', () => {
        it('deletes the user, their sessions and their photo for good', async () => {
            await auth(http().patch(`/api/users/${userId}`))
                .attach('avatar', await photo(), { filename: 'a.png', contentType: 'image/png' })
                .expect(200);
            await login().expect(200);

            await auth(http().delete(`/api/users/${userId}`)).expect(204);

            expect(await db.$count(users, eq(users.id, userId))).toBe(0);
            expect(await db.$count(sessions)).toBe(0);
            expect(storage.files.size).toBe(0);
        });

        it('cuts access at once and the old credentials stop working', async () => {
            await auth(http().delete(`/api/users/${userId}`)).expect(204);

            await auth(http().get('/api/users/me')).expect(401);
            const response = await login().expect(401);
            expect(response.body.message).toBe('E-mail ou senha incorretos.');
        });

        it('frees the e-mail and the CPF for a new sign-up', async () => {
            await auth(http().delete(`/api/users/${userId}`)).expect(204);

            await http()
                .post('/api/users')
                .send({
                    name: 'Bruno Andrade',
                    email: EMAIL,
                    phone: '31999999999',
                    cpf: '52998224725',
                    university: 'PUC Minas',
                    password: PASSWORD,
                })
                .expect(201);
        });

        it('clears the auth cookies of the browser', async () => {
            const response = await auth(http().delete(`/api/users/${userId}`)).expect(204);
            const cookies = (response.headers['set-cookie'] as unknown as string[]) ?? [];

            expect(cookies.some((c) => c.startsWith('unicarona_access=;'))).toBe(true);
            expect(cookies.some((c) => c.startsWith('unicarona_refresh=;'))).toBe(true);
        });

        it('forbids deleting another user', async () => {
            const otherId = randomUUID();
            await db.insert(users).values({
                id: otherId,
                name: 'Outra Pessoa',
                email: 'outra@ufmg.edu.br',
                phone: '31977776666',
                university: 'UFMG',
                passwordHash,
            });

            const response = await auth(http().delete(`/api/users/${otherId}`)).expect(403);

            expect(response.body.message).toBe(
                'Você só pode alterar ou excluir a sua própria conta.'
            );
            expect(await db.$count(users, eq(users.id, otherId))).toBe(1);
        });

        it('rejects an id that is not a UUID', async () => {
            const response = await auth(http().delete('/api/users/me')).expect(400);

            expect(response.body.errors).toEqual([
                { field: 'id', message: 'Identificador de usuário inválido.' },
            ]);
            expect(await db.$count(users)).toBe(1);
        });

        it('requires login', async () => {
            await http().delete(`/api/users/${userId}`).expect(401);
            expect(await db.$count(users)).toBe(1);
        });
    });

    describe('PATCH /api/users/:id: e-mail and password', () => {
        it('changes the e-mail without asking for the current password', async () => {
            const otherDevice = (await login().expect(200)).body.accessToken;

            const response = await patch({ email: ' Bruno.Andrade@UFMG.edu.br ' }).expect(200);

            expect(response.body.email).toBe('bruno.andrade@ufmg.edu.br');
            await auth(http().get('/api/users/me')).expect(200);
            await auth(http().get('/api/users/me'), otherDevice).expect(200);
            await login().expect(401);
            await http()
                .post('/api/auth/login')
                .send({ email: 'bruno.andrade@ufmg.edu.br', password: PASSWORD })
                .expect(200);
        });

        it('requires the current password to change the password', async () => {
            const response = await patch({ password: 'Nova@2026x' }).expect(400);

            expect(response.body.errors).toEqual([
                {
                    field: 'currentPassword',
                    message: 'Informe a senha atual para alterar a senha.',
                },
            ]);
        });

        it('rejects a wrong current password without changing anything', async () => {
            const response = await patch({
                password: 'Nova@2026x',
                name: 'Outro Nome',
                currentPassword: 'Errada@2026',
            }).expect(400);

            expect(response.body.errors).toEqual([
                { field: 'currentPassword', message: 'Senha atual incorreta.' },
            ]);
            const [user] = await db.select().from(users).where(eq(users.id, userId));
            expect(user.name).toBe('Bruno Andrade');
            await login().expect(200);
        });

        it('applies the sign-up rule to the new e-mail', async () => {
            const response = await patch({ email: 'bruno@gmail.com' }).expect(400);

            expect(response.body.errors).toEqual([
                { field: 'email', message: 'E-mail institucional inválido.' },
            ]);
        });

        it('answers 409 when the new e-mail belongs to another account', async () => {
            await db.insert(users).values({
                id: randomUUID(),
                name: 'Outra Pessoa',
                email: 'outra@ufmg.edu.br',
                phone: '31977776666',
                university: 'UFMG',
                passwordHash,
            });

            const response = await patch({ email: 'OUTRA@ufmg.edu.br' }).expect(409);

            expect(response.body.message).toBe('Já existe uma conta com este e-mail.');
        });

        it('answers 409 when another account takes the e-mail at the same time', async () => {
            await db.insert(users).values({
                id: randomUUID(),
                name: 'Outra Pessoa',
                email: 'outra@ufmg.edu.br',
                phone: '31977776666',
                university: 'UFMG',
                passwordHash,
            });
            vi.spyOn(app.get(UsersRepository), 'existsByEmail').mockResolvedValueOnce(false);

            const response = await patch({ email: 'outra@ufmg.edu.br' }).expect(409);

            expect(response.body.message).toBe('Já existe uma conta com este e-mail.');
            const [stored] = await db.select().from(users).where(eq(users.id, userId));
            expect(stored.email).toBe(EMAIL);
        });

        it('applies the sign-up rules to the new password', async () => {
            const weak = await patch({ password: 'fraca', currentPassword: PASSWORD }).expect(400);
            expect(weak.body.errors.every((e: { field: string }) => e.field === 'password')).toBe(
                true
            );

            const same = await patch({ password: PASSWORD, currentPassword: PASSWORD }).expect(400);
            expect(same.body.errors).toEqual([
                { field: 'password', message: 'A nova senha deve ser diferente da atual.' },
            ]);
        });

        it('changes the password, keeps this session and signs out the others', async () => {
            const otherDevice = (await login().expect(200)).body.accessToken;

            const response = await patch({
                password: 'Nova@2026x',
                currentPassword: PASSWORD,
            }).expect(200);

            expect(JSON.stringify(response.body)).not.toMatch(/password/i);
            await auth(http().get('/api/users/me')).expect(200);
            await auth(http().get('/api/users/me'), otherDevice).expect(401);
            await login().expect(401);
            await login('Nova@2026x').expect(200);
        });

        it('keeps other sessions when only the profile data changes', async () => {
            const otherDevice = (await login().expect(200)).body.accessToken;

            await patch({ name: 'Bruno Andrade Silva' }).expect(200);

            await auth(http().get('/api/users/me'), otherDevice).expect(200);
        });

        it('limits the updates to 10 per minute per user', async () => {
            for (let attempt = 0; attempt < 10; attempt++) {
                await patch({ password: 'Nova@2026x', currentPassword: 'Errada@2026' }).expect(400);
            }

            const blocked = await patch({ name: 'Bruno Andrade' }).expect(429);
            expect(blocked.body.message).toBe(
                'Muitas tentativas em pouco tempo. Aguarde um minuto e tente novamente.'
            );
        });
    });
    describe('Driver or passenger perspective', () => {
        it('starts as a passenger', async () => {
            const response = await auth(http().get('/api/users/me')).expect(200);

            expect(response.body.offersRides).toBe(false);
            expect(response.body).not.toHaveProperty('receivingWallet');
        });

        it('switches between driver and passenger', async () => {
            const driver = await auth(http().patch(`/api/users/${userId}`))
                .send({ offersRides: true })
                .expect(200);
            expect(driver.body.offersRides).toBe(true);

            const passenger = await auth(http().patch(`/api/users/${userId}`))
                .send({ offersRides: 'false' })
                .expect(200);
            expect(passenger.body.offersRides).toBe(false);
        });
    });
});
