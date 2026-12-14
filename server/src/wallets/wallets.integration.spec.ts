import { Global, Module, type INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { eq, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { configureApp } from '../app.setup.js';
import { AuthModule } from '../auth/auth.module.js';
import { DRIZZLE, type Database } from '../database/database.module.js';
import { FileStorage } from '../storage/file-storage.js';
import { FakeAsaasGateway } from '../testing/fake-asaas-gateway.js';
import {
    createTestDatabase,
    InMemoryFileStorage,
    type TestDatabase,
} from '../testing/test-database.js';
import { PasswordHasher } from '../users/password-hasher.js';
import { users } from '../users/users.table.js';
import { AsaasGateway, AsaasNotConfiguredError, AsaasRequestError } from './asaas/asaas-gateway.js';
import { WalletsModule } from './wallets.module.js';
import { WalletAlreadyExistsError, WalletsRepository } from './wallets.repository.js';
import { WalletsService } from './wallets.service.js';
import { wallets } from './wallets.table.js';

const password = 'Carona@2026';
const ONBOARDING_SECONDS = 45;

const validBody = {
    birthDate: '2000-05-10',
    postalCode: '30535-901',
    address: 'Avenida Dom José Gaspar',
    addressNumber: '500',
    complement: 'Bloco A',
    province: 'Coração Eucarístico',
};

describe('Wallets (integration)', () => {
    let app: INestApplication;
    let client: TestDatabase['client'];
    let db: Database;
    let asaas: FakeAsaasGateway;
    let driverId: string;
    let driverJwt: string;
    let passengerJwt: string;

    const http = () => request(app.getHttpServer());
    const createWallet = (jwt: string, body: object = validBody) =>
        http().post('/api/wallets/me').set('Authorization', `Bearer ${jwt}`).send(body);
    const getWallet = (jwt: string) =>
        http().get('/api/wallets/me').set('Authorization', `Bearer ${jwt}`);

    async function login(email: string): Promise<string> {
        const response = await http()
            .post('/api/auth/login')
            .set('X-Client', 'mobile')
            .send({ email, password })
            .expect(200);
        return response.body.accessToken as string;
    }

    beforeAll(async () => {
        ({ client, db } = await createTestDatabase());
        asaas = new FakeAsaasGateway();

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
                            WALLET_ONBOARDING_SECONDS: ONBOARDING_SECONDS,
                            ASAAS_API_URL: 'https://api-sandbox.asaas.com/v3',
                        }),
                    ],
                }),
                TestInfrastructureModule,
                AuthModule,
                WalletsModule,
            ],
        })
            .overrideProvider(AsaasGateway)
            .useValue(asaas)
            .compile();

        app = moduleRef.createNestApplication({ logger: false });
        configureApp(app, { isProduction: false, corsOrigins: '' });
        await app.init();

        const passwordHash = await app.get(PasswordHasher).hash(password);
        driverId = randomUUID();
        await db.insert(users).values([
            {
                id: driverId,
                name: 'Bruno Andrade',
                email: 'bruno@pucminas.edu.br',
                phone: '31999999999',
                cpf: '52998224725',
                university: 'PUC Minas',
                passwordHash,
                offersRides: true,
            },
            {
                id: randomUUID(),
                name: 'Paula Passageira',
                email: 'paula@pucminas.edu.br',
                phone: '31988888888',
                university: 'PUC Minas',
                passwordHash,
                offersRides: false,
            },
        ]);
        driverJwt = await login('bruno@pucminas.edu.br');
        passengerJwt = await login('paula@pucminas.edu.br');
    });

    afterEach(async () => {
        await db.delete(wallets);
        asaas.calls.length = 0;
        asaas.failWith = null;
        asaas.detailsFailWith = null;
        asaas.accountNumber = { agency: '0001', account: '359249', digit: '3' };
        asaas.splits = [];
        asaas.splitLookups.length = 0;
        vi.restoreAllMocks();
    });

    afterAll(async () => {
        await app.close();
        await client.close();
    });

    it('creates the wallet with the profile data plus the form data and starts the signup', async () => {
        const response = await createWallet(driverJwt).expect(201);

        expect(asaas.calls).toEqual([
            {
                name: 'Bruno Andrade',
                email: 'bruno@pucminas.edu.br',
                cpfCnpj: '52998224725',
                birthDate: '2000-05-10',
                mobilePhone: '31999999999',
                incomeValue: 1000,
                postalCode: '30535901',
                address: 'Avenida Dom José Gaspar',
                addressNumber: '500',
                complement: 'Bloco A',
                province: 'Coração Eucarístico',
            },
        ]);
        expect(response.body).toMatchObject({
            status: 'in_progress',
            asaasWalletId: 'wallet_1',
        });
        expect(response.body.secondsRemaining).toBeGreaterThan(0);
        expect(response.body.steps.map((step: { key: string }) => step.key)).toEqual([
            'data_sent',
            'activation_email',
            'asaas_access',
            'documents',
            'release',
        ]);
        expect(JSON.stringify(response.body)).not.toContain('52998224725');
        const [stored] = await db.select().from(wallets).where(eq(wallets.userId, driverId));
        expect(stored).toMatchObject({ cpf: '52998224725', asaasAccountId: 'acc_1' });
    });

    it('shows the wallet in progress and then active once the simulated time has passed', async () => {
        await createWallet(driverJwt).expect(201);

        const during = await getWallet(driverJwt).expect(200);
        expect(during.body.status).toBe('in_progress');

        await db
            .update(wallets)
            .set({ createdAt: new Date(Date.now() - (ONBOARDING_SECONDS + 1) * 1000) });
        const after = await getWallet(driverJwt).expect(200);

        expect(after.body.status).toBe('active');
        expect(after.body.secondsRemaining).toBeNull();
        expect(after.body.steps.every((step: { state: string }) => step.state === 'done')).toBe(
            true
        );
    });

    describe('details', () => {
        const getDetails = (jwt: string) =>
            http().get('/api/wallets/me/details').set('Authorization', `Bearer ${jwt}`);

        async function activateWallet() {
            await createWallet(driverJwt).expect(201);
            await db
                .update(wallets)
                .set({ createdAt: new Date(Date.now() - (ONBOARDING_SECONDS + 1) * 1000) });
        }

        it('returns the holder, the account and what was received and is to be released', async () => {
            await activateWallet();
            asaas.splits = [
                { status: 'DONE', totalValue: 3.5 },
                { status: 'DONE', totalValue: 6 },
                { status: 'AWAITING_CREDIT', totalValue: 2.25 },
                { status: 'PENDING', totalValue: 8 },
            ];

            const response = await getDetails(driverJwt).expect(200);

            expect(response.body).toMatchObject({
                holder: {
                    name: 'Bruno Andrade',
                    email: 'bruno@pucminas.edu.br',
                    cpf: '***.982.247-**',
                },
                account: { agency: '0001', number: '359249', digit: '3' },
                asaasWalletId: 'wallet_1',
                earnings: { receivedCents: 950, toReleaseCents: 225 },
                panelUrl: 'https://sandbox.asaas.com',
            });
            expect(asaas.splitLookups).toEqual(['wallet_1']);
            expect(JSON.stringify(response.body)).not.toContain('52998224725');
        });

        it('shows zero earnings and no account number when Asaas has nothing yet', async () => {
            await activateWallet();
            asaas.accountNumber = null;

            const response = await getDetails(driverJwt).expect(200);

            expect(response.body.account).toBeNull();
            expect(response.body.earnings).toEqual({ receivedCents: 0, toReleaseCents: 0 });
        });

        it('answers 404 before the wallet exists and 409 while the signup is running', async () => {
            const missing = await getDetails(driverJwt).expect(404);
            expect(missing.body.message).toBe('Você ainda não criou a sua carteira.');

            await createWallet(driverJwt).expect(201);
            const running = await getDetails(driverJwt).expect(409);

            expect(running.body.message).toBe(
                'O cadastro da sua carteira ainda está em andamento.'
            );
            expect(asaas.splitLookups).toEqual([]);
        });

        it('answers 502 when Asaas fails and 503 when the key is missing', async () => {
            await activateWallet();

            asaas.detailsFailWith = new AsaasRequestError(500, []);
            await getDetails(driverJwt).expect(502);
            asaas.detailsFailWith = new AsaasNotConfiguredError();
            await getDetails(driverJwt).expect(503);
        });

        it('requires login', async () => {
            await http().get('/api/wallets/me/details').expect(401);
        });
    });

    it('answers 404 before the wallet exists', async () => {
        const response = await getWallet(driverJwt).expect(404);

        expect(response.body.message).toBe('Você ainda não criou a sua carteira.');
    });

    it('refuses a second wallet for the same account without calling Asaas again', async () => {
        await createWallet(driverJwt).expect(201);
        const response = await createWallet(driverJwt).expect(409);

        expect(response.body.message).toBe('Você já criou a sua carteira.');
        expect(asaas.calls).toHaveLength(1);
    });

    it('keeps a single wallet when two requests create it at the same time', async () => {
        await createWallet(driverJwt).expect(201);
        vi.spyOn(app.get(WalletsRepository), 'findByUserId').mockResolvedValueOnce(undefined);

        const response = await createWallet(driverJwt).expect(409);

        expect(response.body.message).toBe('Você já criou a sua carteira.');
        expect(await db.select().from(wallets).where(eq(wallets.userId, driverId))).toHaveLength(1);
    });

    it('passes on a database failure that is not a duplicate wallet', async () => {
        const failure = await app
            .get(WalletsRepository)
            .create({
                id: randomUUID(),
                userId: randomUUID(),
                cpf: '52998224725',
                birthDate: '2000-05-10',
                postalCode: '30535901',
                address: 'Avenida Dom José Gaspar',
                addressNumber: '500',
                province: 'Coração Eucarístico',
                asaasAccountId: 'acc_1',
                asaasWalletId: 'wallet_1',
            })
            .catch((error: unknown) => error);

        expect(failure).toBeInstanceOf(Error);
        expect(failure).not.toBeInstanceOf(WalletAlreadyExistsError);
    });

    it('refuses accounts that are not in driver mode', async () => {
        const response = await createWallet(passengerJwt).expect(403);

        expect(response.body.message).toBe(
            'Ative o modo motorista no seu perfil para criar a carteira.'
        );
        expect(asaas.calls).toHaveLength(0);
    });

    it('refuses to create the wallet while the profile has no CPF', async () => {
        await db.update(users).set({ cpf: null }).where(eq(users.id, driverId));

        const response = await createWallet(driverJwt).expect(412);

        expect(response.body.message).toBe('Informe o seu CPF no perfil para criar a carteira.');
        expect(asaas.calls).toHaveLength(0);
        await db.update(users).set({ cpf: '52998224725' }).where(eq(users.id, driverId));
    });

    it('lists every invalid field at once and never calls Asaas', async () => {
        const response = await createWallet(driverJwt, {
            ...validBody,
            postalCode: '1',
            birthDate: '2999-01-01',
        }).expect(400);

        expect(response.body.errors).toEqual([
            { field: 'birthDate', message: 'Você precisa ter 18 anos ou mais.' },
            { field: 'postalCode', message: 'CEP inválido.' },
        ]);
        expect(asaas.calls).toHaveLength(0);
    });

    it('requires login', async () => {
        await http().get('/api/wallets/me').expect(401);
        await http().post('/api/wallets/me').send(validBody).expect(401);
    });

    it('does not store anything when Asaas rejects the data and shows its message', async () => {
        asaas.failWith = new AsaasRequestError(400, ['O CEP informado é inválido.']);
        const response = await createWallet(driverJwt).expect(400);

        expect(response.body.message).toBe('O CEP informado é inválido.');
        expect(await db.select().from(wallets)).toEqual([]);
    });

    it('tells the person to contact Asaas support when the CPF already has a wallet there', async () => {
        asaas.failWith = new AsaasRequestError(400, ['O CPF 52998224725 já está em uso.']);
        const response = await createWallet(driverJwt).expect(422);

        expect(response.body.message).toBe(
            'Já existe uma carteira no Asaas com este CPF. Para recuperá-la ou excluí-la, fale com o suporte do Asaas.'
        );
        expect(await db.select().from(wallets)).toEqual([]);
    });

    it('answers 502 when Asaas is unreachable or refuses our key', async () => {
        asaas.failWith = new AsaasRequestError(401, ['invalid_access_token']);
        const unauthorized = await createWallet(driverJwt).expect(502);
        asaas.failWith = new TypeError('fetch failed');
        const unreachable = await createWallet(driverJwt).expect(502);

        const message = 'Não foi possível falar com o Asaas agora. Tente novamente em instantes.';
        expect(unauthorized.body.message).toBe(message);
        expect(unreachable.body.message).toBe(message);
        expect(await db.select().from(wallets)).toEqual([]);
    });

    it('answers 503 when the Asaas key is not configured', async () => {
        asaas.failWith = new AsaasNotConfiguredError();
        const response = await createWallet(driverJwt).expect(503);

        expect(response.body.message).toBe(
            'O serviço de carteira está indisponível no momento. Tente novamente mais tarde.'
        );
    });

    it('only counts the wallet as active after the simulated signup has finished', async () => {
        const walletsService = app.get(WalletsService);
        expect(await walletsService.hasActiveWallet(driverId)).toBe(false);

        await createWallet(driverJwt).expect(201);
        expect(await walletsService.hasActiveWallet(driverId)).toBe(false);

        await db
            .update(wallets)
            .set({ createdAt: new Date(Date.now() - (ONBOARDING_SECONDS + 1) * 1000) });
        expect(await walletsService.hasActiveWallet(driverId)).toBe(true);
    });

    it('deletes only the wallet of an account deleted through the API', async () => {
        const leavingId = randomUUID();
        await db.insert(users).values({
            id: leavingId,
            name: 'Carla Saindo',
            email: 'carla@pucminas.edu.br',
            phone: '31977777777',
            cpf: '11144477735',
            university: 'PUC Minas',
            passwordHash: await app.get(PasswordHasher).hash(password),
            offersRides: true,
        });
        const leavingJwt = await login('carla@pucminas.edu.br');
        await createWallet(driverJwt).expect(201);
        await createWallet(leavingJwt).expect(201);
        expect(await db.select().from(wallets)).toHaveLength(2);

        await http()
            .delete(`/api/users/${leavingId}`)
            .set('Authorization', `Bearer ${leavingJwt}`)
            .expect(204);

        const remaining = await db.select().from(wallets);
        expect(remaining.map((wallet) => wallet.userId)).toEqual([driverId]);
        await getWallet(driverJwt).expect(200);
    });

    it('enables RLS and deletes the wallet with the user', async () => {
        await createWallet(driverJwt).expect(201);
        const table = await db.execute(
            sql`select relrowsecurity from pg_class where relname = 'wallets'`
        );
        expect(
            (table as unknown as { rows: { relrowsecurity: boolean }[] }).rows[0].relrowsecurity
        ).toBe(true);

        await db.delete(users).where(eq(users.id, driverId));

        expect(await db.select().from(wallets)).toEqual([]);
    });
});
