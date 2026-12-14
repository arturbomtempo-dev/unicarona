import { Global, Module, type INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import type { AddressInfo } from 'node:net';
import { configureApp } from '../../src/app.setup.js';
import { AuthModule } from '../../src/auth/auth.module.js';
import { DRIZZLE } from '../../src/database/database.module.js';
import { FIREBASE_MESSAGING } from '../../src/firebase/firebase.module.js';
import { MessagingModule } from '../../src/messaging/messaging.module.js';
import { todayInRideTimeZone } from '../../src/rides/dto/ride-search.dto.js';
import type { GeoPoint } from '../../src/rides/geography-point.js';
import { RidesModule } from '../../src/rides/rides.module.js';
import { rides, type NewRide } from '../../src/rides/rides.table.js';
import { FileStorage } from '../../src/storage/file-storage.js';
import {
    createTestDatabase,
    InMemoryFileStorage,
    type TestDatabase,
} from '../../src/testing/test-database.js';
import { PasswordHasher } from '../../src/users/password-hasher.js';
import { users } from '../../src/users/users.table.js';

const CONCURRENT_USERS = 20;
const DURATION_MS = Number(process.env.LOAD_DURATION_MS ?? 60_000);
const TOTAL_RIDES = 2_000;
const MATCHING_RIDES = 200;
const PASSWORD = 'Carona@2026';

const GAMELEIRA: GeoPoint = { latitude: -19.9372, longitude: -43.9879 };
const PUC_CORACAO_EUCARISTICO: GeoPoint = { latitude: -19.9227, longitude: -43.9925 };

const jitter = (point: GeoPoint, meters: number): GeoPoint => ({
    latitude: point.latitude + ((Math.random() - 0.5) * 2 * meters) / 110_700,
    longitude: point.longitude + ((Math.random() - 0.5) * 2 * meters) / 104_000,
});

const addDays = (date: string, days: number) =>
    new Date(Date.parse(`${date}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

const runK6 = (args: string[], env: NodeJS.ProcessEnv) =>
    new Promise<{ exitCode: number | null; output: string }>((resolve, reject) => {
        const child = spawn(process.env.K6_PATH ?? 'k6', args, { env });
        let output = '';
        child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString()));
        child.stderr.on('data', (chunk: Buffer) => (output += chunk.toString()));
        child.on('error', reject);
        child.on('close', (exitCode) => resolve({ exitCode, output }));
    });

describe('Ride search under load with k6 (RNF003)', () => {
    let app: INestApplication;
    let database: TestDatabase;
    let baseUrl: string;
    const tokens: string[] = [];
    const searchDay = addDays(todayInRideTimeZone(), 3);

    beforeAll(async () => {
        database = await createTestDatabase();

        @Global()
        @Module({
            providers: [
                { provide: DRIZZLE, useValue: database.db },
                { provide: FIREBASE_MESSAGING, useValue: {} },
                { provide: FileStorage, useValue: new InMemoryFileStorage() },
            ],
            exports: [DRIZZLE, FIREBASE_MESSAGING, FileStorage],
        })
        class LoadInfrastructureModule {}

        const moduleRef = await Test.createTestingModule({
            imports: [
                ConfigModule.forRoot({
                    isGlobal: true,
                    ignoreEnvFile: true,
                    load: [
                        () => ({
                            JWT_SECRET: 'load-secret-with-at-least-32-characters!!',
                            NODE_ENV: 'test',
                            ASAAS_API_URL: 'https://api-sandbox.asaas.com/v3',
                        }),
                    ],
                }),
                LoadInfrastructureModule,
                MessagingModule,
                AuthModule,
                RidesModule,
            ],
        }).compile();

        app = moduleRef.createNestApplication({ logger: false });
        configureApp(app, { isProduction: false, corsOrigins: '' });
        await app.listen(0, '127.0.0.1');
        baseUrl = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;

        const passwordHash = await app.get(PasswordHasher).hash(PASSWORD);
        const account = (email: string, offersRides: boolean) => ({
            id: randomUUID(),
            name: email.split('@')[0],
            email,
            phone: '31999999999',
            university: 'PUC Minas',
            passwordHash,
            offersRides,
        });
        const driver = account('load.driver@pucminas.edu.br', true);
        const passengers = Array.from({ length: CONCURRENT_USERS }, (_, index) =>
            account(`load.passenger${index}@pucminas.edu.br`, false)
        );
        await database.db.insert(users).values([driver, ...passengers]);

        const ride = (matching: boolean, index: number): NewRide => ({
            id: randomUUID(),
            driverId: driver.id,
            originLabel: 'Origem de carga',
            originLocation: matching ? jitter(GAMELEIRA, 700) : jitter(GAMELEIRA, 15_000),
            destinationLabel: 'Destino de carga',
            destinationLocation: matching
                ? jitter(PUC_CORACAO_EUCARISTICO, 700)
                : jitter(PUC_CORACAO_EUCARISTICO, 15_000),
            departureAt: new Date(
                `${matching ? searchDay : addDays(searchDay, (index % 14) - 2)}T${String(6 + (index % 16)).padStart(2, '0')}:00:00-03:00`
            ),
            seats: 3,
            vehicleModel: 'Chevrolet Onix 2022',
            vehiclePlate: 'RNU4E19',
            fareCents: 501,
            feeCents: 99,
        });
        const allRides = Array.from({ length: TOTAL_RIDES }, (_, index) =>
            ride(index < MATCHING_RIDES, index)
        );
        for (let start = 0; start < allRides.length; start += 500) {
            await database.db.insert(rides).values(allRides.slice(start, start + 500));
        }

        for (const passenger of passengers) {
            const response = await fetch(`${baseUrl}/api/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-Client': 'mobile' },
                body: JSON.stringify({ email: passenger.email, password: PASSWORD }),
            });
            tokens.push(((await response.json()) as { accessToken: string }).accessToken);
        }
    }, 120_000);

    afterAll(async () => {
        await app.close();
        await database.client.close();
    });

    it(
        `runs k6 with ${CONCURRENT_USERS} simultaneous users and stays under the limit`,
        async () => {
            const query = new URLSearchParams({
                originLatitude: String(GAMELEIRA.latitude),
                originLongitude: String(GAMELEIRA.longitude),
                destinationLatitude: String(PUC_CORACAO_EUCARISTICO.latitude),
                destinationLongitude: String(PUC_CORACAO_EUCARISTICO.longitude),
                date: searchDay,
            });
            const args = ['run', '--quiet', 'test/load/rides-search.k6.js'];
            if (process.env.LOAD_REPORT_PATH) {
                args.push('--summary-export', process.env.LOAD_REPORT_PATH);
            }

            const result = await runK6(args, {
                ...process.env,
                BASE_URL: baseUrl,
                TOKENS: tokens.join(','),
                SEARCH_QUERY: query.toString(),
                DURATION: `${DURATION_MS / 1000}s`,
                ...(process.env.LOAD_HTML_REPORT_PATH && {
                    K6_WEB_DASHBOARD: 'true',
                    K6_WEB_DASHBOARD_OPEN: 'false',
                    K6_WEB_DASHBOARD_EXPORT: process.env.LOAD_HTML_REPORT_PATH,
                }),
                K6_NO_COLOR: 'true',
            });

            console.log(result.output);
            expect(result.exitCode).toBe(0);
        },
        DURATION_MS + 120_000
    );
});
