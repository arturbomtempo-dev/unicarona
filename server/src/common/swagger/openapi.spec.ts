import { Global, Module, type INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import type { OpenAPIObject } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import type { z } from 'zod';
import { configureApp } from '../../app.setup.js';
import { AuthController } from '../../auth/auth.controller.js';
import { AuthModule } from '../../auth/auth.module.js';
import { IS_PUBLIC_KEY } from '../../auth/decorators/public.decorator.js';
import { loginSchema } from '../../auth/dto/login.dto.js';
import { refreshSchema } from '../../auth/dto/refresh.dto.js';
import { MessagingModule } from '../../messaging/messaging.module.js';
import { MetricsController } from '../../metrics/metrics.controller.js';
import { MetricsModule } from '../../metrics/metrics.module.js';
import { DRIZZLE } from '../../database/database.module.js';
import { FIREBASE_MESSAGING } from '../../firebase/firebase.module.js';
import { HealthController } from '../../health/health.controller.js';
import { HealthModule } from '../../health/health.module.js';
import { FileStorage } from '../../storage/file-storage.js';
import { createRideSchema, updateRideSchema } from '../../rides/dto/ride.dto.js';
import { searchRidesQuerySchema } from '../../rides/dto/ride-search.dto.js';
import { PaymentsController } from '../../payments/payments.controller.js';
import { PaymentsModule } from '../../payments/payments.module.js';
import { PlacesController } from '../../places/places.controller.js';
import { PlacesModule } from '../../places/places.module.js';
import { createRideRequestSchema } from '../../ride-requests/dto/ride-request.dto.js';
import { RideRequestsController } from '../../ride-requests/ride-requests.controller.js';
import { RideRequestsModule } from '../../ride-requests/ride-requests.module.js';
import { RidesController } from '../../rides/rides.controller.js';
import { RidesModule } from '../../rides/rides.module.js';
import { InMemoryFileStorage } from '../../testing/test-database.js';
import { createUserSchema } from '../../users/dto/create-user.dto.js';
import { updateUserSchema } from '../../users/dto/update-user.dto.js';
import { UsersController } from '../../users/users.controller.js';
import { UserDevicesController } from '../../users/user-devices.controller.js';
import { deviceTokenSchema, registerDeviceSchema } from '../../users/dto/user-device.dto.js';
import { PostalCodesController } from '../../postal-codes/postal-codes.controller.js';
import { PostalCodesModule } from '../../postal-codes/postal-codes.module.js';
import { createWalletSchema } from '../../wallets/dto/create-wallet.dto.js';
import { WalletsController } from '../../wallets/wallets.controller.js';
import { WalletsModule } from '../../wallets/wallets.module.js';
import { recordLocationSchema } from '../../tracking/dto/location.dto.js';
import { TrackingController } from '../../tracking/tracking.controller.js';
import { TrackingModule } from '../../tracking/tracking.module.js';
import { buildOpenApiDocument } from './swagger.setup.js';

const CONTROLLERS: Record<string, object> = {
    AuthController,
    HealthController,
    UsersController,
    UserDevicesController,
    WalletsController,
    PostalCodesController,
    RidesController,
    RideRequestsController,
    PaymentsController,
    PlacesController,
    TrackingController,
    MetricsController,
};

const UPLOAD_ONLY_FIELDS = ['avatar'];

function shapeKeys(schema: z.ZodType): string[] {
    const def = schema as unknown as { shape?: object; in?: { shape?: object } };
    return Object.keys(def.shape ?? def.in?.shape ?? {}).sort();
}

describe('OpenAPI documentation', () => {
    let app: INestApplication;
    let document: OpenAPIObject;

    const schemaOf = (name: string) =>
        document.components!.schemas![name] as {
            properties: Record<string, unknown>;
            required?: string[];
        };
    const documentedFields = (name: string) =>
        Object.keys(schemaOf(name).properties)
            .filter((field) => !UPLOAD_ONLY_FIELDS.includes(field))
            .sort();

    beforeAll(async () => {
        @Global()
        @Module({
            providers: [
                { provide: DRIZZLE, useValue: {} },
                { provide: FIREBASE_MESSAGING, useValue: {} },
                { provide: FileStorage, useValue: new InMemoryFileStorage() },
            ],
            exports: [DRIZZLE, FIREBASE_MESSAGING, FileStorage],
        })
        class StubInfrastructureModule {}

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
                StubInfrastructureModule,
                MessagingModule,
                HealthModule,
                AuthModule,
                WalletsModule,
                PostalCodesModule,
                RidesModule,
                PaymentsModule,
                RideRequestsModule,
                PlacesModule,
                TrackingModule,
                MetricsModule,
            ],
        }).compile();

        app = moduleRef.createNestApplication({ logger: false });
        configureApp(app, { isProduction: false, corsOrigins: '' });
        await app.init();
        document = buildOpenApiDocument(app, 'test');
    });

    afterAll(async () => {
        await app.close();
    });

    it('documents exactly the fields each Zod schema validates', () => {
        expect(documentedFields('CreateUserRequest')).toEqual(shapeKeys(createUserSchema));
        expect(documentedFields('UpdateUserRequest')).toEqual(shapeKeys(updateUserSchema));
        expect(documentedFields('LoginRequest')).toEqual(shapeKeys(loginSchema));
        expect(documentedFields('RefreshTokenRequest')).toEqual(shapeKeys(refreshSchema));
        expect(documentedFields('RegisterDeviceRequest')).toEqual(shapeKeys(registerDeviceSchema));
        expect(documentedFields('RemoveDeviceRequest')).toEqual(shapeKeys(deviceTokenSchema));
        expect(documentedFields('CreateWalletRequest')).toEqual(shapeKeys(createWalletSchema));
        expect(documentedFields('CreateRideRequest')).toEqual(shapeKeys(createRideSchema));
        expect(documentedFields('UpdateRideRequest')).toEqual(shapeKeys(updateRideSchema));
        expect(documentedFields('CreateRideRequestRequest')).toEqual(
            shapeKeys(createRideRequestSchema)
        );
        expect(documentedFields('RecordLocationRequest')).toEqual(shapeKeys(recordLocationSchema));
    });

    it('documents exactly the query parameters the ride search validates', () => {
        const parameters = (document.paths['/api/rides/search'].get?.parameters ?? []) as {
            name: string;
            in: string;
            required?: boolean;
        }[];
        const queryParameters = parameters.filter((parameter) => parameter.in === 'query');

        expect(queryParameters.map((parameter) => parameter.name).sort()).toEqual(
            shapeKeys(searchRidesQuerySchema)
        );
        expect(queryParameters.every((parameter) => parameter.required)).toBe(true);
    });

    it('marks as required the same fields the sign-up requires', () => {
        expect([...(schemaOf('CreateUserRequest').required ?? [])].sort()).toEqual(
            shapeKeys(createUserSchema)
        );
    });

    it('documents the personal metrics response and its nullable role averages', () => {
        const operation = document.paths['/api/metrics/me'].get!;
        expect(operation.responses).toHaveProperty('200');
        expect(operation.responses).toHaveProperty('401');
        expect(documentedFields('MetricsResponse')).toEqual(['driver', 'month', 'passenger']);
        expect(schemaOf('DriverMetrics').properties.averageRating).toMatchObject({
            nullable: true,
        });
        expect(schemaOf('PassengerMetrics').properties.averageRating).toMatchObject({
            nullable: true,
        });
    });

    it('gives every route a tag, a summary and a description', () => {
        const operations = Object.values(document.paths).flatMap((methods) =>
            Object.values(methods)
        );

        expect(operations.length).toBeGreaterThan(0);
        for (const operation of operations) {
            expect(operation.tags?.length, operation.operationId).toBeGreaterThan(0);
            expect(operation.summary, operation.operationId).toBeTruthy();
            expect(operation.description, operation.operationId).toBeTruthy();
        }
    });

    it('marks every protected route with the auth schemes, and no public route', () => {
        for (const methods of Object.values(document.paths)) {
            for (const operation of Object.values(methods)) {
                const [controllerName, handlerName] = operation.operationId.split('_');
                const controller = CONTROLLERS[controllerName] as {
                    prototype: Record<string, object>;
                };
                expect(controller, `${controllerName} is missing in CONTROLLERS`).toBeDefined();

                const isPublic =
                    Reflect.getMetadata(IS_PUBLIC_KEY, controller.prototype[handlerName]) ??
                    Reflect.getMetadata(IS_PUBLIC_KEY, controller) ??
                    false;
                const security = (operation.security ?? []).flatMap((entry: object) =>
                    Object.keys(entry)
                );

                if (isPublic) {
                    expect(security, operation.operationId).toEqual([]);
                } else {
                    expect(security, operation.operationId).toEqual(['bearer', 'cookie']);
                    expect(Object.keys(operation.responses), operation.operationId).toContain(
                        '401'
                    );
                }
            }
        }
    });
});
