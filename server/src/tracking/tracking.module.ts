import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.schema.js';
import { LocationBroadcaster, SupabaseLocationBroadcaster } from './location-broadcaster.js';
import { TrackingController } from './tracking.controller.js';
import { TrackingRepository } from './tracking.repository.js';
import { TrackingService } from './tracking.service.js';
import { LOCATION_EVENT } from './tracking-window.js';
import { REALTIME_CONNECTION } from './realtime-connection.js';
import { LocationIqRoutePlanner, RoutePlanner } from './route-planner.js';

@Module({
    controllers: [TrackingController],
    providers: [
        TrackingService,
        TrackingRepository,
        { provide: RoutePlanner, useClass: LocationIqRoutePlanner },
        {
            provide: LocationBroadcaster,
            inject: [ConfigService],
            useFactory: (config: ConfigService<Env, true>) =>
                new SupabaseLocationBroadcaster(
                    config.get('SUPABASE_URL', { infer: true }),
                    config.get('SUPABASE_SERVICE_ROLE_KEY', { infer: true }),
                    LOCATION_EVENT
                ),
        },
        {
            provide: REALTIME_CONNECTION,
            inject: [ConfigService],
            useFactory: (config: ConfigService<Env, true>) => {
                const key = config.get('SUPABASE_PUBLISHABLE_KEY', { infer: true });
                const url = config.get('SUPABASE_URL', { infer: true });
                return key && url ? { url, key } : null;
            },
        },
    ],
})
export class TrackingModule {}
