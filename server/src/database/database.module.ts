import { Global, Inject, Module, OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import type { Env } from '../config/env.schema.js';
import * as schema from './schema.js';

export const PG_CLIENT = Symbol('PG_CLIENT');
export const DRIZZLE = Symbol('DRIZZLE');

export type Database = ReturnType<typeof createDatabase>;

function createDatabase(client: postgres.Sql) {
    return drizzle(client, { schema, casing: 'snake_case' });
}

@Global()
@Module({
    providers: [
        {
            provide: PG_CLIENT,
            inject: [ConfigService],
            useFactory: (config: ConfigService<Env, true>) =>
                postgres(config.get('DATABASE_URL', { infer: true }), { max: 10 }),
        },
        {
            provide: DRIZZLE,
            inject: [PG_CLIENT],
            useFactory: (client: postgres.Sql) => createDatabase(client),
        },
    ],
    exports: [DRIZZLE, PG_CLIENT],
})
export class DatabaseModule implements OnApplicationShutdown {
    constructor(@Inject(PG_CLIENT) private readonly client: postgres.Sql) {}

    async onApplicationShutdown(): Promise<void> {
        await this.client.end();
    }
}
