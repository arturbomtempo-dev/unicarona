import { Global, Module, type INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { eq, sql } from 'drizzle-orm';
import sharp from 'sharp';
import request from 'supertest';
import { configureApp } from '../app.setup.js';
import { DRIZZLE, type Database } from '../database/database.module.js';
import { FileStorage } from '../storage/file-storage.js';
import {
    createTestDatabase,
    InMemoryFileStorage,
    type TestDatabase,
} from '../testing/test-database.js';
import { UsersModule } from './users.module.js';
import { UsersRepository } from './users.repository.js';
import { users } from './users.table.js';

type TestDatabaseClient = TestDatabase['client'];

const photo = () =>
    sharp({ create: { width: 900, height: 600, channels: 3, background: '#7c3aed' } })
        .jpeg()
        .toBuffer();

describe('Users registration (integration)', () => {
    let app: INestApplication;
    let client: TestDatabaseClient;
    let db: Database;
    let storage: InMemoryFileStorage;

    const form = (overrides: Record<string, string> = {}) => ({
        name: 'Bruno Andrade',
        email: 'bruno.andrade@pucminas.edu.br',
        phone: '(31) 99999-9999',
        cpf: '529.982.247-25',
        university: 'PUC Minas Coração Eucarístico',
        password: 'Carona@2026',
        ...overrides,
    });

    const postForm = (fields: Record<string, string>) => {
        const req = request(app.getHttpServer()).post('/api/users');
        for (const [key, value] of Object.entries(fields)) req.field(key, value);
        return req;
    };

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
                ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
                TestInfrastructureModule,
                UsersModule,
            ],
        }).compile();

        app = moduleRef.createNestApplication({ logger: false });
        configureApp(app, { isProduction: false, corsOrigins: '' });
        await app.init();
    });

    afterEach(async () => {
        await db.delete(users);
        storage.files.clear();
        vi.restoreAllMocks();
    });

    afterAll(async () => {
        await app.close();
        await client.close();
    });

    it('migrations create the public avatars bucket, limited to webp', async () => {
        const result = await db.execute(sql`select * from storage.buckets`);
        const rows = (result as unknown as { rows: Record<string, unknown>[] }).rows;

        expect(rows).toEqual([
            expect.objectContaining({
                id: 'avatars',
                public: true,
                allowed_mime_types: ['image/webp'],
            }),
        ]);
    });

    it('registers a user with a profile photo', async () => {
        const response = await postForm(form())
            .attach('avatar', await photo(), { filename: 'eu.jpg', contentType: 'image/jpeg' })
            .expect(201);

        expect(response.body).toEqual({
            id: expect.stringMatching(/^[0-9a-f-]{36}$/),
            name: 'Bruno Andrade',
            email: 'bruno.andrade@pucminas.edu.br',
            phone: '31999999999',
            cpf: '52998224725',
            university: 'PUC Minas Coração Eucarístico',
            avatarUrl: expect.stringMatching(
                new RegExp(
                    `^https://storage\\.test/avatars/users/${response.body.id}/[0-9a-f-]{36}\\.webp$`
                )
            ),
            status: 'active',
            offersRides: false,
            createdAt: expect.any(String),
        });
        expect(JSON.stringify(response.body)).not.toMatch(/password|Carona@2026/i);

        const stored = storage.files.get(storage.pathFromPublicUrl(response.body.avatarUrl)!);
        expect(stored?.contentType).toBe('image/webp');
        expect((await sharp(stored!.content).metadata()).width).toBe(512);

        const [row] = await db.select().from(users).where(eq(users.id, response.body.id));
        expect(row.passwordHash).toMatch(/^\$2b\$12\$/);
        expect(row.passwordHash).not.toContain('Carona@2026');
    });

    it('registers a user without a photo, also accepting JSON', async () => {
        const response = await request(app.getHttpServer())
            .post('/api/users')
            .send(form({ email: 'ana.souza@ufmg.edu.br' }))
            .expect(201);

        expect(response.body.avatarUrl).toBeNull();
        expect(storage.files.size).toBe(0);
    });

    it('answers 400 with every invalid field at once', async () => {
        const response = await postForm({
            name: 'Bruno',
            email: 'bruno',
            phone: '123',
            cpf: '111.111.111-11',
            university: '',
            password: 'fraca',
        }).expect(400);

        expect(response.body.message).toBe('Dados inválidos.');
        expect(response.body.errors.map((e: { field: string }) => e.field).sort()).toEqual(
            expect.arrayContaining(['cpf', 'email', 'name', 'password', 'phone', 'university'])
        );
    });

    it.each([['bruno@gmail.com'], ['bruno.andrade@pucminas.br']])(
        'rejects %s, which does not end in .edu.br',
        async (email) => {
            const response = await postForm(form({ email })).expect(400);

            expect(response.body.errors).toEqual([
                { field: 'email', message: 'E-mail institucional inválido.' },
            ]);
            expect(await db.$count(users)).toBe(0);
        }
    );

    it('answers 409 for an e-mail already registered, ignoring case', async () => {
        await postForm(form()).expect(201);

        const response = await postForm(form({ email: 'Bruno.Andrade@PUCMINAS.EDU.BR' })).expect(
            409
        );

        expect(response.body.message).toBe('Já existe uma conta com este e-mail.');
    });

    it('removes the uploaded photo when two sign-ups race for the same e-mail', async () => {
        await postForm(form()).expect(201);
        vi.spyOn(app.get(UsersRepository), 'existsByEmail').mockResolvedValueOnce(false);
        vi.spyOn(app.get(UsersRepository), 'existsByCpf').mockResolvedValueOnce(false);

        await postForm(form())
            .attach('avatar', await photo(), { filename: 'eu.jpg', contentType: 'image/jpeg' })
            .expect(409);

        expect(storage.files.size).toBe(0);
    });

    it('answers 409 for a CPF already registered, even with another e-mail', async () => {
        await postForm(form()).expect(201);

        const response = await postForm(
            form({ email: 'laura.souza@pucminas.edu.br', cpf: '52998224725' })
        ).expect(409);

        expect(response.body.message).toBe('Já existe uma conta com este CPF.');
    });

    it('answers 409 when two sign-ups race for the same CPF', async () => {
        await postForm(form()).expect(201);
        vi.spyOn(app.get(UsersRepository), 'existsByCpf').mockResolvedValueOnce(false);

        const response = await postForm(form({ email: 'laura.souza@pucminas.edu.br' })).expect(409);

        expect(response.body.message).toBe('Já existe uma conta com este CPF.');
    });

    it.each(['111.111.111-11', '529.982.247-24', '123', ''])(
        'rejects the invalid CPF %j',
        async (cpf) => {
            const response = await postForm(form({ cpf })).expect(400);

            expect(response.body.errors).toEqual([
                {
                    field: 'cpf',
                    message: cpf === '' ? 'Informe um CPF válido.' : 'Informe um CPF válido.',
                },
            ]);
        }
    );

    it('accepts a photo sent as application/octet-stream, checking the content instead', async () => {
        const response = await postForm(form())
            .attach('avatar', await photo(), {
                filename: 'eu.jpg',
                contentType: 'application/octet-stream',
            })
            .expect(201);

        expect(storage.files.has(storage.pathFromPublicUrl(response.body.avatarUrl)!)).toBe(true);
    });

    it('rejects bytes that are not an image, even when sent as octet-stream', async () => {
        const response = await postForm(form())
            .attach('avatar', Buffer.from('%PDF-1.7'), {
                filename: 'eu.png',
                contentType: 'application/octet-stream',
            })
            .expect(400);

        expect(response.body.errors[0].field).toBe('avatar');
    });

    it('rejects a file that is not an image, even when declared as one', async () => {
        const response = await postForm(form())
            .attach('avatar', Buffer.from('%PDF-1.7'), {
                filename: 'eu.png',
                contentType: 'image/png',
            })
            .expect(400);

        expect(response.body.errors).toEqual([
            { field: 'avatar', message: 'Envie uma imagem JPG, PNG ou WebP válida.' },
        ]);
        expect(await db.$count(users)).toBe(0);
    });

    it('rejects an image type outside JPG, PNG and WebP', async () => {
        const response = await postForm(form())
            .attach('avatar', Buffer.from('GIF89a'), {
                filename: 'eu.gif',
                contentType: 'image/gif',
            })
            .expect(400);

        expect(response.body.errors[0].field).toBe('avatar');
    });

    it('answers 413 for a photo larger than 5 MB', async () => {
        const response = await postForm(form())
            .attach('avatar', Buffer.alloc(5 * 1024 * 1024 + 1), {
                filename: 'grande.jpg',
                contentType: 'image/jpeg',
            })
            .expect(413);

        expect(response.body.message).toBe('A foto de perfil deve ter no máximo 5 MB.');
    });

    it('rejects a file sent in a field other than avatar', async () => {
        const response = await postForm(form())
            .attach('photo', await photo(), { filename: 'eu.jpg', contentType: 'image/jpeg' })
            .expect(400);

        expect(response.body.message).toMatch(/^Formulário inválido/);
    });
});
