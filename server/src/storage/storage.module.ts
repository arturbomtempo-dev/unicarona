import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient } from '@supabase/supabase-js';
import type { Env } from '../config/env.schema.js';
import { FileStorage } from './file-storage.js';
import { SupabaseFileStorage } from './supabase-file-storage.js';

@Global()
@Module({
    providers: [
        {
            provide: FileStorage,
            inject: [ConfigService],
            useFactory: (config: ConfigService<Env, true>) => {
                const client = createClient(
                    config.get('SUPABASE_URL', { infer: true }),
                    config.get('SUPABASE_SERVICE_ROLE_KEY', { infer: true }),
                    { auth: { persistSession: false, autoRefreshToken: false } }
                );
                return new SupabaseFileStorage(
                    client,
                    config.get('SUPABASE_STORAGE_BUCKET', { infer: true })
                );
            },
        },
    ],
    exports: [FileStorage],
})
export class StorageModule {}
