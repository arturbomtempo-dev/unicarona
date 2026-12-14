import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './auth/auth.module.js';
import { validateEnv } from './config/env.schema.js';
import { DatabaseModule } from './database/database.module.js';
import { FirebaseModule } from './firebase/firebase.module.js';
import { HealthModule } from './health/health.module.js';
import { MessagingModule } from './messaging/messaging.module.js';
import { MetricsModule } from './metrics/metrics.module.js';
import { PaymentsModule } from './payments/payments.module.js';
import { PlacesModule } from './places/places.module.js';
import { PostalCodesModule } from './postal-codes/postal-codes.module.js';
import { RatingsModule } from './ratings/ratings.module.js';
import { RideRequestsModule } from './ride-requests/ride-requests.module.js';
import { RidesModule } from './rides/rides.module.js';
import { StorageModule } from './storage/storage.module.js';
import { TrackingModule } from './tracking/tracking.module.js';
import { UsersModule } from './users/users.module.js';
import { WalletsModule } from './wallets/wallets.module.js';

@Module({
    imports: [
        ConfigModule.forRoot({
            isGlobal: true,
            cache: true,
            validate: validateEnv,
        }),
        DatabaseModule,
        FirebaseModule,
        MessagingModule,
        StorageModule,
        HealthModule,
        UsersModule,
        WalletsModule,
        PostalCodesModule,
        AuthModule,
        RidesModule,
        PaymentsModule,
        RideRequestsModule,
        PlacesModule,
        TrackingModule,
        RatingsModule,
        MetricsModule,
    ],
})
export class AppModule {}
